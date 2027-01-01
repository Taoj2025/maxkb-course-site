# MaxKB 课程站 · Changelog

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