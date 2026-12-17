import { NextRequest, NextResponse } from "next/server";
import { groupManager } from "@/storage/database";

// 获取分组详情
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const group = await groupManager.getGroupById(id);

    if (!group) {
      return NextResponse.json(
        { error: "分组不存在" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      group,
    });
  } catch (error) {
    console.error("获取分组详情失败:", error);
    return NextResponse.json(
      { error: "获取分组详情失败，请稍后重试" },
      { status: 500 }
    );
  }
}

// 更新分组
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { name, color, sortOrder } = body;

    const group = await groupManager.updateGroup(id, {
      name,
      color,
      sortOrder,
    });

    if (!group) {
      return NextResponse.json(
        { error: "分组不存在" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      group,
    });
  } catch (error) {
    console.error("更新分组失败:", error);
    return NextResponse.json(
      { error: "更新分组失败，请稍后重试" },
      { status: 500 }
    );
  }
}

// 删除分组
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const success = await groupManager.deleteGroup(id);

    if (!success) {
      return NextResponse.json(
        { error: "分组不存在" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "删除成功",
    });
  } catch (error) {
    console.error("删除分组失败:", error);
    return NextResponse.json(
      { error: "删除分组失败，请稍后重试" },
      { status: 500 }
    );
  }
}
