import { llmClient } from "./llm-client";
import { searchClient } from "./search-client";
import * as cheerio from "cheerio";
import { safeFetch } from "./ssrf-guard";

// ===== 工具函数 =====

// 标题清理函数（超强力版）
const cleanTitle = (text: string): string => {
  if (!text) return "";

  let cleaned = text;

  // 去除HTML标签
  cleaned = cleaned.replace(/<[^>]*>/g, '');

  // 去除URL
  cleaned = cleaned.replace(/https?:\/\/[^\s]+/gi, '');
  cleaned = cleaned.replace(/www\.[^\s]+/gi, '');

  // 去除模板符号
  cleaned = cleaned.replace(/\{\{.*?\}\}/g, '');
  cleaned = cleaned.replace(/\$\{.*?\}/g, '');
  cleaned = cleaned.replace(/\{\s*.*?\s*\}/g, '');

  // 去除函数调用
  cleaned = cleaned.replace(/\.[a-zA-Z]+\s*\(/g, '');
  cleaned = cleaned.replace(/\)/g, '');

  // 去除逻辑符号
  cleaned = cleaned.replace(/\s*\|\|\s*/g, '');
  cleaned = cleaned.replace(/\s*&&\s*/g, '');

  // 去除乱码
  cleaned = cleaned.replace(/\\u[0-9a-fA-F]{4}/g, '');
  cleaned = cleaned.replace(/\\x[0-9a-fA-F]{2}/g, '');
  cleaned = cleaned.replace(/\\[nrt]/g, '');

  // 去除多余空格
  cleaned = cleaned.replace(/\s+/g, ' ').trim();

  // 去除开头结尾标点
  cleaned = cleaned.replace(/^[，。！？、；：""''（）【】《》—…,.!?;:"'\[\]\-\s]+/, '');
  cleaned = cleaned.replace(/[，。！？、；：""''（）【】《》—…,.!?;:"'\[\]\-\s]+$/, '');

  return cleaned.trim();
};

// 提取域名
const extractDomain = (url: string): string => {
  try {
    const urlObj = new URL(url);
    return urlObj.hostname;
  } catch {
    return "";
  }
};

// 将相对路径资源转为绝对路径
const resolveUrl = (href: string | undefined, base: string): string | undefined => {
  if (!href) return undefined;
  try {
    return new URL(href, base).toString();
  } catch {
    return undefined;
  }
};

// ===== 抓取方法接口 =====

interface ExtractionResult {
  title?: string;
  description?: string;
  favicon?: string;
  keywords?: string[];
  author?: string;
  siteName?: string;
  h1?: string[];
  h2?: string[];
  pageText?: string;
  images?: string[];
  success: boolean;
  method: string;
  error?: string;
}

const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

// ===== HTTP 抓取（fetch + SSRF 防护） =====

interface FetchHtmlOptions {
  referer?: string;
  extraHeaders?: Record<string, string>;
  methodName: string;
}

/**
 * 通用安全抓取方法：fetch 获取 HTML 并用 cheerio 提取信息
 * 所有出站请求都经过 safeFetch 的 SSRF 校验（协议白名单 + 内网 IP 拦截 + 重定向校验）
 */
async function fetchAndParse(url: string, options: FetchHtmlOptions): Promise<ExtractionResult> {
  const result: ExtractionResult = { success: false, method: options.methodName };

  try {
    const response = await safeFetch(url, {
      headers: {
        "User-Agent": BROWSER_UA,
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
        "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
        ...(options.referer ? { Referer: options.referer } : {}),
        ...(options.extraHeaders || {}),
      },
      signal: AbortSignal.timeout(15000),
      maxRedirects: 3,
    });

    if (!response.ok) {
      result.error = `HTTP ${response.status}`;
      return result;
    }

    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("text/html") && !contentType.includes("application/xhtml")) {
      result.error = `非HTML内容: ${contentType}`;
      return result;
    }

    const html = await response.text();
    const $ = cheerio.load(html);

    result.title = $("title").text() || $('meta[property="og:title"]').attr("content");
    result.description =
      $('meta[name="description"]').attr("content") ||
      $('meta[property="og:description"]').attr("content");
    result.keywords = $('meta[name="keywords"]')
      .attr("content")
      ?.split(",")
      .map((k) => k.trim());
    result.author = $('meta[name="author"]').attr("content");
    result.siteName = $('meta[property="og:site_name"]').attr("content");

    const faviconHref =
      $('link[rel="icon"]').attr("href") ||
      $('link[rel="shortcut icon"]').attr("href") ||
      $('link[rel="apple-touch-icon"]').attr("href");
    result.favicon = resolveUrl(faviconHref, url);

    result.h1 = $("h1").map((_, el) => $(el).text().trim()).get().filter(Boolean).slice(0, 10);
    result.h2 = $("h2").map((_, el) => $(el).text().trim()).get().filter(Boolean).slice(0, 10);

    // 提取页面正文文本（去除脚本和样式）
    $("script, style, noscript").remove();
    result.pageText = $("body").text().replace(/\s+/g, " ").trim().substring(0, 5000);
    // 保留原始 HTML 供后续解析方法复用
    result.images = $("img")
      .map((_, el) => $(el).attr("src"))
      .get()
      .filter((src): src is string => !!src && !src.startsWith("data:"))
      .map((src) => resolveUrl(src, url))
      .filter((src): src is string => !!src)
      .slice(0, 5);

    // 将原始 HTML 暂存于 pageText 之外（供解析方法使用）——通过闭包返回
    result.success = !!(result.title || result.description || result.h1?.length);
    if (!result.success) {
      result.error = "未提取到有效信息";
    }
    // 把 html 附加到结果中（不污染接口，后续方法直接用）
    (result as ExtractionResult & { _rawHtml?: string })._rawHtml = html;
  } catch (error) {
    result.error = (error as Error).message;
  }

  return result;
}

// ===== HTML 解析系列（基于已抓取的 HTML） =====

// 解析Meta标签
async function parseMetaTags(html: string): Promise<ExtractionResult> {
  const result: ExtractionResult = { success: false, method: "解析Meta标签" };

  try {
    const $ = cheerio.load(html);

    result.title = $("title").text() || $('meta[property="og:title"]').attr("content");
    result.description =
      $('meta[name="description"]').attr("content") ||
      $('meta[property="og:description"]').attr("content");
    result.keywords = $('meta[name="keywords"]')
      .attr("content")
      ?.split(",")
      .map((k) => k.trim());
    result.author = $('meta[name="author"]').attr("content");
    result.siteName = $('meta[property="og:site_name"]').attr("content");
    result.favicon =
      $('link[rel="icon"]').attr("href") || $('link[rel="shortcut icon"]').attr("href");

    result.success = !!(result.title || result.description);
  } catch (error) {
    result.error = (error as Error).message;
  }

  return result;
}

// 解析JSON-LD结构化数据
async function parseJsonLd(html: string): Promise<ExtractionResult> {
  const result: ExtractionResult = { success: false, method: "解析JSON-LD" };

  try {
    const $ = cheerio.load(html);
    const jsonLdScripts = $('script[type="application/ld+json"]');

    jsonLdScripts.each((_, script) => {
      try {
        const data = JSON.parse($(script).text());
        if (data.name) result.title = data.name;
        if (data.description) result.description = data.description;
        if (data.publisher && data.publisher.name) result.siteName = data.publisher.name;
        result.success = true;
      } catch {}
    });

    if (!result.success) {
      result.error = "未找到有效的JSON-LD数据";
    }
  } catch (error) {
    result.error = (error as Error).message;
  }

  return result;
}

// 解析Microdata
async function parseMicrodata(html: string): Promise<ExtractionResult> {
  const result: ExtractionResult = { success: false, method: "解析Microdata" };

  try {
    const $ = cheerio.load(html);

    $("[itemscope]").each((_, el) => {
      const $el = $(el);
      const itemType = $el.attr("itemtype") || "";
      const itemName = $el.find('[itemprop="name"]').text();
      const itemDesc = $el.find('[itemprop="description"]').text();

      if (itemType.includes("WebSite") && itemName) {
        result.title = itemName;
        result.siteName = itemName;
        result.success = true;
      }
      if (itemDesc && !result.description) {
        result.description = itemDesc;
      }
    });

    if (!result.success) {
      result.error = "未找到有效的Microdata";
    }
  } catch (error) {
    result.error = (error as Error).message;
  }

  return result;
}

// 解析Open Graph Protocol
async function parseOpenGraph(html: string): Promise<ExtractionResult> {
  const result: ExtractionResult = { success: false, method: "解析Open Graph" };

  try {
    const $ = cheerio.load(html);

    result.title = $('meta[property="og:title"]').attr("content");
    result.description = $('meta[property="og:description"]').attr("content");
    result.siteName = $('meta[property="og:site_name"]').attr("content");
    result.favicon = $('meta[property="og:image"]').attr("content");

    result.success = !!(result.title || result.description);
  } catch (error) {
    result.error = (error as Error).message;
  }

  return result;
}

// 解析Twitter Card
async function parseTwitterCard(html: string): Promise<ExtractionResult> {
  const result: ExtractionResult = { success: false, method: "解析Twitter Card" };

  try {
    const $ = cheerio.load(html);

    result.title =
      $('meta[name="twitter:title"]').attr("content") ||
      $('meta[property="twitter:title"]').attr("content");
    result.description =
      $('meta[name="twitter:description"]').attr("content") ||
      $('meta[property="twitter:description"]').attr("content");
    result.siteName = $('meta[name="twitter:site"]').attr("content");

    result.success = !!(result.title || result.description);
  } catch (error) {
    result.error = (error as Error).message;
  }

  return result;
}

// ===== 搜索引擎系列 =====

// 搜索域名
async function searchDomain(url: string): Promise<ExtractionResult> {
  const result: ExtractionResult = { success: false, method: "搜索域名" };
  const domain = extractDomain(url);

  try {
    const response = await searchClient.advancedSearch(domain, {
      searchType: "web_summary",
      count: 5,
      needSummary: true,
      needContent: true,
    });

    if (response.web_items && response.web_items.length > 0) {
      const item = response.web_items[0];
      result.title = item.site_name || item.title;
      result.description = item.summary || item.content || item.snippet;
      result.success = true;
    } else {
      result.error = "未找到搜索结果";
    }
  } catch (error) {
    result.error = (error as Error).message;
  }

  return result;
}

// 搜索品牌名
async function searchBrand(url: string): Promise<ExtractionResult> {
  const result: ExtractionResult = { success: false, method: "搜索品牌名" };
  const domain = extractDomain(url);

  // 提取可能的品牌名
  let brand = domain
    .replace(".com", "")
    .replace(".cn", "")
    .replace(".org", "")
    .replace(".net", "")
    .replace(".io", "");
  brand = brand.replace("www.", "").split(".")[0];

  try {
    const response = await searchClient.advancedSearch(brand, {
      searchType: "web_summary",
      count: 5,
      needSummary: true,
      needContent: true,
    });

    if (response.web_items && response.web_items.length > 0) {
      const item = response.web_items[0];
      result.title = item.site_name || item.title;
      result.description = item.summary || item.content || item.snippet;
      result.success = true;
    } else {
      result.error = "未找到搜索结果";
    }
  } catch (error) {
    result.error = (error as Error).message;
  }

  return result;
}

// 搜索网站名称
async function searchSiteName(url: string, siteName?: string): Promise<ExtractionResult> {
  const result: ExtractionResult = { success: false, method: "搜索网站名称" };

  if (!siteName) {
    result.error = "未提供网站名称";
    return result;
  }

  try {
    const response = await searchClient.advancedSearch(siteName, {
      searchType: "web_summary",
      count: 5,
      needSummary: true,
      needContent: true,
    });

    if (response.web_items && response.web_items.length > 0) {
      const item = response.web_items[0];
      result.title = item.site_name || item.title;
      result.description = item.summary || item.content || item.snippet;
      result.success = true;
    } else {
      result.error = "未找到搜索结果";
    }
  } catch (error) {
    result.error = (error as Error).message;
  }

  return result;
}

// ===== AI 分析系列 =====

// 基于页面文本的 AI 分析
async function aiAnalyzeText(pageText: string): Promise<ExtractionResult> {
  const result: ExtractionResult = { success: false, method: "AI文本分析" };

  try {
    const prompt = `请分析以下网页文本，提取网站的核心信息：

【网页文本】
${pageText.substring(0, 1500)}

【任务】
1. 网站的名称/品牌是什么？（最多20字）
2. 网站的主要功能/服务是什么？（最多50字）

请以JSON格式返回：
{
  "title": "网站名称",
  "description": "网站功能描述"
}`;

    const messages = [{ role: "user" as const, content: prompt }];
    const response = await llmClient.invoke(messages, {
      model: "doubao-seed-1-6-251015",
      temperature: 0.7,
    });

    const content = response.content || "";
    const jsonMatch = content.match(/\{[\s\S]*\}/);

    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      result.title = parsed.title;
      result.description = parsed.description;
      result.success = true;
    } else {
      result.error = "AI未返回有效JSON";
    }
  } catch (error) {
    result.error = (error as Error).message;
  }

  return result;
}

// ===== 主函数：综合所有方法 =====

interface ComprehensiveResult {
  url: string;
  methods: ExtractionResult[];
  finalTitle: string;
  finalDescription: string;
  favicon?: string;
}

async function extractComprehensive(url: string): Promise<ComprehensiveResult> {
  console.log(`\n【开始综合抓取】URL: ${url}\n`);

  const results: ExtractionResult[] = [];
  let rawHtml = "";
  let siteNameFromHtml = "";

  // 阶段1：安全 HTTP 抓取（fetch + SSRF 防护，多种请求头策略）
  console.log(`【阶段1】安全HTTP抓取...`);
  const fetchMethods: FetchHtmlOptions[] = [
    { methodName: "安全GET请求" },
    { methodName: "带Referer请求", referer: "https://www.baidu.com/" },
    {
      methodName: "完整Headers请求",
      extraHeaders: {
        "Cache-Control": "no-cache",
        Pragma: "no-cache",
        "Upgrade-Insecure-Requests": "1",
      },
    },
  ];

  for (const options of fetchMethods) {
    const result = await fetchAndParse(url, options);
    results.push(result);
    console.log(`  ${result.method}: ${result.success ? "✓" : "✗"} ${result.error || ""}`);

    const raw = (result as ExtractionResult & { _rawHtml?: string })._rawHtml;
    if (result.success && raw && !rawHtml) {
      rawHtml = raw;
    }
    if (result.success && result.siteName && !siteNameFromHtml) {
      siteNameFromHtml = result.siteName;
    }

    // 已成功拿到 HTML 就不再重复请求，减少出站流量
    if (rawHtml) break;
  }

  // 阶段2：HTML 结构化解析（基于已抓取的 HTML，无额外网络请求）
  if (rawHtml) {
    console.log(`\n【阶段2】HTML结构化解析...`);
    const parseMethods = [parseMetaTags, parseJsonLd, parseMicrodata, parseOpenGraph, parseTwitterCard];

    for (const parseMethod of parseMethods) {
      const result = await parseMethod(rawHtml);
      results.push(result);
      console.log(`  ${result.method}: ${result.success ? "✓" : "✗"} ${result.error || ""}`);

      if (result.success && !siteNameFromHtml && result.siteName) {
        siteNameFromHtml = result.siteName;
      }
    }
  }

  // 阶段3：搜索引擎兜底
  console.log(`\n【阶段3】搜索引擎兜底...`);
  const searchResults = await Promise.all([
    searchDomain(url),
    searchBrand(url),
    searchSiteName(url, siteNameFromHtml),
  ]);
  results.push(...searchResults);
  searchResults.forEach((r) => {
    console.log(`  ${r.method}: ${r.success ? "✓" : "✗"} ${r.error || ""}`);
  });

  // 阶段4：AI 文本分析
  console.log(`\n【阶段4】AI文本分析...`);
  const allPageTexts = results
    .filter((r) => r.success && r.pageText)
    .map((r) => r.pageText!)
    .join("\n");

  if (allPageTexts) {
    const aiTextResult = await aiAnalyzeText(allPageTexts);
    results.push(aiTextResult);
    console.log(`  ${aiTextResult.method}: ${aiTextResult.success ? "✓" : "✗"} ${aiTextResult.error || ""}`);
  }

  // 阶段5：AI 综合归纳
  console.log(`\n【阶段5】AI综合归纳...`);

  const allTitles = results
    .filter((r) => r.success && r.title)
    .map((r) => cleanTitle(r.title!));

  const allDescriptions = results
    .filter((r) => r.success && r.description)
    .map((r) => cleanTitle(r.description!));

  const allH1s = results
    .filter((r) => r.success && r.h1 && r.h1.length > 0)
    .flatMap((r) => r.h1!.map((h) => cleanTitle(h)))
    .slice(0, 10);

  const allH2s = results
    .filter((r) => r.success && r.h2 && r.h2.length > 0)
    .flatMap((r) => r.h2!.map((h) => cleanTitle(h)))
    .slice(0, 10);

  const allSiteNames = results
    .filter((r) => r.success && r.siteName)
    .map((r) => cleanTitle(r.siteName!));

  const allKeywords = results
    .filter((r) => r.success && r.keywords && r.keywords.length > 0)
    .flatMap((r) => r.keywords!);

  console.log(`\n【信息汇总】`);
  console.log(`  - 标题数: ${allTitles.length}`);
  console.log(`  - 描述数: ${allDescriptions.length}`);
  console.log(`  - H1数: ${allH1s.length}`);
  console.log(`  - H2数: ${allH2s.length}`);
  console.log(`  - 网站名数: ${allSiteNames.length}`);
  console.log(`  - 关键词数: ${allKeywords.length}`);

  // AI 综合
  let finalTitle = "暂未获取到有效信息";
  let finalDescription = "点击查看详情";

  if (allTitles.length > 0 || allDescriptions.length > 0 || allH1s.length > 0) {
    const prompt = `请综合以下所有信息，为这个网站生成一个准确的标题和副标题。

【所有收集到的信息】

【标题候选】
${allTitles.slice(0, 10).map((t, i) => `${i + 1}. ${t}`).join("\n")}

【描述候选】
${allDescriptions.slice(0, 10).map((d, i) => `${i + 1}. ${d}`).join("\n")}

【H1标签】
${allH1s.map((h, i) => `${i + 1}. ${h}`).join("\n")}

【H2标签】
${allH2s.map((h, i) => `${i + 1}. ${h}`).join("\n")}

【网站名称】
${allSiteNames.map((n, i) => `${i + 1}. ${n}`).join("\n")}

【关键词】
${allKeywords.slice(0, 20).join(", ")}

【页面文本摘要】
${allPageTexts.substring(0, 1000)}

【任务要求】
1. 标题（最多16字）：应该是网站的品牌名、产品名或核心主题
2. 副标题（最多32字）：描述网站的主要功能、服务或特色

【生成规则】
- 优先使用品牌名/网站名称作为标题
- 标题要简洁有力，一眼就能看出是什么
- 副标题要概括性强，说明这个网站是干嘛的
- 英文品牌名保留英文，中文网站使用中文

【输出格式】
请严格按照以下JSON格式输出（不要包含任何其他文字）：
{
  "title": "标题（最多16字）",
  "subtitle": "副标题（最多32字）"
}`;

    try {
      const messages = [{ role: "user" as const, content: prompt }];
      const response = await llmClient.invoke(messages, {
        model: "doubao-seed-1-6-251015",
        temperature: 0.7,
      });

      const content = response.content || "";
      const jsonMatch = content.match(/\{[\s\S]*\}/);

      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        finalTitle = cleanTitle(parsed.title).substring(0, 16);
        finalDescription = cleanTitle(parsed.subtitle).substring(0, 32);
      }
    } catch (error) {
      console.error("【AI综合归纳失败】:", error);
    }
  }

  // 保底：如果 AI 也失败，使用最佳匹配
  if (finalTitle === "暂未获取到有效信息") {
    if (allSiteNames.length > 0) {
      finalTitle = allSiteNames[0].substring(0, 16);
    } else if (allH1s.length > 0) {
      finalTitle = allH1s[0].substring(0, 16);
    } else if (allTitles.length > 0) {
      finalTitle = allTitles[0].substring(0, 16);
    }
  }

  if (finalDescription === "点击查看详情") {
    if (allDescriptions.length > 0) {
      finalDescription = allDescriptions[0].substring(0, 32);
    } else if (allH1s.length > 1) {
      finalDescription = allH1s[1].substring(0, 32);
    } else if (allH2s.length > 0) {
      finalDescription = allH2s[0].substring(0, 32);
    }
  }

  // 提取 favicon（相对路径转绝对路径）
  const favicon = results
    .filter((r) => r.success && r.favicon)
    .map((r) => resolveUrl(r.favicon!, url))
    .filter((f): f is string => !!f)[0];

  console.log(`\n【最终结果】`);
  console.log(`  - 标题: ${finalTitle}`);
  console.log(`  - 副标题: ${finalDescription}`);
  console.log(`  - favicon: ${favicon || "无"}`);

  return {
    url,
    methods: results,
    finalTitle,
    finalDescription,
    favicon,
  };
}

export { extractComprehensive };
export type { ComprehensiveResult, ExtractionResult };
