import { NextResponse } from "next/server";
import { getDb } from "@/lib/db.standalone";
import { bookmarks } from "@/storage/database/shared/schema";
import { sql } from "drizzle-orm";
import { cookies } from "next/headers";

/**
 * 获取热门链接API
 * GET /api/admin/bookmarks/popular
 *
 * 返回最近7天内被收藏次数最多的链接
 */
export async function GET() {
  try {
    // 验证管理员登录
    const cookieStore = await cookies();
    const adminSession = cookieStore.get("admin_session");

    if (!adminSession) {
      return NextResponse.json(
        { error: "未授权访问" },
        { status: 401 }
      );
    }

    const db = await getDb();

    // 统计最近7天内添加的链接中，URL重复次数最多的前20个
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const popularBookmarks = await db
      .select({
        url: bookmarks.url,
        title: bookmarks.title,
        count: sql<number>`count(*)::int`,
      })
      .from(bookmarks)
      .where(sql`${bookmarks.createdAt} >= ${sevenDaysAgo}`)
      .groupBy(bookmarks.url, bookmarks.title)
      .orderBy(sql`count(*) DESC`)
      .limit(20);

    return NextResponse.json({
      success: true,
      bookmarks: popularBookmarks.map(item => ({
        url: item.url,
        title: item.title || item.url,
        count: item.count,
      })),
    });
  } catch (error) {
    console.error("获取热门链接失败:", error);
    return NextResponse.json(
      { error: "获取热门链接失败" },
      { status: 500 }
    );
  }
}
