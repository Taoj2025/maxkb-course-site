-- ==========================================================
-- 站点设置 · Schema（2027-01-01）
--
-- 需求：小陶老师「完善好网站后台管理能力」
--
-- 核心问题：站点联系方式、站点信息、SEO 配置目前**硬编码在 23 个页面里**。
-- 每次改动要改 23 处 → 极易漏改，且无法集中管理。
--
-- 方案：
--   site_settings  单行表（key-value + 分组），存站点级配置
--   前端统一从 /api/site/settings 读取并渲染
--   后台可改，改完即时生效（无需改代码、无需重新部署）
-- ==========================================================

CREATE TABLE IF NOT EXISTS site_settings (
    key         TEXT PRIMARY KEY,
    value       TEXT NOT NULL DEFAULT '',
    -- 分组：contact 联系方式 / site 站点信息 / seo SEO / social 社交 / footer 页脚 / feature 功能开关
    group_name  TEXT NOT NULL DEFAULT 'site',
    label       TEXT,                              -- 后台显示名
    -- 值类型：text / textarea / number / boolean / url / email / select
    value_type  TEXT NOT NULL DEFAULT 'text',
    -- select 类型的可选项（JSON 数组）
    options     JSONB,
    -- 说明（后台提示）
    description TEXT,
    -- 是否在前端公开读取（false = 仅后台可见，如内部开关）
    is_public   BOOLEAN NOT NULL DEFAULT TRUE,
    -- 排序
    sort_order  INTEGER NOT NULL DEFAULT 0,
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_by  TEXT
);

CREATE INDEX IF NOT EXISTS idx_site_settings_group ON site_settings(group_name, sort_order);

DROP TRIGGER IF EXISTS site_settings_updated_at ON site_settings;
CREATE TRIGGER site_settings_updated_at BEFORE UPDATE ON site_settings
  FOR EACH ROW EXECUTE FUNCTION trg_set_updated_at();

-- ---------- 初始默认值（幂等） ----------
INSERT INTO site_settings (key, value, group_name, label, value_type, description, sort_order, is_public)
VALUES
  ('contact_wechat',    'TJMtaotao',        'contact', '微信号',            'text',   '学员与商务联系用的微信号', 10, TRUE),
  ('contact_email',     '2949465671@qq.com', 'contact', '联系邮箱',           'email',  '公开联系邮箱',             20, TRUE),
  ('contact_qq',        '',                 'contact', 'QQ 号',             'text',   '选填',                       30, TRUE),
  ('contact_note',      '工作日 9:00-21:00 必回', 'contact', '联系说明',     'textarea','显示在联系区块下方',       40, TRUE),

  ('site_name',         'MaxKB · FDE 教学', 'site',    '站点名称',           'text',   '页脚与浏览器标题',           10, TRUE),
  ('site_slogan',       '企业级 AI 落地，从这里开始', 'site', '站点标语',     'text',   '一句话定位',                 20, TRUE),
  ('site_description',  '基于 MaxKB 的企业级 AI 落地教学：RAG / Agent / Workflow / MCP 全栈实操，配套深度学习与目标检测专题。',
                          'site',    '站点描述',           'textarea','用于 SEO description',      30, TRUE),
  ('site_keywords',     'MaxKB课程,企业AI落地,RAG,LangChain,Workflow,MCP,深度学习,目标检测,PyTorch',
                          'site',    '站点关键词',         'text',   '逗号分隔，用于 SEO',         40, TRUE),
  ('site_icp',          '',                 'site',    'ICP 备案号',         'text',   '选填，页脚显示',             50, TRUE),
  ('site_copyright',    '© 2026 MaxKB FDE 教学 · 小陶老师', 'site', '版权声明', 'text', '页脚版权行',                60, TRUE),

  ('social_github',     'https://github.com/Taoj2025', 'social', 'GitHub 主页',  'url',  '选填',  10, TRUE),
  ('social_wechat_qr',  'assets/images/payment-qr.png', 'social', '微信二维码图片', 'text', '用于页脚二维码', 20, TRUE),

  ('feature_registration', 'true',          'feature', '开放注册',           'boolean','关闭后仅管理员可创建账号', 10, TRUE),
  ('feature_articles',     'true',          'feature', '显示文章模块',       'boolean','控制文章相关区块',         20, TRUE),
  ('feature_chat',         'true',          'feature', '显示智能体咨询入口', 'boolean','控制右下角聊天组件',       30, TRUE),
  ('feature_membership',   'true',          'feature', '显示会员页',         'boolean','控制会员页访问',           40, TRUE)
ON CONFLICT (key) DO UPDATE SET
  label = EXCLUDED.label,
  group_name = EXCLUDED.group_name,
  value_type = EXCLUDED.value_type,
  description = EXCLUDED.description,
  options = EXCLUDED.options,
  sort_order = EXCLUDED.sort_order,
  is_public = EXCLUDED.is_public;
