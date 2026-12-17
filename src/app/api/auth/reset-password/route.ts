import { NextRequest, NextResponse } from "next/server";
import { eq, and, gt } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { getDb } from "@/lib/db.standalone";
import { users, emailCodes } from "@/storage/database/shared/schema";

/**
 * 重置密码API
 *
 * POST /api/auth/reset-password
 *   - 验证邮箱验证码并重置密码
 */

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, code, newPassword } = body;

    if (!email) {
      return NextResponse.json({ error: "邮箱不能为空" }, { status: 400 });
    }

    if (!code) {
      return NextResponse.json({ error: "验证码不能为空" }, { status: 400 });
    }

    if (!newPassword) {
      return NextResponse.json({ error: "新密码不能为空" }, { status: 400 });
    }

    if (newPassword.length < 6) {
      return NextResponse.json({ error: "密码至少6个字符" }, { status: 400 });
    }

    const db = await getDb();

    // 查询用户
    const user = await db
      .select({
        id: users.id,
        email: users.email,
      })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!user || user.length === 0) {
      return NextResponse.json({ error: "账号不存在" }, { status: 400 });
    }

    const userData = user[0];

    // 验证邮箱验证码
    const now = new Date();
    const emailCode = await db
      .select()
      .from(emailCodes)
      .where(
        and(
          eq(emailCodes.email, email),
          eq(emailCodes.code, code),
          eq(emailCodes.type, "reset_password"),
          gt(emailCodes.expiresAt, now)
        )
      )
      .limit(1);

    if (!emailCode || emailCode.length === 0) {
      return NextResponse.json({ error: "验证码无效或已过期" }, { status: 400 });
    }

    // 验证码已使用
    if (emailCode[0].used) {
      return NextResponse.json({ error: "验证码已使用" }, { status: 400 });
    }

    // 加密新密码
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // 更新用户密码
    await db
      .update(users)
      .set({
        password: hashedPassword,
        updatedAt: now,
      })
      .where(eq(users.id, userData.id));

    // 标记验证码为已使用
    await db
      .update(emailCodes)
      .set({ used: now })
      .where(eq(emailCodes.id, emailCode[0].id));

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("重置密码错误:", error);
    return NextResponse.json({ error: "重置失败，请稍后重试" }, { status: 500 });
  }
}
