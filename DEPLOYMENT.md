# 云端私人网址仓库 - 部署指南

## 一、数据库迁移（首次部署必做）

在部署前，需要先执行数据库迁移，添加 `deviceId` 和 `nickname` 字段。

### 方法一：通过API迁移（推荐）

1. 启动本地开发服务器：
   ```bash
   pnpm run dev
   ```

2. 在浏览器访问：
   ```
   http://localhost:5000/api/migrate-user-fields
   ```

3. 看到以下JSON响应表示成功：
   ```json
   {
     "success": true,
     "message": "数据库迁移完成"
   }
   ```

### 方法二：手动执行SQL

如果API方法不生效，可以直接在数据库执行以下SQL：

```sql
-- 添加 deviceId 字段
ALTER TABLE users ADD COLUMN device_id VARCHAR(128) UNIQUE;
UPDATE users SET device_id = username WHERE device_id IS NULL;
ALTER TABLE users ALTER COLUMN device_id SET NOT NULL;

-- 添加 nickname 字段
ALTER TABLE users ADD COLUMN nickname VARCHAR(128);
UPDATE users SET nickname = username WHERE nickname IS NULL;

-- 创建索引
CREATE INDEX IF NOT EXISTS users_device_id_idx ON users(device_id);
```

---

## 二、部署到 Vercel

### 前置准备

1. 注册 Vercel 账号：https://vercel.com
2. 安装 Vercel CLI（可选）：
   ```bash
   npm i -g vercel
   ```

### 部署步骤

#### 方法一：使用 Vercel CLI（推荐）

1. 在项目根目录执行：
   ```bash
   vercel login
   ```

2. 部署项目：
   ```bash
   vercel
   ```

3. 按照提示操作：
   - 选择 "Set up and deploy"
   - 选择项目目录（当前目录）
   - 项目名称：可以自定义，如 `web-bookmark-box`
   - 构建命令：`pnpm run build`
   - 输出目录：`.next`
   - 安装命令：`pnpm install`

4. 部署完成后，Vercel 会提供一个 URL，如：
   ```
   https://your-project-name.vercel.app
   ```

#### 方法二：通过 Vercel 网站部署

1. 登录 https://vercel.com
2. 点击 "Add New" -> "Project"
3. 导入 GitHub 仓库（推荐先推送到 GitHub）
4. 配置构建设置：
   - Framework Preset: Next.js
   - Build Command: `pnpm run build`
   - Install Command: `pnpm install`
5. 点击 "Deploy"

---

## 三、配置环境变量

### 在 Vercel 上配置环境变量

1. 进入 Vercel 项目页面
2. 点击 "Settings" -> "Environment Variables"
3. 添加以下环境变量：

| 变量名 | 说明 | 示例值 |
|--------|------|--------|
| `DATABASE_URL` | PostgreSQL 数据库连接字符串 | `postgresql://user:password@host:port/database` |
| `AWS_REGION` | AWS 区域 | `us-east-1` |
| `AWS_ACCESS_KEY_ID` | AWS 访问密钥ID | `AKIA...` |
| `AWS_SECRET_ACCESS_KEY` | AWS 秘密访问密钥 | `xxxx...` |
| `AWS_S3_BUCKET` | S3 存储桶名称 | `my-bucket` |
| `DOUBAO_API_KEY` | 豆包 API 密钥 | `xxxx...` |
| `DOUBAO_BASE_URL` | 豆包 API 地址 | `https://ark.cn-beijing.volces.com/api/v3` |
| `DOUBAO_DREAM_API_KEY` | 豆包生图 API 密钥 | `xxxx...` |
| `DOUBAO_DREAM_BASE_URL` | 豆包生图 API 地址 | `https://ark.cn-beijing.volces.com/api/v3` |
| `NEXT_PUBLIC_APP_URL` | 应用URL | `https://your-app.vercel.app` |

### 获取数据库连接字符串

如果你使用的是 Vercel Postgres：
1. 在 Vercel 项目中，点击 "Storage" -> "Create Database"
2. 选择 "Postgres"
3. 创建后，点击 "Connect" -> ".env" 复制连接字符串

如果你使用的是自己的 PostgreSQL 数据库：
1. 格式：`postgresql://[user]:[password]@[host]:[port]/[database]`
2. 示例：`postgresql://postgres:mypassword@db.example.com:5432/mydb`

---

## 四、微信公众号配置

### 配置自定义菜单

1. 登录微信公众平台：https://mp.weixin.qq.com
2. 进入 "功能" -> "自定义菜单"
3. 添加菜单项：

```
名称：云端私人网址仓库
类型：跳转网页
链接：https://your-app.vercel.app
```

### 配置网页授权域名（可选）

如果需要获取用户信息（个人公众号不支持），可以配置：
- 进入 "开发" -> "接口权限"
- 找到 "网页授权" -> "修改"
- 填入你的域名：`your-app.vercel.app`

**注意**：个人公众号没有网页授权权限，这一步可以跳过。

---

## 五、使用流程

### 用户首次使用

1. 用户在微信公众号点击菜单，打开网页
2. 系统自动生成设备ID并创建账号
3. 首次登录提示设置昵称（可选）
4. 设置完成后进入主页面，开始收藏网址

### 老用户登录

1. 用户在微信公众号点击菜单，打开网页
2. 系统自动识别设备ID，直接登录
3. 进入主页面，查看和管理收藏

### 设置/修改昵称

1. 点击右上角"设置昵称"按钮
2. 输入新昵称（最多128字符）
3. 点击"保存"完成更新

---

## 六、常见问题

### Q1: 用户更换设备后数据不互通？

A: 这是方案C的预期行为。如果需要数据互通，可以：
- 记住原设备的设备ID（在 localStorage 中）
- 换设备后手动输入昵称来恢复数据（需要额外开发功能）
- 或者升级到手机号登录方案

### Q2: 部署后无法访问数据库？

A: 检查以下几点：
1. 环境变量 `DATABASE_URL` 是否正确配置
2. 数据库是否允许 Vercel 的IP访问（需要添加 Vercel IP 到白名单）
3. 数据库连接数是否超限

### Q3: 部署后图片无法上传？

A: 检查以下几点：
1. AWS 相关环境变量是否配置
2. S3 存储桶权限是否正确（CORS）
3. 网络连接是否正常

### Q4: 微信公众号内打开白屏？

A: 检查以下几点：
1. 域名是否已备案（国内访问需要）
2. 是否配置了正确的网页授权域名（可选）
3. 检查浏览器控制台是否有错误

---

## 七、后续优化建议

### 短期优化（1-2周）

1. **PWA 支持**：让用户可以添加到手机桌面
2. **移动端优化**：优化小屏幕的布局
3. **微信分享优化**：自定义分享标题和缩略图

### 中期优化（1-2月）

1. **数据导出**：支持导出收藏的网址
2. **批量操作**：支持批量删除、批量分组
3. **搜索增强**：添加高级搜索功能

### 长期优化（3-6月）

1. **手机号登录**：支持手机号+验证码登录
2. **多端同步**：支持跨设备数据同步
3. **开放API**：提供开放API供第三方调用

---

## 八、技术栈

- **前端**：Next.js 16 + React 19 + TypeScript 5 + Tailwind CSS 4
- **后端**：Next.js API Routes
- **数据库**：PostgreSQL + Drizzle ORM
- **对象存储**：AWS S3
- **AI集成**：豆包大语言模型 + 豆包生图模型
- **部署**：Vercel

---

## 九、联系方式

如有问题，请联系：
- 项目地址：[GitHub仓库地址]
- 问题反馈：[Issue链接]
