import { NextRequest, NextResponse } from "next/server";
import { adminManager } from "@/storage/database/adminManager";
import { cookies } from "next/headers";

/**
 * 管理员修改密码API
 * POST /api/admin/change-password
 */
export async function POST(request: NextRequest) {
  try {
    // 验证管理员登录
    const cookieStore = await cookies();
    const adminSession = cookieStore.get("admin_session");

    if (!adminSession) {
      return NextResponse.json(
        { error: "未授权访问" },
        { status: 401 }
      );
    }

    const { oldPassword, newPassword } = await request.json();

    // 验证必填字段
    if (!oldPassword || !newPassword) {
      return NextResponse.json(
        { error: "旧密码和新密码不能为空" },
        { status: 400 }
      );
    }

    // 验证密码长度
    if (newPassword.length < 6) {
      return NextResponse.json(
        { error: "新密码至少6位" },
        { status: 400 }
      );
    }

    // 验证旧密码
    const adminUser = await adminManager.getAdminById(adminSession.value);
    if (!adminUser) {
      return NextResponse.json(
        { error: "管理员账号不存在" },
        { status: 404 }
      );
    }

    // 验证旧密码是否正确
    const verified = await adminManager.verifyAdmin(adminUser.username, oldPassword);
    if (!verified) {
      return NextResponse.json(
        { error: "旧密码错误" },
        { status: 400 }
      );
    }

    // 更新密码
    await adminManager.updateAdmin(adminUser.id, { password: newPassword });

    return NextResponse.json({
      success: true,
      message: "密码修改成功",
    });
  } catch (error) {
    console.error("修改密码失败:", error);
    return NextResponse.json(
      { error: "修改密码失败" },
      { status: 500 }
    );
  }
}
