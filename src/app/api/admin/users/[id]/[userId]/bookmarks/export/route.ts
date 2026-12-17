import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db.standalone";
import { users, bookmarks, groups, tags, bookmarkTags } from "@/storage/database/shared/schema";
import { cookies } from "next/headers";
import { eq, desc } from "drizzle-orm";
import * as XLSX from "xlsx";

/**
 * 导出用户收藏为Excel文件
 * GET /api/admin/users/:userId/bookmarks/export
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    // 验证管理员登录
    const cookieStore = await cookies();
    const adminSession = cookieStore.get("admin_session");

    if (!adminSession) {
      return NextResponse.json(
        { error: "未授权访问" },
        { status: 401 }
      );
    }

    const { userId } = await params;

    const db = await getDb();

    // 查询用户信息
    const [user] = await db
      .select({
        nickname: users.nickname,
      })
      .from(users)
      .where(eq(users.id, userId));

    if (!user) {
      return NextResponse.json(
        { error: "用户不存在" },
        { status: 404 }
      );
    }

    // 查询所有收藏
    const bookmarkList = await db
      .select({
        id: bookmarks.id,
        url: bookmarks.url,
        title: bookmarks.title,
        subtitle: bookmarks.subtitle,
        note: bookmarks.note,
        serialNumber: bookmarks.serialNumber,
        groupName: groups.name,
        createdAt: bookmarks.createdAt,
      })
      .from(bookmarks)
      .leftJoin(groups, eq(bookmarks.groupId, groups.id))
      .where(eq(bookmarks.userId, userId))
      .orderBy(bookmarks.sortOrder, desc(bookmarks.createdAt));

    // 查询每个收藏的标签
    const bookmarksWithTags = await Promise.all(
      bookmarkList.map(async (bookmark) => {
        const bookmarkTagsList = await db
          .select({
            name: tags.name,
          })
          .from(tags)
          .innerJoin(bookmarkTags, eq(tags.id, bookmarkTags.tagId))
          .where(eq(bookmarkTags.bookmarkId, bookmark.id));

        return {
          ...bookmark,
          tags: bookmarkTagsList.map((t) => t.name).join(", "),
        };
      })
    );

    // 准备Excel数据
    const excelData = bookmarksWithTags.map((bookmark, index) => ({
      "序号": bookmark.serialNumber || index + 1,
      "标题": bookmark.title || "",
      "URL": bookmark.url || "",
      "副标题": bookmark.subtitle || "",
      "备注": bookmark.note || "",
      "分组": bookmark.groupName || "",
      "标签": bookmark.tags || "",
      "创建时间": bookmark.createdAt
        ? new Date(bookmark.createdAt).toLocaleString("zh-CN")
        : "",
    }));

    // 创建工作簿
    const worksheet = XLSX.utils.json_to_sheet(excelData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "用户收藏");

    // 设置列宽
    worksheet["!cols"] = [
      { wch: 10 }, // 序号
      { wch: 30 }, // 标题
      { wch: 40 }, // URL
      { wch: 30 }, // 副标题
      { wch: 30 }, // 备注
      { wch: 20 }, // 分组
      { wch: 30 }, // 标签
      { wch: 25 }, // 创建时间
    ];

    // 生成Excel文件
    const excelBuffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });

    // 返回Excel文件
    return new NextResponse(excelBuffer, {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${encodeURIComponent(user.nickname)}_收藏列表_${new Date().getTime()}.xlsx"`,
      },
    });
  } catch (error) {
    console.error("导出用户收藏失败:", error);
    return NextResponse.json(
      { error: "导出失败，请稍后重试" },
      { status: 500 }
    );
  }
}
