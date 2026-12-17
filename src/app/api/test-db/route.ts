import { NextResponse } from "next/server";
import { getDb } from "@/lib/db.standalone";
import { sql } from "drizzle-orm";

export async function GET() {
  try {
    const db = await getDb();

    // 测试数据库连接
    const connectionTest = await db.execute(sql`SELECT 1 as connected`);
    const isConnected = connectionTest.rows[0]?.connected === 1;

    // 检查 users 表是否存在
    const tableCheck = await db.execute(sql`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_name = 'users'
      )
    `);
    const tableExists = tableCheck.rows[0]?.exists;

    if (!tableExists) {
      return NextResponse.json({
        success: false,
        error: "users表不存在",
        details: {
          isConnected,
          tableExists,
        },
      });
    }

    // 检查列信息
    const columns = await db.execute(sql`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns
      WHERE table_name = 'users'
      ORDER BY ordinal_position
    `);

    // 检查deviceId字段
    const hasDeviceId = columns.rows.some(
      (col: any) => col.column_name === 'device_id'
    );

    // 检查nickname字段
    const hasNickname = columns.rows.some(
      (col: any) => col.column_name === 'nickname'
    );

    // 统计用户数量
    const userCount = await db.execute(sql`SELECT COUNT(*) as count FROM users`);

    return NextResponse.json({
      success: true,
      message: "数据库连接正常",
      details: {
        isConnected,
        tableExists,
        hasDeviceId,
        hasNickname,
        userCount: userCount.rows[0]?.count || 0,
        columns: columns.rows,
      },
    });
  } catch (error) {
    console.error("数据库测试失败:", error);
    return NextResponse.json(
      {
        success: false,
        error: "数据库测试失败：" + String(error),
      },
      { status: 500 }
    );
  }
}
