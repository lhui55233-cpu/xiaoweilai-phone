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

  /* 工具箱 v1 只读快照（2026-12-04 实测/健康面板 2026-12-03），以后接动态数据。 */
  var TOOLBOX = {
    mcp: [
      ['总数', '157 个'],
      ['内置', '57 个'],
      ['自定义', '100 个'],
      ['统计时间', '2026-12-03']
    ],
    model: [
      ['模型', 'Muse Spark'],
      ['订阅', '无（免费）'],
      ['免费周额度', '33% 已用'],
      ['重置', '12月10日 13:16'],
      ['30B 额度', '剩 30B（已用 2%）']
    ],
    devices: [
      ['魅族 20 手机', 'Muse App 内浏览器'],
      ['Mac', 'Chrome 扩展'],
      ['Tailscale 节点 muse', '100.81.198.10']
    ]
  };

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
    toolbox: '<path d="M21 8l-9-5-9 5v8l9 5 9-5V8z"/><path d="M3 8l9 5 9-5"/><path d="M12 13v8"/>',
    phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
    gift: '<polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/>',
    close: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    back: '<polyline points="15 18 9 12 15 6"/>',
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
  function store() {
    try { return (window.AppRegistry && AppRegistry.wechat && AppRegistry.wechat.wxStore) || null; } catch (e) { return null; }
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
  function currentStateRaw() {
    try { if (window.CharInnerLife && CharInnerLife.currentState) return CharInnerLife.currentState(new Date()); } catch (e) {}
    return '';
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

  /* ── 活动历程：只取带数字时间戳的记录；聊天/礼物的时间串解析成时间戳 ── */
  function parseChatTime(s, fb) {
    var t = String(s || '').trim();
    if (!t) return fb || 0;
    if (t === '刚刚') return Date.now();
    var now = new Date(), m, d;
    m = t.match(/^昨天\s*(\d{1,2}):(\d{2})/);
    if (m) { d = new Date(now); d.setDate(d.getDate() - 1); d.setHours(+m[1], +m[2], 0, 0); return d.getTime(); }
    m = t.match(/^(\d{1,2}):(\d{2})/);
    if (m) { d = new Date(now); d.setHours(+m[1], +m[2], 0, 0); return d.getTime(); }
    m = t.match(/^(\d{1,2})月(\d{1,2})日(?:\s*(\d{1,2}):(\d{2}))?/);
    if (m) { d = new Date(now); d.setMonth(+m[1] - 1, +m[2]); d.setHours(+(m[3] || 12), +(m[4] || 0), 0, 0); return d.getTime(); }
    return fb || 0;
  }
  function msgText(m) {
    if (!m) return '';
    return String(m.content || m.text || m.title || '').replace(/\n/g, ' ').trim();
  }
  function callLog() {
    try { var v = JSON.parse(localStorage.getItem('phone_call_log_v1') || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; }
  }
  function buildTimeline() {
    var items = [];
    var log = innerLog();
    for (var i = 0; i < log.length; i++) {
      var e = log[i];
      if (!e || !e.ts) continue;
      items.push({ ts: e.ts, kind: 'inner', title: innerStateLabel(e.state) || '内心', desc: e.act || e.appraise || '', ref: 'inner' });
    }
    var entries = diaryEntries();
    for (var j = 0; j < entries.length; j++) {
      var d = entries[j];
      var ts = (d && d.createdAt) || parseDiaryDate(d && d.date);
      if (!ts) continue;
      items.push({ ts: ts, kind: 'diary', title: '日记', desc: String((d && d.text) || '').slice(0, 60), ref: 'diary' });
    }
    var st = store();
    var list = (st && st.sessions) || [];
    for (var s = 0; s < list.length; s++) {
      var sess = list[s];
      if (!sess || !Array.isArray(sess.messages)) continue;
      var sid = sess.id;
      var sname = sess.remark || sess.name || '';
      for (var k = 0; k < sess.messages.length; k++) {
        var m = sess.messages[k];
        if (!m || m.type !== 'gift') continue;
        var gts = m.ts || parseChatTime(m.time, 0);
        if (!gts) continue;
        items.push({ ts: gts, kind: 'gift', title: '礼物', desc: String(m.text || '礼物'), ref: 'chat', sid: sid });
      }
      /* 每段会话只取最新一条非礼物消息进时间线，避免刷屏 */
      var last = null;
      for (var q = sess.messages.length - 1; q >= 0; q--) {
        var mm = sess.messages[q];
        if (mm && mm.type !== 'time_gap' && mm.type !== 'gift' && msgText(mm)) { last = mm; break; }
      }
      if (last) {
        var cts = last.ts || parseChatTime(last.time, 0);
        if (cts) items.push({ ts: cts, kind: 'chat', title: sname ? ('和' + sname + '聊天') : '聊天', desc: msgText(last).slice(0, 60), ref: 'chat', sid: sid });
      }
    }
    var calls = callLog();
    for (var c = 0; c < calls.length; c++) {
      var cl = calls[c];
      if (!cl || !cl.time) continue;
      var typeLabel = cl.type === 'missed' ? '未接来电' : (cl.type === 'incoming' ? '来电' : '去电');
      items.push({ ts: cl.time, kind: 'call', title: typeLabel + ' · ' + (cl.name || ''), desc: String(cl.summary || cl.duration || ''), ref: 'call', name: cl.name || '' });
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
    var h = inputBarHeight() + 'px';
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
  function backBtn() {
    return '<button type="button" class="wxdr-back" data-wxdr-back>' + ico(ICO.back, 18) + '<span>返回</span></button>';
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
      + '<div class="wxdr-ava" data-wxdr-avatar role="button" aria-label="换头像">' + avatarHTML() + '<span class="wxdr-ava-badge">' + ico(ICO.pencil, 14) + '</span></div>'
      + '<div class="wxdr-name">' + DRAWER_NAME + '</div>'
      + '<div class="wxdr-online"><span>在线</span></div>'
      + '</div>'
      + '<div class="wxdr-tabs">'
      + tabBtn('home', 'list', '活动历程')
      + tabBtn('worldbook', 'book', '世界书')
      + tabBtn('phone', 'monitor', '查手机')
      + tabBtn('fingerprint', 'fingerprint', '人设与记忆')
      + tabBtn('clock', 'clock', '时钟', true)
      + tabBtn('toolbox', 'toolbox', '工具箱')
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
    var map = { home: 'home', fingerprint: 'fingerprint', memory: 'fingerprint', diary: 'home', inner: 'home', toolbox: 'toolbox' };
    var active = map[view] || 'home';
    Object.keys(els.tabs).forEach(function (k) { els.tabs[k].classList.toggle('wxdr-on', k === active); });
  }
  function showView(name) {
    if (!ensureBuilt()) return;
    curView = name;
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
    var icon = item.kind === 'diary' ? ICO.book : (item.kind === 'gift' ? ICO.gift : (item.kind === 'call' ? ICO.phone : (item.kind === 'chat' ? ICO.thought : ICO.thought)));
    var extra = (item.sid ? ' data-wxdr-sid="' + esc(item.sid) + '"' : '') + (item.name ? ' data-wxdr-name="' + esc(item.name) + '"' : '');
    return '<button type="button" class="wxdr-act" data-wxdr-act="' + item.ref + '"' + extra + '>'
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
    var doing = '';
    var mood = '';
    for (var i = log.length - 1; i >= 0; i--) {
      if (!log[i]) continue;
      if (!doing && log[i].act) doing = log[i].act;
      if (!mood && log[i].appraise) mood = log[i].appraise;
      if (doing && mood) break;
    }
    var thinking = currentStateRaw() === 'ENGAGED';
    var items = buildTimeline();
    var today = items.filter(function (it) { return isToday(it.ts); });
    var yesterday = items.filter(function (it) { return isYesterday(it.ts); });
    var html = '<div class="wxdr-status">'
      + '<div class="wxdr-status-row"><span class="wxdr-status-k">正在</span>' + (thinking ? '<span class="wxdr-think" aria-hidden="true"></span>' : '') + '<span class="wxdr-status-v">' + esc(doing || st || '在线') + '</span></div>'
      + '<div class="wxdr-status-row"><span class="wxdr-status-k">心情</span><span class="wxdr-status-v">' + esc(mood || st || '') + '</span></div>'
      + '</div>'
      + entryRow('diary') + entryRow('inner')
      + groupHTML('今天', today) + groupHTML('昨天', yesterday);
    if (!today.length && !yesterday.length) html += '<div class="wxdr-empty">最近没有活动</div>';
    v.innerHTML = html;
  }
  function renderFingerprint() {
    var v = els.views.fingerprint; if (!v) return;
    v.innerHTML = backBtn()
      + '<div class="wxdr-sec">阿悟</div>'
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
    var html = backBtn() + '<div class="wxdr-sec">他记得的事</div>';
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
  function renderInner() {
    var v = els.views.inner; if (!v) return;
    var log = innerLog().slice().reverse().slice(0, MAX_INNER_ROWS);
    var html = backBtn() + '<div class="wxdr-sec">心声</div>';
    if (!log.length) { html += '<div class="wxdr-empty">还没有内心记录</div>'; }
    html += log.map(function (e) {
      var seg = function (k, label) { return e[k] ? '<div><b>' + label + '</b> ' + esc(e[k]) + '</div>' : ''; };
      return '<div class="wxdr-in-row" data-wxdr-inner role="button" tabindex="0">'
        + '<span class="wxdr-in-top"><span class="wxdr-in-time">' + esc(fmtDay(e.ts)) + '</span>'
        + '<span class="wxdr-in-state">' + esc(innerStateLabel(e.state)) + '</span></span>'
        + '<span class="wxdr-in-text">' + esc(e.appraise || e.act || '') + '</span>'
        + '<span class="wxdr-in-detail">'
        + seg('sense', '感知') + seg('appraise', '想法') + seg('decide', '决定') + seg('act', '行动') + seg('reflect', '回想')
        + '<span><button type="button" class="wxdr-in-back" data-wxdr-inner-back>回聊天</button></span>'
        + '</span></div>';
    }).join('');
    v.innerHTML = html;
  }
  function tbGroupHTML(title, rows) {
    return '<div class="wxdr-tb-group"><div class="wxdr-tb-title">' + title + '</div>'
      + rows.map(function (r) {
        return '<div class="wxdr-tb-row"><span class="wxdr-tb-k">' + esc(r[0]) + '</span><span class="wxdr-tb-v">' + esc(r[1]) + '</span></div>';
      }).join('') + '</div>';
  }
  function renderToolbox() {
    var v = els.views.toolbox; if (!v) return;
    v.innerHTML = backBtn()
      + tbGroupHTML('MCP 工具', TOOLBOX.mcp)
      + tbGroupHTML('模型配置', TOOLBOX.model)
      + tbGroupHTML('已连接设备', TOOLBOX.devices);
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
    applyBottom();
    if (!resizeBound) { try { window.addEventListener('resize', onResize); resizeBound = true; } catch (e) {} }
    els.root.hidden = false;
    showView('home');
  }
  function close() {
    if (!els) return;
    els.root.hidden = true;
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
    var t = ev.target && ev.target.closest ? ev.target.closest('[data-wxdr-tab],[data-wxdr-back],[data-wxdr-goto],[data-wxdr-act],[data-wxdr-card],[data-wxdr-edit],[data-wxdr-mem],[data-wxdr-inner],[data-wxdr-inner-back],[data-wxdr-close],[data-wxdr-avatar]') : null;
    if (!t) return;
    if (t.hasAttribute('data-wxdr-close')) { close(); return; }
    if (t.hasAttribute('data-wxdr-avatar')) {
      var file = $('[data-wxdr-file]', els.root);
      if (file) file.click();
      return;
    }
    if (t.hasAttribute('data-wxdr-back')) { showView('home'); return; }
    if (t.hasAttribute('data-wxdr-inner-back')) { ev.stopPropagation(); backToChat(); return; }
    if (t.hasAttribute('data-wxdr-inner')) { t.classList.toggle('wxdr-open'); return; }
    if (t.hasAttribute('data-wxdr-tab')) {
      var tab = t.getAttribute('data-wxdr-tab');
      if (tab === 'worldbook') { toast('世界书第二批再做'); return; }
      if (tab === 'phone') { toast('查手机第二批再做'); return; }
      if (tab === 'clock') { toast('时钟功能未定'); return; }
      showView(tab);
      return;
    }
    if (t.hasAttribute('data-wxdr-goto')) { showView(t.getAttribute('data-wxdr-goto')); return; }
    if (t.hasAttribute('data-wxdr-act')) {
      var ref = t.getAttribute('data-wxdr-act');
      if (ref === 'diary') { showView('diary'); return; }
      var sid = t.getAttribute('data-wxdr-sid');
      var nm = t.getAttribute('data-wxdr-name');
      close();
      try {
        if (window.WeChatAppEngine && WeChatAppEngine.openChatDetail) {
          if (sid) { WeChatAppEngine.openChatDetail(sid); return; }
          if (nm) {
            var st2 = store(); var ls = (st2 && st2.sessions) || [];
            for (var i2 = 0; i2 < ls.length; i2++) {
              if (ls[i2] && (ls[i2].name === nm || ls[i2].remark === nm)) { WeChatAppEngine.openChatDetail(ls[i2].id); return; }
            }
          }
        }
      } catch (e) {}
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
