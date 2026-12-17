import { eq, desc } from "drizzle-orm";
import { getDb } from "@/lib/db.standalone";
import { admin, insertAdminSchema, updateAdminSchema } from "./shared/schema";
import type { Admin, InsertAdmin, UpdateAdmin } from "./shared/schema";
import * as bcrypt from "bcryptjs";

export class AdminManager {
  /**
   * 创建管理员账号
   */
  async createAdmin(data: InsertAdmin): Promise<Admin> {
    const db = await getDb();
    // 加密密码
    const hashedPassword = await bcrypt.hash(data.password, 10);
    const validated = insertAdminSchema.parse({
      ...data,
      password: hashedPassword,
    });
    const [adminUser] = await db.insert(admin).values(validated).returning();
    return adminUser;
  }

  /**
   * 根据ID获取管理员
   */
  async getAdminById(id: string): Promise<Admin | null> {
    const db = await getDb();
    const [adminUser] = await db.select().from(admin).where(eq(admin.id, id));
    return adminUser || null;
  }

  /**
   * 根据用户名获取管理员
   */
  async getAdminByUsername(username: string): Promise<Admin | null> {
    const db = await getDb();
    const [adminUser] = await db
      .select()
      .from(admin)
      .where(eq(admin.username, username));
    return adminUser || null;
  }

  /**
   * 验证管理员密码
   */
  async verifyAdmin(
    username: string,
    password: string
  ): Promise<Admin | null> {
    const adminUser = await this.getAdminByUsername(username);
    if (!adminUser) return null;

    const isValid = await bcrypt.compare(password, adminUser.password);
    return isValid ? adminUser : null;
  }

  /**
   * 更新管理员信息
   */
  async updateAdmin(id: string, data: UpdateAdmin): Promise<Admin | null> {
    const db = await getDb();

    // 如果更新密码，需要加密
    let updateData = { ...data, updatedAt: new Date() };
    if (data.password) {
      updateData.password = await bcrypt.hash(data.password, 10);
    }

    const validated = updateAdminSchema.parse(updateData);
    const [adminUser] = await db
      .update(admin)
      .set(validated)
      .where(eq(admin.id, id))
      .returning();
    return adminUser || null;
  }

  /**
   * 获取所有管理员（按创建时间倒序）
   */
  async getAllAdmins(): Promise<Admin[]> {
    const db = await getDb();
    return db.select().from(admin).orderBy(desc(admin.createdAt));
  }

  /**
   * 初始化默认管理员（如果不存在）
   */
  async initDefaultAdmin(): Promise<Admin | null> {
    const existingAdmin = await this.getAdminByUsername("admin");
    if (existingAdmin) return existingAdmin;

    // 创建默认管理员
    const defaultAdmin = await this.createAdmin({
      username: "admin",
      password: "123",
      email: "6014590@qq.com",
    });

    console.log("✓ 默认管理员账号已创建");
    console.log("  用户名: admin");
    console.log("  密码: 123");
    console.log("  邮箱: 6014590@qq.com");

    return defaultAdmin;
  }
}

export const adminManager = new AdminManager();
