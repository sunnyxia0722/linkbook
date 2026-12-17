import { NextRequest, NextResponse } from "next/server";
import { eq, and, sql } from "drizzle-orm";
import bcrypt from 'bcryptjs';
import { getDb } from "@/lib/db.standalone";
import { users, emailCodes } from "@/storage/database/shared/schema";

// 注册：使用邮箱验证码注册，昵称和邮箱必填，手机号选填，安全问题必填
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, code, nickname, password, phone, securityQuestions } = body;

    if (!email || !code || !nickname || !password) {
      return NextResponse.json(
        { error: "邮箱、验证码、昵称和密码不能为空" },
        { status: 400 }
      );
    }

    // 验证安全问题
    if (!securityQuestions || !Array.isArray(securityQuestions) || securityQuestions.length !== 3) {
      return NextResponse.json(
        { error: "必须设置3个安全问题" },
        { status: 400 }
      );
    }

    // 检查安全问题是否完整
    for (let i = 0; i < 3; i++) {
      if (!securityQuestions[i].question || !securityQuestions[i].answer || !securityQuestions[i].answer.trim()) {
        return NextResponse.json(
          { error: "所有安全问题和答案都必须填写" },
          { status: 400 }
        );
      }
    }

    // 检查安全问题是否重复
    const questions = securityQuestions.map(sq => sq.question);
    const uniqueQuestions = new Set(questions);
    if (uniqueQuestions.size !== 3) {
      return NextResponse.json(
        { error: "安全问题不能重复" },
        { status: 400 }
      );
    }

    const db = await getDb();
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedNickname = nickname.trim();

    // 验证邮箱格式
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      return NextResponse.json(
        { error: "邮箱格式不正确" },
        { status: 400 }
      );
    }

    // 验证昵称长度
    if (trimmedNickname.length === 0) {
      return NextResponse.json(
        { error: "昵称不能为空" },
        { status: 400 }
      );
    }

    if (trimmedNickname.length > 128) {
      return NextResponse.json(
        { error: "昵称不能超过128个字符" },
        { status: 400 }
      );
    }

    // 验证密码长度
    if (password.length < 6) {
      return NextResponse.json(
        { error: "密码长度不能少于6位" },
        { status: 400 }
      );
    }

    // 验证手机号格式（如果填写了）
    let trimmedPhone = null;
    if (phone && phone.trim()) {
      const phoneRegex = /^1[3-9]\d{9}$/;
      if (!phoneRegex.test(phone.trim())) {
        return NextResponse.json(
          { error: "手机号格式不正确" },
          { status: 400 }
        );
      }
      trimmedPhone = phone.trim();

      // 检查手机号是否已注册
      const [existingPhoneUser] = await db
        .select()
        .from(users)
        .where(eq(users.phone, trimmedPhone));

      if (existingPhoneUser) {
        return NextResponse.json(
          { error: "该手机号已注册" },
          { status: 409 }
        );
      }
    }

    // 验证验证码
    const now = new Date();
    const [validCode] = await db
      .select()
      .from(emailCodes)
      .where(
        and(
          eq(emailCodes.email, trimmedEmail),
          eq(emailCodes.code, code),
          eq(emailCodes.type, 'register'),
          sql`${emailCodes.expiresAt} > ${now}`,
          sql`${emailCodes.used} IS NULL`
        )
      );

    if (!validCode) {
      return NextResponse.json(
        { error: "验证码错误或已过期" },
        { status: 400 }
      );
    }

    // 标记验证码为已使用
    await db
      .update(emailCodes)
      .set({ used: now })
      .where(eq(emailCodes.id, validCode.id));

    // 检查昵称是否已存在
    const [existingNicknameUser] = await db
      .select()
      .from(users)
      .where(eq(users.nickname, trimmedNickname));

    if (existingNicknameUser) {
      return NextResponse.json(
        { error: "该昵称已被使用" },
        { status: 409 }
      );
    }

    // 检查邮箱是否已存在（双重检查）
    const [existingEmailUser] = await db
      .select()
      .from(users)
      .where(eq(users.email, trimmedEmail));

    if (existingEmailUser) {
      return NextResponse.json(
        { error: "该邮箱已注册" },
        { status: 409 }
      );
    }

    // 加密密码
    const hashedPassword = await bcrypt.hash(password, 10);

    // 加密安全问题答案
    const hashedAnswer1 = await bcrypt.hash(securityQuestions[0].answer.trim(), 10);
    const hashedAnswer2 = await bcrypt.hash(securityQuestions[1].answer.trim(), 10);
    const hashedAnswer3 = await bcrypt.hash(securityQuestions[2].answer.trim(), 10);

    // 生成用户名（用于兼容旧数据）
    const username = `user_${Date.now().toString(36)}`;

    // 生成设备ID（用于兼容旧数据）
    const deviceId = `dev_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 9)}`;

    // 创建用户
    const [user] = await db.insert(users).values({
      id: crypto.randomUUID(),
      username,
      nickname: trimmedNickname,
      email: trimmedEmail,
      phone: trimmedPhone,
      password: hashedPassword,
      deviceId,
      avatar: null,
      createdAt: now,
      updatedAt: now,
      // 安全问题
      securityQuestion1: securityQuestions[0].question,
      securityAnswer1: hashedAnswer1,
      securityQuestion2: securityQuestions[1].question,
      securityAnswer2: hashedAnswer2,
      securityQuestion3: securityQuestions[2].question,
      securityAnswer3: hashedAnswer3,
    }).returning();

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        avatar: user.avatar,
        nickname: user.nickname,
        phone: user.phone,
      },
    });
  } catch (error) {
    console.error("注册失败:", error);
    return NextResponse.json(
      { error: "注册失败，请稍后重试" },
      { status: 500 }
    );
  }
}
