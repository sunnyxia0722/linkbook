import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db.standalone";
import { admin, adminApplications } from "@/storage/database/shared/schema";
import { cookies } from "next/headers";
import { eq, desc, count } from "drizzle-orm";

/**
 * 管理员列表API
 * GET /api/admin/admins
 *
 * 仅超级管理员（admin）可访问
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
        { error: "权限不足，仅超级管理员可查看管理员列表" },
        { status: 403 }
      );
    }

    const db = await getDb();

    // 查询所有管理员
    const admins = await db
      .select({
        id: admin.id,
        username: admin.username,
        email: admin.email,
        createdAt: admin.createdAt,
      })
      .from(admin)
      .orderBy(desc(admin.createdAt));

    // 统计每个管理员审核的申请数量
    const reviewCounts = await db
      .select({
        reviewedBy: adminApplications.reviewedBy,
        count: count(),
      })
      .from(adminApplications)
      .where(eq(adminApplications.status, "approved"))
      .groupBy(adminApplications.reviewedBy);

    // 创建审核数量映射
    const reviewCountMap = new Map();
    reviewCounts.forEach(item => {
      if (item.reviewedBy) {
        reviewCountMap.set(item.reviewedBy, item.count);
      }
    });

    // 为每个管理员添加审核数量
    const adminsWithStats = admins.map(adminItem => ({
      ...adminItem,
      reviewCount: reviewCountMap.get(adminItem.id) || 0,
    }));

    return NextResponse.json({
      success: true,
      data: {
        admins: adminsWithStats,
        total: adminsWithStats.length,
      },
    });
  } catch (error) {
    console.error("获取管理员列表失败:", error);
    return NextResponse.json(
      { error: "获取管理员列表失败" },
      { status: 500 }
    );
  }
}
