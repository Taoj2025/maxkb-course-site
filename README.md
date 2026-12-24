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
- 📚 **60+ PPT 教学页** · **完整源码** · **5 大企业场景实战**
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

## 🔌 API 接口（Vercel Serverless）

| 端点 | 用途 |
|------|------|
| `GET /api/articles` | 文章列表 |
| `GET /api/article/:slug` | 单篇文章详情 |
| `GET /api/articles/featured` | 精选文章 |
| `POST /api/auth` | 管理员登录（JWT）|
| `GET /api/comments/:articleId` | 文章评论 |
| `GET /api/membership` | 会员信息 |
| `GET /api/admin-list` | 管理员列表 |
| `POST /api/save` | 文章保存 |
| `POST /api/upload` | 文件上传（OSS 签名）|
| `GET /api/dl-course` | **深度学习课程数据** |
| `GET /api/dl-course/chapters` | 9 章节详情 |
| `GET /api/dl-course/experiments` | 7 实验详情 |
| `GET /api/dl-course/projects` | 学生项目集 |
| `GET /api/dl-course/videos` | 抖音短视频 |
| `GET /api/dl-course/ppt` | 18 页 PPT |

---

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

# 2. 安装依赖
cd maxkb-course-site
npm install

# 3. 配置环境变量
cp .env.example .env
# 编辑 .env 填入数据库 / JWT / OSS 凭证

# 4. 数据库初始化
node scripts/migrate-articles.js

# 5. 启动开发服务器
npm run dev

# 6. 访问
open http://localhost:3000
```

---

## 📦 版本历史

| 版本 | 日期 | 主要变更 |
|------|------|---------|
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