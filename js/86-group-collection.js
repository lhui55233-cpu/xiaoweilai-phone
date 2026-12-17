/* ── 微信收藏 · 集装箱码头（GROUP-COLLECTION）──
 * IIFE，只暴露一个 window.GroupCollection；CSS 选择器用 wcol- 前缀。
 * 这一层只留数据层 + 口袋视图 + 动作表；码头（巨字 / 3D 箱子 / 吊车）见 js/89
 * window.GroupDepot，样式见 css/49。旧的邮票册书架 + 对开门已删（2026-12-02，
 * 按 Nadia's Depot 集装箱效果重做；删完按方案 §5.3 的 grep 验收零命中）。
 * 收藏页 = 码头，一夹一个集装箱：默认两夹——票根（日记里撕下的票根自动进，活取自
 * PetHomeBook.tornStubs，不存快照、不漂移）与聊天记录（旧 store.favorites 搬过来）。
 * 点箱子 → 吊车吊到顶中开门 → 里面直接就是口袋（前 3 张扇形摊开 + 抽出放大 +
 * 左右滑 + 点一下塞回去）；夹子颜色默认跟主题色 var(--gv-accent)，夹子自选色只
 * 存在夹子自己的 color 里，不动全局主题；陶土底色 #E27657 是场景页底色（css/48）。
 * WebGL 失败 / js/89 被拦时走 DOM 扁平网格回退（fallbackHTML），不白屏。
 * 旧的纯文字收藏列表已删（js/00 openFavorites 改走这里）；三处“加入收藏”写入点
 * （长按消息、图片查看器、表情长按）改写进聊天记录夹，GroupCollection 缺失时回落
 * 到旧 store.favorites，不丢收藏。 */
(function () {
  'use strict';
  var KEY = 'phone_wx_collections_v1';
  var SWATCHES = [
    { c: '#1e4d3a', n: '深绿' }, { c: '#34363b', n: '墨色' }, { c: '#c87a5a', n: '陶土' },
    { c: '#2f9e7e', n: '薄荷' }, { c: '#7a5fb5', n: '暮紫' }, { c: '#3a7bd5', n: '海盐' }
  ];
  var RM = false;
  try { RM = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}
  var S = { view: 'depot', folderId: null, pulled: -1, sheet: null, confirmDel: null, _px: null, _swiped: false, _slide: '', _rect: null };

  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function toast(msg) {
    try { if (window.WeChatAppEngine && WeChatAppEngine.triggerToast) { WeChatAppEngine.triggerToast(msg); return; } } catch (e) {}
    try {
      var o = document.getElementById('wx-fav-overlay'); if (!o) return;
      var t = o.querySelector('.wcol-toast'); if (t) t.remove();
      t = document.createElement('div'); t.className = 'wcol-toast'; t.textContent = msg; o.appendChild(t);
      setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 1600);
    } catch (e2) {}
  }
  function askName(title, def, cb) {
    try {
      if (window.WeChatAppEngine && WeChatAppEngine.showInputDialog) { WeChatAppEngine.showInputDialog(title, def || '', cb); return; }
    } catch (e) {}
    try { var v = window.prompt(title, def || ''); if (v !== null && v !== undefined) cb(v); } catch (e2) {}
  }
  /* 主题 accent 解析成 hex（回退网格用；3D 标签在 js/89 里自己再算一遍）。 */
  function accentHex() {
    try {
      var o = document.getElementById('wx-fav-overlay') || document.documentElement;
      var v = (window.getComputedStyle(o).getPropertyValue('--gv-accent') || '').trim();
      if (!v) v = '#34363b';
      if (v.charAt(0) === '#') return v;
      var m = v.match(/rgba?\(([^)]+)\)/);
      if (m) {
        var p = m[1].split(',').map(function (x) { return Math.round(parseFloat(x)) || 0; });
        return '#' + p.slice(0, 3).map(function (n) { var s = Math.max(0, Math.min(255, n)).toString(16); return s.length < 2 ? '0' + s : s; }).join('');
      }
    } catch (e) {}
    return '#34363b';
  }

  /* ── 数据：phone_wx_collections_v1 ── */
  function readRaw() { try { var v = JSON.parse(localStorage.getItem(KEY) || 'null'); return (v && typeof v === 'object') ? v : null; } catch (e) { return null; } }
  function write(data) { try { localStorage.setItem(KEY, JSON.stringify(data)); return true; } catch (e) { return false; } }
  function normFav(f) {
    if (!f || typeof f !== 'object') return null;
    var content = (typeof f.content === 'string') ? f.content : '';
    if (!content) return null;
    return {
      id: String(f.id || ('fav_' + Date.now())), type: ['image', 'audio', 'oracle', 'movie_invite', 'postcard', 'gift'].includes(f.type) ? f.type : 'text',
      content: content, from: String(f.from || ''), time: String(f.time || ''),
      title: String(f.title || ''), at: f.at || '', sessionId: String(f.sessionId || ''),
      messageId: String(f.messageId || ''), duration: Number(f.duration) || 0,
      pianoIndex: Number.isInteger(f.pianoIndex) ? f.pianoIndex : null,
      stickerPack: f.stickerPack || '', stickerName: f.stickerName || '', stickerId: f.stickerId || ''
    };
  }
  function normalize(data) {
    if (!data || typeof data !== 'object') data = { v: 1, folders: [] };
    if (!Array.isArray(data.folders)) data.folders = [];
    var hasT = false, hasC = false;
    data.folders.forEach(function (f) { if (!f || typeof f !== 'object') return; if (f.kind === 'tickets') hasT = true; if (f.kind === 'chats') hasC = true; if (!Array.isArray(f.items)) f.items = []; });
    data.folders = data.folders.filter(function (f) { return f && typeof f === 'object' && f.id && f.name; });
    if (!hasT) data.folders.unshift({ id: 'tickets', name: '票根', kind: 'tickets', color: null, items: [] });
    if (!hasC) {
      var ci = -1; data.folders.forEach(function (f, i) { if (f.kind === 'tickets') ci = i; });
      var ch = { id: 'chats', name: '聊天记录', kind: 'chats', color: null, items: [] };
      if (ci >= 0) data.folders.splice(ci + 1, 0, ch); else data.folders.push(ch);
    }
    if (!Array.isArray(data.archived)) data.archived = [];
    data.v = 1;
    return data;
  }
  /* 把旧 store.favorites 搬进聊天记录夹（按 id 去重，幂等）。首次创建数据时在创建分支里
   * 跑一次；之后每次 ensure 也顺手搬——备份恢复等路径可能把旧收藏写回 store.favorites。 */
  function drainInto(data) {
    var n = 0;
    try {
      /* 注意：AppRegistry 是 js/00 顶层的 const，不是 window 上的属性——必须用裸名读，window.AppRegistry 是 undefined。 */
      var store = (typeof AppRegistry !== 'undefined' && AppRegistry['wechat'] && AppRegistry['wechat'].wxStore) || null;
      var favs = (store && Array.isArray(store.favorites)) ? store.favorites : [];
      if (!favs.length) return 0;
      var chats = null; data.folders.forEach(function (f) { if (f.kind === 'chats') chats = f; });
      if (!chats) return 0;
      var have = {}; chats.items.forEach(function (it) { have[it.id] = 1; });
      favs.forEach(function (f) { var nf = normFav(f); if (nf && !have[nf.id]) { chats.items.unshift(nf); have[nf.id] = 1; n++; } });
      if (n) { store.favorites = []; if (typeof store._persist === 'function') store._persist(); }
    } catch (e) {}
    return n;
  }
  function ensure() {
    var raw = readRaw();
    var data = normalize(raw);
    drainInto(data);
    write(data);
    return data;
  }
  function folderById(data, id) { var out = null; (data.folders || []).forEach(function (f) { if (f.id === id) out = f; }); return out; }
  function ticketStubs() {
    try {
      if (window.PetHomeBook && PetHomeBook.ensureStyles) PetHomeBook.ensureStyles();
      if (window.PetHomeBook && PetHomeBook.tornStubs) return PetHomeBook.tornStubs() || [];
    } catch (e) {}
    return [];
  }
  function folderItems(f, includeArchived) {
    if (!f) return [];
    if (f.kind === 'tickets') {
      var excluded = new Set(includeArchived ? [] : (readRaw()?.archived || []).filter(function (row) { return row.folderId === f.id; }).map(function (row) { return row.item.id; }));
      return ticketStubs().slice().reverse().filter(function (t) { return !excluded.has('stub:' + t.tripId); }).map(function (t) {
        return { id: 'stub:' + t.tripId, type: 'stub', tripId: t.tripId, name: t.name, kind: t.kind, stubHTML: t.stubHTML, tornAt: t.tornAt || '' };
      });
    }
    return f.items || [];
  }
  function folderCount(f) { return folderItems(f).length; }

  /* ── 藏品小卡（口袋里）与放大卡（抽出来）共用 ── */
  function itemMiniHTML(it) {
    if (it.type === 'stub') return '<div class="wcol-stamp">' + (it.stubHTML || '') + '</div>';
    if (it.type === 'image') {
      return '<div class="wcol-photo"><img src="' + esc(it.content) + '" alt="" onerror="this.style.display=\'none\'">' +
        '<div class="wcol-photo-cap">' + esc(it.stickerName || '图片') + ' · 来自 ' + esc(it.from || '') + '</div></div>';
    }
    return '<div class="wcol-note"><div class="wcol-note-txt">' + esc(it.content) + '</div>' +
      '<div class="wcol-note-meta">来自 ' + esc(it.from || '') + '</div></div>';
  }
  function itemCap(it, idx, total) {
    var n = (idx + 1) + ' / ' + total;
    if (it.type === 'stub') return esc(it.name) + ' · ' + esc(it.tornAt) + ' · 已撕下留念 · ' + n;
    if (it.type === 'image') return esc(it.stickerName || '图片') + ' · 来自 ' + esc(it.from || '') + ' · ' + n;
    return '来自 ' + esc(it.from || '') + ((it.time && it.time !== '存') ? ' · ' + esc(it.time) : '') + ' · ' + n;
  }

  /* ── 渲染：页头 + 口袋 / 回退网格 + 动作表（码头层 .wdep-layer 是 js/89 的地盘，render 不碰）── */
  function headHTML() {
    var title = '我的收藏';
    if (S.view === 'pocket') { var d = ensure(); var f = folderById(d, S.folderId); if (f) title = f.name; }
    return '<div class="wcol-head">' +
      (S.view === 'pocket' ? '<button type="button" class="wcol-head-btn" data-wcol="back">‹ 回码头</button>' : '<span class="wcol-head-btn" style="visibility:hidden;">‹ 回码头</span>') +
      '<div class="wcol-title">' + esc(title) + '</div>' +
      '<button type="button" class="wcol-head-btn x" data-wcol="close" aria-label="关闭">×</button></div>';
  }
  /* 口袋视图：打开的箱子里面。矩形由 js/89 按吊起终点算（S._rect，body 坐标）；回退网格
   * 点进来时没有矩形，用默认矩形。放大卡是 body 的直接孩子，盖住整个 body。 */
  function defaultRect() {
    var o = document.getElementById('wx-fav-overlay');
    var b = o && o.querySelector('.wcol-body');
    var w = (b && b.clientWidth) || 360, h = (b && b.clientHeight) || 600;
    var pw = Math.round(w * 0.72), ph = Math.round(h * 0.42);
    return { left: Math.round((w - pw) / 2), top: Math.round(h * 0.12), width: pw, height: ph };
  }
  function pocketHTML(data) {
    var f = folderById(data, S.folderId);
    if (!f) return '';
    var items = folderItems(f);
    var r = S._rect || defaultRect();
    var h = '<div class="wcol-pocket-view" style="left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px;">' +
      '<div class="wcol-inner-h">' + esc(f.name) + ' · ' + items.length + ' 张</div>' +
      '<button type="button" class="wcol-pocket-more-btn" data-wcol="folder-more" data-id="' + esc(f.id) + '" aria-label="夹子设置">···</button>';
    if (items.length) {
      h += '<div class="wcol-items">' + items.slice(0, 3).map(function (it, i) {
        return '<div class="wcol-item f' + i + '" data-wcol="item" data-idx="' + i + '">' + itemMiniHTML(it) + '</div>';
      }).join('') + '</div>';
    } else {
      h += '<div class="wcol-empty">' + (f.kind === 'tickets' ? '还没有撕下的票根<br>去日记里撕一张票根<br>它会自动进来' : f.kind === 'chats' ? '还没有收藏<br>长按聊天消息，点加入收藏' : '空的<br>在聊天记录里点 ··· 可以把东西移过来') + '</div>';
    }
    h += '<div class="wcol-pocket"></div>';
    if (items.length > 3) h += '<div class="wcol-pocket-more">还有 ' + (items.length - 3) + ' 张 · 点一张抽出来看</div>';
    h += '</div>';
    if (S.pulled >= 0 && items[S.pulled]) {
      var it = items[S.pulled];
      h += '<div class="wcol-pullout" data-wcol="pull-bg">' +
        '<button type="button" class="wcol-pull-more" data-wcol="pull-more" aria-label="更多">···</button>' +
        (items.length > 1 ? '<button type="button" class="wcol-pull-nav prev" data-wcol="pull-prev" aria-label="上一张">‹</button><button type="button" class="wcol-pull-nav next" data-wcol="pull-next" aria-label="下一张">›</button>' : '') +
        '<div class="wcol-pull-card' + (S._slide || '') + '" data-wcol="pull-card">' + itemMiniHTML(it) + '</div>' +
        '<div class="wcol-pull-cap">' + itemCap(it, S.pulled, items.length) + '</div>' +
        '<div class="wcol-pull-hint">点一下塞回去 · 左右滑换一张</div>' +
      '</div>';
    }
    return h;
  }
  /* 回退：WebGL 失败 / js/89 被拦时的 DOM 扁平网格（不是旧书架）。 */
  function fallbackHTML(data) {
    var h = '<div class="wdep-fb-grid">';
    data.folders.forEach(function (f) {
      var n = folderCount(f);
      var bg = f.color || accentHex();
      h += '<div style="position:relative;">' +
        '<button type="button" class="wdep-fb-card" data-wcol="fb-open" data-id="' + esc(f.id) + '" style="background:' + esc(bg) + '">' +
          '<span class="wdep-fb-name">' + esc(f.name) + '</span>' +
          '<span class="wdep-fb-count">' + n + ' 张</span>' +
        '</button>' +
        '<button type="button" class="wdep-fb-more" data-wcol="fb-more" data-id="' + esc(f.id) + '" aria-label="夹子设置">···</button>' +
      '</div>';
    });
    h += '<button type="button" class="wdep-fb-add" data-wcol="fb-add"><b>+</b>新建收藏夹</button></div>';
    h += '<div class="wdep-fb-note">3D 码头没加载上，先用列表看。点一张卡片打开，点右上角 ··· 可以改颜色、改名字。</div>';
    return h;
  }
  function sheetHTML() {
    var sh = S.sheet; if (!sh) return '';
    var data = ensure();
    var h = '<div class="wcol-sheet">';
    if (sh.type === 'color') {
      var f = folderById(data, sh.id);
      h += '<div class="wcol-sheet-h">箱子颜色 · ' + esc(f ? f.name : '') + '</div><div class="wcol-swrow">';
      h += '<button type="button" class="wcol-sw theme' + ((!f || !f.color) ? ' on' : '') + '" data-wcol="swatch" data-color="" title="跟随主题" aria-label="跟随主题"></button>';
      SWATCHES.forEach(function (s) {
        h += '<button type="button" class="wcol-sw' + ((f && f.color === s.c) ? ' on' : '') + '" style="background:' + s.c + '" data-wcol="swatch" data-color="' + s.c + '" title="' + s.n + '" aria-label="' + s.n + '"></button>';
      });
      h += '</div><button type="button" class="wcol-sheet-btn" data-wcol="sheet-cancel">取消</button></div>';
      return h;
    }
    if (sh.type === 'folder') {
      var fo = folderById(data, sh.id); if (!fo) return '';
      h += '<div class="wcol-sheet-h">' + esc(fo.name) + '</div>';
      if (fo.kind === 'custom') h += '<button type="button" class="wcol-sheet-btn" data-wcol="sheet-rename">改名字</button>';
      h += '<button type="button" class="wcol-sheet-btn" data-wcol="sheet-color">改颜色</button>';
      if (fo.kind === 'custom') {
        h += S.confirmDel === fo.id
          ? '<button type="button" class="wcol-sheet-btn danger" data-wcol="sheet-del-folder">确定删除？里面的东西会回到聊天记录</button>'
          : '<button type="button" class="wcol-sheet-btn danger" data-wcol="sheet-del-folder">删除这个夹子</button>';
      }
      h += '<button type="button" class="wcol-sheet-btn" data-wcol="sheet-cancel">取消</button></div>';
      return h;
    }
    if (sh.type === 'move') {
      var src = folderById(data, sh.folderId); if (!src) return '';
      var items = folderItems(src); var it = items[sh.idx]; if (!it) return '';
      h += '<div class="wcol-sheet-h">移到哪个夹子</div>';
      data.folders.forEach(function (tf) {
        if (tf.id === src.id || tf.kind === 'tickets') return;
        h += '<button type="button" class="wcol-sheet-btn" data-wcol="sheet-move-to" data-target="' + esc(tf.id) + '">' + esc(tf.name) + '</button>';
      });
      h += '<button type="button" class="wcol-sheet-btn" data-wcol="sheet-cancel">取消</button></div>';
      return h;
    }
    /* item */
    var sfo = folderById(data, sh.folderId); if (!sfo) return '';
    var sitems = folderItems(sfo); var sit = sitems[sh.idx]; if (!sit) return '';
    var label = sit.type === 'stub' ? sit.name + ' · 票根' : sit.type === 'image' ? (sit.stickerName || '图片') : String(sit.content || '').slice(0, 18);
    h += '<div class="wcol-sheet-h">' + esc(label) + '</div>';
    if (sit.type !== 'stub') h += '<button type="button" class="wcol-sheet-btn" data-wcol="sheet-move-menu">移到…</button>';
    h += '<button type="button" class="wcol-sheet-btn danger" data-wcol="sheet-del-item">' + (sit.type === 'stub' ? '放回去（贴回票上）' : '删除') + '</button>';
    h += '<button type="button" class="wcol-sheet-btn" data-wcol="sheet-cancel">取消</button></div>';
    return h;
  }
  function render() {
    var o = document.getElementById('wx-fav-overlay');
    if (!o) return;
    var head = o.querySelector('.wcol-head-slot');
    var body = o.querySelector('.wcol-body');
    var sheet = o.querySelector('.wcol-sheet-slot');
    if (!head || !body || !sheet) return;
    var data = ensure();
    /* 口袋里那个夹子要是已经被删了，回码头，不要留一个空口袋。 */
    if (S.view === 'pocket' && !folderById(data, S.folderId)) { S.view = 'depot'; S.folderId = null; S.pulled = -1; S.sheet = null; S._rect = null; }
    head.innerHTML = headHTML();
    sheet.innerHTML = sheetHTML();
    var slide = S._slide; S._slide = '';
    if (S.view === 'pocket') body.innerHTML = pocketHTML(data);
    else if (S.view === 'fallback') body.innerHTML = fallbackHTML(data);
    else body.innerHTML = '';
    if (slide) { var pc = o.querySelector('.wcol-pull-card'); if (pc) pc.classList.add(slide.trim()); }
    /* 码头在场时，数据变了就让它重画箱子（签名没变时 refresh 自己跳过）。 */
    if (S.view === 'depot' && window.GroupDepot && GroupDepot.isMounted) {
      try { if (GroupDepot.isMounted()) GroupDepot.refresh(); } catch (e) {}
    }
    bind(o);
  }

  /* ── 动作 ── */
  function open() {
    ensure();
    var old = document.getElementById('wx-fav-overlay'); if (old) old.remove();
    var o = document.createElement('div');
    o.id = 'wx-fav-overlay';
    o.className = 'wcol-overlay' + (RM ? ' wcol-rm' : '');
    (document.getElementById('wx-app-root') || document.body).appendChild(o);
    o.innerHTML = '<div class="wcol-head-slot"></div><div class="wdep-layer"></div><div class="wcol-body"></div><div class="wcol-sheet-slot"></div>';
    S.view = 'depot'; S.folderId = null; S.pulled = -1; S.sheet = null; S.confirmDel = null; S._rect = null;
    render();
    var ok = false;
    try { if (window.GroupDepot && window.THREE) ok = !!GroupDepot.mount(o); } catch (e) { ok = false; }
    if (!ok) {
      S.view = 'fallback';
      o.classList.add('wdep-fallback');
      render();
      toast('3D 码头没加载上，先用列表看');
    }
  }
  function close() {
    try { if (window.GroupDepot && GroupDepot.dispose) GroupDepot.dispose(); } catch (e) {}
    var o = document.getElementById('wx-fav-overlay'); if (o) o.remove();
    S.view = 'depot'; S.folderId = null; S.pulled = -1; S.sheet = null; S.confirmDel = null; S._rect = null;
  }
  function openFolder(id, rect) {
    var d = ensure(); if (!folderById(d, id)) return;
    S.view = 'pocket'; S.folderId = id; S.pulled = -1; S.sheet = null; S.confirmDel = null;
    S._rect = rect || null;
    render();
  }
  function showDepot() {
    S.view = 'depot'; S.folderId = null; S.pulled = -1; S.sheet = null; S.confirmDel = null; S._rect = null;
    render();
  }
  function backToShelf() {
    S.sheet = null; S.confirmDel = null; S.pulled = -1;
    if (S.view === 'pocket') {
      /* 箱子还吊在上面：先走 js/89 的合上序列，合完它会调 _showDepot()。 */
      try {
        if (window.GroupDepot && GroupDepot.isMounted && GroupDepot.isMounted() && GroupDepot.isOpen && GroupDepot.isOpen()) { GroupDepot.closeContainer(); return; }
      } catch (e) {}
      showDepot();
    }
  }
  function openFolderSheet(id) {
    var d = ensure(); if (!folderById(d, id)) return;
    S.sheet = { type: 'folder', id: id }; S.confirmDel = null; render();
  }
  function pull(idx) {
    if (S.view !== 'pocket') return;
    S.pulled = idx; S._slide = '';
    render();
  }
  function putBack() { if (S.pulled < 0) return; S.pulled = -1; S._slide = ''; render(); }
  function pullNav(dir) {
    var d = ensure(); var f = folderById(d, S.folderId); if (!f) return;
    var items = folderItems(f); if (items.length < 2 || S.pulled < 0) return;
    S.pulled = (S.pulled + dir + items.length) % items.length;
    S._slide = dir > 0 ? ' slide-l' : ' slide-r';
    render();
  }
  function newFolder() {
    askName('新建收藏夹', '', function (name) {
      if (name == null) return;
      name = String(name).trim();
      if (!name) { toast('名字不能为空'); return; }
      if (name.length > 20) name = name.slice(0, 20);
      var d = ensure();
      var nid = 'f_' + Date.now().toString(36);
      d.folders.push({ id: nid, name: name, kind: 'custom', color: null, items: [] });
      write(d); S.sheet = null;
      /* 码头在场：吊车把新箱子送进来（落位后它自己 toast）；不在场就直接渲染。 */
      try {
        if (window.GroupDepot && GroupDepot.isMounted && GroupDepot.isMounted()) { GroupDepot.dropIn(nid); return; }
      } catch (e) {}
      render(); toast('已新建');
    });
  }
  function renameFolder(id) {
    var d = ensure(); var f = folderById(d, id); if (!f || f.kind !== 'custom') return;
    askName('改名字', f.name, function (name) {
      if (name == null) return;
      name = String(name).trim();
      if (!name) { toast('名字不能为空'); return; }
      if (name.length > 20) name = name.slice(0, 20);
      var d2 = ensure(); var f2 = folderById(d2, id); if (!f2) return;
      f2.name = name; write(d2); S.sheet = null; render(); toast('已改名');
    });
  }
  function deleteFolder(id) {
    var d = ensure(); var f = folderById(d, id); if (!f || f.kind !== 'custom') return;
    if (S.confirmDel !== id) { S.confirmDel = id; render(); return; }
    var chats = null; d.folders.forEach(function (x) { if (x.kind === 'chats') chats = x; });
    if (chats && f.items.length) chats.items = chats.items.concat(f.items);
    d.folders = d.folders.filter(function (x) { return x.id !== id; });
    write(d); S.sheet = null; S.confirmDel = null; render(); toast('已删除，东西回到了聊天记录');
    /* 删的正是吊在上面的那个箱子：让吊车把它放下来；refresh 已记 _dirty，
     * 合上完成时它自己会重建、把这个箱子清掉。只 render 不 close 会留一个
     * 吊在半空、没口袋的空箱子。 */
    try {
      if (window.GroupDepot && GroupDepot.isOpen && GroupDepot.isOpen()) {
        var t = GroupDepot._test && GroupDepot._test();
        if (t && t.openId === id) GroupDepot.closeContainer();
      }
    } catch (e) {}
  }
  function setFolderColor(id, color) {
    var d = ensure(); var f = folderById(d, id); if (!f) return;
    f.color = color || null; write(d); S.sheet = null; render(); toast(color ? '颜色已改' : '已跟随主题');
    /* 口袋开着时箱子还在吊着：让码头直接给它换色，不然要等合上才看得到。 */
    try { if (window.GroupDepot && GroupDepot.recolor) GroupDepot.recolor(id); } catch (e) {}
  }
  function moveItem(targetId) {
    var sh = S.sheet; if (!sh || sh.type !== 'move') return;
    var d = ensure();
    var src = folderById(d, sh.folderId); var dst = folderById(d, targetId);
    if (!src || !dst || dst.kind === 'tickets' || src.kind === 'tickets') return;
    var it = (src.items || [])[sh.idx]; if (!it) return;
    src.items.splice(sh.idx, 1);
    dst.items.unshift(it);
    write(d); S.sheet = null; S.pulled = -1; render(); toast('已移到' + dst.name);
  }
  function deleteItem() {
    var sh = S.sheet; if (!sh || sh.type !== 'item') return;
    var d = ensure();
    var f = folderById(d, sh.folderId); if (!f) return;
    var items = folderItems(f); var it = items[sh.idx]; if (!it) return;
    if (it.type === 'stub') {
      var ok = false;
      try { if (window.PetHomeBook && PetHomeBook.reattachStub) ok = PetHomeBook.reattachStub(it.tripId); } catch (e) {}
      S.sheet = null; S.pulled = -1; render();
      toast(ok ? '已放回去' : '放回去失败，再试一次');
      return;
    }
    (f.items || []).splice(sh.idx, 1);
    write(d); S.sheet = null; S.pulled = -1; render(); toast('已删除');
  }

  /* ── 写入点（供 js/00 三处“加入收藏”调用）── */
  function addChatFav(fav) {
    var nf = normFav(fav); if (!nf) return false;
    var d = ensure(); var chats = null;
    d.folders.forEach(function (f) { if (f.kind === 'chats') chats = f; });
    if (!chats) return false;
    if (chats.items.some(function (x) { return x.id === nf.id; })) return false;
    if (d.archived.some(function (row) { return row.item.id === nf.id; })) return setArchived(nf.id, false);
    chats.items.unshift(nf);
    return write(d);
  }
  // A handled in-chat card is one unique prescription, including when moved or archived.
  function addPhysicalCard(fav) {
    var item = normFav(fav);
    if (!item || !['movie_invite', 'postcard', 'gift'].includes(item.type)) return false;
    var data = ensure();
    if (data.folders.some(function (folder) { return folder.items.some(function (entry) { return entry.id === item.id; }); }) ||
        data.archived.some(function (row) { return row.item.id === item.id; })) return true;
    var chats = data.folders.find(function (folder) { return folder.kind === 'chats'; });
    if (!chats) return false;
    chats.items.unshift(item);
    return write(data);
  }
  function removeChatFav(fid) {
    var d = ensure(); var found = false;
    d.folders.forEach(function (f) {
      if (f.kind === 'tickets' || found) return;
      for (var i = 0; i < (f.items || []).length; i++) {
        if (f.items[i].id === fid) { f.items.splice(i, 1); found = true; break; }
      }
    });
    if (found) { write(d); if (document.getElementById('wx-fav-overlay')) render(); }
    return found;
  }

  function prescriptions() {
    var data = ensure();
    var archived = new Set(data.archived.map(function (row) { return row.item.id; }));
    var active = data.folders.flatMap(function (folder) {
      return folderItems(folder, true).filter(function (item) { return !archived.has(item.id); }).map(function (item) {
        return { item: item, source: folder.name, archived: false };
      });
    });
    return active.concat(data.archived.map(function (row) {
      return { item: row.item, source: folderById(data, row.folderId)?.name || row.source, archived: true };
    }));
  }

  function setArchived(id, archived) {
    var data = ensure();
    if (archived) {
      if (data.archived.some(function (row) { return row.item.id === id; })) return true;
      var folder = data.folders.find(function (f) { return folderItems(f, true).some(function (item) { return item.id === id; }); });
      if (!folder) return false;
      var item = folderItems(folder, true).find(function (entry) { return entry.id === id; });
      if (folder.kind !== 'tickets') folder.items = folder.items.filter(function (entry) { return entry.id !== id; });
      // Ticket stubs remain linked to the original scrapbook. Keep only display metadata here.
      if (item.type === 'stub') item = { id: item.id, type: item.type, name: item.name, tornAt: item.tornAt };
      data.archived.unshift({ item: item, folderId: folder.id, source: folder.name });
    } else {
      var index = data.archived.findIndex(function (row) { return row.item.id === id; });
      if (index < 0) return false;
      var removed = data.archived.splice(index, 1)[0];
      if (removed.item.type !== 'stub') {
        var destination = folderById(data, removed.folderId) || data.folders.find(function (f) { return f.kind === 'chats'; });
        if (!destination.items.some(function (item) { return item.id === id; })) destination.items.unshift(removed.item);
      }
    }
    return write(data);
  }

  /* ── 事件（委托在 overlay 根上，用属性赋值，不会重复绑定）── */
  function bind(o) {
    o.onclick = function (ev) {
      if (S._swiped) { S._swiped = false; return; }
      var t = ev.target && ev.target.closest ? ev.target.closest('[data-wcol]') : null;
      if (!t) return;
      var a = t.getAttribute('data-wcol');
      var id = t.getAttribute('data-id');
      var idx = parseInt(t.getAttribute('data-idx') || '-1', 10);
      if (a === 'close') { close(); return; }
      if (a === 'back' || a === 'close-doors') { backToShelf(); return; }
      if (a === 'item') { if (S.view === 'pocket' && idx >= 0) pull(idx); return; }
      if (a === 'pull-bg' || a === 'pull-card') { putBack(); return; }
      if (a === 'pull-prev') { pullNav(-1); return; }
      if (a === 'pull-next') { pullNav(1); return; }
      if (a === 'pull-more') { if (S.pulled >= 0) { S.sheet = { type: 'item', folderId: S.folderId, idx: S.pulled }; S.confirmDel = null; render(); } return; }
      if (a === 'folder-more') { S.sheet = { type: 'folder', id: id }; S.confirmDel = null; render(); return; }
      if (a === 'fb-open') { openFolder(id); return; }
      if (a === 'fb-add') { newFolder(); return; }
      if (a === 'fb-more') { S.sheet = { type: 'folder', id: id }; S.confirmDel = null; render(); return; }
      if (a === 'sheet-cancel') { S.sheet = null; S.confirmDel = null; render(); return; }
      if (a === 'sheet-rename') { var rid = S.sheet && S.sheet.id; S.sheet = null; render(); if (rid) renameFolder(rid); return; }
      if (a === 'sheet-color') { var cid = S.sheet && S.sheet.id; if (cid) { S.sheet = { type: 'color', id: cid }; render(); } return; }
      if (a === 'swatch') { var sid = S.sheet && S.sheet.id; var col = t.getAttribute('data-color') || ''; if (sid) setFolderColor(sid, col); return; }
      if (a === 'sheet-del-folder') { var did = S.sheet && S.sheet.id; if (did) deleteFolder(did); return; }
      if (a === 'sheet-move-menu') { if (S.sheet) { S.sheet = { type: 'move', folderId: S.sheet.folderId, idx: S.sheet.idx }; render(); } return; }
      if (a === 'sheet-move-to') { moveItem(t.getAttribute('data-target')); return; }
      if (a === 'sheet-del-item') { deleteItem(); return; }
    };
    o.onpointerdown = function (ev) {
      var p = ev.target && ev.target.closest ? ev.target.closest('.wcol-pullout') : null;
      if (p && S.pulled >= 0) { S._px = ev.clientX; }
    };
    o.onpointerup = function (ev) {
      if (S._px == null) return;
      var dx = ev.clientX - S._px; S._px = null;
      if (Math.abs(dx) > 40) { S._swiped = true; pullNav(dx < 0 ? 1 : -1); }
    };
  }

  window.GroupCollection = {
    open: open,
    close: close,
    addChatFav: addChatFav,
    addPhysicalCard: addPhysicalCard,
    prescriptions: prescriptions,
    setArchived: setArchived,
    removeChatFav: removeChatFav,
    newFolder: newFolder,
    openFolderSheet: openFolderSheet,
    _showDepot: showDepot,
    _depot: { itemsFor: folderItems, countFor: folderCount, openFolder: openFolder, closeToDepot: backToShelf, rectFor: null },
    _test: function () {
      try {
        var d = ensure();
        return {
          view: S.view, folderId: S.folderId, pulled: S.pulled,
          folders: d.folders.map(function (f) { return { id: f.id, name: f.name, kind: f.kind, color: f.color, n: folderCount(f) }; })
        };
      } catch (e) { return { error: String(e && e.message || e) }; }
    }
  };
})();
