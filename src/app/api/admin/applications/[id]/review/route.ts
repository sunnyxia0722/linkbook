import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db.standalone";
import { adminApplications, admin } from "@/storage/database/shared/schema";
import { insertAdminSchema } from "@/storage/database/shared/schema";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { z } from "zod";

// 请求体验证schema
const reviewSchema = z.object({
  action: z.enum(["approve", "reject"]),
  reviewNote: z.string().optional(),
});

/**
 * 审核管理员申请API
 * POST /api/admin/applications/:id/review
 *
 * 请求参数:
 * - action: approve | reject（通过或拒绝）
 * - reviewNote: 审核备注（拒绝时必填）
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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

    // 解析session，检查是否为超级管理员
    const session = JSON.parse(adminSession.value);
    if (session.username !== "admin") {
      return NextResponse.json(
        { error: "权限不足，仅超级管理员可执行审核操作" },
        { status: 403 }
      );
    }

    const { id } = await params;

    // 验证请求参数
    const body = await request.json();
    const validationResult = reviewSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        {
          error: "参数验证失败",
          details: validationResult.error.issues,
        },
        { status: 400 }
      );
    }

    const { action, reviewNote } = validationResult.data;

    // 如果拒绝，必须有审核备注
    if (action === "reject" && (!reviewNote || reviewNote.trim() === "")) {
      return NextResponse.json(
        { error: "拒绝时必须填写审核备注" },
        { status: 400 }
      );
    }

    const db = await getDb();

    // 查找申请记录
    const [application] = await db
      .select()
      .from(adminApplications)
      .where(eq(adminApplications.id, id));

    if (!application) {
      return NextResponse.json(
        { error: "申请记录不存在" },
        { status: 404 }
      );
    }

    // 检查申请状态
    if (application.status !== "pending") {
      return NextResponse.json(
        { error: `申请已${application.status === "approved" ? "通过" : "拒绝"}，无法再次审核` },
        { status: 400 }
      );
    }

    const now = new Date();

    if (action === "approve") {
      // 通过逻辑：
      // 1. 将 admin_applications 中该记录 status 改为 approved
      // 2. 记录 reviewedBy、reviewedAt、reviewNote
      // 3. 将申请信息插入 admin 表（创建正式管理员账号）

      await db
        .update(adminApplications)
        .set({
          status: "approved",
          reviewedBy: session.id, // 使用session中的id，而不是整个session字符串
          reviewedAt: now,
          reviewNote: reviewNote || "",
          updatedAt: now,
        })
        .where(eq(adminApplications.id, id));

      // 创建正式管理员账号
      const adminData = insertAdminSchema.parse({
        username: application.username,
        password: application.password, // 密码已经是加密过的
        email: application.email,
      });

      await db.insert(admin).values(adminData);

      return NextResponse.json({
        success: true,
        message: "已通过审核，管理员账号创建成功",
      });
    } else {
      // 拒绝逻辑：
      // 1. 将 admin_applications 中该记录 status 改为 rejected
      // 2. 记录 reviewedBy、reviewedAt、reviewNote
      // 3. 不创建管理员账号

      await db
        .update(adminApplications)
        .set({
          status: "rejected",
          reviewedBy: session.id, // 使用session中的id，而不是整个session字符串
          reviewedAt: now,
          reviewNote: reviewNote || "",
          updatedAt: now,
        })
        .where(eq(adminApplications.id, id));

      return NextResponse.json({
        success: true,
        message: "已拒绝该申请",
      });
    }
  } catch (error) {
    console.error("审核管理员申请失败:", error);
    return NextResponse.json(
      { error: "审核失败，请稍后重试" },
      { status: 500 }
    );
  }
}
