import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db.standalone";
import { users, bookmarks } from "@/storage/database/shared/schema";
import { eq, desc, or, like, sql, count } from "drizzle-orm";
import { cookies } from "next/headers";

/**
 * 获取用户列表API
 * GET /api/admin/users?page=1&limit=10&search=
 */
export async function GET(request: NextRequest) {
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

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10");
    const search = searchParams.get("search") || "";

    const db = await getDb();
    const offset = (page - 1) * limit;

    // 构建查询条件
    let whereCondition = undefined;
    if (search) {
      whereCondition = or(
        like(users.nickname, `%${search}%`),
        like(users.email, `%${search}%`),
        sql`${users.phone} LIKE ${`%${search}%`}`
      );
    }

    // 获取用户列表
    const userList = await db
      .select({
        id: users.id,
        nickname: users.nickname,
        email: users.email,
        phone: users.phone,
        avatar: users.avatar,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(whereCondition)
      .orderBy(desc(users.createdAt))
      .limit(limit)
      .offset(offset);

    // 获取总数
    const [totalResult] = await db
      .select({ count: count() })
      .from(users)
      .where(whereCondition);

    // 获取每个用户的网址数量
    const userBookmarks = await db
      .select({
        userId: bookmarks.userId,
        bookmarkCount: count(),
      })
      .from(bookmarks)
      .groupBy(bookmarks.userId);

    // 合并数据
    const usersWithBookmarks = userList.map((user) => {
      const bookmarkInfo = userBookmarks.find((ub) => ub.userId === user.id);
      return {
        ...user,
        bookmarkCount: bookmarkInfo?.bookmarkCount || 0,
      };
    });

    return NextResponse.json({
      success: true,
      users: usersWithBookmarks,
      pagination: {
        page,
        limit,
        total: totalResult.count,
        totalPages: Math.ceil(totalResult.count / limit),
      },
    });
  } catch (error) {
    console.error("获取用户列表失败:", error);
    return NextResponse.json(
      { error: "获取用户列表失败" },
      { status: 500 }
    );
  }
}
