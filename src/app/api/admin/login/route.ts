import { NextRequest, NextResponse } from "next/server";
import { adminManager } from "@/storage/database/adminManager";
import { cookies } from "next/headers";

/**
 * 管理员登录API
 * POST /api/admin/login
 */
export async function POST(request: NextRequest) {
  try {
    const { username, password } = await request.json();

    // 验证必填字段
    if (!username || !password) {
      return NextResponse.json(
        { error: "用户名和密码不能为空" },
        { status: 400 }
      );
    }

    // 验证管理员账号
    const adminUser = await adminManager.verifyAdmin(username, password);
    if (!adminUser) {
      return NextResponse.json(
        { error: "用户名或密码错误" },
        { status: 401 }
      );
    }

    // 设置登录cookie（存储完整的session信息）
    const sessionData = JSON.stringify({
      id: adminUser.id,
      username: adminUser.username,
      email: adminUser.email,
    });

    const cookieStore = await cookies();
    cookieStore.set("admin_session", sessionData, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 7, // 7天
      path: "/", // 设置为根路径，使所有路由都能访问
    });

    return NextResponse.json({
      success: true,
      admin: {
        id: adminUser.id,
        username: adminUser.username,
        email: adminUser.email,
      },
    });
  } catch (error) {
    console.error("管理员登录错误:", error);
    return NextResponse.json(
      { error: "登录失败，请稍后重试" },
      { status: 500 }
    );
  }
}
