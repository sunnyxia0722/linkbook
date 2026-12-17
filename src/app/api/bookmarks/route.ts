import { NextRequest, NextResponse } from "next/server";
import { bookmarkManager } from "@/storage/database";

/**
 * @swagger
 * /api/bookmarks:
 *   get:
 *     tags:
 *       - 网址
 *     summary: 获取用户网址列表
 *     description: 获取指定用户的网址收藏列表，支持分页、分组筛选、标签筛选和搜索
 *     security:
 *       - cookieAuth: []
 *     parameters:
 *       - in: query
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *         description: 用户 ID（从 cookie 获取，可覆盖）
 *       - in: query
 *         name: groupId
 *         required: false
 *         schema:
 *           type: string
 *         description: 分组 ID（筛选指定分组的网址）
 *       - in: query
 *         name: tagIds
 *         required: false
 *         schema:
 *           type: string
 *           example: "tag1,tag2,tag3"
 *         description: 标签 ID 列表，逗号分隔（筛选包含这些标签的网址）
 *       - in: query
 *         name: query
 *         required: false
 *         schema:
 *           type: string
 *         description: 搜索关键词（搜索标题、副标题、备注、URL）
 *       - in: query
 *         name: sortBy
 *         required: false
 *         schema:
 *           type: string
 *           enum: [serialNumber, createdAt]
 *           default: serialNumber
 *         description: 排序方式（serialNumber 按序号排序，createdAt 按时间排序）
 *       - in: query
 *         name: page
 *         required: false
 *         schema:
 *           type: integer
 *           default: 1
 *         description: 页码
 *       - in: query
 *         name: pageSize
 *         required: false
 *         schema:
 *           type: integer
 *           default: 12
 *         description: 每页数量
 *     responses:
 *       200:
 *         description: 成功返回网址列表
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 bookmarks:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Bookmark'
 *                 total:
 *                   type: integer
 *                   description: 总数量
 *       401:
 *         description: 未登录
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: 服务器错误
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *   post:
 *     tags:
 *       - 网址
 *     summary: 创建新网址收藏
 *     description: 添加新的网址收藏，支持指定分组和标签
 *     security:
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - url
 *             properties:
 *               url:
 *                 type: string
 *                 format: uri
 *                 description: 网址 URL
 *                 example: "https://example.com"
 *               title:
 *                 type: string
 *                 description: 标题（可选，不填则使用智能抓取）
 *                 maxLength: 16
 *               subtitle:
 *                 type: string
 *                 description: 副标题（可选，不填则使用智能抓取）
 *                 maxLength: 32
 *               remark:
 *                 type: string
 *                 description: 备注
 *                 maxLength: 16
 *               groupId:
 *                 type: string
 *                 description: 分组 ID（可选）
 *               tagIds:
 *                 type: array
 *                 items:
 *                   type: string
 *                 description: 标签 ID 列表（可选）
 *     responses:
 *       200:
 *         description: 成功创建网址
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 bookmark:
 *                   $ref: '#/components/schemas/Bookmark'
 *       400:
 *         description: 请求参数错误
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         description: 未登录
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: 服务器错误
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */

// 【标题清理函数】去除乱码、代码符号等不合法内容
const cleanTitle = (text: string): string => {
  if (!text) return "";

  let cleaned = text;

  // 1. 去除HTML标签
  cleaned = cleaned.replace(/<[^>]*>/g, '');

  // 2. 去除模板代码符号（Angular、React、Vue等）
  cleaned = cleaned.replace(/\{\{.*?\}\}/g, '');  // Angular/Vue双花括号
  cleaned = cleaned.replace(/\$\{.*?\}/g, '');   // ES6模板字符串
  cleaned = cleaned.replace(/\{\s*.*?\s*\}/g, ''); // React单花括号（简化版）

  // 3. 去除函数调用和方法链
  cleaned = cleaned.replace(/\.[a-zA-Z]+\s*\(/g, ''); // .substring(、.replace(等
  cleaned = cleaned.replace(/\)/g, ''); // 去除右括号

  // 4. 去除JavaScript表达式
  cleaned = cleaned.replace(/\$\.[a-zA-Z]+/g, ''); // $scope、$state等
  cleaned = cleaned.replace(/ng-[a-zA-Z]+/g, ''); // ng-bind、ng-model等
  cleaned = cleaned.replace(/\s[A-Za-z]+\.[A-Za-z]+\s/g, ' '); // obj.prop模式

  // 5. 去除逻辑运算符
  cleaned = cleaned.replace(/\s*\|\|\s*/g, ''); // ||
  cleaned = cleaned.replace(/\s*&&\s*/g, '');  // &&
  cleaned = cleaned.replace(/\s*\?\s*/g, '');   // ?
  cleaned = cleaned.replace(/\s*:\s*/g, '：');   // :替换为中文冒号

  // 6. 去除乱码和转义字符
  cleaned = cleaned.replace(/\\u[0-9a-fA-F]{4}/g, ''); // \uXXXX
  cleaned = cleaned.replace(/\\x[0-9a-fA-F]{2}/g, '');  // \xXX
  cleaned = cleaned.replace(/\\[nrt]/g, '');            // \n \r \t
  cleaned = cleaned.replace(/&#?[a-z0-9]+;/gi, '');     // HTML实体和数字实体

  // 7. 去除不必要的符号
  cleaned = cleaned.replace(/\s*\+\s*/g, '');           // 加号
  cleaned = cleaned.replace(/\s*&amp;\s*/g, '');       // &amp;
  cleaned = cleaned.replace(/\s*&nbsp;\s*/g, ' ');      // &nbsp;
  cleaned = cleaned.replace(/;/g, '');                // 分号
  cleaned = cleaned.replace(/=/g, '');                // 等号

  // 8. 去除特殊符号和乱码（版权符号、商标符号、数学符号等）
  cleaned = cleaned.replace(/[©®™°√×÷±≤≥≠∞∂∇∑∏πΩαβγδεζηθικλμνξοπρστυφχψω]/g, '');
  cleaned = cleaned.replace(/[←→↑↓↔↕↖↗↘↙]/g, ''); // 箭头符号
  cleaned = cleaned.replace(/[◆◇○●□■△▲▽▼☆★]/g, ''); // 几何符号
  cleaned = cleaned.replace(/[⬤⬥⬦⬧⬨⬩⬪⬫]/g, ''); // 更多几何符号
  cleaned = cleaned.replace(/[⏎⏸⏹⏺⏭⏮⏯]/g, ''); // 媒体符号
  cleaned = cleaned.replace(/[▶️⏩⏪⏫⏬]/g, ''); // 更多媒体符号

  // 9. 去除Emoji和特殊Unicode字符
  cleaned = cleaned.replace(/[\u{1F000}-\u{1FFFF}]/gu, ''); // Emoji和各种特殊符号
  cleaned = cleaned.replace(/[\u{2600}-\u{26FF}]/gu, ''); // 各种符号（天气、交通等）
  cleaned = cleaned.replace(/[\u{2700}-\u{27BF}]/gu, ''); // 装饰符号
  cleaned = cleaned.replace(/[\u{2B00}-\u{2BFF}]/gu, ''); // 箭头和数学符号
  cleaned = cleaned.replace(/[\u{1F300}-\u{1F5FF}]/gu, ''); // 符号和象形文字
  cleaned = cleaned.replace(/[\u{1F600}-\u{1F64F}]/gu, ''); // 表情符号
  cleaned = cleaned.replace(/[\u{1F680}-\u{1F6FF}]/gu, ''); // 交通和地图符号
  cleaned = cleaned.replace(/[\u{1F900}-\u{1F9FF}]/gu, ''); // 补充符号和象形文字
  cleaned = cleaned.replace(/[\u{1FA00}-\u{1FA6F}]/gu, ''); // 扩展符号
  cleaned = cleaned.replace(/[\u{1FA70}-\u{1FAFF}]/gu, ''); // 更多扩展符号

  // 10. 去除常见的乱码符号
  cleaned = cleaned.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, ''); // 控制字符
  cleaned = cleaned.replace(/[\ufeff\u200b-\u200f]/g, ''); // 零宽字符
  cleaned = cleaned.replace(/[\u2028\u2029]/g, ''); // 换行符号
  cleaned = cleaned.replace(/[\u2060-\u206f]/g, ''); // 格式控制字符

  // 11. 去除连续的特殊字符（只保留必要的标点）
  cleaned = cleaned.replace(/[^\u4e00-\u9fa5\u3000-\u303f\uff00-\uffef\u3040-\u309f\u30a0-\u30ffa-zA-Z0-9\s，。！？、；：""''（）【】《》—…,.!?;:"'()\[\]\-]/g, ' ');

  // 12. 去除多余空格
  cleaned = cleaned.replace(/\s+/g, ' ').trim();

  // 13. 如果结果为空或只包含特殊符号，返回空字符串
  if (!cleaned || cleaned.length === 0) {
    return "";
  }

  // 14. 去除开头和结尾的标点符号
  cleaned = cleaned.replace(/^[，。！？、；：""''（）【】《》—…,.!?;:"'\[\]\-\s]+/, '');
  cleaned = cleaned.replace(/[，。！？、；：""''（）【】《》—…,.!?;:"'\[\]\-\s]+$/, '');

  return cleaned.trim();
};

// 获取用户的所有网址收藏
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");
    const groupId = searchParams.get("groupId");
    const tagId = searchParams.get("tagId");
    const query = searchParams.get("query");
    const sortBy = searchParams.get("sortBy") === 'createdAt' ? 'createdAt' : 'serialNumber';

    if (!userId) {
      return NextResponse.json(
        { error: "用户ID不能为空" },
        { status: 400 }
      );
    }

    let bookmarks;

    if (query) {
      // 搜索模式
      bookmarks = await bookmarkManager.searchBookmarks(userId, query, sortBy);
    } else if (groupId && tagId) {
      // 同时按分组和标签筛选（AND关系）
      bookmarks = await bookmarkManager.getBookmarksByGroupAndTag(groupId, tagId, sortBy);
    } else if (groupId) {
      // 按分组筛选
      bookmarks = await bookmarkManager.getBookmarksByGroupId(groupId, sortBy);
    } else if (tagId) {
      // 按标签筛选
      bookmarks = await bookmarkManager.getBookmarksByTagId(tagId, sortBy);
    } else {
      // 获取所有
      bookmarks = await bookmarkManager.getBookmarksByUserId(userId, sortBy);
    }

    return NextResponse.json({
      success: true,
      bookmarks,
    });
  } catch (error) {
    console.error("获取网址收藏失败:", error);
    return NextResponse.json(
      { error: "获取网址收藏失败，请稍后重试" },
      { status: 500 }
    );
  }
}

// 验证URL格式是否有效
function isValidUrl(url: string): boolean {
  try {
    const urlObj = new URL(url);
    return ['http:', 'https:'].includes(urlObj.protocol);
  } catch {
    return false;
  }
}

// 创建网址收藏
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userId, url, title, subtitle, note, groupId, iconUrl, iconBase64, favicon, sortOrder, serialNumber, tags } = body;

    if (!userId || !url) {
      return NextResponse.json(
        { error: "用户ID和网址不能为空" },
        { status: 400 }
      );
    }

    // 只验证URL格式，不检查可访问性
    if (!isValidUrl(url)) {
      return NextResponse.json(
        { error: "无效的网址格式，请输入完整的网址（例如：https://www.example.com）" },
        { status: 400 }
      );
    }

    console.log("网址格式验证通过:", url);

    // 设置标题：如果为空，设置为"正在获取..."，让后台API去更新
    let finalTitle = title && title.trim() !== "" ? title : "正在获取...";
    let finalSubtitle = subtitle || "";
    let finalFavicon = favicon || null;

    // 注意：智能抓取已移到后台异步处理，不再在这里同步等待
    // 前端会在添加成功后调用 /api/extract-and-update 进行后台抓取

    const bookmark = await bookmarkManager.createBookmark({
      userId,
      url,
      title: finalTitle.trim(),
      subtitle: finalSubtitle.trim(),
      note,
      groupId,
      iconUrl,
      iconBase64,
      favicon: finalFavicon,
      sortOrder: sortOrder || 0,
      serialNumber, // 如果提供了serialNumber，使用它（用于保持序号不变）
    });

    // 如果有标签，添加标签关联
    if (tags && Array.isArray(tags) && tags.length > 0) {
      for (const tagId of tags) {
        await bookmarkManager.addTagToBookmark(bookmark.id, tagId);
      }
    }

    return NextResponse.json({
      success: true,
      bookmark,
    });
  } catch (error) {
    console.error("创建网址收藏失败:", error);
    return NextResponse.json(
      { error: "创建网址收藏失败，请稍后重试" },
      { status: 500 }
    );
  }
}
