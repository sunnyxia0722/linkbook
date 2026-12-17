-- 创建智能推荐任务表
-- 执行日期: 2025-01-XX

CREATE TABLE IF NOT EXISTS smart_recommendations (
    id VARCHAR(36) PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    bookmark_id VARCHAR(36) NOT NULL REFERENCES bookmarks(id) ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    progress INTEGER NOT NULL DEFAULT 0,
    estimated_seconds INTEGER NOT NULL DEFAULT 120,
    results TEXT,
    error_message TEXT,
    is_minimized INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE
);

-- 创建索引
CREATE INDEX IF NOT EXISTS smart_recommendations_user_id_idx ON smart_recommendations(user_id);
CREATE INDEX IF NOT EXISTS smart_recommendations_bookmark_id_idx ON smart_recommendations(bookmark_id);
CREATE INDEX IF NOT EXISTS smart_recommendations_status_idx ON smart_recommendations(status);
CREATE INDEX IF NOT EXISTS smart_recommendations_user_status_idx ON smart_recommendations(user_id, status);

-- 添加注释
COMMENT ON TABLE smart_recommendations IS '智能推荐任务表';
COMMENT ON COLUMN smart_recommendations.id IS '任务ID';
COMMENT ON COLUMN smart_recommendations.user_id IS '用户ID';
COMMENT ON COLUMN smart_recommendations.bookmark_id IS '源网址ID';
COMMENT ON COLUMN smart_recommendations.status IS '状态: pending, processing, completed, failed';
COMMENT ON COLUMN smart_recommendations.progress IS '进度 0-100';
COMMENT ON COLUMN smart_recommendations.estimated_seconds IS '预估剩余秒数';
COMMENT ON COLUMN smart_recommendations.results IS 'JSON格式的推荐结果';
COMMENT ON COLUMN smart_recommendations.error_message IS '错误信息';
COMMENT ON COLUMN smart_recommendations.is_minimized IS '是否最小化（0或1）';
COMMENT ON COLUMN smart_recommendations.created_at IS '创建时间';
COMMENT ON COLUMN smart_recommendations.updated_at IS '更新时间';
COMMENT ON COLUMN smart_recommendations.completed_at IS '完成时间';
