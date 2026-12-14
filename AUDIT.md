# EU Cottage · China Tech Trip 技术审计

2026-12-14，Asia/Shanghai。对应 [进度](PROGRESS.md) 和 [任务](TASKS.md)。本文是当日证据快照，后续状态看进度。

**结论**　继续使用现有 Node 服务、SQLite、原生前端和 Caddy。当前首要工作是保护公开内容边界、验证发布与恢复。现有 CMS 已具备大部分编辑功能，暂不引入另一套建站系统。CMS 未获上线批准。

## 1. 哪套代码对应网站

| 证据 | 结论与限制 |
| --- | --- |
| [GitHub 主线](https://github.com/Zhijie-He/nodejs_demo/commit/ab6506b83296213830d188e31ef849acc4b9afb4) | 只读查询返回 main，提交 ab6506b，与原本机 main 和 origin/main 一致。原仓库见 ~/Desktop/Python_project/unitree/nodejs_demo，9 个本地提交，未见已跟踪 CI 工作流。分支保护、其他外部流水线、服务器当前提交未核实。 |
| [部署说明](deploy/README.md) 记录的 HTTP 入口 | 只读 GET 首页、/src/main.js、/src/pages/public/portalPage.js 最终均 200，分别为 689、949、39635 字节，SHA-256 前缀 748431b76534、d36b66e86069、be259b944c54，与 main 逐一一致。入口 JS 有一次请求经访问链路返回 502，单次复查正常，不能定位责任或推算可用率。/api/health 返回 200 和 status=ok。 |
| 原仓库未提交内容 | 14 个修改、30 个未跟踪文件。新工作区在 China Tech Trip/nodejs_demo，继承 Git 历史，codex/integration 上的 c68c83c 是已比对的 44 文件原样快照。无远端，默认 push 关闭。原目录、原分支和索引未改。没有复制 .env、数据库、上传和备份。 |
| 同级目录 | china-tech-trip 是 Vue 3 / TS / Vite、FastAPI、trip.json、Caddy :80 与 systemd 模板，未见 Git。hangzhou-journey-2027 是另一独立 Git，main 1db3227，无远端，Python + content.json 生成部分静态产物和 DOCX。两者是杭州单城版本，不能用来更新主站。previews/admin-system 是历史截图和布局记录。 |

只确认了上述公网样本，不能由此断言线上后端、正式域名、TLS 终止点、定时拉取、数据内容或备份状态。未登录主机或后台，未读取真实数据库、密钥或客户资料。未进行压力测试、线上写入或全量依赖安全审计。

## 2. 已交付网站与本地候选版

| 层 | main 代码 | c68c83c 本地增量 |
| --- | --- | --- |
| 页面 | frontend/index.html 通过 importmap 加载原生 ES 模块，src/main.js 按 hash 路由。中英切换、手机菜单、首页、科技旅程、创新交流、关于、邮件咨询、两届详情、行程、图库、机构和反馈。 | portalPage.js 先请求 /api/content，activityTemplate.mjs 与 presentationBlocks.mjs 展示多活动。旧 hash 保留。新增管理工作台和草稿预览。 |
| 内容 | portalPage.js 与 hangzhouContent.js 等源码维护，静态图及历史下载件另存。旧事件管理与门户行程分离。 | SQLite 按活动、机构库、页面、设置拆分。活动支持复制、隐藏、排序展示区块、回收和恢复。上传图片与链接、成员授权、操作审计、数据库快照。 |
| 服务 | Node.js CommonJS，Express 5、SQLite、bcrypt、JWT、dotenv、cors。backend/server.js 同进程提供静态资源、health、events、users、news 路由。 | 增加 content 和 studio，保留 events/users，取消挂载 news。服务端还动态导入 frontend/src 下的内容模型、文案目录和拆分逻辑，前后端需一起验证。 |
| 工程 | 根 npm start 进入 backend 启动，无主站打包步骤。frontend_react 为独立 React/Vite 目录，未被入口引用。 | 新增 4 个应用测试文件，根目录 npm test。后端依赖用 backend/package-lock.json。根 lock 仍有 package.json 未声明的旧开发依赖。 |

本地示例数据把 2026 上海与南京标记为已结束，把 2027 上海与杭州标记为筹备中，各九天。属于现有文案状态，未独立核实活动、嘉宾、合作或收费。未见主流程内在线支付、报名订单、线索 CRM 或可用的访问分析接入，不能报告成交或转化率。

## 3. 内容、权限与发布

- [后台说明](docs/后台系统使用说明.md) 对应候选版。旧文档里的整站发布流程已过时。backend/lib/platform.js 引入时即可能建表、备份、迁移和提升唯一管理员。backend/lib/documents.js 从旧 site_content 或 backend/content/default.json 初始化分项数据，此后改种子不会同步已有数据库。
- cms_documents 区分 draft / published、版本和审核状态。cms_edits、cms_releases、cms_audit 保存编辑、发布前后与操作。查看者和编辑者按活动授权，管理员和所有者可发布，成员管理和数据库备份限所有者。冲突返回 409。恢复先回草稿。管理员可直接发布，技术角色不能代替创始人批准。
- 前端还保留年份、交流日、默认展示区块和邮件回退。frontend/journeys/hangzhou-2027 下有两套命名的 PDF/DOCX，未见随 CMS 自动更新的生成链。旧页面、下载件、活动状态和双语描述需联审。机构出现在名单或图片中不能推定合作。
- **P0 隐私**　[数据模型](frontend/src/contentModel.mjs) 的 publicContent 只筛活动公开性和删除状态，projectLegacy 重新汇总全部反馈。[公开接口](backend/routes/content.js) 使用该结果，[前端](frontend/src/pages/public/contentStore.js) 才筛选 approved。合成一条 approved=false 的本地测试记录后，公开投影仍保留该记录。默认数据中未发现未批准反馈，未证明线上发生泄露。须在序列化之前过滤，并测试嵌套、汇总和授权草稿三条路径。
- 内容真实性、展示授权与版本审批分别留证。仅认可已授权的原始材料或负责人确认，测试夹具不得混入正式内容。详见 [运营流程](OPERATIONS.md)。

## 4. 托管与风险排序

1. **P0 发布风险**　仓库 [Caddyfile](Caddyfile) 配置 :8080 反代 127.0.0.1:3000。[脚本](deploy/update-frontend.sh) 使用 flock、fetch、快进与目录检查，保存前端 tar、旧 SHA 与配置差异，合并后检查 health 和首页。说明称每两分钟运行，未核实实际 cron。仅 frontend/、deploy/ 的差异可能直接上线。根文档、后端或测试混入会使整个累计差异持续被拒；这不能充当审批。检查失败无自动回滚，配置补丁可能敏感。不得试推 main。
2. **P0 管理入口**　记录中的 HTTP 可访问，仓库未定义 HTTPS 站点。未核实是否另有安全入口，不在明文连接登录。main 保留自助注册和宽松口令规则，候选版关闭注册、支持强制改密、会话撤销和登录限制。两版需核对开放 CORS、前端 localStorage 令牌、响应头、代理信任、旧 events 返回的创建者信息和错误细节。按 [Express 安全建议](https://expressjs.com/en/advanced/best-practice-security/) 与 [OWASP 存储建议](https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html) 先落实加密入口、最小公开字段和会话隔离，再评估 Cookie 与 CSRF 配套改动。
3. **P0 恢复能力**　手工和迁移快照只含 SQLite，上传文件另存。缺少经过验证的配套恢复、留存与磁盘告警证据。后端自动迁移有写入副作用。旧服务只备份前端，不能作为 CMS 回滚方案。
4. **P1 可靠性**　health 恒定返回 ok，不反映数据库、迁移、资源或页面可用性。CMS 每次进入页面或切语言都重新请求全站公开内容，失败时只显示提示。静态入口依赖后台模块，后台错误可能影响访客。需独立的只读就绪检查和页面烟测。
5. **P1 SEO**　有 viewport、语言切换和标题。初始 HTML 只有空应用容器，公共页共用标题，主入口未见描述、canonical、语言版本链接、分享元数据、站点地图。hash 页面难以分别索引，见 [Google JavaScript SEO 指南](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics)。先确定可公开页面和规范域名，再为已公开内容增加真实路径与可读取正文，保留旧链接。不得生成草稿或未确认活动的搜索承诺。
6. **P2 维护**　大量单行模板和路由、历史静态页及未接入的 React 目录增加误改概率。候选版 .gitignore 未全面覆盖自定义数据库、其他环境文件及任意备份目录。优先补测试、约束路径、分次整理，避免整站重写。

## 5. 测试与性能证据

- 本机 Node 25.8.0、npm 11.11.0，复用本机后端依赖。npm --prefix backend ls --depth=0 通过。npm test 使用临时 SQLite 和回环随机端口，23/23 通过，含迁移、角色范围、并发、单项发布、历史恢复、备份和会话撤销。沙箱第一次禁止监听，允许本地回环后通过。bash -n deploy/update-frontend.sh 通过，仅做语法检查。快照保留 studio-shell.css 原有末尾空行。
- 本地无头 Chrome，main 取 Git 归档静态文件，CMS 启动隔离服务。320、375、1440 像素，首页、旅程列表、两届详情、创新交流、关于、登录共 42 个组合。均出现正文标题或登录输入框，未测到整页横向溢出或已加载坏图。375 下验证展开菜单、切英文。没有覆盖真实设备、登录后的全部交互、屏幕阅读器和真实弱网。
- 资源统计为页面 load 后至网络空闲的 Resource Timing encodedBodySize 之和，十进制 MB，包含样式、脚本、图片和接口，不含导航 HTML。路由拦截、惰性加载和语言会影响数值。以下为一次本地样本，不代表公网流量或 Core Web Vitals。

| 375 像素 | main 请求数 / MB | CMS 请求数 / MB |
| --- | --- | --- |
| 首页 | 25 / 2.12 | 43 / 5.54 |
| 旅程列表 | 24 / 1.65 | 42 / 4.87 |
| 2027 详情 | 25 / 3.02 | 43 / 3.23 |
| 2026 详情 | 35 / 2.17 | 53 / 2.38 |

首页另一次 CMS 样本仅 1.97 MB，延迟加载会改变观测窗口。列表在三个宽度均约 4.87 MB，优先做可重复对照。assets 约 11 MiB，最大单图约 3.4 MiB。先生成适配尺寸、延迟加载非首屏图片、按需加载后台脚本和三份额外 CSS，复测同语言同视口。再根据服务端实际压缩与缓存配置决定下一步。

所有发现按 [任务顺序](TASKS.md) 处理。没有足够证据的项目保留为待核实，不能作为生产配置或业务事实。
