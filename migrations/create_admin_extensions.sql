-- 管理员申请表
CREATE TABLE IF NOT EXISTS admin_applications (
  id VARCHAR(36) PRIMARY KEY DEFAULT gen_random_uuid(),
  username VARCHAR(128) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  reason TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'pending',
  reviewed_by VARCHAR(36) REFERENCES admin(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMP WITH TIME ZONE,
  review_note TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX IF NOT EXISTS admin_applications_status_idx ON admin_applications(status);
CREATE INDEX IF NOT EXISTS admin_applications_email_idx ON admin_applications(email);

-- 操作日志表
CREATE TABLE IF NOT EXISTS audit_logs (
  id VARCHAR(36) PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
  admin_id VARCHAR(36) REFERENCES admin(id) ON DELETE SET NULL,
  action VARCHAR(50) NOT NULL,
  resource VARCHAR(50),
  resource_id VARCHAR(36),
  ip_address VARCHAR(45),
  user_agent TEXT,
  details TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS audit_logs_action_idx ON audit_logs(action);
CREATE INDEX IF NOT EXISTS audit_logs_user_id_idx ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS audit_logs_admin_id_idx ON audit_logs(admin_id);
CREATE INDEX IF NOT EXISTS audit_logs_created_at_idx ON audit_logs(created_at);

-- 网址健康状态表
CREATE TABLE IF NOT EXISTS bookmark_health (
  id VARCHAR(36) PRIMARY KEY DEFAULT gen_random_uuid(),
  bookmark_id VARCHAR(36) NOT NULL REFERENCES bookmarks(id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL,
  status_code INTEGER,
  last_checked_at TIMESTAMP WITH TIME ZONE,
  error_message TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS bookmark_health_bookmark_id_idx ON bookmark_health(bookmark_id);
CREATE INDEX IF NOT EXISTS bookmark_health_status_idx ON bookmark_health(status);

-- 添加备注
COMMENT ON TABLE admin_applications IS '管理员申请表';
COMMENT ON TABLE audit_logs IS '操作审计日志表';
COMMENT ON TABLE bookmark_health IS '网址健康状态表';
