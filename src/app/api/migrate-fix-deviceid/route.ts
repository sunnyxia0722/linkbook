import { NextResponse } from "next/server";
import { getDb } from "@/lib/db.standalone";
import { sql } from "drizzle-orm";

// 数据库迁移：修复 device_id 字段的约束问题
// 为所有 null 的 device_id 填充默认值，并移除 NOT NULL 约束
export async function POST() {
  try {
    const db = await getDb();

    console.log("开始修复 device_id 字段...");

    // 步骤1：检查 device_id 字段是否为 NOT NULL
    const checkNotNull = await db.execute(sql`
      SELECT is_nullable
      FROM information_schema.columns
      WHERE table_name = 'users' AND column_name = 'device_id'
    `);

    let isNotNull = false;
    if (checkNotNull.rows.length > 0) {
      isNotNull = checkNotNull.rows[0].is_nullable === 'NO';
      console.log("device_id 字段 NOT NULL 状态:", isNotNull);
    }

    // 步骤2：如果为 NOT NULL 且存在 null 值，先填充默认值
    if (isNotNull) {
      const checkNullValues = await db.execute(sql`
        SELECT COUNT(*) as count
        FROM users
        WHERE device_id IS NULL
      `);

      const nullCount = parseInt((checkNullValues.rows[0] as any).count || '0');
      console.log("发现 null 值数量:", nullCount);

      if (nullCount > 0) {
        console.log("为 null 值填充默认 deviceId...");
        // 为所有 null 值生成唯一的 deviceId
        await db.execute(sql`
          UPDATE users
          SET device_id = 'device_' || id || '_' || EXTRACT(EPOCH FROM NOW())::bigint
          WHERE device_id IS NULL
        `);
        console.log("✓ 已填充所有 null 值");
      }
    }

    // 步骤3：删除 NOT NULL 约束
    console.log("移除 device_id 的 NOT NULL 约束...");
    await db.execute(sql`
      ALTER TABLE users ALTER COLUMN device_id DROP NOT NULL
    `);
    console.log("✓ 已移除 NOT NULL 约束");

    // 步骤4：验证是否成功
    const verify = await db.execute(sql`
      SELECT is_nullable
      FROM information_schema.columns
      WHERE table_name = 'users' AND column_name = 'device_id'
    `);

    if (verify.rows.length > 0 && verify.rows[0].is_nullable === 'YES') {
      console.log("✓ device_id 字段已成功改为可空");

      return NextResponse.json({
        success: true,
        message: "device_id 字段修复成功，已移除 NOT NULL 约束",
        details: {
          wasNotNull: isNotNull,
          isNullable: verify.rows[0].is_nullable === 'YES',
        },
      });
    } else {
      throw new Error("验证失败：device_id 字段状态不正确");
    }
  } catch (error) {
    console.error("数据库迁移失败:", error);
    return NextResponse.json(
      {
        error: "数据库迁移失败：" + String(error),
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
