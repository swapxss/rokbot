<p align="center">
  <a href="https://rokbot.cosfoc.com">
    <img src="docs/images/readme/hero-card.png" width="100%" alt="RokBot：把一整个私有 AI 团队装进你自己的服务器。数据留在本地 · 模型自由选 · 六端无缝接力" />
  </a>
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-Noncommercial%201.0-f59e0b?style=flat-square" alt="License: RokBot Noncommercial License 1.0" /></a>
  <a href="docs/clients.md"><img src="https://img.shields.io/badge/Platforms-macOS%20%7C%20Windows%20%7C%20Linux%20%7C%20iOS%20%7C%20Android%20%7C%20Web-111827?style=flat-square" alt="Platforms: macOS, Windows, Linux, iOS, Android, Web" /></a>
  <a href="#快速开始"><img src="https://img.shields.io/badge/Deploy-Docker%20Compose-0ea5e9?style=flat-square" alt="Deploy: Docker Compose" /></a>
  <a href="https://github.com/qq124414/RokBot-for-HarmonyOS-NEXT"><img src="https://img.shields.io/badge/HarmonyOS%20NEXT-Community%20Beta-0a59f7?style=flat-square" alt="HarmonyOS NEXT: 社区客户端（Beta）" /></a>
</p>

<p align="center">
  <strong>简体中文</strong> ·
  <a href="README.en.md">English (上游原文)</a> ·
  <a href="README.tr.md">Türkçe (上游原文)</a> ·
  <a href="#快速开始">快速开始</a> ·
  <a href="#获取客户端">获取客户端</a> ·
  <a href="#功能介绍">功能介绍</a> ·
  <a href="#完整文档">完整文档</a> ·
  <a href="#来源致谢与许可">来源与许可</a>
</p>

> **来源声明（请先读这一段）**
>
> 本仓库是 [hongfaqiu/rokbot](https://github.com/hongfaqiu/rokbot) 的个人 Fork，由 [swapxss](https://github.com/swapxss) 维护。
> RokBot 原作者为 **hongfaqiu** 及 RokBot contributors；项目衍生自 [ProkBot](https://gitee.com/ahaduoduoduo/ProkBot) 与 [ferretgeek/prokbot-plus](https://github.com/ferretgeek/prokbot-plus)。
> 本 Fork **保留完整提交历史、`LICENSE`、`NOTICE`、`LICENSES/` 及全部上游署名**，未删除或替换任何原作者信息。
> 本 Fork 相对上游的公开改动：重写了这份中文 README（更张扬的项目介绍 + Fork 说明），其余代码与文档与上游保持一致。
> 许可证仍为 **RokBot Noncommercial License 1.0（仅限非商业用途）**，详见下方[来源、致谢与许可](#来源致谢与许可)。

---

<h1 align="center">RokBot：把一整个私有 AI 团队，塞进你自己的服务器</h1>

<p align="center">
  <strong>数据不上云 · 模型随便换 · 六端无缝接力 · 一个人就是一支 AI 军队</strong>
</p>

这不是又一个套壳聊天框，而是一整套**可自托管的 AI 工作台**：Host 跑在你自己的机器上，桌面云电脑、定时任务、流式语音通话、本地画布、多 Bot 群聊、多用户隔离、插件系统、命令行运维……别人按年订阅、按人头收费、按 token 收割的能力，这里一次性全部交到你手里。

一句话总结：**你的服务器，你的模型，你的数据，你的 AI 军团。**

---

## 为什么说它是自托管 AI 的“天花板”

| 别人让你租 | RokBot 直接给你 |
| --- | --- |
| 数据留在厂商云端，隐私靠“承诺” | **数据、记忆、API Key 全部留在自己机器上**，全端关闭遥测 |
| 只能用官方模型，涨价只能忍 | **兼容 OpenAI Chat Completions / Responses / Anthropic Messages**，想接谁接谁，还能配 7 个场景路由 + 最多 8 个备用模型 |
| 单账号、单设备、单线程 | **多用户隔离 + 六端接力（macOS / Windows / Linux / iOS / Android / Web）**，手机发起、电脑继续、网页随时接管 |
| 只有聊天 | **云电脑（Box）、流式语音通话、生图、本地画布、定时任务、6 Bot 群聊、Bot 自管理、输入补全、插件系统、任务进度胶囊** |
| 部署一次折腾三天 | **Docker Compose + 一条命令部署**，自带 `doctor` 体检、初始化、更新、回滚、备份恢复 |

这不是“功能多”，这是把**云厂商的整套 AI 订阅产品**原样搬回了你自己家里。330+ Star、80+ Fork 的上游社区热度，就是最直接的投票。

---

## 硬核能力清单

- **私有部署，数据主权 100%**：Host 跑在本机 Docker 里，Bot 的执行桌面也在本机。模型 API Key 只写不读，凭据脱敏，敏感路径防穿越。
- **模型自由**：兼容三大主流接口格式，7 个场景路由 + 最多 8 个备用模型，支持模型热重载、TTFT / 吞吐观测、CSV 用量报表。模型服务商随便换，永远不被一家绑架。
- **六端全平台客户端**：macOS、Windows、Linux、iOS、Android，以及开箱即用的网页版；社区另维护纯血鸿蒙 HarmonyOS NEXT 原生客户端。
- **云电脑（Box）**：三档多租户模式（共享 / 每用户 / 池化）、多 Box 注册表、按 Bot 绑定、No-Box 模式、Instabox 一键云电脑——Bot 真的能在 Linux 桌面里替你干活。
- **流式语音通话**：大模型吐字即合成播放，通话中实时调音色语速，VAD 滞回 + 麦克风 AGC，延迟低到像在打电话。
- **多用户、细粒度权限**：一台 Host 全家/全团队共用，按人配权限与模型策略、邀请链接、Web 多账号凭证库、可逆回滚，成员之间 Bot 与记忆互不可见。
- **任务进度胶囊 + 主动互动**：Muse 风格悬浮胶囊实时显示执行摘要，停止自动清理；Bot 人格自适应主动问候，支持静默时段。
- **对话体验拉满**：输入建议、行内补全、不限大小文件上传、生图、本地画布（Bot 生成可交互页面并由你的 Host 托管）。
- **Bot 自管理与群聊**：管理记忆、例程、技能，新建 Bot，对话里弹表单；最多 6 个 Bot 在同一群里协作。
- **插件系统与本地编码工作台（实验性）**：聊天页内浮动抽屉、CUA 图形驱动、Orca 界面、Worktree 隔离、历史会话导入。
- **运维不用愁**：`rokbot` 命令行 + `deploy.py`，部署、体检、初始化、更新、回滚、备份、打包收进一个命令；先建新版本再切换，更新失败可回滚。

---

## 快速开始

> TL;DR：一台 4 核 8 GB 的 Linux 或 macOS 机器 + Docker，三条命令直接起飞。

**开始之前你需要：**

| 需要 | 说明 |
| --- | --- |
| 服务器或常开的电脑 | Linux（amd64）或 macOS；ARM64 Linux / Apple Silicon 见[部署指南](docs/deployment.md) |
| Docker | Docker Engine 26.0+，Compose v2.26+ |
| git 和 Python 3.9+ | 运行部署脚本 `host/deploy.py` |
| 模型服务 API Key | 兼容 OpenAI Chat Completions、OpenAI Responses 或 Anthropic Messages 的任意服务 |
| Node.js 22.12+ | 只有生成网页版界面时用到 |

**推荐配置：** 4 核 8 GB 起步（最低 2 核 4 GB），磁盘预留 40 GB 可用空间（镜像约 13 GB）。Host 内存峰值约 0.9 GB，执行桌面约 1.7 GB。

### 1. 部署 Host

```bash
git clone https://github.com/swapxss/rokbot.git rokbot-src
cd rokbot-src/host
python3 deploy.py doctor     # 检查 Docker、Compose 版本、架构和桌面兼容性
python3 deploy.py init       # 写入 ~/rokbot/.env，默认只监听 127.0.0.1:18080
python3 deploy.py up         # 构建并启动 Host 和执行桌面
python3 deploy.py setup-key  # 显示一次性初始化密钥，下一步要用
```

第一次 `up` 会从官方公开来源下载原版文件，严格校验后在本机构建镜像，需要较多磁盘空间，耗时也比之后的更新长。构建完成后一切都在本机，结束时会打印管理页和网页版的地址。

要让局域网或外网的设备连上这台 Host，`init` 时加 `--public-url <客户端里要填的地址>`，需要时再加 `--listen`，详见[部署指南](docs/deployment.md)。

### 2. 设置管理员，接上模型

1. 浏览器打开 `http://127.0.0.1:18080/admin`，输入上一步的初始化密钥，设置管理员密码（12–128 位）。
2. 进入「模型与对外 → 模型」，添加模型服务：选择接口格式，填写 Base URL 和 API Key。
3. 读取模型列表，创建模型档案并测试连接，再把它设为默认路由。

### 3. 打开网页版，开始对话

```bash
cd ..    # 回到仓库根目录
node web/patchers/patch.mjs --upload http://127.0.0.1:18080
```

工具会自动下载并校验锁定版本的官方安装包，生成网页版界面包并安装到你的 Host。管理员密码在终端输入，也可放在 `ROKBOT_ADMIN_PASSWORD` 环境变量里。

装好后回到管理页，打开「网页版」，点右上角「在此浏览器打开」，创建一个 Bot，就可以开始对话了。

### 接下来可以做什么

| 想做的事 | 做法 |
| --- | --- |
| 用桌面或手机客户端 | 按下方[获取客户端](#获取客户端)生成并安装，在管理页「设备与配对」创建 6 位配对码接入 |
| 在别的设备用网页版 | 浏览器打开 `Host 地址/web/`，用 6 位配对码登录 |
| 多人共用一台 Host | 管理员在「系统 → 用户」建号或发邀请链接，见[多用户指南](docs/multi-tenant.md) |
| 从外面连回自己的 Host | 在管理页「远程访问」开启内置 Tailcat 组网，或使用 Tailscale、HTTPS 反向代理，见[常见问题](docs/faq.md) |
| 更新 | `git pull --ff-only` 后到 `host/` 运行 `python3 deploy.py update` |
| 备份 | `python3 deploy.py backup`，恢复步骤见[运维手册](docs/AI-INSTALL.md) |
| 查看状态和日志 | `python3 deploy.py status`、`python3 deploy.py logs` |
| 让 AI 助手替你部署 | 把 [docs/AGENT_DEPLOY.md](docs/AGENT_DEPLOY.md) 发给 Claude Code、Cursor、Codex 等编程助手 |

更多参数、离线安装和分机部署见[部署指南](docs/deployment.md)、[AI 助手部署手册](docs/AGENT_DEPLOY.md)、[高级运维与备份](docs/AI-INSTALL.md)。

---

## 获取客户端

所有客户端都只连接你自己的 Host。本仓库不包含、也不分发安装包：各端都用仓库里的补丁工具，在你自己的电脑上从官方原版安装包生成。以下命令均在仓库根目录运行。

| 平台 | 命令 | 说明 |
| --- | --- | --- |
| 网页版 | `node web/patchers/patch.mjs --upload <Host 地址>` | 就是快速开始的第 3 步 |
| macOS（Apple Silicon） | `node mac/patchers/desktop/patch.mjs` | 生成 `mac/output.noindex/RokBot.app` |
| Windows（x64） | `node windows/patchers/desktop/patch.mjs` | 安装版和便携版输出到 `windows/output/` |
| Linux（x64 / arm64） | `node linux/patchers/desktop/patch.mjs --arch x64` | `.deb`、`.tar.gz` 和便携目录输出到 `linux/output/` |
| Android | `node android/release/patch-android.mjs --input-apk <原版.xapk> --output-apk <输出.apk> --dev-signing --keystore <你的密钥文件>` | 需要自备原版安装包；密钥文件不存在时自动创建 |
| iOS | `python3 ios/release/patch-ios.py --input <已解密.ipa> --output <新目录> --bundle-id dev.rokbot.local` | 需要自备已解密的原版 IPA，生成后用你自己的证书签名安装 |
| HarmonyOS NEXT（社区版 · Beta） | 见 [RokBot-for-HarmonyOS-NEXT](https://github.com/qq124414/RokBot-for-HarmonyOS-NEXT) | 社区独立维护的纯鸿蒙原生客户端（ArkTS / API 26） |

- 装好后，在管理页「电脑与设备 → 设备与配对」创建 6 位配对码，在客户端里填 Host 地址和配对码即可接入。
- 之后的升级可以交给 Host：管理员把新安装包上传到管理页「客户端更新」并发布，已配对的桌面端和安卓会自动检查、校验并升级。
- Android 和 iOS 的原版安装包需自行准备。支持的官方版本、各平台参数和签名细节见[客户端构建与获取指南](docs/clients.md)。

---

## 功能截图与文档

- 完整功能说明：[docs/features.md](docs/features.md)
- 界面截图：[docs/screenshots.md](docs/screenshots.md)
- 语音通话配置：[docs/voice-call-setup.md](docs/voice-call-setup.md)
- 最近更新（2026-12-07，1.7.5）：[docs/releases/2026-12-07.md](docs/releases/2026-12-07.md)
- 宣传片：[docs/media/rokbot-promo.mp4](docs/media/rokbot-promo.mp4)

### 完整文档导航

| 文档 | 内容 |
| --- | --- |
| [docs/features.md](docs/features.md) | 全部功能说明 |
| [docs/screenshots.md](docs/screenshots.md) | 安卓、桌面端与管理页截图 |
| [docs/cli.md](docs/cli.md) | `rokbot` 命令行：部署、管理员、环境检查、更新回滚、打包 |
| [docs/migrate-from-grokbot.md](docs/migrate-from-grokbot.md) | 从 Grok Bot 迁移 Bot、记忆、技能、例程与聊天记录 |
| [docs/usage-report.md](docs/usage-report.md) | 用量报表接口与界面结构 |
| [docs/multi-tenant.md](docs/multi-tenant.md) | 多用户部署：角色、隔离、迁移与回滚、Box、已知局限 |
| [docs/multi-tenant-troubleshooting.md](docs/multi-tenant-troubleshooting.md) | 多用户排障手册 |
| [docs/deployment.md](docs/deployment.md) | 部署步骤、脚本参数、初始化与模型配置 |
| [docs/clients.md](docs/clients.md) | 支持版本、各端构建命令与 Host 分发 |
| [docs/architecture-overview.md](docs/architecture-overview.md) | 架构概览 |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | 完整技术架构与目录结构 |
| [docs/faq.md](docs/faq.md) | 常见问题与分发合规说明 |
| [docs/voice-call-setup.md](docs/voice-call-setup.md) | 语音通话配置教程 |
| [docs/AGENT_DEPLOY.md](docs/AGENT_DEPLOY.md) | 写给 AI 编程助手的部署手册 |
| [docs/AI-INSTALL.md](docs/AI-INSTALL.md) | 部署、日常运维与备份恢复 |
| [docs/PATCHING_WORKFLOW.md](docs/PATCHING_WORKFLOW.md) | 补丁基线与维护流程 |
| [docs/REBRAND_COMPAT.md](docs/REBRAND_COMPAT.md) | 重命名对照与旧环境迁移（英文） |
| [tests/e2e/README.md](tests/e2e/README.md) | 端到端测试运行方法 |
| [SECURITY.md](SECURITY.md) | 漏洞报告与部署安全建议 |

---

## 与上游项目的区别（上游原文对比表）

RokBot 衍生自上游开源项目 [ProkBot](https://gitee.com/ahaduoduoduo/ProkBot) 与 [ferretgeek/prokbot-plus](https://github.com/ferretgeek/prokbot-plus)（详见 [NOTICE](NOTICE)）。

| 维度 | 官方版 | ProkBot | prokbot-plus | RokBot |
| --- | --- | --- | --- | --- |
| 部署与管理后台 | 官方云端 | 自托管 Docker | 自托管，支持 ARM64 与备份恢复 | 自托管 + 源码构建/镜像，5 组 24 页管理后台与运行诊断 |
| 多用户与权限 | 单人账号 | 单用户 | 单用户 | 多用户隔离、单次邀请链接、按人权限开关与模型策略、可逆回滚 |
| 执行电脑（Box） | 官方云端 | 单容器本地 Docker | 单容器本地 Docker | 三档多租户 Box（共享/每用户/池）、多 Box 注册表、按 Bot 绑定或 No-Box、Instabox 一键云电脑 |
| 模型路由与统计 | 仅官方模型 | 自选模型 | 单 Bot 路由与备用 | 7 个场景路由（含主动互动）+ 最多 8 备用、模型热重载、TTFT/吞吐与 CSV 用量报表 |
| 任务与主动协作 | 官方云端 | 无 | 无 | Muse 风格任务进度胶囊（显隐可控/停止清理）+ 人格自适应主动互动与静默时段 |
| 客户端与升级 | 官方各端 | macOS、iOS | 新增 Windows 与网页版 | 六端（含 Linux 与原生安卓）、桌面增量自动更新、Web 多账号与移动端对齐 |
| 对话与 Bot | 官方云端功能 | 基础对话与云电脑 | 应用目录、Webhook、用量统计 | 输入建议与行内补全、本地画布、Bot 自管理、6 Bot 群聊、本机文件/GUI 接管、实验性插件宿主与页内编码抽屉 |
| 隐私与安全 | 官方账号与遥测 | 关闭遥测 | 关闭遥测 | 全端关闭遥测，API Key 只写不读，凭据脱敏与敏感路径防穿越 |

---

## 路线图

| 功能 | 说明 | 状态 |
| --- | --- | --- |
| iOS 功能同步 | iOS 客户端同步输入补全、画布 App 内打开与分享等新功能 | 开发中 |

---

## 来源、致谢与许可

**本仓库是 Fork，不是原创。** 所有核心设计与绝大部分代码来自以下项目与贡献者：

- 上游仓库：[hongfaqiu/rokbot](https://github.com/hongfaqiu/rokbot)，作者 **hongfaqiu** 及 RokBot contributors
- 上游项目：[ProkBot](https://gitee.com/ahaduoduoduo/ProkBot)（ProkBot contributors）
- 上游项目：[ferretgeek/prokbot-plus](https://github.com/ferretgeek/prokbot-plus)（ProkBot Plus contributors）
- 感谢社区开发者 `@qq124414` 独立维护纯鸿蒙原生客户端 [RokBot-for-HarmonyOS-NEXT](https://github.com/qq124414/RokBot-for-HarmonyOS-NEXT)
- 感谢 `rakazo` 在自托管部署方面的工作

**本 Fork 的改动：** 仅重写 `README.md`（新增 Fork 来源声明、更完整的特性介绍与文档导航）；`README.en.md`、`README.tr.md` 为上游原文，未作改动。未修改任何源代码、许可证与上游声明文件。

**许可证：** [RokBot Noncommercial License 1.0](LICENSE)（SPDX: `LicenseRef-RokBot-Noncommercial-1.0`）。允许个人使用、自托管、学习、修改与非商业分发；**禁止任何商业用途**。分享副本或修改版时必须附带 `LICENSE` 与 `NOTICE`，保留版权、上游及第三方声明，并注明修改。上游 ProkBot 部分同时受 [ProkBot Noncommercial License 1.0](LICENSES/ProkBot-Noncommercial-1.0.txt) 约束。完整声明见 [NOTICE](NOTICE)，合规说明见 [docs/faq.md](docs/faq.md)。

**免责声明：** RokBot 是独立的开源项目，与 xAI、官方 Grok Bot 及 Cursor / Anysphere 没有任何关联，也未获得其认可；Grok、Grok Bot 及相关名称和标志归各自权利人所有。本仓库不包含也不分发官方 Grok Bot 程序文件。安全问题请按 [SECURITY.md](SECURITY.md) 报告。
