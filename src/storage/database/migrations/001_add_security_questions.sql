-- 添加安全问题字段到users表
-- 执行日期: 2025-01-XX

ALTER TABLE users
ADD COLUMN IF NOT EXISTS security_question_1 VARCHAR(255),
ADD COLUMN IF NOT EXISTS security_answer_1 VARCHAR(255),
ADD COLUMN IF NOT EXISTS security_question_2 VARCHAR(255),
ADD COLUMN IF NOT EXISTS security_answer_2 VARCHAR(255),
ADD COLUMN IF NOT EXISTS security_question_3 VARCHAR(255),
ADD COLUMN IF NOT EXISTS security_answer_3 VARCHAR(255);

-- 添加注释
COMMENT ON COLUMN users.security_question_1 IS '第一个安全问题';
COMMENT ON COLUMN users.security_answer_1 IS '第一个安全问题答案（加密存储）';
COMMENT ON COLUMN users.security_question_2 IS '第二个安全问题';
COMMENT ON COLUMN users.security_answer_2 IS '第二个安全问题答案（加密存储）';
COMMENT ON COLUMN users.security_question_3 IS '第三个安全问题';
COMMENT ON COLUMN users.security_answer_3 IS '第三个安全问题答案（加密存储）';
