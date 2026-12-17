import { NextResponse } from "next/server";
import { getDb } from "@/lib/db.standalone";
import { sql } from "drizzle-orm";

// 数据库迁移：添加 deviceId 和 nickname 字段到 users 表
export async function POST() {
  try {
    const db = await getDb();

    // 检查 deviceId 字段是否存在
    const checkDeviceId = await db.execute(sql`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_name = 'users' AND column_name = 'device_id'
    `);

    if (checkDeviceId.rows.length === 0) {
      // 添加 deviceId 字段（可选，不再强制 NOT NULL）
      await db.execute(sql`
        ALTER TABLE users ADD COLUMN device_id VARCHAR(128) UNIQUE
      `);

      console.log("✓ 添加 deviceId 字段成功");
    } else {
      console.log("✓ deviceId 字段已存在，跳过");
    }

    // 检查 nickname 字段是否存在
    const checkNickname = await db.execute(sql`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_name = 'users' AND column_name = 'nickname'
    `);

    if (checkNickname.rows.length === 0) {
      // 添加 nickname 字段
      await db.execute(sql`
        ALTER TABLE users ADD COLUMN nickname VARCHAR(128)
      `);

      // 将 username 复制到 nickname（默认昵称为用户名）
      await db.execute(sql`
        UPDATE users SET nickname = username WHERE nickname IS NULL
      `);

      console.log("✓ 添加 nickname 字段成功");
    } else {
      console.log("✓ nickname 字段已存在，跳过");
    }

    // 创建 deviceId 索引
    try {
      await db.execute(sql`
        CREATE INDEX IF NOT EXISTS users_device_id_idx ON users(device_id)
      `);
      console.log("✓ deviceId 索引已创建");
    } catch (error) {
      console.log("✓ deviceId 索引已存在");
    }

    return NextResponse.json({
      success: true,
      message: "数据库迁移完成",
    });
  } catch (error) {
    console.error("数据库迁移失败:", error);
    return NextResponse.json(
      { error: "数据库迁移失败：" + String(error) },
      { status: 500 }
    );
  }
}
