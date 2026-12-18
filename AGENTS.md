# LinkBook 项目说明（给 AI 看）

> 这是项目层的硬规则，跟着代码走。全局协作习惯在用户的 `my-ai-rules/PERSONAL-RULES.md`，这里不重复。
> 原则：只写 AI 猜不到、猜错会出事的东西。

## 1. 项目是什么

- LinkBook：自托管的网址收藏管理工具。
- 技术栈：Next.js 16 + React 19 + PostgreSQL + Drizzle ORM。
- 出身：原本是扣子编程（Coze）导出的项目，已脱钩改造，**禁止再引入扣子 SDK**。

## 2. 关键路径（写错就跑不起来）

- 数据库 schema：`src/storage/database/shared/schema.ts`（`src/lib/` 下没有 schema，别找错）。
- 数据库适配器：`src/lib/db.standalone.ts`（纯 pg + drizzle，替代原扣子 SDK）。
- AI 客户端：`src/lib/llm-client.ts`（OpenAI 兼容，走环境变量的模型）。
- `drizzle.config.ts` 里 schema 路径必须用相对路径 `./src/storage/database/shared/schema.ts`。

## 3. 三条血泪教训（改代码前必读，别再犯）

1. **`llmClient.invoke()` 返回的是带 `.content` 的对象，不是纯字符串。** 有 5 处调用读 `response.content`，改这里别把它当成字符串处理。
2. **绝对不要硬编码豆包模型名（`doubao-seed-*`）。** 之前硬编码会覆盖 `LLM_MODEL`，导致配了 DeepSeek 也报错。模型一律从环境变量读。
3. **`db.standalone.ts` 必须是惰性连接。** 不能在模块顶层强制读 `DATABASE_URL`，否则 `next build` 收集页面数据时直接崩溃。用到连接时才检查。

## 4. 验收基线（每次改完必须查）

- `coze-coding-dev-sdk` 引用必须为 0（原来 60 文件/64 处）。
- 所有 `getDb` 都来自 `db.standalone.ts`，不能出现别的来源。
- 改完必须跑 `npx next build`，通过标准：编译成功 + 79 个静态页面生成。不许说"应该没问题"，报真实结果。
- 智能推荐接口 `src/app/api/smart-recommendations/route.ts` 的 5 分钟超时**保持不动**。Vercel Hobby 免费版上限就是 300 秒，别自作聪明改小。

## 5. AI 配置

- 走 OpenAI 兼容接口：DeepSeek（便宜，符合用户 200 元/月预算）+ Tavily 搜索。
- 必填环境变量：`DATABASE_URL` / `LLM_API_KEY` / `LLM_BASE_URL` / `LLM_MODEL` / `SEARCH_API_KEY`，详见 `.env.example`。
- 数据库迁移：`npx drizzle-kit push`（package.json 里有 `db:push` 脚本）。

## 6. 部署状态与约束

- 仓库：https://github.com/sunnyxia0722/linkbook （public，main 分支）。代码已验收通过，尚未部署。
- 目标：部署到用户的中国移动云电脑（Windows 11，2 核 4G，无公网 IP，闲置会休眠）。
- 方案：PostgreSQL + Node.js + Cloudflare Tunnel 内网穿透；配防休眠 + 开机自启。**不走 Vercel**（旧方案已废弃）。
- 不重装 Linux（官方换不到 Ubuntu，第三方 DD 需公网跳板）。
- 网络坑：本机 `github.com:443` 被墙，`git push`/`clone` 会 SSL 中断；`api.github.com` 通。拉代码优先试 git clone，失败就走 API 或 codeload zip。

## 7. 当前进度

- 代码改造 + 验收：完成（build 通过，79 页）。
- 待办：在云电脑上部署（装数据库、配隧道、防休眠、实测接口）。

## 8. 用户协作偏好（详见全局规则）

- 先给结论再给理由，讲人话，给可执行步骤。
- 验收由用户做，AI 自检但别替用户拍板。
- 重要结论写回项目文件，用 Git 管版本。
