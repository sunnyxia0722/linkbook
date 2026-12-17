import { NextRequest, NextResponse } from "next/server";
import { searchClient } from "@/lib/search-client";
import { llmClient } from "@/lib/llm-client";
import { safeFetch } from "@/lib/ssrf-guard";

// 标题清理函数（增强版，去除更多干扰内容）
const cleanTitle = (text: string): string => {
  if (!text) return "";

  let cleaned = text;

  // 1. 去除HTML标签
  cleaned = cleaned.replace(/<[^>]*>/g, '');

  // 2. 去除URL协议前缀（防止URL泄漏）
  cleaned = cleaned.replace(/^https?:\/\//i, '');
  cleaned = cleaned.replace(/^www\./i, '');

  // 3. 去除域名和路径（更严格）
  // 移除包含顶级域名的部分
  cleaned = cleaned.replace(/[a-zA-Z0-9\-_]+\.(com|cn|org|net|io|me|app|edu|gov|mil|int|biz|info|co|ai|tech|dev)(\/[^\s]*)?/gi, '');

  // 4. 去除模板代码符号（Angular、React、Vue等）
  cleaned = cleaned.replace(/\{\{.*?\}\}/g, '');  // Angular/Vue双花括号
  cleaned = cleaned.replace(/\$\{.*?\}/g, '');   // ES6模板字符串
  cleaned = cleaned.replace(/\{\s*.*?\s*\}/g, ''); // React单花括号（简化版）

  // 5. 去除函数调用和方法链
  cleaned = cleaned.replace(/\.[a-zA-Z]+\s*\(/g, ''); // .substring(、.replace(等
  cleaned = cleaned.replace(/\)/g, ''); // 去除右括号

  // 6. 去除JavaScript表达式
  cleaned = cleaned.replace(/\$\.[a-zA-Z]+/g, ''); // $scope、$state等
  cleaned = cleaned.replace(/ng-[a-zA-Z]+/g, ''); // ng-bind、ng-model等
  cleaned = cleaned.replace(/\s[A-Za-z]+\.[A-Za-z]+\s/g, ' '); // obj.prop模式

  // 7. 去除逻辑运算符
  cleaned = cleaned.replace(/\s*\|\|\s*/g, ''); // ||
  cleaned = cleaned.replace(/\s*&&\s*/g, '');  // &&
  cleaned = cleaned.replace(/\s*\?\s*/g, '');   // ?
  cleaned = cleaned.replace(/\s*:\s*/g, '：');   // :替换为中文冒号

  // 8. 去除乱码和转义字符
  cleaned = cleaned.replace(/\\u[0-9a-fA-F]{4}/g, ''); // \uXXXX
  cleaned = cleaned.replace(/\\x[0-9a-fA-F]{2}/g, '');  // \xXX
  cleaned = cleaned.replace(/\\[nrt]/g, '');            // \n \r \t
  cleaned = cleaned.replace(/&#?[a-z0-9]+;/gi, '');     // HTML实体和数字实体

  // 9. 去除不必要的符号
  cleaned = cleaned.replace(/\s*\+\s*/g, '');           // 加号
  cleaned = cleaned.replace(/\s*&amp;\s*/g, '');       // &amp;
  cleaned = cleaned.replace(/\s*&nbsp;\s*/g, ' ');      // &nbsp;
  cleaned = cleaned.replace(/;/g, '');                // 分号
  cleaned = cleaned.replace(/=/g, '');                // 等号

  // 10. 去除特殊符号和乱码（版权符号、商标符号、数学符号等）
  cleaned = cleaned.replace(/[©®™°√×÷±≤≥≠∞∂∇∑∏πΩαβγδεζηθικλμνξοπρστυφχψω]/g, '');
  cleaned = cleaned.replace(/[←→↑↓↔↕↖↗↘↙]/g, ''); // 箭头符号
  cleaned = cleaned.replace(/[◆◇○●□■△▲▽▼☆★]/g, ''); // 几何符号
  cleaned = cleaned.replace(/[⬤⬥⬦⬧⬨⬩⬪⬫]/g, ''); // 更多几何符号
  cleaned = cleaned.replace(/[⏎⏸⏹⏺⏭⏮⏯]/g, ''); // 媒体符号
  cleaned = cleaned.replace(/[▶️⏩⏪⏫⏬]/g, ''); // 更多媒体符号

  // 11. 去除Emoji和特殊Unicode字符
  cleaned = cleaned.replace(/[\u{1F000}-\u{1FFFF}]/gu, ''); // Emoji和各种特殊符号
  cleaned = cleaned.replace(/[\u{2600}-\u{26FF}]/gu, ''); // 各种符号（天气、交通等）
  cleaned = cleaned.replace(/[\u{2700}-\u{27BF}]/gu, ''); // 装饰符号
  cleaned = cleaned.replace(/[\u{2B00}-\u{2BFF}]/gu, ''); // 箭头和数学符号
  cleaned = cleaned.replace(/[\u{1F300}-\u{1F5FF}]/gu, ''); // 符号和象形文字
  cleaned = cleaned.replace(/[\u{1F600}-\u{1F64F}]/gu, ''); // 表情符号
  cleaned = cleaned.replace(/[\u{1F680}-\u{1F6FF}]/gu, ''); // 交通和地图符号
  cleaned = cleaned.replace(/[\u{1F900}-\u{1F9FF}]/gu, ''); // 补充符号和象形文字
  cleaned = cleaned.replace(/[\u{1FA00}-\u{1FA6F}]/gu, ''); // 扩展符号
  cleaned = cleaned.replace(/[\u{1FA70}-\u{1FAFF}]/gu, ''); // 更多扩展符号

  // 12. 去除常见的乱码符号
  cleaned = cleaned.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, ''); // 控制字符
  cleaned = cleaned.replace(/[\ufeff\u200b-\u200f]/g, ''); // 零宽字符
  cleaned = cleaned.replace(/[\u2028\u2029]/g, ''); // 换行符号
  cleaned = cleaned.replace(/[\u2060-\u206f]/g, ''); // 格式控制字符

  // 13. 去除连续的特殊字符（只保留必要的标点）
  cleaned = cleaned.replace(/[^\u4e00-\u9fa5\u3000-\u303f\uff00-\uffef\u3040-\u309f\u30a0-\u30ffa-zA-Z0-9\s，。！？、；：""''（）【】《》—…,.!?;:"'()\[\]\-]/g, ' ');

  // 14. 去除多余空格
  cleaned = cleaned.replace(/\s+/g, ' ').trim();

  // 15. 如果结果为空或只包含特殊符号，返回空字符串
  if (!cleaned || cleaned.length === 0) {
    return "";
  }

  // 16. 去除开头和结尾的标点符号
  cleaned = cleaned.replace(/^[，。！？、；：""''（）【】《》—…,.!?;:"'\[\]\-\s]+/, '');
  cleaned = cleaned.replace(/[，。！？、；：""''（）【】《》—…,.!?;:"'\[\]\-\s]+$/, '');

  // 17. 如果清理后的文本还是像URL（比如只剩下域名），直接返回空
  const urlPatterns = [
    /^(?:[a-zA-Z0-9\-_]+\.)+[a-zA-Z]{2,}$/,
    /^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/,
  ];
  for (const pattern of urlPatterns) {
    if (pattern.test(cleaned)) {
      console.log(`【cleanTitle】清理后仍为URL格式，返回空: ${cleaned}`);
      return "";
    }
  }

  return cleaned.trim();
};

// 从HTML中提取favicon
const extractFavicon = (html: string, baseUrl: string): string | null => {
  try {
    // 1. 尝试从link标签提取
    const linkMatches = html.matchAll(/<link[^>]*rel=["'](?:icon|shortcut icon|apple-touch-icon)["'][^>]*>/gi);
    for (const match of linkMatches) {
      const hrefMatch = match[0].match(/href=["']([^"']+)["']/i);
      if (hrefMatch && hrefMatch[1]) {
        let faviconUrl = hrefMatch[1];
        // 处理相对路径
        if (faviconUrl.startsWith('//')) {
          const urlObj = new URL(baseUrl);
          faviconUrl = urlObj.protocol + faviconUrl;
        } else if (faviconUrl.startsWith('/')) {
          const urlObj = new URL(baseUrl);
          faviconUrl = urlObj.origin + faviconUrl;
        } else if (!faviconUrl.startsWith('http')) {
          const urlObj = new URL(baseUrl);
          faviconUrl = urlObj.origin + '/' + faviconUrl;
        }
        return faviconUrl;
      }
    }

    // 2. 使用默认favicon路径
    const urlObj = new URL(baseUrl);
    return `${urlObj.origin}/favicon.ico`;
  } catch (error) {
    console.error("提取favicon失败:", error);
    return null;
  }
};

// 从HTML中提取标题（优先级：og:title > twitter:title > title > h1）
const extractTitle = (html: string): string => {
  try {
    // 1. 尝试从og:title提取
    const ogTitleMatch = html.match(/<meta[^>]*property=["']og:title["'][^>]*content=["']([^"']+)["']/i);
    if (ogTitleMatch) {
      const title = cleanTitle(ogTitleMatch[1]);
      if (title && title.length > 0) {
        return title;
      }
    }

    // 2. 尝试从twitter:title提取
    const twitterTitleMatch = html.match(/<meta[^>]*name=["']twitter:title["'][^>]*content=["']([^"']+)["']/i);
    if (twitterTitleMatch) {
      const title = cleanTitle(twitterTitleMatch[1]);
      if (title && title.length > 0) {
        return title;
      }
    }

    // 3. 从title标签提取
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    if (titleMatch) {
      const title = cleanTitle(titleMatch[1].trim());
      if (title && title.length > 0) {
        return title;
      }
    }

    // 4. 从h1标签提取
    const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    if (h1Match) {
      const title = cleanTitle(h1Match[1].trim());
      if (title && title.length > 0) {
        return title;
      }
    }

    return "";
  } catch (error) {
    console.error("提取标题失败:", error);
    return "";
  }
};

// 从HTML中提取描述（优先级：og:description > twitter:description > meta description）
const extractDescription = (html: string): string => {
  try {
    // 1. 尝试从og:description提取
    const ogDescMatch = html.match(/<meta[^>]*property=["']og:description["'][^>]*content=["']([^"']+)["']/i);
    if (ogDescMatch) {
      const desc = cleanTitle(ogDescMatch[1]);
      if (desc && desc.length > 0) {
        return desc;
      }
    }

    // 2. 尝试从twitter:description提取
    const twitterDescMatch = html.match(/<meta[^>]*name=["']twitter:description["'][^>]*content=["']([^"']+)["']/i);
    if (twitterDescMatch) {
      const desc = cleanTitle(twitterDescMatch[1]);
      if (desc && desc.length > 0) {
        return desc;
      }
    }

    // 3. 从meta description提取
    const metaDescMatch = html.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']+)["']/i);
    if (metaDescMatch) {
      const desc = cleanTitle(metaDescMatch[1]);
      if (desc && desc.length > 0) {
        return desc;
      }
    }

    return "";
  } catch (error) {
    console.error("提取描述失败:", error);
    return "";
  }
};

// 爬虫高手AI判断函数（识别有效数据）
async function aiJudgeAndSummarize(
  url: string,
  extractedInfo: any
): Promise<{ title: string; subtitle: string }> {
  try {
    console.log("【爬虫高手AI判断】开始分析...");

    // 构建信息汇总（按优先级排序）
    let infoSummary = `网站URL: ${url}\n\n可用信息来源（按优先级排序）：\n`;
    let hasInfo = false;

    // 优先级1：HTML爬取（直接抓取，最可靠）
    if (extractedInfo.htmlTitle) {
      infoSummary += `1. 【最优先】HTML页面标题: ${extractedInfo.htmlTitle}\n`;
      hasInfo = true;
    }
    if (extractedInfo.htmlDescription) {
      infoSummary += `   HTML页面描述: ${extractedInfo.htmlDescription.substring(0, 200)}\n`;
    }
    if (extractedInfo.ogSiteName) {
      infoSummary += `   Open Graph网站名: ${extractedInfo.ogSiteName}\n`;
    }

    // 优先级4：搜索引擎验证（交叉验证）
    if (extractedInfo.searchTitle) {
      infoSummary += `4. 【辅助验证】搜索引擎验证标题: ${extractedInfo.searchTitle}\n`;
      hasInfo = true;
    }
    if (extractedInfo.searchDescription) {
      infoSummary += `   搜索引擎验证描述: ${extractedInfo.searchDescription.substring(0, 200)}\n`;
    }

    // 其他信息
    if (extractedInfo.htmlH1s) {
      infoSummary += `5. H1标签内容: ${extractedInfo.htmlH1s.join('; ')}\n`;
    }
    if (extractedInfo.htmlH2s) {
      infoSummary += `6. H2标签内容: ${extractedInfo.htmlH2s.join('; ')}\n`;
    }
    if (extractedInfo.htmlAlts && extractedInfo.htmlAlts.length > 0) {
      infoSummary += `7. 图片alt属性: ${extractedInfo.htmlAlts.join('; ')}\n`;
    }
    if (extractedInfo.htmlFirstParagraph) {
      infoSummary += `8. 正文第一段: ${extractedInfo.htmlFirstParagraph.substring(0, 200)}\n`;
    }
    if (extractedInfo.brandSearchTitle) {
      infoSummary += `9. 品牌名搜索标题: ${extractedInfo.brandSearchTitle}\n`;
    }
    if (extractedInfo.siteNameSearchTitle) {
      infoSummary += `10. 网站名称搜索标题: ${extractedInfo.siteNameSearchTitle}\n`;
    }

    // 【新增】页面纯文本内容（兜底方案）
    if (extractedInfo.pageText) {
      infoSummary += `11. 【兜底】页面纯文本内容（前2000字）:\n${extractedInfo.pageText}\n`;
      hasInfo = true;
      console.log(`【AI判断】使用页面纯文本作为兜底方案，长度: ${extractedInfo.pageText.length}字`);
    }

    // 优先级5：地址栏标题（前端传递，作为保底）
    if (extractedInfo.addressBarTitle) {
      infoSummary += `12. 【保底】地址栏标题（前端传递）: ${extractedInfo.addressBarTitle}\n`;
      hasInfo = true;
    }

    // 如果没有收集到任何信息，返回空值
    if (!hasInfo) {
      console.log("【爬虫高手AI判断】没有收集到任何信息");
      return { title: "", subtitle: "" };
    }

    const prompt = `你是一个DA爬虫高手（数据分析师+爬虫高手），擅长识别网站的真实有效信息，避免被反爬虫的假信息欺骗。

网站URL: ${url}

${infoSummary}

你的任务：
1. 分析所有可用信息，识别哪个是真实有效的标题
2. 优先级：HTML页面标题（最可靠）> 搜索引擎验证 > 页面纯文本内容 > 地址栏标题
3. 【重要】如果标题和描述都无法获取，请重点分析"页面纯文本内容"，从中提炼网站的核心主题和功能
4. 【重要】分析页面纯文本时，关注：出现频率高的关键词、网站自我介绍文字、功能描述文字
5. 标题（最多20字）：必须是简短的品牌名或简称，如"哔哩哔哩"、"知乎"、"GitHub"
6. 副标题（最多30字）：简要描述网站的主要功能，如"知名视频网站"、"在线问答社区"
7. 【最重要】绝对不能包含URL、域名（如www.example.com）、IP地址、路径（如/page/index.html）
8. 绝对不能包含代码、乱码、特殊符号（如<>{}[]()|\\等）
9. 必须是可读的自然语言（中文或英文），可以是纯中文、纯英文或中英文混合
10. 识别并过滤反爬虫的假信息（如"访问被拒绝"、"需要登录"、"检测到异常访问"、"验证码"等）
11. 综合多种信息源，交叉验证，确保准确性
12. 直接抓取到的HTML页面标题和meta标签信息最可靠，优先采纳
13. 【兜底策略】如果所有方法都失败，但页面纯文本内容有效，请基于文本内容智能推断网站主题

【禁止的格式示例】：
- ❌ 错误：https://www.bilibili.com（这是URL）
- ❌ 错误：www.zhihu.com（这是域名）
- ❌ 错误：https://github.com/features（包含路径）
- ❌ 错误：http://192.168.1.1（IP地址）
- ❌ 错误：Access Denied（反爬虫信息）
- ❌ 错误：Page Not Found（错误信息）

【正确的格式示例】：
- ✅ 正确：哔哩哔哩（品牌名）
- ✅ 正确：知乎（品牌名）
- ✅ 正确：GitHub（品牌名）
- ✅ 正确：MOOC（品牌名）
- ✅ 正确：豆瓣（品牌名）
- ✅ 正确：Stack Overflow（品牌名）

参考案例：
- https://www.bilibili.com | 标题：哔哩哔哩 | 副标题：知名视频弹幕网站
- https://www.zhihu.com | 标题：知乎 | 副标题：中文问答社区
- https://github.com | 标题：GitHub | 副标题：代码托管平台
- https://www.icourse163.org | 标题：MOOC | 副标题：在线课程平台
- https://www.douban.com | 标题：豆瓣 | 副标题：电影读书社区

请按以下JSON格式返回（不要包含其他文字）：
{
  "title": "品牌名（最多20字，必须是真实品牌名或中文名，绝对不能是URL）",
  "subtitle": "功能描述（最多30字）"
}`;

    const response = await llmClient.invoke([
      { role: "user", content: prompt }
    ], {
      model: "doubao-seed-1-6-251015"
    });

    const content = response.content || "";
    console.log("【爬虫高手AI判断】原始响应:", content);

    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const result = JSON.parse(jsonMatch[0]);
      let title = cleanTitle(result.title);
      let subtitle = cleanTitle(result.subtitle);

      console.log("【爬虫高手AI判断】AI原始生成:", { title, subtitle });

      // 第一轮质量检测：确保标题和副标题都是有效自然语言
      if (!detectTextQuality(title) || !detectTextQuality(subtitle)) {
        console.log("【爬虫高手AI判断】第一轮质量检测失败");
        console.log("【爬虫高手AI判断】标题质量:", detectTextQuality(title) ? "通过" : "失败");
        console.log("【爬虫高手AI判断】副标题质量:", detectTextQuality(subtitle) ? "通过" : "失败");
        return { title: "", subtitle: "" };
      }

      // 第二轮严格验证：确保不包含任何URL特征
      if (isUrlLike(title)) {
        console.log("【爬虫高手AI判断】标题疑似URL格式，拒绝使用:", title);
        return { title: "", subtitle: "" };
      }
      if (isUrlLike(subtitle)) {
        console.log("【爬虫高手AI判断】副标题疑似URL格式，拒绝使用:", subtitle);
        return { title: "", subtitle: "" };
      }

      console.log("【爬虫高手AI判断】最终结果:", { title, subtitle });
      return { title, subtitle };
    }

    console.log("【爬虫高手AI判断】JSON解析失败");
    return { title: "", subtitle: "" };
  } catch (error) {
    console.error("【爬虫高手AI判断】失败:", error);
    return { title: "", subtitle: "" };
  }
}

// 检测文本是否像URL（更严格的检测）
function isUrlLike(text: string): boolean {
  if (!text) return false;

  const trimmedText = text.trim();

  // 严格的URL模式检测
  const urlPatterns = [
    /^https?:\/\//i,           // http://或https://开头
    /^www\./i,                  // www.开头
    /^[a-zA-Z0-9\-_]+\.[a-zA-Z0-9\-_]+\.[a-zA-Z]{2,}/,  // 域名格式（包含子域名）
    /^(?:[a-zA-Z0-9\-_]+\.)+[a-zA-Z]{2,}/,  // 多级域名格式
  ];

  for (const pattern of urlPatterns) {
    if (pattern.test(trimmedText)) {
      return true;
    }
  }

  // 检测是否包含过多点号（可能是域名）
  const dotCount = (trimmedText.match(/\./g) || []).length;
  if (dotCount >= 2 && trimmedText.includes('http')) {
    return true;
  }

  return false;
}

// 检测文本质量（是否为有效自然语言）
function detectTextQuality(text: string): boolean {
  if (!text) return false;

  const trimmedText = text.trim();
  if (trimmedText.length === 0) return false;

  // 严格检测是否是URL或域名
  const urlPatterns = [
    /^https?:\/\//i,           // http://或https://开头
    /^www\./i,                  // www.开头
    /\.(com|cn|org|net|io|me|app|edu|gov|mil|int|biz|info|co|ai|tech|dev)$/i,  // 常见顶级域名结尾
    /^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}/,  // IP地址
    /^[a-zA-Z0-9\-_]+\.[a-zA-Z0-9\-_]+\.[a-zA-Z]{2,}$/,  // 域名格式
    /^[a-zA-Z0-9\-_]+\/[a-zA-Z0-9\-_\/\?=&%]+$/,  // 路径格式
  ];

  for (const pattern of urlPatterns) {
    if (pattern.test(trimmedText)) {
      console.log(`【质量检测】识别为URL格式: ${trimmedText}`);
      return false;
    }
  }

  // 检测是否包含过多域名特征
  const domainFeatures = trimmedText.match(/[a-zA-Z0-9\-_]+\.[a-zA-Z]{2,}/g);
  if (domainFeatures && domainFeatures.length > 2) {
    console.log(`【质量检测】包含过多域名特征: ${trimmedText}`);
    return false;
  }

  // 检测是否包含过多URL分隔符
  const urlSeparators = (trimmedText.match(/[\/&=?%]/g) || []).length;
  if (urlSeparators > 3) {
    console.log(`【质量检测】包含过多URL分隔符: ${trimmedText}`);
    return false;
  }

  // 检测是否是纯数字或只有极少数字符
  const cleanText = trimmedText.replace(/[\s\-_\.\/\\]/g, '');
  if (cleanText.length < 2) {
    console.log(`【质量检测】有效字符太少: ${trimmedText}`);
    return false;
  }

  // 检测是否包含过多特殊字符（可能是代码）
  const specialChars = trimmedText.match(/[<>{}[\]()|\\]/g);
  if (specialChars && specialChars.length > 3) {
    console.log(`【质量检测】包含过多代码符号: ${trimmedText}`);
    return false;
  }

  // 检测是否包含常见乱码特征
  const garbagePatterns = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g;
  if (garbagePatterns.test(trimmedText)) {
    console.log(`【质量检测】包含乱码字符: ${trimmedText}`);
    return false;
  }

  // 检测中文字符比例（至少应该有一些中文或英文）
  const chineseChars = trimmedText.match(/[\u4e00-\u9fa5]/g);
  const englishChars = trimmedText.match(/[a-zA-Z]/g);

  const chineseCount = chineseChars ? chineseChars.length : 0;
  const englishCount = englishChars ? englishChars.length : 0;

  // 如果没有中文，至少需要4个英文字符
  if (chineseCount === 0 && englishCount < 4) {
    console.log(`【质量检测】中英文字符太少: 中文${chineseCount}字, 英文${englishCount}字`);
    return false;
  }

  // 检测是否包含明显的反爬虫提示词
  const antiBotKeywords = [
    '访问被拒绝', '需要登录', '验证码', '验证', '检测到异常',
    'access denied', 'forbidden', 'unauthorized', 'captcha',
    '请登录', '请验证', '登录后', '访问受限'
  ];

  for (const keyword of antiBotKeywords) {
    if (trimmedText.toLowerCase().includes(keyword.toLowerCase())) {
      console.log(`【质量检测】包含反爬虫关键词: ${keyword}`);
      return false;
    }
  }

  return true;
}

// 从HTML中提取所有可能的文本信息（增强版）
const extractAllTextInfo = (html: string, url: string) => {
  try {
    const info: any = {};

    // 1. 提取所有meta标签
    const metaMatches = html.matchAll(/<meta[^>]*name=["']([^"']+)["'][^>]*content=["']([^"']+)["']/gi);
    for (const match of metaMatches) {
      if (!info[match[1]]) {
        info[match[1]] = cleanTitle(match[2]);
      }
    }

    // 2. 提取所有og标签
    const ogMatches = html.matchAll(/<meta[^>]*property=["']og:([^"']+)["'][^>]*content=["']([^"']+)["']/gi);
    for (const match of ogMatches) {
      const key = `og_${match[1]}`;
      if (!info[key]) {
        info[key] = cleanTitle(match[2]);
      }
    }

    // 3. 提取所有标题标签
    const h1Matches = html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/gi);
    const h1Texts = [];
    for (const match of h1Matches) {
      const text = cleanTitle(match[1]);
      if (text && text.length > 0) {
        h1Texts.push(text);
      }
    }
    info.h1s = h1Texts.slice(0, 3); // 最多取3个h1

    // 4. 提取所有H2标签
    const h2Matches = html.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/gi);
    const h2Texts = [];
    for (const match of h2Matches) {
      const text = cleanTitle(match[1]);
      if (text && text.length > 0) {
        h2Texts.push(text);
      }
    }
    info.h2s = h2Texts.slice(0, 3); // 最多取3个h2

    // 5. 提取所有图片alt属性
    const imgMatches = html.matchAll(/<img[^>]*alt=["']([^"']+)["']/gi);
    const altTexts = [];
    for (const match of imgMatches) {
      const text = cleanTitle(match[1]);
      if (text && text.length > 5 && altTexts.length < 5) {
        altTexts.push(text);
      }
    }
    info.alts = altTexts;

    // 6. 提取正文第一段
    const pMatches = html.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi);
    for (const match of pMatches) {
      const text = cleanTitle(match[1]);
      if (text && text.length > 20 && !info.firstParagraph) {
        info.firstParagraph = text.substring(0, 200);
        break;
      }
    }

    // 7. 提取title标签
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    if (titleMatch) {
      info.title = cleanTitle(titleMatch[1].trim());
    }

    // 8. 提取页面纯文本内容（新增：让AI基于页面内容分析）
    let pageText = "";

    // 移除script、style、noscript等标签及其内容
    let cleanHtml = html.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
                        .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
                        .replace(/<noscript[^>]*>[\s\S]*?<\/noscript>/gi, "")
                        .replace(/<code[^>]*>[\s\S]*?<\/code>/gi, "")
                        .replace(/<pre[^>]*>[\s\S]*?<\/pre>/gi, "")
                        .replace(/<!--[\s\S]*?-->/g, ""); // 移除HTML注释

    // 移除所有HTML标签，只保留文本
    const textOnly = cleanHtml.replace(/<[^>]+>/g, " ");

    // 清理多余空白字符
    pageText = textOnly.replace(/\s+/g, " ").trim();

    // 限制在2000字以内
    if (pageText.length > 2000) {
      pageText = pageText.substring(0, 2000);
    }

    // 检查文本质量（过滤乱码和代码）
    if (pageText && pageText.length > 100) {
      info.pageText = pageText;
      console.log(`【页面文本提取】成功提取${pageText.length}字页面文本`);
    }

    return info;
  } catch (error) {
    console.error("提取文本信息失败:", error);
    return {};
  }
};

// 爬虫高手的3步智能抓取法（带进度回调）
async function smartFetch(
  url: string,
  pageTitle?: string,
  onProgress?: (step: number, method: string, message: string, detail: string, resultType: 'success' | 'fail' | 'processing', error?: string) => void
) {
  // 修复URL格式：如果没有http://或https://，自动添加https://
  let fixedUrl = url.trim();
  if (!fixedUrl.startsWith('http://') && !fixedUrl.startsWith('https://')) {
    fixedUrl = 'https://' + fixedUrl;
    console.log(`【URL修复】自动添加https://前缀: ${fixedUrl}`);
  }

  let domain = "";
  try {
    const urlObj = new URL(fixedUrl);
    domain = urlObj.hostname;
    console.log(`\n========== 开始DA爬虫高手智能抓取 ==========`);
    console.log(`URL: ${fixedUrl}`);
    console.log(`域名: ${domain}\n`);

    onProgress?.(0, '准备阶段', '已获取到地址', `URL: ${fixedUrl}`, 'success');
  } catch (error) {
    console.error(`【URL解析失败】`, error);
    onProgress?.(0, '准备阶段', 'URL格式错误', `请检查URL格式`, 'fail', String(error));
    return {
      title: "暂未获取到有效信息",
      subtitle: "",
      favicon: null
    };
  }

  const extractedInfo: any = {};
  extractedInfo.originalUrl = fixedUrl;
  extractedInfo.domain = domain;

  // ========== 方法1：直接获取地址栏标题（最真实）==========
  onProgress?.(1, '方法1：地址栏标题', '正在获取地址栏标题...', `最真实的网页标题`, 'processing');
  console.log(`\n【方法1】获取地址栏标题...`);

  let addressBarTitle = "";

  // 1.1 优先使用前端传递的地址栏标题
  if (pageTitle && pageTitle.length > 0) {
    addressBarTitle = cleanTitle(pageTitle);
    extractedInfo.addressBarTitle = addressBarTitle;
    console.log(`【方法1.1】地址栏标题获取成功: "${addressBarTitle.substring(0, 30)}..."`);
    onProgress?.(1, '方法1：地址栏标题', '✓ 地址栏标题获取成功', `标题: ${addressBarTitle}`, 'success');
  } else {
    console.log(`【方法1.1】未提供地址栏标题`);
    onProgress?.(1, '方法1：地址栏标题', '✗ 地址栏标题为空', '继续尝试其他方法', 'fail', '前端未传递标题');
  }

  // ========== 方法2：深度爬取HTML内容（多种提取方法）==========
  onProgress?.(2, '方法2：深度HTML爬取', '正在爬取HTML内容...', `访问: ${domain}`, 'processing');
  console.log(`\n【方法2】深度HTML爬取...`);

  let htmlParseSuccess = false;
  let htmlContent = "";
  let finalUrl = fixedUrl; // 跟踪重定向后的URL

  try {
    // 方法2.1：尝试直接访问（经过 SSRF 防护：协议白名单 + 内网IP拦截 + 重定向逐个校验）
    console.log(`【方法2.1】尝试直接访问: ${fixedUrl}`);
    onProgress?.(2, '方法2：深度HTML爬取', '正在直接访问网站...', `URL: ${fixedUrl}`, 'processing');

    let response = await safeFetch(fixedUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      },
      maxRedirects: 3
    });

    if (response.ok) {
      htmlContent = await response.text();
      console.log(`【方法2.1】直接访问成功，HTML长度: ${htmlContent.length} 字符`);
      onProgress?.(2, '方法2：深度HTML爬取', '✓ 直接访问成功', `HTML长度: ${htmlContent.length} 字符`, 'success');
    } else {
      console.log(`【方法2.1】直接访问失败: ${response.status} ${response.statusText}`);
      onProgress?.(2, '方法2：深度HTML爬取', '✗ 直接访问失败', `状态码: ${response.status} ${response.statusText}`, 'fail', `HTTP ${response.status}`);
    }
  } catch (error) {
    console.log(`【方法2.1】直接访问异常:`, (error as Error).message);
    onProgress?.(2, '方法2：深度HTML爬取', '✗ 直接访问异常', `原因: ${(error as Error).message}`, 'fail', (error as Error).message);
  }

  // 方法2.2：如果直接访问失败，尝试带Referer
  if (!htmlContent) {
    try {
      console.log(`【方法2.2】尝试带Referer访问`);
      onProgress?.(2, '方法2：深度HTML爬取', '正在尝试带Referer访问...', `Referer: https://www.google.com`, 'processing');

      const response = await safeFetch(fixedUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Referer': 'https://www.google.com',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
          'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        },
        maxRedirects: 3
      });

      if (response.ok) {
        htmlContent = await response.text();
        console.log(`【方法2.2】带Referer访问成功，HTML长度: ${htmlContent.length} 字符`);
        onProgress?.(2, '方法2：深度HTML爬取', '✓ 带Referer访问成功', `HTML长度: ${htmlContent.length} 字符`, 'success');
      } else {
        console.log(`【方法2.2】带Referer访问失败: ${response.status}`);
        onProgress?.(2, '方法2：深度HTML爬取', '✗ 带Referer访问失败', `状态码: ${response.status}`, 'fail', `HTTP ${response.status}`);
      }
    } catch (error) {
      console.log(`【方法2.2】带Referer访问异常:`, (error as Error).message);
      onProgress?.(2, '方法2：深度HTML爬取', '✗ 带Referer访问异常', `原因: ${(error as Error).message}`, 'fail', (error as Error).message);
    }
  }

  // 提取所有文本信息
  if (htmlContent) {
    const textInfo = extractAllTextInfo(htmlContent, finalUrl);

    // 提取favicon
    const faviconUrl = extractFavicon(htmlContent, finalUrl);
    if (faviconUrl) {
      extractedInfo.favicon = faviconUrl;
      console.log(`【方法2】成功提取favicon: ${faviconUrl}`);
      onProgress?.(2, '方法2：深度HTML爬取', '✓ 成功提取favicon', `URL: ${faviconUrl}`, 'success');
    } else {
      console.log(`【方法2】未找到favicon`);
      onProgress?.(2, '方法2：深度HTML爬取', '✗ 未找到favicon', '继续尝试其他方法', 'fail', '未找到favicon标签');
    }

    // 优先级：og:title > title > h1
    const htmlTitle = textInfo.og_title || textInfo.title || (textInfo.h1s && textInfo.h1s[0]) || "";
    const htmlDescription = textInfo.og_description || textInfo.description || "";

    if (htmlTitle) {
      extractedInfo.htmlTitle = htmlTitle;
      extractedInfo.htmlDescription = htmlDescription;
      console.log(`【方法2】HTML解析成功，标题: "${htmlTitle.substring(0, 30)}..."`);
      onProgress?.(2, '方法2：深度HTML爬取', '✓ HTML解析成功', `标题: ${htmlTitle}`, 'success');
      htmlParseSuccess = true;
    } else {
      console.log(`【方法2】HTML解析成功，但未找到有效标题`);
      onProgress?.(2, '方法2：深度HTML爬取', '✗ 未找到有效标题', '已提取页面文本，继续尝试', 'fail', '未找到title/og:title/h1');
    }

    // 收集更多信息供AI判断
    if (textInfo.h1s && textInfo.h1s.length > 0) {
      extractedInfo.htmlH1s = textInfo.h1s;
      console.log(`【方法2】找到${textInfo.h1s.length}个H1标签`);
    }
    if (textInfo.h2s && textInfo.h2s.length > 0) {
      extractedInfo.htmlH2s = textInfo.h2s;
      console.log(`【方法2】找到${textInfo.h2s.length}个H2标签`);
    }
    if (textInfo.alts && textInfo.alts.length > 0) {
      extractedInfo.htmlAlts = textInfo.alts;
      console.log(`【方法2】找到${textInfo.alts.length}个图片alt`);
    }
    if (textInfo.firstParagraph) {
      extractedInfo.htmlFirstParagraph = textInfo.firstParagraph;
    }
    if (textInfo.og_site_name) {
      extractedInfo.ogSiteName = textInfo.og_site_name;
    }
    if (textInfo.og_image) {
      extractedInfo.ogImage = textInfo.og_image;
    }
    // 【新增】提取页面纯文本内容作为兜底方案
    if (textInfo.pageText) {
      extractedInfo.pageText = textInfo.pageText;
      console.log(`【方法2】提取到页面纯文本${textInfo.pageText.length}字，已保存作为AI分析的兜底方案`);
      onProgress?.(2, '方法2：深度HTML爬取', '✓ 提取到页面纯文本', `${textInfo.pageText.length}字，用于AI分析`, 'success');
    }
  } else {
    console.log(`【方法2】所有HTML爬取方法都失败`);
    onProgress?.(2, '方法2：深度HTML爬取', '✗ 所有HTML爬取方法都失败', '继续尝试搜索引擎验证', 'fail', '无法获取HTML内容');
  }

  // ========== 方法3：多源搜索引擎验证==========
  onProgress?.(3, '方法3：多源搜索引擎', '正在通过搜索引擎验证...', `验证域名: ${domain}`, 'processing');
  console.log(`\n【方法3】多源搜索引擎验证...`);

  let searchValidated = false;

  // 方法3.1：搜索域名
  try {
    console.log(`【方法3.1】搜索域名: ${domain}`);
    onProgress?.(3, '方法3：多源搜索引擎', '正在搜索域名...', `搜索: ${domain}`, 'processing');

    const response = await searchClient.advancedSearch(domain, {
      searchType: 'web_summary',
      count: 3,
      needSummary: true,
      needContent: true
    });

    if (response.web_items && response.web_items.length > 0) {
      const item = response.web_items[0];
      const searchTitle = cleanTitle(item.site_name || item.title || "");
      const searchDescription = item.summary || item.content || item.snippet || "";

      extractedInfo.searchTitle = searchTitle;
      extractedInfo.searchDescription = searchDescription;

      console.log(`【方法3.1】搜索域名成功 - 标题: "${searchTitle.substring(0, 30)}..."`);
      onProgress?.(3, '方法3：多源搜索引擎', '搜索域名成功', `标题: ${searchTitle}`, 'success');
      searchValidated = true;
    } else {
      console.log(`【方法3.1】未找到域名搜索结果`);
    }
  } catch (error) {
    console.log(`【方法3.1】搜索域名失败:`, error);
  }

  // 方法3.2：搜索品牌名
  try {
    // 从URL提取可能的品牌名
    let possibleBrand = domain.replace('.com', '').replace('.cn', '').replace('.org', '').replace('.net', '').replace('.io', '').replace('.me', '').replace('.app', '');
    possibleBrand = possibleBrand.replace('www.', '').split('.')[0];

    if (possibleBrand && possibleBrand.length > 2) {
      console.log(`【方法3.2】搜索品牌名: ${possibleBrand}`);
      onProgress?.(3, '方法3：多源搜索引擎', '正在搜索品牌名...', `搜索: ${possibleBrand}`, 'processing');

      const response = await searchClient.advancedSearch(possibleBrand, {
        searchType: 'web_summary',
        count: 3,
        needSummary: true,
        needContent: true
      });

      if (response.web_items && response.web_items.length > 0) {
        const item = response.web_items[0];
        const brandSearchTitle = cleanTitle(item.site_name || item.title || "");
        const brandSearchDescription = item.summary || item.content || item.snippet || "";

        extractedInfo.brandSearchTitle = brandSearchTitle;
        extractedInfo.brandSearchDescription = brandSearchDescription;

        console.log(`【方法3.2】搜索品牌名成功 - 标题: "${brandSearchTitle.substring(0, 30)}..."`);
        onProgress?.(3, '方法3：多源搜索引擎', '搜索品牌名成功', `标题: ${brandSearchTitle}`, 'success');
        searchValidated = true;
      } else {
        console.log(`【方法3.2】未找到品牌名搜索结果`);
      }
    }
  } catch (error) {
    console.log(`【方法3.2】搜索品牌名失败:`, error);
  }

  // 方法3.3：搜索网站名称（如果从HTML中提取到了）
  if (extractedInfo.ogSiteName) {
    try {
      console.log(`【方法3.3】搜索网站名称: ${extractedInfo.ogSiteName}`);
      onProgress?.(3, '方法3：多源搜索引擎', '正在搜索网站名称...', `搜索: ${extractedInfo.ogSiteName}`, 'processing');

      const response = await searchClient.advancedSearch(extractedInfo.ogSiteName, {
        searchType: 'web_summary',
        count: 3,
        needSummary: true,
        needContent: true
      });

      if (response.web_items && response.web_items.length > 0) {
        const item = response.web_items[0];
        const siteNameSearchTitle = cleanTitle(item.site_name || item.title || "");
        const siteNameSearchDescription = item.summary || item.content || item.snippet || "";

        extractedInfo.siteNameSearchTitle = siteNameSearchTitle;
        extractedInfo.siteNameSearchDescription = siteNameSearchDescription;

        console.log(`【方法3.3】搜索网站名称成功 - 标题: "${siteNameSearchTitle.substring(0, 30)}..."`);
        onProgress?.(3, '方法3：多源搜索引擎', '搜索网站名称成功', `标题: ${siteNameSearchTitle}`, 'success');
        searchValidated = true;
      }
    } catch (error) {
      console.log(`【方法3.3】搜索网站名称失败:`, error);
    }
  }

  if (!searchValidated) {
    console.log(`【方法3】所有搜索引擎验证都失败`);
    onProgress?.(3, '方法3：多源搜索引擎', '所有搜索引擎验证都失败', '继续尝试AI判断', 'fail');
  }

  // ========== 爬虫高手AI判断：识别有效数据==========
  onProgress?.(4, '爬虫高手AI判断', 'AI正在判断有效数据...', `分析所有信息源`, 'processing');
  console.log(`\n【爬虫高手AI判断】综合分析...`);

  // 收集所有信息（按优先级排序）
  const allInfo: any = {};

  // 优先级1：HTML爬取（直接抓取）
  if (extractedInfo.htmlTitle) allInfo.htmlTitle = extractedInfo.htmlTitle;
  if (extractedInfo.htmlDescription) allInfo.htmlDescription = extractedInfo.htmlDescription;
  if (extractedInfo.htmlH1s) allInfo.htmlH1s = extractedInfo.htmlH1s.join('; ');
  if (extractedInfo.htmlFirstParagraph) allInfo.htmlFirstParagraph = extractedInfo.htmlFirstParagraph;

  // 优先级4：搜索引擎验证（交叉验证）
  if (extractedInfo.searchTitle) allInfo.searchTitle = extractedInfo.searchTitle;
  if (extractedInfo.searchDescription) allInfo.searchDescription = extractedInfo.searchDescription;
  if (extractedInfo.brandSearchTitle) allInfo.brandSearchTitle = extractedInfo.brandSearchTitle;
  if (extractedInfo.siteNameSearchTitle) allInfo.siteNameSearchTitle = extractedInfo.siteNameSearchTitle;

  // 优先级5：地址栏标题（前端传递）
  if (extractedInfo.addressBarTitle) allInfo.addressBarTitle = extractedInfo.addressBarTitle;

  console.log(`【爬虫高手AI判断】收集到的信息:`, Object.keys(allInfo));

  // 让AI判断哪个信息是真实有效的
  console.log(`【爬虫高手AI判断】正在调用AI分析...`);
  const aiResult = await aiJudgeAndSummarize(url, allInfo);

  // 最终验证：确保标题和副标题都不是URL格式
  let finalTitle = aiResult.title;
  let finalSubtitle = aiResult.subtitle;

  if (finalTitle && isUrlLike(finalTitle)) {
    console.log(`【最终验证】标题疑似URL，拒绝使用: ${finalTitle}`);
    finalTitle = "";
  }
  if (finalSubtitle && isUrlLike(finalSubtitle)) {
    console.log(`【最终验证】副标题疑似URL，拒绝使用: ${finalSubtitle}`);
    finalSubtitle = "";
  }

  // 如果AI生成了有效的标题和副标题
  if (finalTitle && finalSubtitle) {
    console.log(`【爬虫高手AI判断】✓ AI判断成功！`);
    console.log(`【最终】标题: "${finalTitle}"`);
    console.log(`【最终】副标题: "${finalSubtitle}"`);

    // 使用HTML提取的favicon
    const bestFavicon = extractedInfo.favicon || null;

    onProgress?.(4, '爬虫高手AI判断', '✓ AI判断成功', `标题: ${finalTitle}, 副标题: ${finalSubtitle}`, 'success');
    return {
      title: finalTitle,
      subtitle: finalSubtitle,
      favicon: bestFavicon
    };
  }

  // AI判断失败，尝试使用质量最高的原始信息作为保底
  console.log(`\n【保底】AI判断失败，尝试使用质量最高的原始信息`);

  // 按优先级选择：HTML标题 > 地址栏标题 > 搜索标题
  let backupTitle = extractedInfo.htmlTitle ||
                   extractedInfo.addressBarTitle ||
                   extractedInfo.searchTitle ||
                   extractedInfo.brandSearchTitle ||
                   extractedInfo.siteNameSearchTitle ||
                   "";

  // 清理标题
  backupTitle = cleanTitle(backupTitle);

  // 再次验证：确保不是URL格式
  if (backupTitle && !isUrlLike(backupTitle) && backupTitle.length > 2) {
    console.log(`【保底】使用原始标题作为保底: "${backupTitle}"`);
    onProgress?.(4, '爬虫高手AI判断', '✓ 使用原始标题作为保底', `标题: ${backupTitle}`, 'success');

    // 使用HTML提取的favicon
    const bestFavicon = extractedInfo.favicon || null;

    return {
      title: backupTitle,
      subtitle: "",
      favicon: bestFavicon
    };
  }

  // 所有方法都失败，使用默认标题
  console.log(`\n【保底】所有方法都失败，使用默认标题`);

  // 使用HTML提取的favicon
  const bestFavicon = extractedInfo.favicon || null;

  onProgress?.(4, '爬虫高手AI判断', '✗ 使用默认标题', `暂未获取到有效信息`, 'fail');
  return {
    title: "暂未获取到有效信息",
    subtitle: "",
    favicon: bestFavicon
  };
}

// 创建流式响应辅助函数
function createStreamResponse(stream: ReadableStream) {
  return new NextResponse(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { url, pageTitle } = body;

    if (!url) {
      return NextResponse.json({ error: "URL不能为空" }, { status: 400 });
    }

    // 创建可读流
    const stream = new ReadableStream({
      async start(controller) {
        const encoder = new TextEncoder();

        const sendEvent = (type: string, data: any) => {
          const message = `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`;
          controller.enqueue(encoder.encode(message));
        };

        try {
          // 执行完整的抓取流程（带进度回调）
          const result = await smartFetch(url, pageTitle, (step, method, message, detail, resultType, error) => {
            sendEvent('progress', {
              step,
              method,
              message,
              detail,
              resultType,
              error
            });
          });

          // 无论是否获取到有效信息，都返回成功，允许保存
          sendEvent('success', {
            title: result.title || "暂未获取到有效信息",
            subtitle: result.subtitle || "",
            favicon: result.favicon,
            step: 4,
            message: result.title ? '获取成功，正在添加...' : '已使用默认标题，正在添加...'
          });

          controller.close();
        } catch (error) {
          sendEvent('error', {
            message: '抓取失败',
            detail: String(error)
          });
          controller.close();
        }
      }
    });

    return createStreamResponse(stream);
  } catch (error) {
    console.error("抓取失败:", error);
    return NextResponse.json({ error: "抓取失败", details: String(error) }, { status: 500 });
  }
}
