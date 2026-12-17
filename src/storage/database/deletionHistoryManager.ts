import { eq, and, sql, desc } from "drizzle-orm";
import { getDb } from "@/lib/db.standalone";
import { deletionHistory, type BookmarkWithTags } from "./shared/schema";

interface BookmarkRecord {
  id: string;
  userId: string;
  groupId: string | null;
  url: string;
  title: string | null;
  subtitle: string | null;
  note: string | null;
  iconUrl: string | null;
  iconBase64: string | null;
  favicon: string | null;
  sortOrder: number;
  serialNumber: string | null;
  createdAt: string;
  updatedAt: string | null;
  groupName: string | null; // 恢复时用于重建分组
  tags: Array<{
    id: string;
    userId: string;
    name: string;
    color: string | null;
  }>;
}

interface GroupRecord {
  id: string;
  userId: string;
  name: string;
  color: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string | null;
  bookmarkCount: number; // 记录分组下网址数量
}

interface DeletionRecord {
  id: string;
  userId: string;
  deletionType: string;
  sourceName: string | null;
  bookmarkData: string;
  deletedAt: Date;
  createdAt: Date;
}

export class DeletionHistoryManager {
  // 记录删除历史（最多保留10条）
  // 参数说明：
  // - deletionType: 'bookmark' | 'group' | 'tag'
  // - data: BookmarkRecord[] (网址数组) 或 GroupRecord (分组对象)
  // - sourceName: 分组名称（仅用于分组删除）
  async recordDeletion(
    userId: string,
    deletionType: 'bookmark' | 'group' | 'tag',
    data: BookmarkRecord[] | GroupRecord,
    sourceName?: string
  ): Promise<void> {
    const db = await getDb();

    const bookmarkData = JSON.stringify(data);

    // 插入新的删除记录
    await db.insert(deletionHistory).values({
      userId,
      deletionType,
      sourceName: sourceName || null,
      bookmarkData,
      deletedAt: new Date(),
    });

    // 检查并删除超过10条的最旧记录
    const allHistory = await db
      .select({ id: deletionHistory.id, deletedAt: deletionHistory.deletedAt })
      .from(deletionHistory)
      .where(eq(deletionHistory.userId, userId))
      .orderBy(desc(deletionHistory.deletedAt));

    // 如果超过10条，删除最旧的记录
    if (allHistory.length > 10) {
      // 获取需要删除的记录ID（从第11条开始）
      const idsToDelete = allHistory.slice(10).map(h => h.id);

      // 逐个删除最旧的记录
      for (const id of idsToDelete) {
        await db.delete(deletionHistory).where(eq(deletionHistory.id, id));
      }
    }
  }

  // 获取用户的删除历史（最多10条）
  async getDeletionHistory(userId: string): Promise<DeletionRecord[]> {
    const db = await getDb();

    const history = await db
      .select()
      .from(deletionHistory)
      .where(eq(deletionHistory.userId, userId))
      .orderBy(desc(deletionHistory.deletedAt))
      .limit(10);

    // 过滤掉bookmarkData为null的记录（理论上不应该有）
    return history
      .filter(record => record.bookmarkData !== null)
      .map(record => ({
        id: record.id,
        userId: record.userId,
        deletionType: record.deletionType,
        sourceName: record.sourceName,
        bookmarkData: record.bookmarkData!,
        deletedAt: record.deletedAt,
        createdAt: record.createdAt,
      }));
  }

  // 获取单条删除历史
  async getDeletionById(id: string): Promise<DeletionRecord | null> {
    const db = await getDb();

    const [record] = await db
      .select()
      .from(deletionHistory)
      .where(eq(deletionHistory.id, id));

    if (!record || record.bookmarkData === null) {
      return null;
    }

    return {
      id: record.id,
      userId: record.userId,
      deletionType: record.deletionType,
      sourceName: record.sourceName,
      bookmarkData: record.bookmarkData,
      deletedAt: record.deletedAt,
      createdAt: record.createdAt,
    };
  }

  // 恢复删除的分组或标签（只恢复分组/标签名称，不恢复网址）
  async restoreDeletion(userId: string, historyId: string): Promise<void> {
    const db = await getDb();
    const { groups, tags } = await import("./shared/schema");

    // 获取删除历史记录
    const historyRecord = await this.getDeletionById(historyId);
    if (!historyRecord || historyRecord.userId !== userId) {
      throw new Error("删除记录不存在或无权访问");
    }

    // 只恢复分组或标签删除类型
    if (historyRecord.deletionType !== 'group' && historyRecord.deletionType !== 'tag') {
      throw new Error("只能恢复分组或标签删除记录");
    }

    if (!historyRecord.sourceName) {
      throw new Error("源名称不存在");
    }

    if (historyRecord.deletionType === 'group') {
      // 恢复分组
      const groupRecord: GroupRecord = JSON.parse(historyRecord.bookmarkData);

      // 检查分组是否已存在
      const [existingGroup] = await db
        .select()
        .from(groups)
        .where(and(
          eq(groups.userId, userId),
          eq(groups.name, historyRecord.sourceName)
        ));

      if (existingGroup) {
        throw new Error("分组已存在，无需恢复");
      }

      // 恢复分组（只恢复分组名称，不恢复网址）
      await db.insert(groups).values({
        userId,
        name: groupRecord.name,
        color: groupRecord.color,
        sortOrder: groupRecord.sortOrder,
        bookmarksCount: 0, // 恢复时网址数量为0
      });
    } else if (historyRecord.deletionType === 'tag') {
      // 恢复标签
      const tagRecord: any = JSON.parse(historyRecord.bookmarkData);

      // 检查标签是否已存在
      const [existingTag] = await db
        .select()
        .from(tags)
        .where(and(
          eq(tags.userId, userId),
          eq(tags.name, historyRecord.sourceName)
        ));

      if (existingTag) {
        throw new Error("标签已存在，无需恢复");
      }

      // 恢复标签（只恢复标签名称，不恢复网址）
      await db.insert(tags).values({
        userId,
        name: tagRecord.name,
        color: tagRecord.color,
      });
    }

    // 恢复成功后自动删除这条删除历史记录
    await db.delete(deletionHistory).where(eq(deletionHistory.id, historyId));
  }

  // 删除历史记录
  async deleteDeletionHistory(userId: string, historyId: string): Promise<boolean> {
    const db = await getDb();

    const result = await db
      .delete(deletionHistory)
      .where(and(
        eq(deletionHistory.id, historyId),
        eq(deletionHistory.userId, userId)
      ));

    return (result.rowCount ?? 0) > 0;
  }

  // 生成下一个序号（优先使用空缺序号）
  private async generateNextSerialNumber(userId: string): Promise<string> {
    const db = await getDb();
    const { bookmarks } = await import("./shared/schema");

    // 获取用户的所有已使用的序号
    const result = await db
      .select({ serialNumber: bookmarks.serialNumber })
      .from(bookmarks)
      .where(and(
        eq(bookmarks.userId, userId),
        sql`${bookmarks.serialNumber} IS NOT NULL`
      ))
      .orderBy(sql`${bookmarks.serialNumber}`);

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
}

export const deletionHistoryManager = new DeletionHistoryManager();
