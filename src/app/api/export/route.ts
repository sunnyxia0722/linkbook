import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db.standalone";
import { bookmarks, groups, tags, bookmarkTags } from "@/storage/database/shared/schema";
import { eq } from "drizzle-orm";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");

    console.log("导出API被调用，userId:", userId);

    if (!userId) {
      console.error("用户ID不能为空");
      return NextResponse.json({ error: "用户ID不能为空" }, { status: 400 });
    }

    const db = await getDb();
    console.log("数据库连接成功");

    // 获取所有网址收藏
    const allBookmarks = await db
      .select()
      .from(bookmarks)
      .where(eq(bookmarks.userId, userId));

    console.log("查询到网址数量:", allBookmarks.length);

    // 获取分组映射
    const allGroups = await db
      .select()
      .from(groups)
      .where(eq(groups.userId, userId));
    const groupMap = new Map(allGroups.map((g: any) => [g.id, g.name]));
    console.log("查询到分组数量:", allGroups.length);

    // 获取标签映射
    const allTags = await db
      .select()
      .from(tags)
      .where(eq(tags.userId, userId));
    const tagMap = new Map(allTags.map((t: any) => [t.id, t.name]));
    console.log("查询到标签数量:", allTags.length);

    // 获取网址-标签关联
    const allBookmarkTags = await db
      .select()
      .from(bookmarkTags);
    console.log("查询到标签关联数量:", allBookmarkTags.length);

    // 为每个网址构建标签列表
    const bookmarkTagsMap = new Map<string, string[]>();
    allBookmarkTags.forEach((bt: any) => {
      if (!bookmarkTagsMap.has(bt.bookmarkId)) {
        bookmarkTagsMap.set(bt.bookmarkId, []);
      }
      const tagName = tagMap.get(bt.tagId);
      if (tagName) {
        bookmarkTagsMap.get(bt.bookmarkId)!.push(tagName);
      }
    });

    // 按序号排序（有序号的排前面，无序号的排后面）
    const sortedBookmarks = allBookmarks.sort((a: any, b: any) => {
      const aNum = a.serialNumber ? parseInt(a.serialNumber, 10) : 999999;
      const bNum = b.serialNumber ? parseInt(b.serialNumber, 10) : 999999;
      return aNum - bNum;
    });

    console.log("排序完成，准备生成CSV，总记录数:", sortedBookmarks.length);

    // 生成CSV内容
    const csvRows: string[] = [
      "序号,标题,网址,分组,标签,备注,创建时间", // CSV表头
    ];

    sortedBookmarks.forEach((bookmark: any) => {
      const groupName = bookmark.groupId ? groupMap.get(bookmark.groupId) : "";
      const tagNames = bookmarkTagsMap.get(bookmark.id) || [];
      const tagsStr = tagNames.join("，");

      // 处理CSV中的特殊字符
      const escapeCsv = (value: string | undefined) => {
        if (!value) return "";
        const strValue = String(value);
        // 如果包含逗号、引号或换行符，需要用引号包裹
        if (strValue.includes(",") || strValue.includes('"') || strValue.includes("\n")) {
          return `"${strValue.replace(/"/g, '""')}"`;
        }
        return strValue;
      };

      const row = [
        escapeCsv(bookmark.serialNumber || ""),
        escapeCsv(bookmark.title || ""),
        escapeCsv(bookmark.url),
        escapeCsv(groupName),
        escapeCsv(tagsStr),
        escapeCsv(bookmark.note || ""),
        escapeCsv(bookmark.createdAt ? new Date(bookmark.createdAt).toLocaleString("zh-CN") : ""),
      ].join(",");

      csvRows.push(row);
    });

    const csvContent = csvRows.join("\n");

    // 添加BOM头以支持Excel中文显示
    const bom = "\uFEFF";
    const finalContent = bom + csvContent;

    console.log("CSV生成完成，准备返回，文件大小:", finalContent.length);

    // 使用Buffer处理编码（Node.js原生支持）
    const buffer = Buffer.from(finalContent, "utf-8");

    console.log("Buffer编码完成，字节数:", buffer.length);

    // 返回CSV文件（使用英文文件名避免编码问题）
    const filename = `bookmarks_${new Date().toISOString().slice(0, 10)}.csv`;

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    console.error("导出失败:", error);
    console.error("错误详情:", JSON.stringify(error, null, 2));
    console.error("错误栈:", error instanceof Error ? error.stack : "No stack trace");
    return NextResponse.json({ error: "导出失败", details: String(error) }, { status: 500 });
  }
}
