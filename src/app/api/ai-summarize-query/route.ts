import { NextRequest, NextResponse } from "next/server";
import { LLMClient } from "@/lib/llm-client";

// AI 汇总查询词为简洁的备注（10字以内）
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { query } = body;

    if (!query) {
      return NextResponse.json(
        { error: "查询内容不能为空" },
        { status: 400 }
      );
    }

    // 如果查询词已经<=10字，直接返回
    if (query.length <= 10) {
      return NextResponse.json({
        success: true,
        summary: query,
      });
    }

    const client = new LLMClient();

    const prompt = `请将用户的查询词简化为10字以内的简洁备注，用于描述用户想要找什么类型的网站。

用户查询词：${query}

要求：
1. 保留核心意图
2. 删去冗余修饰词
3. 最多10个字
4. 直接返回简化后的文字，不要有其他说明
5. 示例：
   - "我想要一个可以在线翻译网站的网站，支持中文英文互译" → "在线翻译网站"
   - "帮我找一个好用的PDF编辑器，可以修改文字和图片" → "PDF编辑器"
   - "b站" → "b站"
   - "我想找一个可以免费看电影的网站" → "免费看电影"

请直接返回简化后的文字：`;

    const stream = client.stream(
      [
        {
          role: "system",
          content: "你是一个专业的文本简化助手，擅长将长文本简化为简洁的备注。",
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

    // 提取简化后的文字（去掉标点符号和空格）
    let summary = fullContent.trim()
      .replace(/[，。！？、；：""''（）\s]/g, "")
      .substring(0, 10); // 确保最多10字

    if (!summary) {
      // 如果AI没有返回有效内容，使用截断方式
      summary = query.replace(/[，。！？、；：""''（）\s]/g, "").substring(0, 10);
    }

    return NextResponse.json({
      success: true,
      summary: summary,
    });
  } catch (error) {
    console.error("AI汇总查询词失败:", error);
    return NextResponse.json(
      { error: "AI汇总失败，请稍后重试" },
      { status: 500 }
    );
  }
}
