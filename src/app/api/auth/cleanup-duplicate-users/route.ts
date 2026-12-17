import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db.standalone";
import { users, bookmarks, groups, tags, bookmarkTags } from "@/storage/database/shared/schema";
import { sql } from "drizzle-orm";

// 清理重复账号：保留选中账号，删除其他账号
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { phone, keepUserId } = body;

    if (!phone || !keepUserId) {
      return NextResponse.json(
        { error: "手机号和保留用户ID不能为空" },
        { status: 400 }
      );
    }

    const db = await getDb();

    // 规范化手机号（移除空格）
    const normalizedPhone = phone.replace(/\s+/g, '');

    // 查询所有用户，找出该手机号对应的所有账号（规范化手机号匹配）
    const allUsers = await db
      .select()
      .from(users)
      .where(sql`${users.phone} IS NOT NULL`);

    // 规范化手机号进行匹配
    const matchedUsers = allUsers.filter(u =>
      u.phone && u.phone.replace(/\s+/g, '') === normalizedPhone
    );

    const userIds = matchedUsers.map(u => u.id);

    if (userIds.length <= 1) {
      return NextResponse.json({
        success: true,
        message: "该手机号只有一个账号，无需清理",
      });
    }

    // 找出需要删除的账号（不包括要保留的）
    const userIdsToDelete = userIds.filter((id: string) => id !== keepUserId);

    if (userIdsToDelete.length === 0) {
      return NextResponse.json({
        success: true,
        message: "没有需要删除的账号",
      });
    }

    // 开始事务删除相关数据
    // 1. 删除书签标签关联
    for (const userId of userIdsToDelete) {
      await db.execute(`
        DELETE FROM bookmark_tags
        WHERE bookmark_id IN (
          SELECT id FROM bookmarks WHERE user_id = '${userId}'
        );
      `);
    }

    // 2. 删除标签
    for (const userId of userIdsToDelete) {
      await db.execute(`
        DELETE FROM tags WHERE user_id = '${userId}';
      `);
    }

    // 3. 删除书签
    for (const userId of userIdsToDelete) {
      await db.execute(`
        DELETE FROM bookmarks WHERE user_id = '${userId}';
      `);
    }

    // 4. 删除分组
    for (const userId of userIdsToDelete) {
      await db.execute(`
        DELETE FROM groups WHERE user_id = '${userId}';
      `);
    }

    // 5. 删除用户
    for (const userId of userIdsToDelete) {
      await db.execute(`
        DELETE FROM users WHERE id = '${userId}';
      `);
    }

    return NextResponse.json({
      success: true,
      message: `成功清理 ${userIdsToDelete.length} 个重复账号`,
      deletedCount: userIdsToDelete.length,
      keepUserId,
    });
  } catch (error) {
    console.error("清理重复账号失败:", error);
    return NextResponse.json(
      { error: "清理重复账号失败，请稍后重试" },
      { status: 500 }
    );
  }
}
