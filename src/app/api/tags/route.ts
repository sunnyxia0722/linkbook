import { NextRequest, NextResponse } from "next/server";
import { tagManager } from "@/storage/database";

// 获取用户的所有标签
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

    const tags = await tagManager.getTagsByUserId(userId);

    return NextResponse.json({
      success: true,
      tags,
    });
  } catch (error) {
    console.error("获取标签失败:", error);
    return NextResponse.json(
      { error: "获取标签失败，请稍后重试" },
      { status: 500 }
    );
  }
}

// 创建标签
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userId, name, color } = body;

    if (!userId || !name) {
      return NextResponse.json(
        { error: "用户ID和标签名称不能为空" },
        { status: 400 }
      );
    }

    const tag = await tagManager.createTag({
      userId,
      name,
      color,
    });

    return NextResponse.json({
      success: true,
      tag,
    });
  } catch (error) {
    console.error("创建标签失败:", error);
    return NextResponse.json(
      { error: "创建标签失败，请稍后重试" },
      { status: 500 }
    );
  }
}
