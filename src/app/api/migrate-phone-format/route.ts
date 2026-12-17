import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db.standalone";

// 统一手机号格式：移除所有空格
export async function POST(request: NextRequest) {
  try {
    const db = await getDb();

    // 查看所有手机号
    const result = await db.execute(`
      SELECT id, phone, nickname
      FROM users
      WHERE phone IS NOT NULL
      ORDER BY created_at;
    `);

    const users = result.rows || [];

    // 更新每个用户的手机号，移除空格
    let updatedCount = 0;
    for (const user of users) {
      const originalPhone = String(user.phone || '');
      const formattedPhone = originalPhone.replace(/\s+/g, '');

      if (originalPhone !== formattedPhone) {
        await db.execute(`
          UPDATE users
          SET phone = '${formattedPhone}'
          WHERE id = '${user.id}';
        `);
        console.log(`更新用户 ${user.nickname} 的手机号: ${originalPhone} -> ${formattedPhone}`);
        updatedCount++;
      }
    }

    return NextResponse.json({
      success: true,
      message: `成功更新 ${updatedCount} 个用户的手机号格式`,
      updatedCount,
      totalUsers: users.length,
    });
  } catch (error) {
    console.error("统一手机号格式失败:", error);
    return NextResponse.json(
      { error: "统一手机号格式失败，请稍后重试" },
      { status: 500 }
    );
  }
}
