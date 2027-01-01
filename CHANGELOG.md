# MaxKB 课程站 · Changelog

## [v3.6.0] - 2027-01-02 - 新增大语言模型 / 机器学习 / OpenClaw 三门专题 + 课程后台编辑补齐

### Added
- 📈 **《机器学习专题》**（`machine-learning`，¥299 / 标准会员起）
  - 9 章 + 9 张自绘原理图：泛化与三类范式 → 数据切分与特征泄漏 → 线性模型与正则化 →
    树模型与 GBDT（XGBoost / LightGBM / CatBoost）→ 概率视角（似然 / 贝叶斯）→
    神经网络训练闭环与四件防过拟合装备 → 无监督三件套 → 交叉验证与业务成本导向的指标 →
    特征库、在线服务与漂移监控
  - **公开资料完善**：正文引用 scikit-learn、XGBoost / LightGBM / CatBoost、d2l-zh、
    PyTorch Lightning、MLflow、Feast、Evidently、SHAP、Optuna 等经核对的公开仓库，
    以及 Gitee 上的中文教程（动手学数据分析 / 李宏毅机器学习 / 南瓜书 / 集成学习 / 数据挖掘组队学习）
  - 配图脚本 `scripts/make-ml-diagrams.py`（9 张）+ 封面 `assets/images/courses/ml.jpg`
- 🧠 **《大语言模型专题》**（`llm-fundamentals`，¥299 / 标准会员起）
  - 9 章 + 10 张自绘原理图：语言模型（下一个词的概率）→ 分词与成本 → Transformer 架构
    解剖与注意力手算 → 预训练与缩放定律 → 后训练三件套（SFT / LoRA / 偏好对齐）→
    开源中文模型生态 → 推理部署（量化 / KV Cache / 引擎选型）→ 上下文工程与 RAG →
    评测与安全
  - **公开资料完善**：正文引用 GitHub 上 20+ 个经核对的开源仓库
    （nanoGPT / llm.c / transformers / peft / vLLM / llama.cpp / MLX / lm-evaluation-harness /
    Qwen3 / DeepSeek-V3 / GLM-4 / MiniCPM / InternLM / Yi 等，许可逐条标注），
    以及 Gitee 上国内可访问的中文教程（Happy-LLM / so-large-lm / self-llm / 动手学大模型 / llm-course）
  - 配图脚本 `scripts/make-llm-diagrams.py`（10 张，matplotlib，与既有配图同一套版式）
- 🦞 **《OpenClaw 实战》**（`openclaw-practice`，¥299 / 标准会员起）
  - 9 章 + 9 张自绘架构图：Gateway 架构与三条设计主张 → 安装与初始化 →
    openclaw.json 配置与模型选型 → 渠道接入与配对 → Skills 技能包（SKILL.md 结构 +
    七级加载优先级）→ 插件与钩子 → 工作区与记忆分层 → 定时任务与子智能体 →
    三层安全模型与六条红线
  - 内容依据官方仓库 `openclaw/openclaw`（MIT）与 docs.openclaw.ai 于 2027-01-02 逐条核对
  - 配图脚本 `scripts/make-openclaw-diagrams.py`（9 张）
- 🎨 两门新课封面（`assets/images/courses/llm.jpg`、`openclaw.jpg`），
  `backend/scripts/gen_course_covers.py` 新增 token 流与网关两种 motif
- 🗺 `scripts/build-sitemap.py`：sitemap 改为脚本生成 —— 41 条 → 124 条
  （98 篇文章全部收录 + 5 个专题课预览页 + learn.html），lastmod 跟随 git 改动时间，
  后台私有页（admin*）不再进 sitemap
- 🛠 课程后台补齐「各种内容都能编辑」：
  - 课时可**删除 / 上下移动 / 上架下架**（后端接口本来就有，界面没有入口）
  - 练习类型可填**交付物清单**；测验类型可填**结构化题目 JSON**；
    代码类型可填**文件名**；附件对**全部内容形态**开放
  - 课时可填**时长文案**与**附件是否允许下载**
  - 课程标签（市场筛选用）可在后台编辑
  - 课程中心对管理员显示「🛠 内容管理」入口；会员后台首页加了后台导航

### Fixed
- 🔴 **课程中心 / 课程市场「已选课」筛选一用就报错**：`ORDER BY` 被拼在过滤条件之前，
  最终 SQL 变成 `ORDER BY c.sort_order ASC AND EXISTS (...)`，
  PostgreSQL 报 `syntax error at or near "AND"`，页面显示「加载失败」。
  两处（`backend/routes/courses.js`、`backend/routes/market.js`）都已改为过滤条件并入 WHERE
- 🔴 **后台保存「练习 / 实验」课时后，学员端正文变空**：后端保存时把 `content_body` 置空，
  学员端只渲染 `content_body` → 学员看到「该课时内容还在编写中…」。现在正文与
  `instructions` 同源保留，学员端两边都能兜底
- 🔴 **后台填的代码仓库地址在学员端不显示**：后端存 `repo_url`、学员端读 `repoUrl`。
  现在学员端两个字段名都认
- 🟠 **课程中心内容编辑器的 5 个能力缺口**：删除课时、课时排序、上下架、
  测验结构化题目、练习交付物 —— 后端接口一直有，界面没有入口
- 🟠 **题面提示与实际不符**：测验页写着「也可在下方 JSON 中配置结构化题目」，
  但界面里根本没有 JSON 字段
- 🟡 sitemap 只收录 20 篇文章（实际已发布 98 篇）、lastmod 停在 2026-12-31、
  还把后台私有页 admin.html 列了进去
- 🟡 全站静态文案没跟上课程矩阵：首页课程市场入口、课程中心简介与 FAQ、
  会员权益表、关于页课程矩阵、课程大纲扩展专题，均未包含新开的两门课

- ⚠️ **Vercel 备用线暂缓**：当天 Vercel Hobby 的日部署配额（100 次/天，团队共用）已被
  内容机器人的自动部署打满，CLI 部署报 `api-deployments-free-per-day`。
  源站主线（taotaoedu.ltd）已全部更新；Vercel 线等配额重置后跑一次
  `vercel --prod` + `npm run deploy:alias` 即可补齐（详见 VERCEL-DEPLOY.md）

---
## [v3.5.0] - 2027-01-01 - 新增《WorkBuddy 办公智能化》专题课

### Added
- 💼 **《WorkBuddy 办公智能化》**（`workbuddy-office`，¥299 / 标准会员起）
  - 腾讯 WorkBuddy 是「全场景职场 AI 智能体桌面工作台」：一句话下达任务，
    AI 自主规划并执行，交付可验收成果（文档 / 表格 / PPT / 报告）
  - **9 章 + 10600 字正文**：产品定位 → 工作台上手与四种模式 → 自主多步执行与
    提示词四要件 → 多模态交付 → 技能中心沉淀 Skill → 连接器与资料库 →
    定时任务自动化 → 企业级安全与托管智能体 → 4 大实战场景
  - **4 大实战场景**：周报汇报自动化 / 售前方案 / 招聘筛选 / 经营数据分析，
    每个都给需求、做法与验收指标；附 10 条通用避坑清单
  - 7 个市场标签、课程统计、封面图与介绍视频位
- 🎨 封面图 `assets/images/courses/workbuddy.jpg`（新增办公文档流转 motif，
  `gen_course_covers.py` 的输出目录改为可用 `COURSE_COVER_OUT` 覆盖，
  本地与服务器都能生成）
- 🔗 导航「专题模块」与页脚「专题与资源」新增入口，落点为学习页课程预览
  （`learn.html?course=workbuddy-office`）—— 游客看到目录与解锁入口
- 🗄️ `db/seed:workbuddy` 纳入 `prod-deploy.sh`（数据缺失时才灌，
  不覆盖后台改过的内容）

### Fixed
- 🐛 播种 SQL 两处踩坑（都写进了注释）：
  - PostgreSQL 的 VALUES 列表**最后一行不能带尾逗号**，带了报
    `syntax error at or near ")"`
  - 普通 `JOIN (VALUES ...) AS v(cols)` 在 PostgreSQL 里是语法错误
    （报 `syntax error at or near "WHERE"`），`CROSS JOIN` 能过但那是笛卡尔积，
    会让 `ON CONFLICT DO UPDATE` 撞上 "cannot affect row a second time"。
    最终形态：带列名的 VALUES 放进 CTE，再用普通 JOIN 按 sort_order 一一对上

---

## [v3.4.0] - 2027-01-01 - 商业化平台化 🎉

### Added
- 🛒 **课程市场**（`market.html`）：课程目录、筛选、下单
- 🎓 **课程中心 / 学习端**（`courses.html` / `learn.html` / `student.html`）：
  选课、课时阅读器（图文并茂）、学习进度
- 🛠️ **内容后台**（`admin-content.html`）：课时增删改、六种内容形态、版本快照与回滚
- 📅 **发布管理**（`admin-courses-manage`）：状态机 / 发布前检查 / 定时发布 / 历史审计
- 📊 **访问记录**（`admin-track.html`）：埋点上报、后台看板、留资与明细导出
- ⚙️ **站点设置中心**（`admin-settings.html`）：联系方式 / SEO / 功能开关，
  改一次全站即时生效（后端注入 AI 的 system prompt，无需重新部署）
- 🔐 **智能体会员门禁**（`backend/middleware/chat-member.js`）：
  智能体成为会员专属功能，管理员豁免、故障时 fail-closed
- 🎬 **课程媒体**（`admin-media.html`）：介绍视频解析、课时插图
- 🔑 **修改密码**（`password.html` + `admin-password.html`）：
  本人改密 / 管理员重置 / 全站审计

### Fixed
- 🔴 **管理员明文口令公开在生产站**：`admin-login.html` 是公网可直接下载的静态文件，
  上面印着管理员邮箱与明文口令，还有一个「一键填入」按钮。同一口令还硬编码在
  `init-admin.js` 的兜底和 7 个测试脚本里。已移除全部硬编码、生产口令已轮换、
  已签发的管理员 token 全部作废（`token_version + 1`）
- 🔴 **模拟支付可 0 元开通付费课**：`/api/market/orders/:orderNo/pay` 原先直接
  `UPDATE status='paid'` 并当场开通课程。改为只返回线下收款指引，
  订单保持 pending；真正开通走管理员核对到账（`/api/admin/orders/:orderNo/confirm`）
- 🔴 **7 组 schema 不在自动部署链路上**：市场 / 课时内容 / 发布管理 / 访问记录 /
  密码 / 站点设置 / 课程媒体 —— 新机器部署或重建库后会静默缺表。已全部纳入
  `prod-deploy.sh`
- 🟠 **定时发布没有 cron**：管理员排了定时发布，状态会一直卡在「定时中」。
  已由 `prod-deploy.sh` 自动维护 `/etc/cron.d/maxkb-publish-schedule`（每 5 分钟）
- 🟠 **智能体会话越权读取**：`/api/chat/sessions` `/sessions/:id/messages` `/memories`
  只信任客户端传来的 `visitorId` —— 任何付费会员都能读别人的会话、删别人的长期记忆。
  归属权改为以登录身份为准
- 🔴 **智能体挂件对所有人 401**：`chatApi()` 没带 Authorization 头，
  而 `/api/chat/message` 是会员专属 —— 挂件等于坏的
- 🔴 **外壳模板落后于页面**：`shell.py` 的导航少了「课程市场 / 课程中心 / AI 落地方案」，
  `SKIP` 只跳过了 1 个后台页，`PAGE_TITLE` 少 18 项，页脚微信号还是旧值。
  跑一次 `sync-shell.py` 会抹掉三个导航项、并往 16 个不该有外壳的页面强插
  导航 + 页脚 + 吸底 CTA。已全部修正
- 🟡 **Markdown 渲染器复制三份且已分叉**：智能体挂件 / 后台预览 / 学习页各一份，
  占位符哨兵不一致，智能体那份还缺图片和表格支持（AI 回复放不出图和表），
  引用块从未生效过（`>` 先被转义成 `&gt;`，正则永远匹配不上）。
  收成 `assets/js/markdown.js` 一份，三处共用
- 🟡 **三个文件含裸控制字节**：裸 NUL / 0x01 让 `grep` 把它们当二进制跳过 ——
  全仓搜索、审计脚本会静默漏掉。改为转义序列 `\u0000`，磁盘上不再有裸字节
- 🟡 **留资接口无限流**：公开端点可被脚本刷出成堆垃圾留资。已加每 IP 每分钟 5 条
- 🟡 **登录入口指错页**：状态条里的「👤 登录 / 注册」指向会员价格页，已改到真正的登录页
- 🟡 **「我的课程」会失联**：它只出现在 3 个新页面的手写导航里，
  那 3 页迁到统一外壳后会全站失联。已收进外壳，登录后才显示
- 🟡 **埋点只覆盖 3/34 页**：营销页与交易页全无埋点，后台看板看不到全站流量。
  已由外壳统一挂载（22/34）

### Changed
- 🎨 语义色与品牌渐变端点令牌化（`--danger` / `--success` / `--warning` /
  `--orange` / `--indigo-deep` …），色值不变
- 📄 README 与本文件同步到当前版本（此前停在 2026-10-30 的 v3.3.0）

---

## [Unreleased]

### Added
- ✨ **GitHub Release Workflow**（`.github/workflows/release.yml`）
  - 自动创建 GitHub Release（带变更日志）
  - 推送到远程服务器 119.91.234.159:2222
  - Server酱微信通知
  - 继承现有 `deploy-backend.yml` 配置
- ✨ **CHANGELOG.md** · 变更日志沉淀

### Workflow
- ✅ 复用 `deploy-backend.yml`（硬编码 IP 119.91.234.159）
- ✅ 复用 `deploy.yml`（GitHub Pages 自动部署）
- ✅ 新增 `release.yml`（tag 触发的 Release 流程）

---

## [v2.0.0] - 2026-09-11 - 商业化大版本 🎉

### Added
- ✨ 后端：Node.js + Express + PostgreSQL（9 张表 · bcrypt + JWT · 限流）
- ✨ 前端：6 大 SaaS 组件（信任条 / 数据大字报 / Logo 墙 / 证言 / 对比表 / FAQ / CTA）
- ✨ 新增 4 商业化页面：客户案例 (`cases.html`) / 企业服务 (`enterprise.html`) / 讲师介绍 (`about.html`) / 预约演示
- ✨ 资源下载：基于 `/api/download/:slug` 真实鉴权 + 流式代理
- ✨ 部署：Docker Compose + Nginx 反代 + Let's Encrypt + GitHub Actions 自动部署

### Security
- 🔒 trust proxy + Helmet + bcrypt(10) + JWT 7d + 限流 + CORS 白名单

### Changed
- 🔧 域名切换：maxkb-edu.com → taotaoedu.ltd
- 🔧 全站去除真名"陶建敏"，统一称呼"小陶老师"

---

## [v1.0.0] - 2026-07-27 - FDE 教学站首发

### Added
- ✨ 完整 8 章节课程体系
- ✨ 紫色 AI 科技风首页
- ✨ 管理员后台（JWT 鉴权）
- ✨ articles.json 14 篇文章
- ✨ GitHub Actions deploy.yml（GitHub Pages 自动部署）
- ✨ 自定义域名 maxkb-edu.com

### Core Tech Stack
- Frontend：原生 HTML/CSS/JS（轻量）
- Storage：articles.json（只读）+ PostgreSQL（动态）
- Auth：JWT HS256 + PBKDF2
- Deploy：GitHub Pages + Vercel Functions（API 层）

---

## 格式保护铁律（重要！）

按事实红线⑯ + 第⑱条主动授权 + 第⑲条诚实标注：

| 文件 | 状态 | 处理方式 |
|------|------|---------|
| `articles.json` | 🔒 **只读** | AI 仅做辅助打磨，不覆盖 |
| `admin.html` | 🔒 **只读** | AI 仅做辅助打磨，不覆盖 |
| `index.html` | ⚠️ 谨慎 | 仅追加功能，不破坏现有结构 |
| `*.md`（articles/） | ✅ 可改 | 教学场景增量内容 |
| `*.html`（业务页） | ✅ 可改 | 业务场景增量内容 |
| `.github/workflows/*` | ✅ 可改 | 工作流持续演进 |

升级路径：**新增文件 + 修改文件清单**（不覆盖保护文件）。

---

## 工作流架构

```
main 分支
  ├─ push 触发 deploy.yml → GitHub Pages 自动部署
  ├─ push (backend/**) 触发 deploy-backend.yml → 远程服务器部署
  └─ tag v*.*.* 触发 release.yml → GitHub Release + 远程同步
```

---

*Changelog 版本：v2.0.0+ · 启用：2026-09-19 · 状态：与 GitHub Releases 自动同步*
*生成工具：小Q（AI 协作整理） · 底本：格式保护铁律 + 主动授权⑱*