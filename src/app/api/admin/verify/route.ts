import { NextRequest, NextResponse } from "next/server";
import { adminManager } from "@/storage/database/adminManager";
import { cookies } from "next/headers";

/**
 * 验证管理员会话API
 * GET /api/admin/verify
 */
export async function GET() {
  try {
    const cookieStore = await cookies();
    const adminSession = cookieStore.get("admin_session");

    if (!adminSession) {
      return NextResponse.json(
        { authenticated: false },
        { status: 401 }
      );
    }

    // 解析session数据
    let sessionData;
    try {
      sessionData = JSON.parse(adminSession.value);
    } catch (error) {
      return NextResponse.json(
        { authenticated: false },
        { status: 401 }
      );
    }

    const adminUser = await adminManager.getAdminById(sessionData.id);

    if (!adminUser) {
      return NextResponse.json(
        { authenticated: false },
        { status: 401 }
      );
    }

    return NextResponse.json({
      authenticated: true,
      admin: {
        id: adminUser.id,
        username: adminUser.username,
        email: adminUser.email,
      },
    });
  } catch (error) {
    console.error("验证管理员会话失败:", error);
    return NextResponse.json(
      { authenticated: false },
      { status: 500 }
    );
  }
}
