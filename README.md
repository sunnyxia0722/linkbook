# Linkbook

一个自托管的网址收藏管理系统，支持分组、标签、AI 智能搜索和网址推荐。

## 技术栈

- **Next.js 16** + **React 19** + **TypeScript**
- **PostgreSQL** + **Drizzle ORM**
- **Tailwind CSS 4**
- AI 功能基于 **OpenAI 兼容接口**（DeepSeek / Kimi / 豆包等任选）

## 环境变量

复制 `.env.example` 为 `.env.local`，然后按以下表格填写：

| 变量 | 必填 | 说明 | 申请链接 |
|------|------|------|----------|
| `DATABASE_URL` | ✅ | PostgreSQL 连接串 | 自建 / Vercel Postgres / Neon / Supabase |
| `LLM_API_KEY` | ✅ | AI 大模型 API Key | [DeepSeek](https://platform.deepseek.com) / [Kimi](https://platform.moonshot.cn) / [豆包](https://console.volcengine.com/ark) |
| `LLM_BASE_URL` | ✅ | AI API 地址 | 如 `https://api.deepseek.com` |
| `LLM_MODEL` | ✅ | 模型名 | 如 `deepseek-chat` |
| `SEARCH_API_KEY` | ✅ | 联网搜索 API Key | [Tavily](https://tavily.com)（免费 1000 次/月） |
| `NEXT_PUBLIC_BASE_URL` | ✅ | 生产域名 | 部署后填写 |
| `RESEND_API_KEY` | 可选 | 邮件发送 | [Resend](https://resend.com)（免费 3000 封/月） |
| `IMAGE_API_KEY` | 可选 | AI 图像生成 Key | 不配则只用网站 favicon |

> 💡 **省钱建议**：DeepSeek 注册送免费额度，Tavily 每月 1000 次免费，够个人用很久。

## 数据库迁移

第一次部署必须先建表，**在本地开发机上执行**（Vercel 免费版没有可靠的在线 Terminal）：

```bash
# 1. 确保 DATABASE_URL 已配置好（本地 .env.local 里）

# 2. 跑迁移（直接把 schema 推到数据库）
pnpm db:push
```

Drizzle 会读取 `drizzle.config.ts` 里的 schema 文件，自动对比并同步表结构。

## 本地开发

```bash
# 安装依赖
pnpm install

# 建表（第一次）
pnpm db:push

# 启动开发服务器
pnpm dev
```

## 部署到 Vercel

1. 在 GitHub 新建空仓库，push 代码上去
2. 打开 [vercel.com](https://vercel.com) → GitHub 登录 → **Import Project** → 选你的 Linkbook 仓库
3. Vercel 自动识别 Next.js，**无需改任何构建配置**
4. 进入 Vercel 控制台 → **Storage** → **Create Database** → Postgres → 创建
5. 拿到 `DATABASE_URL`（在 Storage → Postgres → Connect → .env.local 里），填到 **Settings → Environment Variables**
6. 把 `.env.example` 里其他必填变量（LLM_API_KEY、LLM_BASE_URL、LLM_MODEL、SEARCH_API_KEY）也填到 Vercel 的 Environment Variables
7. **在本地跑一次 `pnpm db:push`**（用 Vercel Postgres 的 DATABASE_URL），把表建好
8. 点 **Deploy**，30 秒后上线！

## 从扣子 SDK 迁移完成了什么

- ✅ 所有扣子 SDK 依赖移除（`coze-coding-dev-sdk` 已从 package.json 删除）
- ✅ 数据库层：独立 PostgreSQL 适配器 `src/lib/db.standalone.ts`（原项目已预留）
- ✅ AI 层：通用 OpenAI 兼容客户端 `src/lib/llm-client.ts`
- ✅ 搜索层：Tavily 搜索客户端 `src/lib/search-client.ts`
- ✅ 图像层：OpenAI 兼容图像客户端 `src/lib/image-client.ts`
- ✅ 60+ 个文件的 `getDb` 导入全部换成独立适配器
- ✅ 7 个 AI 接口全部从扣子 SDK 改为 OpenAI 兼容调用
- ✅ 测试文件 mock 路径同步更新

## License

MIT
