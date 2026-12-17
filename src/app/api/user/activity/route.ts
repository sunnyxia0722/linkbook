import { NextRequest, NextResponse } from "next/server";
import { eq, and, sql } from "drizzle-orm";
import { getDb } from "@/lib/db.standalone";
import { userSessions, users } from "@/storage/database/shared/schema";
import { cookies } from "next/headers";

/**
 * 更新用户最后活动时间
 * POST /api/user/activity
 *
 * 前端应该定期调用此API（例如每5分钟）来保持用户在线状态
 * 如果超过30分钟未活动，用户将被视为离线
 */
export async function POST(request: NextRequest) {
  try {
    // 获取用户ID（从前端session或其他方式获取）
    const body = await request.json();
    const { userId } = body;

    if (!userId) {
      return NextResponse.json(
        { error: "用户ID不能为空" },
        { status: 400 }
      );
    }

    const db = await getDb();
    const ipAddress = request.headers.get('x-forwarded-for') || 
                      request.headers.get('x-real-ip') || 
                      'unknown';
    const userAgent = request.headers.get('user-agent') || 'unknown';

    // 检查该用户是否已有会话记录
    const [existingSession] = await db
      .select()
      .from(userSessions)
      .where(eq(userSessions.userId, userId));

    if (existingSession) {
      // 更新现有会话的最后活动时间
      await db
        .update(userSessions)
        .set({
          lastActivityAt: new Date(),
          ipAddress,
          userAgent,
        })
        .where(eq(userSessions.id, existingSession.id));
    } else {
      // 创建新会话
      await db.insert(userSessions).values({
        userId,
        ipAddress,
        userAgent,
        lastActivityAt: new Date(),
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("更新用户活动时间失败:", error);
    return NextResponse.json(
      { error: "更新活动时间失败" },
      { status: 500 }
    );
  }
}

/**
 * 获取当前在线用户数
 * GET /api/user/activity
 */
export async function GET() {
  try {
    const db = await getDb();

    // 清理超过30分钟未活动的会话
    const thirtyMinutesAgo = new Date();
    thirtyMinutesAgo.setMinutes(thirtyMinutesAgo.getMinutes() - 30);

    await db
      .delete(userSessions)
      .where(sql`${userSessions.lastActivityAt} < ${thirtyMinutesAgo}`);

    // 统计当前在线用户数（最近30分钟内有活动）
    const [onlineCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(userSessions);

    return NextResponse.json({
      success: true,
      onlineUsers: onlineCount.count,
    });
  } catch (error) {
    console.error("获取在线用户数失败:", error);
    return NextResponse.json(
      { error: "获取在线用户数失败" },
      { status: 500 }
    );
  }
}
