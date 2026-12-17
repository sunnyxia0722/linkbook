import { NextRequest, NextResponse } from "next/server";
import { tagManager } from "@/storage/database";

// 获取标签详情
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const tag = await tagManager.getTagById(id);

    if (!tag) {
      return NextResponse.json(
        { error: "标签不存在" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      tag,
    });
  } catch (error) {
    console.error("获取标签详情失败:", error);
    return NextResponse.json(
      { error: "获取标签详情失败，请稍后重试" },
      { status: 500 }
    );
  }
}

// 更新标签
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { name, color } = body;

    const tag = await tagManager.updateTag(id, {
      name,
      color,
    });

    if (!tag) {
      return NextResponse.json(
        { error: "标签不存在" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      tag,
    });
  } catch (error) {
    console.error("更新标签失败:", error);
    return NextResponse.json(
      { error: "更新标签失败，请稍后重试" },
      { status: 500 }
    );
  }
}

// 删除标签
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const success = await tagManager.deleteTag(id);

    if (!success) {
      return NextResponse.json(
        { error: "标签不存在" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "删除成功",
    });
  } catch (error) {
    console.error("删除标签失败:", error);
    return NextResponse.json(
      { error: "删除标签失败，请稍后重试" },
      { status: 500 }
    );
  }
}
