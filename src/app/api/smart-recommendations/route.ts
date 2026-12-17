import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db.standalone";
import { smartRecommendations, bookmarks, bookmarkTags, tags, recommendationLimits, recommendationResults } from "@/storage/database/shared/schema";
import { eq, and, desc, gte, count, sql } from "drizzle-orm";
import { safeFetch } from "@/lib/ssrf-guard";

// 获取用户的推荐历史列表
export async function GET(req: NextRequest) {
  try {
    const db = await getDb();
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get("userId");

    if (!userId) {
      return NextResponse.json({ success: false, error: "用户ID不能为空" }, { status: 400 });
    }

    // 获取用户的限制信息
    const [limitInfo] = await db
      .select()
      .from(recommendationLimits)
      .where(eq(recommendationLimits.userId, userId))
      .limit(1);

    // 获取已完成的推荐任务（包含结果）
    const completedRecommendations = await db
      .select({
        id: smartRecommendations.id,
        bookmarkId: smartRecommendations.bookmarkId,
        bookmarkUrl: smartRecommendations.bookmarkUrl,
        bookmarkTitle: smartRecommendations.bookmarkTitle,
        bookmarkSubtitle: smartRecommendations.bookmarkSubtitle,
        bookmarkNote: smartRecommendations.bookmarkNote,
        createdAt: smartRecommendations.createdAt,
        completedAt: smartRecommendations.completedAt,
        resultCount: count(recommendationResults.id),
      })
      .from(smartRecommendations)
      .leftJoin(recommendationResults, eq(smartRecommendations.id, recommendationResults.recommendationId))
      .where(
        and(
          eq(smartRecommendations.userId, userId),
          eq(smartRecommendations.status, "completed")
        )
      )
      .groupBy(smartRecommendations.id)
      .orderBy(desc(smartRecommendations.completedAt))
      .limit(20);

    // 为每个推荐任务获取详细结果
    const recommendationsWithResults = await Promise.all(
      completedRecommendations.map(async (rec) => {
        const results = await db
          .select()
          .from(recommendationResults)
          .where(eq(recommendationResults.recommendationId, rec.id));

        return {
          ...rec,
          results: results,
        };
      })
    );

    // 获取活跃任务（正在进行的任务）
    const [activeTask] = await db
      .select()
      .from(smartRecommendations)
      .where(
        and(
          eq(smartRecommendations.userId, userId),
          eq(smartRecommendations.status, "processing")
        )
      )
      .limit(1);

    return NextResponse.json({
      success: true,
      limitInfo: limitInfo || {
        dailyCount: 0,
        weeklyCount: 0,
        monthlyCount: 0,
      },
      recommendations: recommendationsWithResults,
      activeTask: activeTask || null,
    });
  } catch (error) {
    console.error("获取推荐历史失败:", error);
    return NextResponse.json({ success: false, error: "获取推荐历史失败" }, { status: 500 });
  }
}

// 创建智能推荐任务
export async function POST(req: NextRequest) {
  try {
    const db = await getDb();

    const body = await req.json();
    const { bookmarkId, userId } = body;

    if (!userId) {
      return NextResponse.json({ success: false, error: "用户ID不能为空" }, { status: 400 });
    }

    // 获取网址信息
    const [bookmark] = await db
      .select()
      .from(bookmarks)
      .where(eq(bookmarks.id, bookmarkId))
      .limit(1);

    if (!bookmark) {
      return NextResponse.json({ success: false, error: "网址不存在" }, { status: 404 });
    }

    // 查询标签信息
    const bookmarkTagsData = await db
      .select({ tagName: tags.name })
      .from(bookmarkTags)
      .innerJoin(tags, eq(bookmarkTags.tagId, tags.id))
      .where(eq(bookmarkTags.bookmarkId, bookmarkId));

    const tagNames = bookmarkTagsData.map(bt => bt.tagName).join(',');

    // 检查限制
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - now.getDay()); // 本周开始（周日）
    weekStart.setHours(0, 0, 0, 0);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    // 获取或创建限制记录
    let [limitInfo] = await db
      .select()
      .from(recommendationLimits)
      .where(eq(recommendationLimits.userId, userId))
      .limit(1);

    if (!limitInfo) {
      [limitInfo] = await db
        .insert(recommendationLimits)
        .values({ userId })
        .returning();
    }

    // 重置计数器
    const updates: any = {};
    if (!limitInfo.lastResetDate || new Date(limitInfo.lastResetDate) < today) {
      updates.dailyCount = 0;
      updates.lastResetDate = today;
    }
    if (!limitInfo.lastResetWeek || new Date(limitInfo.lastResetWeek) < weekStart) {
      updates.weeklyCount = 0;
      updates.lastResetWeek = weekStart;
    }
    if (!limitInfo.lastResetMonth || new Date(limitInfo.lastResetMonth) < monthStart) {
      updates.monthlyCount = 0;
      updates.lastResetMonth = monthStart;
    }

    if (Object.keys(updates).length > 0) {
      await db
        .update(recommendationLimits)
        .set({ ...updates, updatedAt: new Date() })
        .where(eq(recommendationLimits.userId, userId));

      // 重新获取限制信息
      [limitInfo] = await db
        .select()
        .from(recommendationLimits)
        .where(eq(recommendationLimits.userId, userId))
        .limit(1);
    }

    // 检查每日限制（每个网址每天1次）
    const todayTasks = await db
      .select()
      .from(smartRecommendations)
      .where(
        and(
          eq(smartRecommendations.userId, userId),
          eq(smartRecommendations.bookmarkId, bookmarkId),
          gte(smartRecommendations.createdAt, today)
        )
      )
      .limit(1);

    if (todayTasks.length > 0) {
      return NextResponse.json({
        success: false,
        error: "该网址今天已经进行过智能推荐，请明天再试",
      }, { status: 429 });
    }

    // 检查每周限制（5次）
    if (limitInfo.weeklyCount >= 5) {
      return NextResponse.json({
        success: false,
        error: "本周的智能推荐次数已用完（每周最多5次），请下周再试",
      }, { status: 429 });
    }

    // 检查每月限制（10次）
    if (limitInfo.monthlyCount >= 10) {
      return NextResponse.json({
        success: false,
        error: "本月的智能推荐次数已用完（每月最多10次），请下月再试",
      }, { status: 429 });
    }

    // 检查并发限制（1个处理中的任务）
    const existingTasks = await db
      .select()
      .from(smartRecommendations)
      .where(
        and(
          eq(smartRecommendations.userId, userId),
          eq(smartRecommendations.status, "processing")
        )
      )
      .limit(1);

    if (existingTasks.length > 0) {
      return NextResponse.json({
        success: false,
        error: "您已有正在进行的智能推荐任务，请等待完成后再开始新的任务",
      }, { status: 429 });
    }

    // 增加计数
    await db
      .update(recommendationLimits)
      .set({
        dailyCount: limitInfo.dailyCount + 1,
        weeklyCount: limitInfo.weeklyCount + 1,
        monthlyCount: limitInfo.monthlyCount + 1,
        updatedAt: new Date(),
      })
      .where(eq(recommendationLimits.userId, userId));

    // 创建新任务
    const [newTask] = await db
      .insert(smartRecommendations)
      .values({
        userId,
        bookmarkId,
        bookmarkUrl: bookmark.url,
        bookmarkTitle: bookmark.title,
        bookmarkSubtitle: bookmark.subtitle,
        bookmarkNote: bookmark.note,
        bookmarkGroupId: bookmark.groupId,
        bookmarkTagNames: tagNames,
        status: "pending",
        progress: 0,
        estimatedSeconds: 120,
        isMinimized: 0,
      })
      .returning();

    // 异步启动智能推荐任务
    processSmartRecommendation(newTask.id, bookmarkId, userId);

    return NextResponse.json({
      success: true,
      taskId: newTask.id,
      estimatedSeconds: 120,
    });
  } catch (error) {
    console.error("创建智能推荐任务失败:", error);
    return NextResponse.json({ success: false, error: "创建任务失败" }, { status: 500 });
  }
}

// 异步处理智能推荐任务
async function processSmartRecommendation(
  taskId: string,
  bookmarkId: string,
  userId: string
) {
  let db: any;
  try {
    db = await getDb();

    // 更新状态为 processing
    await db
      .update(smartRecommendations)
      .set({
        status: "processing",
        progress: 0,
        updatedAt: new Date(),
      })
      .where(eq(smartRecommendations.id, taskId));

    // 获取网址信息
    const [bookmark] = await db
      .select()
      .from(bookmarks)
      .where(eq(bookmarks.id, bookmarkId))
      .limit(1);

    // 更新进度：开始分析
    await updateProgress(db, taskId, 10, 60);

    // 调用AI生成推荐结果
    const { results, isFreeRefund, isTimeout } = await generateAIRecommendations(db, taskId, bookmark);

    // 保存推荐结果到详情表
    for (const result of results) {
      await db.insert(recommendationResults).values({
        recommendationId: taskId,
        url: result.url,
        title: result.title,
        description: result.description,
        reason: result.reason,
        isSaved: 0,
      });
    }

    // 如果推荐数量不足3个或超时，退还次数
    if (isFreeRefund) {
      console.log('[智能推荐] 推荐数量不足或超时，开始退还次数...');
      await db
        .update(recommendationLimits)
        .set({
          dailyCount: sql`GREATEST(0, daily_count - 1)`,
          weeklyCount: sql`GREATEST(0, weekly_count - 1)`,
          monthlyCount: sql`GREATEST(0, monthly_count - 1)`,
          updatedAt: new Date(),
        })
        .where(eq(recommendationLimits.userId, userId));
      console.log('[智能推荐] 次数已退还');
    }

    // 更新任务状态为完成
    await db
      .update(smartRecommendations)
      .set({
        status: "completed",
        progress: 100,
        estimatedSeconds: 0,
        results: JSON.stringify(results),
        completedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(smartRecommendations.id, taskId));
  } catch (error) {
    console.error("处理智能推荐任务失败:", error);
    if (db) {
      await db
        .update(smartRecommendations)
        .set({
          status: "failed",
          errorMessage: error instanceof Error ? error.message : "未知错误",
          updatedAt: new Date(),
        })
        .where(eq(smartRecommendations.id, taskId));
    }
  }
}

import { llmClient, LLMClient } from "@/lib/llm-client";
import { searchClient, SearchClient } from "@/lib/search-client";

// 生成AI推荐结果
async function generateAIRecommendations(
  db: any,
  taskId: string,
  bookmark: any
): Promise<{
  results: Array<{
    url: string;
    title: string;
    description: string;
    reason: string;
  }>;
  isFreeRefund: boolean;
  isTimeout: boolean;
}> {
  const results: Array<{
    url: string;
    title: string;
    description: string;
    reason: string;
  }> = [];
  const maxResults = 5;
  const startTime = Date.now();
  const timeoutMs = 5 * 60 * 1000; // 5分钟超时
  const estimatedTotalSeconds = 120;

  try {
    console.log('[智能推荐] 开始处理:', bookmark.title, bookmark.url);

    // 步骤1: 使用LLM分析原网址，提取主题和关键词
    console.log('[智能推荐] 步骤1: AI分析网址内容...');
    await updateProgress(db, taskId, 20, Math.max(0, estimatedTotalSeconds - Math.floor((Date.now() - startTime) / 1000)));
    const analysis = await analyzeBookmark(bookmark);
    console.log('[智能推荐] 分析结果:', analysis);

    // 步骤2: 使用web-search搜索相关网站
    console.log('[智能推荐] 步骤2: 搜索相关网站...');
    await updateProgress(db, taskId, 30, Math.max(0, estimatedTotalSeconds - Math.floor((Date.now() - startTime) / 1000)));
    const searchResults = await searchRelatedWebsites(analysis, bookmark);
    console.log('[智能推荐] 搜索到', searchResults.length, '个候选网站');

    // 步骤3: 按优先级排序（国内网站优先）
    const prioritizedResults = prioritizeResults(searchResults);
    console.log('[智能推荐] 排序后候选数:', prioritizedResults.length);
    await updateProgress(db, taskId, 40, Math.max(0, estimatedTotalSeconds - Math.floor((Date.now() - startTime) / 1000)));

    // 步骤4: 逐个验证和筛选
    console.log('[智能推荐] 步骤3: 逐个验证和筛选网站...');
    for (let i = 0; i < prioritizedResults.length && results.length < maxResults; i++) {
      // 检查超时
      if (Date.now() - startTime > timeoutMs) {
        console.log('[智能推荐] 5分钟超时，停止验证，返回当前结果');
        break;
      }

      const site = prioritizedResults[i];
      console.log(`[智能推荐] 验证候选 ${i + 1}/${prioritizedResults.length}:`, site.url);

      // 更新进度
      const progress = 40 + Math.floor((i / prioritizedResults.length) * 50);
      await updateProgress(db, taskId, progress, Math.max(0, estimatedTotalSeconds - Math.floor((Date.now() - startTime) / 1000)));

      // 4.1 验证网站可访问性
      const isAccessible = await checkAccessibility(site.url);
      if (!isAccessible) {
        console.log(`[智能推荐] 网站不可访问，跳过:`, site.url);
        continue;
      }
      console.log(`[智能推荐] 网站可访问 ✓:`, site.url);

      // 4.2 使用AI判断匹配度
      const matchInfo = await evaluateMatch(bookmark, site);
      console.log(`[智能推荐] 匹配度: ${matchInfo.score} (${matchInfo.reason})`);

      if (matchInfo.score < 0.6) {
        console.log('[智能推荐] 匹配度不足，跳过');
        continue;
      }

      // 4.3 添加到结果
      const reason = determineReason(matchInfo, site);
      results.push({
        url: site.url,
        title: site.title || site.url,
        description: site.snippet || site.summary || site.title || '',
        reason: reason,
      });
      console.log(`[智能推荐] 添加推荐 ${results.length}/${maxResults}:`, site.title);
    }

    console.log('[智能推荐] 完成，共推荐', results.length, '个网站');

    // 判断是否需要退还次数（推荐数量不足3个）
    const isFreeRefund = results.length < 3;
    if (isFreeRefund) {
      console.log('[智能推荐] 推荐数量不足，本次免费');
    }

    // 判断是否超时
    const isTimeout = Date.now() - startTime > timeoutMs;
    if (isTimeout) {
      console.log('[智能推荐] 5分钟超时，本次免费');
    }

    return { results, isFreeRefund: isFreeRefund || isTimeout, isTimeout };
  } catch (error) {
    console.error('[智能推荐] 处理失败:', error);
    // 发生错误时返回空结果，不收费
    return { results: [], isFreeRefund: true, isTimeout: false };
  }
}

// 使用LLM分析网址，提取主题和关键词
async function analyzeBookmark(bookmark: any): Promise<{
  topic: string;
  keywords: string[];
  description: string;
}> {
  const client = new LLMClient();

  const prompt = `请分析以下网址信息，提取主题和关键词：

网址: ${bookmark.url}
标题: ${bookmark.title || '无'}
副标题: ${bookmark.subtitle || '无'}
备注: ${bookmark.note || '无'}
标签: ${bookmark.tagNames || '无'}

请以JSON格式返回，包含以下字段：
- topic: 网站主题（简短描述，10-20字）
- keywords: 关键词数组（5-8个关键词）
- description: 详细描述（30-50字）

只返回JSON，不要其他内容。`;

  try {
    const response = await client.invoke([{ role: 'user', content: prompt }], {
      model: 'doubao-seed-2-0-mini-260215',
      temperature: 0.3,
    });

    // 尝试解析JSON
    const jsonMatch = response.content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return {
        topic: parsed.topic || bookmark.title || '未知主题',
        keywords: parsed.keywords || [],
        description: parsed.description || '',
      };
    }
  } catch (error) {
    console.error('[AI分析] 解析失败，使用默认值:', error);
  }

  // 解析失败时使用默认值
  return {
    topic: bookmark.title || '未知主题',
    keywords: extractKeywords(bookmark.title || ''),
    description: bookmark.subtitle || bookmark.note || '',
  };
}

// 使用web-search搜索相关网站
async function searchRelatedWebsites(
  analysis: { topic: string; keywords: string[]; description: string },
  bookmark: any
): Promise<any[]> {
  const client = new SearchClient();

  // 构建搜索查询
  const searchQuery = analysis.keywords.slice(0, 3).join(' ');

  try {
    const response = await client.webSearch(searchQuery, 15, true);

    if (response.web_items && response.web_items.length > 0) {
      // 过滤掉原网址
      const filtered = response.web_items.filter(
        (item: any) => item.url && item.url !== bookmark.url
      );
      return filtered;
    }
  } catch (error) {
    console.error('[Web搜索] 失败:', error);
  }

  return [];
}

// 验证网站可访问性（带 SSRF 防护）
async function checkAccessibility(url: string): Promise<boolean> {
  try {
    // safeFetch 内部已做: 协议白名单、内网IP拦截、DNS校验、重定向逐个校验
    const response = await safeFetch(url, {
      method: 'HEAD',
      signal: AbortSignal.timeout(5000), // 5秒超时
    });

    // 检查状态码
    return response.ok && response.status >= 200 && response.status < 400;
  } catch (error) {
    console.error('[网站验证] 失败:', url, error);
    return false;
  }
}

// 使用AI判断匹配度
async function evaluateMatch(bookmark: any, site: any): Promise<{
  score: number;
  reason: string;
}> {
  const client = new LLMClient();

  const prompt = `请判断以下两个网站的匹配度：

原网址：
- 标题: ${bookmark.title || '无'}
- 网址: ${bookmark.url}
- 备注: ${bookmark.note || '无'}

推荐网址：
- 标题: ${site.title || '无'}
- 网址: ${site.url}
- 描述: ${site.snippet || site.summary || '无'}

请以JSON格式返回，包含以下字段：
- score: 匹配度分数（0-1之间的小数，如0.85）
- reason: 匹配原因（简短描述，20字以内）

判断标准：
- 主题是否相关
- 内容是否互补
- 是否有参考价值

只返回JSON，不要其他内容。`;

  try {
    const response = await client.invoke([{ role: 'user', content: prompt }], {
      model: 'doubao-seed-2-0-mini-260215',
      temperature: 0.3,
    });

    // 尝试解析JSON
    const jsonMatch = response.content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return {
        score: Math.min(Math.max(parsed.score || 0, 0), 1),
        reason: parsed.reason || '内容相关',
      };
    }
  } catch (error) {
    console.error('[匹配度判断] 解析失败，使用默认值:', error);
  }

  // 解析失败时使用默认值
  return {
    score: 0.7,
    reason: '内容相关',
  };
}

// 按优先级排序结果（国内网站优先）
function prioritizeResults(results: any[]): any[] {
  const domesticDomains = ['.cn', '.com.cn', '.net.cn', '.org.cn', '.gov.cn'];

  return results.sort((a, b) => {
    const aIsDomestic = domesticDomains.some(domain => a.url?.includes(domain));
    const bIsDomestic = domesticDomains.some(domain => b.url?.includes(domain));

    if (aIsDomestic && !bIsDomestic) return -1;
    if (!aIsDomestic && bIsDomestic) return 1;

    // 其次按权威性排序
    const aScore = a.rank_score || 0;
    const bScore = b.rank_score || 0;

    return bScore - aScore;
  });
}

// 确定推荐理由
function determineReason(matchInfo: { score: number; reason: string }, site: any): string {
  const isDomestic = domesticDomains.some(domain => site.url?.includes(domain));
  const baseReason = matchInfo.reason || '内容相关';

  if (isDomestic && matchInfo.score > 0.8) {
    return `国内优质·${baseReason}`;
  } else if (isDomestic) {
    return `国内网站·${baseReason}`;
  } else if (matchInfo.score > 0.8) {
    return `高质量·${baseReason}`;
  }

  return baseReason;
}

// 提取关键词（简单实现）
function extractKeywords(text: string): string[] {
  if (!text) return [];

  // 移除标点符号和特殊字符
  const cleanText = text.replace(/[^\w\s\u4e00-\u9fa5]/g, ' ');

  // 分词（简单按空格和常见分隔符）
  const words = cleanText.split(/[\s，。、；：！？]+/).filter(word => word.length > 1);

  // 返回前5个关键词
  return words.slice(0, 5);
}

// 国内域名列表
const domesticDomains = ['.cn', '.com.cn', '.net.cn', '.org.cn', '.gov.cn'];

// 更新进度辅助函数
async function updateProgress(
  db: any,
  taskId: string,
  progress: number,
  estimatedSeconds: number
) {
  await db
    .update(smartRecommendations)
    .set({
      progress,
      estimatedSeconds,
      updatedAt: new Date(),
    })
    .where(eq(smartRecommendations.id, taskId));
}
