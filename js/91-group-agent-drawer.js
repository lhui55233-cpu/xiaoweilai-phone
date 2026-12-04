/* ══════════ GROUP-AGENT-DRAWER · 智能体抽屉（微信聊天里的智能体面板） ══════════
 * 诊断（2026-12-04，动手前定位）：
 * 根因：抽屉是新功能，接线点只有一个——微信聊天头（js/00 模板）：
 *   头像 onclick 现在是 openProfileFromChat()；顶栏右侧现在只有 "···"。
 *   智能体会话在代码里有唯一标识：ASSISTANT_ID='chat_xiaozhushou'（小助手=悟咪，
 *   js/00:7182/7229），头像 assets/pets/wumi.png，persona 在 session.persona。
 *   所以头像路由只改这一处：小助手会话进抽屉，其余会话/群聊走原 openProfileFromChat，
 *   TA 的主页仍可从 "···" 菜单进——不改任何已有行为。
 * 数据源（全部复用已有的，不另起一套）：
 *   状态/心声：CharInnerLife（char_inner_log_v1，{ts,state,sense,appraise,decide,act,reflect}）
 *   记忆：guichao.memories.v1（{id,title,category,content,created}），点一条 launch 归巢
 *     （归巢只暴露 init/render/mount/resume，没有单条深链 API，launch 整棵树是 v1 的做法）
 *   日记：window.__wxFolioDiary.mount，adapter 照抄 js/00 openOtomeDiary 的挂载
 *   礼物：OtomeF.GIFTS 目录 + 已有 type:'gift' 消息；通话：WeChatAppEngine.startVoiceCall()
 *   世界书无读 API（window.AVGroup 只有 night/transfer/init），查手机第二批——
 *     v1 这两个 tab 只给 toast 反馈，不做假页面。
 *   活动历程只取带数字时间戳的记录（内心日志 ts、日记 createdAt/日期、v1 新送礼物的 ts）；
 *   通话记录没有带时间戳的存储，v1 不进时间线（第二批补通话日志键）。
 * 规则：IIFE + window.__wxAgentDrawer；CSS 全部 wxdr- 前缀；无讲解性文字；无 emoji。
 */
(function () {
  'use strict';
  var ASSISTANT_ID = 'chat_xiaozhushou';
  var ASSISTANT_NAME = '小助手';
  var DRAWER_NAME = '阿悟';
  var PERSONA_DATE = '2026/11/23';
  var MEMORY_DATE = '2026/12/4';
  var MAX_MEMORY_ROWS = 20;
  var MAX_TIMELINE = 30;
  var MAX_INNER_ROWS = 20;
  var AVATAR_MAX_BYTES = 1500000;
  var VERSION = '20261204-agent-drawer';

  /* 工具箱是小手机的设置（不展示 Muse 自己的信息）。存在本地，随小手机走。 */
  var LS_MCP = 'wxdr_phone_mcp_v1';
  var LS_MODEL = 'wxdr_phone_model_v1';
  var LS_IMG = 'wxdr_phone_proactive_img_v1';
  var LS_VOICE = 'wxdr_phone_proactive_voice_v1';
  var LS_IMG_ADDR = 'wxdr_phone_proactive_img_addr_v1';
  var LS_VOICE_ADDR = 'wxdr_phone_proactive_voice_addr_v1';
  var LS_SCRAPE_ADDR = 'wxdr_phone_scrape_addr_v1';
  var LS_INNER = 'wxdr_phone_inner_on_v1';
  var MODEL_OPTIONS = ['Gemini 2.5 Flash', 'Gemini 2.5 Pro', 'GPT-4o mini', 'GPT-4o'];
  var tbMcpForm = false;
  var tbModelOpen = false;

  var els = null;
  var curView = 'home';
  var resizeBound = false;

  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function $(sel, root) { try { return (root || document).querySelector(sel); } catch (e) { return null; } }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function startOfDay(ts) { var d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); }
  function isToday(ts) { return startOfDay(ts) === startOfDay(Date.now()); }
  function isYesterday(ts) { return startOfDay(ts) === startOfDay(Date.now()) - 86400000; }
  function fmtClock(ts) { var d = new Date(ts); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function fmtDay(ts) { var d = new Date(ts); return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + fmtClock(ts); }
  function fmtDate(ts) { var d = new Date(ts); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function parseDiaryDate(s) {
    var m = String(s || '').match(/(\d+)月(\d+)日/);
    if (!m) return 0;
    var d = new Date(); d.setMonth(+m[1] - 1, +m[2]); d.setHours(12, 0, 0, 0);
    return d.getTime();
  }
  function ico(paths, size) {
    var s = size || 22;
    return '<svg class="xwl-ui-vector" viewBox="0 0 24 24" width="' + s + '" height="' + s + '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths + '</svg>';
  }
  var ICO = {
    list: '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    monitor: '<rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/>',
    fingerprint: '<path d="M12 11a3 3 0 0 1 3 3c0 2 .5 4-.5 6"/><path d="M6.5 14a7 7 0 0 1 1-4.5"/><path d="M12 5a8 8 0 0 1 8 8c0 1.5-.1 3-.5 4.5"/><path d="M12 8a5 5 0 0 1 5 5c0 1.5-.2 3-.7 4.3"/><path d="M9 9.5A5 5 0 0 0 7 13c0 2.5.8 5 2 7"/>',
    clock: '<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 13.5"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 11.5 11 13.5 15 9.5"/>',
    share: '<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/>',
    phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
    gift: '<polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/>',
    close: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    pencil: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
    heart: '<path d="M20.5 8.8c0 5-8.5 10.2-8.5 10.2S3.5 13.8 3.5 8.8c0-3.6 4.5-4.9 8.5-.8 4-4.1 8.5-2.8 8.5.8Z"/>',
    thought: '<path d="M21 11.5a8.5 8.5 0 0 1-12.4 7.5L3 21l2-5.6A8.5 8.5 0 1 1 21 11.5Z"/><path d="M8.5 11h.01M12 11h.01M15.5 11h.01"/>'
  };

  function toast(msg) {
    try { if (window.WeChatAppEngine && WeChatAppEngine.triggerToast) { WeChatAppEngine.triggerToast(msg); return; } } catch (e) {}
    try { if (window.SysDialog && SysDialog.alert) { SysDialog.alert(msg); return; } } catch (e) {}
    try { alert(msg); } catch (e) {}
  }
  function readJSON(key, fb) {
    try { var v = JSON.parse(localStorage.getItem(key) || 'null'); return (v === null || v === undefined) ? fb : v; } catch (e) { return fb; }
  }
  function writeJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }
  function readFlag(key) {
    try { return localStorage.getItem(key) === '1'; } catch (e) { return false; }
  }
  function writeFlag(key, on) {
    try { localStorage.setItem(key, on ? '1' : '0'); } catch (e) {}
  }
  function store() {
    try {
      var reg = null;
      if (typeof AppRegistry !== 'undefined' && AppRegistry) reg = AppRegistry;
      else if (typeof window !== 'undefined' && window.AppRegistry) reg = window.AppRegistry;
      return (reg && reg.wechat && reg.wechat.wxStore) || null;
    } catch (e) { return null; }
  }
  function currentSession() {
    var st = store(); if (!st) return null;
    var list = st.sessions || [];
    for (var i = 0; i < list.length; i++) { if (list[i] && list[i].id === st.currentChatId) return list[i]; }
    return null;
  }
  function assistantSession() {
    var st = store(); if (!st) return null;
    var list = st.sessions || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i] && (list[i].id === ASSISTANT_ID || list[i].name === ASSISTANT_NAME)) return list[i];
    }
    return null;
  }
  function isAssistantChat() {
    var s = currentSession();
    return !!(s && !s.isGroup && (s.id === ASSISTANT_ID || s.name === ASSISTANT_NAME));
  }
  function persistStore() {
    var st = store();
    try { if (st && typeof st._persist === 'function') st._persist(); } catch (e) {}
  }

  /* ── 数据（只读已有的） ── */
  function innerLog() {
    try { return (window.CharInnerLife && CharInnerLife.getLog()) || []; } catch (e) { return []; }
  }
  function innerStateLabel(state) {
    var map = { ENGAGED: '在线聊天中', IDLE: '白天待机', DORMANT: '深夜休息', DREAM: '正在做梦' };
    return map[state] || state || '';
  }
  function currentStateLabel() {
    try { if (window.CharInnerLife && CharInnerLife.currentState) return innerStateLabel(CharInnerLife.currentState(new Date())); } catch (e) {}
    return '';
  }
  /* 心声开关：默认开，只有明确写 '0' 才关。 */
  function innerOn() {
    try { return localStorage.getItem(LS_INNER) !== '0'; } catch (e) { return true; }
  }
  function setInnerOn(on) {
    try { localStorage.setItem(LS_INNER, on ? '1' : '0'); } catch (e) {}
  }
  /* 内心日志的 appraise 有时会写进内部判断（节流门/开关名/变量名），不能直接上屏。
   * 根因：CharInnerLife（js/08）把诊断写进 appraise；抽屉只读不改它，所以在这里洗掉：
   * 含内部标记的整句丢弃，改用人话心情。 */
  var INNER_JUNK = /检查节流门|节流门|动手开关|proactive_off|proactive_on|ENGAGED|IDLE|DORMANT|DREAM|[a-z][a-z0-9_]*:[a-z0-9_]+/;
  function cleanThought(s) {
    var t = String(s == null ? '' : s).trim();
    if (!t) return '';
    if (INNER_JUNK.test(t)) return '';
    return t;
  }
  function moodForState(state) {
    var map = { ENGAGED: '在想你', IDLE: '在等你', DORMANT: '有点困', DREAM: '正在做梦' };
    return map[state] || '';
  }
  function memories() {
    var list = readJSON('guichao.memories.v1', []);
    if (!Array.isArray(list)) return [];
    return list.filter(function (m) { return m && (m.title || m.content); })
      .sort(function (a, b) { return (b.created || 0) - (a.created || 0); });
  }
  function diaryEntries() {
    try {
      if (!window.OtomeF || !OtomeF.diaryShelfCollect) return [];
      var m = readJSON('ck_diary_meta_v1', {});
      var c = readJSON('cike_cache_v1', {});
      var h = readJSON('ck_diary_shelf_v1', []);
      if (!Array.isArray(h)) h = [];
      var st = store(); var wxD = [];
      if (st && Array.isArray(st.diaries)) {
        wxD = st.diaries.map(function (d) {
          return { role: '', kind: 'diary', date: (d.date || '').split(' ')[0] || '未标注日期', weather: d.weather || '', text: d.text || '', createdAt: d.createdAt || 0 };
        });
      }
      return OtomeF.diaryShelfCollect(m, c, wxD, h) || [];
    } catch (e) { return []; }
  }
  function diaryDigests() {
    try { if (window.WxLongChat && typeof WxLongChat.latestDigests === 'function') return WxLongChat.latestDigests(3) || []; } catch (e) {}
    return [];
  }
  function diarySettings() {
    var ds = readJSON('ck_diary_settings', {});
    return { coverImg: ds.coverImg || '', coverColor: ds.coverColor || '', customCSS: ds.customCSS || '' };
  }
  function diaryAdapter() {
    return { collectEntries: diaryEntries, readOnly: true, role: '', digests: diaryDigests(), getSettings: diarySettings };
  }
  function giftCatalog() {
    try { if (window.OtomeF && Array.isArray(OtomeF.GIFTS)) return OtomeF.GIFTS; } catch (e) {}
    return [];
  }

  /* ── 活动历程：只取带数字时间戳的记录 ── */
  function buildTimeline() {
    var items = [];
    var log = innerLog();
    if (innerOn()) {
      for (var i = 0; i < log.length; i++) {
        var e = log[i];
        if (!e || !e.ts) continue;
        items.push({ ts: e.ts, kind: 'inner', title: innerStateLabel(e.state) || '内心', desc: cleanThought(e.act) || cleanThought(e.appraise) || innerStateLabel(e.state) || '', ref: 'inner' });
      }
    }
    var entries = diaryEntries();
    for (var j = 0; j < entries.length; j++) {
      var d = entries[j];
      var ts = (d && d.createdAt) || parseDiaryDate(d && d.date);
      if (!ts) continue;
      items.push({ ts: ts, kind: 'diary', title: '日记', desc: String((d && d.text) || '').slice(0, 60), ref: 'diary' });
    }
    var sess = currentSession();
    if (sess && Array.isArray(sess.messages)) {
      for (var k = 0; k < sess.messages.length; k++) {
        var m = sess.messages[k];
        if (m && m.type === 'gift' && m.ts) items.push({ ts: m.ts, kind: 'gift', title: '礼物', desc: String(m.text || '礼物'), ref: 'chat' });
      }
    }
    items.sort(function (a, b) { return b.ts - a.ts; });
    return items.slice(0, MAX_TIMELINE);
  }

  /* ── DOM ── */
  function chatDetailEl() { return document.getElementById('wx-view-chat-detail'); }
  function inputBarHeight() {
    var bar = $('.wx-input-bar', chatDetailEl());
    var h = bar ? bar.offsetHeight : 0;
    return h > 0 ? h : 60;
  }
  function applyBottom() {
    if (!els) return;
    var h = (els.root && !els.root.hidden) ? '0px' : (inputBarHeight() + 'px');
    els.root.style.bottom = h;
    if (els.gift) els.gift.style.bottom = h;
  }
  function onResize() { if (els && !els.root.hidden) applyBottom(); }

  function avatarHTML() {
    var sess = assistantSession();
    var src = sess && sess.avatarImg;
    if (src) return '<img src="' + esc(src) + '" alt="">';
    return '<div class="wxdr-ava-fallback">悟</div>';
  }
  function tabBtn(view, icon, label, dim) {
    return '<button type="button" class="wxdr-tab' + (dim ? ' wxdr-dim' : '') + '" data-wxdr-tab="' + view + '" aria-label="' + label + '">' + ico(ICO[icon], 24) + '</button>';
  }
  function entryRow(view) {
    var label = view === 'diary' ? '日记' : '心声';
    var icon = view === 'diary' ? ICO.book : ICO.thought;
    return '<button type="button" class="wxdr-act" data-wxdr-goto="' + view + '">'
      + '<span class="wxdr-act-ico">' + ico(icon, 22) + '</span>'
      + '<span class="wxdr-act-main"><span class="wxdr-act-t">' + label + '</span></span>'
      + '<span style="color:#c7c7cc;align-self:center;">' + ico('<polyline points="9 18 15 12 9 6"/>', 18) + '</span></button>';
  }

  function build() {
    var host = chatDetailEl();
    if (!host || els) return !!els;
    var root = document.createElement('div');
    root.className = 'wxdr-drawer';
    root.id = 'wxdr-drawer';
    root.hidden = true;
    root.innerHTML =
      '<div class="wxdr-head">'
      + '<button type="button" class="wxdr-close" data-wxdr-close aria-label="关闭">' + ico(ICO.close, 18) + '</button>'
      + '<button type="button" class="wxdr-share" data-wxdr-share aria-label="分享">' + ico(ICO.share, 18) + '</button>'
      + '<div class="wxdr-ava" data-wxdr-avatar role="button" aria-label="换头像">' + avatarHTML() + '<span class="wxdr-ava-badge">' + ico(ICO.pencil, 14) + '</span></div>'
      + '<div class="wxdr-name">' + DRAWER_NAME + '</div>'
      + '<div class="wxdr-online"><span>努力工作中</span></div>'
      + '</div>'
      + '<div class="wxdr-tabs">'
      + tabBtn('home', 'list', '活动历程')
      + tabBtn('inner', 'clock', '心声')
      + tabBtn('toolbox', 'shield', '工具箱')
      + tabBtn('phone', 'monitor', '查手机')
      + tabBtn('fingerprint', 'fingerprint', '人设与记忆')
      + '</div>'
      + '<div class="wxdr-body">'
      + '<section class="wxdr-view" data-wxdr-view="home"></section>'
      + '<section class="wxdr-view" data-wxdr-view="fingerprint"></section>'
      + '<section class="wxdr-view" data-wxdr-view="memory"></section>'
      + '<section class="wxdr-view" data-wxdr-view="diary"><div class="wxdr-diary-host" data-wxdr-diary-host></div></section>'
      + '<section class="wxdr-view" data-wxdr-view="inner"></section>'
      + '<section class="wxdr-view" data-wxdr-view="toolbox"></section>'
      + '</div>'
      + '<input type="file" accept="image/*" hidden data-wxdr-file>';
    host.appendChild(root);

    var gift = document.createElement('div');
    gift.className = 'wxdr-gift';
    gift.id = 'wxdr-gift';
    gift.hidden = true;
    gift.innerHTML =
      '<div class="wxdr-gift-head"><span class="wxdr-gift-title">礼物</span>'
      + '<button type="button" class="wxdr-gift-x" data-wxdr-gift-close aria-label="关闭">' + ico(ICO.close, 16) + '</button></div>'
      + '<div class="wxdr-gift-grid" data-wxdr-gift-grid></div>';
    host.appendChild(gift);

    els = {
      root: root, gift: gift,
      head: $('.wxdr-head', root), body: $('.wxdr-body', root),
      views: {}, tabs: {}
    };
    var vs = root.querySelectorAll('[data-wxdr-view]');
    for (var i = 0; i < vs.length; i++) els.views[vs[i].getAttribute('data-wxdr-view')] = vs[i];
    var ts = root.querySelectorAll('[data-wxdr-tab]');
    for (var j = 0; j < ts.length; j++) els.tabs[ts[j].getAttribute('data-wxdr-tab')] = ts[j];

    root.addEventListener('click', onDrawerClick);
    gift.addEventListener('click', onGiftClick);
    var file = $('[data-wxdr-file]', root);
    if (file) file.addEventListener('change', function () {
      var f = file.files && file.files[0];
      file.value = '';
      if (f) changeAvatar(f);
    });
    return true;
  }
  function ensureBuilt() {
    if (els) return true;
    return build();
  }

  /* ── 视图渲染 ── */
  function setActiveTab(view) {
    if (!els) return;
    var map = { home: 'home', fingerprint: 'fingerprint', memory: 'fingerprint', diary: 'home', inner: 'inner', toolbox: 'toolbox' };
    var active = map[view] || 'home';
    Object.keys(els.tabs).forEach(function (k) { els.tabs[k].classList.toggle('wxdr-on', k === active); });
  }
  function showView(name) {
    if (!ensureBuilt()) return;
    curView = name;
    if (name === 'toolbox') { tbMcpForm = false; tbModelOpen = false; }
    Object.keys(els.views).forEach(function (k) { els.views[k].classList.toggle('wxdr-on', k === name); });
    setActiveTab(name);
    if (name === 'home') renderHome();
    else if (name === 'fingerprint') renderFingerprint();
    else if (name === 'memory') renderMemory();
    else if (name === 'diary') renderDiary();
    else if (name === 'inner') renderInner();
    else if (name === 'toolbox') renderToolbox();
    if (els.body) els.body.scrollTop = 0;
  }
  function actRow(item) {
    var icon = item.kind === 'diary' ? ICO.book : (item.kind === 'gift' ? ICO.gift : ICO.thought);
    return '<button type="button" class="wxdr-act" data-wxdr-act="' + item.ref + '">'
      + '<span class="wxdr-act-ico">' + ico(icon, 22) + '</span>'
      + '<span class="wxdr-act-main"><span class="wxdr-act-t">' + esc(item.title) + '</span>'
      + (item.desc ? '<span class="wxdr-act-d">' + esc(item.desc) + '</span>' : '')
      + '<span class="wxdr-act-time">' + esc(fmtClock(item.ts)) + '</span></span></button>';
  }
  function groupHTML(title, items) {
    if (!items.length) return '';
    return '<div class="wxdr-sec">' + title + '</div>' + items.map(actRow).join('');
  }
  function renderHome() {
    var v = els.views.home; if (!v) return;
    var st = currentStateLabel();
    var log = innerLog();
    var latest = null;
    for (var i = log.length - 1; i >= 0; i--) { if (log[i] && log[i].ts) { latest = log[i]; break; } }
    var mood = '';
    if (latest) {
      mood = innerOn() ? (cleanThought(latest.appraise) || moodForState(latest.state)) : moodForState(latest.state);
    }
    if (!mood) mood = st || '';
    var items = buildTimeline();
    var today = items.filter(function (it) { return isToday(it.ts); });
    var yesterday = items.filter(function (it) { return isYesterday(it.ts); });
    var html = '<div class="wxdr-status">'
      + '<div class="wxdr-status-row"><span class="wxdr-status-k">正在</span><span class="wxdr-status-v">' + esc(st || '在线') + '</span></div>'
      + '<div class="wxdr-status-row"><span class="wxdr-status-k">心情</span><span class="wxdr-status-v">' + esc(mood || st || '') + '</span></div>'
      + '</div>'
      + entryRow('diary')
      + groupHTML('今天', today) + groupHTML('昨天', yesterday);
    if (!today.length && !yesterday.length) html += '<div class="wxdr-empty">最近没有活动</div>';
    v.innerHTML = html;
  }
  function renderFingerprint() {
    var v = els.views.fingerprint; if (!v) return;
    v.innerHTML = '<div class="wxdr-sec">阿悟</div>'
      + '<button type="button" class="wxdr-edit" data-wxdr-edit>' + ico(ICO.pencil, 16) + '<span>编辑</span></button>'
      + '<div class="wxdr-cards">'
      + '<button type="button" class="wxdr-card wxdr-card-persona" data-wxdr-card="persona">'
      + '<span><span class="wxdr-card-t">人设</span><span class="wxdr-card-s">请谨慎访问</span></span>'
      + '<span class="wxdr-card-b"><span>' + PERSONA_DATE + '</span>' + ico(ICO.heart, 18) + '</span></button>'
      + '<button type="button" class="wxdr-card wxdr-card-memory" data-wxdr-card="memory">'
      + '<span><span class="wxdr-card-t">记忆</span><span class="wxdr-card-s">请谨慎访问</span></span>'
      + '<span class="wxdr-card-b"><span>' + MEMORY_DATE + '</span>' + ico(ICO.thought, 18) + '</span></button>'
      + '</div>';
  }
  function renderMemory() {
    var v = els.views.memory; if (!v) return;
    var list = memories().slice(0, MAX_MEMORY_ROWS);
    var html = '<div class="wxdr-sec">他记得的事</div>';
    if (!list.length) { html += '<div class="wxdr-empty">还没有记忆</div>'; }
    html += list.map(function (m) {
      var when = m.created ? fmtDate(m.created) : '';
      var meta = [m.category || '', when].filter(function (x) { return !!x; }).join(' · ');
      return '<button type="button" class="wxdr-mem-row" data-wxdr-mem="' + esc(m.id || '') + '">'
        + '<span class="wxdr-mem-main"><span class="wxdr-mem-t">' + esc(m.title || String(m.content || '').slice(0, 24)) + '</span>'
        + (meta ? '<span class="wxdr-mem-m">' + esc(meta) + '</span>' : '') + '</span>'
        + '<span class="wxdr-mem-chev">›</span></button>';
    }).join('');
    v.innerHTML = html;
  }
  function renderDiary() {
    var v = els.views.diary; if (!v) return;
    var host = $('[data-wxdr-diary-host]', v);
    if (!host) return;
    try {
      if (window.__wxFolioDiary && __wxFolioDiary.mount) __wxFolioDiary.mount(host, diaryAdapter());
    } catch (e) {}
  }
  /* 心声：便签/小纸条。每一条是一张贴在板子上的小纸条，微微错开角度；
   * 内容是角色没说出口的真实想法（和表面言行有反差），带心情、时间、情绪标签；
   * 点一张展开看感知/想法/决定/行动/回想。关了就不显示、不更新。 */
  function renderInner() {
    var v = els.views.inner; if (!v) return;
    var on = innerOn();
    var html = '<button type="button" class="wxdr-set-row" data-wxdr-inner-toggle>'
      + '<span class="wxdr-set-t">心声</span>' + switchHTML(on) + '</button>';
    if (!on) { v.innerHTML = html; return; }
    var log = innerLog().slice().reverse().slice(0, MAX_INNER_ROWS);
    if (!log.length) { v.innerHTML = html + '<div class="wxdr-empty">还没有内心记录</div>'; return; }
    html += '<div class="wxdr-notes">' + log.map(function (e, i) {
      var thought = cleanThought(e.appraise) || cleanThought(e.act) || moodForState(e.state) || innerStateLabel(e.state) || '…';
      var tag = innerStateLabel(e.state) || '';
      var mood = moodForState(e.state) || tag || '';
      var seg = function (k, label) { var c = cleanThought(e[k]); return c ? '<div><b>' + label + '</b> ' + esc(c) + '</div>' : ''; };
      return '<div class="wxdr-note wxdr-note-t' + (i % 3) + ' wxdr-note-r' + (i % 3) + '" data-wxdr-inner role="button" tabindex="0">'
        + '<span class="wxdr-note-top"><span class="wxdr-note-mood">' + esc(mood) + '</span>'
        + '<span class="wxdr-note-time">' + esc(fmtDay(e.ts)) + '</span></span>'
        + '<span class="wxdr-note-text">' + esc(thought) + '</span>'
        + (tag ? '<span class="wxdr-note-tag">#' + esc(tag) + '</span>' : '')
        + '<span class="wxdr-note-detail">'
        + seg('sense', '感知') + seg('appraise', '想法') + seg('decide', '决定') + seg('act', '行动') + seg('reflect', '回想')
        + '<span><button type="button" class="wxdr-in-back" data-wxdr-inner-back>回聊天</button></span>'
        + '</span></div>';
    }).join('') + '</div>';
    v.innerHTML = html;
  }
  /* ── 工具箱：小手机的设置（MCP 接入 / 模型 / 主动生图 / 主动发语音） ── */
  function phoneMcp() {
    var list = readJSON(LS_MCP, []);
    return Array.isArray(list) ? list : [];
  }
  function phoneModel() {
    try { return localStorage.getItem(LS_MODEL) || ''; } catch (e) { return ''; }
  }
  function setPhoneModel(name) {
    try { localStorage.setItem(LS_MODEL, name || ''); } catch (e) {}
  }
  function phoneAddr(key) {
    try { return localStorage.getItem(key) || ''; } catch (e) { return ''; }
  }
  function setPhoneAddr(key, val) {
    try { localStorage.setItem(key, val || ''); } catch (e) {}
  }
  function switchHTML(on) {
    return '<span class="wxdr-switch' + (on ? ' wxdr-on' : '') + '" aria-hidden="true"><i></i></span>';
  }
  function renderToolbox() {
    var v = els.views.toolbox; if (!v) return;
    var mcp = phoneMcp();
    var model = phoneModel();
    var html = '<div class="wxdr-sec">工具箱</div>';
    /* 1. 接入 MCP 工具 */
    html += '<div class="wxdr-set-group"><div class="wxdr-set-head"><span class="wxdr-set-t">接入 MCP 工具</span>'
      + '<span class="wxdr-set-v">' + (mcp.length ? '已接 ' + mcp.length + ' 个' : '未接入') + '</span></div>';
    html += mcp.map(function (t) {
      return '<div class="wxdr-mcp-row"><span class="wxdr-mcp-main"><span class="wxdr-mcp-name">' + esc(t.name || '未命名') + '</span>'
        + '<span class="wxdr-mcp-url">' + esc(t.url || '') + '</span></span>'
        + '<button type="button" class="wxdr-mcp-toggle" data-wxdr-mcp-toggle="' + esc(t.id || '') + '" aria-label="启用或停用">' + switchHTML(!!t.enabled) + '</button>'
        + '<button type="button" class="wxdr-mcp-del" data-wxdr-mcp-del="' + esc(t.id || '') + '" aria-label="删除">×</button></div>';
    }).join('');
    if (tbMcpForm) {
      html += '<div class="wxdr-mcp-form"><input type="text" class="wxdr-input" data-wxdr-mcp-name placeholder="名称" maxlength="40">'
        + '<input type="text" class="wxdr-input" data-wxdr-mcp-url placeholder="服务器地址" maxlength="200">'
        + '<div class="wxdr-form-btns"><button type="button" class="wxdr-mini-btn wxdr-mini-primary" data-wxdr-mcp-ok>添加</button>'
        + '<button type="button" class="wxdr-mini-btn" data-wxdr-mcp-cancel>取消</button></div></div>';
    } else {
      html += '<button type="button" class="wxdr-add" data-wxdr-mcp-add>添加 MCP 工具</button>';
    }
    html += '</div>';
    /* 2. 更改模型 */
    html += '<div class="wxdr-set-group"><button type="button" class="wxdr-set-row" data-wxdr-model-toggle>'
      + '<span class="wxdr-set-t">更改模型</span><span class="wxdr-set-v">' + esc(model || '未设置') + ' ›</span></button>';
    if (tbModelOpen) {
      html += '<div class="wxdr-model-list">' + MODEL_OPTIONS.map(function (m) {
        return '<button type="button" class="wxdr-model-opt" data-wxdr-model-pick="' + esc(m) + '">'
          + '<span>' + esc(m) + '</span><span class="wxdr-model-check">' + (m === model ? '✓' : '') + '</span></button>';
      }).join('')
        + '<div class="wxdr-model-custom"><input type="text" class="wxdr-input" data-wxdr-model-custom placeholder="输入模型名" maxlength="80">'
        + '<button type="button" class="wxdr-mini-btn wxdr-mini-primary" data-wxdr-model-custom-ok>确定</button></div></div>';
    }
    html += '</div>';
    /* 3. 主动生图：开关 + 接口地址栏（留空显示未接入） */
    var imgAddr = phoneAddr(LS_IMG_ADDR);
    html += '<div class="wxdr-set-group"><div class="wxdr-set-head"><span class="wxdr-set-t">主动生图</span>'
      + '<span class="wxdr-set-v">' + esc(imgAddr || '未接入') + '</span></div>'
      + '<button type="button" class="wxdr-set-row" data-wxdr-toggle="img">'
      + '<span class="wxdr-set-t">开启</span>' + switchHTML(readFlag(LS_IMG)) + '</button>'
      + '<div class="wxdr-addr-form"><input type="text" class="wxdr-input" data-wxdr-addr="img" placeholder="接口地址 / IP" maxlength="200" value="' + esc(imgAddr) + '">'
      + '<button type="button" class="wxdr-mini-btn wxdr-mini-primary" data-wxdr-addr-save="img">保存</button></div></div>';
    /* 4. 主动发语音：开关 + 接口地址栏（留空显示未接入；是发语音，不是发图片） */
    var voiceAddr = phoneAddr(LS_VOICE_ADDR);
    html += '<div class="wxdr-set-group"><div class="wxdr-set-head"><span class="wxdr-set-t">主动发语音</span>'
      + '<span class="wxdr-set-v">' + esc(voiceAddr || '未接入') + '</span></div>'
      + '<button type="button" class="wxdr-set-row" data-wxdr-toggle="voice">'
      + '<span class="wxdr-set-t">开启</span>' + switchHTML(readFlag(LS_VOICE)) + '</button>'
      + '<div class="wxdr-addr-form"><input type="text" class="wxdr-input" data-wxdr-addr="voice" placeholder="接口地址 / IP" maxlength="200" value="' + esc(voiceAddr) + '">'
      + '<button type="button" class="wxdr-mini-btn wxdr-mini-primary" data-wxdr-addr-save="voice">保存</button></div></div>';
    /* 5. 网页抓取：接口地址栏（留空显示未接入） */
    var scrapeAddr = phoneAddr(LS_SCRAPE_ADDR);
    html += '<div class="wxdr-set-group"><div class="wxdr-set-head"><span class="wxdr-set-t">网页抓取</span>'
      + '<span class="wxdr-set-v">' + esc(scrapeAddr || '未接入') + '</span></div>'
      + '<div class="wxdr-addr-form"><input type="text" class="wxdr-input" data-wxdr-addr="scrape" placeholder="接口地址 / IP" maxlength="200" value="' + esc(scrapeAddr) + '">'
      + '<button type="button" class="wxdr-mini-btn wxdr-mini-primary" data-wxdr-addr-save="scrape">保存</button></div></div>';
    v.innerHTML = html;
  }

  /* ── 行为 ── */
  function refreshAvatar() {
    if (!els) return;
    var av = $('.wxdr-ava', els.root);
    if (av) av.innerHTML = avatarHTML() + '<span class="wxdr-ava-badge">' + ico(ICO.pencil, 14) + '</span>';
  }
  function open() {
    if (!ensureBuilt()) return;
    try { if (window.WeChatAppEngine && WeChatAppEngine.hideExtPanels) WeChatAppEngine.hideExtPanels(); } catch (e) {}
    closeGiftPicker();
    refreshAvatar();
    els.root.hidden = false;
    try { var host = chatDetailEl(); if (host) host.classList.add('wxdr-open'); } catch (e) {}
    applyBottom();
    if (!resizeBound) { try { window.addEventListener('resize', onResize); resizeBound = true; } catch (e) {} }
    showView('home');
  }
  function close() {
    if (!els) return;
    els.root.hidden = true;
    try { var host = chatDetailEl(); if (host) host.classList.remove('wxdr-open'); } catch (e) {}
    closeGiftPicker();
    if (resizeBound) { try { window.removeEventListener('resize', onResize); } catch (e) {} resizeBound = false; }
  }
  function openFromAvatar() {
    if (isAssistantChat()) { open(); return; }
    try { if (window.WeChatAppEngine && WeChatAppEngine.openProfileFromChat) WeChatAppEngine.openProfileFromChat(); } catch (e) {}
  }
  function backToChat() {
    close();
    try {
      var stream = document.getElementById('wx-msg-stream-container');
      if (stream) stream.scrollTop = stream.scrollHeight;
    } catch (e) {}
  }
  function openMemory() {
    close();
    try { if (window.AppManager && AppManager.launch) AppManager.launch('guichao'); } catch (e) {}
  }
  function openPersona() {
    close();
    try { if (window.WeChatAppEngine && WeChatAppEngine.openProfile) WeChatAppEngine.openProfile(ASSISTANT_NAME); } catch (e) {}
  }
  function editPersona() {
    try {
      if (window.WeChatAppEngine) {
        WeChatAppEngine.activeProfileId = ASSISTANT_ID;
        if (WeChatAppEngine.editCompanionRemark) WeChatAppEngine.editCompanionRemark();
      }
    } catch (e) {}
  }
  function changeAvatar(file) {
    if (!file) return;
    if (file.size > AVATAR_MAX_BYTES) { toast('图片太大了，换张小一点的'); return; }
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var sess = assistantSession();
        if (!sess || !reader.result) return;
        sess.avatarImg = String(reader.result);
        persistStore();
        refreshAvatar();
        try { if (window.WeChatAppEngine && WeChatAppEngine.renderUpdates) WeChatAppEngine.renderUpdates(); } catch (e) {}
      } catch (e) {}
    };
    try { reader.readAsDataURL(file); } catch (e) {}
  }

  function shareProfile() {
    var text = '阿悟 — 努力工作中';
    try {
      if (navigator.share) {
        navigator.share({ title: '阿悟', text: text }).catch(function () {});
        return;
      }
    } catch (e) {}
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { toast('已复制'); }, function () { toast('复制失败'); });
        return;
      }
    } catch (e) {}
    try {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      document.execCommand('copy'); document.body.removeChild(ta);
      toast('已复制');
    } catch (e) { toast('分享失败'); }
  }

  /* ── 礼物 ── */
  function openGiftPicker() {
    if (!ensureBuilt()) return;
    var list = giftCatalog();
    if (!list.length) { toast('礼物暂不可用'); return; }
    var grid = $('[data-wxdr-gift-grid]', els.gift);
    if (grid) {
      grid.innerHTML = list.map(function (g) {
        return '<button type="button" class="wxdr-gift-item" data-wxdr-gift="' + esc(g.id) + '">'
          + '<span class="wxdr-gift-ico">' + (g.ico || ico(ICO.gift, 24)) + '</span>'
          + '<span>' + esc(g.name || '礼物') + '</span></button>';
      }).join('');
    }
    applyBottom();
    els.gift.hidden = false;
  }
  function closeGiftPicker() {
    if (els && els.gift) els.gift.hidden = true;
  }
  function sendGift(id) {
    var list = giftCatalog();
    var g = null;
    for (var i = 0; i < list.length; i++) { if (list[i] && list[i].id === id) { g = list[i]; break; } }
    if (!g) return;
    var st = store();
    var sess = currentSession();
    if (!st || !sess) return;
    sess.messages = sess.messages || [];
    sess.messages.push({ id: 'gf_' + Date.now(), sender: '我', type: 'gift', title: '礼物', text: g.name || '礼物', time: '刚刚', ts: Date.now() });
    sess.preview = '[礼物] ' + (g.name || '礼物');
    sess.lastTime = '刚刚';
    persistStore();
    closeGiftPicker();
    try { if (window.WeChatAppEngine && WeChatAppEngine.renderUpdates) WeChatAppEngine.renderUpdates(); } catch (e) {}
    toast('已送出');
  }

  /* ── 事件分发（事件委托，不改 js/00 的已有绑定） ── */
  function onDrawerClick(ev) {
    var t = ev.target && ev.target.closest ? ev.target.closest('[data-wxdr-tab],[data-wxdr-goto],[data-wxdr-act],[data-wxdr-card],[data-wxdr-edit],[data-wxdr-mem],[data-wxdr-inner],[data-wxdr-inner-back],[data-wxdr-inner-toggle],[data-wxdr-close],[data-wxdr-avatar],[data-wxdr-share],[data-wxdr-mcp-add],[data-wxdr-mcp-ok],[data-wxdr-mcp-cancel],[data-wxdr-mcp-toggle],[data-wxdr-mcp-del],[data-wxdr-model-toggle],[data-wxdr-model-pick],[data-wxdr-model-custom-ok],[data-wxdr-addr-save],[data-wxdr-toggle]') : null;
    if (!t) return;
    if (t.hasAttribute('data-wxdr-close')) { close(); return; }
    if (t.hasAttribute('data-wxdr-share')) { shareProfile(); return; }
    if (t.hasAttribute('data-wxdr-inner-toggle')) { setInnerOn(!innerOn()); renderInner(); return; }
    if (t.hasAttribute('data-wxdr-avatar')) {
      var file = $('[data-wxdr-file]', els.root);
      if (file) file.click();
      return;
    }
    if (t.hasAttribute('data-wxdr-inner-back')) { ev.stopPropagation(); backToChat(); return; }
    if (t.hasAttribute('data-wxdr-inner')) { t.classList.toggle('wxdr-open'); return; }
    if (t.hasAttribute('data-wxdr-tab')) {
      var tab = t.getAttribute('data-wxdr-tab');
      if (tab === 'phone') { toast('查手机第二批再做'); return; }
      showView(tab);
      return;
    }
    if (t.hasAttribute('data-wxdr-mcp-add')) { tbMcpForm = true; renderToolbox(); return; }
    if (t.hasAttribute('data-wxdr-mcp-cancel')) { tbMcpForm = false; renderToolbox(); return; }
    if (t.hasAttribute('data-wxdr-mcp-ok')) {
      var nameEl = $('[data-wxdr-mcp-name]', els.views.toolbox);
      var urlEl = $('[data-wxdr-mcp-url]', els.views.toolbox);
      var nm = nameEl ? String(nameEl.value || '').trim() : '';
      var ur = urlEl ? String(urlEl.value || '').trim() : '';
      if (!nm || !ur) { toast('名称和服务器地址都要填'); return; }
      var list = phoneMcp();
      list.push({ id: 'mcp_' + Date.now(), name: nm, url: ur, enabled: true });
      writeJSON(LS_MCP, list);
      tbMcpForm = false;
      renderToolbox();
      return;
    }
    if (t.hasAttribute('data-wxdr-mcp-toggle')) {
      var tid = t.getAttribute('data-wxdr-mcp-toggle');
      var ls = phoneMcp();
      for (var i = 0; i < ls.length; i++) { if (ls[i] && ls[i].id === tid) { ls[i].enabled = !ls[i].enabled; break; } }
      writeJSON(LS_MCP, ls);
      renderToolbox();
      return;
    }
    if (t.hasAttribute('data-wxdr-mcp-del')) {
      var did = t.getAttribute('data-wxdr-mcp-del');
      var dl = phoneMcp().filter(function (x) { return !x || x.id !== did; });
      writeJSON(LS_MCP, dl);
      renderToolbox();
      return;
    }
    if (t.hasAttribute('data-wxdr-model-toggle')) { tbModelOpen = !tbModelOpen; renderToolbox(); return; }
    if (t.hasAttribute('data-wxdr-model-pick')) {
      setPhoneModel(t.getAttribute('data-wxdr-model-pick') || '');
      tbModelOpen = false;
      renderToolbox();
      return;
    }
    if (t.hasAttribute('data-wxdr-model-custom-ok')) {
      var cEl = $('[data-wxdr-model-custom]', els.views.toolbox);
      var cm = cEl ? String(cEl.value || '').trim() : '';
      if (!cm) { toast('先输入模型名'); return; }
      setPhoneModel(cm);
      tbModelOpen = false;
      renderToolbox();
      return;
    }
    if (t.hasAttribute('data-wxdr-addr-save')) {
      var kind = t.getAttribute('data-wxdr-addr-save');
      var aEl = $('[data-wxdr-addr="' + kind + '"]', els.views.toolbox);
      var av = aEl ? String(aEl.value || '').trim() : '';
      var aKey = kind === 'img' ? LS_IMG_ADDR : kind === 'voice' ? LS_VOICE_ADDR : LS_SCRAPE_ADDR;
      setPhoneAddr(aKey, av);
      renderToolbox();
      return;
    }
    if (t.hasAttribute('data-wxdr-toggle')) {
      var kind = t.getAttribute('data-wxdr-toggle');
      if (kind === 'img') writeFlag(LS_IMG, !readFlag(LS_IMG));
      else if (kind === 'voice') writeFlag(LS_VOICE, !readFlag(LS_VOICE));
      renderToolbox();
      return;
    }
    if (t.hasAttribute('data-wxdr-goto')) { showView(t.getAttribute('data-wxdr-goto')); return; }
    if (t.hasAttribute('data-wxdr-act')) {
      var ref = t.getAttribute('data-wxdr-act');
      if (ref === 'diary') { showView('diary'); return; }
      backToChat();
      return;
    }
    if (t.hasAttribute('data-wxdr-card')) {
      if (t.getAttribute('data-wxdr-card') === 'memory') { showView('memory'); return; }
      openPersona();
      return;
    }
    if (t.hasAttribute('data-wxdr-edit')) { editPersona(); return; }
    if (t.hasAttribute('data-wxdr-mem')) { openMemory(); return; }
  }
  function onGiftClick(ev) {
    var t = ev.target && ev.target.closest ? ev.target.closest('[data-wxdr-gift-close],[data-wxdr-gift]') : null;
    if (!t) return;
    if (t.hasAttribute('data-wxdr-gift-close')) { closeGiftPicker(); return; }
    if (t.hasAttribute('data-wxdr-gift')) sendGift(t.getAttribute('data-wxdr-gift'));
  }

  window.__wxAgentDrawer = {
    open: open, close: close, openFromAvatar: openFromAvatar,
    openGiftPicker: openGiftPicker, closeGiftPicker: closeGiftPicker,
    showView: showView, isAssistantChat: isAssistantChat, version: VERSION
  };
})();
