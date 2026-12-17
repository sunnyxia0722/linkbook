/**
 * 标准 PostgreSQL 数据库适配器（脱离扣子平台使用）
 * ---------------------------------------------------------------
 * 迁移步骤：
 * 1. pnpm add pg drizzle-orm && pnpm add -D @types/pg
 * 2. 配置环境变量 DATABASE_URL
 * 3. 全局把
 *      import { getDb } from "@/lib/db.standalone";
 *    替换为
 *      import { getDb } from "@/lib/db.standalone";
 *    （或把本文件重命名为 db.ts 后引用 "@/lib/db"）
 * 4. 业务代码中的 `const db = await getDb()` 无需任何改动
 */
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "@/storage/database/shared/schema";

// 复用全局连接，避免 serverless 热重载时创建过多连接
const globalForDb = globalThis as unknown as {
  __pgPool?: Pool;
  __pgDrizzle?: NodePgDatabase<typeof schema>;
};

/** 惰性获取连接池：不在模块顶层抛错，避免 next build 收集页面数据时失败 */
function getPool(): Pool {
  if (!process.env.DATABASE_URL) {
    throw new Error("缺少环境变量 DATABASE_URL（PostgreSQL 连接串）");
  }
  if (!globalForDb.__pgPool) {
    globalForDb.__pgPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    });
  }
  return globalForDb.__pgPool;
}

/** 惰性获取 drizzle 实例 */
export function getDbInstance(): NodePgDatabase<typeof schema> {
  if (!globalForDb.__pgDrizzle) {
    globalForDb.__pgDrizzle = drizzle(getPool(), { schema });
  }
  return globalForDb.__pgDrizzle;
}

/**
 * 兼容旧代码里直接 import { db } 的用法。
 * 用 getter 延迟初始化，确保 build 阶段不会因缺少 DATABASE_URL 而崩溃。
 */
export const db: NodePgDatabase<typeof schema> = new Proxy({} as NodePgDatabase<typeof schema>, {
  get(_target, prop) {
    const real = getDbInstance();
    const value = Reflect.get(real, prop);
    return typeof value === "function" ? value.bind(real) : value;
  },
});

/** 与扣子 SDK 同名同签名的连接获取函数，业务代码零改动 */
export async function getDb(): Promise<NodePgDatabase<typeof schema>> {
  return getDbInstance();
}
