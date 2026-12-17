(() => {
  'use strict';

  const life = StarlightLife;
  const CONFIG_KEY = 'phone_starlight_mac_v1';
  const fields = ['kind', 'name', 'satiety', 'mood', 'energy', 'cleanliness', 'hydration', 'bond',
    'xp', 'level', 'coins', 'owned', 'equipped', 'pats', 'feeds', 'sleeping', 'adoptedAt', 'lastTick',
    'xwlWalkUntil', 'xwlLastWalkAt'];
  const knownIslands = new Set(StarlightDestinations.map(island => island.id));
  let timer, running = false, failures = 0;
  let statusText = '';

  function config() {
    return life.read(CONFIG_KEY, { url: '', token: '', ack: '', last: 0 });
  }

  function endpoint(input) {
    const text = input.trim();
    if (!text) return '';
    const url = new URL(text);
    const loopback = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname);
    if ((url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback)) ||
      url.username || url.password || url.search || url.hash) {
      throw new Error('请用 HTTPS 地址，或用本机 http://127.0.0.1。地址内不填写令牌。');
    }
    return url.href.replace(/\/+$/, '');
  }

  function setStatus(message) {
    statusText = message;
    document.querySelectorAll('[data-xwl-sync-status]').forEach(output => { output.textContent = message; });
  }

  function optionsEqual(a, b) {
    return a.url === b.url && a.token === b.token;
  }

  const goodStamp = value => Array.isArray(value) && value.length === 2 && Number.isSafeInteger(value[0]) &&
    value[0] >= 0 && typeof value[1] === 'string' && value[1].length <= 81;

  function safePet(record) {
    if (!record || !goodStamp(record.stamp) || !record.value || typeof record.value !== 'object') return null;
    const value = {};
    for (const field of fields) {
      const item = record.value[field];
      if (field === 'kind' && ['cat', 'dog', 'rabbit'].includes(item)) value[field] = item;
      else if (field === 'name' && typeof item === 'string') value[field] = item.slice(0, 20);
      else if (field === 'owned' && Array.isArray(item)) value[field] = item.filter(x => typeof x === 'string' && x.length <= 32).slice(0, 60);
      else if (field === 'equipped' && item && typeof item === 'object') value[field] = Object.fromEntries(
        Object.entries(item).filter(([key, val]) => ['head', 'eye', 'neck', 'hand', 'bg', 'bed', 'skin'].includes(key) && typeof val === 'string' && val.length <= 32));
      else if (field === 'sleeping' && typeof item === 'boolean') value[field] = item;
      else if (!['kind','name','owned','equipped','sleeping'].includes(field) && Number.isFinite(item) && item >= 0) value[field] = item;
    }
    if (!value.name) value.name = '小伙伴';
    return { stamp: record.stamp, value };
  }

  function safeSnapshot(input) {
    if (!input || input.version !== 1 || !input.visits || Array.isArray(input.visits)) throw new Error('Mac 返回的存档格式不受支持。');
    const visits = {};
    for (const [id, item] of Object.entries(input.visits)) {
      if (!knownIslands.has(id) || !item || !goodStamp(item.stamp) || !Number.isSafeInteger(item.first) || item.first <= 0) continue;
      visits[id] = { first: item.first, stamp: item.stamp, note: String(item.note ?? '').slice(0, 240) };
    }
    return { version: 1, pet: safePet(input.pet), visits };
  }

  function snapshot() {
    const pet = life.pet();
    return safeSnapshot({
      version: 1,
      pet: pet ? { stamp: pet.xwlEdited || [pet.adoptedAt || 0, life.device], value: pet } : null,
      visits: life.load().visits
    });
  }

  function order(a, b) {
    return a[0] - b[0] || (a[1] === b[1] ? 0 : a[1] > b[1] ? 1 : -1);
  }

  function merge(local, remote) {
    const visits = { ...remote.visits };
    for (const [id, record] of Object.entries(local.visits)) {
      const other = visits[id];
      visits[id] = !other ? record : { ...(order(record.stamp, other.stamp) >= 0 ? record : other),
        first: Math.min(record.first, other.first) };
    }
    const pet = !remote.pet || (local.pet && order(local.pet.stamp, remote.pet.stamp) >= 0) ? local.pet : remote.pet;
    return { version: 1, pet, visits };
  }

  function signature(state) {
    return JSON.stringify([state.pet?.stamp || null,
      Object.entries(state.visits).sort(([a], [b]) => a.localeCompare(b)).map(([id, visit]) => [id, visit.first, visit.stamp])]);
  }

  function apply(snapshotToSave) {
    const local = snapshot();
    const next = merge(local, snapshotToSave);
    if (next.pet && (!local.pet || order(next.pet.stamp, local.pet.stamp) > 0)) {
      const pet = life.pet() || {};
      for (const field of fields) delete pet[field];
      if (!GroupW.catSave({ ...pet, ...next.pet.value, xwlEdited: next.pet.stamp }, { remote: true }))
        throw new Error('浏览器无法写入宠物存档。');
    }
    if (signature({ pet: null, visits: local.visits }) !== signature({ pet: null, visits: next.visits })) {
      const state = life.load();
      state.visits = next.visits;
      if (!life.write(life.LIFE_KEY, state)) throw new Error('浏览器无法写入旅行护照。');
    }
    life.notify();
  }

  async function request(cfg, path, { method = 'GET', body } = {}) {
    const headers = { Accept: 'application/json' };
    if (path !== '/v1/health' && cfg.token) headers.Authorization = 'Bearer ' + cfg.token;
    if (body) headers['Content-Type'] = 'application/json';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    try {
      const response = await fetch(cfg.url + path, { method, headers, body: body && JSON.stringify(body),
        signal: controller.signal, cache: 'no-store', credentials: 'omit', redirect: 'error' });
      if (response.status === 409) return { conflict: true };
      if (response.status === 401) throw new Error('Mac 令牌校验失败。');
      if (!response.ok) throw new Error('Mac 返回 HTTP ' + response.status + '。');
      return await response.json();
    } catch (error) {
      if (error instanceof TypeError || error.name === 'AbortError') throw new Error('连接 Mac 超时或地址暂不可达。');
      throw error;
    } finally { clearTimeout(timeout); }
  }

  async function health(cfg) {
    const response = await request(cfg, '/v1/health');
    if (response.protocol !== 1 || response.status !== 'ok') throw new Error('地址没有返回受支持的同步协议。');
  }

  async function exchange(cfg) {
    await health(cfg);
    for (let attempt = 0; attempt < 3; attempt++) {
      const received = await request(cfg, '/v1/state');
      if (!Number.isSafeInteger(received.revision) || received.revision < 0) throw new Error('Mac 的存档版本无效。');
      const remote = safeSnapshot(received.snapshot);
      if (!optionsEqual(config(), cfg)) return;
      const proposed = merge(snapshot(), remote);
      const incoming = signature(proposed) === signature(remote) ? received :
        await request(cfg, '/v1/state', { method: 'PUT', body: { baseRevision: received.revision, snapshot: proposed } });
      if (incoming.conflict) continue;
      if (!optionsEqual(config(), cfg)) return;
      const serverState = safeSnapshot(incoming.snapshot);
      apply(serverState);
      if (!life.write(CONFIG_KEY, { ...cfg, ack: signature(serverState), last: Date.now() }))
        throw new Error('浏览器无法保存同步进度。');
      return;
    }
    throw new Error('两端同时在写存档，稍后重试。');
  }

  function schedule(ms = 3000) {
    clearTimeout(timer);
    if (!config().url) return;
    timer = setTimeout(() => sync(), ms);
  }

  async function sync() {
    if (running) return;
    const cfg = config();
    if (!cfg.url) { setStatus('本机模式 · 存档保存在此浏览器'); return; }
    if (!navigator.onLine) { setStatus('离线 · 待同步操作已留在本机'); return; }
    running = true;
    setStatus('正在同步…');
    try {
      if (navigator.locks) await navigator.locks.request('xwl-mac-sync', () => optionsEqual(config(), cfg) && exchange(cfg));
      else await exchange(cfg);
      failures = 0;
      if (optionsEqual(config(), cfg)) {
        setStatus(signature(snapshot()) === config().ack ? '已同步 · ' + new Date(config().last).toLocaleTimeString('zh-CN') : '本机有新进度 · 等待同步');
      }
    } catch (error) {
      failures += 1;
      if (optionsEqual(config(), cfg)) setStatus(error.message + ' 存档已留在本机。');
    } finally {
      running = false;
      const latest = config();
      schedule(!optionsEqual(latest, cfg) || (!failures && latest.ack !== signature(snapshot())) ? 2500 :
        failures ? Math.min(120000, 5000 * 2 ** (failures - 1)) : 45000);
    }
  }

  function open(win, header) {
    const existing = win.querySelector('#st-sub-mac-sync');
    if (existing) return;
    const cfg = config();
    const wrapper = document.createElement('div');
    wrapper.className = 'st-sub show';
    wrapper.id = 'st-sub-mac-sync';
    wrapper.innerHTML = header + '<section class="xwl-sync"><p>同步共享宠物和世界小岛护照。所有操作先保存在本机。</p>' +
      '<form><label>Mac API 地址<input name="url" placeholder="https://… 或 http://127.0.0.1:8765" spellcheck="false" autocomplete="off"></label>' +
      '<label>连接令牌<input name="token" type="password" placeholder="Mac 服务的访问令牌" autocomplete="off"></label>' +
      '<div class="xwl-sync-actions"><button type="submit" class="xwl-primary">保存连接</button><button type="button" class="xwl-quiet" data-sync>立即同步</button>' +
      '<button type="button" class="xwl-quiet" data-unlink>关闭同步</button></div></form><p role="status" data-xwl-sync-status></p>' +
      '<label class="xwl-sync-boot">开机动画 <input type="checkbox" data-xwl-boot></label></section>';
    win.append(wrapper);
    const form = wrapper.querySelector('form');
    const url = form.elements.url;
    const token = form.elements.token;
    url.value = cfg.url;
    token.value = cfg.token;
    const boot = wrapper.querySelector('[data-xwl-boot]');
    boot.checked = GroupIntro.load().enabled;
    boot.onchange = () => GroupIntro.save({ enabled: boot.checked });
    setStatus(statusText || (cfg.url ? '等待连接' : '本机模式 · 存档保存在此浏览器'));
    form.onsubmit = event => {
      event.preventDefault();
      try {
        const previous = config();
        const next = { url: endpoint(url.value), token: token.value.trim(), ack: '', last: 0 };
        if (next.url && !next.token) throw new Error('请输入 Mac 服务启动时使用的令牌。');
        if (!next.url) next.token = '';
        if (!life.write(CONFIG_KEY, optionsEqual(previous, next) ? previous : next)) throw new Error('浏览器无法保存连接。');
        failures = 0;
        sync();
      } catch (error) { setStatus(error.message); }
    };
    wrapper.querySelector('[data-sync]').onclick = () => sync();
    wrapper.querySelector('[data-unlink]').onclick = () => {
      if (!life.write(CONFIG_KEY, { url: '', token: '', ack: '', last: 0 })) { setStatus('浏览器无法保存连接。'); return; }
      clearTimeout(timer);
      url.value = token.value = '';
      setStatus('本机模式 · 存档保存在此浏览器');
    };
  }

  document.addEventListener('xwl-life-changed', () => {
    if (!running && !failures) schedule();
  });
  window.addEventListener('online', () => sync());
  window.addEventListener('storage', event => {
    if (event.key === CONFIG_KEY && !config().url) schedule();
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !failures) schedule(); });
  window.StarlightSync = { open };
  schedule(4500);
})();
