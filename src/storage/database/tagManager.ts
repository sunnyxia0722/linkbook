import { eq, SQL, and, desc, asc, sql } from "drizzle-orm";
import { getDb } from "@/lib/db.standalone";
import { tags, insertTagSchema, updateTagSchema } from "./shared/schema";
import { bookmarkTags } from "./shared/schema";
import type { Tag, InsertTag, UpdateTag } from "./shared/schema";

export class TagManager {
  async createTag(data: InsertTag): Promise<Tag> {
    const db = await getDb();
    const validated = insertTagSchema.parse(data);
    const [tag] = await db.insert(tags).values(validated).returning();
    return tag;
  }

  async getTagById(id: string): Promise<Tag | null> {
    const db = await getDb();
    const [tag] = await db.select().from(tags).where(eq(tags.id, id));
    return tag || null;
  }

  async getTagsByUserId(userId: string): Promise<Tag[]> {
    const db = await getDb();
    return db
      .select()
      .from(tags)
      .where(eq(tags.userId, userId))
      .orderBy(desc(tags.createdAt));
  }

  async updateTag(id: string, data: UpdateTag): Promise<Tag | null> {
    const db = await getDb();
    const validated = updateTagSchema.parse(data);
    const [tag] = await db
      .update(tags)
      .set(validated)
      .where(eq(tags.id, id))
      .returning();
    return tag || null;
  }

  async deleteTag(id: string): Promise<boolean> {
    const db = await getDb();

    // 第一步：获取标签信息
    const tag = await this.getTagById(id);
    if (!tag) {
      return false;
    }

    // 第二步：获取该标签下的网址数量
    const bookmarksWithTag = await db
      .select({ bookmarkId: bookmarkTags.bookmarkId })
      .from(bookmarkTags)
      .where(eq(bookmarkTags.tagId, id));

    // 第三步：备份标签信息到删除历史（无论标签下是否有网址）
    const { deletionHistoryManager } = await import("./deletionHistoryManager");

    const tagRecord = {
      id: tag.id,
      userId: tag.userId,
      name: tag.name,
      color: tag.color,
      sortOrder: 0,
      createdAt: tag.createdAt.toISOString(),
      updatedAt: null,
      bookmarkCount: bookmarksWithTag.length, // 记录标签下网址数量
    };

    await deletionHistoryManager.recordDeletion(
      tag.userId,
      'tag',
      tagRecord,
      tag.name
    );

    // 第四步：删除标签
    const result = await db.delete(tags).where(eq(tags.id, id));

    return (result.rowCount ?? 0) > 0;
  }

  async getTagsByBookmarkId(bookmarkId: string): Promise<Tag[]> {
    const db = await getDb();
    return db
      .select()
      .from(tags)
      .innerJoin(bookmarkTags, eq(bookmarkTags.tagId, tags.id))
      .where(eq(bookmarkTags.bookmarkId, bookmarkId))
      .then((rows) => rows.map((row) => row.tags));
  }

  // 更新标签的网址数量
  async updateBookmarksCount(tagId: string): Promise<void> {
    const db = await getDb();
    
    // 统计该标签下的网址数量
    const [countResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(bookmarkTags)
      .where(eq(bookmarkTags.tagId, tagId));

    const bookmarksCount = countResult?.count || 0;

    // 更新标签表
    await db
      .update(tags)
      .set({ bookmarksCount })
      .where(eq(tags.id, tagId));
  }

  // 更新用户所有标签的网址数量（用于批量更新）
  async updateAllBookmarksCountForUser(userId: string): Promise<void> {
    const db = await getDb();
    
    // 获取用户的所有标签
    const userTags = await this.getTagsByUserId(userId);
    
    // 为每个标签更新网址数量
    for (const tag of userTags) {
      await this.updateBookmarksCount(tag.id);
    }
  }
}

export const tagManager = new TagManager();
