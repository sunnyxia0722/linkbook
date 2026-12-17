import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db.standalone";

// 数据库迁移：为nickname字段添加UNIQUE约束
export async function GET(request: NextRequest) {
  try {
    const db = await getDb();

    // Step 1: 查找重复的nickname
    const duplicatesResult = await db.execute(`
      SELECT nickname, COUNT(*) as count
      FROM users
      WHERE nickname IS NOT NULL
      GROUP BY nickname
      HAVING COUNT(*) > 1;
    `);

    const duplicates = duplicatesResult.rows || [];

    // Step 2: 处理重复的nickname（为重复的添加后缀）
    for (const dup of duplicates) {
      const nickname = String(dup.nickname || '');
      const count = parseInt(String(dup.count || '0'), 10);

      // 查找这些重复的记录
      const usersWithDupNickname = await db.execute(`
        SELECT id, nickname, phone
        FROM users
        WHERE nickname = '${nickname}'
        ORDER BY created_at;
      `);

      const users = usersWithDupNickname.rows || [];

      // 保留第一个用户的原昵称，其余的添加后缀
      for (let i = 1; i < users.length; i++) {
        const user = users[i] as any;
        const phone = String(user.phone || '');
        const phoneLast4 = phone.length >= 4 ? phone.slice(-4) : String(i);
        const newNickname = `${nickname}_${phoneLast4}`;
        await db.execute(`
          UPDATE users
          SET nickname = '${newNickname}'
          WHERE id = '${user.id}';
        `);
      }
    }

    // Step 3: 处理NULL值（使用phone后缀填充）
    await db.execute(`
      UPDATE users
      SET nickname = 'user_' || SUBSTRING(phone FROM LENGTH(phone) - 3)
      WHERE nickname IS NULL AND phone IS NOT NULL;
    `);

    // Step 4: 为nickname添加NOT NULL约束
    await db.execute(`
      ALTER TABLE users
      ALTER COLUMN nickname SET NOT NULL;
    `);

    // Step 5: 为nickname添加UNIQUE约束
    await db.execute(`
      ALTER TABLE users
      ADD CONSTRAINT users_nickname_unique UNIQUE (nickname);
    `);

    // Step 6: 创建索引
    await db.execute(`
      CREATE INDEX IF NOT EXISTS users_nickname_idx ON users(nickname);
    `);

    return NextResponse.json({
      success: true,
      message: "数据库迁移完成：nickname字段已添加UNIQUE约束",
      duplicatesProcessed: duplicates.length,
    });
  } catch (error: any) {
    console.error("数据库迁移失败:", error);

    // 如果是因为约束已存在，忽略错误
    if (error.message?.includes('already exists') || error.code === '23505') {
      return NextResponse.json({
        success: true,
        message: "nickname约束已存在，无需迁移",
      });
    }

    return NextResponse.json(
      {
        success: false,
        error: error.message || "数据库迁移失败",
      },
      { status: 500 }
    );
  }
}
