import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db.standalone";
import { users } from "@/storage/database/shared/schema";

// 检查邮箱是否已被使用
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const email = searchParams.get("email");

    if (!email) {
      return NextResponse.json(
        { error: "邮箱不能为空" },
        { status: 400 }
      );
    }

    // 验证邮箱格式
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      return NextResponse.json(
        { error: "邮箱格式不正确" },
        { status: 400 }
      );
    }

    const db = await getDb();

    // 检查邮箱是否已存在
    const [existingUser] = await db
      .select()
      .from(users)
      .where(eq(users.email, email.trim().toLowerCase()));

    if (existingUser) {
      return NextResponse.json({
        exists: true,
        message: "该邮箱已注册"
      });
    }

    return NextResponse.json({
      exists: false,
      message: "该邮箱可用"
    });
  } catch (error) {
    console.error("检查邮箱失败:", error);
    return NextResponse.json(
      { error: "检查邮箱失败，请稍后重试" },
      { status: 500 }
    );
  }
}
