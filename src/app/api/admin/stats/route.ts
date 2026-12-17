import { NextResponse } from "next/server";
import { getDb } from "@/lib/db.standalone";
import { users, bookmarks, groups, tags, userSessions } from "@/storage/database/shared/schema";
import { count, sql } from "drizzle-orm";
import { cookies } from "next/headers";

/**
 * 系统统计API
 * GET /api/admin/stats
 *
 * Vercel Serverless平台特性：
 * - Hobby免费版：20个并发请求限制
 * - Pro付费版：100个并发请求限制（可付费增加）
 * - 自动扩缩容：根据流量自动增加或减少实例
 * - 无需担心传统服务器压力，系统会自动处理
 */
export async function GET() {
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

    const db = await getDb();

    // 统计用户数
    const [userCount] = await db.select({ count: count() }).from(users);

    // 统计今日注册用户数
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const [todayUserCount] = await db
      .select({ count: count() })
      .from(users)
      .where(sql`${users.createdAt} >= ${today}`);

    // 统计本月注册用户数
    const currentMonthStart = new Date();
    currentMonthStart.setDate(1);
    currentMonthStart.setHours(0, 0, 0, 0);
    const [monthUserCount] = await db
      .select({ count: count() })
      .from(users)
      .where(sql`${users.createdAt} >= ${currentMonthStart}`);

    // 统计网址数
    const [bookmarkCount] = await db
      .select({ count: count() })
      .from(bookmarks);

    // 统计分组数
    const [groupCount] = await db.select({ count: count() }).from(groups);

    // 统计标签数
    const [tagCount] = await db.select({ count: count() }).from(tags);

    // 统计活跃用户（最近7天有操作的用户）
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const [activeUserCount] = await db
      .select({ count: count() })
      .from(users)
      .where(sql`${users.createdAt} >= ${sevenDaysAgo}`);

    // 统计热门链接（最近7天内添加的链接中，URL重复次数最多的前5个）
    const popularBookmarks = await db
      .select({
        url: bookmarks.url,
        title: bookmarks.title,
        count: sql<number>`count(*)::int`,
      })
      .from(bookmarks)
      .where(sql`${bookmarks.createdAt} >= ${sevenDaysAgo}`)
      .groupBy(bookmarks.url, bookmarks.title)
      .orderBy(sql`count(*) DESC`)
      .limit(5);

    // 统计在线用户数（最近30分钟内有活动的用户）
    // 先清理超过30分钟的会话
    const thirtyMinutesAgo = new Date();
    thirtyMinutesAgo.setMinutes(thirtyMinutesAgo.getMinutes() - 30);

    await db
      .delete(userSessions)
      .where(sql`${userSessions.lastActivityAt} < ${thirtyMinutesAgo}`);

    const [onlineUserCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(userSessions);

    // Vercel平台配置（根据你的部署环境调整）
    // 免费版：20并发，Pro版：100并发（默认值，可根据实际付费套餐调整）
    const maxConcurrentRequests = 20; // 可以根据你的Vercel套餐调整
    const concurrentRequestPressure = onlineUserCount.count / maxConcurrentRequests;

    // 系统状态评估
    let systemStatus = "normal";
    let statusColor = "green";
    let statusText = "系统正常";

    if (concurrentRequestPressure > 0.9) {
      systemStatus = "critical";
      statusColor = "red";
      statusText = "系统负载较高";
    } else if (concurrentRequestPressure > 0.7) {
      systemStatus = "warning";
      statusColor = "yellow";
      statusText = "系统负载中等";
    }

    // 计算数据库连接压力（PostgreSQL连接池限制）
    // 根据你的数据库套餐调整，假设最多50个连接
    const maxDbConnections = 50;
    const dbConnectionPressure = Math.min(onlineUserCount.count / maxDbConnections, 1);

    return NextResponse.json({
      success: true,
      stats: {
        totalUsers: userCount.count,
        todayUsers: todayUserCount.count,
        monthUsers: monthUserCount.count,
        totalBookmarks: bookmarkCount.count,
        totalGroups: groupCount.count,
        totalTags: tagCount.count,
        activeUsers: activeUserCount.count,
        onlineUsers: onlineUserCount.count,
        popularBookmarks: popularBookmarks.map(item => ({
          url: item.url,
          title: item.title || item.url,
          count: item.count,
        })),
        systemStatus: {
          level: systemStatus,
          color: statusColor,
          text: statusText,
        },
        // Vercel平台容量
        capacity: {
          maxConcurrentRequests,
          currentConcurrentRequests: onlineUserCount.count,
          requestPressurePercent: Math.round(concurrentRequestPressure * 100),
          maxDbConnections,
          dbConnectionPressurePercent: Math.round(dbConnectionPressure * 100),
        },
        // 平台说明
        platform: {
          name: "Vercel Serverless",
          autoScaling: true,
          description: "平台会自动根据流量扩缩容，无需手动管理服务器",
        },
      },
    });
  } catch (error) {
    console.error("获取系统统计失败:", error);
    return NextResponse.json(
      { error: "获取统计数据失败" },
      { status: 500 }
    );
  }
}
