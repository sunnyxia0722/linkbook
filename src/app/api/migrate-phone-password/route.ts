import { NextResponse } from "next/server";
import { getDb } from "@/lib/db.standalone";
import { sql } from "drizzle-orm";

// 数据库迁移：添加 phone 和 password 字段到 users 表
export async function POST() {
  try {
    const db = await getDb();

    // 检查 phone 字段是否存在
    const checkPhone = await db.execute(sql`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_name = 'users' AND column_name = 'phone'
    `);

    if (checkPhone.rows.length === 0) {
      // 添加 phone 字段
      await db.execute(sql`
        ALTER TABLE users ADD COLUMN phone VARCHAR(20)
      `);

      // 创建唯一索引
      await db.execute(sql`
        CREATE UNIQUE INDEX users_phone_idx ON users(phone) WHERE phone IS NOT NULL
      `);

      console.log("✓ 添加 phone 字段成功");
    } else {
      console.log("✓ phone 字段已存在，跳过");
    }

    // 检查 password 字段是否存在
    const checkPassword = await db.execute(sql`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_name = 'users' AND column_name = 'password'
    `);

    if (checkPassword.rows.length === 0) {
      // 添加 password 字段
      await db.execute(sql`
        ALTER TABLE users ADD COLUMN password VARCHAR(255)
      `);

      console.log("✓ 添加 password 字段成功");
    } else {
      console.log("✓ password 字段已存在，跳过");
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
