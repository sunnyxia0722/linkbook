import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db.standalone";
import { users, bookmarks, groups, tags } from "@/storage/database/shared/schema";
import { cookies } from "next/headers";
import { eq, count } from "drizzle-orm";

/**
 * 获取用户详情API
 * GET /api/admin/users/[id]
 *
 * 返回用户基本信息和统计数据
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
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

    const { id } = await params;
    const db = await getDb();

    // 查询用户信息
    const [user] = await db
      .select({
        id: users.id,
        nickname: users.nickname,
        email: users.email,
        phone: users.phone,
        avatar: users.avatar,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
      })
      .from(users)
      .where(eq(users.id, id));

    if (!user) {
      return NextResponse.json(
        { error: "用户不存在" },
        { status: 404 }
      );
    }

    // 统计用户收藏数
    const [bookmarkCount] = await db
      .select({ count: count() })
      .from(bookmarks)
      .where(eq(bookmarks.userId, id));

    // 统计用户分组数
    const [groupCount] = await db
      .select({ count: count() })
      .from(groups)
      .where(eq(groups.userId, id));

    // 统计用户标签数
    const [tagCount] = await db
      .select({ count: count() })
      .from(tags)
      .where(eq(tags.userId, id));

    // 获取最近收藏（最多5条）
    const recentBookmarks = await db
      .select({
        id: bookmarks.id,
        url: bookmarks.url,
        title: bookmarks.title,
        subtitle: bookmarks.subtitle,
        createdAt: bookmarks.createdAt,
      })
      .from(bookmarks)
      .where(eq(bookmarks.userId, id))
      .orderBy(bookmarks.createdAt)
      .limit(5);

    return NextResponse.json({
      success: true,
      data: {
        user: {
          ...user,
          stats: {
            bookmarkCount: bookmarkCount.count,
            groupCount: groupCount.count,
            tagCount: tagCount.count,
          },
        },
        recentBookmarks,
      },
    });
  } catch (error) {
    console.error("获取用户详情失败:", error);
    return NextResponse.json(
      { error: "获取用户详情失败" },
      { status: 500 }
    );
  }
}
