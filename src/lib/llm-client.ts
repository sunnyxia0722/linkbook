/**
 * 通用 OpenAI 兼容 LLM 客户端
 *
 * 替代原 coze-coding-dev-sdk 的 LLMClient / Config。
 * 支持 DeepSeek、Kimi、豆包、智谱等所有 OpenAI 兼容 API。
 *
 * 环境变量（.env）:
 *   LLM_API_KEY   —— 必填，API 密钥
 *   LLM_BASE_URL  —— 必填，API 地址（如 https://api.deepseek.com）
 *   LLM_MODEL     —— 必填，模型名（如 deepseek-chat）
 */

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface StreamOptions {
  temperature?: number;
  maxTokens?: number;
  [key: string]: unknown;
}

export interface StreamChunk {
  content?: string;
  finishReason?: string;
}

export class LLMClient {
  private apiKey: string;
  private baseUrl: string;
  private model: string;

  constructor() {
    this.apiKey = process.env.LLM_API_KEY || "";
    this.baseUrl = (process.env.LLM_BASE_URL || "https://api.deepseek.com").replace(/\/$/, "");
    this.model = process.env.LLM_MODEL || "deepseek-chat";

    if (!this.apiKey) {
      console.warn("[LLMClient] LLM_API_KEY 未设置，AI 功能将不可用");
    }
  }

  /**
   * 流式调用（与原 coze SDK client.stream() 行为一致）
   */
  async *stream(
    messages: ChatMessage[],
    options: StreamOptions = {}
  ): AsyncIterable<StreamChunk> {
    if (!this.apiKey) {
      throw new Error("LLM_API_KEY 未配置");
    }

    const { temperature = 0.7, maxTokens, ...rest } = options;

    const response = await fetch(`${this.baseUrl}/v1/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        temperature,
        ...(maxTokens ? { max_tokens: maxTokens } : {}),
        ...rest,
        // 强制使用环境变量配置的模型，忽略调用方硬编码的旧模型名
        model: this.model,
        messages,
        stream: true,
      }),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      throw new Error(
        `LLM API error ${response.status}: ${errText || response.statusText}`
      );
    }

    if (!response.body) {
      throw new Error("LLM API returned empty body");
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line || !line.startsWith("data:")) continue;

        const data = line.slice(5).trim();
        if (data === "[DONE]") return;

        try {
          const json = JSON.parse(data);
          const delta = json.choices?.[0]?.delta;
          if (delta?.content) {
            yield { content: delta.content };
          }
          if (json.choices?.[0]?.finish_reason) {
            yield { finishReason: json.choices[0].finish_reason };
          }
        } catch {
          // 忽略解析失败的行
        }
      }
    }
  }

  /**
   * 非流式调用（一次性获取完整响应）
   */
  async invoke(
    messages: ChatMessage[],
    options: StreamOptions = {}
  ): Promise<{ content: string }> {
    if (!this.apiKey) {
      throw new Error("LLM_API_KEY 未配置");
    }

    const { temperature = 0.7, maxTokens, ...rest } = options;

    const response = await fetch(`${this.baseUrl}/v1/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        temperature,
        ...(maxTokens ? { max_tokens: maxTokens } : {}),
        ...rest,
        // 强制使用环境变量配置的模型，忽略调用方硬编码的旧模型名
        model: this.model,
        messages,
        stream: false,
      }),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      throw new Error(
        `LLM API error ${response.status}: ${errText || response.statusText}`
      );
    }

    const data = await response.json();
    // 返回对象，兼容调用方 response.content 的读取习惯
    return { content: data.choices?.[0]?.message?.content || "" };
  }
}

// 模块级单例（与 extractor.ts 中的用法兼容）
export const llmClient = new LLMClient();
