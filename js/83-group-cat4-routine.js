/* ══════════ CAT4-ROUTINE · 第 4 类「他的作息与主动层」══════════════════════════════════
   做法来源（只学功能做法；许可证不允许的只学不抄；MIT/Apache 原版代码因技术栈
   不同无法直接放进单文件手机——见文件尾 SOURCES 与交付报告比对表）：
   - DesktopFriends / TableFri（Tosuke-sama/DesktopFriends，MIT）：Timemap 系统——
     语义日程条目（一次 / 每日）+ 本地心跳每 60 秒检查、到点触发；一次条目过期、
     每日条目跨天重置；localStorage 持久化。本文件的时间地图条目结构与触发语义
     按其 README 公开描述复刻（Vue/TS 原版代码未复制，单文件手机是原生 JS）。
   - Miru（kiyotakali/Miru，Apache-2.0）：屏幕感知 + 注意力引擎（Attention Engine）——
     看屏幕状态与专注/走开判断主动时机；本文件只用浏览器能拿到的真实信号
     （visibilitychange / focus / blur / 最后一次操作时间 + 番茄专注态），
     不假装读到系统级屏幕内容。
   - AI Virtual Phone（xiaolongbao0709/ai-virtual-phone，AGPL-3.0-only）：角色日程/
     作息/地点 + 主动消息 + 查手机/地图/日记/日历。AGPL 代码一行不抄，只借
     “日程驱动主动层”的做法；本机日程、主动消息、午夜整理全部复用手机既有
     实现（CharK / GroupR / CharInnerLife / GroupAS），本文件只做聚合入口。
   - Doremy（doremy1203/doremy.float.phone，AGPL-3.0）：离线消息与通知。
     AGPL 代码一行不抄，只借“离线可用本地通知”的做法，投递走既有 GroupAS。
   - SullyOS（qegj567/cloud-sullyos，源码可见、许可证 NOASSERTION / PolyForm
     非商业）：只学做法（主动消息频率上限、TRPG 等），代码一行不抄。
   本文件新增键（只写自己的键，旧键一字不改）：
     cat4_timemap_v1（时间地图条目）/ cat4_heartbeat_v1（心跳记录，上限 288 条）
     cat4_attention_v1（屏幕/注意力事件，上限 120 条）/ cat4_midnight_v1（午夜整理运行记录）
     cat4_ui_v1（面板当前页签）
   心跳是真的本地 setInterval 60 秒，不调模型；午夜整理只整理真实记忆/日志；
   日程没有用户设置过就诚实标“默认日程 · 未设置”，不编假行踪。
   样式：maison-des-mots（墨蓝 #1e2748 / 银蓝 #dce2f1 / 奶油纸 #fffdf8 / 莲粉 #e8c9d0 点缀），
   默认归巢白，不许黑 UI；手机 UI 禁用任何 emoji。 ══════════════════════════════════ */
(function () {
'use strict';
if (window.Cat4Routine) return;
var MARK = 'CAT4-ROUTINE-v1';
var TM_KEY = 'cat4_timemap_v1', BEAT_KEY = 'cat4_heartbeat_v1', ATT_KEY = 'cat4_attention_v1',
    MID_KEY = 'cat4_midnight_v1', UI_KEY = 'cat4_ui_v1';
var DAY_KEY = 'cike_char_day_v1';
var GC_KEY = 'guichao.memories.v1', PC_KEY = 'cike_postcards_v1', LOG_KEY = 'char_inner_log_v1';

var SOURCES = [
  { name: 'DesktopFriends / TableFri', repo: 'github.com/Tosuke-sama/DesktopFriends', author: 'Tosuke-sama', license: 'MIT', use: 'Timemap 时间地图 + 60 秒本地心跳（条目结构与触发语义按 README 复刻，Vue/TS 原版代码未复制）' },
  { name: 'Miru', repo: 'github.com/kiyotakali/Miru', author: 'kiyotakali', license: 'Apache-2.0', use: '屏幕感知 + 注意力引擎的做法（只用浏览器真实信号重写）' },
  { name: 'AI Virtual Phone', repo: 'github.com/xiaolongbao0709/ai-virtual-phone', author: 'XIAOLONGBAO0709', license: 'AGPL-3.0-only', use: '角色日程/作息/地点 + 主动消息的做法；代码一行不抄' },
  { name: 'Doremy', repo: 'github.com/doremy1203/doremy.float.phone', author: 'doremy1203', license: 'AGPL-3.0', use: '离线消息与本地通知的做法；代码一行不抄' },
  { name: 'SullyOS（手抓糯米机）', repo: 'github.com/qegj567/cloud-sullyos', author: 'NMJ', license: '源码可见，非商业（PolyForm Noncommercial 1.0.0）', use: '只学做法（主动消息频率上限等），代码一行不抄' }
];

function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function rd(k, dflt) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return (v === null || v === undefined) ? dflt : v; } catch (e) { return dflt; } }
function wr(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
function rm(k) { try { localStorage.removeItem(k); return true; } catch (e) { return false; } }
function pad2(n) { return (n < 10 ? '0' : '') + n; }
function dayStr(ms) { var d = new Date(ms || Date.now()); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
function hm(ms) { var d = new Date(ms || Date.now()); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
function uid(p) { return p + '_' + Date.now().toString(36) + '_' + Math.floor(Math.random() * 1e6).toString(36); }
function toast(m) { try { if (window.WeChatAppEngine && WeChatAppEngine.triggerToast) { WeChatAppEngine.triggerToast(m); return; } } catch (e) {} try { if (window.SysDialog && SysDialog.alert) SysDialog.alert(m); } catch (e) {} }
function charName() {
  try { if (typeof SystemStore !== 'undefined' && SystemStore.get) { var c = SystemStore.get('character'); if (c) return c; } } catch (e) {}
  try { if (window.AWGroup && AWGroup.mainCharName) return AWGroup.mainCharName(); } catch (e) {}
  return '他';
}
function memTs(m) {
  var r = m && (m.createdAt || m.ts || m.date || m.updatedAt);
  if (typeof r === 'number') return r;
  if (r) { var p = Date.parse(String(r)); if (!isNaN(p)) return p; }
  return 0;
}
function memText(m) { return String((m && (m.content || m.text || m.title || '')) || ''); }

/* ── 日程：只读既有 cike_char_day_v1；写盘走 CharK.saveDay（有）否则直写同键同结构 ── */
function loadDay() {
  try { if (window.CharK && CharK.loadDay) return CharK.loadDay(); } catch (e) {}
  try { if (window.AWGroup && AWGroup.loadDay) return AWGroup.loadDay(); } catch (e) {}
  return { city: '上海', slots: [], isDefault: true };
}
function saveDay(d) {
  try { if (window.CharK && CharK.saveDay) return CharK.saveDay(d); } catch (e) {}
  var c = JSON.parse(JSON.stringify(d || {})); delete c.isDefault;
  return wr(DAY_KEY, c);
}
function currentActivity(nowMs) {
  try { if (window.AWGroup && AWGroup.currentActivity) return AWGroup.currentActivity(nowMs); } catch (e) {}
  var d = loadDay(); var h = new Date(nowMs || Date.now()).getHours();
  var s = (d.slots || [])[0] || { hour: 0, place: '家', activity: '休息' };
  (d.slots || []).forEach(function (x) { if (h >= x.hour) s = x; });
  return { hour: s.hour, place: s.place, activity: s.activity, text: '在' + s.place + '，' + s.activity + '。', phase: (h >= 6 && h < 17) ? 'day' : ((h >= 17 && h < 19) ? 'dusk' : 'night'), at: dayStr(nowMs) + ' ' + hm(nowMs), isDefault: !!d.isDefault };
}

/* ── 时间地图（DesktopFriends Timemap 做法的原生 JS 复刻）── */
function loadTM() { var v = rd(TM_KEY, null); if (v && Array.isArray(v.entries)) return v; return { entries: [] }; }
function saveTM(t) { return wr(TM_KEY, t); }
function tmList() { return loadTM().entries.slice().sort(function (a, b) { return String(a.time).localeCompare(String(b.time)); }); }
function tmAdd(time, text, kind) {
  time = String(time || '').trim(); text = String(text || '').trim();
  if (!/^\d{1,2}:\d{2}$/.test(time)) throw new Error('时间写成 15:00 这样');
  var p = time.split(':'); var h = parseInt(p[0], 10), m = parseInt(p[1], 10);
  if (h < 0 || h > 23 || m < 0 || m > 59) throw new Error('时间不在 00:00–23:59 里');
  if (!text) throw new Error('先写一句到点要做的事');
  kind = (kind === 'daily') ? 'daily' : 'once';
  var t = loadTM();
  t.entries.push({ id: uid('tm'), time: pad2(h) + ':' + pad2(m), text: text.slice(0, 60), kind: kind, enabled: true, createdAt: Date.now(), lastFired: '', lastFiredAt: 0 });
  saveTM(t);
  return t.entries[t.entries.length - 1];
}
function tmRemove(id) { var t = loadTM(); t.entries = t.entries.filter(function (e) { return String(e.id) !== String(id); }); saveTM(t); return true; }
function tmToggle(id) {
  var t = loadTM(); var hit = null;
  t.entries.forEach(function (e) { if (String(e.id) === String(id)) { e.enabled = !e.enabled; hit = e; } });
  saveTM(t); return hit;
}
function tmNext(nowMs) {
  var now = hm(nowMs); var list = tmList().filter(function (e) { return e.enabled; });
  var later = list.filter(function (e) { return e.time > now; });
  if (later.length) return { entry: later[0], when: '今天 ' + later[0].time };
  var daily = list.filter(function (e) { return e.kind === 'daily'; });
  if (daily.length) return { entry: daily[0], when: '明天 ' + daily[0].time };
  return null;
}
function fireDue(nowMs) {
  /* 到点触发：只在本地心跳里跑；一次条目当天只触发一次、触发后过期（DesktopFriends 语义）；
     每日条目每天可触发一次、跨天重置。投递走既有本地通知中心 GroupAS.notify + 顶栏 Toast，
     不另起微信主动消息通道（微信主动消息仍走 GroupR / CharInnerLife 的既有门）。 */
  var fired = [];
  var today = dayStr(nowMs); var now = hm(nowMs);
  var t = loadTM(); var changed = false;
  t.entries.forEach(function (e) {
    if (!e.enabled || e.time > now || e.lastFired === today) return;
    e.lastFired = today; e.lastFiredAt = nowMs; changed = true;
    if (e.kind === 'once') e.enabled = false; /* 一次条目过期 */
    fired.push(e);
    try { if (window.GroupAS && GroupAS.notify) GroupAS.notify({ kind: 'schedule', title: '时间地图到点', body: e.text, targetApp: null }); } catch (err) {}
    toast('到点：' + e.text);
  });
  if (changed) saveTM(t);
  return fired;
}

/* ── 心跳：真的本地 setInterval 60 秒，不调模型 ── */
function loadBeats() { var v = rd(BEAT_KEY, null); if (v && Array.isArray(v.beats)) return v; return { beats: [] }; }
function saveBeats(b) { return wr(BEAT_KEY, b); }
function beatsToday(nowMs) { var t = dayStr(nowMs); return loadBeats().beats.filter(function (b) { return dayStr(b.ts) === t; }); }
function beat(nowMs) {
  nowMs = nowMs || Date.now();
  var now = new Date(nowMs);
  try { if (window.MemoryCore && MemoryCore.world && MemoryCore.world.updateTimeOfDay) MemoryCore.world.updateTimeOfDay(); } catch (e) {}
  var needs = null;
  try { if (window.AWGroup && AWGroup.tickNeeds) AWGroup.tickNeeds(nowMs); } catch (e) {}
  try { if (window.AWGroup && AWGroup.loadSim) needs = AWGroup.loadSim().needs || null; } catch (e) {}
  var att = attentionNow(nowMs);
  var fired = [];
  try { fired = fireDue(nowMs); } catch (e) {}
  var mid = null;
  try { mid = maybeMidnight(now); } catch (e) {}
  var cur = null; try { cur = currentActivity(nowMs); } catch (e) {}
  var b = loadBeats();
  try { var _a = loadAtt(); _a.lastInteract = _lastInteract; saveAtt(_a); } catch (e) {} /* 心跳顺带把最后操作时间落盘，重启后注意力判断不断档 */
  b.beats.push({ ts: nowMs, state: att.state, activity: cur ? (cur.place + ' · ' + cur.activity) : '', hunger: needs ? needs.hunger : null, energy: needs ? needs.energy : null, mood: needs ? needs.mood : null, social: needs ? needs.social : null, fired: fired.map(function (f) { return f.text; }), midnight: mid ? mid.result : '' });
  if (b.beats.length > 288) b.beats = b.beats.slice(-288);
  saveBeats(b);
  try { if (window.CharInnerLife && CharInnerLife.noteInteraction) CharInnerLife.noteInteraction(nowMs); } catch (e) {}
  renderSoon();
  return { ts: nowMs, state: att.state, fired: fired.map(function (f) { return f.text; }), midnight: mid };
}
var _beatTimer = null;
function startHeartbeat() {
  if (_beatTimer || window.__cat4BeatTimer) return false;
  _beatTimer = setInterval(function () { try { beat(Date.now()); } catch (e) {} }, 60000);
  window.__cat4BeatTimer = _beatTimer;
  return true;
}

/* ── 屏幕感知 + 注意力判断（Miru Attention Engine 做法，浏览器真实信号重写）── */
var _lastInteract = 0;
function loadAtt() { var v = rd(ATT_KEY, null); if (v && Array.isArray(v.events)) return v; return { events: [], lastInteract: 0 }; }
function saveAtt(a) { return wr(ATT_KEY, a); }
function noteAttEvent(kind, ts) {
  var a = loadAtt();
  a.events.push({ ts: ts || Date.now(), kind: kind });
  if (a.events.length > 120) a.events = a.events.slice(-120);
  a.lastInteract = _lastInteract || a.lastInteract || 0;
  saveAtt(a);
}
function attentionNow(nowMs) {
  nowMs = nowMs || Date.now();
  var focusing = false;
  try { if (window.GroupN && GroupN.isFocusSilent) focusing = !!GroupN.isFocusSilent(nowMs); } catch (e) {}
  if (focusing) return { state: 'focusing', label: '专注中', detail: '番茄专注进行中，char 不打扰' };
  var hidden = false;
  try { hidden = !!document.hidden; } catch (e) {}
  if (hidden) return { state: 'away', label: '屏幕外', detail: '页面在后台或屏幕外，char 看不见你' };
  var last = _lastInteract || loadAtt().lastInteract || 0;
  if (last && nowMs - last > 10 * 60 * 1000) return { state: 'idle', label: '走开了', detail: '屏幕亮着，但你超过 10 分钟没动过' };
  return { state: 'active', label: '在看手机', detail: '你在屏幕前，char 能接着你说话' };
}
function bindAttention() {
  if (window.__cat4AttBound) return;
  window.__cat4AttBound = true;
  try { _lastInteract = loadAtt().lastInteract || 0; } catch (e) { _lastInteract = 0; } /* 不用 Date.now() 冒充：重启后以落盘的最后操作时间为准，不知道就当没动过 */
  try {
    document.addEventListener('visibilitychange', function () { noteAttEvent(document.hidden ? 'hidden' : 'visible'); renderSoon(); });
    window.addEventListener('focus', function () { noteAttEvent('focus'); });
    window.addEventListener('blur', function () { noteAttEvent('blur'); });
    ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) {
      document.addEventListener(ev, function () { _lastInteract = Date.now(); }, { passive: true });
    });
  } catch (e) {}
}

/* ── 午夜记忆整理：只整理真实记忆/日志；触发与写盘全走既有 CharInnerLife ── */
function loadMid() { var v = rd(MID_KEY, null); if (v && Array.isArray(v.runs)) return v; return { runs: [] }; }
function saveMid(m) { return wr(MID_KEY, m); }
function lastConsolidateDate() {
  try { var st = rd('char_inner_state_v1', {}); return st.lastConsolidateDate || ''; } catch (e) { return ''; }
}
function recordMidnightRun(nowMs, res) {
  var m = loadMid();
  m.runs.unshift({ date: dayStr(nowMs), at: hm(nowMs), result: res && res.done ? 'ok' : (res ? String(res.reason || '') : ''), key: (res && res.key) || '', goalsAdvanced: !!(res && res.goalsAdvanced) });
  if (m.runs.length > 30) m.runs = m.runs.slice(0, 30);
  saveMid(m);
  return m.runs[0];
}
function maybeMidnight(now) {
  /* 心跳里调用：23 点后、今天还没整理过才整理一次；mind 开关关着时
     nightlyConsolidate 自己会拒绝（返回 mind_off），不写假记录。 */
  now = now || new Date();
  if (now.getHours() < 23) return null;
  if (lastConsolidateDate() === dayStr(now.getTime())) return null;
  if (!window.CharInnerLife || !CharInnerLife.nightlyConsolidate) return null;
  var res = CharInnerLife.nightlyConsolidate(now);
  var rec = recordMidnightRun(now.getTime(), res);
  return { result: res.done ? 'ok' : String(res.reason || ''), record: rec };
}
function manualConsolidate() {
  if (!window.CharInnerLife || !CharInnerLife.nightlyConsolidate) return { done: false, reason: 'no_innerlife' };
  var res = CharInnerLife.nightlyConsolidate(new Date(), { force: true });
  recordMidnightRun(Date.now(), res);
  return res;
}
function nightlyDrafts() {
  var out = [];
  try {
    var cache = rd('cike_cache_v1', {}); var meta = rd('ck_diary_meta_v1', {});
    Object.keys(meta || {}).forEach(function (k) {
      var m = meta[k];
      if (m && m.nightly) out.push({ key: k, date: m.date || '', text: String(cache[k] || '').slice(0, 60) });
    });
  } catch (e) {}
  return out.slice(0, 10);
}

/* ── 7 天生活：只拼真实记录（明信片 / 内心日志 / 记忆库），没有记录的日子诚实空着 ── */
function eventsForDay(dateStr) {
  var evs = [];
  try {
    (rd(PC_KEY, []) || []).forEach(function (p) {
      var t = String(p.time || '');
      if (t.slice(0, 10) === dateStr) evs.push({ source: '明信片', text: (p.place || '') + ' · ' + (p.event || ''), ts: Date.parse(t.replace(' ', 'T')) || 0 });
    });
  } catch (e) {}
  try {
    (rd(LOG_KEY, []) || []).forEach(function (l) {
      if (l && l.ts && dayStr(l.ts) === dateStr) evs.push({ source: '内心日志', text: String(l.act || l.sense || '').slice(0, 40), ts: l.ts });
    });
  } catch (e) {}
  try {
    (rd(GC_KEY, []) || []).forEach(function (m) {
      var ts = memTs(m);
      if (ts && dayStr(ts) === dateStr) evs.push({ source: '记忆', text: memText(m).slice(0, 40), ts: ts });
    });
  } catch (e) {}
  evs.sort(function (a, b) { return b.ts - a.ts; });
  return evs;
}
function sevenDay(nowMs) {
  nowMs = nowMs || Date.now();
  var day = loadDay();
  var out = [];
  for (var i = 6; i >= 0; i--) {
    var d = new Date(nowMs); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i);
    var ds = dayStr(d.getTime());
    var slot = null;
    try { if (window.AWGroup && AWGroup.slotForHour) slot = AWGroup.slotForHour(day, 15); } catch (e) {}
    out.push({
      date: ds, label: (d.getMonth() + 1) + '月' + d.getDate() + '日', weekday: ['日', '一', '二', '三', '四', '五', '六'][d.getDay()],
      isToday: i === 0, isDefault: !!day.isDefault, city: day.city || '',
      noon: slot ? (slot.place + ' · ' + slot.activity) : '',
      events: eventsForDay(ds)
    });
  }
  return out;
}

/* ── 定时与离线：聚合既有通道，不另起一套 ── */
function listRules() { try { if (window.CharInnerLife && CharInnerLife.ruleList) return CharInnerLife.ruleList(); } catch (e) {} return []; }
function specialDates(nowMs) { try { if (window.CharK && CharK.dateEntries) return CharK.dateEntries(nowMs); } catch (e) {} return []; }
function offlineInfo() {
  var unread = 0; try { if (window.GroupAS && GroupAS.unreadCount) unread = GroupAS.unreadCount(); } catch (e) {}
  var offlineMin = null;
  try { if (window.MemoryCore && MemoryCore.world) offlineMin = MemoryCore.world.get('offlineDuration'); } catch (e) {}
  return { unread: unread, offlineMin: offlineMin };
}
function proactiveSwitch() {
  try { var r = localStorage.getItem('phone_settings_v3'); if (r) return JSON.parse(r).proactiveMsg !== false; } catch (e) {}
  return false;
}

/* ── 面板：住进模拟人生“他的一天”子页 #ck-simday-area（与 #aw-sim-panel 同处）── */
var _tab = 'day';
var _editing = false;
var _armClear = false;
var _lastHtml = '';
var _renderTimer = null;
function renderSoon() { if (_renderTimer) return; _renderTimer = setTimeout(function () { _renderTimer = null; try { renderPanel(); } catch (e) {} }, 300); }
function sourcesHTML() {
  return '<div class="c4-src"><b>出处</b> · '
    + SOURCES.map(function (s) { return esc(s.name) + '（' + esc(s.repo) + ' · ' + esc(s.author) + ' · ' + esc(s.license) + '）'; }).join('；')
    + '。MIT / Apache-2.0 的做法按许可证要求署名后改写进本机原生 JS；AGPL 与非商业许可证的代码一行未抄，只学做法。</div>';
}
function tabsHTML() {
  var tabs = [['day', '今日日程'], ['week', '七天生活'], ['timemap', '时间地图'], ['beat', '心跳'], ['midnight', '午夜整理'], ['sched', '定时与离线']];
  return '<div class="c4-tabs">' + tabs.map(function (t) {
    return '<button type="button" class="c4-tab' + (_tab === t[0] ? ' on' : '') + '" data-c4-tab="' + t[0] + '">' + t[1] + '</button>';
  }).join('') + '</div>';
}
function dayTabHTML(nowMs) {
  var day = loadDay();
  var cur = currentActivity(nowMs);
  var h = new Date(nowMs).getHours();
  var rows = (day.slots || []).map(function (s) {
    var isCur = (h >= s.hour) && (function () { var idx = 0; (day.slots || []).forEach(function (x, i) { if (h >= x.hour) idx = i; }); return (day.slots || [])[idx] === s; })();
    return '<div class="c4-row' + (isCur ? ' cur' : '') + '"><span class="c4-h">' + pad2(s.hour) + ':00</span><span class="c4-p">' + esc(s.place) + '</span><span class="c4-a">' + esc(s.activity) + '</span>' + (isCur ? '<span class="c4-now">现在</span>' : '') + '</div>';
  }).join('');
  var next = tmNext(nowMs);
  var html = '<h4>今日日程 · ' + esc(day.city || '') + '</h4>'
    + '<div class="c4-line">' + esc(cur.at) + ' — ' + esc(cur.text) + (cur.isDefault ? ' <span class="c4-badge">默认日程 · 未设置</span>' : ' <span class="c4-badge ok">已设置</span>') + '</div>'
    + (cur.isDefault ? '<div class="c4-line dim">这是出厂默认日程，不是他的真实行踪。点“编辑日程”填他真实的一天，保存后这里就显示真实日程。</div>' : '')
    + '<div class="c4-list">' + (rows || '<div class="c4-empty">今天还没有日程。点“编辑日程”写 9 个时段。</div>') + '</div>'
    + '<div class="c4-line">下一个时间地图条目：' + (next ? esc(next.when + ' · ' + next.entry.text) : '没有安排') + '</div>'
    + '<div class="c4-btns"><button type="button" class="c4-btn" data-c4-act="edit-day">' + (_editing ? '收起编辑' : '编辑日程') + '</button>'
    + '<button type="button" class="c4-btn ghost" data-c4-act="clear-day">' + (_armClear ? '再点一次确认恢复出厂默认' : '恢复出厂默认') + '</button></div>';
  if (_editing) {
    var slots = (day.slots || []).slice(0, 9);
    while (slots.length < 9) slots.push({ hour: 7 + slots.length, place: '', activity: '' });
    html += '<div class="c4-edit"><label>城市 <input id="c4-day-city" type="text" value="' + esc(day.city || '上海') + '"></label>'
      + slots.map(function (s, i) {
          return '<div class="c4-erow"><input type="time" value="' + pad2(s.hour) + ':00" data-c4-slot="' + i + '" data-c4-f="hour">'
            + '<input type="text" placeholder="地点" value="' + esc(s.place) + '" data-c4-slot="' + i + '" data-c4-f="place">'
            + '<input type="text" placeholder="在干嘛" value="' + esc(s.activity) + '" data-c4-slot="' + i + '" data-c4-f="activity"></div>';
        }).join('')
      + '<div class="c4-btns"><button type="button" class="c4-btn" data-c4-act="save-day">保存日程</button></div>'
      + '<div class="c4-line dim">保存后写进 cike_char_day_v1（和此刻既有日程同一把键），全机通用；只存你改过的日程。</div></div>';
  }
  return html;
}
function weekTabHTML(nowMs) {
  var days = sevenDay(nowMs);
  return '<h4>七天生活</h4>'
    + '<div class="c4-line dim">每天一行：中午前后他在日程里的去处 + 当天真实留下的记录（明信片 / 内心日志 / 记忆库）。没有记录的日子就空着，不编。</div>'
    + days.map(function (d) {
        return '<div class="c4-day"><div class="c4-day-h"><b>' + esc(d.label) + ' · 周' + d.weekday + '</b>' + (d.isToday ? ' <span class="c4-now">今天</span>' : '') + '<span class="c4-dim">' + esc(d.noon || '') + (d.isDefault ? '（默认日程）' : '') + '</span></div>'
          + (d.events.length ? d.events.slice(0, 4).map(function (e) { return '<div class="c4-ev"><span class="c4-tag">' + esc(e.source) + '</span>' + esc(e.text) + '</div>'; }).join('') : '<div class="c4-empty">这天没有留下记录。</div>')
          + '</div>';
      }).join('');
}
function timemapTabHTML(nowMs) {
  var list = tmList();
  var next = tmNext(nowMs);
  return '<h4>时间地图</h4>'
    + '<div class="c4-line dim">DesktopFriends Timemap 的做法：语义条目 + 本地心跳到点触发，不走模型。一次条目当天触发后过期，每日条目每天可触发一次。</div>'
    + '<div class="c4-line">下一次：' + (next ? esc(next.when + ' · ' + next.entry.text) : '没有安排') + '</div>'
    + '<div class="c4-list">' + (list.length ? list.map(function (e) {
        return '<div class="c4-row"><span class="c4-h">' + esc(e.time) + '</span><span class="c4-a">' + esc(e.text) + '</span>'
          + '<span class="c4-tag">' + (e.kind === 'daily' ? '每日' : '一次') + '</span>'
          + (e.enabled ? '' : '<span class="c4-tag">已过期/关</span>')
          + '<button type="button" class="c4-mini" data-c4-act="tm-toggle" data-id="' + esc(e.id) + '">' + (e.enabled ? '停用' : '启用') + '</button>'
          + '<button type="button" class="c4-mini" data-c4-act="tm-del" data-id="' + esc(e.id) + '">删除</button></div>';
      }).join('') : '<div class="c4-empty">还没有时间地图条目。比如 15:00 提醒他喝水。</div>') + '</div>'
    + '<div class="c4-edit"><div class="c4-erow"><input id="c4-tm-time" type="time" value="15:00"><input id="c4-tm-text" type="text" placeholder="到点要做的事，比如：提醒他喝水" style="flex:2">'
    + '<select id="c4-tm-kind"><option value="once">一次</option><option value="daily">每日</option></select></div>'
    + '<div class="c4-btns"><button type="button" class="c4-btn" data-c4-act="tm-add">加一条</button></div>'
    + '<div class="c4-line dim">到点后：本机通知中心留一条 + 顶栏 Toast；微信主动消息仍走原有主动消息通道，不另起一条。</div></div>';
}
function beatTabHTML(nowMs) {
  var att = attentionNow(nowMs);
  var beats = loadBeats().beats;
  var today = beatsToday(nowMs);
  var last = beats.length ? beats[beats.length - 1] : null;
  var attEv = loadAtt().events.slice(-8).reverse();
  return '<h4>心跳与注意力</h4>'
    + '<div class="c4-line">本地心跳：每 60 秒一次的本地定时器，不调用模型。' + (window.__cat4BeatTimer ? '运行中。' : '未启动。') + '</div>'
    + '<div class="c4-line">上次心跳：' + (last ? esc(dayStr(last.ts) + ' ' + hm(last.ts)) + ' · ' + esc(last.activity || '—') : '还没有') + '；今天已跳 ' + today.length + ' 次。</div>'
    + '<div class="c4-line">他现在判断你在：<b>' + esc(att.label) + '</b> — ' + esc(att.detail) + '</div>'
    + '<div class="c4-line dim">判断只用浏览器真实信号：页面可见/后台、最后一次点按或按键的时间、有没有在番茄专注。不读屏幕内容，也不假装知道你在看什么。</div>'
    + (attEv.length ? '<div class="c4-list">' + attEv.map(function (e) { return '<div class="c4-row"><span class="c4-h">' + esc(hm(e.ts)) + '</span><span class="c4-a">' + esc({ visible: '回到屏幕前', hidden: '页面切到后台', focus: '窗口获得焦点', blur: '窗口失去焦点' }[e.kind] || e.kind) + '</span></div>'; }).join('') + '</div>' : '<div class="c4-empty">今天还没有屏幕事件。</div>')
    + '<div class="c4-btns"><button type="button" class="c4-btn" data-c4-act="beat-now">立刻跳一次</button></div>';
}
function midnightTabHTML() {
  var runs = loadMid().runs;
  var lastDate = lastConsolidateDate();
  var drafts = nightlyDrafts();
  return '<h4>午夜整理</h4>'
    + '<div class="c4-line dim">23 点后心跳会替他整理一次今天：只读微信最近几条消息 + 日程 + 小目标推进情况，写成一条日记草稿（标“夜间整理”），不覆盖你已有的日记。整理走既有 CharInnerLife.nightlyConsolidate。</div>'
    + '<div class="c4-line">最近一次整理：' + (lastDate ? esc(lastDate) : '还没有整理过') + '</div>'
    + (runs.length ? '<div class="c4-list">' + runs.slice(0, 5).map(function (r) { return '<div class="c4-row"><span class="c4-h">' + esc(r.date) + '</span><span class="c4-a">' + esc(r.at + ' · ' + (r.result === 'ok' ? '已写草稿' : r.result)) + '</span></div>'; }).join('') + '</div>' : '<div class="c4-empty">还没有整理记录。</div>')
    + (drafts.length ? '<div class="c4-line">夜间整理写过的草稿：</div><div class="c4-list">' + drafts.map(function (d) { return '<div class="c4-row"><span class="c4-a">' + esc(d.date + ' · ' + d.text) + '</span></div>'; }).join('') + '</div>' : '')
    + '<div class="c4-btns"><button type="button" class="c4-btn" data-c4-act="midnight-now">现在整理一次</button></div>';
}
function schedTabHTML(nowMs) {
  var rules = listRules();
  var dates = specialDates(nowMs);
  var off = offlineInfo();
  return '<h4>定时与离线</h4>'
    + '<div class="c4-line">主动消息总开关：' + (proactiveSwitch() ? '开（系统设置里可关）' : '关（系统设置 → 主动消息）') + '；离线通知未读 ' + off.unread + ' 条。'
    + '本机通知是本地通知，离线可用；不是系统级推送，关掉手机就不会响。</div>'
    + '<div class="c4-line"><b>每日规则</b>（到点由既有主动消息通道发进微信）</div>'
    + '<div class="c4-list">' + (rules.length ? rules.map(function (r) {
        return '<div class="c4-row"><span class="c4-h">' + esc(r.time || '') + '</span><span class="c4-a">' + esc(r.text || '') + '</span>'
          + '<span class="c4-tag">' + esc(r.kind || '') + '</span>'
          + '<button type="button" class="c4-mini" data-c4-act="rule-toggle" data-id="' + esc(r.id) + '">' + (r.enabled === false ? '启用' : '停用') + '</button>'
          + '<button type="button" class="c4-mini" data-c4-act="rule-del" data-id="' + esc(r.id) + '">删除</button></div>';
      }).join('') : '<div class="c4-empty">还没有每日规则。去设置 → 内心生活里加，或下面直接加一条。</div>') + '</div>'
    + '<div class="c4-edit"><div class="c4-erow"><input id="c4-rule-time" type="time" value="08:00"><input id="c4-rule-text" type="text" placeholder="到点他要说的话，比如：早安" style="flex:2"></div>'
    + '<div class="c4-btns"><button type="button" class="c4-btn" data-c4-act="rule-add">加一条每日规则</button></div></div>'
    + '<div class="c4-line"><b>特殊日期</b></div>'
    + '<div class="c4-list">' + (dates.length ? dates.slice(0, 5).map(function (d) { return '<div class="c4-row"><span class="c4-a">' + esc((d.title || d.text || '') + ' · ' + (d.when || d.date || '')) + '</span></div>'; }).join('') : '<div class="c4-empty">没有特殊日期。去设置 → 特殊日期里加。</div>') + '</div>'
    + '<div class="c4-line dim">离线消息：你不在时 char 的主动消息先由既有主动消息节流攒着，你回来（页面回到前台）后按原有规则投递，本页只汇总状态，不另起通道。</div>';
}
function panelHTML(nowMs) {
  var body = '';
  if (_tab === 'day') body = dayTabHTML(nowMs);
  else if (_tab === 'week') body = weekTabHTML(nowMs);
  else if (_tab === 'timemap') body = timemapTabHTML(nowMs);
  else if (_tab === 'beat') body = beatTabHTML(nowMs);
  else if (_tab === 'midnight') body = midnightTabHTML();
  else body = schedTabHTML(nowMs);
  return '<div class="c4-head"><b>作息与主动层</b><span class="c4-dim"> · ' + esc(charName()) + ' 的一天，不是等消息</span></div>'
    + tabsHTML() + '<div class="c4-body">' + body + '</div>' + sourcesHTML();
}
function renderPanel() {
  var area = document.getElementById('ck-simday-area');
  if (!area) return false;
  var panel = document.getElementById('cat4-panel');
  if (!panel) {
    panel = document.createElement('div');
    panel.id = 'cat4-panel';
    panel.className = 'c4-panel';
    area.appendChild(panel);
    panel.addEventListener('click', onPanelClick);
  }
  var nowMs = Date.now();
  var html = panelHTML(nowMs);
  if (panel.__lastHtml === html) return true;
  /* 用户正在面板里的输入框打字时不重写，免得一到整分钟就把输入吞了 */
  try { if (panel.contains(document.activeElement) && document.activeElement && /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName)) return true; } catch (e) {}
  panel.innerHTML = html;
  panel.__lastHtml = html;
  return true;
}
function onPanelClick(ev) {
  var t = ev.target && ev.target.closest ? ev.target.closest('[data-c4-tab],[data-c4-act]') : null;
  if (!t) return;
  var tab = t.getAttribute('data-c4-tab');
  if (tab) { _tab = tab; _editing = false; _armClear = false; wr(UI_KEY, { tab: _tab }); try { renderPanel(); } catch (e) {} return; }
  var act = t.getAttribute('data-c4-act');
  var id = t.getAttribute('data-id') || '';
  var panel = document.getElementById('cat4-panel');
  try {
    if (act === 'edit-day') { _editing = !_editing; _armClear = false; renderPanel(); }
    else if (act === 'clear-day') {
      if (!_armClear) { _armClear = true; renderPanel(); return; }
      _armClear = false; rm(DAY_KEY); _editing = false; toast('已恢复出厂默认日程（未设置）'); renderPanel();
    }
    else if (act === 'save-day') {
      var city = (panel.querySelector('#c4-day-city') || {}).value || '上海';
      var slots = [];
      for (var i = 0; i < 9; i++) {
        var hEl = panel.querySelector('[data-c4-slot="' + i + '"][data-c4-f="hour"]');
        var pEl = panel.querySelector('[data-c4-slot="' + i + '"][data-c4-f="place"]');
        var aEl = panel.querySelector('[data-c4-slot="' + i + '"][data-c4-f="activity"]');
        if (!hEl) continue;
        var hp = String(hEl.value || '07:00').split(':');
        slots.push({ hour: parseInt(hp[0], 10) || 0, place: String(pEl ? pEl.value : '').trim(), activity: String(aEl ? aEl.value : '').trim() });
      }
      slots = slots.filter(function (s) { return s.place && s.activity; });
      if (!slots.length) { toast('至少填一个时段（地点 + 在干嘛）'); return; }
      slots.sort(function (a, b) { return a.hour - b.hour; });
      saveDay({ city: String(city).trim() || '上海', slots: slots });
      _editing = false; toast('日程已保存'); renderPanel();
    }
    else if (act === 'tm-add') {
      var time = (panel.querySelector('#c4-tm-time') || {}).value || '';
      var text = (panel.querySelector('#c4-tm-text') || {}).value || '';
      var kind = (panel.querySelector('#c4-tm-kind') || {}).value || 'once';
      tmAdd(time, text, kind); toast('已加进时间地图'); renderPanel();
    }
    else if (act === 'tm-toggle') { tmToggle(id); renderPanel(); }
    else if (act === 'tm-del') { tmRemove(id); renderPanel(); }
    else if (act === 'beat-now') { var r = beat(Date.now()); toast('心跳了一次：' + attentionNow(Date.now()).label + (r.fired.length ? '，到点 ' + r.fired.length + ' 条' : '')); renderPanel(); }
    else if (act === 'midnight-now') { var m = manualConsolidate(); toast(m.done ? '整理好了，草稿写进日记了' : '这次没写：' + (m.reason || '')); renderPanel(); }
    else if (act === 'rule-add') {
      var rt = (panel.querySelector('#c4-rule-time') || {}).value || '';
      var rx = (panel.querySelector('#c4-rule-text') || {}).value || '';
      if (!rx.trim()) { toast('先写一句到点要说的话'); return; }
      if (!window.CharInnerLife || !CharInnerLife.ruleAdd) { toast('每日规则模块不在，没加上'); return; }
      CharInnerLife.ruleAdd(rx.trim(), rt, 'daily'); toast('每日规则已加'); renderPanel();
    }
    else if (act === 'rule-toggle') { if (window.CharInnerLife && CharInnerLife.ruleToggle) CharInnerLife.ruleToggle(id); renderPanel(); }
    else if (act === 'rule-del') { if (window.CharInnerLife && CharInnerLife.ruleRemove) CharInnerLife.ruleRemove(id); renderPanel(); }
  } catch (e) { toast('没办成：' + (e && e.message || e)); }
}
function ensure() { try { renderPanel(); } catch (e) {} }
function boot() {
  try { var ui = rd(UI_KEY, null); if (ui && ui.tab) _tab = ui.tab; } catch (e) {}
  bindAttention();
  startHeartbeat();
  ensure();
  try { setInterval(ensure, 2000); } catch (e) {}
  try {
    if (typeof MutationObserver !== 'undefined') {
      var ob = new MutationObserver(function () { renderSoon(); });
      ob.observe(document.documentElement || document.body, { childList: true, subtree: true });
    }
  } catch (e) {}
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

window.Cat4Routine = {
  MARK: MARK, SOURCES: SOURCES,
  loadDay: loadDay, saveDay: saveDay, currentActivity: currentActivity,
  tmList: tmList, tmAdd: tmAdd, tmRemove: tmRemove, tmToggle: tmToggle, tmNext: tmNext, fireDue: fireDue,
  beat: beat, startHeartbeat: startHeartbeat, beatsToday: beatsToday,
  attentionNow: attentionNow, sevenDay: sevenDay, eventsForDay: eventsForDay,
  maybeMidnight: maybeMidnight, manualConsolidate: manualConsolidate, lastConsolidateDate: lastConsolidateDate, nightlyDrafts: nightlyDrafts,
  listRules: listRules, specialDates: specialDates, offlineInfo: offlineInfo,
  renderPanel: renderPanel, ensure: ensure
};
})();
