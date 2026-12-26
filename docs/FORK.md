# RokBot Fork 中文指南

本仓库是 [hongfaqiu/rokbot](https://github.com/hongfaqiu/rokbot) 的个人 Fork，由 [swapxss](https://github.com/swapxss) 维护，每天自动同步上游 `main`。

当前上游 `main` 是上游作者 **hongfaqiu** 与 RokBot contributors 从零自研的新版 RokBot，采用 **GNU AGPL-3.0-or-later + No Claude Exclusion Rider**（见 [LICENSE](../LICENSE)）；旧版代码与 [ProkBot](https://gitee.com/ahaduoduoduo/ProkBot) 来源说明保留在归档分支 `legacy-main`，适用该分支自己的历史许可证。所有核心功能、架构设计与绝大部分代码均归上游作者及贡献者所有。

这份文档只介绍 **本 Fork 额外增加的内容** 与日常维护方式；部署、客户端、模型配置等请直接看[主 README](../README.md)、[docs/DEPLOYMENT.md](DEPLOYMENT.md) 与 [docs/CLIENTS.md](CLIENTS.md)。

## 新增内容一览

| 新增 | 位置 | 作用 |
| --- | --- | --- |
| 自动同步上游 | [`.github/workflows/sync-upstream.yml`](../.github/workflows/sync-upstream.yml) | 每天自动把上游 `main` 合并进本 Fork，也可手动触发 |
| 部署体检脚本 | [`scripts/fork/healthcheck.mjs`](../scripts/fork/healthcheck.mjs) | 部署完成后检查实例是否真正健康，输出 `[通过]/[注意]/[失败]` 报告或 JSON |
| 体检脚本单元测试 | [`scripts/fork/healthcheck.test.mjs`](../scripts/fork/healthcheck.test.mjs) | 零依赖 `node:test`，由 [Fork tools](../.github/workflows/fork-tools.yml) 工作流自动运行 |
| 中文维护文档 | 本文件 | Fork 使用、同步、体检、排障与合规说明 |
| Fork 声明 | [`README.md`](../README.md) 顶部 | 中英双语来源声明与 Fork 导航，其余 README 内容保持上游原样 |

除上述新增内容、`README.md` 顶部新增的 Fork 声明区块，以及为 Fork 运行安全添加的少量工作流判断外，本 Fork 不修改上游源代码、`LICENSE` 或上游文档。

---

## 一、自动同步上游

### 工作方式

`.github/workflows/sync-upstream.yml` 会：

1. 检出本 Fork 的 `main`（含完整历史）。
2. 添加远端 `https://github.com/hongfaqiu/rokbot.git` 并抓取 `main`。
3. 执行 `git merge --no-edit upstream/main`，只前进、不 rewrite 历史、不 force-push。
4. 没有新提交时直接成功退出；有新提交时推送回本 Fork 的 `main`。
5. 遇到冲突时执行 `git merge --abort` 并让任务失败，不会留下半合并状态。

触发时间：每天 **UTC 03:17**（北京时间 11:17），也可以在 Actions 页面手动点击 **Sync upstream → Run workflow**，或执行：

```bash
gh workflow run sync-upstream.yml
```

### 需要的一次性设置

- 仓库 `Settings → Actions → General → Workflow permissions` 需要允许工作流写入（工作流内已声明 `permissions: contents: write`，默认的 `GITHUB_TOKEN` 即可推送，无需额外 PAT）。
- 如果 `main` 启用了分支保护，需要允许 GitHub Actions 推送，或为同步工作流放行。
- 同步由 `GITHUB_TOKEN` 推送，GitHub 不会因此再次触发 `ci.yml`、`publish-docker.yml`、`release.yml` 等 `push` 工作流，不会把一次同步误当成正式发布。

### 合并冲突怎么办

大多数时候上游只改代码和文档，会自动合并。但本 Fork 在 `README.md` 顶部增加了 Fork 声明区块，上游若也修改 `README.md` 相邻位置，可能出现冲突；`scripts/fork/healthcheck.mjs` 引用的新版本地部署格式变化时也可能需要人工适配。此时同步任务会失败并给出提示，在本地解决即可：

```bash
git fetch upstream
git merge upstream/main
# 编辑冲突文件：README.md 保留上游最新内容与顶部 Fork 声明区块
# 若部署结构有变，同步更新 scripts/fork/healthcheck.mjs 与测试
node --test scripts/fork/healthcheck.test.mjs
git add README.md scripts/fork
git commit
git push origin main
```

> 提示：`git remote -v` 应能看到 `upstream` 指向 `https://github.com/hongfaqiu/rokbot.git`。新克隆本 Fork 后如果没有，执行：
> `git remote add upstream https://github.com/hongfaqiu/rokbot.git && git fetch upstream`

### 手动同步（不依赖 Actions）

```bash
git fetch upstream
git merge --ff-only upstream/main   # 如果本 Fork 没有分叉提交，可快进
# 若有分叉提交，改用：
git merge upstream/main
git push origin main
```

---

## 二、部署体检脚本

`scripts/fork/healthcheck.mjs` 是 **部署后** 体检工具，用来回答一个问题：**我这个已经跑起来的 RokBot 实例现在健康吗？**

它和上游自带的诊断命令是互补关系：

| 工具 | 时机 | 关注点 |
| --- | --- | --- |
| `npx rokbot doctor` | 部署前 / 排障时 | Node、Host 服务 / 原生独立包、Docker CLI、外部 Tailcat |
| `npx rokbot status` | 运行中 | Host `/health`、初始化状态、外部 Tailcat、管理控制台地址 |
| **`scripts/fork/healthcheck.mjs`** | **部署后** | 实例 `.env` / `rokbot.json`、对外与网页版地址、Host / Box 容器状态与健康检查、`/admin/` 与 `/web/` 可达性、磁盘、备份新鲜度 |

### 前置要求

- Node.js 20+（与 `rokbot` CLI 要求一致；仅用于运行脚本，不需 `npm install`）。若要构建源码工作区，仓库本身要求 Node.js >= 24.22.1 与 pnpm >= 12.16.1。
- Docker 可用（**仅** Docker 部署或 `ROKBOT_BOX_MODE=local` 的容器 Box 模式需要；`native` + `host` / `none` 或 `remote` 模式会自动跳过 Docker 检查，也可手动加 `--skip-docker`）。
- 已有一个部署好的实例（默认 `~/rokbot`，可用 `--home` 或 `ROKBOT_HOME` 指定）。`npx rokbot init` 生成的实例目录包含 `.env` 与 `rokbot.json`；直接使用仓库 `box/docker-compose.yml` 时，可把 `--home` 指向 `box/` 目录。

### 快速使用

在仓库根目录运行：

```bash
# 人读报告
node scripts/fork/healthcheck.mjs

# 机器可读 JSON（适合定时任务或监控）
node scripts/fork/healthcheck.mjs --json

# 指定实例目录、Compose 项目名与超时
node scripts/fork/healthcheck.mjs --home ~/rokbot --project rokbot --timeout 5000

# 只探测 HTTP，不查 Docker
node scripts/fork/healthcheck.mjs --skip-docker

# 查看帮助
node scripts/fork/healthcheck.mjs --help
```

### 参数

| 参数 | 默认 | 说明 |
| --- | --- | --- |
| `--home <目录>` | `$ROKBOT_HOME` 或 `~/rokbot` | 实例目录（含 `.env`、`rokbot.json`、`backups/` 等） |
| `--project <名称>` | `rokbot` | Docker Compose 项目名 |
| `--timeout <毫秒>` | `5000` | Docker 与 HTTP 探测超时 |
| `--json` | 关 | 输出 JSON 报告 |
| `--skip-docker` | 关 | 跳过 Docker 与容器检查 |
| `--skip-http` | 关 | 跳过管理页与网页版探测 |
| `-h`, `--help` | — | 显示帮助 |

### 检查项

| 检查项 | 判定 |
| --- | --- |
| Node.js | 低于 20 → 注意 |
| 源码版本 | 显示当前分支与提交（若目录是 Git 仓库） |
| 实例配置 | `.env` 与 `rokbot.json` 都不存在且无 `docker-compose.yml` → 失败；仅有 `rokbot.json` 或 Compose 文件 → 注意；否则通过 |
| 对外地址 | `ROKBOT_PUBLIC_URL` 非法 → 失败；未设置 → 通过（按本机监听地址访问） |
| 网页版地址 | `ROKBOT_WEB_PUBLIC_URL` 非法 → 失败；与 `ROKBOT_PUBLIC_URL` 不同源 → 注意（新版默认同源 `/web/`）；未设置 → 通过 |
| Docker | 仅 Docker 部署或 `ROKBOT_BOX_MODE=local` 检查；`native` + `host`/`none`/`remote` 直接通过；使用 `--skip-docker` → 注意 |
| Docker Engine | 无法连接 → 失败；低于 26 → 注意 |
| Docker Compose | 缺失或低于 2.26 → 失败 |
| Host 容器 | 缺失 / 未运行 / `unhealthy` → 失败；`starting` → 注意；历史重启次数 > 0 → 注意 |
| Box 容器 | 本地 Box 模式（`ROKBOT_BOX_MODE=local`）缺失 / 未运行 / `unhealthy` → 失败；`host` / `remote` / `none` 不要求本机 Box |
| 管理页 | `http://<探测地址>:<端口>/admin/` 可访问且非 5xx → 通过；否则失败 |
| 网页版 | `http://<探测地址>:<端口>/web/` 可访问 → 通过；404 或无法连接 → 注意（通常是 `@rokbot/web-ui` 未构建或 `ROKBOT_WEB_DIST` 未指向构建产物） |
| 磁盘空间 | `< 5 GB` → 失败；`< 30 GB` → 注意 |
| 数据备份 | `backups/<项目>-*` 最新一份：缺失 / 缺少 `manifest.json` / 超过 14 或 30 天 → 注意；正常 → 通过 |

探测地址说明：监听 `0.0.0.0` 时探测 `127.0.0.1`，监听 `::` 时探测 `::1`，其余按 `.env` / `rokbot.json` 中的 `ROKBOT_LISTEN_ADDRESS` 探测。默认端口为 `18990`（依次取 `ROKBOT_PUBLIC_PORT` / `ROKBOT_PORT` / `PORT` / `rokbot.json` 的 `port`）。脚本**不会打印 `.env` 内容或任何密钥**。

> 备份说明：上游新版没有内置 `deploy.py backup` 之类的完整数据备份命令，建议按 [docs/DEPLOYMENT.md](DEPLOYMENT.md) 定期备份 Docker 命名卷 `host-data`，或在管理后台 `/admin/` 的「备份与恢复」中导出 JSON 配置备份。`backups/<项目>-*` 目录属于本 Fork 体检脚本兼容的旧式备份约定；不存在时只会给出「注意」，不会判失败。

### 输出示例（示意）

```text
RokBot 部署体检（实例目录 /home/me/rokbot，项目 rokbot）

[通过] Node.js        v22.12.0
[通过] 源码版本       main @ 52e1550
[通过] 实例配置       已读取 /home/me/rokbot/.env（项目 rokbot，模式 docker / Box local）
[通过] 对外地址       使用 http://192.168.1.10:18990
[通过] 网页版地址     由 Host 在同一地址的 /web/ 提供
[通过] Docker Engine  27.3.1
[通过] Docker Compose v2.29.7
[通过] Host 容器      运行中，健康检查 healthy（rokbot-host）
[通过] Box 容器       运行中，健康检查 healthy（rokbot-box）
[通过] 管理页         http://127.0.0.1:18990/admin/ 可访问（HTTP 200）
[通过] 网页版         http://127.0.0.1:18990/web/ 可访问（HTTP 200）
[通过] 磁盘空间       /home/me/rokbot 可用 42.6 GB
[注意] 数据备份       尚无备份目录 /home/me/rokbot/backups；新版未内置完整数据备份命令：Docker 部署请定期备份 host-data 卷，或在 /admin/ 的“备份与恢复”中导出 JSON 配置备份

部署健康，1 项需要注意。
```

### JSON 输出

字段结构：

```json
{
  "ok": true,
  "home": "/home/me/rokbot",
  "project": "rokbot",
  "generatedAt": "2026-12-17T04:00:00.000Z",
  "results": [
    { "name": "管理页", "status": "ok", "message": "http://127.0.0.1:18990/admin/ 可访问（HTTP 200）" }
  ]
}
```

`status` 取值为 `ok`、`warn`、`fail`。

### 退出码

| 退出码 | 含义 |
| --- | --- |
| `0` | 没有失败项（可能有注意项） |
| `1` | 至少一个失败项 |
| `2` | 参数错误 |

### 定时体检

Linux（crontab，每天 08:30 运行并把 JSON 追加到日志）：

```cron
30 8 * * * cd /path/to/rokbot && /usr/bin/node scripts/fork/healthcheck.mjs --home ~/rokbot --json >> /var/log/rokbot-health.log 2>&1
```

Windows（任务计划程序，每天 08:30）：

```powershell
schtasks /Create /SC DAILY /ST 08:30 /TN "RokBot 部署体检" /TR "node C:\rokbot\scripts\fork\healthcheck.mjs --home %USERPROFILE%\rokbot --json"
```

macOS / Linux 也可以配合 `launchd` 或 systemd timer 使用；只要退出码非 0 时告警即可。

### 常见失败项处理

| 失败项 | 处理 |
| --- | --- |
| 找不到 `.env` / `rokbot.json` | 确认 `--home` 路径；新实例先运行 `npx rokbot init ...`（默认 `~/rokbot`） |
| Docker 无法连接 | 启动 Docker Desktop / Docker 服务，确认当前用户有权限；仅用 `native` + `host`/`none` 模式时不需要 Docker |
| 未找到 Host 容器 | 在实例目录运行 `npx rokbot up --home <实例目录>`，或在 `box/` 运行 `docker compose up -d` |
| Host 容器未运行 / unhealthy | 运行 `npx rokbot logs --home <实例目录> --tail 200` 或 `docker compose logs host` 查看原因 |
| Box 容器未运行 | 检查机器资源与日志；若不需要本机 Box，在 `.env` 设置 `ROKBOT_BOX_MODE=remote` 或 `none`（或 `host` 使用宿主机模式） |
| 管理页无法访问 | 确认端口未被防火墙拦截、Host 已启动；远程访问检查反向代理；`npx rokbot status --home <实例目录>` 可快速确认 `/health` |
| 网页版 404 | 源码部署先运行 `pnpm --filter @rokbot/web-ui build` 并确认 `ROKBOT_WEB_DIST` 指向构建产物；直接使用官方 Docker 镜像 / 完整 Host 独立包通常已内置 Web UI |
| 磁盘不足 | 清理构建缓存 / 旧镜像 / 旧备份；至少保留 5 GB |
| 数据备份缺失 | 定期备份 Docker 卷 `host-data`，或在 `/admin/` → 「备份与恢复」导出 JSON 配置备份 |

---

## 三、日常维护命令

```bash
# 同步上游
git fetch upstream && git merge upstream/main && git push origin main

# 初始化（按需选择 native / docker / source）
npx rokbot init --mode docker --box-mode local --start
npx rokbot init --mode native --box-mode host --start

# 状态 / 启停 / 日志 / 诊断 / 更新
npx rokbot status --home ~/rokbot
npx rokbot up --home ~/rokbot
npx rokbot restart --home ~/rokbot
npx rokbot logs --home ~/rokbot --tail 200
npx rokbot doctor --home ~/rokbot
npx rokbot update --check --home ~/rokbot

# 从仓库内的 box/docker-compose.yml 构建并启动
cd box && docker compose up -d --build

# 部署后体检
node scripts/fork/healthcheck.mjs --home ~/rokbot

# 运行体检脚本测试
node --test scripts/fork/healthcheck.test.mjs
```

---

## 四、许可证与合规

- 本 Fork 与上游 `main` 同样使用 **GNU AGPL-3.0-or-later + No Claude Exclusion Rider**（`LicenseRef-AGPL-3.0-or-later-NoClaude`，见 [LICENSE](../LICENSE)）。允许自托管（含团队与企业内部使用）、修改与分享；分发或通过网络提供修改版时，必须按相同条款公开对应源码（AGPL 网络条款），并遵守 No Claude Exclusion Rider。需要免除 AGPL copyleft 义务的商业授权请通过上游仓库页面另行联系。
- `LICENSE` 必须原样保留；分享副本或修改版时必须附带许可证、保留原作者与 RokBot contributors 署名，并注明修改（本 Fork 的修改见 `README.md` 顶部声明、`docs/FORK.md`、`scripts/fork/` 与 `.github/workflows/` 中的 Fork 专属文件）。
- 上游在 2026-12-25 将 `main` 重写为 100% 自研代码，并移除了旧版的 `NOTICE` 与 `LICENSES/ProkBot-Noncommercial-1.0.txt`；旧版 ProkBot 来源说明与旧许可证仅适用于归档的 `legacy-main` 分支。
- 本 Fork 不包含、也不分发官方 Grok Bot 程序文件；与 xAI、官方 Grok Bot、Cursor / Anysphere 无关联。
- 欢迎把通用改进（例如体检脚本里对你有用的检查项）通过 PR 反馈给上游 [hongfaqiu/rokbot](https://github.com/hongfaqiu/rokbot)。
