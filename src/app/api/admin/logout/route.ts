import { NextResponse } from "next/server";
import { cookies } from "next/headers";

/**
 * 管理员退出登录API
 * POST /api/admin/logout
 */
export async function POST() {
  try {
    const cookieStore = await cookies();
    cookieStore.delete("admin_session");

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("管理员退出登录错误:", error);
    return NextResponse.json(
      { error: "退出登录失败" },
      { status: 500 }
    );
  }
}
