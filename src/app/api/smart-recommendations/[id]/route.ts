import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db.standalone";
import { recommendationResults } from "@/storage/database/shared/schema";
import { eq } from "drizzle-orm";

// 保存推荐结果到收藏
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const db = await getDb();

    const body = await req.json();
    const { resultId, userId, bookmarkData } = body;

    if (!resultId || !userId) {
      return NextResponse.json({ success: false, error: "参数不完整" }, { status: 400 });
    }

    // 标记推荐结果为已保存
    await db
      .update(recommendationResults)
      .set({ isSaved: 1 })
      .where(eq(recommendationResults.id, resultId));

    // 如果提供了bookmarkData，则创建新的收藏
    if (bookmarkData) {
      const bookmarksTable = await import("@/storage/database/shared/schema").then(m => m.bookmarks);
      await db.insert(bookmarksTable).values({
        userId,
        url: bookmarkData.url,
        title: bookmarkData.title,
        subtitle: bookmarkData.description,
        note: '来自智能推荐',
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("保存推荐结果失败:", error);
    return NextResponse.json({ success: false, error: "保存失败" }, { status: 500 });
  }
}
