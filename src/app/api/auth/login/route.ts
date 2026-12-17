import { NextRequest, NextResponse } from "next/server";
import { eq, or, sql } from "drizzle-orm";
import bcrypt from 'bcryptjs';
import { getDb } from "@/lib/db.standalone";
import { users, userSessions } from "@/storage/database/shared/schema";

// 登录：支持昵称、邮箱、手机号 + 密码
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { identifier, password } = body;

    if (!identifier || !password) {
      return NextResponse.json(
        { error: "账号和密码不能为空" },
        { status: 400 }
      );
    }

    const db = await getDb();
    const trimmedInput = identifier.trim();

    // 判断输入的是手机号、邮箱还是昵称
    const isPhone = /^1[3-9]\d{9}$/.test(trimmedInput);
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedInput);
    const isNickname = !isPhone && !isEmail;

    let user;

    if (isPhone) {
      // 使用手机号查找用户（需要规范化比较）
      const allUsers = await db
        .select()
        .from(users)
        .where(sql`${users.phone} IS NOT NULL`);

      const usersByPhone = allUsers.filter(u =>
        u.phone && u.phone.replace(/\s+/g, '') === trimmedInput
      );

      if (usersByPhone.length === 0) {
        return NextResponse.json(
          { error: "账号或密码错误" },
          { status: 401 }
        );
      }

      // 检测是否有多个账号（历史脏数据）
      if (usersByPhone.length > 1) {
        const accounts = usersByPhone.map(u => ({
          id: u.id,
          username: u.username,
          nickname: u.nickname,
          phone: u.phone,
          avatar: u.avatar,
          createdAt: u.createdAt,
        }));

        return NextResponse.json({
          requiresAccountSelection: true,
          phone: trimmedInput,
          accounts,
        });
      }

      user = usersByPhone[0];
    } else if (isEmail) {
      // 使用邮箱查找用户
      const [userByEmail] = await db
        .select()
        .from(users)
        .where(eq(users.email, trimmedInput.toLowerCase()));

      if (!userByEmail) {
        return NextResponse.json(
          { error: "账号或密码错误" },
          { status: 401 }
        );
      }

      user = userByEmail;
    } else if (isNickname) {
      // 使用昵称查找用户
      const [userByNickname] = await db
        .select()
        .from(users)
        .where(eq(users.nickname, trimmedInput));

      if (!userByNickname) {
        return NextResponse.json(
          { error: "账号或密码错误" },
          { status: 401 }
        );
      }

      // 检查该昵称对应的手机号是否还有其他账号
      if (userByNickname.phone) {
        const normalizedPhone = userByNickname.phone.replace(/\s+/g, '');
        const allUsers = await db
          .select()
          .from(users)
          .where(sql`${users.phone} IS NOT NULL`);

        const usersByPhone = allUsers.filter(u =>
          u.phone && u.phone.replace(/\s+/g, '') === normalizedPhone
        );

        if (usersByPhone.length > 1) {
          const accounts = usersByPhone.map(u => ({
            id: u.id,
            username: u.username,
            nickname: u.nickname,
            phone: u.phone,
            avatar: u.avatar,
            createdAt: u.createdAt,
          }));

          return NextResponse.json({
            requiresAccountSelection: true,
            phone: normalizedPhone,
            accounts,
          });
        }
      }

      user = userByNickname;
    }

    if (!user) {
      return NextResponse.json(
        { error: "账号或密码错误" },
        { status: 401 }
      );
    }

    // 验证密码（支持bcrypt和明文两种格式）
    if (!user.password) {
      return NextResponse.json(
        { error: "该账号未设置密码，请联系管理员或使用其他方式登录" },
        { status: 401 }
      );
    }

    let isPasswordValid = false;

    // 判断密码是否为bcrypt加密（长度通常60位，以$2a$或$2b$开头）
    const isBcryptHash = user.password.length === 60 && (user.password.startsWith('$2a$') || user.password.startsWith('$2b$'));

    if (isBcryptHash) {
      // 使用bcrypt验证新用户
      isPasswordValid = await bcrypt.compare(password, user.password);
    } else {
      // 明文比较旧用户密码
      isPasswordValid = password === user.password;

      // 如果验证成功，自动升级为bcrypt加密
      if (isPasswordValid) {
        console.log('检测到明文密码，自动升级为bcrypt加密:', user.nickname);
        const hashedPassword = await bcrypt.hash(password, 10);
        await db.update(users)
          .set({ password: hashedPassword })
          .where(eq(users.id, user.id));
      }
    }

    if (!isPasswordValid) {
      return NextResponse.json(
        { error: "密码错误" },
        { status: 401 }
      );
    }

    // 记录或更新用户会话（在线状态）
    try {
      const ipAddress = request.headers.get('x-forwarded-for') || 
                        request.headers.get('x-real-ip') || 
                        'unknown';
      const userAgent = request.headers.get('user-agent') || 'unknown';

      // 检查该用户是否已有会话记录
      const [existingSession] = await db
        .select()
        .from(userSessions)
        .where(eq(userSessions.userId, user.id));

      if (existingSession) {
        // 更新现有会话的最后活动时间
        await db
          .update(userSessions)
          .set({
            lastActivityAt: new Date(),
            ipAddress,
            userAgent,
          })
          .where(eq(userSessions.id, existingSession.id));
      } else {
        // 创建新会话
        await db.insert(userSessions).values({
          userId: user.id,
          ipAddress,
          userAgent,
          lastActivityAt: new Date(),
        });
      }
    } catch (sessionError) {
      console.error("记录用户会话失败:", sessionError);
      // 不影响登录流程，继续执行
    }

    // 登录成功，设置 user_id cookie
    const response = NextResponse.json({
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

    // 设置 user_id cookie（有效期7天）
    response.cookies.set('user_id', user.id, {
      httpOnly: false, // 允许前端 JavaScript 访问
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 7, // 7天
    });

    return response;
  } catch (error) {
    console.error("登录失败:", error);
    return NextResponse.json(
      { error: "登录失败，请稍后重试" },
      { status: 500 }
    );
  }
}
