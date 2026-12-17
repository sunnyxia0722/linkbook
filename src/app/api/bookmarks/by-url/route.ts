import { NextRequest, NextResponse } from "next/server";
import { bookmarkManager } from "@/storage/database";

// 根据URL查询网址收藏记录
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");
    const url = searchParams.get("url");

    if (!userId || !url) {
      return NextResponse.json(
        { error: "用户ID和网址不能为空" },
        { status: 400 }
      );
    }

    // 获取用户的所有网址
    const allBookmarks = await bookmarkManager.getBookmarksByUserId(userId, 'serialNumber');

    // 过滤出相同网址的记录
    const duplicateBookmarks = allBookmarks.filter(b => b.url === url);

    return NextResponse.json({
      success: true,
      bookmarks: duplicateBookmarks,
      count: duplicateBookmarks.length,
    });
  } catch (error) {
    console.error("查询网址记录失败:", error);
    return NextResponse.json(
      { error: "查询网址记录失败，请稍后重试" },
      { status: 500 }
    );
  }
}
