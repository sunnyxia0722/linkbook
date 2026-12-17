import { NextRequest, NextResponse } from "next/server";
import { safeFetch } from "@/lib/ssrf-guard";

// 抓取网站标题
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const url = searchParams.get("url");

    if (!url) {
      return NextResponse.json(
        { error: "网址不能为空" },
        { status: 400 }
      );
    }

    // 验证URL格式
    try {
      new URL(url);
    } catch {
      return NextResponse.json(
        { error: "无效的网址格式" },
        { status: 400 }
      );
    }

    // 抓取网页内容
    let title = null;
    try {
      const response = await safeFetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
        },
        signal: AbortSignal.timeout(10000), // 10秒超时
      });

      if (response.ok) {
        const html = await response.text();
        // 提取title标签
        const titleMatch = html.match(/<title[^>]*>(.*?)<\/title>/i);
        if (titleMatch && titleMatch[1]) {
          title = titleMatch[1].trim();
        }
      }
    } catch (error) {
      console.error("抓取标题失败:", error);
      // 如果抓取失败，继续返回，title为null
    }

    return NextResponse.json({
      success: true,
      title,
    });
  } catch (error) {
    console.error("获取网站标题失败:", error);
    return NextResponse.json(
      { error: "获取网站标题失败，请稍后重试" },
      { status: 500 }
    );
  }
}
