import { NextRequest, NextResponse } from "next/server";
import { bookmarkManager } from "@/storage/database";

// 获取下一个序号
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

    const serialNumber = await bookmarkManager.generateNextSerialNumber(userId);

    return NextResponse.json({
      success: true,
      serialNumber,
    });
  } catch (error) {
    console.error("获取序号失败:", error);
    return NextResponse.json(
      { error: "获取序号失败，请稍后重试" },
      { status: 500 }
    );
  }
}
