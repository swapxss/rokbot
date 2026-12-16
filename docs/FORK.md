# RokBot Fork 中文指南

本仓库是 [hongfaqiu/rokbot](https://github.com/hongfaqiu/rokbot) 的个人 Fork，由 [swapxss](https://github.com/swapxss) 维护。
所有核心功能、架构设计与绝大部分代码均来自上游作者 **hongfaqiu** 及 RokBot contributors，以及上游项目 [ProkBot](https://gitee.com/ahaduoduoduo/ProkBot) 与 [ferretgeek/prokbot-plus](https://github.com/ferretgeek/prokbot-plus)。

这份文档只介绍 **这个 Fork 额外增加的内容** 与日常维护方式；部署、客户端、模型配置等请直接看[主 README](../README.md)和 [docs/features.md](features.md)。

## 新增内容一览

| 新增 | 位置 | 作用 |
| --- | --- | --- |
| 自动同步上游 | [`.github/workflows/sync-upstream.yml`](../.github/workflows/sync-upstream.yml) | 每天自动把上游 `main` 合并进本 Fork，也可手动触发 |
| 部署体检脚本 | [`scripts/fork/healthcheck.mjs`](../scripts/fork/healthcheck.mjs) | 部署完成后检查实例是否真正健康，输出 `[通过]/[注意]/[失败]` 报告或 JSON |
| 体检脚本单元测试 | [`scripts/fork/healthcheck.test.mjs`](../scripts/fork/healthcheck.test.mjs) | 零依赖 `node:test`，由 [Fork tools](../.github/workflows/fork-tools.yml) 工作流自动运行 |
| 中文增强文档 | 本文件 | Fork 使用、同步、体检、排障与合规说明 |
| 更燃的中文 README | [`README.md`](../README.md) | 重写的中文介绍，保留完整来源声明 |

除上述新增文件与重写的中文 `README.md` 外，未修改任何上游源代码、`LICENSE`、`NOTICE`、`LICENSES/` 或 `README.en.md`、`README.tr.md`。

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
- 同步由 `GITHUB_TOKEN` 推送，GitHub 不会因此再次触发 `release.yml` 等 `push` 工作流，不会把一次同步误当成正式发布。

### 合并冲突怎么办

大多数时候上游只改代码和文档，会自动合并。但由于本 Fork 重写过 `README.md`，上游若也修改 `README.md`，可能出现冲突。此时同步任务会失败并给出提示，在本地解决即可：

```bash
git fetch upstream
git merge upstream/main
# 编辑冲突文件，保留本 Fork 的 README 结构，同时吸收上游新增的功能说明
git add README.md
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

它和上游自带的两个 `doctor` 是互补关系：

| 工具 | 时机 | 关注点 |
| --- | --- | --- |
| `python3 host/deploy.py doctor` | 部署前 | Docker、Compose、架构、执行桌面兼容性、端口、已有卷 |
| `rokbot doctor` | 部署前 / 打包前 | Node、Docker、Git/Python、证书、安卓签名、打包依赖 |
| **`scripts/fork/healthcheck.mjs`** | **部署后** | 实例 `.env`、Host/Box 容器状态与健康检查、管理页/网页版可达性、磁盘、备份新鲜度 |

### 前置要求

- Node.js 20+（与 `rokbot` CLI 要求一致；仅用于运行脚本，不需 `npm install`）
- Docker 可用（除非加 `--skip-docker`）
- 已有一个部署好的实例（默认 `~/rokbot`，可用 `--home` 指定）

### 快速使用

在仓库根目录运行：

```bash
# 人读报告
node scripts/fork/healthcheck.mjs

# 机器可读 JSON（适合定时任务或监控）
node scripts/fork/healthcheck.mjs --json

# 指定实例目录、项目名与超时
node scripts/fork/healthcheck.mjs --home ~/rokbot --project rokbot --timeout 5000

# 只探测 HTTP，不查 Docker
node scripts/fork/healthcheck.mjs --skip-docker

# 查看帮助
node scripts/fork/healthcheck.mjs --help
```

### 参数

| 参数 | 默认 | 说明 |
| --- | --- | --- |
| `--home <目录>` | `$ROKBOT_HOME` 或 `~/rokbot` | 实例目录（含 `.env` 与 `backups/`） |
| `--project <名称>` | `.env` 的 `ROKBOT_PROJECT`，否则 `rokbot` | Compose 项目名 |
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
| 实例配置 | 找不到 `.env` → 失败；否则显示项目名与路径 |
| 网页版地址 | 设置 `ROKBOT_WEB_PUBLIC_URL` 且与 `ROKBOT_PUBLIC_URL` 同源 → 失败；否则通过 |
| Docker Engine | 无法连接 → 失败；低于 26 → 注意 |
| Docker Compose | 缺失或低于 2.26 → 失败 |
| Host 容器 | 缺失 / 未运行 / `unhealthy` → 失败；`starting` → 注意；历史重启次数 > 0 → 注意 |
| Box 容器 | 本地模式缺失 / 未运行 / `unhealthy` → 失败；`ROKBOT_MODE=remote`（仅 Host 模式）不要求 Box |
| 管理页 | `http://<探测地址>:<端口>/admin` 可访问且非 5xx → 通过；否则失败 |
| 网页版 | `/web/` 可访问 → 通过；404 或无法连接 → 注意（通常是网页版界面包尚未上传） |
| 磁盘空间 | `< 5 GB` → 失败；`< 30 GB` → 注意 |
| 数据备份 | `backups/<项目>-*` 最新一份：缺失 / 缺少 `manifest.json` / 超过 14 或 30 天 → 注意；正常 → 通过 |

探测地址说明：监听 `0.0.0.0` 时探测 `127.0.0.1`，监听 `::` 时探测 `::1`，其余按 `.env` 中 `ROKBOT_LISTEN_ADDRESS` 探测。脚本**不会打印 `.env` 内容或任何密钥**。

### 输出示例（示意）

```text
RokBot 部署体检（实例目录 /home/me/rokbot，项目 rokbot）

[通过] Node.js        v22.12.0
[通过] 源码版本       main @ 52e1550
[通过] 实例配置       已读取 /home/me/rokbot/.env（项目 rokbot）
[通过] 网页版地址     使用独立端口（管理端口 + 1）
[通过] Docker Engine  27.3.1
[通过] Docker Compose v2.29.7
[通过] Host 容器      运行中，健康检查 healthy（rokbot-host-1）
[通过] Box 容器       运行中，健康检查 healthy（rokbot-box-1）
[通过] 管理页         http://127.0.0.1:18080/admin 可访问（HTTP 200）
[注意] 网页版         http://127.0.0.1:18081/web/ 返回 404，网页版界面包尚未上传；运行 node web/patchers/patch.mjs --upload <Host 地址>
[通过] 磁盘空间       /home/me/rokbot 可用 42.6 GB
[注意] 数据备份       尚无备份目录 /home/me/rokbot/backups；运行 python3 deploy.py backup 创建第一份备份

部署健康，2 项需要注意。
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
    { "name": "管理页", "status": "ok", "message": "http://127.0.0.1:18080/admin 可访问（HTTP 200）" }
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
30 8 * * * cd /path/to/rokbot && /usr/bin/node scripts/fork/healthcheck.mjs --json >> /var/log/rokbot-health.log 2>&1
```

Windows（任务计划程序，每天 08:30）：

```powershell
schtasks /Create /SC DAILY /ST 08:30 /TN "RokBot 部署体检" /TR "node D:\opencodex\rokbot\scripts\fork\healthcheck.mjs --json"
```

macOS / Linux 也可以配合 `launchd` 或 systemd timer 使用；只要退出码非 0 时告警即可。

### 常见失败项处理

| 失败项 | 处理 |
| --- | --- |
| 找不到 `.env` | 确认 `--home` 路径；新实例先运行 `python3 deploy.py init` |
| Docker 无法连接 | 启动 Docker Desktop / Docker 服务，确认当前用户有权限 |
| 未找到 Host 容器 | 在实例所在机器运行 `python3 deploy.py up`（或 `rokbot up`） |
| Host 容器未运行 / unhealthy | `python3 deploy.py logs`（或 `rokbot logs`）查看原因 |
| Box 容器未运行 | 检查机器资源与日志；若确实是仅 Host 部署，在 `.env` 设置 `ROKBOT_MODE=remote` |
| 管理页无法访问 | 确认端口未被防火墙拦截、Host 已启动；远程访问检查反向代理 |
| 网页版 404 | 运行 `node web/patchers/patch.mjs --upload <Host 地址>` 上传界面包 |
| 磁盘不足 | 清理构建缓存 / 旧镜像 / 旧备份；至少保留 5 GB |

---

## 三、日常维护命令

```bash
# 同步上游
git fetch upstream && git merge upstream/main && git push origin main

# 部署 / 更新 / 日志 / 备份
cd host
python3 deploy.py status
python3 deploy.py update
python3 deploy.py logs
python3 deploy.py backup

# 部署后体检
cd ..
node scripts/fork/healthcheck.mjs

# 运行体检脚本测试
node --test scripts/fork/healthcheck.test.mjs
```

---

## 四、许可证与合规

- 本 Fork 与上游同样使用 **RokBot Noncommercial License 1.0**（见 [LICENSE](../LICENSE)），**仅限非商业用途**；上游 ProkBot 部分同时受 [ProkBot Noncommercial License 1.0](../LICENSES/ProkBot-Noncommercial-1.0.txt) 约束。
- `LICENSE`、`NOTICE`、`LICENSES/` 必须原样保留；分享副本或修改版时必须附带这些文件、保留原作者与上游署名、注明修改。
- 本 Fork 不包含、也不分发官方 Grok Bot 程序文件；与 xAI、官方 Grok Bot、Cursor / Anysphere 无关联。
- 欢迎把通用改进（例如体检脚本里对你有用的检查项）通过 PR 反馈给上游 [hongfaqiu/rokbot](https://github.com/hongfaqiu/rokbot)。
