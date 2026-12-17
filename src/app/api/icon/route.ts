import { NextRequest, NextResponse } from "next/server";
import { ImageGenerationClient } from "@/lib/image-client";
import { safeFetch } from "@/lib/ssrf-guard";

// 生成网址图标
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { title, description } = body;

    if (!title) {
      return NextResponse.json(
        { error: "标题不能为空" },
        { status: 400 }
      );
    }

    const client = new ImageGenerationClient();

    // 根据标题和描述生成图标提示词
    const prompt = `A minimalist app icon for "${title}${description ? ' - ' + description : ''}". Clean modern design, simple geometric shapes, professional style, vibrant but balanced colors, 512x512, icon design, flat design, suitable for mobile app icon`;

    const response = await client.generate({
      prompt,
      size: "2K",
      watermark: false,
      responseFormat: "url",
    });

    const helper = client.getResponseHelper(response);

    if (!helper.success || helper.imageUrls.length === 0) {
      return NextResponse.json(
        { error: helper.errorMessages.join(", ") || "图标生成失败" },
        { status: 500 }
      );
    }

    // 下载图片并转换为base64（经 SSRF 防护）
    const imageUrl = helper.imageUrls[0];
    const imageResponse = await safeFetch(imageUrl, { maxBodyBytes: 10 * 1024 * 1024 });
    const imageBuffer = Buffer.from(await imageResponse.arrayBuffer());
    const base64 = imageBuffer.toString("base64");
    const mimeType = imageResponse.headers.get("content-type") || "image/png";
    const base64Url = `data:${mimeType};base64,${base64}`;

    return NextResponse.json({
      success: true,
      iconUrl: base64Url,
    });
  } catch (error) {
    console.error("生成图标失败:", error);
    return NextResponse.json(
      { error: "生成图标失败，请稍后重试" },
      { status: 500 }
    );
  }
}

// 获取网站favicon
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

    // 提取域名
    try {
      const urlObj = new URL(url);
      const domain = urlObj.hostname;

      // 尝试获取favicon（优先尝试大尺寸，然后降级到小尺寸）
      const faviconUrls = [
        // Google favicon API（支持多种尺寸）
        `https://www.google.com/s2/favicons?domain=${domain}&sz=256`,
        `https://www.google.com/s2/favicons?domain=${domain}&sz=128`,
        `https://www.google.com/s2/favicons?domain=${domain}&sz=96`,
        `https://www.google.com/s2/favicons?domain=${domain}&sz=64`,
        `https://www.google.com/s2/favicons?domain=${domain}&sz=32`,
        // Yandex favicon API
        `https://favicon.yandex.net/favicon/${domain}`,
        // 网站自身的favicon
        `https://${domain}/favicon.ico`,
      ];

      for (const faviconUrl of faviconUrls) {
        try {
          const response = await safeFetch(faviconUrl, {
            signal: AbortSignal.timeout(5000),
            maxBodyBytes: 5 * 1024 * 1024,
          });

          if (response.ok) {
            const buffer = Buffer.from(await response.arrayBuffer());
            if (buffer.byteLength > 0) {
              const base64 = buffer.toString("base64");
              const mimeType = response.headers.get("content-type") || "image/png";
              const base64Url = `data:${mimeType};base64,${base64}`;

              return NextResponse.json({
                success: true,
                faviconUrl: base64Url,
              });
            }
          }
        } catch (err) {
          console.log(`Failed to fetch favicon from ${faviconUrl}`);
          continue;
        }
      }

      // 如果都失败，返回默认图标
      return NextResponse.json({
        success: true,
        faviconUrl: null,
      });
    } catch (error) {
      console.error("解析URL失败:", error);
      return NextResponse.json(
        { error: "网址格式错误" },
        { status: 400 }
      );
    }
  } catch (error) {
    console.error("获取favicon失败:", error);
    return NextResponse.json(
      { error: "获取favicon失败，请稍后重试" },
      { status: 500 }
    );
  }
}
