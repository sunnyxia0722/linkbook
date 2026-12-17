import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db.standalone";
import { adminApplications } from "@/storage/database/shared/schema";
import { cookies } from "next/headers";
import { eq, and, or, like, desc, sql } from "drizzle-orm";

/**
 * 获取管理员申请列表API
 * GET /api/admin/applications
 *
 * 查询参数:
 * - status: pending/approved/rejected（默认 pending）
 * - search: 邮箱搜索关键词
 * - page: 页码（默认 1）
 * - pageSize: 每页数量（默认 20）
 */
export async function GET(request: NextRequest) {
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
        { error: "权限不足，仅超级管理员可访问审核功能" },
        { status: 403 }
      );
    }

    // 获取查询参数
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") || "pending";
    const search = searchParams.get("search") || "";
    const page = parseInt(searchParams.get("page") || "1", 10);
    const pageSize = parseInt(searchParams.get("pageSize") || "20", 10);

    const db = await getDb();

    // 构建查询条件
    const conditions = [];

    // 状态过滤
    if (status && status !== "all") {
      conditions.push(eq(adminApplications.status, status));
    }

    // 邮箱搜索
    if (search) {
      conditions.push(
        or(
          like(adminApplications.email, `%${search}%`),
          like(adminApplications.username, `%${search}%`)
        )
      );
    }

    // 计算总数
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const [countResult] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(adminApplications)
      .where(whereClause);

    const total = countResult.count;

    // 分页查询
    const offset = (page - 1) * pageSize;
    const applications = await db
      .select({
        id: adminApplications.id,
        username: adminApplications.username,
        email: adminApplications.email,
        reason: adminApplications.reason,
        status: adminApplications.status,
        reviewedBy: adminApplications.reviewedBy,
        reviewedAt: adminApplications.reviewedAt,
        reviewNote: adminApplications.reviewNote,
        createdAt: adminApplications.createdAt,
        updatedAt: adminApplications.updatedAt,
      })
      .from(adminApplications)
      .where(whereClause)
      .orderBy(desc(adminApplications.createdAt))
      .limit(pageSize)
      .offset(offset);

    return NextResponse.json({
      success: true,
      data: {
        applications,
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  } catch (error) {
    console.error("获取管理员申请列表失败:", error);
    return NextResponse.json(
      { error: "获取申请列表失败" },
      { status: 500 }
    );
  }
}
