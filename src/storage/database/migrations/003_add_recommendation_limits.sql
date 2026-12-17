-- 添加智能推荐限制相关表和字段
-- 执行日期: 2025-01-XX

-- 修改smart_recommendations表，添加更多限制信息
ALTER TABLE smart_recommendations
ADD COLUMN IF NOT EXISTS bookmark_url TEXT,
ADD COLUMN IF NOT EXISTS bookmark_title TEXT,
ADD COLUMN IF NOT EXISTS bookmark_subtitle TEXT,
ADD COLUMN IF NOT EXISTS bookmark_note TEXT,
ADD COLUMN IF NOT EXISTS bookmark_group_id VARCHAR(36),
ADD COLUMN IF NOT EXISTS bookmark_tag_names TEXT;

-- 创建推荐结果详情表
CREATE TABLE IF NOT EXISTS recommendation_results (
    id VARCHAR(36) PRIMARY KEY DEFAULT gen_random_uuid(),
    recommendation_id VARCHAR(36) NOT NULL REFERENCES smart_recommendations(id) ON DELETE CASCADE,
    url TEXT NOT NULL,
    title VARCHAR(255),
    description TEXT,
    reason VARCHAR(100),
    is_saved INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- 创建用户推荐限制表
CREATE TABLE IF NOT EXISTS recommendation_limits (
    id VARCHAR(36) PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id VARCHAR(36) NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    daily_count INTEGER DEFAULT 0,
    weekly_count INTEGER DEFAULT 0,
    monthly_count INTEGER DEFAULT 0,
    last_reset_date DATE,
    last_reset_week DATE,
    last_reset_month DATE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE
);

-- 创建索引
CREATE INDEX IF NOT EXISTS recommendation_results_recommendation_id_idx ON recommendation_results(recommendation_id);
CREATE INDEX IF NOT EXISTS recommendation_limits_user_id_idx ON recommendation_limits(user_id);

-- 添加注释
COMMENT ON TABLE recommendation_results IS '智能推荐结果详情表';
COMMENT ON TABLE recommendation_limits IS '用户智能推荐次数限制表';
