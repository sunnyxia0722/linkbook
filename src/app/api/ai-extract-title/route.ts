import { NextRequest, NextResponse } from "next/server";
import { LLMClient } from "@/lib/llm-client";
import { safeFetch } from "@/lib/ssrf-guard";

// AI 智能提取网页标题
export async function POST(request: NextRequest) {
  // 【标题清理函数】去除乱码、代码符号等不合法内容
  const cleanTitle = (text: string): string => {
    if (!text) return "";

    let cleaned = text;

    // 1. 去除HTML标签
    cleaned = cleaned.replace(/<[^>]*>/g, '');

    // 2. 去除模板代码符号（Angular、React、Vue等）
    cleaned = cleaned.replace(/\{\{.*?\}\}/g, '');  // Angular/Vue双花括号
    cleaned = cleaned.replace(/\$\{.*?\}/g, '');   // ES6模板字符串
    cleaned = cleaned.replace(/\{\s*.*?\s*\}/g, ''); // React单花括号（简化版）

    // 3. 去除函数调用和方法链
    cleaned = cleaned.replace(/\.[a-zA-Z]+\s*\(/g, ''); // .substring(、.replace(等
    cleaned = cleaned.replace(/\)/g, ''); // 去除右括号

    // 4. 去除JavaScript表达式
    cleaned = cleaned.replace(/\$\.[a-zA-Z]+/g, ''); // $scope、$state等
    cleaned = cleaned.replace(/ng-[a-zA-Z]+/g, ''); // ng-bind、ng-model等
    cleaned = cleaned.replace(/\s[A-Za-z]+\.[A-Za-z]+\s/g, ' '); // obj.prop模式

    // 5. 去除逻辑运算符
    cleaned = cleaned.replace(/\s*\|\|\s*/g, ''); // ||
    cleaned = cleaned.replace(/\s*&&\s*/g, '');  // &&
    cleaned = cleaned.replace(/\s*\?\s*/g, '');   // ?
    cleaned = cleaned.replace(/\s*:\s*/g, '：');   // :替换为中文冒号

    // 6. 去除乱码和转义字符
    cleaned = cleaned.replace(/\\u[0-9a-fA-F]{4}/g, ''); // \uXXXX
    cleaned = cleaned.replace(/\\x[0-9a-fA-F]{2}/g, '');  // \xXX
    cleaned = cleaned.replace(/\\[nrt]/g, '');            // \n \r \t
    cleaned = cleaned.replace(/&#?[a-z0-9]+;/gi, '');     // HTML实体和数字实体

    // 7. 去除不必要的符号
    cleaned = cleaned.replace(/\s*\+\s*/g, '');           // 加号
    cleaned = cleaned.replace(/\s*&amp;\s*/g, '');       // &amp;
    cleaned = cleaned.replace(/\s*&nbsp;\s*/g, ' ');      // &nbsp;
    cleaned = cleaned.replace(/;/g, '');                // 分号
    cleaned = cleaned.replace(/=/g, '');                // 等号

    // 8. 去除特殊符号和乱码（版权符号、商标符号、数学符号等）
    cleaned = cleaned.replace(/[©®™°√×÷±≤≥≠∞∂∇∑∏πΩαβγδεζηθικλμνξοπρστυφχψω]/g, '');
    cleaned = cleaned.replace(/[←→↑↓↔↕↖↗↘↙]/g, ''); // 箭头符号
    cleaned = cleaned.replace(/[◆◇○●□■△▲▽▼☆★]/g, ''); // 几何符号
    cleaned = cleaned.replace(/[⬤⬥⬦⬧⬨⬩⬪⬫]/g, ''); // 更多几何符号
    cleaned = cleaned.replace(/[⏎⏸⏹⏺⏭⏮⏯]/g, ''); // 媒体符号
    cleaned = cleaned.replace(/[▶️⏩⏪⏫⏬]/g, ''); // 更多媒体符号

    // 9. 去除Emoji和特殊Unicode字符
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

    // 10. 去除常见的乱码符号
    cleaned = cleaned.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, ''); // 控制字符
    cleaned = cleaned.replace(/[\ufeff\u200b-\u200f]/g, ''); // 零宽字符
    cleaned = cleaned.replace(/[\u2028\u2029]/g, ''); // 换行符号
    cleaned = cleaned.replace(/[\u2060-\u206f]/g, ''); // 格式控制字符

    // 11. 去除连续的特殊字符（只保留必要的标点）
    cleaned = cleaned.replace(/[^\u4e00-\u9fa5\u3000-\u303f\uff00-\uffef\u3040-\u309f\u30a0-\u30ffa-zA-Z0-9\s，。！？、；：""''（）【】《》—…,.!?;:"'()\[\]\-]/g, ' ');

    // 12. 去除多余空格
    cleaned = cleaned.replace(/\s+/g, ' ').trim();

    // 13. 如果结果为空或只包含特殊符号，返回空字符串
    if (!cleaned || cleaned.length === 0) {
      return "";
    }

    // 14. 去除开头和结尾的标点符号
    cleaned = cleaned.replace(/^[，。！？、；：""''（）【】《》—…,.!?;:"'\[\]\-\s]+/, '');
    cleaned = cleaned.replace(/[，。！？、；：""''（）【】《》—…,.!?;:"'\[\]\-\s]+$/, '');

    return cleaned.trim();
  };

  try {
    const body = await request.json();
    const { url, html, title } = body;

    if (!url) {
      return NextResponse.json(
        { error: "网址不能为空" },
        { status: 400 }
      );
    }

    const client = new LLMClient();

    // 增加HTML内容长度，获取更多信息
    const maxHtmlLength = 30000;
    let htmlContent = html || "";

    // 如果没有提供HTML，尝试获取
    if (!htmlContent) {
      try {
        // 尝试使用多个User-Agent轮流尝试
        const userAgents = [
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0',
        ];

        let fetchSuccess = false;
        for (const userAgent of userAgents) {
          try {
            const response = await safeFetch(url, {
              headers: {
                'User-Agent': userAgent,
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
                'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
                'Accept-Encoding': 'gzip, deflate, br',
                'Connection': 'keep-alive',
                'Upgrade-Insecure-Requests': '1',
              },
              signal: AbortSignal.timeout(15000), // 15秒超时
            });

            if (response.ok) {
              htmlContent = await response.text();
              if (htmlContent.length > maxHtmlLength) {
                htmlContent = htmlContent.substring(0, maxHtmlLength);
              }
              fetchSuccess = true;
              break;
            }
          } catch (error) {
            console.log(`使用User-Agent ${userAgent.substring(0, 30)}... 失败，尝试下一个`);
            continue;
          }
        }

        if (!fetchSuccess) {
          console.error("所有User-Agent都失败，无法抓取网页");
        }
      } catch (error) {
        console.error("抓取网页失败:", error);
        htmlContent = "";
      }
    }

    // 从HTML中提取title标签（如果调用方没有提供）
    let pageTitle = title || "";
    if (!pageTitle && htmlContent) {
      const titleMatch = htmlContent.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      if (titleMatch && titleMatch[1]) {
        pageTitle = cleanTitle(titleMatch[1].trim());
      }
    }

    // 从HTML中提取更多元数据，帮助AI更好地理解页面
    let metaOgTitle = "";
    let metaDescription = "";
    let metaKeywords = "";
    let h1Content = "";
    let h2Content = "";

    if (htmlContent) {
      // 提取og:title
      const ogTitleMatch = htmlContent.match(/<meta[^>]*property=["']og:title["'][^>]*content=["']([^"']+)["']/i);
      if (ogTitleMatch && ogTitleMatch[1]) {
        metaOgTitle = cleanTitle(ogTitleMatch[1].trim());
      }

      // 提取description
      const descMatch = htmlContent.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']+)["']/i);
      if (descMatch && descMatch[1]) {
        metaDescription = cleanTitle(descMatch[1].trim());
      }

      // 提取keywords
      const keywordsMatch = htmlContent.match(/<meta[^>]*name=["']keywords["'][^>]*content=["']([^"']+)["']/i);
      if (keywordsMatch && keywordsMatch[1]) {
        metaKeywords = cleanTitle(keywordsMatch[1].trim());
      }

      // 提取h1
      const h1Match = htmlContent.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
      if (h1Match && h1Match[1]) {
        h1Content = cleanTitle(h1Match[1].replace(/<[^>]*>/g, '').trim());
      }

      // 提取h2
      const h2Matches = htmlContent.match(/<h2[^>]*>([\s\S]*?)<\/h2>/gi);
      if (h2Matches) {
        h2Content = h2Matches
          .map((m: string) => cleanTitle(m.replace(/<[^>]*>/g, '').trim()))
          .filter((t: string) => t && t.length > 0)
          .join('; ');
      }
    }

    const prompt = `请分析以下网页信息，准确提取主标题和副标题。

【网页URL】
${url}

【网页<title>标签内容】（这是浏览器标签页显示的标题，非常重要）
${pageTitle || "无"}

【HTML元数据】（这些是从HTML中提取的可靠信息，请优先使用）
- og:title（社交媒体标题）: ${metaOgTitle || "无"}
- description（页面描述）: ${metaDescription ? metaDescription.substring(0, 200) + (metaDescription.length > 200 ? "..." : "") : "无"}
- keywords（关键词）: ${metaKeywords || "无"}
- h1标题: ${h1Content || "无"}
- h2标题: ${h2Content ? h2Content.substring(0, 200) + (h2Content.length > 200 ? "..." : "") : "无"}

【网页HTML内容片段】
${htmlContent ? htmlContent.substring(0, 10000) : "无"}

【你的任务】
从页面中提取两个标题，并进行严格的内容清理：

1. **主标题（网站名称）**：网站的品牌名称或平台名称
   - 例如："哔哩哔哩"、"知乎"、"GitHub"、"掘金"、"淘宝"、"秀米XIUMI"

2. **副标题（具体内容标题）**：页面的实际内容标题
   - 例如：视频标题、文章标题、产品名称、商品名称
   - 优先使用浏览器<title>标签中的内容
   - 从HTML中提取实际的标题内容（h1、og:title等）
   - 不要使用BV号、ID、数字等无意义的内容！

3. **内容清理规则（非常重要！）**：
   提取的标题和副标题必须是纯净的文字内容，必须严格过滤以下内容：
   - ❌ 模板代码：双花括号、ES6模板字符串、单花括号、中括号、尖括号、HTML实体
   - ❌ 代码表达式：$scope、$state、ng-bind、props、function、箭头函数、this.
   - ❌ 函数调用：.substring()、.replace()、.trim()、.split()等
   - ❌ 逻辑运算符：&&、||、!、三元运算符、===、!==、==、!=
   - ❌ 特殊符号：加号、与符号、分号、冒号（除了标题分隔符）
   - ❌ 乱码：如反斜杠u、反斜杠x、反斜杠n、反斜杠t、反斜杠r、HTML实体等转义字符
   - ❌ HTML实体：&amp;、&nbsp;、&quot;、&apos;等
   - ❌ URL编码：%20、%E4、%C7等
   - ❌ 控制字符：换行符、制表符、回车符等

   ✅ 只保留以下内容：
   - ✅ 中文、英文、日文、韩文等人类可读文字
   - ✅ 常见标点符号：中文逗号、句号、感叹号、问号、顿号、分号、冒号、引号、括号、书名号、破折号、省略号等
   - ✅ 英文标点：逗号、句号、感叹号、问号、分号、冒号、引号、括号、连字符等
   - ✅ 必要的数字（如年份、版本号等）

4. **清理流程**：
   - 第一步：去除所有HTML标签和代码符号
   - 第二步：识别并过滤模板代码（Angular、React、Vue等）
   - 第三步：去除乱码和转义字符
   - 第四步：保留有意义的人类可读文字
   - 第五步：确保副标题是实际内容，不是占位符或变量名

【特殊处理：模板代码】
如果<title>标签包含以下特征，说明抓取到的是模板代码而非渲染后的内容：
- 包含Angular表达式：如 {{ }}、{ { } }、\$scope、\$state、ng-bind等
- 包含React表达式：如 {props.}、{title}等
- 包含JavaScript代码：如 + 、? : 、() =>等
- 包含函数调用：如 .substring()、.replace()等

**处理模板代码的方法**：
1. 从模板代码中提取静态文本部分
2. 查找HTML中的meta标签（og:title、description、keywords）
3. 查找HTML中的h1、h2标签内容
4. 查找class包含title、heading的元素
5. 从URL域名中提取网站名作为主标题
6. 根据网站类型生成描述性副标题（如"官网"、"编辑器"、"在线服务"等）

【模板代码示例分析】

示例1：正常的title（非模板代码）
Title: "(2 条消息) 秀米编辑器官网_微信公众号图文编辑和H5制作 - 秀米XIUMI"
→ 主标题：秀米XIUMI
→ 副标题：秀米编辑器官网_微信公众号图文编辑和H5制作

示例2：Angular模板代码（你需要处理这种情况）
Title: "<title ng-bind=\"(status.userMsg.unreadCount > 0 ? '(' + status.userMsg.unreadCount + ' 条消息) ' : '' ) + ($state.current.data.title || '秀米') + ' - 秀米XIUMI'\">"
→ 识别：这是Angular模板代码，包含表达式、函数调用
→ 分析：从代码中找到静态文本"秀米"和"秀米XIUMI"
→ URL: https://www.xiumi.us/
→ og:title: "秀米编辑器 - 微信公众号图文排版工具"
→ h1: "秀米编辑器"
→ 主标题：秀米XIUMI（从域名或代码中提取的品牌名）
→ 副标题：秀米编辑器（从og:title和h1中提取）

示例3：React模板代码
Title: "<title>{title || '默认标题'} - 网站名称</title>"
→ 识别：这是React模板
→ 分析：包含JSX表达式{title}
→ og:title: "产品详情页"
→ h1: "智能手表 Pro"
→ 主标题：从域名提取网站名
→ 副标题：智能手表 Pro（从h1提取）

示例4：无法识别的模板代码
Title: "$scope.pageTitle + ' - ' + $rootScope.siteName"
→ 识别：这是JavaScript模板代码
→ URL: https://example.com/editor
→ h1: "在线编辑器"
→ 主标题：Example（从域名提取）
→ 副标题：在线编辑器（从h1提取，如果h1也没有，则根据URL路径"editor"推断为"编辑器"）

【核心原则】
- 浏览器标签页显示的title是最重要的参考
- 如果title包含"网站名 - 具体标题"或"具体标题 | 网站名"，请分离它们
- 副标题必须是真实的内容标题（视频名、文章名、商品名等）
- 绝对不要使用BV号、视频ID、文章ID、纯数字等无意义的信息
- 绝对不要使用模板代码本身作为标题
- 副标题不能为空，根据网站类型生成有意义的描述

【HTML提取技巧】
- 查找h1、h2标签的内容（这是最可靠的来源）
- 查找meta og:title属性（社交媒体分享标题）
- 查找meta description属性（页面描述）
- 查找meta keywords属性（关键词）
- 查找class包含title、heading的元素
- 从URL路径推断页面类型（/editor/、/product/、/post/等）

【输出要求】
1. 主标题：简洁的品牌/平台名称，不超过15个汉字
2. 副标题：完整的内容标题，不超过60个汉字，必须是有意义的内容
3. 严禁使用BV号、纯数字、ID等无意义的内容
4. 严禁使用模板代码、表达式、函数调用等代码作为标题
5. 副标题不能为空，如果无法提取，根据网站类型生成描述（如"官网"、"编辑器"、"视频内容"、"文章内容"等）
6. **必须应用上述内容清理规则，确保输出的标题和副标题是纯净的文字内容**
7. 必须以严格的JSON格式返回，不要有其他任何文字

请以JSON格式返回：
{
  "mainTitle": "主标题",
  "subtitle": "副标题"
}

只返回JSON，不要有其他文字说明。`;

    const stream = client.stream(
      [
        {
          role: "system",
          content: "你是一个专业的网页内容分析助手，擅长从网页中提取主标题和副标题。",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      { temperature: 0.3 }
    );

    let fullContent = "";
    for await (const chunk of stream) {
      if (chunk.content) {
        fullContent += chunk.content.toString();
      }
    }

    // 提取JSON内容
    let jsonMatch = fullContent.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return NextResponse.json(
        { error: "AI返回格式错误" },
        { status: 500 }
      );
    }

    let result;
    try {
      result = JSON.parse(jsonMatch[0]);
    } catch (error) {
      console.error("解析AI返回JSON失败:", error);
      return NextResponse.json(
        { error: "AI返回格式错误" },
        { status: 500 }
      );
    }

    // 清理标题
    let mainTitle = result.mainTitle || "";
    let subtitle = result.subtitle || "";

    // 应用清理函数
    mainTitle = cleanTitle(mainTitle);
    subtitle = cleanTitle(subtitle);

    // 【检测并修复模板代码】检查清理后的标题是否仍然包含模板代码特征
    const isTemplateCode = (text: string) => {
      if (!text) return false;
      return (
        text.includes('{{') ||
        text.includes('${') ||
        text.includes('{ ') ||
        text.includes('}') ||
        text.includes('$scope') ||
        text.includes('$state') ||
        text.includes('ng-bind') ||
        text.includes('props.') ||
        text.includes('.substring(') ||
        text.includes('.replace(') ||
        text.includes('? ') && text.includes(' : ') ||
        text.includes('||') ||
        text.includes(' + ') ||
        text.match(/\s[a-zA-Z]+\.[a-zA-Z]+\s/)
      );
    };

    // 如果副标题是模板代码，使用从HTML提取的元数据
    if (isTemplateCode(subtitle)) {
      console.log("检测到副标题是模板代码，使用备用方案");
      subtitle = "";

      // 优先使用h1
      if (h1Content && h1Content.length > 0 && h1Content.length < 100 && !isTemplateCode(h1Content)) {
        subtitle = cleanTitle(h1Content);
      }
      // 其次使用og:title
      else if (metaOgTitle && metaOgTitle.length > 0 && metaOgTitle.length < 100 && !isTemplateCode(metaOgTitle)) {
        subtitle = cleanTitle(metaOgTitle);
      }
      // 再次使用description的前部分
      else if (metaDescription && metaDescription.length > 0) {
        subtitle = cleanTitle(metaDescription.substring(0, 60));
      }
      // 最后根据URL生成
      else {
        try {
          const urlObj = new URL(url);
          const pathParts = urlObj.pathname.split("/").filter((p: string) => p);
          if (pathParts.length > 0) {
            const lastPart = pathParts[pathParts.length - 1];
            if (lastPart.length > 0 && lastPart.length < 100) {
              subtitle = lastPart;
            } else {
              subtitle = "网页内容";
            }
          } else {
            subtitle = "网页内容";
          }
        } catch {
          subtitle = "网页内容";
        }
      }
    }

    // 如果主标题是模板代码，使用域名
    if (isTemplateCode(mainTitle)) {
      console.log("检测到主标题是模板代码，使用域名");
      try {
        const urlObj = new URL(url);
        mainTitle = urlObj.hostname.replace(/^www\./, "").split(".")[0];
        // 首字母大写
        mainTitle = mainTitle.charAt(0).toUpperCase() + mainTitle.slice(1);
      } catch {
        mainTitle = "未命名网站";
      }
    }

    // 【优先兜底】如果副标题为空，使用完整的title标签内容
    if (!subtitle && pageTitle) {
      // 如果title包含分隔符，尝试分离
      const separators = [" - ", " | ", " |", " |", "_", "___", "——"];
      let foundSeparator = false;
      for (const sep of separators) {
        if (pageTitle.includes(sep)) {
          const parts = pageTitle.split(sep).map((p: string) => cleanTitle(p.trim())).filter((p: string) => p && p.length > 0);
          if (parts.length >= 2) {
            // 尝试判断哪部分是网站名，哪部分是具体标题
            // 通常较短的是网站名，较长的是具体标题
            parts.sort((a: string, b: string) => b.length - a.length);
            const potentialSubtitle = parts[0];

            // 确保副标题不是纯数字、BV号等无意义内容
            if (potentialSubtitle.length > 3 && !potentialSubtitle.match(/^[A-Z0-9_]+$/)) {
              subtitle = potentialSubtitle;
              foundSeparator = true;
            }
            // 尝试找主标题
            for (const part of parts) {
              if (part !== subtitle && part.length <= 15) {
                mainTitle = part;
                break;
              }
            }
            break;
          }
        }
      }

      // 如果没有找到合适的分隔符，或者整个title看起来像一个完整的标题
      if (!foundSeparator && pageTitle.length > 5 && pageTitle.length <= 100) {
        // 使用整个title作为副标题
        subtitle = cleanTitle(pageTitle);
      }
    }

    // 如果副标题仍然为空，尝试从HTML中提取h1、h2等标签
    if (!subtitle && htmlContent) {
      // 尝试提取h1标签
      const h1Match = htmlContent.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
      if (h1Match && h1Match[1]) {
        const h1Text = h1Match[1].replace(/<[^>]*>/g, '').trim();
        const cleanedH1 = cleanTitle(h1Text);
        if (cleanedH1 && cleanedH1.length > 3 && cleanedH1.length < 100 && !cleanedH1.match(/^[A-Z0-9_]+$/)) {
          subtitle = cleanedH1;
        }
      }

      // 尝试提取og:title
      if (!subtitle) {
        const ogTitleMatch = htmlContent.match(/<meta[^>]*property=["']og:title["'][^>]*content=["']([^"']+)["']/i);
        if (ogTitleMatch && ogTitleMatch[1]) {
          const ogTitle = ogTitleMatch[1].trim();
          const cleanedOgTitle = cleanTitle(ogTitle);
          if (cleanedOgTitle && cleanedOgTitle.length > 3 && cleanedOgTitle.length < 100) {
            subtitle = cleanedOgTitle;
          }
        }
      }
    }

    // 如果副标题仍然为空，最后才考虑URL结构（但要避免无意义的ID）
    if (!subtitle) {
      try {
        const urlObj = new URL(url);
        const pathParts = urlObj.pathname.split("/").filter((p: string) => p);

        // 对于某些特定网站，使用仓库名等有意义的信息
        if (urlObj.hostname.includes("github.com")) {
          if (pathParts.length >= 2) {
            subtitle = cleanTitle(`${pathParts[0]}/${pathParts[1]}`);
          }
        } else {
          // 对于其他网站，使用最后一个有意义的路径部分
          // 但要排除纯数字、BV号等
          if (pathParts.length > 0) {
            const lastPart = pathParts[pathParts.length - 1];
            const cleanedLastPart = cleanTitle(lastPart);
            // 只有当最后一个部分看起来像有意义的文本（不是纯数字、BV号）才使用
            if (cleanedLastPart && cleanedLastPart.length > 3 && cleanedLastPart.length < 100 &&
                !cleanedLastPart.match(/^\d+$/) &&
                !cleanedLastPart.match(/^BV[a-zA-Z0-9]+$/) &&
                !cleanedLastPart.match(/^[a-f0-9-]+$/)) {
              subtitle = cleanedLastPart;
            }
          }
        }
      } catch (error) {
        console.error("从URL提取副标题失败:", error);
      }
    }

    // 如果主标题为空或太短，使用URL提取
    if (!mainTitle || mainTitle.length < 2) {
      try {
        const urlObj = new URL(url);
        const hostname = urlObj.hostname;
        // 去掉www前缀和常见后缀
        mainTitle = hostname
          .replace(/^www\./, "")
          .split(".")[0]
          .charAt(0)
          .toUpperCase() + hostname.replace(/^www\./, "").split(".")[0].slice(1);
      } catch {
        mainTitle = pageTitle?.split(/ - | \| /)[0] || "未命名";
      }
    }

    // 【最后清理】再次应用清理函数，确保万无一失
    mainTitle = cleanTitle(mainTitle);
    subtitle = cleanTitle(subtitle);

    // 【关键兜底】如果副标题仍然为空，使用URL的最后一部分作为副标题
    if (!subtitle || subtitle.trim() === "") {
      try {
        const urlObj = new URL(url);
        // 尝试提取路径的最后部分
        const pathParts = urlObj.pathname.split("/").filter((p: string) => p);
        if (pathParts.length > 0) {
          const lastPart = pathParts[pathParts.length - 1];
          // 如果路径部分有意义，使用它
          if (lastPart.length > 0 && lastPart.length < 100) {
            subtitle = cleanTitle(lastPart);
          } else {
            // 否则使用查询参数作为副标题
            const searchParams = urlObj.searchParams;
            if (searchParams.has("id")) {
              subtitle = cleanTitle(`ID: ${searchParams.get("id")}`);
            } else if (searchParams.has("q")) {
              subtitle = cleanTitle(`搜索: ${searchParams.get("q")}`);
            } else if (searchParams.has("v")) {
              subtitle = cleanTitle(`视频 ${searchParams.get("v")}`);
            } else {
              // 最后的兜底：使用主机名+路径
              subtitle = cleanTitle(`${urlObj.hostname}${urlObj.pathname}`);
            }
          }
        } else {
          // 如果没有路径，使用主机名
          subtitle = cleanTitle(urlObj.hostname);
        }
      } catch (error) {
        console.error("生成副标题兜底失败:", error);
        // 最终兜底：使用URL本身
        subtitle = cleanTitle(url.substring(0, Math.min(50, url.length)));
      }
    }

    return NextResponse.json({
      success: true,
      mainTitle: mainTitle.trim(),
      subtitle: subtitle.trim(),
    });
  } catch (error) {
    console.error("AI提取标题失败:", error);
    return NextResponse.json(
      { error: "AI提取标题失败，请稍后重试" },
      { status: 500 }
    );
  }
}
