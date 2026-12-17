import { NextRequest, NextResponse } from "next/server";
import { eq, and, lt, sql, isNull } from "drizzle-orm";
import { getDb } from "@/lib/db.standalone";
import { emailCodes } from "@/storage/database/shared/schema";
import { adminManager } from "@/storage/database/adminManager";

/**
 * 管理员重置密码API
 * POST /api/admin/reset-password
 */
export async function POST(request: NextRequest) {
  try {
    const { email, code, newPassword } = await request.json();

    // 验证必填字段
    if (!email || !code || !newPassword) {
      return NextResponse.json(
        { error: "邮箱、验证码和新密码不能为空" },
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

    const trimmedEmail = email.trim().toLowerCase();
    const db = await getDb();

    // 查找验证码
    const now = new Date();
    const [emailCode] = await db
      .select()
      .from(emailCodes)
      .where(
        and(
          eq(emailCodes.email, trimmedEmail),
          eq(emailCodes.code, code),
          eq(emailCodes.type, "admin_reset_password"),
          // 验证码未过期且未使用
          sql`${emailCodes.expiresAt} > ${now}`,
          isNull(emailCodes.used)
        )
      );

    if (!emailCode) {
      return NextResponse.json(
        { error: "验证码无效或已过期" },
        { status: 400 }
      );
    }

    // 获取管理员账号（通过邮箱）
    const allAdmins = await adminManager.getAllAdmins();
    const targetAdmin = allAdmins.find(
      (a) => a.email.toLowerCase() === trimmedEmail
    );

    if (!targetAdmin) {
      return NextResponse.json(
        { error: "管理员账号不存在" },
        { status: 404 }
      );
    }

    // 更新密码
    await adminManager.updateAdmin(targetAdmin.id, { password: newPassword });

    // 标记验证码已使用
    await db
      .update(emailCodes)
      .set({ used: now })
      .where(eq(emailCodes.id, emailCode.id));

    return NextResponse.json({
      success: true,
      message: "密码重置成功",
    });
  } catch (error) {
    console.error("管理员重置密码失败:", error);
    return NextResponse.json(
      { error: "重置密码失败，请稍后重试" },
      { status: 500 }
    );
  }
}
