import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db.standalone";
import { admin, adminApplications } from "@/storage/database/shared/schema";
import { cookies } from "next/headers";
import { eq, desc, count, and } from "drizzle-orm";

/**
 * 管理员详情API
 * GET /api/admin/admins/[id]
 *
 * 仅超级管理员（admin）可访问
 */
export async function GET(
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
        { error: "权限不足，仅超级管理员可查看管理员详情" },
        { status: 403 }
      );
    }

    const { id } = await params;
    const db = await getDb();

    // 查询管理员基本信息
    const [adminInfo] = await db
      .select({
        id: admin.id,
        username: admin.username,
        email: admin.email,
        createdAt: admin.createdAt,
      })
      .from(admin)
      .where(eq(admin.id, id));

    if (!adminInfo) {
      return NextResponse.json(
        { error: "管理员不存在" },
        { status: 404 }
      );
    }

    // 统计审核的申请数量
    const [approvedCount] = await db
      .select({ count: count() })
      .from(adminApplications)
      .where(
        and(
          eq(adminApplications.reviewedBy, id),
          eq(adminApplications.status, "approved")
        )
      );

    const [rejectedCount] = await db
      .select({ count: count() })
      .from(adminApplications)
      .where(
        and(
          eq(adminApplications.reviewedBy, id),
          eq(adminApplications.status, "rejected")
        )
      );

    // 获取最近审核的申请记录（最多10条）
    const recentReviews = await db
      .select({
        id: adminApplications.id,
        username: adminApplications.username,
        email: adminApplications.email,
        status: adminApplications.status,
        reviewNote: adminApplications.reviewNote,
        reviewedAt: adminApplications.reviewedAt,
      })
      .from(adminApplications)
      .where(eq(adminApplications.reviewedBy, id))
      .orderBy(desc(adminApplications.reviewedAt))
      .limit(10);

    return NextResponse.json({
      success: true,
      data: {
        admin: {
          ...adminInfo,
          stats: {
            approvedCount: approvedCount.count,
            rejectedCount: rejectedCount.count,
            totalReviewCount: approvedCount.count + rejectedCount.count,
          },
        },
        recentReviews,
      },
    });
  } catch (error) {
    console.error("获取管理员详情失败:", error);
    return NextResponse.json(
      { error: "获取管理员详情失败" },
      { status: 500 }
    );
  }
}

/**
 * 删除管理员API
 * DELETE /api/admin/admins/[id]
 *
 * 仅超级管理员（admin）可访问
 * 不能删除自己（admin账号）
 */
export async function DELETE(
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
        { error: "权限不足，仅超级管理员可删除管理员" },
        { status: 403 }
      );
    }

    const { id } = await params;
    const db = await getDb();

    // 检查要删除的管理员是否存在
    const [adminInfo] = await db
      .select({ id: admin.id, username: admin.username })
      .from(admin)
      .where(eq(admin.id, id));

    if (!adminInfo) {
      return NextResponse.json(
        { error: "管理员不存在" },
        { status: 404 }
      );
    }

    // 不允许删除admin账号自己
    if (adminInfo.username === "admin") {
      return NextResponse.json(
        { error: "不能删除超级管理员账号" },
        { status: 400 }
      );
    }

    // 不允许删除当前登录的管理员
    if (adminInfo.id === session.id) {
      return NextResponse.json(
        { error: "不能删除当前登录的管理员账号" },
        { status: 400 }
      );
    }

    // 删除管理员
    await db.delete(admin).where(eq(admin.id, id));

    return NextResponse.json({
      success: true,
      message: "管理员已删除",
    });
  } catch (error) {
    console.error("删除管理员失败:", error);
    return NextResponse.json(
      { error: "删除管理员失败" },
      { status: 500 }
    );
  }
}
