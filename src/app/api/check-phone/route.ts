import { NextRequest, NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db.standalone";
import { users } from "@/storage/database/shared/schema";

// 检查手机号是否已注册
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const phone = searchParams.get("phone");

    if (!phone) {
      return NextResponse.json(
        { error: "手机号不能为空" },
        { status: 400 }
      );
    }

    const db = await getDb();
    const trimmedPhone = phone.trim();

    // 验证手机号格式
    const phoneRegex = /^1[3-9]\d{9}$/;
    if (!phoneRegex.test(trimmedPhone)) {
      return NextResponse.json(
        { error: "手机号格式不正确" },
        { status: 400 }
      );
    }

    // 查找手机号对应的用户（需要规范化比较）
    const allUsers = await db
      .select()
      .from(users)
      .where(sql`${users.phone} IS NOT NULL`);

    const usersByPhone = allUsers.filter(u =>
      u.phone && u.phone.replace(/\s+/g, '') === trimmedPhone
    );

    if (usersByPhone.length === 0) {
      return NextResponse.json({
        exists: false,
        hasPassword: false,
      });
    }

    // 检查是否有密码
    const hasPassword = usersByPhone.some(u => u.password !== null && u.password !== undefined);

    return NextResponse.json({
      exists: true,
      hasPassword,
      userCount: usersByPhone.length,
    });
  } catch (error) {
    console.error("检查手机号失败:", error);
    return NextResponse.json(
      { error: "检查手机号失败，请稍后重试" },
      { status: 500 }
    );
  }
}
