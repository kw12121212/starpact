// 更新状态控制器：自动检查一次性与 24 小时限频、开关持久化、自动失败静默 / 手动失败可见、防抖、进行中不重复
import { describe, expect, it } from 'vitest';
import { createUpdateController, type UpdateController } from '../../src/platform/updateController';
import { AUTO_CHECK_INTERVAL_MS, MANUAL_CHECK_DEBOUNCE_MS, type HttpResult, type UpdateTransport } from '../../src/platform/updateCheck';
import { SETTINGS_KEY, type SettingsBackend } from '../../src/platform/settings';
import { UPDATE_CACHE_KEY } from '../../src/platform/updateCache';

type Mem = SettingsBackend & { map: Map<string, string> };

function memory(): Mem {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
  };
}

function clock(start = 1_700_000_000_000): { now: () => number; advance: (ms: number) => void } {
  let t = start;
  return { now: () => t, advance: (ms) => (t += ms) };
}

const release = (tag: string): Record<string, unknown> => ({
  tag_name: tag,
  body: '- 更新',
  html_url: `https://github.com/kw12121212/starpact/releases/tag/${tag}`,
  published_at: '2026-12-26T10:59:35Z',
});

function stub(version: string, respond: () => HttpResult | Promise<HttpResult>): UpdateTransport & { calls: number } {
  const t: UpdateTransport & { calls: number } = {
    calls: 0,
    async getVersion() {
      return version;
    },
    async fetchLatestRelease() {
      t.calls += 1;
      return respond();
    },
  };
  return t;
}

const ok = (body: unknown, status = 200): HttpResult => ({ ok: true, status, body });

function setup(respond: () => HttpResult | Promise<HttpResult>, opts: { version?: string; mem?: Mem | null; start?: number } = {}) {
  const mem = opts.mem === undefined ? memory() : opts.mem;
  const t = stub(opts.version ?? '0.3.0', respond);
  const c = clock(opts.start);
  const controller = createUpdateController({ transport: t, backend: mem, now: c.now });
  return { t, mem, c, controller };
}

/** 让已启动的检查走到「请求已发出」那一步 */
async function settle(): Promise<void> {
  for (let i = 0; i < 10; i += 1) await Promise.resolve();
}

const stored = (mem: Mem | null): Record<string, unknown> | null => (mem ? JSON.parse(mem.map.get(SETTINGS_KEY) ?? 'null') : null);

describe('createUpdateController 自动检查', () => {
  it('首次：界面就绪后检查一次，记录尝试时间并持久化；24 小时内再触发不重复；满 24 小时再检查', async () => {
    const { t, mem, c, controller } = setup(() => ok(release('v0.3.0')));
    await controller.autoCheck();
    expect(t.calls).toBe(1);
    expect(controller.getState()).toMatchObject({ phase: 'up-to-date', currentVersion: '0.3.0', autoCheck: true, lastCheckedAt: c.now() });
    expect(stored(mem)).toEqual({ lastUpdateCheckAt: c.now() });
    c.advance(AUTO_CHECK_INTERVAL_MS - 1);
    await controller.autoCheck();
    expect(t.calls).toBe(1);
    c.advance(1);
    await controller.autoCheck();
    expect(t.calls).toBe(2);
    expect(stored(mem)).toEqual({ lastUpdateCheckAt: c.now() });
  });

  it('发现更高版本 → available 并带最新版信息', async () => {
    const { controller } = setup(() => ok(release('v0.4.0')));
    await controller.autoCheck();
    expect(controller.getState()).toMatchObject({ phase: 'available', latest: { version: '0.4.0' } });
  });

  it('自动检查失败静默：记为 error 但不标记可见；失败也计入限频', async () => {
    const { t, mem, c, controller } = setup(() => ({ ok: false, code: 'TIMEOUT' }));
    await controller.autoCheck();
    expect(controller.getState()).toMatchObject({ phase: 'error', errorCode: 'TIMEOUT', errorVisible: false });
    expect(stored(mem)).toEqual({ lastUpdateCheckAt: c.now() });
    await controller.autoCheck();
    expect(t.calls).toBe(1);
  });

  it('开关关闭时不自动请求；开关状态持久化且保留静音；重新开启后恢复检查', async () => {
    const mem = memory();
    mem.map.set(SETTINGS_KEY, JSON.stringify({ muted: true }));
    const { t, c, controller } = setup(() => ok(release('v0.3.0')), { mem });
    controller.setAutoCheck(false);
    expect(controller.getState().autoCheck).toBe(false);
    expect(stored(mem)).toEqual({ muted: true, autoUpdateCheck: false });
    await controller.autoCheck();
    expect(t.calls).toBe(0);
    c.advance(AUTO_CHECK_INTERVAL_MS);
    await controller.autoCheck();
    expect(t.calls).toBe(0);
    controller.setAutoCheck(true);
    expect(stored(mem)).toEqual({ muted: true, autoUpdateCheck: true });
    await controller.autoCheck();
    expect(t.calls).toBe(1);
    expect(stored(mem)).toEqual({ muted: true, autoUpdateCheck: true, lastUpdateCheckAt: c.now() });
  });

  it('启动时读到已保存的关闭状态：不再自动请求', async () => {
    const mem = memory();
    mem.map.set(SETTINGS_KEY, JSON.stringify({ muted: false, autoUpdateCheck: false }));
    const { t, controller } = setup(() => ok(release('v0.3.0')), { mem });
    expect(controller.getState().autoCheck).toBe(false);
    await controller.autoCheck();
    expect(t.calls).toBe(0);
  });

  it('重复设置同一个开关值不写存储', async () => {
    const mem = memory();
    const { controller } = setup(() => ok(release('v0.3.0')), { mem });
    controller.setAutoCheck(true);
    expect(mem.map.has(SETTINGS_KEY)).toBe(false);
  });
});

describe('createUpdateController 手动检查', () => {
  it('不受 24 小时间隔限制；失败时显示原因（可见）', async () => {
    let fail = false;
    const { t, c, controller } = setup(() => (fail ? { ok: false, code: 'RATE_LIMITED' } : ok(release('v0.3.0'))));
    await controller.autoCheck();
    fail = true;
    await controller.checkManually();
    expect(t.calls).toBe(2);
    expect(controller.getState()).toMatchObject({ phase: 'error', errorCode: 'RATE_LIMITED', errorVisible: true });
    fail = false;
    c.advance(MANUAL_CHECK_DEBOUNCE_MS);
    await controller.checkManually();
    expect(controller.getState()).toMatchObject({ phase: 'up-to-date', errorVisible: false, errorCode: null });
  });

  it('短防抖：防抖窗口内的第二次点击不请求；过了窗口再点才请求', async () => {
    const { t, c, controller } = setup(() => ok(release('v0.3.0')));
    await controller.checkManually();
    c.advance(MANUAL_CHECK_DEBOUNCE_MS - 1);
    await controller.checkManually();
    expect(t.calls).toBe(1);
    c.advance(1);
    await controller.checkManually();
    expect(t.calls).toBe(2);
  });

  it('开关关闭时手动检查仍可用', async () => {
    const { t, controller } = setup(() => ok(release('v0.4.0')));
    controller.setAutoCheck(false);
    await controller.checkManually();
    expect(t.calls).toBe(1);
    expect(controller.getState().phase).toBe('available');
  });
});

describe('createUpdateController 并发与副作用', () => {
  it('检查进行中：自动与手动的再次触发都不重复请求，结果落地后可再检查', async () => {
    let release_: () => void = () => undefined;
    const pending = new Promise<void>((resolve) => {
      release_ = resolve;
    });
    const { t, c, controller } = setup(() => pending.then(() => ok(release('v0.4.0'))));
    const first = controller.autoCheck();
    expect(controller.getState().phase).toBe('checking');
    await settle();
    expect(t.calls).toBe(1);
    await controller.autoCheck();
    await controller.checkManually();
    expect(t.calls).toBe(1);
    release_();
    await first;
    expect(controller.getState().phase).toBe('available');
    c.advance(MANUAL_CHECK_DEBOUNCE_MS);
    await controller.checkManually();
    expect(t.calls).toBe(2);
  });

  it('只写设置键与更新缓存键，不触碰对局存档键', async () => {
    const mem = memory();
    const { controller } = setup(() => ok(release('v0.4.0')), { mem });
    controller.setAutoCheck(false);
    await controller.checkManually();
    expect([...mem.map.keys()].sort()).toEqual([SETTINGS_KEY, UPDATE_CACHE_KEY].sort());
  });

  it('没有持久化存储也能工作且不抛错', async () => {
    const { controller } = setup(() => ({ ok: false, code: 'NETWORK_ERROR' }), { mem: null });
    await controller.autoCheck();
    expect(controller.getState()).toMatchObject({ phase: 'error', errorVisible: false });
  });

  it('订阅者在每次状态变化时被通知，退订后不再通知', async () => {
    const { controller } = setup(() => ok(release('v0.4.0')));
    let n = 0;
    const off = controller.subscribe(() => {
      n += 1;
    });
    await controller.autoCheck();
    expect(n).toBeGreaterThanOrEqual(2); // checking + 结果
    off();
    const before = n;
    controller.setAutoCheck(false);
    expect(n).toBe(before);
  });

  it('对外暴露的是同一份状态对象的只读快照语义：getState 引用随变化更新', async () => {
    const { controller } = setup(() => ok(release('v0.4.0')));
    const a = controller.getState();
    await controller.autoCheck();
    expect(controller.getState()).not.toBe(a);
    expect(a.phase).toBe('idle');
  });
});

describe('已知更新在重启后保留', () => {
  const knownBody = (tag: string) => ({ tag, version: tag.replace(/^v/, ''), notes: 'n', htmlUrl: `https://github.com/kw12121212/starpact/releases/tag/${tag}`, publishedAt: null });

  it('发现新版本后重启：不发请求即显示入口；之后检查已是最新则清除', async () => {
    const mem = memory();
    const first = setup(() => ok(release('v0.4.0')), { mem });
    await first.controller.autoCheck();
    expect(JSON.parse(mem.map.get(UPDATE_CACHE_KEY) ?? 'null')).toMatchObject({ version: '0.4.0' });
    // 重启：同一份存储、新的控制器；24 小时内不自动检查，入口来自缓存
    const second = setup(() => ok(release('v0.3.0')), { mem });
    await settle();
    expect(second.controller.getState()).toMatchObject({ phase: 'available', currentVersion: '0.3.0', latest: { version: '0.4.0' } });
    expect(second.t.calls).toBe(0);
    // 满间隔后的检查发现已是最新（新版本已装上）：清除缓存
    second.c.advance(AUTO_CHECK_INTERVAL_MS);
    await second.controller.autoCheck();
    expect(second.controller.getState().phase).toBe('up-to-date');
    expect(JSON.parse(mem.map.get(UPDATE_CACHE_KEY) ?? 'null')).toBeNull();
  });

  it('检查失败不清除已知更新；手动失败时已知更新仍在', async () => {
    const mem = memory();
    mem.map.set(UPDATE_CACHE_KEY, JSON.stringify(knownBody('v0.4.0')));
    const { controller } = setup(() => ({ ok: false, code: 'NETWORK_ERROR' }), { mem });
    await settle();
    expect(controller.getState().phase).toBe('available');
    await controller.checkManually();
    expect(controller.getState()).toMatchObject({ phase: 'error', errorVisible: true, latest: { version: '0.4.0' } });
    expect(JSON.parse(mem.map.get(UPDATE_CACHE_KEY) ?? 'null')).toMatchObject({ version: '0.4.0' });
  });

  it('缓存不比当前版本新、或内容损坏/非法时一律忽略', async () => {
    const mem = memory();
    mem.map.set(UPDATE_CACHE_KEY, JSON.stringify(knownBody('v0.4.0')));
    const same = setup(() => ok(release('v0.4.0')), { mem, version: '0.4.0' });
    await settle();
    expect(same.controller.getState().phase).toBe('idle');
    const newer = setup(() => ok(release('v0.4.0')), { mem, version: '0.5.0' });
    await settle();
    expect(newer.controller.getState().phase).toBe('idle');
    for (const bad of [
      '{broken',
      'null',
      '[]',
      JSON.stringify({ ...knownBody('v9.0.0'), htmlUrl: 'https://evil.example/x' }),
      JSON.stringify({ ...knownBody('next'), version: 'nope' }),
      JSON.stringify({ tag: 'v9.0.0', version: '9.0.0', htmlUrl: 'https://github.com/kw12121212/starpact/releases' }),
    ]) {
      mem.map.set(UPDATE_CACHE_KEY, bad);
      const { controller } = setup(() => ok(release('v0.3.0')), { mem });
      await settle();
      expect(controller.getState().phase, bad).toBe('idle');
      expect(controller.getState().latest, bad).toBeNull();
    }
  });

  it('读不到当前版本时不凭缓存判定，避免误报', async () => {
    const mem = memory();
    mem.map.set(UPDATE_CACHE_KEY, JSON.stringify(knownBody('v0.4.0')));
    const { controller } = setup(() => ok(release('v0.3.0')), { mem, version: '' });
    await settle();
    expect(controller.getState()).toMatchObject({ phase: 'idle', latest: null, currentVersion: '' });
  });
});

describe('控制器类型与导入', () => {
  it('导出的工厂返回完整接口', () => {
    const controller: UpdateController = createUpdateController({
      transport: stub('1.0.0', () => ok(release('v1.0.0'))),
      backend: null,
    });
    expect(Object.keys(controller).sort()).toEqual(['autoCheck', 'checkManually', 'getState', 'setAutoCheck', 'subscribe']);
  });
});
