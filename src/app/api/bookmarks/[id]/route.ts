import { NextRequest, NextResponse } from "next/server";
import { bookmarkManager } from "@/storage/database";
import { safeFetch } from "@/lib/ssrf-guard";

// 获取网址收藏详情
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const bookmark = await bookmarkManager.getBookmarkById(id);

    if (!bookmark) {
      return NextResponse.json(
        { error: "网址收藏不存在" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      bookmark,
    });
  } catch (error) {
    console.error("获取网址收藏详情失败:", error);
    return NextResponse.json(
      { error: "获取网址收藏详情失败，请稍后重试" },
      { status: 500 }
    );
  }
}

// 更新网址收藏
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { url, title, subtitle, note, groupId, iconUrl, iconBase64, favicon, sortOrder, tags } = body;

    let finalTitle = title;
    let finalSubtitle = subtitle;

    // 如果没有提供标题或副标题，使用AI智能提取
    if (!finalTitle || !finalSubtitle) {
      try {
        // 先尝试抓取网页HTML
        let html = "";
        let pageTitle = "";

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
                html = await response.text();
                const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
                if (titleMatch && titleMatch[1]) {
                  pageTitle = titleMatch[1].trim();
                }
                fetchSuccess = true;
                break;
              }
            } catch (error) {
              console.log(`使用User-Agent抓取失败，尝试下一个`);
              continue;
            }
          }

          if (!fetchSuccess) {
            console.log("所有User-Agent都失败");
          }
        } catch (error) {
          console.error("抓取网页失败:", error);
        }

        // 使用AI提取主标题和副标题
        const aiResponse = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL || ''}/api/ai-extract-title`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            url,
            html,
            title: pageTitle,
          }),
        });

        if (aiResponse.ok) {
          const aiData = await aiResponse.json();
          if (aiData.success) {
            finalTitle = aiData.mainTitle || finalTitle;
            finalSubtitle = aiData.subtitle || finalSubtitle;
          }
        }
      } catch (error) {
        console.error("AI提取标题失败:", error);
      }
    }

    // 【关键兜底】如果副标题仍然为空，生成默认副标题
    if (!finalSubtitle || finalSubtitle.trim() === "") {
      try {
        const urlObj = new URL(url);
        const pathParts = urlObj.pathname.split("/").filter((p: string) => p);
        if (pathParts.length > 0) {
          const lastPart = pathParts[pathParts.length - 1];
          if (lastPart.length > 0 && lastPart.length < 100) {
            finalSubtitle = lastPart;
          } else {
            finalSubtitle = urlObj.hostname;
          }
        } else {
          finalSubtitle = urlObj.hostname;
        }
      } catch {
        finalSubtitle = url.substring(0, 50);
      }
    }
    finalSubtitle = finalSubtitle.trim();

    const bookmark = await bookmarkManager.updateBookmark(id, {
      url,
      title: finalTitle,
      subtitle: finalSubtitle,
      note,
      groupId,
      iconUrl,
      iconBase64,
      favicon,
      sortOrder,
    });

    if (!bookmark) {
      return NextResponse.json(
        { error: "网址收藏不存在" },
        { status: 404 }
      );
    }

    // 如果有标签，更新标签关联
    if (tags !== undefined) {
      await bookmarkManager.updateBookmarkTags(id, tags);
    }

    return NextResponse.json({
      success: true,
      bookmark,
    });
  } catch (error) {
    console.error("更新网址收藏失败:", error);
    return NextResponse.json(
      { error: "更新网址收藏失败，请稍后重试" },
      { status: 500 }
    );
  }
}

// 删除网址收藏
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const success = await bookmarkManager.deleteBookmark(id);

    if (!success) {
      return NextResponse.json(
        { error: "网址收藏不存在" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "删除成功",
    });
  } catch (error) {
    console.error("删除网址收藏失败:", error);
    return NextResponse.json(
      { error: "删除网址收藏失败，请稍后重试" },
      { status: 500 }
    );
  }
}
