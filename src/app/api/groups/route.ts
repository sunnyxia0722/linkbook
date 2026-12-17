import { NextRequest, NextResponse } from "next/server";
import { groupManager } from "@/storage/database";

// 获取用户的所有分组
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");

    if (!userId) {
      return NextResponse.json(
        { error: "用户ID不能为空" },
        { status: 400 }
      );
    }

    const groups = await groupManager.getGroupsByUserId(userId);

    return NextResponse.json({
      success: true,
      groups,
    });
  } catch (error) {
    console.error("获取分组失败:", error);
    return NextResponse.json(
      { error: "获取分组失败，请稍后重试" },
      { status: 500 }
    );
  }
}

// 创建分组
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userId, name, color, sortOrder } = body;

    if (!userId || !name) {
      return NextResponse.json(
        { error: "用户ID和分组名称不能为空" },
        { status: 400 }
      );
    }

    const group = await groupManager.createGroup({
      userId,
      name,
      color,
      sortOrder: sortOrder || 0,
    });

    return NextResponse.json({
      success: true,
      group,
    });
  } catch (error) {
    console.error("创建分组失败:", error);
    return NextResponse.json(
      { error: "创建分组失败，请稍后重试" },
      { status: 500 }
    );
  }
}
