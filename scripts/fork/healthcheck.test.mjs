// Unit tests for the Fork-only deployment health check (zero dependencies, node:test).
// Run: node --test scripts/fork/healthcheck.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  checkBackup, checkWebAddress, evaluateContainers, evaluateHttp, formatResults,
  parseArgs, parseEnv, probeHost, readState, resolveSettings,
} from './healthcheck.mjs';

test('parseEnv 解析引号、注释、空行与非法键', () => {
  const env = parseEnv([
    '# comment',
    '',
    'ROKBOT_PUBLIC_PORT=18990',
    'ROKBOT_PUBLIC_URL="http://127.0.0.1:18990"',
    "ROKBOT_BOX_MODE='local'",
    'ROKBOT_WEB_PUBLIC_URL=http://127.0.0.1:18990/web/',
    'not a key=value',
    '=novalue',
  ].join('\r\n'));
  assert.deepEqual(env, {
    ROKBOT_PUBLIC_PORT: '18990',
    ROKBOT_PUBLIC_URL: 'http://127.0.0.1:18990',
    ROKBOT_BOX_MODE: 'local',
    ROKBOT_WEB_PUBLIC_URL: 'http://127.0.0.1:18990/web/',
  });
});

test('probeHost 把通配监听地址映射到回环地址', () => {
  assert.equal(probeHost('0.0.0.0'), '127.0.0.1');
  assert.equal(probeHost('::'), '::1');
  assert.equal(probeHost('[::]'), '::1');
  assert.equal(probeHost('127.0.0.1'), '127.0.0.1');
  assert.equal(probeHost(''), '127.0.0.1');
});

test('resolveSettings 计算默认端口、同源探测地址与 native/host 模式', () => {
  const settings = resolveSettings({ ROKBOT_LISTEN_ADDRESS: '0.0.0.0', ROKBOT_PUBLIC_PORT: '18990' });
  assert.equal(settings.project, 'rokbot');
  assert.equal(settings.port, 18990);
  assert.equal(settings.mode, 'native');
  assert.equal(settings.boxMode, 'host');
  assert.equal(settings.expectsBox, false);
  assert.equal(settings.needsDocker, false);
  assert.equal(settings.adminProbeUrl, 'http://127.0.0.1:18990/admin/');
  assert.equal(settings.webProbeUrl, 'http://127.0.0.1:18990/web/');
});

test('resolveSettings 从 rokbot.json 读取 Docker 部署的端口、模式与公开地址', () => {
  const settings = resolveSettings({}, {
    state: { mode: 'docker', port: 18995, publicUrl: 'https://bot.example.com' },
  });
  assert.equal(settings.mode, 'docker');
  assert.equal(settings.port, 18995);
  assert.equal(settings.boxMode, 'local');
  assert.equal(settings.expectsBox, true);
  assert.equal(settings.needsDocker, true);
  assert.equal(settings.publicUrl, 'https://bot.example.com');
  assert.equal(settings.webPublicUrl, 'https://bot.example.com/web/');
  assert.equal(settings.adminProbeUrl, 'http://127.0.0.1:18995/admin/');
  assert.equal(settings.webProbeUrl, 'http://127.0.0.1:18995/web/');
  assert.equal(resolveSettings({}).port, 18990);
});

test('resolveSettings 处理 IPv6 监听地址、remote 与 none（含别名）', () => {
  const remote = resolveSettings({
    ROKBOT_LISTEN_ADDRESS: '::', ROKBOT_PUBLIC_PORT: '18990', ROKBOT_BOX_MODE: 'remote',
  }, { project: 'demo' });
  assert.equal(remote.project, 'demo');
  assert.equal(remote.adminProbeUrl, 'http://[::1]:18990/admin/');
  assert.equal(remote.webProbeUrl, 'http://[::1]:18990/web/');
  assert.equal(remote.expectsBox, false);
  assert.equal(remote.needsDocker, false);

  for (const alias of ['none', 'disabled', 'off', 'no-box', 'nobox']) {
    const settings = resolveSettings({ ROKBOT_BOX_MODE: alias });
    assert.equal(settings.boxMode, 'none');
    assert.equal(settings.expectsBox, false);
    assert.equal(settings.needsDocker, false);
  }
  assert.equal(resolveSettings({ ROKBOT_BOX_MODE: 'local' }).needsDocker, true);
});

test('checkWebAddress 接受同源 /web/ 与未设置的情况，并拒绝非法地址', () => {
  const sameOrigin = checkWebAddress({
    ROKBOT_PUBLIC_URL: 'https://bot.example.com',
    ROKBOT_WEB_PUBLIC_URL: 'https://BOT.example.com:443/web/',
  });
  assert.deepEqual(sameOrigin.map(result => result.status), ['ok', 'ok']);

  const implicit = checkWebAddress({ ROKBOT_PUBLIC_URL: 'https://bot.example.com' });
  assert.deepEqual(implicit.map(result => result.status), ['ok', 'ok']);

  const fromState = checkWebAddress({}, { publicUrl: 'https://bot.example.com' });
  assert.equal(fromState[0].status, 'ok');
  assert.match(fromState[0].message, /bot\.example\.com/);

  const invalidWeb = checkWebAddress({ ROKBOT_WEB_PUBLIC_URL: 'not a url' });
  assert.equal(invalidWeb.filter(result => result.status === 'fail').length, 1);

  const invalidPublic = checkWebAddress({ ROKBOT_PUBLIC_URL: 'ftp://bot.example.com' });
  assert.equal(invalidPublic[0].status, 'fail');
});

test('checkWebAddress 对分源网页版地址给出注意', () => {
  const results = checkWebAddress({
    ROKBOT_PUBLIC_URL: 'https://bot.example.com',
    ROKBOT_WEB_PUBLIC_URL: 'https://web.example.com',
  });
  assert.equal(results[0].status, 'ok');
  assert.equal(results[1].status, 'warn');
});

test('evaluateContainers 报告 Host 与 Box 的运行与健康状态', () => {
  const healthy = evaluateContainers([
    { name: 'rokbot-host', service: 'host', running: true, status: 'running', health: 'healthy', restarts: 0 },
    { name: 'rokbot-box', service: 'box', running: true, status: 'running', health: 'healthy', restarts: 0 },
  ]);
  assert.deepEqual(healthy.map(result => result.status), ['ok', 'ok']);

  const unhealthy = evaluateContainers([
    { name: 'rokbot-host', service: 'host', running: true, status: 'running', health: 'unhealthy', restarts: 2 },
    { name: 'rokbot-box', service: 'box', running: false, status: 'exited', exitCode: 1, restarts: 0 },
  ]);
  assert.equal(unhealthy.filter(result => result.status === 'fail').length, 2);
  assert.equal(unhealthy.filter(result => result.status === 'warn').length, 1);
  assert.ok(unhealthy.every(result => !String(result.message).includes('deploy.py')));
});

test('evaluateContainers 在非本地 Box 模式下不要求 Box', () => {
  const results = evaluateContainers([
    { name: 'rokbot-host', service: 'host', running: true, status: 'running', health: 'healthy', restarts: 0 },
  ], { expectsBox: false });
  assert.deepEqual(results.map(result => result.status), ['ok', 'ok']);
  assert.match(results[1].message, /不需要本机 Box/);
});

test('evaluateHttp 把网页版 404 视为尚未构建的警告', () => {
  const results = evaluateHttp(
    { url: 'http://127.0.0.1:18990/admin/', status: 200, ok: true },
    { url: 'http://127.0.0.1:18990/web/', status: 404, ok: true },
  );
  assert.equal(results[0].status, 'ok');
  assert.equal(results[1].status, 'warn');
  assert.match(results[1].message, /@rokbot\/web-ui/);
});

test('evaluateHttp 报告管理页不可达', () => {
  const results = evaluateHttp(
    { url: 'http://127.0.0.1:18990/admin/', error: 'ECONNREFUSED' },
    { url: 'http://127.0.0.1:18990/web/', error: 'ECONNREFUSED' },
  );
  assert.deepEqual(results.map(result => result.status), ['fail', 'warn']);
});

test('readState 读取 rokbot.json 并忽略缺失或损坏的文件', () => {
  const home = mkdtempSync(path.join(os.tmpdir(), 'rokbot-state-'));
  try {
    assert.equal(readState(home), null);
    writeFileSync(path.join(home, 'rokbot.json'), JSON.stringify({ mode: 'docker', port: 18990 }));
    assert.deepEqual(readState(home), { mode: 'docker', port: 18990 });
    writeFileSync(path.join(home, 'rokbot.json'), '{not json');
    assert.equal(readState(home), null);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('checkBackup 识别最近备份、过期备份与缺失备份', () => {
  const home = mkdtempSync(path.join(os.tmpdir(), 'rokbot-health-'));
  try {
    const missing = checkBackup(home, 'rokbot');
    assert.equal(missing.status, 'warn');

    const backups = path.join(home, 'backups');
    const fresh = path.join(backups, 'rokbot-20261217T000000000000Z');
    mkdirSync(fresh, { recursive: true });
    const now = Date.now();
    const recent = checkBackup(home, 'rokbot', now);
    assert.equal(recent.status, 'warn'); // manifest.json is required for an ok result
    assert.match(recent.message, /manifest\.json/);

    // A manifest-bearing backup directory with a fresh mtime passes.
    writeFileSync(path.join(fresh, 'manifest.json'), '{}');
    assert.equal(checkBackup(home, 'rokbot', now).status, 'ok');

    // The same backup is stale once enough time has passed.
    assert.equal(checkBackup(home, 'rokbot', Date.now() + 16 * 86_400_000).status, 'warn');
    // A backup for a different project does not count.
    assert.equal(checkBackup(home, 'other').status, 'warn');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('formatResults 输出状态标签与对齐文本', () => {
  const lines = formatResults([
    { name: '管理页', status: 'ok', message: '可访问' },
    { name: 'Box', status: 'warn', message: '未运行' },
    { name: 'Host 容器', status: 'fail', message: '退出' },
  ]);
  assert.equal(lines.length, 3);
  assert.match(lines[0], /^\[通过\] 管理页/);
  assert.match(lines[1], /^\[注意\] Box/);
  assert.match(lines[2], /^\[失败\] Host 容器/);
});

test('parseArgs 解析参数并拒绝非法输入', () => {
  assert.deepEqual(parseArgs(['--json', '--home', '~/rokbot', '--project', 'demo', '--timeout', '2500', '--skip-docker', '--skip-http']), {
    json: true, help: false, timeoutMs: 2500, home: '~/rokbot', project: 'demo', skipDocker: true, skipHttp: true,
  });
  assert.equal(parseArgs(['--help']).help, true);
  assert.throws(() => parseArgs(['--timeout', '0']), /正数毫秒/);
  assert.throws(() => parseArgs(['--home']), /缺少取值/);
  assert.throws(() => parseArgs(['--bogus']), /未知参数/);
});
