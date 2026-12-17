import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db.standalone";
import { sql } from "drizzle-orm";

// 数据库迁移：添加序号字段到bookmarks表
export async function POST(request: NextRequest) {
  try {
    const db = await getDb();

    // 检查字段是否已存在
    const checkResult = await db.execute(sql`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_name = 'bookmarks'
        AND column_name = 'serial_number'
    `);

    const columnExists = checkResult.rows.length > 0;

    if (columnExists) {
      return NextResponse.json({
        success: true,
        message: "序号字段已存在，无需迁移",
      });
    }

    // 添加serial_number字段
    await db.execute(sql`
      ALTER TABLE bookmarks
      ADD COLUMN serial_number VARCHAR(20)
    `);

    // 为所有现有网址生成序号（按创建时间排序）
    await db.execute(sql`
      WITH numbered_bookmarks AS (
        SELECT
          id,
          'a' || LPAD(ROW_NUMBER() OVER (ORDER BY created_at ASC)::text, 3, '0') as serial_num
        FROM bookmarks
      )
      UPDATE bookmarks
      SET serial_number = numbered_bookmarks.serial_num
      FROM numbered_bookmarks
      WHERE bookmarks.id = numbered_bookmarks.id
    `);

    return NextResponse.json({
      success: true,
      message: "数据库迁移成功，已添加序号字段并为现有数据生成序号",
    });
  } catch (error) {
    console.error("数据库迁移失败:", error);
    return NextResponse.json(
      { error: "数据库迁移失败，请稍后重试" },
      { status: 500 }
    );
  }
}
