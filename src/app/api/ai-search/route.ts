import { NextRequest, NextResponse } from "next/server";
import { LLMClient } from "@/lib/llm-client";

// AI 辅助搜索网址
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { query } = body;

    if (!query) {
      return NextResponse.json(
        { error: "搜索内容不能为空" },
        { status: 400 }
      );
    }

    const client = new LLMClient();

    const prompt = `请根据用户的描述，推荐3个相关的网址。用户描述：${query}

请以JSON格式返回，格式如下：
{
  "suggestions": [
    {
      "url": "网址URL",
      "title": "网站标题",
      "description": "简短描述"
    }
  ]
}

注意：
1. 只返回JSON，不要有其他文字说明
2. 推荐的网址应该是真实存在且常用的网站
3. 确保JSON格式正确
`;

    const stream = client.stream(
      [
        {
          role: "system",
          content: "你是一个专业的网址推荐助手，擅长根据用户需求推荐相关的优质网站。",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      { temperature: 0.7 }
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

    const result = JSON.parse(jsonMatch[0]);

    return NextResponse.json({
      success: true,
      suggestions: result.suggestions || [],
    });
  } catch (error) {
    console.error("AI搜索失败:", error);
    return NextResponse.json(
      { error: "AI搜索失败，请稍后重试" },
      { status: 500 }
    );
  }
}
