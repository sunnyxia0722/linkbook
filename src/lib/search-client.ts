/**
 * 通用搜索客户端（替代 coze SDK SearchClient）
 *
 * 使用 Tavily Search API（OpenAI 生态推荐的搜索服务）。
 *
 * 环境变量（.env）:
 *   SEARCH_API_KEY —— Tavily API Key（在 tavily.com 申请）
 */

export interface AdvancedSearchOptions {
  searchType?: string;
  count?: number;
  needSummary?: boolean;
  needContent?: boolean;
}

export interface WebItem {
  site_name?: string;
  title?: string;
  summary?: string;
  content?: string;
  snippet?: string;
  url?: string;
}

export interface SearchResponse {
  web_items: WebItem[];
}

export class SearchClient {
  private apiKey: string;

  constructor() {
    this.apiKey = process.env.SEARCH_API_KEY || "";
  }

  async advancedSearch(
    query: string,
    options: AdvancedSearchOptions = {}
  ): Promise<SearchResponse> {
    if (!this.apiKey) {
      console.warn("[SearchClient] SEARCH_API_KEY 未设置，返回空结果");
      return { web_items: [] };
    }

    const {
      count = 5,
      needSummary = true,
      needContent = true,
    } = options;

    // Tavily /search 接口
    const response = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        api_key: this.apiKey,
        query,
        max_results: count,
        search_depth: "advanced",
        include_answer: false,
        include_raw_content: false,
      }),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      throw new Error(
        `Search API error ${response.status}: ${errText || response.statusText}`
      );
    }

    const data = await response.json();

    // Tavily 返回 results[]，映射到原 coze SDK 的 web_items[] 格式
    return {
      web_items: (data.results || []).map((item: Record<string, unknown>) => ({
        site_name: (item.url as string)?.replace(/^https?:\/\//, "").split("/")[0],
        title: item.title as string,
        summary: item.content as string,
        content: item.content as string,
        snippet: item.content as string,
        url: item.url as string,
      })),
    };
  }

  /**
   * 简化版搜索接口（兼容原 coze SDK 的 webSearch）
   */
  async webSearch(
    query: string,
    count: number = 10,
    needContent: boolean = true
  ): Promise<SearchResponse> {
    return this.advancedSearch(query, {
      searchType: "web_summary",
      count,
      needSummary: true,
      needContent,
    });
  }
}

export const searchClient = new SearchClient();
