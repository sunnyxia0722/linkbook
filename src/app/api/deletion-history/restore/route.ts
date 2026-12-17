import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { deletionHistoryManager } from "@/storage/database/deletionHistoryManager";

/**
 * 恢复删除的数据
 * POST /api/deletion-history/restore
 *
 * 请求体: { historyId: string }
 */
export async function POST(request: NextRequest) {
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

    const body = await request.json();
    const { historyId } = body;

    if (!historyId) {
      return NextResponse.json(
        { error: "删除记录ID不能为空" },
        { status: 400 }
      );
    }

    // 恢复删除
    await deletionHistoryManager.restoreDeletion(userId, historyId);

    return NextResponse.json({
      success: true,
      message: "恢复成功",
    });
  } catch (error) {
    console.error("恢复删除失败:", error);
    const errorMessage = error instanceof Error ? error.message : "恢复删除失败";
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    );
  }
}
