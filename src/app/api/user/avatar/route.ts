import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db.standalone";
import { users } from "@/storage/database/shared/schema";

// 上传用户头像
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userId, avatar } = body;

    if (!userId) {
      return NextResponse.json(
        { error: "用户ID不能为空" },
        { status: 400 }
      );
    }

    if (!avatar || typeof avatar !== 'string') {
      return NextResponse.json(
        { error: "头像数据不能为空" },
        { status: 400 }
      );
    }

    // 验证头像格式和大小（base64）
    const base64Data = avatar.includes('base64,') ? avatar.split('base64,')[1] : avatar;

    // 限制头像大小为2MB
    const maxSizeInBytes = 2 * 1024 * 1024;
    const sizeInBytes = Math.ceil((base64Data.length * 3) / 4);
    if (sizeInBytes > maxSizeInBytes) {
      return NextResponse.json(
        { error: "头像大小不能超过2MB" },
        { status: 400 }
      );
    }

    const db = await getDb();

    // 更新用户头像
    const [updatedUser] = await db
      .update(users)
      .set({ avatar, updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning();

    return NextResponse.json({
      success: true,
      user: {
        id: updatedUser.id,
        username: updatedUser.username,
        email: updatedUser.email,
        avatar: updatedUser.avatar,
        nickname: updatedUser.nickname,
        phone: updatedUser.phone,
      },
    });
  } catch (error) {
    console.error("上传头像失败:", error);
    return NextResponse.json(
      { error: "上传失败，请稍后重试" },
      { status: 500 }
    );
  }
}
