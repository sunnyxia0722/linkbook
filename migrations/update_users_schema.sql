-- 更新用户表结构，使nickname和email必填且唯一
-- 注意：执行前请先备份数据库

-- 1. 为已有的nickname设置默认值（防止NOT NULL约束报错）
UPDATE users
SET nickname = CASE
  WHEN nickname IS NOT NULL AND nickname != '' THEN nickname
  WHEN username IS NOT NULL AND username != '' THEN username
  ELSE 'user_' || id::text
END
WHERE nickname IS NULL OR nickname = '';

-- 2. 为已有的email设置默认值
UPDATE users
SET email = CASE
  WHEN email IS NOT NULL AND email != '' THEN email
  ELSE username || '@temp.local'
END
WHERE email IS NULL OR email = '';

-- 3. 删除可能存在的重复数据（保留最早创建的）
DELETE FROM users a
WHERE id NOT IN (
  SELECT MIN(id)
  FROM users b
  WHERE COALESCE(b.nickname, '') = COALESCE(a.nickname, '')
  GROUP BY COALESCE(b.nickname, '')
);

DELETE FROM users a
WHERE id NOT IN (
  SELECT MIN(id)
  FROM users b
  WHERE COALESCE(b.email, '') = COALESCE(a.email, '')
  GROUP BY COALESCE(b.email, '')
);

-- 4. 添加NOT NULL和UNIQUE约束
ALTER TABLE users
  ALTER COLUMN nickname SET NOT NULL;

ALTER TABLE users
  ADD CONSTRAINT users_nickname_unique UNIQUE (nickname);

ALTER TABLE users
  ALTER COLUMN email SET NOT NULL;

-- 5. 为email添加UNIQUE约束（如果已存在则跳过）
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'users_email_unique'
  ) THEN
    ALTER TABLE users
      ADD CONSTRAINT users_email_unique UNIQUE (email);
  END IF;
END $$;
