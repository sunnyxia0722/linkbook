import { NextRequest, NextResponse } from "next/server";
import { bookmarkManager } from "@/storage/database";
import { extractComprehensive } from "@/lib/extractor";

// POST: 使用超强提取器深度抓取并更新网址
export async function POST(request: NextRequest) {
  try {
    const { bookmarkId } = await request.json();

    if (!bookmarkId) {
      return NextResponse.json(
        { success: false, error: '缺少bookmarkId参数' },
        { status: 400 }
      );
    }

    console.log(`\n${'='.repeat(60)}`);
    console.log(`【深度抓取开始】URL: ${bookmarkId}`);
    console.log(`${'='.repeat(60)}\n`);

    // 获取网址信息
    const bookmark = await bookmarkManager.getBookmarkById(bookmarkId);
    if (!bookmark) {
      return NextResponse.json(
        { success: false, error: '网址不存在' },
        { status: 404 }
      );
    }

    const url = bookmark.url;
    console.log(`目标网址: ${url}\n`);

    // 使用超强提取器（20种方法）
    const result = await extractComprehensive(url);

    // 更新网址信息
    await bookmarkManager.updateBookmark(bookmarkId, {
      title: result.finalTitle,
      subtitle: result.finalDescription,
      favicon: result.favicon || bookmark.favicon
    });

    console.log(`\n${'='.repeat(60)}`);
    console.log(`【深度抓取完成】`);
    console.log(`  - 标题: ${result.finalTitle}`);
    console.log(`  - 副标题: ${result.finalDescription}`);
    console.log(`  - favicon: ${result.favicon || '保持原样'}`);
    console.log(`  - 成功方法数: ${result.methods.filter(m => m.success).length}/${result.methods.length}`);
    console.log(`${'='.repeat(60)}\n`);

    return NextResponse.json({
      success: true,
      data: {
        bookmarkId,
        title: result.finalTitle,
        subtitle: result.finalDescription,
        favicon: result.favicon,
        successfulMethods: result.methods.filter(m => m.success).map(m => m.method),
        totalMethods: result.methods.length
      }
    });
  } catch (error) {
    console.error('【深度抓取失败】:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : '未知错误'
      },
      { status: 500 }
    );
  }
}
