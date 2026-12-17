import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { deletionHistoryManager } from "@/storage/database/deletionHistoryManager";

/**
 * 删除删除历史记录
 * DELETE /api/deletion-history/[id]
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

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

    // 删除删除历史记录
    const success = await deletionHistoryManager.deleteDeletionHistory(userId, id);

    if (!success) {
      return NextResponse.json(
        { error: "删除记录不存在" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "删除成功",
    });
  } catch (error) {
    console.error("删除删除历史记录失败:", error);
    return NextResponse.json(
      { error: "删除删除历史记录失败" },
      { status: 500 }
    );
  }
}
