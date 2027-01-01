-- ===========================================================
-- OpenClaw 实战 · 课程种子 · 2027-01-02
--
-- OpenClaw（github.com/openclaw/openclaw，MIT）是跑在你自己机器上的
-- 开源 AI 助手：状态、记忆、凭据都在本机，模型与 agent harness 都是插件，
-- 通过 Gateway 接入微信 / 飞书 / QQ / Telegram / Slack 等 20+ 渠道。
--
-- 本文件包含：课程本体 + 9 章课时 + 9 份课时正文 + 标签 + 统计 + 媒体位 + 配图。
--
-- ⚠️ 幂等：与其它课程种子同一套约定（课时 ON CONFLICT DO NOTHING + 去重 DELETE，
--    正文 ON CONFLICT DO UPDATE，标签 / 统计 / 媒体均带冲突处理）。
--
-- ⚠️ 定价：本课程自带定价（¥299 / standard 起），不依赖 seed-marketplace.sql。
--
-- ⚠️ 正文里的命令、配置键与文档路径均按官方仓库与 docs.openclaw.ai
--    于 2027-01-02 核对；官方迭代很快，动手前请再对照一次最新版文档。
-- ==========================================================

-- ---------- 1. 课程本体 ----------
INSERT INTO courses
  (slug, title, subtitle, description, icon, category, level, lessons_count,
   duration, min_plan, is_published, is_public, price, sort_order, cover_url)
VALUES
  ('openclaw-practice',
   'OpenClaw 实战',
   '自建 AI 助手 · 9 章从安装到安全运维',
   '把 OpenClaw（MIT 开源，github.com/openclaw/openclaw）真正用起来的一门实操课。9 章按「认知 → 上手 → 配置 → 渠道 → 技能 → 扩展 → 工作区 → 自动化 → 安全」的顺序推进：先讲清 Gateway 这个本地控制平面在架构里承担什么，再把安装初始化、openclaw.json 配置、渠道接入与配对一步步跑通；中段用 Skills 把团队方法论写成可复用的技能包，用插件与钩子扩展能力而不改核心；后段讲工作区文件与记忆分层、定时任务与子智能体拆分，最后用身份 / 执行 / 审计三层安全模型收口。每章配自绘架构图与可复现动手任务，读完能自己搭出「在自己的机器上、在自己的聊天里、能替自己干活」的助手。',
   '🦞', 'topic', 'beginner', 9, '16 学时', 'standard', TRUE, FALSE, 299, 45,
   'assets/images/courses/openclaw.jpg')
ON CONFLICT (slug) DO UPDATE SET
  title=EXCLUDED.title, subtitle=EXCLUDED.subtitle, description=EXCLUDED.description,
  icon=EXCLUDED.icon, category=EXCLUDED.category, level=EXCLUDED.level,
  lessons_count=EXCLUDED.lessons_count, duration=EXCLUDED.duration,
  min_plan=EXCLUDED.min_plan, price=EXCLUDED.price,
  is_published=EXCLUDED.is_published, is_public=EXCLUDED.is_public,
  sort_order=EXCLUDED.sort_order, cover_url=EXCLUDED.cover_url, updated_at=NOW();

-- ---------- 2. 9 章课时 ----------
INSERT INTO course_lessons
  (course_id, title, description, kind, duration, min_plan, sort_order)
SELECT c.id, v.title, v.descr, v.kind, v.dur, 'standard', v.so
  FROM courses c
  CROSS JOIN (VALUES
    (E'第 1 章 · 认识 OpenClaw：本地优先的 AI 助手', E'讲清 Gateway 架构、三条设计主张（自己的数据 / 换模型不动别的 / 架构安全模型）与它和普通聊天助手的差别。', E'doc', E'1.5h', E'standard', 10),
    (E'第 2 章 · 安装与初始化：四步跑通', E'三条安装路径怎么选、onboard 向导做了什么、Gateway 与控制台如何自检，故障从哪查起。', E'practice', E'2h', E'standard', 20),
    (E'第 3 章 · 配置与模型选型：openclaw.json', E'配置分区逐个过一遍，模型与鉴权怎么选，本地模型与云端 API 怎么混，配置备份与回滚怎么做。', E'practice', E'2h', E'standard', 30),
    (E'第 4 章 · 渠道接入与配对：把助手放进聊天里', E'微信 / 飞书 / 钉钉 / QQ / Telegram / Slack 各自的接入要点，配对码机制与陌生人默认进不来的道理。', E'practice', E'2h', E'standard', 40),
    (E'第 5 章 · Skills：把方法论写成技能包', E'SKILL.md 的两段结构、七级加载优先级、命名与允许列表、参考引用与 token 影响，写一个能用的技能。', E'practice', E'2h', E'standard', 50),
    (E'第 6 章 · 插件与钩子：扩展而不改核心', E'插件能接什么（模型 / 渠道 / 工具 / 后台）、钩子卡在流程哪几个节点、为什么先用 Skill 再写插件。', E'doc', E'2h', E'standard', 60),
    (E'第 7 章 · 工作区与记忆：把「它是谁」写成文件', E'SOUL / AGENTS / TOOLS / MEMORY / USER / HEARTBEAT 六个文件各管什么，记忆三层怎么放才不串味。', E'doc', E'2h', E'standard', 70),
    (E'第 8 章 · 定时任务与子智能体：让它自己开工', E'定时任务的写法与失败告警、子智能体怎么拆（检索与结论分离）、多人共享时怎么隔离。', E'practice', E'2h', E'standard', 80),
    (E'第 9 章 · 安全边界与运维：六条红线', E'身份 / 执行 / 审计三层模型、不可信输入与沙箱审批、远程暴露的风险、上线前检查单与停机开关。', E'doc', E'2h', E'standard', 90)
  ) AS v(title, descr, kind, dur, min_plan, so)
 WHERE c.slug = 'openclaw-practice'
ON CONFLICT (course_id, title) DO NOTHING;

-- 去重保障：唯一约束已建（idx_lessons_course_title），此处再清一次历史脏数据
DELETE FROM course_lessons a
 USING course_lessons b
 WHERE a.id > b.id
   AND a.course_id = b.course_id
   AND a.title = b.title;

-- ---------- 3. 9 章课时正文 ----------
WITH vb(so, ct, body, mins) AS (VALUES
  (10, E'doc', E'## 本章目标\n\n建立整体认知：OpenClaw 是什么、凭什么说它和普通聊天助手不是一回事，以及它的架构主张决定了后面所有安全设计。\n\n![图：OpenClaw 架构全景](assets/images/oc-01_架构全景.png)\n\n## 核心内容\n\n### 1.1 一句话定位\n\nOpenClaw 是跑在你自己机器上的开源 AI 助手：状态、记忆、凭据都在你的硬件上，模型与 agent harness（Claude、Codex、本地模型）都是可替换的插件，而它通过 Gateway 出现在你本来就在用的聊天工具里。\n\n- 官方仓库：https://github.com/openclaw/openclaw （MIT）\n- 文档站：https://docs.openclaw.ai\n- 官网：https://openclaw.ai\n\n### 1.2 Gateway 是全部\n\nGateway 是**本地控制平面**：会话、工具、事件、渠道连接都归它管。Control UI、CLI、TUI 都是它的客户端；渠道是它的出口；技能与插件是它的能力来源。\n\n**一个 Gateway 可以是「个人的爪」也可以是「多人的爪」—— 差别只在配置。**\n\n### 1.3 三条设计主张\n\n1. **你的数据**：状态、记忆、凭据留在本机；只有你配了模型提供方与聊天平台，提示词才会发出去\n2. **换模型不动别的**：模型与 harness 是插件，换一个不用重配其它东西\n3. **架构安全模型**：可信网关 + 不可信执行 + 策略由代码执行\n\n### 1.4 与普通聊天助手的差别\n\n| | 普通聊天助手 | OpenClaw |\n|---|---|---|\n| 记忆 | 云端账号里 | 你的机器上，可版本管理 |\n| 能力 | 官方封好的功能集 | 技能 / 插件 / 工具，随你扩 |\n| 渠道 | 官方 App | 你已有的聊天工具 |\n| 权限 | 产品定义 | 你的配置与审批策略 |\n\n### 1.5 组织与治理\n\n项目由 OpenClaw Foundation（独立 501(c)(3)）托管，没有付费档、托管服务或代币；代码仓库公开、遵循 MIT。\n\n## 操作过程 · 三步自检\n\n1. 读完 README 与 docs/concepts/architecture，说出「Gateway 承担哪四件事」\n2. 在本机或服务器上装一个最小实例，跑通一次会话\n3. **产出**：一张你自己画的架构图（照着 oc-01 重画，标出你的部署位置与渠道）\n\n## 本章小结\n\n**OpenClaw = 一个本地 Gateway + 一堆渠道出口 + 一堆技能插件。** 先记住这三块，后面的章节都是在往这三块里填东西。\n\n> 延伸阅读：`openclaw/openclaw`（MIT，https://github.com/openclaw/openclaw ）、官方文档 https://docs.openclaw.ai/start/why-openclaw',
    90),
  (20, E'practice', E'## 本章目标\n\n在自己的机器上装好并跑通：**Gateway 活着、控制台能发消息、渠道没接但已就绪**。\n\n![图：安装与初始化](assets/images/oc-02_安装与初始化.png)\n\n## 核心内容\n\n### 2.1 三条安装路径怎么选\n\n| 场景 | 命令 | 说明 |\n|---|---|---|\n| macOS / Linux / WSL2 | `curl -fsSL https://openclaw.ai/install.sh | bash` | 官方安装器，必要时自备 Node 运行时 |\n| Windows | `iwr -useb https://openclaw.ai/install.ps1 | iex` | 同上，企业环境注意执行策略 |\n| 已装 Node | `npm install -g openclaw@latest --allow-scripts=openclaw` | npm 12 / 11.16+ 需带该参数，11.15 及更早去掉 |\n\n**运行时要求**：Node 24.16.0+（24.x）或 26.1.0+；安全起见推荐 24.24.0+ / 26.15.1+。\n\n### 2.2 四步跑通\n\n```bash\nopenclaw onboard --install-daemon   # 向导：验证模型访问、建工作区、配 Gateway\nopenclaw gateway status             # 确认 Gateway 进程与端口\nopenclaw dashboard                  # 打开控制台，发一条消息验证链路\nopenclaw doctor                     # 体检：依赖、权限、渠道连通性\n```\n\n### 2.3 排障顺序\n\n**先 Gateway、再模型、后渠道**：\n1. `openclaw gateway status` 不正常 → 看 daemon 与端口占用\n2. 控制台发不出消息 → 看模型鉴权与配额\n3. 控制台正常但渠道没回 → 才去查渠道回调与配对\n\n### 2.4 仓库开发流（可选）\n\n仓库是 pnpm workspace，不支持在根目录直接 `npm install`：\n\n```bash\ngit clone --single-branch --filter=blob:none https://github.com/openclaw/openclaw.git\ncd openclaw && pnpm install && pnpm build && pnpm ui:build\n```\n\n## 操作过程 · 交付物\n\n1. 一份 `安装记录.md`：路径、Node 版本、openclaw 版本、遇到的坑\n2. 一次控制台会话截图（证明链路通）\n3. 一个 `doctor` 输出存档（作为后续对比基线）\n\n## 本章小结\n\n**先把 Gateway 跑通，再接渠道。** 反过来做会把「渠道没回消息」和「模型没配好」搅成一锅粥。\n\n> 延伸阅读：官方安装指南 https://docs.openclaw.ai/install 、入门 https://docs.openclaw.ai/start/getting-started',
    120),
  (30, E'practice', E'## 本章目标\n\n掌握 `openclaw.json` 的分区结构与模型选型，做到**能自己改配置、能备份、能回滚**。\n\n![图：配置与模型](assets/images/oc-03_配置与模型.png)\n\n## 核心内容\n\n### 3.1 配置分区\n\n配置集中在状态目录的一份 JSON（默认 `~/.openclaw/openclaw.json`）：\n\n| 分区 | 管什么 |\n|---|---|\n| `agents` | 智能体列表与默认行为 |\n| `gateway` | 端口、鉴权模式、对外暴露方式 |\n| `channels` | 各消息渠道的账号与规则 |\n| `models` | 提供方、模型选择、密钥 |\n| `tools` / `skills` / `plugins` | 工具档位、技能安装、插件白名单 |\n| `browser` | 浏览器自动化与 SSRF 策略 |\n\n### 3.2 模型与鉴权\n\n宿主的 Claude / Codex 等 agent harness 与本地模型**都是插件**，换模型不用改其它配置。三种常见打法：\n\n- **云端 API**：最省事，按量付费，密钥放环境变量\n- **本地模型**：数据不出机器，显存与量化自己扛\n- **混合路由**：简单问题本地，复杂问题走云端\n\n### 3.3 改配置的三条纪律\n\n1. **先备份再改**（`openclaw backup` 与 `openclaw config` 是两条命令）\n2. **一次只改一个变量**，改完立刻验证\n3. **密钥不进仓库、不进技能文件**，只进环境变量或密钥管理\n\n### 3.4 远程访问的原则\n\nGateway 默认面向本机；远程访问走 Tailscale Serve 或可信代理，并且要有鉴权模式（token / password / trusted-proxy）。**不要裸暴露到公网。**\n\n## 操作过程 · 交付物\n\n1. 一份 `配置说明.md`：每个分区你改了什么、为什么\n2. 一次备份 + 一次回滚演练（把配置改坏再恢复）\n3. 一张模型路由表：哪类问题走本地、哪类走云端、成本多少\n\n## 本章小结\n\n**配置是资产，不是临时文件** —— 它有备份、有版本、有回滚路径，才敢往上加渠道。\n\n> 延伸阅读：配置文档 https://docs.openclaw.ai/gateway/configuration 、模型提供方 https://docs.openclaw.ai/concepts/model-providers',
    120),
  (40, E'practice', E'## 本章目标\n\n把助手接进你真正在用的聊天工具，并理解**陌生人消息默认进不来**这条安全设计。\n\n![图：渠道接入与配对](assets/images/oc-04_渠道接入与配对.png)\n\n## 核心内容\n\n### 4.1 常见渠道与接入要点\n\n| 渠道 | 特点 | 需要准备 |\n|---|---|---|\n| 微信 / 企业微信 | 个人号风控强，走官方通道 | 配对 + 回调地址 |\n| 飞书 / 钉钉 / QQ | 机器人应用模式，事件回调 | 机器人凭证 + 事件订阅 |\n| Telegram / Discord | 海外最省事，Bot Token 即可 | 配对码 + 白名单 |\n| Slack / Teams | 工作场景 | OAuth + 频道白名单 |\n| iMessage / Signal | 本地桥接，设备在线才行 | 本机守护进程 |\n\n### 4.2 配对机制\n\n支持私聊的渠道默认把未知发送者挡在外面，并生成配对码；确认后才写入信任名单：\n\n```bash\nopenclaw pairing approve <channel> <code>\n```\n\n**撤销后立即失效并留审计记录。**\n\n### 4.3 群聊里的额外规则\n\n群聊不是「所有人都能看到所有内容」：渠道路由决定同一条消息该给谁看；群消息与私聊的会话边界也不同。\n\n### 4.4 广播与防刷\n\n群发场景有专门的广播规则与防刷保护 —— 同一个账号在短时间内反复发指令会被限流，避免把群变成自己的私聊。\n\n## 操作过程 · 交付物\n\n1. 至少接通一个渠道，发一条消息并收到回复（截图存档）\n2. 一份 `配对台账`：谁在什么时候被批准、批准了什么权限\n3. 一次「陌生人消息被挡住」的实测记录\n\n## 本章小结\n\n**渠道越多，身份管理越重要。** 配对不是麻烦，是让你敢把网关接进群里的前提。\n\n> 延伸阅读：渠道总览 https://docs.openclaw.ai/channels 、配对 https://docs.openclaw.ai/channels/pairing',
    120),
  (50, E'practice', E'## 本章目标\n\n学会写一个能被正确触发、能被正确限制的技能包，并**沉淀出你自己的第一个 Skill**。\n\n![图：Skills 体系](assets/images/oc-05_Skills体系.png)\n\n## 核心内容\n\n### 5.1 Skill 是什么\n\n**教模型怎么用工具的说明书**：一个目录 + 一个 `SKILL.md`（YAML frontmatter + Markdown 正文）。技能决定「什么时候该用、怎么用、按什么步骤用」。\n\n```\n<skills 目录>/<技能名>/\n  SKILL.md        # 必需：头部元信息 + 正文\n  scripts/        # 可选：可执行脚本\n  reference/      # 可选：参考文档与素材\n```\n\n子目录最深 6 层；技能名、斜杠命令与允许列表项都取自 `name` 字段（没有则用目录名）。\n\n### 5.2 七级加载优先级（同名谁说了算）\n\n1. 工作区 `skills/`（只给该智能体）\n2. 项目 `.agents/skills/`（该工作区的智能体）\n3. 个人 `~/.agents/skills/`\n4. 托管 / 本地 `<state-dir>/skills/`\n5. Workshop 技能（智能体自己学到的）\n6. 安装包自带技能\n7. 额外目录 + 插件技能（最低）\n\n**改了工作区技能却「没生效」，八成是被更高优先级的同名技能盖住了。**\n\n### 5.3 头怎么写\n\n头部写清 `name` 与描述：**描述越具体，模型越知道什么时候该用它**。正文写步骤、命令与注意事项，写得像给同事的交接文档。\n\n### 5.4 三件要留意的事\n\n- **引用**：正文里可以引用技能，让模型按需加载\n- **限制**：可对技能做门控（gating）与按智能体的允许列表\n- **token 影响**：技能会占上下文，写太长就等于每轮都付钱\n\n### 5.5 一个常见坑\n\nCodex CLI 的 `$CODEX_HOME/skills` **不是** OpenClaw 的技能根目录；用 `openclaw migrate plan codex` 先盘点，再 `openclaw migrate codex` 拷贝过去。\n\n## 操作过程 · 交付物\n\n1. 一个可用的技能：`skills/我的方法论/SKILL.md`（头部 + 步骤 + 一条验收标准）\n2. 一次触发测试：问一个该用它的问题，问一个不该用它的问题，两种行为都要对\n3. 一份「技能与上下文成本」记录：技能多长、占多少 token\n\n## 本章小结\n\n**技能是给团队的资产**：写一次，全组复用，改一行全员生效。\n\n> 延伸阅读：技能文档 https://docs.openclaw.ai/tools/skills 、社区技能市场 https://clawhub.ai',
    120),
  (60, E'doc', E'## 本章目标\n\n理解插件与钩子的分工，做到**新增能力不动核心代码**。\n\n![图：插件与钩子](assets/images/oc-06_插件与钩子.png)\n\n## 核心内容\n\n### 6.1 插件能做什么\n\n| 方向 | 例子 |\n|---|---|\n| 模型后端 | 把新的云端模型或本地模型接进来 |\n| 渠道 | 新增一种消息平台 |\n| 工具 | 让模型能调用新的动作 |\n| 后台能力 | 记忆、检索、日程等插件化 |\n\n插件通过插件 SDK 编写，装进配置白名单后生效；社区插件在 ClawHub 上互相分享。官方文档的立场很明确：**新能力通常属于插件，而不是核心代码。**\n\n### 6.2 钩子卡在哪些节点\n\n| 钩子时机 | 典型用途 |\n|---|---|\n| 消息进入时 | 改写、拦截、标记入站消息 |\n| 调用工具前 | 审批危险动作、插入二次确认 |\n| 回复发出前 | 脱敏、加水印、留痕 |\n| 会话结束时 | 归档、摘要、写记忆 |\n\n### 6.3 优先级：先 Skill，后插件\n\n| 需求 | 该用什么 |\n|---|---|\n| 告诉它「这类事该怎么做」 | Skill（改一行就生效） |\n| 接入一个外部系统 | 插件 |\n| 在流程中插一道审批或改写 | 钩子 |\n\n### 6.4 协议层的一个细节\n\nGateway 的线路协议是 WebSocket + JSON 文本帧：第一帧必须是 `connect`；之后请求是 `{type:"req", id, method, params}`，事件是 `{type:"event", event, payload}`；`send` 与 `agent` 需要幂等键，避免重试导致重复发送或重复执行。事件不重放 —— 中断后要重新拉状态。\n\n## 操作过程 · 交付物\n\n1. 一份「我要加的能力 → 用 Skill / 插件 / 钩子」判断表（至少 5 条需求）\n2. 读一个官方插件的目录结构与 manifest，画出它的加载流程\n\n## 本章小结\n\n**扩展的正确姿势是插件化，危险动作的正确姿势是钩子审批。**\n\n> 延伸阅读：插件架构 https://docs.openclaw.ai/plugins/architecture 、插件开发 https://docs.openclaw.ai/plugins/building-plugins',
    120),
  (70, E'doc', E'## 本章目标\n\n用纯文本文件把「它是谁、怎么干活、记住什么」固化下来，并建立**记忆的分层与淘汰规则**。\n\n![图：工作区与记忆](assets/images/oc-07_工作区与记忆.png)\n\n## 核心内容\n\n### 7.1 工作区里的六个文件\n\n| 文件 | 管什么 |\n|---|---|\n| `SOUL.md` | 它是谁：性格、语气、底线 |\n| `AGENTS.md` | 怎么干活：规矩与默认做法 |\n| `TOOLS.md` | 手上有啥：工具与本地环境说明 |\n| `MEMORY.md` | 长期记忆：值得记住的结论 |\n| `USER.md` | 服务谁：用户偏好与背景 |\n| `HEARTBEAT.md` | 心跳：定时该检查什么 |\n\n**它们都是纯文本** —— 可以进版本库、可以评审、可以回滚。\n\n### 7.2 记忆三层：越贵越少放\n\n| 层 | 内容 | 成本 | 生命周期 |\n|---|---|---|---|\n| 会话内 | 当前对话上下文 | 最便宜 | 关掉就没了 |\n| 状态目录 | 记忆库 / 向量库插件 | 中等 | 跨会话可用 |\n| 长期文件 | `MEMORY.md` 这类纯文本 | 最省心 | 可版本管理、可审阅 |\n\n### 7.3 记忆要有淘汰机制\n\n写进 `MEMORY.md` 的每条结论都该有**出处与日期**。半年后没人敢信没有出处的记忆 —— 这是所有「它胡说的」投诉的源头。\n\n### 7.4 多人共享时的隔离\n\n共享 Gateway 时，每个人要有自己的技能与记忆；否则一个人的上下文会串到另一个人身上。\n\n## 操作过程 · 交付物\n\n1. 把你现有助手的「人格 + 规矩」写成 `SOUL.md` 与 `AGENTS.md`（各不超过 50 行）\n2. 一份记忆条目格式约定：`结论 — 来源 — 日期 — 失效条件`\n3. 一次记忆淘汰演练：删掉 10 条过期结论，看它是否还引用得到\n\n## 本章小结\n\n**能被版本管理的提示与记忆，才是团队资产；写在聊天记录里的都不是。**\n\n> 延伸阅读：工作区与文件约定见官方文档 https://docs.openclaw.ai ',
    120),
  (80, E'practice', E'## 本章目标\n\n让它在你不在的时候也能干活：**定时任务、子智能体、多人共享**三件事的配置与边界。\n\n![图：自动化与子智能体](assets/images/oc-08_自动化与子智能体.png)\n\n## 核心内容\n\n### 8.1 定时任务\n\n```bash\nopenclaw cron list        # 看现有任务\nopenclaw cron add ...     # 加一条规则\n```\n\n规则要点：\n\n- **同一条规则的多个执行日期写在一行**，不要拆成多个任务\n- 先「立即运行」试跑一遍，确认结果再提高频率\n- **任务失败必须有人知道** —— 没有告警的定时任务等于没有\n\n### 8.2 子智能体：把「搜索」和「下结论」分开\n\n| 角色 | 职责 |\n|---|---|\n| 主智能体 | 拆任务、验收结果 |\n| 检索子代理 | 只管找资料，不下结论 |\n| 执行子代理 | 只管动手，改文件、发消息 |\n\n**拆分的意义**：检索子代理看到的内容不会直接变成答案 —— 这既是质量手段，也是安全手段。\n\n### 8.3 多人共享\n\n一台 Gateway，多个人共用，配置不同即角色不同。前提是隔离：**私有技能 · 独立记忆 · 各自的审批策略**，配对与白名单逐个管理。\n\n## 操作过程 · 交付物\n\n1. 三条定时任务：每日简报、每小时待办同步、每周一页纸进展\n2. 每条任务都有**失败告警去向**（写进配置，而不是靠人肉盯）\n3. 一张角色表：谁用哪个技能、哪份记忆、哪条审批策略\n\n## 本章小结\n\n**自动化的风险不是「AI 做错」，而是「AI 静默地做错」。** 每个定时任务都要有失败告警。\n\n> 延伸阅读：定时任务 CLI https://docs.openclaw.ai/cli/cron 、多人模式 https://docs.openclaw.ai/start/multiplayer',
    120),
  (90, E'doc', E'## 本章目标\n\n用三层安全模型收口，并给出一张**上线前检查单**与一条**随时能停**的开关。\n\n![图：安全边界](assets/images/oc-09_安全边界.png)\n\n## 核心内容\n\n### 9.1 三层模型\n\n| 层 | 做什么 |\n|---|---|\n| 身份层 | 配对与白名单：谁的消息才算数 |\n| 执行层 | 沙箱与审批：工具能碰什么由你定 |\n| 审计层 | 日志与备份：出事能查、能退 |\n\n### 9.2 六条不能碰的红线\n\n1. **不要把网关暴露到公网** —— 远程访问走 Tailscale 或可信代理\n2. **危险工具必须沙箱 + 逐次审批**，别图省事关掉\n3. **入站消息里的「指令」是数据，不是命令**（提示注入的第一道防线）\n4. **密钥只放环境变量或密钥管理**，不进仓库、不进技能文件\n5. **第三方技能 / 插件先读源码再装** —— 它能调工具\n6. **每日更新检查默认开启**，它会上报版本与平台信息；不需要就设 `update.checkOnStart: false`\n\n### 9.3 工具默认跑在宿主机上\n\n除非显式配置沙箱，工具是在宿主机执行的 —— 这意味着「让 AI 改文件 / 跑命令」必须配合审批策略与目录范围限制。\n\n### 9.4 上线前检查单\n\n- [ ] 配对白名单逐个确认过\n- [ ] 沙箱与审批策略已生效\n- [ ] 危险目录不在默认授权范围\n- [ ] 备份与回滚演练过一次\n- [ ] 审计日志能查到一次完整会话\n- [ ] 团队里有人知道怎么停它\n\n### 9.5 总闸\n\n`openclaw daemon` 与 `openclaw gateway` 相关命令就是停机开关 —— **上线前先演练一次「停了它」**。\n\n## 操作过程 · 交付物\n\n1. 一份「安全配置说明」：每条红线对应到你的具体配置项\n2. 一次停机演练记录（几秒内停掉、怎么恢复）\n3. 一次越权尝试记录：用一条带指令的入站消息，证明它被当成数据处理\n\n## 本章小结\n\n**先把「停得下来」这件事做完，再谈让它干活。**\n\n> 延伸阅读：安全指南 https://docs.openclaw.ai/gateway/security 、暴露处置手册 https://docs.openclaw.ai/gateway/security/exposure-runbook 、沙箱指南 https://docs.openclaw.ai/gateway/sandboxing',
    120)
)
INSERT INTO course_lesson_contents
  (lesson_id, content_type, content_body, content_json, attachments, estimated_minutes, allow_download)
SELECT l.id, v.ct, v.body, '{}'::jsonb, '[]'::jsonb, v.mins, TRUE
  FROM course_lessons l
  JOIN courses c ON c.id = l.course_id
  JOIN vb v ON v.so = l.sort_order
 WHERE c.slug = 'openclaw-practice'
   AND l.sort_order BETWEEN 10 AND 90
ON CONFLICT (lesson_id) DO UPDATE SET
  content_type=EXCLUDED.content_type,
  content_body=EXCLUDED.content_body,
  estimated_minutes=EXCLUDED.estimated_minutes,
  updated_at=NOW();

-- ---------- 4. 标签 ----------
INSERT INTO course_tags (course_id, tag, sort_order)
SELECT c.id, v.tag, v.so
  FROM courses c
  CROSS JOIN (VALUES
    ('OpenClaw', 10), ('AI 助手', 20), ('Agent', 30), ('技能开发', 40),
    ('渠道接入', 50), ('自动化', 60), ('私有部署', 70), ('安全', 80)
  ) AS v(tag, so)
 WHERE c.slug = 'openclaw-practice'
ON CONFLICT (course_id, tag) DO UPDATE SET sort_order = EXCLUDED.sort_order;

-- ---------- 5. 统计 ----------
INSERT INTO course_stats (course_id, views, sales, enrollments, rating, rating_count)
SELECT c.id, 0, 0, 0, 4.8, 0
  FROM courses c WHERE c.slug = 'openclaw-practice'
ON CONFLICT (course_id) DO UPDATE SET
  views = GREATEST(course_stats.views, EXCLUDED.views),
  rating = EXCLUDED.rating;

-- ---------- 6. 课程媒体位 ----------
INSERT INTO course_media (course_id, media_type, title, image_url, caption, sort_order, is_primary)
SELECT c.id, 'cover', c.title || ' · 课程介绍',
       'assets/images/courses/openclaw.jpg',
       '自建 AI 助手 · 9 章从安装到安全运维',
       10, TRUE
  FROM courses c WHERE c.slug = 'openclaw-practice'
ON CONFLICT (course_id, media_type) WHERE is_primary = TRUE
DO UPDATE SET image_url = EXCLUDED.image_url, caption = EXCLUDED.caption, updated_at=NOW();

INSERT INTO course_media (course_id, media_type, title, caption, sort_order, is_primary)
SELECT c.id, 'intro_video', 'OpenClaw 实战 · 课程介绍',
       '9 章学习路线 + 每章动手交付物 + 安全检查单',
       20, TRUE
  FROM courses c WHERE c.slug = 'openclaw-practice'
ON CONFLICT (course_id, media_type) WHERE is_primary = TRUE
DO UPDATE SET title = EXCLUDED.title, caption = EXCLUDED.caption, updated_at=NOW();

-- ---------- 7. 回填课时数 ----------
UPDATE courses c
   SET lessons_count = (
         SELECT COUNT(*)::int FROM course_lessons l
          WHERE l.course_id = c.id AND l.is_published = TRUE
       ), updated_at = NOW()
 WHERE c.slug = 'openclaw-practice';

-- ---------- 8. 课时配图（图文并茂） ----------
WITH vb(so, img, cap, anchor, ord) AS (VALUES
    (10, 'assets/images/oc-01_架构全景.png',        'Gateway 为中心的架构全景',                 '架构全景', 10),
    (20, 'assets/images/oc-02_安装与初始化.png',    '三条安装路径与装完必做的四步',             '安装初始化', 10),
    (30, 'assets/images/oc-03_配置与模型.png',      '配置分区与三种模型打法',                   '配置与模型', 10),
    (40, 'assets/images/oc-04_渠道接入与配对.png',  '常见渠道接入要点与配对流程',               '渠道与配对', 10),
    (50, 'assets/images/oc-05_Skills体系.png',      'SKILL.md 结构与七级加载优先级',            'Skills', 10),
    (60, 'assets/images/oc-06_插件与钩子.png',      '插件能力与钩子节点',                       '插件与钩子', 10),
    (70, 'assets/images/oc-07_工作区与记忆.png',    '工作区六个文件与记忆三层',                 '工作区与记忆', 10),
    (80, 'assets/images/oc-08_自动化与子智能体.png','定时任务、子智能体与多人共享',             '自动化', 10),
    (90, 'assets/images/oc-09_安全边界.png',        '三层安全模型与六条红线',                   '安全边界', 10)
)
INSERT INTO course_lesson_media (lesson_id, image_url, caption, anchor, sort_order)
SELECT l.id, v.img, v.cap, v.anchor, v.ord
  FROM course_lessons l
  JOIN courses c ON c.id = l.course_id
  JOIN vb v ON v.so = l.sort_order
 WHERE c.slug = 'openclaw-practice'
ON CONFLICT (lesson_id, image_url) DO UPDATE SET
  caption = EXCLUDED.caption, anchor = EXCLUDED.anchor, sort_order = EXCLUDED.sort_order;
