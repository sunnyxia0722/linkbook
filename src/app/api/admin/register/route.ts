import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db.standalone";
import { adminApplications, admin } from "@/storage/database/shared/schema";
import { insertAdminApplicationSchema } from "@/storage/database/shared/schema";
import * as bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { z } from "zod";

// 请求体验证schema
const registerSchema = z.object({
  username: z.string()
    .min(3, "用户名至少3个字符")
    .max(50, "用户名最多50个字符")
    .regex(/^[a-zA-Z0-9_]+$/, "用户名只能包含字母、数字和下划线"),
  password: z.string()
    .min(6, "密码至少6个字符")
    .max(50, "密码最多50个字符"),
  email: z.string()
    .email("邮箱格式不正确"),
  reason: z.string().optional(),
});

/**
 * 管理员注册API
 * POST /api/admin/register
 *
 * 注意：注册后需要等待现有管理员审核才能激活
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // 验证请求参数
    const validationResult = registerSchema.safeParse(body);
    if (!validationResult.success) {
      return NextResponse.json(
        {
          error: "参数验证失败",
          details: validationResult.error.issues,
        },
        { status: 400 }
      );
    }

    const { username, password, email, reason } = validationResult.data;

    const db = await getDb();

    // 检查用户名是否已被使用（包括admin表和admin_applications表）
    const [existingAdmin] = await db
      .select()
      .from(admin)
      .where(eq(admin.username, username));

    if (existingAdmin) {
      return NextResponse.json(
        { error: "用户名已被使用" },
        { status: 400 }
      );
    }

    const [existingApplication] = await db
      .select()
      .from(adminApplications)
      .where(eq(adminApplications.username, username));

    if (existingApplication) {
      return NextResponse.json(
        { error: "用户名已被使用" },
        { status: 400 }
      );
    }

    // 检查邮箱是否已被使用（包括admin表和admin_applications表）
    const [existingAdminByEmail] = await db
      .select()
      .from(admin)
      .where(eq(admin.email, email));

    if (existingAdminByEmail) {
      return NextResponse.json(
        { error: "邮箱已被使用" },
        { status: 400 }
      );
    }

    const [existingApplicationByEmail] = await db
      .select()
      .from(adminApplications)
      .where(eq(adminApplications.email, email));

    if (existingApplicationByEmail) {
      return NextResponse.json(
        { error: "邮箱已被使用" },
        { status: 400 }
      );
    }

    // 加密密码
    const hashedPassword = await bcrypt.hash(password, 10);

    // 创建申请记录
    const validatedData = insertAdminApplicationSchema.parse({
      username,
      password: hashedPassword,
      email,
      reason: reason || "",
      status: "pending",
    });

    const [application] = await db
      .insert(adminApplications)
      .values(validatedData)
      .returning();

    return NextResponse.json({
      success: true,
      message: "注册申请已提交，请等待管理员审核",
      data: {
        id: application.id,
        username: application.username,
        email: application.email,
        status: application.status,
      },
    });
  } catch (error) {
    console.error("管理员注册错误:", error);
    return NextResponse.json(
      { error: "注册失败，请稍后重试" },
      { status: 500 }
    );
  }
}
