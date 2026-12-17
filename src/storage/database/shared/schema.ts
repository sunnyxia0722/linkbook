import { sql } from "drizzle-orm";
import {
  pgTable,
  text,
  varchar,
  timestamp,
  integer,
  index,
} from "drizzle-orm/pg-core";
import { createSchemaFactory } from "drizzle-zod";
import { z } from "zod";

// 用户表
export const users = pgTable(
  "users",
  {
    id: varchar("id", { length: 36 })
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    username: varchar("username", { length: 128 }).notNull().unique(), // 废弃字段，保留用于兼容旧数据
    email: varchar("email", { length: 255 }).notNull().unique(), // 必填且唯一
    avatar: text("avatar"),
    deviceId: varchar("device_id", { length: 128 }).unique().default(sql`'device_' || id || '_' || EXTRACT(EPOCH FROM NOW())::bigint`), // 废弃字段
    nickname: varchar("nickname", { length: 128 }).notNull().unique(), // 必填且唯一，核心标识
    phone: varchar("phone", { length: 20 }).unique(),
    password: varchar("password", { length: 255 }),
    // 安全问题（用于忘记密码验证）
    securityQuestion1: varchar("security_question_1", { length: 255 }),
    securityAnswer1: varchar("security_answer_1", { length: 255 }),
    securityQuestion2: varchar("security_question_2", { length: 255 }),
    securityAnswer2: varchar("security_answer_2", { length: 255 }),
    securityQuestion3: varchar("security_question_3", { length: 255 }),
    securityAnswer3: varchar("security_answer_3", { length: 255 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }),
  },
  (table) => ({
    usernameIdx: index("users_username_idx").on(table.username),
    deviceIdIdx: index("users_device_id_idx").on(table.deviceId),
    phoneIdx: index("users_phone_idx").on(table.phone),
  })
);

// 分组表
export const groups = pgTable(
  "groups",
  {
    id: varchar("id", { length: 36 })
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: varchar("user_id", { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 128 }).notNull(),
    color: varchar("color", { length: 7 }),
    sortOrder: integer("sort_order").notNull().default(0),
    bookmarksCount: integer("bookmarks_count").notNull().default(0), // 网址数量统计
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }),
  },
  (table) => ({
    userIdIdx: index("groups_user_id_idx").on(table.userId),
  })
);

// 标签表
export const tags = pgTable(
  "tags",
  {
    id: varchar("id", { length: 36 })
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: varchar("user_id", { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 128 }).notNull(),
    color: varchar("color", { length: 7 }),
    bookmarksCount: integer("bookmarks_count").notNull().default(0), // 网址数量统计
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    userIdIdx: index("tags_user_id_idx").on(table.userId),
  })
);

// 网址收藏表
export const bookmarks = pgTable(
  "bookmarks",
  {
    id: varchar("id", { length: 36 })
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: varchar("user_id", { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    groupId: varchar("group_id", { length: 36 }).references(
      () => groups.id,
      { onDelete: "set null" }
    ),
    url: text("url").notNull(),
    title: text("title"),
    subtitle: text("subtitle"),
    note: text("note"),
    iconUrl: text("icon_url"),
    iconBase64: text("icon_base64"),
    favicon: text("favicon"),
    sortOrder: integer("sort_order").notNull().default(0),
    serialNumber: varchar("serial_number", { length: 20 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }),
  },
  (table) => ({
    userIdIdx: index("bookmarks_user_id_idx").on(table.userId),
    groupIdIdx: index("bookmarks_group_id_idx").on(table.groupId),
  })
);

// 网址与标签关联表（多对多）
export const bookmarkTags = pgTable(
  "bookmark_tags",
  {
    id: varchar("id", { length: 36 })
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    bookmarkId: varchar("bookmark_id", { length: 36 })
      .notNull()
      .references(() => bookmarks.id, { onDelete: "cascade" }),
    tagId: varchar("tag_id", { length: 36 })
      .notNull()
      .references(() => tags.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    bookmarkIdIdx: index("bookmark_tags_bookmark_id_idx").on(table.bookmarkId),
    tagIdIdx: index("bookmark_tags_tag_id_idx").on(table.tagId),
    bookmarkTagUnique: index("bookmark_tags_unique").on(
      table.bookmarkId,
      table.tagId
    ),
  })
);

// 邮箱验证码表
export const emailCodes = pgTable(
  "email_codes",
  {
    id: varchar("id", { length: 36 })
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    email: varchar("email", { length: 255 }).notNull(),
    code: varchar("code", { length: 10 }).notNull(),
    type: varchar("type", { length: 20 }).notNull(), // register, change_email, admin_reset_password, etc.
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    used: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    emailIdx: index("email_codes_email_idx").on(table.email),
    expiresAtIdx: index("email_codes_expires_at_idx").on(table.expiresAt),
  })
);

// 管理员表
export const admin = pgTable(
  "admin",
  {
    id: varchar("id", { length: 36 })
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    username: varchar("username", { length: 128 }).notNull().unique(),
    password: varchar("password", { length: 255 }).notNull(),
    email: varchar("email", { length: 255 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }),
  },
  (table) => ({
    usernameIdx: index("admin_username_idx").on(table.username),
  })
);

// 用户会话表（用于统计在线用户）
export const userSessions = pgTable(
  "user_sessions",
  {
    id: varchar("id", { length: 36 })
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: varchar("user_id", { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    lastActivityAt: timestamp("last_activity_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    ipAddress: varchar("ip_address", { length: 45 }),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    userIdIdx: index("user_sessions_user_id_idx").on(table.userId),
    lastActivityAtIdx: index("user_sessions_last_activity_idx").on(
      table.lastActivityAt
    ),
  })
);

// 删除历史表
export const deletionHistory = pgTable(
  "deletion_history",
  {
    id: varchar("id", { length: 36 })
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: varchar("user_id", { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    deletionType: varchar("deletion_type", { length: 20 }).notNull(), // bookmark单个网址, group分组, tag标签
    sourceName: varchar("source_name", { length: 128 }), // 分组名或标签名
    bookmarkData: text("bookmark_data"), // JSON格式的网址列表数据（包含完整信息和标签）
    deletedAt: timestamp("deleted_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    userIdIdx: index("deletion_history_user_id_idx").on(table.userId),
    deletedAtIdx: index("deletion_history_deleted_at_idx").on(table.deletedAt),
  })
);

// 使用 createSchemaFactory 配置 date coercion
const { createInsertSchema: createCoercedInsertSchema } = createSchemaFactory({
  coerce: { date: true },
});

// Zod schemas for validation
export const insertUserSchema = createCoercedInsertSchema(users).pick({
  username: true,
  email: true,
  avatar: true,
  deviceId: true,
  nickname: true,
  phone: true,
  password: true,
  securityQuestion1: true,
  securityAnswer1: true,
  securityQuestion2: true,
  securityAnswer2: true,
  securityQuestion3: true,
  securityAnswer3: true,
});

export const updateUserSchema = createCoercedInsertSchema(users)
  .pick({
    email: true,
    avatar: true,
    nickname: true,
  })
  .partial();

export const insertGroupSchema = createCoercedInsertSchema(groups).pick({
  userId: true,
  name: true,
  color: true,
  sortOrder: true,
});

export const updateGroupSchema = createCoercedInsertSchema(groups)
  .pick({
    name: true,
    color: true,
    sortOrder: true,
  })
  .partial();

export const insertTagSchema = createCoercedInsertSchema(tags).pick({
  userId: true,
  name: true,
  color: true,
});

export const updateTagSchema = createCoercedInsertSchema(tags)
  .pick({
    name: true,
    color: true,
  })
  .partial();

export const insertBookmarkSchema = createCoercedInsertSchema(bookmarks).pick({
  userId: true,
  groupId: true,
  url: true,
  title: true,
  subtitle: true,
  note: true,
  iconUrl: true,
  iconBase64: true,
  favicon: true,
  sortOrder: true,
  serialNumber: true,
});

export const updateBookmarkSchema = createCoercedInsertSchema(bookmarks)
  .pick({
    groupId: true,
    url: true,
    title: true,
    subtitle: true,
    note: true,
    iconUrl: true,
    iconBase64: true,
    favicon: true,
    sortOrder: true,
    serialNumber: true,
  })
  .partial();

export const insertEmailCodeSchema = createCoercedInsertSchema(emailCodes).pick({
  email: true,
  code: true,
  type: true,
  expiresAt: true,
});

// 网址收藏类型定义（包含标签）
export type BookmarkWithTags = typeof bookmarks.$inferSelect & {
  tags: typeof tags.$inferSelect[];
};

export const insertBookmarkTagSchema = createCoercedInsertSchema(bookmarkTags).pick({
  bookmarkId: true,
  tagId: true,
});

// TypeScript types
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type UpdateUser = z.infer<typeof updateUserSchema>;

export type Group = typeof groups.$inferSelect;
export type InsertGroup = z.infer<typeof insertGroupSchema>;
export type UpdateGroup = z.infer<typeof updateGroupSchema>;

export type Tag = typeof tags.$inferSelect;
export type InsertTag = z.infer<typeof insertTagSchema>;
export type UpdateTag = z.infer<typeof updateTagSchema>;

export type Bookmark = typeof bookmarks.$inferSelect;
export type InsertBookmark = z.infer<typeof insertBookmarkSchema>;
export type UpdateBookmark = z.infer<typeof updateBookmarkSchema>;

export type BookmarkTag = typeof bookmarkTags.$inferSelect;
export type InsertBookmarkTag = z.infer<typeof insertBookmarkTagSchema>;

// Admin schemas
export const insertAdminSchema = createCoercedInsertSchema(admin).pick({
  username: true,
  password: true,
  email: true,
});

export const updateAdminSchema = createCoercedInsertSchema(admin)
  .pick({
    password: true,
    email: true,
  })
  .partial();

// Admin types
export type Admin = typeof admin.$inferSelect;
export type InsertAdmin = z.infer<typeof insertAdminSchema>;
export type UpdateAdmin = z.infer<typeof updateAdminSchema>;

// 管理员申请表
export const adminApplications = pgTable(
  "admin_applications",
  {
    id: varchar("id", { length: 36 })
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    username: varchar("username", { length: 128 }).notNull().unique(),
    password: varchar("password", { length: 255 }).notNull(),
    email: varchar("email", { length: 255 }).notNull().unique(),
    reason: text("reason"),
    status: varchar("status", { length: 20 }).notNull().default("pending"),
    reviewedBy: varchar("reviewed_by", { length: 36 }).references(() => admin.id, { onDelete: "set null" }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewNote: text("review_note"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }),
  },
  (table) => ({
    statusIdx: index("admin_applications_status_idx").on(table.status),
    emailIdx: index("admin_applications_email_idx").on(table.email),
  })
);

// 操作日志表
export const auditLogs = pgTable(
  "audit_logs",
  {
    id: varchar("id", { length: 36 })
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: varchar("user_id", { length: 36 }).references(() => users.id, { onDelete: "set null" }),
    adminId: varchar("admin_id", { length: 36 }).references(() => admin.id, { onDelete: "set null" }),
    action: varchar("action", { length: 50 }).notNull(),
    resource: varchar("resource", { length: 50 }),
    resourceId: varchar("resource_id", { length: 36 }),
    ipAddress: varchar("ip_address", { length: 45 }),
    userAgent: text("user_agent"),
    details: text("details"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    actionIdx: index("audit_logs_action_idx").on(table.action),
    userIdIdx: index("audit_logs_user_id_idx").on(table.userId),
    adminIdIdx: index("audit_logs_admin_id_idx").on(table.adminId),
    createdAtIdx: index("audit_logs_created_at_idx").on(table.createdAt),
  })
);

// 网址健康状态表
export const bookmarkHealth = pgTable(
  "bookmark_health",
  {
    id: varchar("id", { length: 36 })
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    bookmarkId: varchar("bookmark_id", { length: 36 }).notNull().references(() => bookmarks.id, { onDelete: "cascade" }),
    status: varchar("status", { length: 20 }).notNull(),
    statusCode: integer("status_code"),
    lastCheckedAt: timestamp("last_checked_at", { withTimezone: true }),
    errorMessage: text("error_message"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    bookmarkIdIdx: index("bookmark_health_bookmark_id_idx").on(table.bookmarkId),
    statusIdx: index("bookmark_health_status_idx").on(table.status),
  })
);

// Admin Applications schemas
export const insertAdminApplicationSchema = createCoercedInsertSchema(adminApplications).pick({
  username: true,
  password: true,
  email: true,
  reason: true,
});

export const updateAdminApplicationSchema = createCoercedInsertSchema(adminApplications)
  .pick({
    status: true,
    reviewedBy: true,
    reviewedAt: true,
    reviewNote: true,
    updatedAt: true,
  })
  .partial();

// Admin Applications types
export type AdminApplication = typeof adminApplications.$inferSelect;
export type InsertAdminApplication = z.infer<typeof insertAdminApplicationSchema>;
export type UpdateAdminApplication = z.infer<typeof updateAdminApplicationSchema>;

// Audit Logs schemas
export const insertAuditLogSchema = createCoercedInsertSchema(auditLogs).pick({
  userId: true,
  adminId: true,
  action: true,
  resource: true,
  resourceId: true,
  ipAddress: true,
  userAgent: true,
  details: true,
});

// Audit Logs types
export type AuditLog = typeof auditLogs.$inferSelect;
export type InsertAuditLog = z.infer<typeof insertAuditLogSchema>;

// Bookmark Health schemas
export const insertBookmarkHealthSchema = createCoercedInsertSchema(bookmarkHealth).pick({
  bookmarkId: true,
  status: true,
  statusCode: true,
  lastCheckedAt: true,
  errorMessage: true,
});

export const updateBookmarkHealthSchema = createCoercedInsertSchema(bookmarkHealth)
  .pick({
    status: true,
    statusCode: true,
    lastCheckedAt: true,
    errorMessage: true,
  })
  .partial();

// Bookmark Health types
export type BookmarkHealth = typeof bookmarkHealth.$inferSelect;
export type InsertBookmarkHealth = z.infer<typeof insertBookmarkHealthSchema>;
export type UpdateBookmarkHealth = z.infer<typeof updateBookmarkHealthSchema>;

// 智能推荐任务表
export const smartRecommendations = pgTable(
  "smart_recommendations",
  {
    id: varchar("id", { length: 36 })
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: varchar("user_id", { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    bookmarkId: varchar("bookmark_id", { length: 36 })
      .notNull()
      .references(() => bookmarks.id, { onDelete: "cascade" }),
    bookmarkUrl: text("bookmark_url"), // 网址URL（用于限制检查）
    bookmarkTitle: text("bookmark_title"), // 网址标题
    bookmarkSubtitle: text("bookmark_subtitle"), // 网址副标题
    bookmarkNote: text("bookmark_note"), // 网址备注
    bookmarkGroupId: varchar("bookmark_group_id", { length: 36 }), // 分组ID
    bookmarkTagNames: text("bookmark_tag_names"), // 标签名称（逗号分隔）
    status: varchar("status", { length: 20 }).notNull().default("pending"), // pending, processing, completed, failed
    progress: integer("progress").notNull().default(0), // 0-100
    estimatedSeconds: integer("estimated_seconds").notNull().default(120), // 预估剩余秒数
    results: text("results"), // JSON格式的推荐结果
    errorMessage: text("error_message"), // 错误信息
    isMinimized: integer("is_minimized").notNull().default(0), // 是否最小化（0或1）
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (table) => ({
    userIdIdx: index("smart_recommendations_user_id_idx").on(table.userId),
    bookmarkIdIdx: index("smart_recommendations_bookmark_id_idx").on(table.bookmarkId),
    statusIdx: index("smart_recommendations_status_idx").on(table.status),
    userIdStatusIdx: index("smart_recommendations_user_status_idx").on(table.userId, table.status), // 用于查询用户正在进行的任务
  })
);

// 推荐结果详情表
export const recommendationResults = pgTable(
  "recommendation_results",
  {
    id: varchar("id", { length: 36 })
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    recommendationId: varchar("recommendation_id", { length: 36 })
      .notNull()
      .references(() => smartRecommendations.id, { onDelete: "cascade" }),
    url: text("url").notNull(), // 推荐网址
    title: varchar("title", { length: 255 }), // 推荐标题
    description: text("description"), // 推荐描述
    reason: varchar("reason", { length: 100 }), // 推荐理由
    isSaved: integer("is_saved").notNull().default(0), // 是否已保存（0或1）
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    recommendationIdIdx: index("recommendation_results_recommendation_id_idx").on(table.recommendationId),
  })
);

// 用户推荐限制表
export const recommendationLimits = pgTable(
  "recommendation_limits",
  {
    id: varchar("id", { length: 36 })
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    userId: varchar("user_id", { length: 36 })
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: "cascade" }),
    dailyCount: integer("daily_count").notNull().default(0), // 每日次数
    weeklyCount: integer("weekly_count").notNull().default(0), // 每周次数
    monthlyCount: integer("monthly_count").notNull().default(0), // 每月次数
    lastResetDate: timestamp("last_reset_date", { withTimezone: true }), // 上次日期重置时间
    lastResetWeek: timestamp("last_reset_week", { withTimezone: true }), // 上次周重置时间
    lastResetMonth: timestamp("last_reset_month", { withTimezone: true }), // 上次月重置时间
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }),
  },
  (table) => ({
    userIdIdx: index("recommendation_limits_user_id_idx").on(table.userId),
  })
);

// Smart Recommendations schemas
export const insertSmartRecommendationSchema = createCoercedInsertSchema(smartRecommendations).pick({
  userId: true,
  bookmarkId: true,
  status: true,
  progress: true,
  estimatedSeconds: true,
  results: true,
  errorMessage: true,
  isMinimized: true,
});

export const updateSmartRecommendationSchema = createCoercedInsertSchema(smartRecommendations)
  .pick({
    status: true,
    progress: true,
    estimatedSeconds: true,
    results: true,
    errorMessage: true,
    isMinimized: true,
    updatedAt: true,
    completedAt: true,
  })
  .partial();

// Smart Recommendations types
export type SmartRecommendation = typeof smartRecommendations.$inferSelect;
export type InsertSmartRecommendation = z.infer<typeof insertSmartRecommendationSchema>;
export type UpdateSmartRecommendation = z.infer<typeof updateSmartRecommendationSchema>;

// Recommendation Results schemas
export const insertRecommendationResultSchema = createCoercedInsertSchema(recommendationResults).pick({
  recommendationId: true,
  url: true,
  title: true,
  description: true,
  reason: true,
  isSaved: true,
});

export const updateRecommendationResultSchema = createCoercedInsertSchema(recommendationResults)
  .pick({
    isSaved: true,
  })
  .partial();

// Recommendation Results types
export type RecommendationResult = typeof recommendationResults.$inferSelect;
export type InsertRecommendationResult = z.infer<typeof insertRecommendationResultSchema>;
export type UpdateRecommendationResult = z.infer<typeof updateRecommendationResultSchema>;

// Recommendation Limits schemas
export const insertRecommendationLimitSchema = createCoercedInsertSchema(recommendationLimits).pick({
  userId: true,
  dailyCount: true,
  weeklyCount: true,
  monthlyCount: true,
});

export const updateRecommendationLimitSchema = createCoercedInsertSchema(recommendationLimits)
  .pick({
    dailyCount: true,
    weeklyCount: true,
    monthlyCount: true,
    lastResetDate: true,
    lastResetWeek: true,
    lastResetMonth: true,
    updatedAt: true,
  })
  .partial();

// Recommendation Limits types
export type RecommendationLimit = typeof recommendationLimits.$inferSelect;
export type InsertRecommendationLimit = z.infer<typeof insertRecommendationLimitSchema>;
export type UpdateRecommendationLimit = z.infer<typeof updateRecommendationLimitSchema>;
