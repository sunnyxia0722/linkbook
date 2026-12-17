import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db.standalone";
import { users } from "@/storage/database/shared/schema";

// 检查昵称是否已被使用
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const nickname = searchParams.get("nickname");
    const excludeUserId = searchParams.get("excludeUserId"); // 用于修改昵称时排除自己

    if (!nickname) {
      return NextResponse.json(
        { error: "昵称不能为空" },
        { status: 400 }
      );
    }

    // 简单的昵称验证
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

    // 检查昵称是否已存在
    let query = db
      .select()
      .from(users)
      .where(eq(users.nickname, nickname.trim()));

    // 如果是修改昵称，排除自己
    if (excludeUserId) {
      // 需要使用原始SQL来排除特定用户
      const result = await db.execute(`
        SELECT * FROM users
        WHERE nickname = '${nickname.trim()}'
        AND id != '${excludeUserId}'
        LIMIT 1;
      `);

      if (result.rows && result.rows.length > 0) {
        return NextResponse.json({
          exists: true,
          message: "该昵称已被使用"
        });
      }

      return NextResponse.json({
        exists: false,
        message: "该昵称可用"
      });
    }

    const [existingUser] = await query;

    if (existingUser) {
      return NextResponse.json({
        exists: true,
        message: "该昵称已被使用"
      });
    }

    return NextResponse.json({
      exists: false,
      message: "该昵称可用"
    });
  } catch (error) {
    console.error("检查昵称失败:", error);
    return NextResponse.json(
      { error: "检查昵称失败，请稍后重试" },
      { status: 500 }
    );
  }
}
