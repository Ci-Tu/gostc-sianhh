# GOSTC 管理端 WebUI 非破坏性二开与 AI 跟手升级指南

## 1. 分支与基线约定
- **官方上游**：`upstream` = `SianHH/gostc-open`。生产镜像 `sianhh/gostc-admin:latest`（管理端）与 `sianhh/gostc:latest`（客户端/节点）均为 **`v2.0.11`**（Docker Hub 摘要与 `2.0.11` 标签一致）。
- **上游状态**：官方仓库已于 2026-12-10 **归档**（作者转向闭源 EasyFrp），`v2.0.11` 之后只有一个 README 归档说明提交。除非作者恢复维护，否则不会再有官方升级。
- **我方 Fork**：`origin` = `Ci-Tu/gostc-sianhh`。`main` 与 `upstream/main` 保持一致，**不做修改**。
- **定制开发分支**：`custom/webui`（基于 tag `v2.0.11`），所有前后端定制都在这个分支提交并推送到 `origin`。
- **参考远端**：`ponchunhui` = `PonChunhui/gostc-open`（第三方二开版，与官方**没有共同 Git 历史**），只作为移植 UI 改动时的参考，不要对它做 merge/rebase。
- **严禁提交二进制 `server/web/dist.zip`**：上游仓库跟踪了 `server/web/dist.zip`，本分支开发期走 Vite 实时服务，生产镜像通过 `custom/Dockerfile` 在构建层内生成并覆盖 `dist.zip`，**工作区中的 `server/web/dist.zip` 永远保持与上游一致**，彻底杜绝 rebase 二进制冲突。

## 2. 隔离架构与挂载锚点清单
所有定制代码优先放入独立目录，对上游原有文件的侵入控制在极少锚点并统一标记 `[CUSTOM-WEBUI]`（可用 `git grep "CUSTOM-WEBUI"` 一键检索全部触点）：

| 层级 | 隔离目录 / 新增文件（零冲突） | 已触碰的上游文件（带 `[CUSTOM-WEBUI]` 标记） |
| --- | --- | --- |
| 构建与容器编排 | `custom/docker-compose.dev.yml`<br>`custom/docker-compose.prod.yml`<br>`custom/Dockerfile`<br>`custom/Dockerfile.dockerignore`<br>`custom/vite.dev.config.mjs`<br>`custom/dev-entrypoint.sh`<br>`custom/ctl.sh` | **无**（零修改 `Dockerfile`、`docker-compose.yml`、`web/vite.config.js`） |
| Go 后端扩展 | `server/custom/`（自定义接口、服务、中间件）<br>`server/router/zz_custom.go`（同包 `init()` 包装 `bootstrap.Route`） | `server/service/normal/gost_client_forward/service.page.go`（新增 `nodeCode`/`chargingType` 筛选；`name` 同时匹配客户端名称）<br>`server/service/normal/gost_client/service.page.go`（新增 `name` 搜索） |
| Vue 前端扩展 | `web/src/custom/index.js`（统一扩展入口）<br>`web/src/custom/theme.js`（Naive UI 主题覆盖）<br>`web/src/custom/custom.css`（全局样式覆盖）<br>`web/src/custom/menu.js`（界面配置：注册路由 + 菜单显隐）<br>`web/src/custom/api.js`（自定义接口）<br>`web/src/custom/views/`（自定义页面）<br>`web/src/custom/components/`（到期时间编辑器等）<br>`web/src/custom/forward_expire.js`、`forward_filters.js` | `web/src/main.js`（custom 入口必须是**第一行 import**，并在 mount 前调用 `setupCustomWebUI`）<br>`web/src/views/normal/gost_client_forward/create.vue`（内网IP 默认 127.0.0.1；插入 `ForwardCreateExpire`；新建后调用 `applyAfterCreate`；「选择客户端」旁实时搜索，宽屏 6 列）<br>`web/src/views/normal/gost_client_forward/index.vue`（名称/客户端搜索、节点与套餐筛选、「日期」按钮、删除提示可隐藏、宽屏 6 列 + 每页条数切换）<br>`web/src/views/normal/gost_client/index.vue`（名称搜索框、两个提示框可隐藏、宽屏 6 列 + 每页条数切换）<br>`web/src/views/dashboard/index.vue`（通知公告 / 域名解析排行 / 私有隧道排行可隐藏；通知公告隐藏时流量趋势移到右上角，靠 CSS `order` 实现；个人信息里的各类隧道统计、各排行卡片用 `isFeatureHidden()` 跟随菜单/功能开关隐藏；排行列表改为 max-height；同行卡片等高）<br>`web/src/components/Obs.vue`（新增可选 `height` 属性，仪表盘用它让流量图与个人信息等高）<br>`web/src/views/normal/gost_client_forward/index.vue` 到期时间只显示到天（`dateOnly`） |

> **后续迭代规范**：每当必须直接修改某个上游 `.vue` 或 `.go` 文件时，请在修改处添加 `[CUSTOM-WEBUI]` 注释，并将该文件路径与改动意图补充登记到上表。

### 已交付功能与上游依赖点
| 功能 | 实现 | 依赖的上游约定（升级时需核对） |
| --- | --- | --- |
| 系统配置 → 界面配置（菜单显隐开关） | 后端 `server/custom/ui_config.go`：`POST /api/v1/public/custom/ui/query`、`POST /api/v1/admin/custom/ui/save`（管理员），存 `SystemConfig` 表 `kind=CustomUiConfig, key=hiddenMenus`（JSON 数组，元素为路由 name）。前端 `web/src/custom/menu.js` + `views/system_config_ui/index.vue` | ① `router/routers/admin.js` 中存在 `Admin > AdminSystemConfig` 路由；② `utils/routerToMenu.js` 以 `meta.hidden === 1` 隐藏菜单；③ `Menu.vue`/`SideMenu.vue` 的菜单 computed 依赖 `appStore().siteConfig`；④ `router/index.js` 在模块加载时收集管理员路由名（所以 custom 必须最先 import） |
| 界面配置 · 功能开关 / 页面元素 | 功能开关直接读写上游 `SystemConfigGost`（与「隧道配置」同一份数据，默认隐藏「隧道配置」菜单）；页面元素用 `el:` 前缀存在 `hiddenMenus`，页面内用 `isUiHidden()` 判断 | 上游 `admin/system/config/gost` 接口字段不变 |
| 端口转发自定义到期 | 纯前端，复用上游管理员接口 `POST /api/v1/admin/gost/client/forward/config`。设了日期 → 改为循环计费（周期沿用套餐，无周期按 365 天）；永不到期 → 循环套餐改为免费 | ① config 接口参数不变；② `task/tunnel_clean.go` 会删除「循环计费且过期超 30 天」的隧道 |

## 3. 日常联调与生产打包命令
- **启动单端口实时热调容器（默认端口 `8088`）**：
  ```bash
  ./custom/ctl.sh up
  ```
  - 前端修改 `web/src/**`：浏览器自动 HMR 热更新（无需任何命令）。
  - 后端修改 `server/**`：执行 `./custom/ctl.sh reload-backend`，容器内守护协程 1 秒内平滑替换 `/app/server`。
- **构建生产单二进制 Docker 镜像（`gostc-admin:custom`）**：
  ```bash
  ./custom/ctl.sh build-prod
  ```
- **交叉编译并推送 `linux/amd64` 镜像到 Docker Hub（`citux2/gostc-admin`）**：
  ```bash
  ./custom/ctl.sh push-amd64
  ```

## 4. 官方升级时 AI 跟手操作 SOP
当官方发布新版本（例如 `upstream/main` 更新或发布新 Tag `v2.x.y`）时，AI 只需按以下 4 步执行：
1. 拉取上游最新代码与标签：
   ```bash
   git fetch upstream --tags
   git checkout main && git merge --ff-only upstream/main
   ```
2. 切回 `custom/webui` 并变基到目标 Tag（例如 `v2.0.12`）：
   ```bash
   git checkout custom/webui
   git rebase --onto v2.0.12 v2.0.11 custom/webui
   ```
3. 若出现少量冲突，运行 `git grep "CUSTOM-WEBUI"` 对照本文第 2 节触点表合并锚点；确认 `git diff <目标Tag> -- server/web/dist.zip` 为空。
4. 执行 `./custom/ctl.sh reload-backend`（联调态）或 `./custom/ctl.sh build-prod`（生产镜像）回归验证页面与接口，最后 `git push origin custom/webui --force-with-lease`。
