import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db.standalone";

// 查询昵称对应的手机号
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const nickname = searchParams.get("nickname");

    if (!nickname) {
      return NextResponse.json(
        { error: "昵称参数不能为空" },
        { status: 400 }
      );
    }

    const db = await getDb();

    // 查询昵称对应的手机号
    const result = await db.execute(`
      SELECT id, nickname, phone, username, created_at
      FROM users
      WHERE nickname = '${nickname}'
      LIMIT 1;
    `);

    const user = result.rows?.[0];

    if (!user) {
      return NextResponse.json({
        success: false,
        message: "未找到该昵称对应的账号",
        nickname,
      });
    }

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        nickname: user.nickname,
        phone: user.phone,
        username: user.username,
        createdAt: user.created_at,
      },
    });
  } catch (error) {
    console.error("查询昵称手机号失败:", error);
    return NextResponse.json(
      { error: "查询昵称手机号失败，请稍后重试" },
      { status: 500 }
    );
  }
}
