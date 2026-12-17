import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db.standalone";

// 查找手机号-昵称对应关系（一个手机号可能对应多个昵称）
export async function GET(request: NextRequest) {
  try {
    const db = await getDb();

    // 查看所有手机号-昵称的对应关系
    const phoneNicknameMappingResult = await db.execute(`
      SELECT phone, nickname, id, username, created_at
      FROM users
      WHERE phone IS NOT NULL AND nickname IS NOT NULL
      ORDER BY phone, created_at;
    `);

    const allMappings = phoneNicknameMappingResult.rows || [];

    // 按手机号分组
    const phoneGroups = new Map<string, any[]>();

    for (const mapping of allMappings) {
      const phone = String(mapping.phone || '');
      if (!phoneGroups.has(phone)) {
        phoneGroups.set(phone, []);
      }
      phoneGroups.get(phone)!.push({
        id: mapping.id,
        username: mapping.username,
        nickname: mapping.nickname,
        createdAt: mapping.created_at,
      });
    }

    // 找出一个手机号对应多个昵称的情况
    const duplicates = [];
    for (const [phone, accounts] of phoneGroups.entries()) {
      if (accounts.length > 1) {
        duplicates.push({
          phone,
          accountCount: accounts.length,
          accounts,
        });
      }
    }

    return NextResponse.json({
      success: true,
      totalMappings: allMappings.length,
      uniquePhones: phoneGroups.size,
      duplicateCount: duplicates.length,
      duplicates,
      // 添加所有映射关系，方便调试
      allMappings: Array.from(phoneGroups.entries()).map(([phone, accounts]) => ({
        phone,
        accounts,
      })),
    });
  } catch (error) {
    console.error("查找手机号-昵称映射失败:", error);
    return NextResponse.json(
      { error: "查找手机号-昵称映射失败，请稍后重试" },
      { status: 500 }
    );
  }
}
