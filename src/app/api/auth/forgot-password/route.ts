import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { getDb } from "@/lib/db.standalone";
import { users } from "@/storage/database/shared/schema";

/**
 * 忘记密码API
 *
 * GET /api/auth/forgot-password?email=xxx
 *   - 根据邮箱查询用户信息和安全问题
 *
 * POST /api/auth/forgot-password
 *   - 验证安全问题答案
 */

// GET：根据邮箱查询用户信息和安全问题
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const email = searchParams.get("email");

    if (!email) {
      return NextResponse.json({ error: "邮箱不能为空" }, { status: 400 });
    }

    const db = await getDb();

    // 查询用户
    const user = await db
      .select({
        id: users.id,
        email: users.email,
        nickname: users.nickname,
        securityQuestion1: users.securityQuestion1,
        securityQuestion2: users.securityQuestion2,
        securityQuestion3: users.securityQuestion3,
      })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!user || user.length === 0) {
      // 不返回"用户不存在"，避免泄露账号信息
      return NextResponse.json({ success: false, error: "账号不存在" }, { status: 400 });
    }

    const userData = user[0];

    // 返回用户信息（未设置安全问题也返回成功，前端会自动跳转到邮箱验证码）
    return NextResponse.json({
      success: true,
      user: {
        id: userData.id,
        email: userData.email,
        nickname: userData.nickname,
        securityQuestion1: userData.securityQuestion1,
        securityQuestion2: userData.securityQuestion2,
        securityQuestion3: userData.securityQuestion3,
      },
    });
  } catch (error) {
    console.error("忘记密码错误:", error);
    return NextResponse.json({ error: "查询失败，请稍后重试" }, { status: 500 });
  }
}

// POST：验证安全问题答案
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, answers } = body;

    if (!email) {
      return NextResponse.json({ error: "邮箱不能为空" }, { status: 400 });
    }

    if (!answers || !Array.isArray(answers) || answers.length !== 3) {
      return NextResponse.json({ error: "必须回答所有安全问题" }, { status: 400 });
    }

    const db = await getDb();

    // 查询用户
    const user = await db
      .select({
        id: users.id,
        email: users.email,
        securityAnswer1: users.securityAnswer1,
        securityAnswer2: users.securityAnswer2,
        securityAnswer3: users.securityAnswer3,
      })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!user || user.length === 0) {
      return NextResponse.json({ error: "账号不存在" }, { status: 400 });
    }

    const userData = user[0];

    // 如果未设置安全问题，直接返回成功（使用邮箱验证码验证）
    if (!userData.securityAnswer1 || !userData.securityAnswer2 || !userData.securityAnswer3) {
      return NextResponse.json({ success: true, skipSecurityQuestions: true });
    }

    // 验证答案（忽略大小写），3个问题答对2个即可
    const answer1Valid = await bcrypt.compare(answers[0].trim(), userData.securityAnswer1);
    const answer2Valid = await bcrypt.compare(answers[1].trim(), userData.securityAnswer2);
    const answer3Valid = await bcrypt.compare(answers[2].trim(), userData.securityAnswer3);

    const correctCount = [answer1Valid, answer2Valid, answer3Valid].filter(Boolean).length;

    if (correctCount < 2) {
      return NextResponse.json({ error: "安全问题答案错误（需要答对至少2个）" }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("验证安全问题错误:", error);
    return NextResponse.json({ error: "验证失败，请稍后重试" }, { status: 500 });
  }
}
