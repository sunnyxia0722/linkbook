import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db.standalone";
import { bookmarks } from "@/storage/database/shared/schema";
import { eq, sql, asc } from "drizzle-orm";

// 重新分配所有网址的序号（按创建时间排序，最早的是a001）
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userId } = body;

    if (!userId) {
      return NextResponse.json(
        { error: "用户ID不能为空" },
        { status: 400 }
      );
    }

    const db = await getDb();

    // 获取用户的所有网址，按创建时间升序排序
    const allBookmarks = await db
      .select({ id: bookmarks.id })
      .from(bookmarks)
      .where(eq(bookmarks.userId, userId))
      .orderBy(asc(bookmarks.createdAt));

    // 为每个网址重新分配序号（a001, a002, a003...）
    for (let i = 0; i < allBookmarks.length; i++) {
      const serialNumber = `a${String(i + 1).padStart(3, '0')}`;

      await db
        .update(bookmarks)
        .set({ serialNumber })
        .where(eq(bookmarks.id, allBookmarks[i].id));
    }

    return NextResponse.json({
      success: true,
      message: `已重新分配 ${allBookmarks.length} 个网址的序号，按创建时间排序`,
      count: allBookmarks.length,
    });
  } catch (error) {
    console.error("重新分配序号失败:", error);
    return NextResponse.json(
      { error: "重新分配序号失败，请稍后重试" },
      { status: 500 }
    );
  }
}
