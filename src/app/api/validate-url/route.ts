import { NextRequest, NextResponse } from "next/server";
import { safeFetch } from "@/lib/ssrf-guard";

// 验证URL格式是否有效
function isValidUrl(url: string): boolean {
  try {
    const urlObj = new URL(url);
    return ['http:', 'https:'].includes(urlObj.protocol);
  } catch {
    return false;
  }
}

// 验证URL接口
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { url } = body;

    if (!url) {
      return NextResponse.json(
        { error: "网址不能为空" },
        { status: 400 }
      );
    }

    // 只验证URL格式，不检查可访问性
    if (!isValidUrl(url)) {
      return NextResponse.json(
        {
          error: "无效的网址格式，请输入完整的网址（例如：https://www.example.com）",
          valid: false
        },
        { status: 400 }
      );
    }

    console.log("网址格式验证通过:", url);

    // 尝试访问网址验证可访问性（最多等待5秒）
    try {
      const response = await safeFetch(url, {
        method: 'HEAD',
        signal: AbortSignal.timeout(5000), // 5秒超时
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        },
      });

      if (response.ok) {
        console.log("网址可访问验证通过:", url);
        return NextResponse.json({
          success: true,
          valid: true,
          accessible: true,
          message: "网址格式正确且可访问"
        });
      } else {
        // 即使返回非200状态码，也允许添加（可能是403、404等，但格式正确）
        console.log("网址访问返回非200状态码:", response.status, "但允许添加");
        return NextResponse.json({
          success: true,
          valid: true,
          accessible: false,
          message: "网址格式正确（无法访问，可能是403/404等）"
        });
      }
    } catch (error) {
      // 访问超时或失败，但格式正确，仍然允许添加
      console.log("网址访问超时或失败，但格式正确，允许添加:", error);
      return NextResponse.json({
        success: true,
        valid: true,
        accessible: false,
        message: "网址格式正确（无法访问，可能是超时或网络问题）"
      });
    }
  } catch (error) {
    console.error("验证网址失败:", error);
    return NextResponse.json(
      { error: "验证网址失败，请稍后重试", valid: false },
      { status: 500 }
    );
  }
}
