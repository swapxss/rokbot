#!/usr/bin/env node
// RokBot Fork 专属：部署后体检脚本（Fork-only post-deployment health check）。
// 与上游 `rokbot doctor` / `rokbot status` 互补：
// 本脚本在部署完成后检查“这个实例现在是不是真的健康”。
//
// 零依赖，Node.js 20+。在仓库根目录运行：
//   node scripts/fork/healthcheck.mjs
//   node scripts/fork/healthcheck.mjs --json
//   node scripts/fork/healthcheck.mjs --home ~/rokbot --project rokbot --timeout 5000
//
// 详细说明与定时运行示例见 docs/FORK.md。
// 安全约定：不打印 .env 内容或任何密钥，只探测白名单内的非敏感地址与端口。
import { existsSync, readFileSync, readdirSync, statfsSync, statSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const GB = 1024 ** 3;
const MIN_ENGINE = [26, 0, 0];
const MIN_COMPOSE = [2, 26, 0];
const MIN_NODE_MAJOR = 20;
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const RESULT_LABEL = { ok: '[通过]', warn: '[注意]', fail: '[失败]' };

export const HELP = `RokBot Fork 部署体检脚本

用法：
  node scripts/fork/healthcheck.mjs [选项]

选项：
  --home <目录>       实例目录（含 .env / rokbot.json）；默认 $ROKBOT_HOME 或 ~/rokbot
  --project <名称>    Docker Compose 项目名；默认 rokbot
  --timeout <毫秒>    Docker 与 HTTP 探测超时；默认 5000
  --json              输出机器可读的 JSON 报告
  --skip-docker       跳过 Docker 与容器检查（例如在另一台机器上只探测 HTTP）
  --skip-http         跳过管理页与网页版的 HTTP 探测
  -h, --help          显示本帮助

检查项：
  Node.js 版本、源码版本、实例配置、对外与网页版地址、Docker Engine / Compose
  （仅 Docker 或容器 Box 模式）、Host 容器、Box 容器、管理页（/admin/）、
  网页版（/web/）、磁盘空间、备份新鲜度。

退出码：
  0  没有失败项（可能有需要注意的警告项）
  1  存在失败项
  2  参数错误
`;

export const ok = (name, message, detail) => ({ name, status: 'ok', message, ...(detail ? { detail } : {}) });
export const warn = (name, message, detail) => ({ name, status: 'warn', message, ...(detail ? { detail } : {}) });
export const fail = (name, message, detail) => ({ name, status: 'fail', message, ...(detail ? { detail } : {}) });

export function expandHome(value) {
  if (!value) return value;
  if (value === '~') return os.homedir();
  if (value.startsWith('~/') || value.startsWith('~\\')) return path.join(os.homedir(), value.slice(2));
  return value;
}

export function parseArgs(argv) {
  const opts = {
    json: false, help: false, timeoutMs: 5000, home: null, project: null,
    skipDocker: false, skipHttp: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const value = () => {
      const next = argv[++i];
      if (next === undefined) throw new Error(`参数 ${arg} 缺少取值`);
      return next;
    };
    if (arg === '--json') opts.json = true;
    else if (arg === '--help' || arg === '-h') opts.help = true;
    else if (arg === '--skip-docker') opts.skipDocker = true;
    else if (arg === '--skip-http') opts.skipHttp = true;
    else if (arg === '--home') opts.home = value();
    else if (arg === '--project') opts.project = value();
    else if (arg === '--timeout') {
      const timeout = Number(value());
      if (!Number.isFinite(timeout) || timeout <= 0) throw new Error('--timeout 需要正数毫秒');
      opts.timeoutMs = timeout;
    } else throw new Error(`未知参数：${arg}（--help 查看用法）`);
  }
  return opts;
}

/** Parses the simple KEY=VALUE lines written by rokbot init. */
export function parseEnv(text) {
  const env = {};
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;
    let value = line.slice(eq + 1).trim();
    if (value.length >= 2 && value[0] === value[value.length - 1] && (value[0] === '"' || value[0] === "'")) {
      value = value.slice(1, -1);
    }
    env[key] = value;
  }
  return env;
}

export function probeHost(listen) {
  const raw = String(listen || '127.0.0.1').replace(/^\[|\]$/g, '');
  if (!raw || raw === '0.0.0.0') return '127.0.0.1';
  if (raw === '::') return '::1';
  return raw;
}

export function originOf(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return `${url.protocol}//${url.host}`.toLowerCase();
  } catch {
    return null;
  }
}

export function resolveSettings(env, { project, state } = {}) {
  const declaredMode = String(state?.mode || '').toLowerCase();
  const rawPort = env.ROKBOT_PUBLIC_PORT || env.ROKBOT_PORT || env.PORT || state?.port || 18990;
  const port = Number(rawPort) || 18990;
  const rawBoxMode = String(
    env.ROKBOT_BOX_MODE || state?.boxMode || (declaredMode === 'docker' ? 'local' : 'host'),
  ).toLowerCase();
  const boxMode = ['none', 'disabled', 'off', 'no-box', 'nobox'].includes(rawBoxMode) ? 'none' : rawBoxMode;
  const mode = declaredMode || (boxMode === 'local' ? 'docker' : 'native');
  const listen = env.ROKBOT_LISTEN_ADDRESS || env.HOST || state?.listen || (mode === 'docker' ? '0.0.0.0' : '127.0.0.1');
  const host = probeHost(listen);
  const authority = host.includes(':') ? `[${host}]` : host;
  const origin = `http://${authority}:${port}`;
  const publicUrl = env.ROKBOT_PUBLIC_URL || state?.publicUrl || null;
  const webPublicUrl = env.ROKBOT_WEB_PUBLIC_URL || (publicUrl ? `${String(publicUrl).replace(/\/+$/, '')}/web/` : null);
  const expectsBox = boxMode === 'local';
  return {
    project: project || env.ROKBOT_COMPOSE_PROJECT || 'rokbot',
    port,
    listen,
    host,
    mode,
    boxMode,
    publicUrl,
    webPublicUrl,
    adminProbeUrl: `${origin}/admin/`,
    webProbeUrl: `${origin}/web/`,
    expectsBox,
    needsDocker: mode === 'docker' || boxMode === 'local',
  };
}

export function checkWebAddress(env, state = null) {
  const results = [];
  const publicUrl = String(env.ROKBOT_PUBLIC_URL || state?.publicUrl || '').trim();
  const webUrl = String(env.ROKBOT_WEB_PUBLIC_URL || '').trim();
  const publicOrigin = publicUrl ? originOf(publicUrl) : null;
  if (publicUrl && !publicOrigin) {
    results.push(fail('对外地址', 'ROKBOT_PUBLIC_URL 不是合法的 HTTP(S) 地址'));
  } else if (publicUrl) {
    results.push(ok('对外地址', `使用 ${publicUrl.replace(/\/+$/, '')}`));
  } else {
    results.push(ok('对外地址', '未设置 ROKBOT_PUBLIC_URL，按本机监听地址访问'));
  }
  if (!webUrl) {
    results.push(ok('网页版地址', '由 Host 在同一地址的 /web/ 提供'));
    return results;
  }
  const webOrigin = originOf(webUrl);
  if (!webOrigin) {
    results.push(fail('网页版地址', 'ROKBOT_WEB_PUBLIC_URL 不是合法的 HTTP(S) 地址'));
  } else if (publicOrigin && publicOrigin !== webOrigin) {
    results.push(warn('网页版地址', `ROKBOT_WEB_PUBLIC_URL 与 ROKBOT_PUBLIC_URL 不同源；新版 Host 默认在 ${publicUrl.replace(/\/+$/, '')}/web/ 提供网页版，请确认反向代理配置`));
  } else {
    results.push(ok('网页版地址', `使用 ${webUrl}`));
  }
  return results;
}

function dockerRun(args, timeoutMs) {
  const result = spawnSync('docker', args, { encoding: 'utf8', timeout: timeoutMs, windowsHide: true });
  const reason = result.error
    ? (result.error.code === 'ENOENT' ? '找不到 docker 命令' : result.error.message)
    : (result.stderr || '').trim().split('\n')[0] || '';
  return { status: result.status, stdout: result.stdout || '', error: result.error ? reason : null, reason };
}

function versionTuple(text) {
  const match = /(\d+)\.(\d+)(?:\.(\d+))?/.exec(text ?? '');
  return match ? [Number(match[1]), Number(match[2]), Number(match[3] ?? 0)] : null;
}

function atLeast(actual, minimum) {
  for (let i = 0; i < 3; i++) {
    if (actual[i] !== minimum[i]) return actual[i] > minimum[i];
  }
  return true;
}

export function checkDocker(opts = {}) {
  const timeoutMs = Math.max(opts.timeoutMs || 5000, 10_000);
  if (opts.skipDocker) {
    return { available: false, results: [warn('Docker', '已跳过 Docker 检查（--skip-docker）')] };
  }
  const results = [];
  const info = dockerRun(['info', '--format', '{{.ServerVersion}}'], timeoutMs);
  if (info.error || info.status !== 0) {
    results.push(fail('Docker', `无法连接 Docker daemon：${info.error || info.reason || '未知错误'}；确认 Docker 正在运行且当前用户有权限`));
    return { available: false, results };
  }
  const engine = info.stdout.trim();
  const engineVersion = versionTuple(engine);
  results.push(engineVersion && atLeast(engineVersion, MIN_ENGINE)
    ? ok('Docker Engine', engine)
    : warn('Docker Engine', `${engine || '未知版本'} 低于 26；Bot 在执行桌面读取记忆的功能会关闭`));

  const compose = dockerRun(['compose', 'version', '--short'], timeoutMs);
  const composeVersion = versionTuple(compose.stdout.trim());
  if (compose.error || compose.status !== 0 || !composeVersion) {
    results.push(fail('Docker Compose', `找不到 Compose v2 插件（docker compose）${compose.error ? `：${compose.error}` : ''}`));
  } else if (!atLeast(composeVersion, MIN_COMPOSE)) {
    results.push(fail('Docker Compose', `${compose.stdout.trim()} 过旧，需要 ${MIN_COMPOSE.join('.')}+`));
  } else {
    results.push(ok('Docker Compose', compose.stdout.trim()));
  }
  return { available: true, results };
}

export function inspectContainers(project, timeoutMs = 10_000) {
  const ps = dockerRun(['ps', '-aq', '--filter', `label=com.docker.compose.project=${project}`], timeoutMs);
  if (ps.error || ps.status !== 0) return { error: ps.error || ps.reason || 'docker ps 失败' };
  const ids = ps.stdout.split(/\s+/).filter(Boolean);
  if (!ids.length) return { containers: [] };
  const inspect = dockerRun(['inspect', ...ids], Math.max(timeoutMs, 10_000));
  if (inspect.error || inspect.status !== 0) return { error: inspect.error || inspect.reason || 'docker inspect 失败' };
  try {
    const list = JSON.parse(inspect.stdout);
    return {
      containers: list.map(container => ({
        name: String(container.Name || '').replace(/^\//, ''),
        service: container.Config?.Labels?.['com.docker.compose.service'] || '',
        status: container.State?.Status || 'unknown',
        running: Boolean(container.State?.Running),
        health: container.State?.Health?.Status || null,
        exitCode: container.State?.ExitCode ?? null,
        restarts: container.RestartCount ?? 0,
        startedAt: container.State?.StartedAt || null,
      })),
    };
  } catch (error) {
    return { error: `解析 docker inspect 输出失败（${error.message}）` };
  }
}

export function evaluateContainers(containers, { expectsBox = true } = {}) {
  const results = [];
  const byService = new Map(containers.map(container => [container.service || container.name, container]));

  const host = byService.get('host');
  if (!host) {
    results.push(fail('Host 容器', '未找到 Host 容器（rokbot-host）；先运行 rokbot up 或在实例目录执行 docker compose up -d'));
  } else if (!host.running) {
    results.push(fail('Host 容器', `未运行（state=${host.status}${host.exitCode ? `，退出码 ${host.exitCode}` : ''}）；检查 rokbot logs 或 docker compose logs host`));
  } else if (host.health === 'unhealthy') {
    results.push(fail('Host 容器', '运行中但健康检查为 unhealthy；检查 rokbot logs 或 docker compose logs host'));
  } else if (host.health === 'starting') {
    results.push(warn('Host 容器', '运行中，健康检查仍是 starting，稍后重试'));
  } else {
    results.push(ok('Host 容器', host.health === 'healthy'
      ? `运行中，健康检查 healthy（${host.name}）`
      : `运行中（${host.name}，容器未配置健康检查）`));
  }
  if (host && host.restarts > 0) {
    results.push(warn('Host 稳定性', `Host 容器已重启 ${host.restarts} 次，建议查看日志`));
  }

  if (!expectsBox) {
    results.push(ok('Box 容器', '非本地 Box 模式（ROKBOT_BOX_MODE=host/remote/none），不需要本机 Box 容器'));
    return results;
  }

  const box = byService.get('box');
  if (!box) {
    results.push(fail('Box 容器', '未找到执行桌面容器（Box，rokbot-box）；确认是 ROKBOT_BOX_MODE=local 的 Docker 部署，并用 docker compose ps 查看'));
  } else if (!box.running) {
    results.push(fail('Box 容器', `未运行（state=${box.status}）；检查 rokbot logs 或 docker compose logs box`));
  } else if (box.health === 'unhealthy') {
    results.push(fail('Box 容器', '运行中但健康检查为 unhealthy；检查日志'));
  } else if (box.health === 'starting') {
    results.push(warn('Box 容器', '运行中，健康检查仍是 starting，稍后重试'));
  } else {
    results.push(ok('Box 容器', box.health ? `运行中，健康检查 ${box.health}（${box.name}）` : `运行中（${box.name}）`));
  }
  if (box && box.restarts > 0) {
    results.push(warn('Box 稳定性', `Box 容器已重启 ${box.restarts} 次，建议查看日志`));
  }
  return results;
}

export async function probeHttp(url, timeoutMs = 5000) {
  try {
    const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(timeoutMs) });
    try { await response.body?.cancel(); } catch { /* body already consumed or empty */ }
    return { status: response.status, ok: response.status < 500 };
  } catch (error) {
    const reason = error?.name === 'TimeoutError'
      ? `超时（${timeoutMs} ms）`
      : error?.cause?.code || error?.message || String(error);
    return { error: reason };
  }
}

const WEB_HINT = '确认已构建 @rokbot/web-ui 并正确设置 ROKBOT_WEB_DIST（源码构建：pnpm --filter @rokbot/web-ui build；或使用带 Web UI 的官方 Docker 镜像 / 完整 Host 独立包）';

export function evaluateHttp(admin, web) {
  const results = [];
  if (admin.error) {
    results.push(fail('管理页', `无法访问 ${admin.url}（${admin.error}）；确认 Host 已启动且端口未被防火墙拦截`));
  } else if (admin.ok) {
    results.push(ok('管理页', `${admin.url} 可访问（HTTP ${admin.status}）`));
  } else {
    results.push(fail('管理页', `${admin.url} 返回 HTTP ${admin.status}`));
  }

  if (web.error) {
    results.push(warn('网页版', `无法访问 ${web.url}（${web.error}）；网页版可能尚未构建或 Host 未挂载 web-dist；${WEB_HINT}`));
  } else if (web.status === 404) {
    results.push(warn('网页版', `${web.url} 返回 404，网页版静态资源不可用；${WEB_HINT}`));
  } else if (web.ok || [301, 302, 307, 308].includes(web.status)) {
    results.push(ok('网页版', `${web.url} 可访问（HTTP ${web.status}）`));
  } else {
    results.push(warn('网页版', `${web.url} 返回 HTTP ${web.status}`));
  }
  return results;
}

export function checkDisk(directory) {
  let target = directory;
  while (!existsSync(target) && path.dirname(target) !== target) target = path.dirname(target);
  try {
    const stats = statfsSync(target);
    const free = Number(stats.bavail) * Number(stats.bsize);
    const text = `${target} 可用 ${(free / GB).toFixed(1)} GB`;
    if (free < 5 * GB) return fail('磁盘空间', `${text}，不足 5 GB`);
    if (free < 30 * GB) return warn('磁盘空间', `${text}；同机部署建议至少 30 GB（镜像、构建缓存和备份另占空间）`);
    return ok('磁盘空间', text);
  } catch (error) {
    return warn('磁盘空间', `无法读取 ${target} 的磁盘信息（${error.code ?? error.message}）`);
  }
}

export function checkBackup(home, project, now = Date.now()) {
  const dir = path.join(home, 'backups');
  if (!existsSync(dir)) {
    return warn('数据备份', `尚无备份目录 ${dir}；新版未内置完整数据备份命令：Docker 部署请定期备份 host-data 卷，或在 /admin/ 的“备份与恢复”中导出 JSON 配置备份`);
  }
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch (error) {
    return warn('数据备份', `无法读取 ${dir}（${error.code ?? error.message}）`);
  }
  const backups = entries
    .filter(entry => entry.isDirectory() && entry.name.startsWith(`${project}-`))
    .map(entry => {
      const full = path.join(dir, entry.name);
      let mtimeMs = 0;
      try { mtimeMs = statSync(full).mtimeMs; } catch { /* directory vanished */ }
      return { name: entry.name, mtimeMs, hasManifest: existsSync(path.join(full, 'manifest.json')) };
    })
    .filter(entry => entry.mtimeMs > 0)
    .sort((a, b) => b.mtimeMs - a.mtimeMs);
  if (!backups.length) {
    return warn('数据备份', `在 ${dir} 下没有找到项目 ${project} 的备份；Docker 部署请备份 host-data 卷，或在 /admin/ 导出 JSON 配置备份`);
  }
  const latest = backups[0];
  const ageDays = Math.max(0, Math.floor((now - latest.mtimeMs) / 86_400_000));
  const label = `最近备份 ${latest.name}（${ageDays} 天前，共 ${backups.length} 份）`;
  if (!latest.hasManifest) return warn('数据备份', `${label} 缺少 manifest.json，恢复前请确认备份是否完整`);
  if (ageDays > 30) return warn('数据备份', `${label}，已超过 30 天；尽快创建新备份`);
  if (ageDays > 14) return warn('数据备份', `${label}，建议尽快做一次新备份`);
  return ok('数据备份', label);
}

function checkRepoInfo() {
  if (!existsSync(path.join(REPO_ROOT, '.git'))) return null;
  const head = spawnSync('git', ['-C', REPO_ROOT, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8', timeout: 5000 });
  if (head.status !== 0) return warn('源码版本', '无法读取当前提交（git rev-parse 失败）');
  const branchResult = spawnSync('git', ['-C', REPO_ROOT, 'rev-parse', '--abbrev-ref', 'HEAD'], { encoding: 'utf8', timeout: 5000 });
  const branch = (branchResult.stdout || '').trim() || 'HEAD';
  return ok('源码版本', `${branch} @ ${head.stdout.trim()}`);
}

export function readState(home) {
  const file = path.join(home, 'rokbot.json');
  if (!existsSync(file)) return null;
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export async function runHealthcheck(opts = {}) {
  const home = path.resolve(expandHome(opts.home || process.env.ROKBOT_HOME || path.join(os.homedir(), 'rokbot')));
  const timeoutMs = opts.timeoutMs || 5000;
  const envPath = path.join(home, '.env');
  const statePath = path.join(home, 'rokbot.json');
  const composePath = path.join(home, 'docker-compose.yml');
  const savedState = readState(home);
  const hasEnv = existsSync(envPath);
  const hasCompose = existsSync(composePath);
  const fallbackState = savedState || (hasCompose ? { mode: 'docker' } : null);
  const results = [];

  const nodeMajor = Number(process.versions.node.split('.')[0]);
  results.push(nodeMajor >= MIN_NODE_MAJOR
    ? ok('Node.js', `v${process.versions.node}`)
    : warn('Node.js', `v${process.versions.node} 较旧，建议使用 Node.js ${MIN_NODE_MAJOR}+`));
  const repoInfo = checkRepoInfo();
  if (repoInfo) results.push(repoInfo);

  if (!hasEnv && !fallbackState) {
    results.push(fail('实例配置', `找不到 ${envPath}、${statePath} 或 ${composePath}；先运行 npx rokbot init 创建实例，或用 --home 指定实例目录`));
    return { ok: false, home, project: opts.project || 'rokbot', generatedAt: new Date().toISOString(), results };
  }

  const env = hasEnv ? parseEnv(readFileSync(envPath, 'utf8')) : {};
  const settings = resolveSettings(env, { project: opts.project, state: fallbackState });
  if (hasEnv) {
    results.push(ok('实例配置', `已读取 ${envPath}（项目 ${settings.project}，模式 ${settings.mode} / Box ${settings.boxMode}）`));
  } else if (savedState) {
    results.push(warn('实例配置', `未找到 ${envPath}，已读取 ${statePath}（项目 ${settings.project}，模式 ${settings.mode} / Box ${settings.boxMode}）`));
  } else {
    results.push(warn('实例配置', `未找到 ${envPath} 与 ${statePath}，按 ${composePath} 的 Docker Compose 部署检查（项目 ${settings.project}）`));
  }
  if (!env.ROKBOT_PUBLIC_PORT && !env.ROKBOT_PORT && !env.PORT && !savedState?.port) {
    results.push(warn('公开端口', '未设置 ROKBOT_PUBLIC_PORT / PORT，按默认 18990 处理'));
  }
  results.push(...checkWebAddress(env, savedState));

  if (settings.needsDocker) {
    const docker = checkDocker({ skipDocker: Boolean(opts.skipDocker), timeoutMs });
    results.push(...docker.results);
    if (docker.available) {
      const inspected = inspectContainers(settings.project, Math.max(timeoutMs, 10_000));
      if (inspected.error) {
        results.push(fail('容器列表', `无法读取项目 ${settings.project} 的容器：${inspected.error}`));
      } else {
        results.push(...evaluateContainers(inspected.containers, { expectsBox: settings.expectsBox }));
      }
    }
  } else {
    results.push(ok('Docker', `当前部署（${settings.mode} / ${settings.boxMode}）无需本机 Docker`));
  }

  if (opts.skipHttp) {
    results.push(warn('HTTP 探测', '已跳过管理页与网页版探测（--skip-http）'));
  } else {
    const [adminProbe, webProbe] = await Promise.all([
      probeHttp(settings.adminProbeUrl, timeoutMs).then(result => ({ ...result, url: settings.adminProbeUrl })),
      probeHttp(settings.webProbeUrl, timeoutMs).then(result => ({ ...result, url: settings.webProbeUrl })),
    ]);
    results.push(...evaluateHttp(adminProbe, webProbe));
  }

  results.push(checkDisk(home));
  results.push(checkBackup(home, settings.project));
  const failed = results.filter(result => result.status === 'fail').length;
  return {
    ok: failed === 0,
    home,
    project: settings.project,
    generatedAt: new Date().toISOString(),
    results,
  };
}

export function displayWidth(text) {
  return [...text].reduce((total, char) => total + (/[\u2E80-\uFFFF]/.test(char) ? 2 : 1), 0);
}

export function formatResults(results) {
  const column = Math.max(...results.map(result => displayWidth(result.name))) + 2;
  return results.map(result => `${RESULT_LABEL[result.status]} ${result.name}${' '.repeat(Math.max(0, column - displayWidth(result.name)))}${result.message}${result.detail ? `（${result.detail}）` : ''}`);
}

export async function main(argv = process.argv.slice(2)) {
  let opts;
  try {
    opts = parseArgs(argv);
  } catch (error) {
    process.stderr.write(`错误：${error.message}\n`);
    return 2;
  }
  if (opts.help) {
    process.stdout.write(HELP);
    return 0;
  }
  const report = await runHealthcheck(opts);
  if (opts.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    const failed = report.results.filter(result => result.status === 'fail').length;
    const warned = report.results.filter(result => result.status === 'warn').length;
    const summary = failed
      ? `${failed} 项失败，${warned} 项需要注意。`
      : `部署健康${warned ? `，${warned} 项需要注意` : '，全部通过'}。`;
    process.stdout.write([
      `RokBot 部署体检（实例目录 ${report.home}，项目 ${report.project}）`,
      '',
      ...formatResults(report.results),
      '',
      summary,
    ].join('\n') + '\n');
  }
  return report.ok ? 0 : 1;
}

const invokedPath = process.argv[1] ? pathToFileURL(path.resolve(process.argv[1])).href : '';
if (invokedPath && import.meta.url === invokedPath) {
  main().then(code => { process.exitCode = code; }).catch(error => {
    process.stderr.write(`错误：${error?.stack ?? error}\n`);
    process.exitCode = 1;
  });
}
