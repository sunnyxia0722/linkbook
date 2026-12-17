-- 创建删除历史表
CREATE TABLE IF NOT EXISTS deletion_history (
  id VARCHAR(36) PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id VARCHAR(36) NOT NULL,
  deletion_type VARCHAR(20) NOT NULL, -- bookmark单个网址, group分组, tag标签
  source_name VARCHAR(128), -- 分组名或标签名
  bookmark_data TEXT, -- JSON格式的网址列表数据（包含完整信息和标签）
  deleted_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_deletion_history_user_id FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 创建索引
CREATE INDEX IF NOT EXISTS deletion_history_user_id_idx ON deletion_history(user_id);
CREATE INDEX IF NOT EXISTS deletion_history_deleted_at_idx ON deletion_history(deleted_at);

-- 添加注释
COMMENT ON TABLE deletion_history IS '删除历史表，记录删除的网址、分组、标签信息，支持恢复功能';
COMMENT ON COLUMN deletion_history.deletion_type IS '删除类型：bookmark单个网址, group分组, tag标签';
COMMENT ON COLUMN deletion_history.source_name IS '源名称：删除分组时为分组名，删除标签时为标签名，单个网址删除时为null';
COMMENT ON COLUMN deletion_history.bookmark_data IS 'JSON格式的网址列表数据，包含网址完整信息和标签关联';
