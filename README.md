# MaxKB FDE 教学网站

> 🎓 基于开源企业级智能体平台（MaxKB）的 FDE（Frontend Developer Engineer）实战教学课程
> 🎨 紫色 AI 科技风 · 9 章节 + 7 大实验 + 54 学时 · 可商用 · 开源教学

[![GitHub release](https://img.shields.io/github/v/release/Taoj2025/maxkb-course-site)](https://github.com/Taoj2025/maxkb-course-site/releases)
[![Deploy Status](https://img.shields.io/github/actions/workflow/status/Taoj2025/maxkb-course-site/deploy.yml)](https://github.com/Taoj2025/maxkb-course-site/actions)
[![License](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![Style](https://img.shields.io/badge/style-AI%20Tech-purple)](https://taotaoedu.ltd/)
[![Teacher](https://img.shields.io/badge/Teacher-小陶-orange)](https://taotaoedu.ltd/)

---

## 🌐 访问地址

| 渠道 | URL |
|------|-----|
| **正式域名** | https://taotaoedu.ltd/ |
| **备用线路（Vercel）** | https://v.taotaoedu.ltd/ |
| **GitHub Pages（旧跳板）** | https://taoj2025.github.io/maxkb-course-site/ （会 301 到正式域名） |
| **GitHub 仓库** | https://github.com/Taoj2025/maxkb-course-site |

---

## 🎯 课程特色

- 🎓 **9 章节系统教学**（AI 基础 → RAG → LangChain → Workflow → MCP → 深度学习）
- 🧪 **7 大实验**（验证性 → 综合性 → 设计性）
- ⏱️ **54 学时**（18 理论 + 36 实验）
- 🎨 **紫色 AI 科技风**视觉设计
- 📚 **60+ PPT 教学页** · **完整源码** · **5 大企业场景实战** · **6 大专题课**（深度学习 / 大语言模型 / 机器学习 / OpenClaw / WorkBuddy 办公 / 目标检测）
- 🔌 **Vercel Serverless Functions**（9 个 API 接口）
- 🛡️ **安全规范 8 条**（参数化 SQL + 输入校验 + Secret 不入代码）

---

## 📚 核心页面

| 页面 | URL | 说明 |
|------|-----|------|
| 首页 | `/` | 60+ PPT + 9 章节概览 |
| 课程大纲 | `/syllabus.html` | 完整 9 章课程结构 |
| **深度学习** | `/dl-course.html` | SKC5053 深度学习专业课 |
| **目标检测** | `/object-detection.html` | 30 篇 arXiv 论文精读 + 9 张原理架构图 |
| 最新前沿 | `/latest.html` | AI 热点实时聚合 |
| 客户案例 | `/cases.html` | FDE 实战案例 |
| 企业服务 | `/enterprise.html` | 企业级定制方案 |
| 讲师介绍 | `/about.html` | 教学团队 |
| 会员服务 | `/membership.html` | 3 档会员套餐 |
| 预约演示 | `/trial.html` | 企业内训 / 1v1 咨询 |
| 常见问题 | `/faq.html` | 购买与退订须知 |
| FDE 技能图谱 | `/fde-skills.html` | 能力矩阵与自评 |
| FDE 知识库 | `/fde-knowledge.html` | 6 大知识域 + 精选文章 |
| 招聘需求 | `/fde-jobs.html` | 岗位画像与技能要求 |
| 资源下载 | `/downloads/` | 教学资源 · 工具 · 案例 |
| **课程市场** | `/market.html` | 课程目录 · 筛选 · 下单 |
| **课程中心** | `/courses.html` | 全部课程 · 选课 · 进度 |
| **WorkBuddy 办公智能化** | `/learn.html?course=workbuddy-office` | 腾讯 AI 办公智能体 · 9 章 + 4 大实战场景 |
| **大语言模型专题** | `/learn.html?course=llm-fundamentals` | 原理 → 微调 → 部署 → 评测 · 9 章 + 10 张自绘图 |
| **OpenClaw 实战** | `/learn.html?course=openclaw-practice` | 自建 AI 助手 · Gateway 架构 + 渠道 + Skills + 安全 |
| **机器学习专题** | `/learn.html?course=machine-learning` | 数据 → 模型 → 评估 → 上线闭环 · 9 章 + 9 张自绘图 |
| **学习页** | `/learn.html` | 课时阅读器（图文并茂） |
| **我的课程** | `/student.html` | 已选课程 · 学习进度 |
| 订单支付 | `/pay.html` | 扫码付款 · 备注订单号 · 刷新状态 |
| 登录 / 改密 | `/login.html` `/password.html` | 学员账号 |
| AI 落地方案 | `/solutions.html` | 企业 AI 落地案例与需求登记 |
| 深度学习案例 | `/case-deep-learning.html` | 长尾单页案例 |
| **管理后台** | `/admin-login.html` | 订单 / 课程 / 内容 / 密码 / 设置 / 访问记录 / 媒体 |

---

## 🧩 站点外壳（全站统一模板）

15 个页面的导航、状态条、面包屑、页脚、吸底 CTA **不是各写各的**，
统一由 `scripts/shell.py` 一份模板生成，`scripts/sync-shell.py` 灌进每个页面。

> ⚠️ **不要手改各页面的导航和页脚** —— 改 `scripts/shell.py` 然后重跑脚本。
> 手改的部分会被下一次同步覆盖，或者更糟 —— 各页导航又对不上了。

```bash
# 改完 shell.py 后：生成 → 灌进 15 个页面 → 检查一致性
python scripts/sync-shell.py          # 写文件
python scripts/sync-shell.py --check  # 只检查（CI 用，有差异退出码 1）

# 统一各页面的分区样式（行内 style → .sec / .sec-wrap）
python scripts/normalize-sections.py

# 生成 Vercel 静态快照 + 全站布局体检
npm run build
python scripts/audit-layout.py        # 加 --shots 会输出截图到 .audit/
```

体检脚本会检查：横向溢出、裂图、JS 报错、资源 404、导航高度、
**重复 id**、**非法属性名**、**内层容器限宽**、**外壳区域份数**。
后四项是踩过坑才加的 —— 脚本重复执行会积出多份吸底 CTA，
`class="class="x""` 这种嵌套写法会让限宽规则静默失效。

脚本必须可重复执行（幂等）。改完跑两遍 `--check`，第二次应该是 0 改动。

---

## 📊 FDE 招聘数据实时刷新

`fde-jobs.html` 的内容不是写死的，都是从 `data/fde-jobs.json` 实时抓取。

```bash
# 本地跑一次看看（只打印不写文件）
python scripts/fde-daily/refresh_jobs.py --dry-run

# 正式跑（写到 data/fde-jobs.json）
python scripts/fde-daily/refresh_jobs.py

# 走内容机器人（抓取 → 提交 → 推送）
bash scripts/fde-daily/daily.sh jobs
```

**数据源**（都是公开、免登录的职位板接口）

| 源 | 覆盖 | 说明 |
|----|------|------|
| 智联招聘 | 国内 | 公开搜索结果，按 7 个关键词各取一页 |
| 腾讯招聘 | 国内 | 官方开放 API |
| Greenhouse | 海外 12 家 | Anthropic / Cloudflare / Stripe / Airbnb … |
| Ashby | 海外 12 家 | OpenAI / Notion / Linear / Ramp … |

> ⚠️ **Boss 直聘 / 拉勾没接**：两家都有强反爬（Boss 的搜索接口要签名 cookie，
> 拉勾是纯 JS 渲染），定时硬啃既拿不到数据也违反对方的使用条款。
> 国内改用智联聚合站 + 腾讯官方 API，链接点得开。

**上线机制**：`data/` 刻意不进 Vercel 静态快照（见 `scripts/build-vercel-site.sh`），
走 `vercel.json` 的 rewrites 实时转发源站。**服务器上的 JSON 一改，线上立刻变**，
不用重新构建、不用发版。服务器 cron 每 2 小时跑一次
（`17 */2 * * * ... daily.sh jobs`，错开热点任务的 `5 * * * *`）。

**安全闸**：单个源挂掉只少一个源；岗位总数少于 30 时整轮放弃、保留旧数据；
国内源全挂时沿用上一版国内数据并标记 `stale_domestic`。宁可显示旧数据，
也不让页面空掉。

**页面怎么用这份数据**：`fde-jobs.html` 里所有数字（岗位数、公司数、薪资分布、
远程比例、城市分布、技能聚类、数据源状态卡）都是从 JSON 渲染的，
没有写死的常量。页面每 5 分钟自动拉一次最新数据，`updated_at` 显示「几分钟前更新」。

---

## 🔌 API 接口

> ⚠️ 2027-01-01 更正：README 此前列的「Vercel Serverless Functions」是旧架构。
> 现在 **Vercel 上没有任何业务代码** —— 只有 `proxy.js`（Routing Middleware）
> 把 `/api/*` 转发回源站，真正的 API 由 `backend/`（Express + PostgreSQL）提供。

| 分组 | 端点 | 用途 |
|------|------|------|
| 账号 | `POST /api/auth/register` `login` `change-password` · `GET /api/auth/me` `password-history` | 注册 / 登录 / 改密（改密会作废旧 token）|
| 内容 | `GET /api/articles` `/api/articles/:slug` · `GET /api/chapters` | 文章与章节 |
| 课程 | `GET /api/courses` `/api/courses/:slug` · `GET /api/market/courses` `/api/market/meta` | 课程列表 / 详情 / 市场筛选 |
| 订单 | `POST /api/market/orders` · `/orders/:orderNo/pay` `/cancel` · `GET /api/market/orders` | 下单 / 发起支付 / 取消 / 我的订单 |
| 内容后台 | `GET/POST/PUT/DELETE /api/admin/content/**` | 课时增删改、排序、内容多形态保存、版本回滚 |
| 发布管理 | `GET/POST/PUT /api/admin/courses/manage/**` | 状态机流转 / 发布前检查 / 定时发布 / 历史审计 |
| 访问记录 | `POST /api/track` · `GET /api/admin/track/overview` `trend` `content` `users` `logs` | 埋点上报与后台看板 |
| 站点设置 | `GET /api/site/settings` · `PUT /api/site/settings` · `GET /api/site/health` | 联系方式 / SEO / 功能开关，全站即时生效 |
| 智能体 | `POST /api/chat/message` · `GET /api/chat/status` · `POST /api/chat/lead` | AI 问答（会员专属）/ 权限探测 / 留资 |
| 付费墙 | `GET /api/download/:id` · `GET /api/content/lesson/:lessonId` | 下载与课时正文，后端强制校验会员等级 |

## 🚀 技术栈

```
Frontend: 原生 HTML / CSS / JavaScript
Backend: Vercel Serverless Functions (Node.js)
Storage: articles.json (只读) + PostgreSQL (动态)
Auth: JWT HS256 + PBKDF2 密码哈希
Upload: 阿里云 OSS 签名 URL 直传
Deploy: GitHub Pages (前端) + Vercel (API) + GitHub Actions
Domain: maxkb-edu.com / taotaoedu.ltd
```

---

## 🔒 安全规范（硬约束）

按用户安全规范 8 条铁律（2026-09-19 启用）：

| # | 铁律 |
|---|------|
| 1 | **参数化 SQL** - 所有 DB 查询用 `$1, $2` 占位符 |
| 2 | **输入校验白名单** - 所有用户输入先校验 |
| 3 | **Secret 不入代码** - JWT_SECRET / DB 密码不进代码或前端 |
| 4 | **文件上传安全** - 后缀白名单 + MIME + 重命名 + 非执行目录 |
| 5 | **不新增公网端口** - 数据库/缓存不监听 0.0.0.0 |
| 6 | **OpenClaw Gateway 仅 127.0.0.1** |
| 7 | **改完跑 `openclaw security audit`** |
| 8 | **拒绝不安全代码** - 发现 SQLi/XSS/命令注入立即拒绝 |

---

## 🛠️ 本地开发

```bash
# 1. 克隆仓库
git clone https://github.com/Taoj2025/maxkb-course-site.git

# 2. 前端：零构建，本地起个静态服务器即可
cd maxkb-course-site
npx serve .          # 或 python -m http.server 8080

# 3. 后端（另开一个目录）
cd backend
npm install
cp .env.example .env        # 填 PG 连接 / JWT_SECRET / MINIMAX_API_KEY
npm run db:schema           # 建表（其余 schema 见 package.json 的 db:schema:* ）
npm run db:seed             # 种子数据
npm run init:admin          # 建管理员（必须给 ADMIN_DEFAULT_PASSWORD 环境变量）
npm run dev                 # 监听 3001

# 4. 全站外壳同步（改了 scripts/shell.py 之后）
python scripts/sync-shell.py          # 写文件
python scripts/sync-shell.py --check  # 只检查（CI 用，有差异退出码 1）
```

---

## 📦 版本历史

| 版本 | 日期 | 主要变更 |
|------|------|---------|
| **v3.5.0** | 2027-01-01 | 新增《WorkBuddy 办公智能化》专题课：9 章正文 + 4 大实战场景，配套封面图、标签、媒体位与部署链路 |
| **v3.4.0** | 2027-01-01 | 商业化平台化：课程市场 / 订单 / 学习端 / 内容后台 / 发布管理 / 访问记录 / 站点设置 / 智能体会员门禁；本轮另修 6 项线上问题（公开的管理员明文口令、模拟支付可 0 元开通、7 组 schema 缺席部署链路、定时发布无 cron、chat 会话越权读取、外壳模板落后于页面）|
| **v3.3.0** | 2026-10-30 | FDE 招聘数据实时刷新：多源公开职位板 API + 页面全动态渲染 |
| **v3.2.0** | 2026-10-30 | 全站商业化改版：统一外壳模板 + 分区节奏 + 转化组件 + 布局体检脚本 |
| **v3.1.1** | 2026-09-19 | 清理院校标识字段（用户硬约束）|
| v3.1.0 | 2026-09-19 | 深度学习课程接口（dl-course.html + 6 个 API）|
| v3.0.0 | 2026-09-19 | GitHub Release workflow + 远程服务器自动部署 |
| v2.0.0 | 2026-09-11 | 商业化大版本（Node.js + Express + PostgreSQL）|
| v1.0.0 | 2026-07-27 | FDE 教学站首发 |

[完整 Release Notes](https://github.com/Taoj2025/maxkb-course-site/releases)

---

## 🎬 相关链接

- 🎓 **教学站点**：https://taotaoedu.ltd/
- 📺 **抖音/视频号**：搜索「小陶」
- ✉️ **联系邮箱**：可通过 GitHub Issues 联系

---

## 📄 许可证

本项目采用 MIT 许可证（教学使用 · 可商用 · 需保留原作者署名）。

---

*由 [小陶老师](https://taotaoedu.ltd/) 主导开发 · MaxKB 课程站开发团队*