(() => {
  'use strict';

  const LIFE_KEY = 'phone_starlight_life_v1';
  const DEVICE_KEY = 'phone_starlight_device_v1';
  const HOUR = 3600000;
  const WALK_DURATION = 10 * 60000;
  const STARTER = { cat: '阿橘', dog: '栗子', rabbit: '雪球' };
  const ACTIONS = {
    pat: { label: '摸摸', icon: 'heart', message: '眯起眼睛，把脑袋又凑近了一点。', xp: 3, gains: { mood: 8, bond: 3, pats: 1 } },
    feed: { label: '喂食', icon: 'bowl', message: '吃完一碗饭，认真地舔了舔嘴。', xp: 8, needs: 'satiety', gains: { satiety: 25, mood: 3, bond: 2, feeds: 1 } },
    water: { label: '喝水', icon: 'drop', message: '水碗泛起小小的涟漪。', xp: 5, needs: 'hydration', gains: { hydration: 32 } },
    bath: { label: '洗澡', icon: 'spark', message: '甩掉泡泡，毛茸茸的又香起来了。', xp: 7, needs: 'cleanliness', gains: { cleanliness: 34, bond: 2 } },
    play: { label: '玩耍', icon: 'ball', message: '叼回彩球，盼着你再抛一次。', xp: 10, energy: 15, gains: { mood: 16, energy: -10, satiety: -5, bond: 3 } },
    walk: { label: '散步', icon: 'compass', message: '带上小背包出门了，十分钟后回来。', xp: 0, energy: 25, gains: { energy: -8, hydration: -5 } },
    sleep: { label: '睡觉', icon: 'moon', message: '在软垫上团成一颗小毛球。', xp: 0, gains: {} }
  };

  function read(key, fallback = null) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
  }
  function id() {
    return globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2) + Date.now().toString(36);
  }
  const device = read(DEVICE_KEY) || id();
  write(DEVICE_KEY, device);
  const clamp = value => Math.min(100, Math.max(0, value));

  function load() {
    const state = read(LIFE_KEY, {});
    return { last: 0, events: [], visits: {}, ...state };
  }
  function changed() {
    document.dispatchEvent(new Event('xwl-life-changed'));
  }
  function notify() {
    document.dispatchEvent(new Event('xwl-life-settled'));
  }
  function editStamp(previous) {
    return [Math.max(Date.now(), (previous?.[0] || 0) + 1), device];
  }
  function pet() {
    return GroupW.catLoad();
  }
  function adopt(kind, name) {
    if (pet() || !Object.hasOwn(STARTER, kind)) return false;
    const now = Date.now();
    return GroupW.catSave({
      kind, name: name.trim().slice(0, 20) || STARTER[kind],
      satiety: 70, mood: 74, energy: 72, cleanliness: 86, hydration: 82, bond: 0,
      xp: 0, level: 1, coins: 0, owned: [], equipped: {}, pats: 0, feeds: 0,
      adoptedAt: now, lastTick: now
    });
  }

  function activity(name) {
    const rule = ACTIONS[name];
    const now = Date.now();
    const current = GroupW.catTick(pet(), now);
    if (!current || !rule) return { ok: false, text: '先领养一只小伙伴。' };
    if (current.xwlWalkUntil > now) return { ok: false, text: '还在散步，回来就能一起玩。' };
    if (name === 'walk' && current.xwlLastWalkAt && now - current.xwlLastWalkAt < 20 * 60000)
      return { ok: false, text: '刚刚散步回来，休息二十分钟再出门。' };
    if (rule.energy && current.energy < rule.energy) return { ok: false, text: '精力有点低，先睡一会儿吧。' };
    if (rule.needs && (current[rule.needs] ?? 85) >= 97)
      return { ok: false, text: { satiety: '肚子已经饱啦。', hydration: '现在还不渴。', cleanliness: '毛发已经洗得干干净净。' }[rule.needs] };
    const waking = name === 'sleep' && current.sleeping;
    current.sleeping = name === 'sleep' && !waking;
    if (name === 'walk') current.xwlWalkUntil = now + WALK_DURATION;
    for (const [key, amount] of Object.entries(rule.gains)) {
      const value = (current[key] ?? ({ hydration: 82, cleanliness: 86 }[key] || 0)) + amount;
      current[key] = key === 'feeds' || key === 'pats' ? value : clamp(value);
    }
    if (rule.xp) GroupW.grantXp(current, rule.xp);
    if (!GroupW.catSave(current)) return { ok: false, text: '本机存储空间不足，操作未保存。' };
    return {
      ok: true, text: current._leveled ? '长大一小步，升到 Lv.' + current.level + '！' :
        waking ? '伸了个懒腰，醒过来啦。' : rule.message, waking
    };
  }

  function localDay(ts) {
    const d = new Date(ts);
    return [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-');
  }

  function settle(now = Date.now()) {
    GroupD.catosShared.migrateOnce();
    const before = pet();
    const current = GroupW.catTick(before, now);
    if (current?.xwlWalkUntil && current.xwlWalkUntil <= now) {
      current.xwlLastWalkAt = current.xwlWalkUntil;
      current.xwlWalkUntil = 0;
      current.mood = clamp(current.mood + 18);
      current.bond = clamp(current.bond + 4);
      current.coins += 5;
      GroupW.grantXp(current, 14);
      GroupW.catSave(current);
    } else if (current?.lastTick !== before?.lastTick) {
      GroupW.catSave(current, { passive: true });
    }

    const state = load();
    const last = Math.max(state.last || now, now - 72 * HOUR);
    const events = [];
    const append = (key, at, title, body, kind) => {
      if (at > now || state.events.some(event => event.id === key)) return;
      events.push({ id: key, at, title, body, kind });
    };
    const walked = pet()?.xwlLastWalkAt;
    if (walked && walked > now - 72 * HOUR) {
      const finds = ['带回了一小片银杏叶。', '捡到了一颗像星星的石子。', '在回来的路上遇到一只蝴蝶。'];
      append('walk-' + walked, walked, (current.name || '小伙伴') + '散步回来了', finds[Math.floor(walked / 60000) % finds.length] + ' 获得 5 金币。', 'walk');
    }

    for (let days = 2; days >= 0; days--) {
      const day = new Date(now);
      day.setDate(day.getDate() - days);
      for (const [hour, title] of [[8, '晨间来信'], [13, '午后片段'], [20, '晚安留言']]) {
        const at = day.setHours(hour, 0, 0, 0);
        if (at <= last || at > now) continue;
        const slot = AWGroup.currentActivity(at);
        const setting = slot.isDefault ? '' : '在' + slot.place + '，' + slot.activity + '。';
        const lines = {
          8: '早上好。今天想和你一起看看窗外。',
          13: '午休留了一点空白，留给你想去的地方。',
          20: '今天的灯都亮了。回来就看看小岛，早点休息。'
        };
        const sender = SystemStore.get('character') || '小未来';
        append('routine-' + localDay(at) + '-' + hour, at, sender + ' · ' + title, (setting + lines[hour]).slice(0, 200), 'routine');
      }
    }

    if (now - last > HOUR && before) {
      append('return-' + now, now, '离线结算',
        '这次离开约 ' + Math.floor((now - last) / HOUR) + ' 小时。' + (current.sleeping ? '小伙伴正在补觉。' : '小伙伴在房间等你。'), 'return');
    }
    state.last = Math.max(state.last, now);
    state.events = [...events, ...state.events].sort((a, b) => b.at - a.at).slice(0, 36);
    const saved = write(LIFE_KEY, state);
    if (saved && events.length) {
      const summary = events.sort((a, b) => b.at - a.at)[0];
      GroupAS.notifyExternal({ kind: 'char', app: 'catos', appName: '生活信箱', title: summary.title,
        body: events.length === 1 ? summary.body : '有 ' + events.length + ' 条新记录，回主屏看看。', targetApp: 'catos', refId: summary.id });
    }
    notify();
  }

  function visit(destination, note) {
    const state = load();
    const previous = state.visits[destination];
    const now = Date.now();
    const record = { first: previous?.first || now, stamp: editStamp(previous?.stamp), note: note.trim().slice(0, 240) };
    state.visits[destination] = record;
    if (!write(LIFE_KEY, state)) return false;
    changed();
    notify();
    return true;
  }

  function markRead() {
    const state = load();
    state.readAt = Date.now();
    if (write(LIFE_KEY, state)) notify();
  }

  window.StarlightLife = { LIFE_KEY, DEVICE_KEY, read, write, load, changed, notify, editStamp, device,
    pet, adopt, activity, settle, visit, markRead, ACTIONS, STARTER };
  window.addEventListener('pageshow', () => settle());
  window.addEventListener('storage', event => {
    if (event.key === LIFE_KEY || event.key === 'otome_home_v1') notify();
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) settle(); });
  setInterval(() => { if (!document.hidden) settle(); }, 60000);
})();
