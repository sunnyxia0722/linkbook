/**
 * 通用图像生成客户端（替代 coze SDK ImageGenerationClient）
 *
 * 使用 OpenAI 兼容的图像生成 API（/v1/images/generations）。
 * 多数 AI 服务商（豆包、Kimi、DeepSeek 等）的图像模型都兼容此接口。
 *
 * 环境变量（.env）:
 *   IMAGE_API_KEY   —— 图像生成 API Key（可选，默认复用 LLM_API_KEY）
 *   IMAGE_BASE_URL  —— 图像生成 API 地址（可选，默认复用 LLM_BASE_URL）
 *   IMAGE_MODEL     —— 图像模型名（可选，如 doubao-seedream-5-0-t2i-250415）
 */

export interface ImageGenerateOptions {
  prompt: string;
  size?: string;
  watermark?: boolean;
  responseFormat?: "url" | "b64_json";
}

export interface ImageGenerateResponse {
  created: number;
  data: Array<{
    url?: string;
    b64_json?: string;
  }>;
}

export interface ImageResponseHelper {
  success: boolean;
  imageUrls: string[];
  errorMessages: string[];
}

// 原 coze SDK 的 size 到 OpenAI 兼容接口的映射
const SIZE_MAP: Record<string, string> = {
  "2K": "1024x1024",
  "1K": "512x512",
  "4K": "1792x1792",
};

export class ImageGenerationClient {
  private apiKey: string;
  private baseUrl: string;
  private model: string;

  constructor() {
    this.apiKey =
      process.env.IMAGE_API_KEY || process.env.LLM_API_KEY || "";
    this.baseUrl = (
      process.env.IMAGE_BASE_URL ||
      process.env.LLM_BASE_URL ||
      "https://api.deepseek.com"
    ).replace(/\/$/, "");
    this.model = process.env.IMAGE_MODEL || "dall-e-3";
  }

  async generate(options: ImageGenerateOptions): Promise<ImageGenerateResponse> {
    if (!this.apiKey) {
      throw new Error("IMAGE_API_KEY / LLM_API_KEY 未配置");
    }

    const { prompt, size, responseFormat = "url" } = options;

    // 把 "2K" 等映射到 OpenAI 兼容的尺寸
    const mappedSize = size
      ? SIZE_MAP[size] || size
      : "1024x1024";

    const response = await fetch(`${this.baseUrl}/v1/images/generations`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        prompt,
        n: 1,
        size: mappedSize,
        response_format: responseFormat,
      }),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      throw new Error(
        `Image API error ${response.status}: ${errText || response.statusText}`
      );
    }

    return response.json();
  }

  /**
   * 从原始响应中提取辅助信息（与原 coze SDK 兼容）
   */
  getResponseHelper(response: ImageGenerateResponse): ImageResponseHelper {
    const errorMessages: string[] = [];
    const imageUrls: string[] = [];

    if (!response?.data || !Array.isArray(response.data)) {
      errorMessages.push("响应格式错误");
      return { success: false, imageUrls, errorMessages };
    }

    for (const item of response.data) {
      if (item.url) {
        imageUrls.push(item.url);
      } else if (item.b64_json) {
        imageUrls.push(`data:image/png;base64,${item.b64_json}`);
      }
    }

    if (imageUrls.length === 0) {
      errorMessages.push("未返回任何图片");
    }

    return {
      success: imageUrls.length > 0,
      imageUrls,
      errorMessages,
    };
  }
}

export const imageGenerationClient = new ImageGenerationClient();
