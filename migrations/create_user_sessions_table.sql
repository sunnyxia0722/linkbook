-- 创建用户会话表（用于统计在线用户）
CREATE TABLE IF NOT EXISTS user_sessions (
  id VARCHAR(36) PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id VARCHAR(36) NOT NULL,
  last_activity_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  ip_address VARCHAR(45),
  user_agent TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_user_sessions_user_id FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 创建索引
CREATE INDEX IF NOT EXISTS user_sessions_user_id_idx ON user_sessions(user_id);
CREATE INDEX IF NOT EXISTS user_sessions_last_activity_idx ON user_sessions(last_activity_at);

-- 添加注释
COMMENT ON TABLE user_sessions IS '用户会话表，用于统计在线用户';
COMMENT ON COLUMN user_sessions.last_activity_at IS '最后活动时间，超过30分钟未活动视为离线';
COMMENT ON COLUMN user_sessions.ip_address IS '用户IP地址';
COMMENT ON COLUMN user_sessions.user_agent IS '用户浏览器信息';
