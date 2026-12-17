-- 创建管理员表
CREATE TABLE IF NOT EXISTS admin (
  id VARCHAR(36) PRIMARY KEY DEFAULT gen_random_uuid(),
  username VARCHAR(128) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE
);

-- 创建索引
CREATE INDEX IF NOT EXISTS admin_username_idx ON admin(username);

-- 插入初始管理员账号
-- 密码: 123 (使用bcrypt加密)
-- 生成命令: await bcrypt.hash('123', 10)
INSERT INTO admin (id, username, password, email, created_at)
VALUES (
  'admin-001',
  'admin',
  '$2b$10$n8LfApQYBzqyabb/oLBZNe8nxIgVFYq7MXXkXsDTLtWuO04CVKyjq',
  '6014590@qq.com',
  NOW()
)
ON CONFLICT (username) DO NOTHING;

COMMENT ON TABLE admin IS '管理员表';
COMMENT ON COLUMN admin.username IS '管理员用户名';
COMMENT ON COLUMN admin.password IS '密码（bcrypt加密）';
COMMENT ON COLUMN admin.email IS '管理员邮箱';
