import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db.standalone";
import { users, bookmarks, groups, tags, bookmarkTags } from "@/storage/database/shared/schema";
import { cookies } from "next/headers";
import { eq, and, or, like, desc, sql } from "drizzle-orm";

/**
 * 查询用户收藏列表API
 * GET /api/admin/users/:userId/bookmarks
 *
 * 查询参数:
 * - groupId: 筛选分组ID（可选）
 * - tagId: 筛选标签ID（可选）
 * - search: 标题/URL关键词搜索（可选）
 * - page: 页码（默认 1）
 * - pageSize: 每页数量（默认 20）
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

    // 获取查询参数
    const { searchParams } = new URL(request.url);
    const groupId = searchParams.get("groupId") || "";
    const tagId = searchParams.get("tagId") || "";
    const search = searchParams.get("search") || "";
    const page = parseInt(searchParams.get("page") || "1", 10);
    const pageSize = parseInt(searchParams.get("pageSize") || "20", 10);

    const db = await getDb();

    // 查询用户信息
    const [user] = await db
      .select({
        id: users.id,
        nickname: users.nickname,
        email: users.email,
        avatar: users.avatar,
      })
      .from(users)
      .where(eq(users.id, userId));

    if (!user) {
      return NextResponse.json(
        { error: "用户不存在" },
        { status: 404 }
      );
    }

    // 构建查询条件
    const conditions = [eq(bookmarks.userId, userId)];

    // 分组筛选
    if (groupId) {
      conditions.push(eq(bookmarks.groupId, groupId));
    }

    // 标签筛选
    if (tagId) {
      conditions.push(
        sql`${bookmarks.id} IN (SELECT bookmark_id FROM bookmark_tags WHERE tag_id = ${tagId})` as any
      );
    }

    // 搜索筛选
    if (search) {
      conditions.push(
        or(
          like(bookmarks.title, `%${search}%`),
          like(bookmarks.url, `%${search}%`)
        )!
      );
    }

    // 计算总数
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const [countResult] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(bookmarks)
      .where(whereClause || sql`1=1`);

    const total = countResult.count;

    // 分页查询收藏列表
    const offset = (page - 1) * pageSize;
    const bookmarkList = await db
      .select({
        id: bookmarks.id,
        url: bookmarks.url,
        title: bookmarks.title,
        subtitle: bookmarks.subtitle,
        note: bookmarks.note,
        groupId: bookmarks.groupId,
        groupName: groups.name,
        serialNumber: bookmarks.serialNumber,
        createdAt: bookmarks.createdAt,
      })
      .from(bookmarks)
      .leftJoin(groups, eq(bookmarks.groupId, groups.id))
      .where(whereClause || sql`1=1`)
      .orderBy(desc(bookmarks.createdAt))
      .limit(pageSize)
      .offset(offset);

    // 查询每个收藏的标签
    const bookmarksWithTags = await Promise.all(
      bookmarkList.map(async (bookmark) => {
        const bookmarkTagsList = await db
          .select({
            id: tags.id,
            name: tags.name,
            color: tags.color,
          })
          .from(tags)
          .innerJoin(bookmarkTags, eq(tags.id, bookmarkTags.tagId))
          .where(eq(bookmarkTags.bookmarkId, bookmark.id));

        return {
          ...bookmark,
          tags: bookmarkTagsList,
        };
      })
    );

    return NextResponse.json({
      success: true,
      data: {
        user,
        bookmarks: bookmarksWithTags,
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  } catch (error) {
    console.error("查询用户收藏失败:", error);
    return NextResponse.json(
      { error: "查询失败，请稍后重试" },
      { status: 500 }
    );
  }
}
