import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db.standalone";
import { bookmarks, users, groups, bookmarkTags, tags } from "@/storage/database/shared/schema";
import { cookies } from "next/headers";
import { eq, and, or, like, desc, sql, inArray } from "drizzle-orm";

/**
 * 全局收藏管理API
 * GET /api/admin/bookmarks
 *
 * 查询参数:
 * - page: 页码（默认 1）
 * - pageSize: 每页数量（默认 20）
 * - userId: 用户ID筛选
 * - groupId: 分组ID筛选
 * - tagId: 标签ID筛选
 * - search: 搜索关键词（标题、URL、备注）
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

    // 获取查询参数
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1", 10);
    const pageSize = parseInt(searchParams.get("pageSize") || "20", 10);
    const userId = searchParams.get("userId");
    const groupId = searchParams.get("groupId");
    const tagId = searchParams.get("tagId");
    const search = searchParams.get("search") || "";

    const db = await getDb();

    // 构建查询条件
    const conditions = [];

    // 用户筛选
    if (userId) {
      conditions.push(eq(bookmarks.userId, userId));
    }

    // 分组筛选
    if (groupId) {
      conditions.push(eq(bookmarks.groupId, groupId));
    }

    // 标签筛选
    if (tagId) {
      conditions.push(eq(bookmarkTags.tagId, tagId));
    }

    // 搜索筛选
    if (search) {
      conditions.push(
        or(
          like(bookmarks.title, `%${search}%`),
          like(bookmarks.url, `%${search}%`),
          like(bookmarks.subtitle, `%${search}%`),
          like(bookmarks.note, `%${search}%`)
        )
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    // 计算总数
    let queryCount;
    if (tagId) {
      // 如果有标签筛选，需要通过JOIN查询
      const [countResult] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(bookmarks)
        .leftJoin(bookmarkTags, eq(bookmarks.id, bookmarkTags.bookmarkId))
        .where(whereClause);
      queryCount = countResult.count;
    } else {
      const [countResult] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(bookmarks)
        .where(whereClause);
      queryCount = countResult.count;
    }

    const total = queryCount;

    // 分页查询
    const offset = (page - 1) * pageSize;

    let bookmarksQuery;
    if (tagId) {
      // 如果有标签筛选，需要JOIN
      bookmarksQuery = await db
        .select({
          id: bookmarks.id,
          url: bookmarks.url,
          title: bookmarks.title,
          subtitle: bookmarks.subtitle,
          note: bookmarks.note,
          serialNumber: bookmarks.serialNumber,
          createdAt: bookmarks.createdAt,
          userId: bookmarks.userId,
          groupId: bookmarks.groupId,
          user: {
            id: users.id,
            nickname: users.nickname,
            email: users.email,
            avatar: users.avatar,
          },
          group: {
            id: groups.id,
            name: groups.name,
            color: groups.color,
          },
        })
        .from(bookmarks)
        .leftJoin(users, eq(bookmarks.userId, users.id))
        .leftJoin(groups, eq(bookmarks.groupId, groups.id))
        .leftJoin(bookmarkTags, eq(bookmarks.id, bookmarkTags.bookmarkId))
        .where(whereClause)
        .orderBy(desc(bookmarks.createdAt))
        .limit(pageSize)
        .offset(offset);
    } else {
      bookmarksQuery = await db
        .select({
          id: bookmarks.id,
          url: bookmarks.url,
          title: bookmarks.title,
          subtitle: bookmarks.subtitle,
          note: bookmarks.note,
          serialNumber: bookmarks.serialNumber,
          createdAt: bookmarks.createdAt,
          userId: bookmarks.userId,
          groupId: bookmarks.groupId,
          user: {
            id: users.id,
            nickname: users.nickname,
            email: users.email,
            avatar: users.avatar,
          },
          group: {
            id: groups.id,
            name: groups.name,
            color: groups.color,
          },
        })
        .from(bookmarks)
        .leftJoin(users, eq(bookmarks.userId, users.id))
        .leftJoin(groups, eq(bookmarks.groupId, groups.id))
        .where(whereClause)
        .orderBy(desc(bookmarks.createdAt))
        .limit(pageSize)
        .offset(offset);
    }

    // 获取每个收藏的标签
    const bookmarkIds = bookmarksQuery.map(b => b.id);
    const tagRelations = bookmarkIds.length > 0
      ? await db
          .select({
            bookmarkId: bookmarkTags.bookmarkId,
            tag: {
              id: tags.id,
              name: tags.name,
              color: tags.color,
            },
          })
          .from(bookmarkTags)
          .leftJoin(tags, eq(bookmarkTags.tagId, tags.id))
          .where(inArray(bookmarkTags.bookmarkId, bookmarkIds))
      : [];

    // 整理标签数据
    const bookmarkTagsMap = new Map();
    tagRelations.forEach(relation => {
      if (!bookmarkTagsMap.has(relation.bookmarkId)) {
        bookmarkTagsMap.set(relation.bookmarkId, []);
      }
      if (relation.tag) {
        bookmarkTagsMap.get(relation.bookmarkId).push(relation.tag);
      }
    });

    // 添加标签到每个收藏
    const bookmarksWithTags = bookmarksQuery.map(bookmark => ({
      ...bookmark,
      tags: bookmarkTagsMap.get(bookmark.id) || [],
    }));

    return NextResponse.json({
      success: true,
      data: {
        bookmarks: bookmarksWithTags,
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  } catch (error) {
    console.error("获取全局收藏列表失败:", error);
    return NextResponse.json(
      { error: "获取收藏列表失败" },
      { status: 500 }
    );
  }
}
