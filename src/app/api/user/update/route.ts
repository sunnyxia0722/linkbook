import { NextRequest, NextResponse } from "next/server";
import { eq, and, sql } from "drizzle-orm";
import { getDb } from "@/lib/db.standalone";
import { users, emailCodes } from "@/storage/database/shared/schema";

// 更新用户信息（昵称、手机号、邮箱）
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userId, nickname, phone, email, emailCode } = body;

    if (!userId) {
      return NextResponse.json(
        { error: "用户ID不能为空" },
        { status: 400 }
      );
    }

    const db = await getDb();
    const updateData: any = {};
    const errors: string[] = [];

    // 更新昵称
    if (nickname !== undefined && nickname !== null) {
      const trimmedNickname = nickname.trim();

      if (trimmedNickname.length === 0) {
        errors.push("昵称不能为空");
      } else if (trimmedNickname.length > 128) {
        errors.push("昵称不能超过128个字符");
      } else {
        // 检查昵称是否已被其他用户使用
        const [existingUser] = await db
          .select()
          .from(users)
          .where(
            and(
              eq(users.nickname, trimmedNickname),
              sql`${users.id} != ${userId}`
            )
          );

        if (existingUser) {
          errors.push("该昵称已被使用");
        } else {
          updateData.nickname = trimmedNickname;
        }
      }
    }

    // 更新手机号
    if (phone !== undefined && phone !== null) {
      if (phone && phone.trim()) {
        const trimmedPhone = phone.trim();
        const phoneRegex = /^1[3-9]\d{9}$/;

        if (!phoneRegex.test(trimmedPhone)) {
          errors.push("手机号格式不正确");
        } else {
          // 检查手机号是否已被其他用户使用
          const [existingUser] = await db
            .select()
            .from(users)
            .where(
              and(
                eq(users.phone, trimmedPhone),
                sql`${users.id} != ${userId}`
              )
            );

          if (existingUser) {
            errors.push("该手机号已被使用");
          } else {
            updateData.phone = trimmedPhone;
          }
        }
      } else {
        updateData.phone = null;
      }
    }

    // 更新邮箱
    if (email !== undefined && email !== null) {
      if (email && email.trim()) {
        const trimmedEmail = email.trim().toLowerCase();
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailRegex.test(trimmedEmail)) {
          errors.push("邮箱格式不正确");
        } else if (!emailCode || !emailCode.trim()) {
          errors.push("修改邮箱需要验证码");
        } else {
          // 验证验证码
          const now = new Date();
          const [validCode] = await db
            .select()
            .from(emailCodes)
            .where(
              and(
                eq(emailCodes.email, trimmedEmail),
                eq(emailCodes.code, emailCode.trim()),
                eq(emailCodes.type, 'change_email'),
                sql`${emailCodes.expiresAt} > ${now}`,
                sql`${emailCodes.used} IS NULL`
              )
            );

          if (!validCode) {
            errors.push("验证码错误或已过期");
          } else {
            // 检查邮箱是否已被其他用户使用
            const [existingUser] = await db
              .select()
              .from(users)
              .where(
                and(
                  eq(users.email, trimmedEmail),
                  sql`${users.id} != ${userId}`
                )
              );

            if (existingUser) {
              errors.push("该邮箱已被使用");
            } else {
              updateData.email = trimmedEmail;

              // 标记验证码为已使用
              await db
                .update(emailCodes)
                .set({ used: now })
                .where(eq(emailCodes.id, validCode.id));
            }
          }
        }
      } else {
        errors.push("邮箱不能为空");
      }
    }

    if (errors.length > 0) {
      return NextResponse.json(
        { error: errors.join("; ") },
        { status: 400 }
      );
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { error: "没有需要更新的内容" },
        { status: 400 }
      );
    }

    // 更新用户信息
    updateData.updatedAt = new Date();

    const [updatedUser] = await db
      .update(users)
      .set(updateData)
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
    console.error("更新用户信息失败:", error);
    return NextResponse.json(
      { error: "更新失败，请稍后重试" },
      { status: 500 }
    );
  }
}
