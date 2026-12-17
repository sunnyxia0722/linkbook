import { NextResponse, NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db.standalone";
import { users } from "@/storage/database/shared/schema";

// 更新用户昵称
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userId, nickname } = body;

    if (!userId || !nickname) {
      return NextResponse.json(
        { error: "用户ID和昵称不能为空" },
        { status: 400 }
      );
    }

    if (nickname.trim().length === 0) {
      return NextResponse.json(
        { error: "昵称不能为空" },
        { status: 400 }
      );
    }

    if (nickname.length > 128) {
      return NextResponse.json(
        { error: "昵称不能超过128个字符" },
        { status: 400 }
      );
    }

    const db = await getDb();

    // 检查新昵称是否已被其他用户使用
    const [existingUser] = await db
      .select()
      .from(users)
      .where(eq(users.nickname, nickname.trim()));

    if (existingUser && existingUser.id !== userId) {
      return NextResponse.json(
        { error: "该昵称已被使用" },
        { status: 409 }
      );
    }

    const [updatedUser] = await db
      .update(users)
      .set({
        nickname: nickname.trim(),
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
      .returning();

    if (!updatedUser) {
      return NextResponse.json(
        { error: "用户不存在" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      user: updatedUser,
    });
  } catch (error: any) {
    console.error("更新昵称失败:", error);

    // 处理UNIQUE约束冲突
    if (error.code === '23505' && error.constraint === 'users_nickname_unique') {
      return NextResponse.json(
        { error: "该昵称已被使用" },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { error: "更新昵称失败，请稍后重试" },
      { status: 500 }
    );
  }
}
