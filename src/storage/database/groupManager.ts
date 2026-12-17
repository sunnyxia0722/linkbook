import { eq, SQL, and, desc, asc, sql } from "drizzle-orm";
import { getDb } from "@/lib/db.standalone";
import { groups, insertGroupSchema, updateGroupSchema } from "./shared/schema";
import { bookmarks } from "./shared/schema";
import type { Group, InsertGroup, UpdateGroup } from "./shared/schema";

export class GroupManager {
  async createGroup(data: InsertGroup): Promise<Group> {
    const db = await getDb();
    const validated = insertGroupSchema.parse(data);
    const [group] = await db.insert(groups).values(validated).returning();
    return group;
  }

  async getGroupById(id: string): Promise<Group | null> {
    const db = await getDb();
    const [group] = await db.select().from(groups).where(eq(groups.id, id));
    return group || null;
  }

  async getGroupsByUserId(userId: string): Promise<Group[]> {
    const db = await getDb();
    return db
      .select()
      .from(groups)
      .where(eq(groups.userId, userId))
      .orderBy(asc(groups.sortOrder), desc(groups.createdAt));
  }

  async updateGroup(id: string, data: UpdateGroup): Promise<Group | null> {
    const db = await getDb();
    const validated = updateGroupSchema.parse(data);
    const [group] = await db
      .update(groups)
      .set({ ...validated, updatedAt: new Date() })
      .where(eq(groups.id, id))
      .returning();
    return group || null;
  }

  async deleteGroup(id: string): Promise<boolean> {
    const db = await getDb();
    
    // 第一步：获取分组信息
    const group = await this.getGroupById(id);
    if (!group) {
      return false;
    }

    // 第二步：获取分组下的所有网址（包括标签）
    const { bookmarkManager } = await import("./bookmarkManager");
    const bookmarksToDelete = await bookmarkManager.getBookmarksByGroupId(id);

    // 第三步：备份分组信息到删除历史（无论分组下是否有网址）
    const { deletionHistoryManager } = await import("./deletionHistoryManager");
    
    // 备份分组信息（不备份网址数据）
    const groupRecord = {
      id: group.id,
      userId: group.userId,
      name: group.name,
      color: group.color,
      sortOrder: group.sortOrder,
      createdAt: group.createdAt.toISOString(),
      updatedAt: group.updatedAt?.toISOString() || null,
      bookmarkCount: bookmarksToDelete.length, // 记录分组下网址数量
    };

    await deletionHistoryManager.recordDeletion(
      group.userId,
      'group',
      groupRecord,
      group.name
    );

    // 第四步：删除分组（分组下的网址会自动删除，因为外键设置为SET NULL）
    const result = await db.delete(groups).where(eq(groups.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  async getUserGroupCount(userId: string): Promise<number> {
    const db = await getDb();
    const [result] = await db
      .select({ count: groups.id })
      .from(groups)
      .where(eq(groups.userId, userId));
    return result?.count ? 1 : 0;
  }

  // 更新分组的网址数量
  async updateBookmarksCount(groupId: string): Promise<void> {
    const db = await getDb();
    
    // 统计该分组下的网址数量
    const [countResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(bookmarks)
      .where(eq(bookmarks.groupId, groupId));

    const bookmarksCount = countResult?.count || 0;

    // 更新分组表
    await db
      .update(groups)
      .set({ bookmarksCount })
      .where(eq(groups.id, groupId));
  }

  // 更新用户所有分组的网址数量（用于批量更新）
  async updateAllBookmarksCountForUser(userId: string): Promise<void> {
    const db = await getDb();
    
    // 获取用户的所有分组
    const userGroups = await this.getGroupsByUserId(userId);
    
    // 为每个分组更新网址数量
    for (const group of userGroups) {
      await this.updateBookmarksCount(group.id);
    }
  }
}

export const groupManager = new GroupManager();
