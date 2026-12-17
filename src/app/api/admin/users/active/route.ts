import { NextResponse } from "next/server";
import { getDb } from "@/lib/db.standalone";
import { users, bookmarks, groups, tags } from "@/storage/database/shared/schema";
import { sql, eq } from "drizzle-orm";
import { cookies } from "next/headers";

/**
 * 获取活跃用户API
 * GET /api/admin/users/active
 *
 * 返回最近7天内注册的用户及其使用统计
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

    // 统计最近7天内注册的用户
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const activeUsers = await db
      .select({
        id: users.id,
        username: users.username,
        email: users.email,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(sql`${users.createdAt} >= ${sevenDaysAgo}`)
      .orderBy(sql`${users.createdAt} DESC`);

    // 为每个用户获取统计信息
    const usersWithStats = await Promise.all(
      activeUsers.map(async (user) => {
        const [bookmarkResult] = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(bookmarks)
          .where(eq(bookmarks.userId, user.id));

        const [groupResult] = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(groups)
          .where(eq(groups.userId, user.id));

        const [tagResult] = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(tags)
          .where(eq(tags.userId, user.id));

        return {
          ...user,
          bookmarkCount: bookmarkResult.count,
          groupCount: groupResult.count,
          tagCount: tagResult.count,
        };
      })
    );

    return NextResponse.json({
      success: true,
      users: usersWithStats,
    });
  } catch (error) {
    console.error("获取活跃用户失败:", error);
    return NextResponse.json(
      { error: "获取活跃用户失败" },
      { status: 500 }
    );
  }
}
