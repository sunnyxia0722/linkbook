import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db.standalone";
import { users, bookmarks, groups, tags, bookmarkTags, deletionHistory } from "@/storage/database/shared/schema";
import { cookies } from "next/headers";
import { eq, sql, and, gte, desc, count } from "drizzle-orm";

/**
 * 用户收藏统计API
 * GET /api/admin/users/:userId/bookmarks/stats
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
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

    const { userId } = await params;

    const db = await getDb();

    // 查询用户信息
    const [user] = await db
      .select({
        id: users.id,
      })
      .from(users)
      .where(eq(users.id, userId));

    if (!user) {
      return NextResponse.json(
        { error: "用户不存在" },
        { status: 404 }
      );
    }

    // 统计收藏总数
    const [bookmarkCount] = await db
      .select({ count: count() })
      .from(bookmarks)
      .where(eq(bookmarks.userId, userId));

    // 统计分组总数
    const [groupCount] = await db
      .select({ count: count() })
      .from(groups)
      .where(eq(groups.userId, userId));

    // 统计标签总数
    const [tagCount] = await db
      .select({ count: count() })
      .from(tags)
      .where(eq(tags.userId, userId));

    // 按分组统计收藏数量
    const bookmarksByGroup = await db
      .select({
        groupName: groups.name,
        count: count(),
      })
      .from(bookmarks)
      .leftJoin(groups, eq(bookmarks.groupId, groups.id))
      .where(eq(bookmarks.userId, userId))
      .groupBy(groups.name)
      .orderBy(desc(count()));

    // 统计热门标签（按使用次数排序）
    const topTags = await db
      .select({
        tagName: tags.name,
        count: count(),
      })
      .from(tags)
      .innerJoin(bookmarkTags, eq(tags.id, bookmarkTags.tagId))
      .innerJoin(bookmarks, eq(bookmarkTags.bookmarkId, bookmarks.id))
      .where(and(eq(tags.userId, userId), eq(bookmarks.userId, userId)))
      .groupBy(tags.name)
      .orderBy(desc(count()))
      .limit(10);

    // 统计最近7天活动
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const [addedThisWeek] = await db
      .select({ count: count() })
      .from(bookmarks)
      .where(
        and(
          eq(bookmarks.userId, userId),
          gte(bookmarks.createdAt, sevenDaysAgo)
        )
      );

    const [deletedThisWeek] = await db
      .select({ count: count() })
      .from(deletionHistory)
      .where(
        and(
          eq(deletionHistory.userId, userId),
          gte(deletionHistory.deletedAt, sevenDaysAgo)
        )
      );

    // 查找用户最近一次活动时间（基于收藏创建时间）
    const [lastActivity] = await db
      .select({ createdAt: bookmarks.createdAt })
      .from(bookmarks)
      .where(eq(bookmarks.userId, userId))
      .orderBy(desc(bookmarks.createdAt))
      .limit(1);

    return NextResponse.json({
      success: true,
      data: {
        totalBookmarks: bookmarkCount.count,
        totalGroups: groupCount.count,
        totalTags: tagCount.count,
        bookmarksByGroup,
        topTags,
        recentActivity: {
          addedThisWeek: addedThisWeek.count,
          deletedThisWeek: deletedThisWeek.count,
          lastActiveAt: lastActivity?.createdAt || null,
        },
      },
    });
  } catch (error) {
    console.error("获取用户收藏统计失败:", error);
    return NextResponse.json(
      { error: "获取统计信息失败，请稍后重试" },
      { status: 500 }
    );
  }
}
