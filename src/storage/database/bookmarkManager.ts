import { eq, SQL, and, desc, asc, like, or, inArray, sql } from "drizzle-orm";
import { getDb } from "@/lib/db.standalone";
import {
  bookmarks,
  bookmarkTags,
  insertBookmarkSchema,
  updateBookmarkSchema,
  insertBookmarkTagSchema,
  groups,
} from "./shared/schema";
import type {
  Bookmark,
  InsertBookmark,
  UpdateBookmark,
  BookmarkWithTags,
} from "./shared/schema";

export class BookmarkManager {
  // 生成下一个序号（格式：a001, a002, ...）
  // 优先使用空缺的序号，如果没有空缺则使用最大序号+1
  async generateNextSerialNumber(userId: string): Promise<string> {
    const db = await getDb();

    // 获取用户的所有已使用的序号
    const result = await db
      .select({ serialNumber: bookmarks.serialNumber })
      .from(bookmarks)
      .where(and(
        eq(bookmarks.userId, userId),
        sql`${bookmarks.serialNumber} IS NOT NULL`
      ))
      .orderBy(asc(bookmarks.createdAt));

    // 提取所有序号的数字部分并排序
    const usedNumbers = result
      .map(row => {
        const match = row.serialNumber?.match(/a(\d+)/);
        return match ? parseInt(match[1]) : null;
      })
      .filter((num): num is number => num !== null)
      .sort((a, b) => a - b);

    // 从1开始找第一个缺失的数字
    let nextNumber = 1;
    for (const usedNumber of usedNumbers) {
      if (nextNumber === usedNumber) {
        nextNumber++;
      } else {
        // 找到空缺，跳出循环
        break;
      }
    }

    const serialNumber = `a${String(nextNumber).padStart(3, '0')}`;

    return serialNumber;
  }

  async createBookmark(data: InsertBookmark): Promise<Bookmark> {
    const db = await getDb();
    const validated = insertBookmarkSchema.parse(data);

    // 如果没有提供序号，自动生成
    if (!validated.serialNumber) {
      validated.serialNumber = await this.generateNextSerialNumber(validated.userId);
    }

    const [bookmark] = await db.insert(bookmarks).values(validated).returning();

    // 更新分组的网址数量
    if (bookmark.groupId) {
      const { groupManager } = await import("./groupManager");
      await groupManager.updateBookmarksCount(bookmark.groupId);
    }

    return bookmark;
  }

  async getBookmarkById(id: string): Promise<BookmarkWithTags | null> {
    const db = await getDb();
    const { tags } = await import("./shared/schema");

    const [bookmark] = await db.select().from(bookmarks).where(eq(bookmarks.id, id));
    if (!bookmark) return null;

    const tagList = await db
      .select()
      .from(tags)
      .innerJoin(bookmarkTags, eq(bookmarkTags.tagId, tags.id))
      .where(eq(bookmarkTags.bookmarkId, id));

    return {
      ...bookmark,
      tags: tagList.map((row) => row.tags),
    };
  }

  async getBookmarksByUserId(userId: string, sortBy: 'serialNumber' | 'createdAt' = 'serialNumber'): Promise<BookmarkWithTags[]> {
    const db = await getDb();
    const { tags } = await import("./shared/schema");

    // 根据sortBy参数决定排序方式
    const orderBy = sortBy === 'serialNumber'
      ? desc(sql`COALESCE(${bookmarks.serialNumber}, 'a000')`)
      : desc(bookmarks.createdAt);

    const bookmarkList = await db
      .select()
      .from(bookmarks)
      .where(eq(bookmarks.userId, userId))
      .orderBy(orderBy);

    const result: BookmarkWithTags[] = [];
    for (const bookmark of bookmarkList) {
      const tagList = await db
        .select()
        .from(tags)
        .innerJoin(bookmarkTags, eq(bookmarkTags.tagId, tags.id))
        .where(eq(bookmarkTags.bookmarkId, bookmark.id));

      result.push({
        ...bookmark,
        tags: tagList.map((row) => row.tags),
      });
    }

    return result;
  }

  async getBookmarksByGroupId(groupId: string, sortBy: 'serialNumber' | 'createdAt' = 'serialNumber'): Promise<BookmarkWithTags[]> {
    const db = await getDb();
    const { tags } = await import("./shared/schema");

    // 根据sortBy参数决定排序方式
    const orderBy = sortBy === 'serialNumber'
      ? desc(sql`COALESCE(${bookmarks.serialNumber}, 'a000')`)
      : desc(bookmarks.createdAt);

    const bookmarkList = await db
      .select()
      .from(bookmarks)
      .where(eq(bookmarks.groupId, groupId))
      .orderBy(orderBy);

    const result: BookmarkWithTags[] = [];
    for (const bookmark of bookmarkList) {
      const tagList = await db
        .select()
        .from(tags)
        .innerJoin(bookmarkTags, eq(bookmarkTags.tagId, tags.id))
        .where(eq(bookmarkTags.bookmarkId, bookmark.id));

      result.push({
        ...bookmark,
        tags: tagList.map((row) => row.tags),
      });
    }

    return result;
  }

  async getBookmarksByGroupAndTag(groupId: string, tagId: string, sortBy: 'serialNumber' | 'createdAt' = 'serialNumber'): Promise<BookmarkWithTags[]> {
    const db = await getDb();
    const { tags } = await import("./shared/schema");

    // 查找包含该标签的所有网址ID
    const bookmarkIdList = await db
      .select({ bookmarkId: bookmarkTags.bookmarkId })
      .from(bookmarkTags)
      .where(eq(bookmarkTags.tagId, tagId));

    const bookmarkIds = bookmarkIdList.map((item) => item.bookmarkId);

    if (bookmarkIds.length === 0) return [];

    // 根据sortBy参数决定排序方式
    const orderBy = sortBy === 'serialNumber'
      ? desc(sql`COALESCE(${bookmarks.serialNumber}, 'a000')`)
      : desc(bookmarks.createdAt);

    // 查找同时属于该分组且包含该标签的网址
    const bookmarkList = await db
      .select()
      .from(bookmarks)
      .where(
        and(
          eq(bookmarks.groupId, groupId),
          inArray(bookmarks.id, bookmarkIds)
        )
      )
      .orderBy(orderBy);

    const result: BookmarkWithTags[] = [];
    for (const bookmark of bookmarkList) {
      const tagList = await db
        .select()
        .from(tags)
        .innerJoin(bookmarkTags, eq(bookmarkTags.tagId, tags.id))
        .where(eq(bookmarkTags.bookmarkId, bookmark.id));

      result.push({
        ...bookmark,
        tags: tagList.map((row) => row.tags),
      });
    }

    return result;
  }

  async getBookmarksByTagId(tagId: string, sortBy: 'serialNumber' | 'createdAt' = 'serialNumber'): Promise<BookmarkWithTags[]> {
    const db = await getDb();
    const { tags } = await import("./shared/schema");

    const bookmarkIdList = await db
      .select({ bookmarkId: bookmarkTags.bookmarkId })
      .from(bookmarkTags)
      .where(eq(bookmarkTags.tagId, tagId));

    const bookmarkIds = bookmarkIdList.map((item) => item.bookmarkId);

    if (bookmarkIds.length === 0) return [];

    const conditions: SQL[] = [];
    for (const id of bookmarkIds) {
      conditions.push(eq(bookmarks.id, id));
    }

    // 根据sortBy参数决定排序方式
    const orderBy = sortBy === 'serialNumber'
      ? desc(sql`COALESCE(${bookmarks.serialNumber}, 'a000')`)
      : desc(bookmarks.createdAt);

    const bookmarkList = await db
      .select()
      .from(bookmarks)
      .where(or(...conditions) as SQL)
      .orderBy(orderBy);

    const result: BookmarkWithTags[] = [];
    for (const bookmark of bookmarkList) {
      const tagList = await db
        .select()
        .from(tags)
        .innerJoin(bookmarkTags, eq(bookmarkTags.tagId, tags.id))
        .where(eq(bookmarkTags.bookmarkId, bookmark.id));

      result.push({
        ...bookmark,
        tags: tagList.map((row) => row.tags),
      });
    }

    return result;
  }

  async searchBookmarks(userId: string, query: string, sortBy: 'serialNumber' | 'createdAt' = 'serialNumber'): Promise<BookmarkWithTags[]> {
    const db = await getDb();
    const { tags, groups } = await import("./shared/schema");

    // 查找匹配标签名的网址ID
    const matchingTagBookmarks = await db
      .select({ bookmarkId: bookmarkTags.bookmarkId })
      .from(tags)
      .innerJoin(bookmarkTags, eq(bookmarkTags.tagId, tags.id))
      .where(like(tags.name, `%${query}%`));

    const tagBookmarkIds = matchingTagBookmarks.map((item) => item.bookmarkId);

    // 查找匹配分组名的网址ID
    const matchingGroupBookmarks = await db
      .select({ id: bookmarks.id })
      .from(bookmarks)
      .innerJoin(groups, eq(bookmarks.groupId, groups.id))
      .where(and(eq(bookmarks.userId, userId), like(groups.name, `%${query}%`)));

    const groupBookmarkIds = matchingGroupBookmarks.map((item) => item.id);

    // 构建搜索条件
    const orConditions: SQL[] = [
      like(bookmarks.title, `%${query}%`),
      like(bookmarks.note, `%${query}%`),
      like(bookmarks.url, `%${query}%`),
    ];

    // 添加匹配标签名的条件
    if (tagBookmarkIds.length > 0) {
      const tagConditions: SQL[] = [];
      for (const id of tagBookmarkIds) {
        tagConditions.push(eq(bookmarks.id, id));
      }
      orConditions.push(or(...tagConditions) as SQL);
    }

    // 添加匹配分组名的条件
    if (groupBookmarkIds.length > 0) {
      const groupConditions: SQL[] = [];
      for (const id of groupBookmarkIds) {
        groupConditions.push(eq(bookmarks.id, id));
      }
      orConditions.push(or(...groupConditions) as SQL);
    }

    const conditions: SQL[] = [
      eq(bookmarks.userId, userId),
      or(...orConditions) as SQL,
    ];

    // 根据sortBy参数决定排序方式
    const orderBy = sortBy === 'serialNumber'
      ? desc(sql`COALESCE(${bookmarks.serialNumber}, 'a000')`)
      : desc(bookmarks.createdAt);

    const bookmarkList = await db
      .select()
      .from(bookmarks)
      .where(and(...conditions))
      .orderBy(orderBy);

    const result: BookmarkWithTags[] = [];
    for (const bookmark of bookmarkList) {
      const tagList = await db
        .select()
        .from(tags)
        .innerJoin(bookmarkTags, eq(bookmarkTags.tagId, tags.id))
        .where(eq(bookmarkTags.bookmarkId, bookmark.id));

      result.push({
        ...bookmark,
        tags: tagList.map((row) => row.tags),
      });
    }

    return result;
  }

  async updateBookmark(id: string, data: UpdateBookmark): Promise<Bookmark | null> {
    const db = await getDb();
    const validated = updateBookmarkSchema.parse(data);
    
    // 获取旧的网址信息（用于检查分组是否改变）
    const oldBookmark = await this.getBookmarkById(id);
    
    const [bookmark] = await db
      .update(bookmarks)
      .set({ ...validated, updatedAt: new Date() })
      .where(eq(bookmarks.id, id))
      .returning();

    if (!bookmark) return null;

    // 更新分组的网址数量（如果分组改变了）
    if (oldBookmark && (oldBookmark.groupId !== bookmark.groupId)) {
      const { groupManager } = await import("./groupManager");
      
      // 更新旧分组的网址数量
      if (oldBookmark.groupId) {
        await groupManager.updateBookmarksCount(oldBookmark.groupId);
      }
      
      // 更新新分组的网址数量
      if (bookmark.groupId) {
        await groupManager.updateBookmarksCount(bookmark.groupId);
      }
    }

    return bookmark;
  }

  async deleteBookmark(id: string): Promise<boolean> {
    const db = await getDb();

    // 第一步：获取网址的完整信息（包括分组和标签）
    const bookmark = await this.getBookmarkById(id);
    if (!bookmark) {
      return false;
    }

    // 第二步：删除网址
    const result = await db.delete(bookmarks).where(eq(bookmarks.id, id));

    // 第三步：更新分组的网址数量
    if (bookmark.groupId) {
      const { groupManager } = await import("./groupManager");
      await groupManager.updateBookmarksCount(bookmark.groupId);
    }

    return (result.rowCount ?? 0) > 0;
  }

  async addTagToBookmark(bookmarkId: string, tagId: string): Promise<void> {
    const db = await getDb();
    const validated = insertBookmarkTagSchema.parse({
      bookmarkId,
      tagId,
    });
    await db.insert(bookmarkTags).values(validated).onConflictDoNothing();

    // 更新标签的网址数量
    const { tagManager } = await import("./tagManager");
    await tagManager.updateBookmarksCount(tagId);
  }

  async removeTagFromBookmark(bookmarkId: string, tagId: string): Promise<boolean> {
    const db = await getDb();
    const result = await db
      .delete(bookmarkTags)
      .where(
        and(
          eq(bookmarkTags.bookmarkId, bookmarkId),
          eq(bookmarkTags.tagId, tagId)
        )
      );

    if (result.rowCount && result.rowCount > 0) {
      // 更新标签的网址数量
      const { tagManager } = await import("./tagManager");
      await tagManager.updateBookmarksCount(tagId);
    }

    return (result.rowCount ?? 0) > 0;
  }

  async updateBookmarkTags(
    bookmarkId: string,
    tagIds: string[]
  ): Promise<void> {
    const db = await getDb();

    // 获取网址当前的标签
    const bookmark = await this.getBookmarkById(bookmarkId);
    const currentTagIds = bookmark?.tags?.map((t: any) => t.id) || [];

    // 找出被删除的标签
    const deletedTagIds = currentTagIds.filter((id: string) => !tagIds.includes(id));

    // 找出新添加的标签
    const addedTagIds = tagIds.filter((id: string) => !currentTagIds.includes(id));

    // 删除所有现有标签关联
    await db
      .delete(bookmarkTags)
      .where(eq(bookmarkTags.bookmarkId, bookmarkId));

    // 添加新的标签关联
    if (tagIds.length > 0) {
      for (const tagId of tagIds) {
        const validated = insertBookmarkTagSchema.parse({
          bookmarkId,
          tagId,
        });
        await db.insert(bookmarkTags).values(validated);
      }
    }

    // 更新标签的网址数量
    const { tagManager } = await import("./tagManager");
    const allAffectedTagIds = [...deletedTagIds, ...addedTagIds];
    for (const tagId of allAffectedTagIds) {
      await tagManager.updateBookmarksCount(tagId);
    }
  }
}

export const bookmarkManager = new BookmarkManager();
