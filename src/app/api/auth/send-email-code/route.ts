import { NextRequest, NextResponse } from "next/server";
import { eq, and, gt, sql } from "drizzle-orm";
import { getDb } from "@/lib/db.standalone";
import { users, emailCodes } from "@/storage/database/shared/schema";
import { sendEmailCode } from "@/lib/email";

// 发送邮箱验证码
export async function POST(request: NextRequest) {
  try {
    const { email, type = 'register' } = await request.json();

    if (!email) {
      return NextResponse.json(
        { error: "邮箱不能为空" },
        { status: 400 }
      );
    }

    // 检查邮箱格式
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json(
        { error: "邮箱格式不正确" },
        { status: 400 }
      );
    }

    const db = await getDb();
    const trimmedEmail = email.trim().toLowerCase();

    // 如果是注册类型，检查邮箱是否已注册
    if (type === 'register') {
      const [existingUser] = await db
        .select()
        .from(users)
        .where(eq(users.email, trimmedEmail));

      if (existingUser) {
        return NextResponse.json(
          { error: "该邮箱已注册" },
          { status: 409 }
        );
      }
    }

    // 检查发送频率限制（1分钟内只能发1次）
    const now = new Date();
    const oneMinuteAgo = new Date(now.getTime() - 60 * 1000);

    const [recentCode] = await db
      .select()
      .from(emailCodes)
      .where(
        and(
          eq(emailCodes.email, trimmedEmail),
          eq(emailCodes.type, type),
          gt(emailCodes.createdAt, oneMinuteAgo)
        )
      );

    if (recentCode) {
      return NextResponse.json(
        { error: "发送太频繁，请稍后再试" },
        { status: 429 }
      );
    }

    // 生成6位验证码
    const code = Math.random().toString().slice(2, 8);

    // 存储验证码（5分钟有效）
    const expiresAt = new Date(now.getTime() + 5 * 60 * 1000);

    await db.insert(emailCodes).values({
      id: crypto.randomUUID(),
      email: trimmedEmail,
      code,
      type,
      expiresAt,
      createdAt: now,
    });

    // 发送验证码
    let emailSent = false;
    try {
      await sendEmailCode(trimmedEmail, code);
      emailSent = true;
    } catch (emailError) {
      console.error('发送邮件失败:', emailError);
    }

    // 开发环境：如果邮箱未配置或发送失败，返回验证码
    const isDevelopment = process.env.NODE_ENV === 'development';

    if (!emailSent) {
      if (isDevelopment) {
        console.log(`[${trimmedEmail}] 验证码: ${code}`);
        return NextResponse.json({
          success: true,
          message: '验证码已生成',
          code: code, // 开发环境返回验证码
          note: '开发环境：邮箱未配置，验证码为 ' + code,
        });
      } else {
        // 生产环境：如果邮箱未配置，返回错误
        return NextResponse.json({
          success: false,
          error: '邮件服务未配置，请联系管理员配置邮箱服务',
        }, { status: 500 });
      }
    }

    return NextResponse.json({
      success: true,
      message: '验证码已发送到邮箱',
    });
  } catch (error) {
    console.error("发送验证码失败:", error);
    return NextResponse.json(
      { error: "发送验证码失败，请稍后重试" },
      { status: 500 }
    );
  }
}
