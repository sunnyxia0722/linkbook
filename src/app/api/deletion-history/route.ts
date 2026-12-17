import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { deletionHistoryManager } from "@/storage/database/deletionHistoryManager";

/**
 * 获取删除历史列表
 * GET /api/deletion-history
 *
 * 返回用户最近的3条删除记录
 */
export async function GET(request: NextRequest) {
  try {
    // 获取用户ID（优先从cookie，其次从URL参数）
    const cookieStore = await cookies();
    let userId = cookieStore.get("user_id")?.value;

    // 如果cookie中没有，尝试从URL参数获取
    if (!userId) {
      const { searchParams } = new URL(request.url);
      userId = searchParams.get("userId") || undefined;
    }

    if (!userId) {
      return NextResponse.json(
        { error: "未登录" },
        { status: 401 }
      );
    }

    // 获取删除历史
    const history = await deletionHistoryManager.getDeletionHistory(userId);

    // 解析bookmarkData
    const parsedHistory = history.map(record => ({
      id: record.id,
      userId: record.userId,
      deletionType: record.deletionType,
      sourceName: record.sourceName,
      bookmarks: JSON.parse(record.bookmarkData),
      deletedAt: record.deletedAt,
      createdAt: record.createdAt,
    }));

    return NextResponse.json({
      success: true,
      history: parsedHistory,
    });
  } catch (error) {
    console.error("获取删除历史失败:", error);
    return NextResponse.json(
      { error: "获取删除历史失败" },
      { status: 500 }
    );
  }
}
