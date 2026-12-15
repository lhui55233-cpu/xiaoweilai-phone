
/* ══════════════════════════════════════════════════════════════
   D组 · 未上线功能上线 / 壁纸改白接线 / 控制中心同步
   只新增 AppManager 注册与全局 GroupD，不改 A/B/C 组区域。
   新增 localStorage 键（见各应用头部注释）。
   模拟机制不在界面上逐条解释（2026-11-27 起按 TINA 要求去掉这类说明条）；诚实靠空态与“不假装生效”的行为本身保证。
   ══════════════════════════════════════════════════════════════ */
(function () {
'use strict';

/* ── 通用工具 ── */
var GD = {};
var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
var uid = function () { return 'gd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); };
var store = {
    get: function (k, def) { try { var r = localStorage.getItem(k); if (r == null) return def; return JSON.parse(r); } catch (e) { return def; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
var pad2 = function (n) { return String(n).padStart(2, '0'); };
/* B批禁emoji：UI 图标改用内联 SVG（currentColor，随文字颜色走；与 js/64 运行时替换器同源画法） */
var IC07 = {
  star: ['f', '<path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/>'],
  starO: ['s', '<path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/>'],
  heart: ['f', '<path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>'],
  heartO: ['s', '<path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>'],
  check: ['s', '<path d="M4.5 12.5l5 5 10-11"/>'],
  checkSq: ['s', '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.5 12.5l2.5 2.5 5-6"/>'],
  sq: ['s', '<rect x="4" y="4" width="16" height="16" rx="3"/>'],
  play: ['f', '<path d="M8 5v14l11-7z"/>'],
  stop: ['f', '<rect x="6" y="6" width="12" height="12" rx="1.5"/>'],
  rec: ['f', '<circle cx="12" cy="12" r="6"/>'],
  phone: ['s', '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>'],
  camera: ['s', '<path d="M4 8h3l2-2h6l2 2h3a2 2 0 0 1 2 2v9H2v-9a2 2 0 0 1 2-2z"/><circle cx="12" cy="13" r="3.2"/>'],
  face: ['s', '<circle cx="12" cy="12" r="9"/><path d="M8.5 10h.1m6.8 0h.1M8.5 15c1.1 1.5 2.3 2.2 3.5 2.2s2.4-.7 3.5-2.2"/>'],
  person: ['s', '<circle cx="12" cy="8" r="3.2"/><path d="M5.5 20c.5-3.6 2.7-5.4 6.5-5.4s6 1.8 6.5 5.4"/>'],
  clock: ['s', '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>'],
  grid: ['s', '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>'],
  radio: ['s', '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5" fill="currentColor" stroke="none"/>'],
  mute: ['s', '<path d="M11 5L6.5 9H3v6h3.5L11 19z"/><path d="M16 9l5 6m0-6l-5 6"/>'],
  vol: ['s', '<path d="M11 5L6.5 9H3v6h3.5L11 19z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a9 9 0 0 1 0 12"/>'],
  backspace: ['s', '<path d="M21 5H8l-5 7 5 7h13a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1z"/><path d="M12 9.5l5 5m0-5l-5 5"/>'],
  moon: ['s', '<path d="M19.5 15.4A8.5 8.5 0 0 1 8.6 4.5 8.7 8.7 0 1 0 19.5 15.4z"/>'],
  sun: ['s', '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v3m0 13v3m9.5-9.5h-3m-13 0h-3m16.2-6.7l-2.1 2.1M6.4 17.6l-2.1 2.1m15.2 0l-2.1-2.1M6.4 6.4L4.3 4.3"/>'],
  music: ['s', '<path d="M15 4v11.5a3.5 3.5 0 1 1-2-3.2V7l8-2v8.5a3.5 3.5 0 1 1-2-3.2V3.5z"/>'],
  film: ['s', '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>'],
  up: ['s', '<path d="M12 19V5m0 0l-6 6m6-6l6 6"/>'],
  /* X 操作栏图标（X 重做新增）：回复气泡 / 转帖 / 书签 / 浏览量 / 分享 / 搜索 / 𝕏 标志 */
  reply: ['s', '<path d="M21 11.5a8.5 8.5 0 0 1-12.4 7.5L3 21l2-5.6A8.5 8.5 0 1 1 21 11.5Z"/>'],
  repost: ['s', '<path d="m17 2 4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4m14-1v2a3 3 0 0 1-3 3H3"/>'],
  bookmark: ['s', '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>'],
  views: ['f', '<rect x="4" y="10" width="3.4" height="10" rx="1"/><rect x="10.3" y="4" width="3.4" height="16" rx="1"/><rect x="16.6" y="13" width="3.4" height="7" rx="1"/>'],
  share: ['s', '<path d="M12 15V3m0 0L8 7m4-4l4 4"/><path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>'],
  search: ['s', '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>'],
  xlogo: ['f', '<path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>'],
  /* X 再改版新增：底部导航 / 顶栏 / Grok / 抽屉（真机截图 4913–4919） */
  home: ['s', '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>'],
  homeF: ['f', '<path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/>'],
  bell: ['s', '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>'],
  bellF: ['f', '<path d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2zm6-6v-5c0-3.1-1.6-5.6-4.5-6.3V4.5a1.5 1.5 0 0 0-3 0v.2C7.6 5.4 6 8 6 11v5l-2 2v1h16v-1l-2-2z"/>'],
  mail: ['s', '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>'],
  mailF: ['f', '<path d="M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 4.2-8 5-8-5V6l8 5 8-5v2.2z"/>'],
  gear: ['s', '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>'],
  personPlus: ['s', '<circle cx="10" cy="7" r="3.2"/><path d="M3.5 20c.5-3.6 2.7-5.4 6.5-5.4 1.5 0 2.8.3 3.9.9"/><path d="M18 8v6M15 11h6"/>'],
  grok: ['s', '<circle cx="12" cy="12" r="8.5"/><path d="M20 4 4.5 19.5"/>'],
  history: ['f', '<path d="M13 3a9 9 0 0 0-9 9H1l3.89 3.89.07.14L9 12H6a7 7 0 1 1 7 7 7 7 0 0 1-7-7H4a9 9 0 1 0 9-9zm-1 5v5l4.28 2.54.72-1.21-3.5-2.08V8H12z"/>'],
  edit: ['s', '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>'],
  chevD: ['s', '<path d="m6 9 6 6 6-6"/>'],
  dotsV: ['f', '<circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/>'],
  link: ['s', '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>'],
  video: ['s', '<path d="m23 7-7 5 7 5V7z"/><rect x="1" y="5" width="15" height="14" rx="2"/>'],
  image: ['s', '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>'],
  micWave: ['f', '<rect x="3.5" y="10" width="2.6" height="4" rx="1.3"/><rect x="8.2" y="6.5" width="2.6" height="11" rx="1.3"/><rect x="12.9" y="9" width="2.6" height="6" rx="1.3"/><rect x="17.6" y="10.5" width="2.6" height="3" rx="1.3"/>'],
  paperclip: ['s', '<path d="M21.4 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.2-9.19a4 4 0 0 1 5.65 5.66l-9.2 9.19a2 2 0 0 1-2.82-2.83l8.49-8.48"/>'],
  zap: ['s', '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>'],
  xclose: ['s', '<path d="M18 6 6 18M6 6l12 12"/>'],
  people: ['s', '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>'],
  list: ['s', '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>'],
  send: ['s', '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>'],
  badgeCheck: ['s', '<circle cx="12" cy="12" r="9"/><path d="M8.5 12.5l2.5 2.5 5-6"/>'],
  dollar: ['s', '<path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>'],
  mic: ['s', '<path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v4M8 23h8"/>'],
  msgPlus: ['s', '<path d="M21 11.5a8.5 8.5 0 0 1-12.4 7.5L3 21l2-5.6A8.5 8.5 0 1 1 21 11.5Z"/><path d="M17.5 14v5M15 16.5h5"/>']
};
var icSvg = function (n, sz) { var e = IC07[n]; if (!e) return ''; var s = sz || 14; if (e[0] === 'f') return '<svg viewBox="0 0 24 24" width="' + s + '" height="' + s + '" aria-hidden="true" focusable="false" style="vertical-align:-2px;flex:none;" fill="currentColor" stroke="none">' + e[1] + '</svg>'; return '<svg viewBox="0 0 24 24" width="' + s + '" height="' + s + '" aria-hidden="true" focusable="false" style="vertical-align:-2px;flex:none;" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + e[1] + '</svg>'; };
var fmtDT = function (ts) { try { var d = new Date(ts); return (d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()); } catch (e) { return ''; } };
var fmtDur = function (sec) { sec = Math.max(0, Math.round(sec || 0)); if (sec < 60) return sec + '秒'; return Math.floor(sec / 60) + '分' + pad2(sec % 60) + '秒'; };
var todayStr = function () { var d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); };
var WEEK_CN = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

/* ── 微信真实数据（只读，不改原有结构）── */
function wxStore() {
    try { if (typeof AppRegistry !== 'undefined' && AppRegistry.wechat && AppRegistry.wechat.wxStore) return AppRegistry.wechat.wxStore; } catch (e) {}
    try { var r = localStorage.getItem('phone_wechat_store_v2'); if (r) return JSON.parse(r); } catch (e) {}
    return null;
}
function wxContacts() {
    var wx = wxStore(); var out = [];
    try {
        var ss = (wx && Array.isArray(wx.sessions)) ? wx.sessions : [];
        ss.forEach(function (s) {
            if (!s || s.isGroup || !s.name) return;
            out.push({ id: s.id || s.name, name: s.remark || s.name, remark: s.remark || '', avatar: s.avatar || (s.name || '?')[0], avatarImg: s.avatarImg || '', preview: s.preview || '', lastTime: s.lastTime || '' });
        });
    } catch (e) {}
    return out;
}
function manualContacts() { return store.get('phone_manual_contacts_v1', []); }
function allContacts() {
    var list = wxContacts().slice();
    manualContacts().forEach(function (c) { list.push({ id: c.id, name: c.name, remark: '', avatar: (c.name || '?')[0], avatarImg: '', preview: '手动添加', lastTime: '', number: c.number || '', manual: true }); });
    return list;
}
function curChar() {
    try { if (typeof SystemStore !== 'undefined') { var c = SystemStore.get('character'); if (c) return c; } } catch (e) {}
    var cs = wxContacts(); return cs.length ? cs[0].name : '他';
}
function worldBits() {
    // GROUP-BK: 没有角色上下文时只取全局条目（专属条目绝不漏到别人身上）；先查世界书再取。
    try {
        if (typeof WorldBook !== 'undefined' && WorldBook.firstGlobal) {
            /* X：世界书分类先查 'x'，查不到再查旧 'weibo'（老条目不断供）。 */
            var r = WorldBook.firstGlobal('x', '');
            if (!r || !(r.entries || []).length) r = WorldBook.firstGlobal('weibo', '');
            return (r.entries || []).map(function (e) { return { title: e.title || '', content: String(e.content || '').slice(0, 60) }; }).slice(0, 3);
        }
        if (typeof WorldBook !== 'undefined' && WorldBook.getAll) {
            const out = [];
            WorldBook.getAll().forEach(function (e) {
                if (e && e.enabled !== false && (e.scope === 'global' || !e.scope) && (e.title || e.content)) out.push({ title: e.title || '', content: String(e.content || '').slice(0, 60) });
            });
            return out.slice(0, 3);
        }
    } catch (e) {}
    return [];
}
function worldCtxFor(charName) {
    try { if (typeof WorldBook !== 'undefined' && WorldBook.buildContext) { return WorldBook.buildContext('cike', charName, '') || ''; } } catch (e) {}
    return '';
}

/* ── 共享应用样式（每个应用 render 时内联一份，与设置/论坛做法一致）── */
var GD_CSS = '<style>'
+ '.gd-root{position:absolute;inset:0;background:#fffdfb;color:#2b2a28;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;overflow-y:auto;-webkit-overflow-scrolling:touch;padding-bottom:40px;}'
+ '.gd-head{position:sticky;top:0;z-index:5;background:rgba(255,253,251,.92);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);padding:calc(var(--sys-status-bar-height,40px) + 28px) 18px 10px;border-bottom:1px solid #f0edea;}'
+ '.gd-back{font-size:24px;line-height:1;color:#8a8580;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:2px;font-weight:500;min-width:44px;min-height:44px;padding:0 6px;}'
+ '.gd-title{font-size:26px;font-weight:600;letter-spacing:.5px;margin:6px 0 2px;color:#2b2a28;}'
+ '.gd-sub{font-size:12px;color:#9a958f;line-height:1.5;}'
+ '.gd-note{margin:12px 16px 0;padding:10px 12px;background:#fffdf8;border:1px solid rgba(30,39,72,.28);border-radius:12px;font-size:12px;line-height:1.7;color:#1e2748;}'
+ '.gd-body{padding:12px 16px 30px;}'
+ '.gd-card{background:#fff;border:1px solid #f0edea;border-radius:18px;padding:14px 16px;margin-bottom:10px;box-shadow:0 4px 16px rgba(90,75,60,.06);}'
+ '/* [WX-GLASS] 天气主卡的液态玻璃：按 liquid-glass GlassCard 文档参数翻译成原生 CSS——圆角 28、面 3px 模糊 + 1.5 倍饱和、浅色 tint 0.85 白、柔和投影 + 顶部亮边。live 不开：卡后是纯色页底，没有可折射、可逐帧重画的东西；WebGL 折射引擎不搬（无 React/构建链）。2026-12-02 P1：主卡元素不再挂 gd-card（通用卡片规则的替换清单列入了 gd-card，挂着会被盖回白底 11px），本规则是它唯一的卡片规则；margin-bottom:10px 是原来 .gd-card 贡献的下间距，挪到这里，不动布局。 */'
+ '.gd-wx-glass{background:rgba(255,255,255,.85);backdrop-filter:blur(3px) saturate(1.5);-webkit-backdrop-filter:blur(3px) saturate(1.5);border:1px solid rgba(255,255,255,.65);border-radius:28px;box-shadow:0 12px 32px rgba(90,75,60,.12),inset 0 1px 0 rgba(255,255,255,.9);margin-bottom:10px;}'
+ '.gd-row{display:flex;align-items:center;gap:12px;cursor:pointer;}'
+ '.gd-av{width:44px;height:44px;border-radius:50%;background:#f3e9e2;color:#8a6d5a;display:flex;align-items:center;justify-content:center;font-size:18px;font-weight:600;flex-shrink:0;overflow:hidden;}'
+ '.gd-av img{width:100%;height:100%;object-fit:cover;}'
+ '.gd-btn{display:inline-block;background:#33363b;color:#fff;border:none;border-radius:16px;padding:11px 18px;font-size:15px;font-weight:500;cursor:pointer;text-align:center;}'
+ '.gd-btn:active{transform:scale(.97);}'
+ '.gd-btn-ghost{display:inline-block;background:#f4f1ee;color:#55524e;border:1px solid #ece7e2;border-radius:16px;padding:10px 16px;font-size:14px;font-weight:500;cursor:pointer;text-align:center;}'
+ '.gd-btn-danger{display:inline-block;background:#fff;color:#d33;border:1px solid #f3c8c8;border-radius:16px;padding:10px 16px;font-size:14px;font-weight:500;cursor:pointer;}'
+ '.gd-input{width:100%;box-sizing:border-box;border:1px solid #e9e4df;border-radius:14px;padding:11px 13px;font-size:15px;background:#fff;color:#2b2a28;outline:none;}'
+ '.gd-input:focus{border-color:#c9b8a3;}'
+ '.gd-label{font-size:12px;color:#9a958f;margin:14px 2px 6px;font-weight:500;letter-spacing:.5px;}'
+ '.gd-empty{text-align:center;color:#a8a29c;font-size:13px;line-height:2;padding:38px 20px;}'
+ '.gd-chip{display:inline-block;background:#f4f1ee;border:1px solid #ece7e2;border-radius:999px;padding:6px 12px;font-size:12px;color:#6d6862;margin:0 6px 6px 0;cursor:pointer;}'
+ '.gd-badge{display:inline-block;background:#fdf0e4;color:#b06a2a;border-radius:999px;padding:2px 8px;font-size:11px;font-weight:600;}'
+ '.gd-tabbar{display:flex;gap:8px;margin:12px 16px 0;}'
+ '.gd-tab{flex:1;text-align:center;padding:10px 0;border-radius:14px;background:#f4f1ee;color:#6d6862;font-size:14px;font-weight:500;cursor:pointer;}'
+ '.gd-tab.on{background:#33363b;color:#fff;}'
+ '.gd-keypad{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;max-width:300px;margin:18px auto 0;}'
+ '.gd-key{height:64px;border-radius:50%;background:#f6f2ee;border:1px solid #ece7e2;font-size:26px;font-weight:400;color:#2b2a28;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;}'
+ '.gd-key small{font-size:10px;color:#a8a29c;letter-spacing:2px;}'
+ '.gd-key:active{background:#ece5de;}'
+ '.gd-bubble{max-width:76%;padding:10px 13px;border-radius:18px;font-size:15px;line-height:1.6;margin-bottom:8px;word-break:break-word;}'
+ '.gd-bubble.me{margin-left:auto;background:#8fce9b;color:#fff;border-bottom-right-radius:6px;}'
+ '.gd-bubble.them{background:#fff;border:1px solid #efe9e4;border-bottom-left-radius:6px;}'
+ '.gd-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:3px;}'
+ '.gd-tile{aspect-ratio:1;background:#f3ede7;border-radius:10px;overflow:hidden;position:relative;cursor:pointer;}'
+ '.gd-tile img{width:100%;height:100%;object-fit:cover;display:block;}'
+ '.gd-tile .gd-tile-cap{position:absolute;left:0;right:0;bottom:0;background:linear-gradient(transparent,rgba(0,0,0,.55));color:#fff;font-size:10px;padding:12px 6px 5px;}'
+ '.gd-bar{height:8px;border-radius:4px;background:#f0ebe6;overflow:hidden;}'
+ '.gd-bar>i{display:block;height:100%;border-radius:4px;background:#d9a05b;}'
+ '.gd-pager{display:flex;align-items:center;justify-content:space-between;margin-top:14px;}'
+ '.gd-story p{font-size:15px;line-height:2;color:#3d3a36;margin:0 0 12px;text-indent:2em;}'
+ '.gd-story h4{font-size:17px;margin:4px 0 10px;color:#2b2a28;}'
+ '/* GROUP-BA · BA-5/BA-9 信息 app 发送页 iOS 样式（仅 [data-gd="sms"] 作用域，不碰微信与其他应用；短信页永远浅色，不跟随深色主题） */'
+ '.gd-root[data-gd="sms"].ba-sms-thread .gd-head{display:none;}'
+ '.gd-root[data-gd="sms"].ba-sms-thread .gd-body{padding:0;}'
+ '/* SMS conversation page restyled to the DM reference (私信 style): white bg, centered avatar + name pill, bright-blue outgoing bubbles, gray incoming bubbles, 已读 receipt, pill input with mic. */'
+ '.gd-root[data-gd="sms"].ba-sms-thread{background:#fff;}'
+ '.gd-root[data-gd="sms"] .ba-sms-top{position:sticky;top:0;z-index:6;padding:12px 16px 10px;background:rgba(255,255,255,.96);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);}'
+ '.gd-root[data-gd="sms"] .ba-sms-toprow{display:flex;align-items:center;justify-content:space-between;gap:12px;}'
+ '.gd-root[data-gd="sms"] .ba-sms-back{width:40px;height:40px;border-radius:50%;border:0;background:#f0f0f0;color:#111;cursor:pointer;flex-shrink:0;display:flex;align-items:center;justify-content:center;padding:0;}'
+ '.gd-root[data-gd="sms"] .ba-sms-who{flex:1;min-width:0;display:flex;justify-content:center;}'
+ '.gd-root[data-gd="sms"] .ba-sms-av{width:56px;height:56px;border-radius:50%;background:#e9e9eb;color:#555;display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:600;flex-shrink:0;overflow:hidden;}'
+ '.gd-root[data-gd="sms"] .ba-sms-av img{width:100%;height:100%;object-fit:cover;border-radius:50%;display:block;}'
+ '.gd-root[data-gd="sms"] .ba-sms-av-lg{width:64px;height:64px;font-size:28px;margin:0 auto;}'
+ '.gd-root[data-gd="sms"] .ba-sms-namepill{display:flex;align-items:center;justify-content:center;margin:10px auto 0;width:max-content;max-width:82%;background:#f0f0f0;border-radius:999px;padding:7px 16px;font-size:15px;font-weight:600;color:#111;}'
+ '.gd-root[data-gd="sms"] .ba-sms-namepill .ba-sms-vcheck{display:inline-flex;margin-left:5px;line-height:0;}'
+ '.gd-root[data-gd="sms"] .ba-sms-acts{display:flex;flex-shrink:0;}'
+ '.gd-root[data-gd="sms"] .ba-sms-more{width:40px;height:40px;border-radius:50%;border:0;background:#f0f0f0;color:#111;cursor:pointer;flex-shrink:0;display:flex;align-items:center;justify-content:center;padding:0;}'
+ '.gd-root[data-gd="sms"] .ba-sms-stream{padding:14px 16px 12px;display:flex;flex-direction:column;}'
+ '.gd-root[data-gd="sms"] .ba-sms-row{display:flex;margin-bottom:8px;}'
+ '.gd-root[data-gd="sms"] .ba-sms-row.me{justify-content:flex-end;}'
+ '.gd-root[data-gd="sms"] .ba-sms-row.them{justify-content:flex-start;}'
+ '.gd-root[data-gd="sms"] .gd-bubble.me{background:#0099ff;color:#fff;border:0;border-radius:20px;margin-left:auto;margin-bottom:0;padding:10px 16px;}'
+ '.gd-root[data-gd="sms"] .gd-bubble.them{background:#f0f0f0;color:#111;border:0;border-radius:20px;margin-right:auto;margin-bottom:0;padding:10px 16px;}'
+ '.gd-root[data-gd="sms"] .ba-sms-read{text-align:right;font-size:12px;color:#8e8e93;margin:-2px 2px 8px;}'
+ '.gd-root[data-gd="sms"] .ba-sms-img{max-width:100%;border-radius:12px;display:block;}'
+ '.gd-root[data-gd="sms"] .ba-sms-time{text-align:center;font-size:11px;color:#8e8e93;margin:10px 0 6px;}'
+ '.gd-root[data-gd="sms"] .ba-sms-date{text-align:center;font-size:11px;font-weight:600;color:#8e8e93;margin:12px 0 8px;}'
+ '.gd-root[data-gd="sms"] .ba-sms-inputbar{position:sticky;bottom:0;z-index:6;display:flex;align-items:flex-end;gap:10px;padding:8px 12px 32px;background:#fff;} /* GROUP-BM BM-2：底垫 10px→32px，避开 Home 条 */'
+ '.gd-root[data-gd="sms"] .ba-sms-plus{width:40px;height:40px;border-radius:50%;border:0;background:#f0f0f0;color:#111;font-size:24px;line-height:1;cursor:pointer;flex-shrink:0;display:flex;align-items:center;justify-content:center;padding:0;}'
+ '.gd-root[data-gd="sms"] .ba-sms-inputwrap{flex:1;min-width:0;position:relative;display:flex;}'
+ '.gd-root[data-gd="sms"] .ba-sms-input{width:100%;box-sizing:border-box;border:0;border-radius:20px;padding:11px 16px;font-size:15px;line-height:1.4;background:#f5f5f5;color:#000;outline:none;resize:none;max-height:80px;overflow-y:auto;font-family:inherit;}'
+ '.gd-root[data-gd="sms"] .ba-sms-send{width:40px;height:40px;border-radius:50%;border:0;background:#0099ff;color:#fff;font-size:18px;line-height:1;cursor:pointer;flex-shrink:0;display:none;align-items:center;justify-content:center;padding:0 0 2px;}'
+ '.gd-root[data-gd="sms"] .ba-sms-send.on{display:flex;}'
+ '.gd-root[data-gd="sms"] .ba-sms-drawer{display:flex;gap:8px;flex-wrap:wrap;padding:10px 12px;background:#f2f2f7;border-top:1px solid #e5e5ea;}'
+ '.gd-root[data-gd="sms"] .ba-sms-drawer button{border:1px solid #e5e5ea;background:#fff;border-radius:14px;padding:9px 12px;font-size:13px;cursor:pointer;color:#111;}'
+ '.gd-root[data-gd="sms"] .ba-sms-emoji{display:flex;gap:4px;flex-wrap:wrap;padding:8px 12px;background:#f2f2f7;}'
+ '.gd-root[data-gd="sms"] .ba-sms-emoji button{border:0;background:none;font-size:22px;line-height:1;cursor:pointer;padding:4px;}'
+ '.gd-root[data-gd="sms"] .ba-sms-ctx{display:flex;gap:6px;justify-content:flex-end;margin:2px 0 8px;}'
+ '.gd-root[data-gd="sms"] .ba-sms-row.them + .ba-sms-ctx{justify-content:flex-start;}'
+ '.gd-root[data-gd="sms"] .ba-sms-ctx button{border:1px solid #d1d1d6;background:#fff;border-radius:999px;padding:6px 12px;font-size:12px;cursor:pointer;color:#007AFF;}'
+ '.gd-root[data-gd="sms"] .ba-sms-meta{font-size:11px;color:#8e8e93;text-align:right;margin:0 4px 8px;}'
+ '.gd-root[data-gd="sms"] .ba-sms-toast{position:sticky;bottom:96px;z-index:7;margin:8px auto 0;width:max-content;max-width:80%;background:rgba(0,0,0,.78);color:#fff;font-size:12px;border-radius:999px;padding:6px 12px;text-align:center;}'
+ '.gd-root[data-gd="sms"] .ba-sms-ov{position:absolute;inset:0;z-index:20;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:20px;box-sizing:border-box;}'
+ '.gd-root[data-gd="sms"] .ba-sms-card{background:#fff;border-radius:18px;padding:20px;width:100%;max-width:280px;text-align:center;box-sizing:border-box;}'
+ '.gd-root[data-gd="sms"] .ba-sms-bigimg{max-width:100%;max-height:60vh;border-radius:12px;display:block;margin:0 auto;}'
+ '/* X app：X 自有品牌色（白/黑/#1d9bf0），不套 GD 暖纸壳；深色纯黑 #000。 */'
+ '.gd-root[data-gd="x"] .gd-head{display:none;}'
+ '.gd-root[data-gd="catos"] .gd-title{display:none;}' /* 宠物市场壳头标题已去，空标题行折叠，只留返回键 */
+ '.gd-root[data-gd="catos"] .gd-head{padding:calc(var(--sys-status-bar-height,40px) + 2px) 18px 6px;}' /* 宠物市场壳头收紧：标题已去，头里只剩返回键，28px 上边距收掉，机子贴头 */
+ '.gd-root[data-gd="catos"] .gd-body{padding-top:2px;}' /* 宠物市场体部顶边距 12→2，机子再往上贴 */
+ '.gd-root[data-gd="catos"]{padding-bottom:0;}' /* 拓麻歌子主视图锚底：外层 flex + min-height 把整块推到视口底，五键贴手势条；40px 通用根底垫会逼出 40px 滚动，catos 不要它（体部仍留 30px 底边距，内容不贴条）。 */
+ '.gd-root[data-gd="script"] .gd-title{display:none;}' /* 剧本壳头标题已去，副标题也去了（进去了都知道是剧本），头里只剩返回键 */
+ '.gd-root[data-gd="script"] .gd-head{padding:calc(var(--sys-status-bar-height,40px) + 2px) 18px 6px;}' /* 剧本壳收紧：标题已去，头里只剩返回键，28px 上边距收掉 */
+ '.gd-root[data-gd="x"]{background:#fff;color:#0f1419;}'
+ '.gd-root[data-gd="x"] .gd-body{padding:var(--sys-island-safe-top,62px) 0 30px;}'
+ '.x-top{position:sticky;top:var(--sys-island-safe-top,62px);z-index:6;background:rgba(255,255,255,.85);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border-bottom:1px solid #eff3f4;}'
+ '.x-tabs{display:flex;}'
+ '.gd-root[data-gd="x"] .x-tab{flex:1;text-align:center;padding:12px 0 13px;font-size:15px;font-weight:600;color:#536471;cursor:pointer;position:relative;background:none;border:0;}'
+ '.x-tab.on{color:#0f1419;}'
+ '.x-tab.on:after{content:"";position:absolute;left:50%;bottom:0;width:56px;height:4px;margin-left:-28px;border-radius:4px;background:#0f1419;}'
+ '.x-post{display:flex;gap:10px;padding:12px 16px;border-bottom:1px solid #eff3f4;cursor:pointer;}'
+ '.x-post:active{background:#f7f9f9;}'
+ '.x-av{width:40px;height:40px;border-radius:50%;background:#8a9ba8;color:#fff;display:flex;align-items:center;justify-content:center;font-size:17px;font-weight:700;flex:none;overflow:hidden;}'
+ '.x-av img{width:100%;height:100%;object-fit:cover;}'
+ '.x-main{flex:1;min-width:0;}'
+ '.x-line{display:flex;align-items:baseline;gap:5px;font-size:15px;min-width:0;}'
+ '.x-name{font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}'
+ '.x-handle{color:#536471;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex-shrink:1;}'
+ '.x-more{margin-left:auto;background:none;border:0;color:#536471;font-size:16px;line-height:1;padding:2px 6px;cursor:pointer;flex:none;}'
+ '.x-text{font-size:15px;line-height:1.55;margin-top:2px;white-space:pre-wrap;word-break:break-word;}'
+ '.x-media{margin-top:10px;border-radius:16px;overflow:hidden;border:1px solid #cfd9de;}'
+ '.x-media img{display:block;width:100%;max-height:320px;object-fit:cover;}'
+ '.x-acts{display:flex;justify-content:space-between;max-width:425px;margin-top:10px;}'
+ '.x-act{display:flex;align-items:center;gap:5px;background:none;border:0;color:#536471;font-size:13px;cursor:pointer;padding:4px 2px;min-width:0;}'
+ '.x-act svg{width:18px;height:18px;flex:none;}'
+ '.x-act.on-like{color:#f91880;}'
+ '.x-act.on-repost{color:#00ba7c;}'
+ '.x-act.on-bookmark{color:#1d9bf0;}'
+ '.x-act .x-ico{position:relative;display:inline-flex;}'
+ '@keyframes x-heart-pop{0%{transform:scale(1);}35%{transform:scale(1.45);}70%{transform:scale(.9);}100%{transform:scale(1);}}'
+ '.x-act.on-like .x-ico{animation:x-heart-pop .45s ease;}'
+ '.x-act.on-like .x-ico:after{content:"";position:absolute;inset:-7px;border-radius:50%;border:2px solid #f91880;opacity:0;animation:x-ping .45s ease-out;}'
+ '@keyframes x-ping{0%{transform:scale(.5);opacity:.8;}100%{transform:scale(1.6);opacity:0;}}'
+ '.x-empty{text-align:center;color:#536471;font-size:15px;line-height:1.8;padding:48px 24px;}'
+ '.x-empty b{display:block;font-size:19px;color:#0f1419;margin-bottom:4px;}'
+ '.x-bottomnav{position:fixed;left:0;right:0;bottom:0;z-index:6;display:flex;background:rgba(255,255,255,.92);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border-top:1px solid #eff3f4;padding:10px 0 30px;}'
+ '.gd-root[data-gd="x"] .x-navbtn{flex:1;background:none;border:0;display:flex;align-items:center;justify-content:center;color:#0f1419;cursor:pointer;padding:4px 0;position:relative;}'
+ '.x-navbtn svg{width:26px;height:26px;}'
+ '.x-navbtn .x-navic{display:flex;align-items:center;justify-content:center;padding:4px 10px;border-radius:999px;}'
+ '.x-navbtn.on[data-nav="search"] .x-navic{background:#eff3f4;}'
+ '.x-navbtn .x-grok-ic{display:flex;align-items:center;justify-content:center;padding:5px;border-radius:9px;color:#0f1419;}'
+ '.x-navbtn.on[data-nav="grok"] .x-grok-ic{background:#0f1419;color:#fff;}'
+ '.x-navbtn.on{color:#0f1419;}'
+ '.x-dot{position:absolute;top:4px;left:calc(50% + 6px);min-width:16px;height:16px;border-radius:8px;background:#f91880;color:#fff;font-size:10px;font-weight:700;display:flex;align-items:center;justify-content:center;padding:0 4px;}'
+ '.x-fab{position:fixed;right:16px;bottom:108px;z-index:7;width:56px;height:56px;border-radius:50%;border:0;background:#1d9bf0;color:#fff;font-size:30px;line-height:1;cursor:pointer;box-shadow:0 4px 14px rgba(29,155,240,.45);display:flex;align-items:center;justify-content:center;}'
+ '.x-fab:active{transform:scale(.94);}'
+ '.x-subhead{position:sticky;top:0;z-index:6;display:flex;align-items:center;gap:8px;padding:10px 12px;background:rgba(255,255,255,.85);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border-bottom:1px solid #eff3f4;}'
+ '.x-back{width:44px;height:44px;min-width:44px;min-height:44px;border:0;background:none;font-size:24px;line-height:1;color:#0f1419;cursor:pointer;display:flex;align-items:center;justify-content:center;}'
+ '.x-subhead h2{margin:0;font-size:17px;font-weight:700;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}'
+ '.x-compose-head{position:sticky;top:0;z-index:6;display:flex;align-items:center;justify-content:space-between;padding:10px 12px;background:rgba(255,255,255,.9);border-bottom:1px solid #eff3f4;}'
+ '.x-compose-head button{border:0;background:none;font-size:15px;cursor:pointer;color:#0f1419;}'
+ '.x-post-btn{background:#0f1419;color:#fff;border:0;border-radius:999px;padding:8px 18px;font-size:14px;font-weight:700;cursor:pointer;}'
+ '.x-post-btn:disabled{background:#8a9ba8;opacity:.55;cursor:default;}'
+ '.x-compose-body{display:flex;gap:10px;padding:14px 16px;}'
+ '.x-compose-body textarea{flex:1;border:0;outline:none;resize:none;font-size:18px;line-height:1.5;color:#0f1419;background:transparent;font-family:inherit;min-height:120px;}'
+ '.x-aud{display:inline-flex;align-items:center;gap:4px;color:#1d9bf0;border:1px solid #cfd9de;border-radius:999px;padding:4px 12px;font-size:13px;font-weight:600;margin:0 16px 10px;background:none;cursor:pointer;}'
+ '.x-compose-tools{display:flex;align-items:center;gap:4px;padding:10px 16px;border-top:1px solid #eff3f4;}'
+ '.x-compose-tools button{border:0;background:none;color:#1d9bf0;cursor:pointer;padding:8px;}'
+ '.x-compose-tools svg{width:20px;height:20px;}'
+ '.x-compose-tools button:disabled{color:#a8b8c8;cursor:default;}'
+ '.x-ring{margin-left:auto;width:26px;height:26px;}'
+ '.x-ring circle{fill:none;stroke-width:2;}'
+ '.x-ring .x-ring-bg{stroke:#cfd9de;}'
+ '.x-ring .x-ring-fg{stroke:#1d9bf0;stroke-linecap:round;transform:rotate(-90deg);transform-origin:center;}'
+ '.x-ring.over .x-ring-fg{stroke:#f4212e;}'
+ '.x-ring-num{font-size:12px;color:#536471;margin-left:6px;}'
+ '.x-ring-num.over{color:#f4212e;font-weight:700;}'
+ '.x-thumbs{display:flex;gap:8px;flex-wrap:wrap;padding:0 16px 10px;}'
+ '.x-thumb{position:relative;width:104px;height:104px;border-radius:12px;overflow:hidden;}'
+ '.x-thumb img{width:100%;height:100%;object-fit:cover;}'
+ '.x-thumb button{position:absolute;top:4px;right:4px;width:22px;height:22px;border-radius:50%;border:0;background:rgba(0,0,0,.65);color:#fff;font-size:13px;line-height:1;cursor:pointer;}'
+ '.x-detail-text{font-size:17px;line-height:1.6;padding:14px 16px 0;white-space:pre-wrap;word-break:break-word;}'
+ '.x-detail-meta{padding:12px 16px;color:#536471;font-size:14px;border-bottom:1px solid #eff3f4;}'
+ '.x-detail-acts{padding:4px 16px;border-bottom:1px solid #eff3f4;}'
+ '.x-replybox{position:sticky;bottom:0;z-index:6;display:flex;gap:10px;align-items:center;padding:10px 16px;background:rgba(255,255,255,.94);border-top:1px solid #eff3f4;}'
+ '.x-replybox input{flex:1;border:1px solid #cfd9de;border-radius:999px;padding:10px 14px;font-size:15px;outline:none;background:#fff;color:#0f1419;}'
+ '.x-banner{height:120px;background:linear-gradient(120deg,#1d9bf0,#794bc4);} '
+ '.x-pf-head{padding:0 16px 12px;border-bottom:1px solid #eff3f4;}'
+ '.x-pf-av{width:68px;height:68px;border-radius:50%;border:4px solid #fff;margin-top:-34px;background:#8a9ba8;color:#fff;display:flex;align-items:center;justify-content:center;font-size:26px;font-weight:700;}'
+ '.x-pf-name{font-size:20px;font-weight:800;margin-top:8px;}'
+ '.x-pf-handle{color:#536471;font-size:15px;margin-top:2px;}'
+ '.x-pf-bio{font-size:15px;line-height:1.5;margin-top:10px;white-space:pre-wrap;}'
+ '.x-pf-meta{color:#536471;font-size:14px;margin-top:10px;}'
+ '.x-pf-meta b{color:#0f1419;}'
+ '.x-follow{background:#0f1419;color:#fff;border:0;border-radius:999px;padding:8px 18px;font-size:14px;font-weight:700;cursor:pointer;}'
+ '.x-follow.on{background:#eff3f4;color:#0f1419;}'
+ '.x-pf-tabs{display:flex;border-bottom:1px solid #eff3f4;}'
+ '.x-pf-tab{flex:1;text-align:center;padding:13px 0;font-size:15px;font-weight:600;color:#536471;cursor:pointer;background:none;border:0;position:relative;}'
+ '.x-pf-tab.on{color:#0f1419;}'
+ '.x-pf-tab.on:after{content:"";position:absolute;left:50%;bottom:0;width:48px;height:4px;margin-left:-24px;border-radius:4px;background:#0f1419;}'
+ '.x-trend{padding:14px 16px;border-bottom:1px solid #eff3f4;cursor:pointer;}'
+ '.x-trend small{color:#536471;font-size:13px;}'
+ '.x-trend b{display:block;font-size:15px;margin:2px 0;}'
+ '.x-trend span{color:#536471;font-size:13px;}'
+ '.x-notif{display:flex;gap:12px;padding:14px 16px;border-bottom:1px solid #eff3f4;cursor:pointer;}'
+ '.x-notif-ico{width:32px;height:32px;flex:none;display:flex;align-items:center;justify-content:center;}'
+ '.x-notif-ico svg{width:28px;height:28px;}'
+ '.x-notif.unread{background:#f7f9f9;}'
+ '.x-dmrow{display:flex;gap:12px;padding:14px 16px;border-bottom:1px solid #eff3f4;cursor:pointer;align-items:center;}'
+ '.x-dmrow .x-dmprev{color:#536471;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}'
+ '.x-dmthread{padding:16px;display:flex;flex-direction:column;gap:8px;}'
+ '.x-dm{max-width:75%;padding:10px 13px;border-radius:18px;font-size:15px;line-height:1.55;word-break:break-word;}'
+ '.x-dm.me{margin-left:auto;background:#1d9bf0;color:#fff;border-bottom-right-radius:4px;}'
+ '.x-dm.them{background:#eff3f4;color:#0f1419;border-bottom-left-radius:4px;}'
+ '.x-dmtime{font-size:11px;color:#536471;text-align:right;margin-top:2px;}'
+ '.x-dm.them + .x-dmtime{text-align:left;}'
+ '.x-menu{position:fixed;z-index:60;background:#fff;border:1px solid #cfd9de;border-radius:14px;box-shadow:0 8px 28px rgba(15,20,25,.18);min-width:180px;overflow:hidden;}'
+ '.x-menu button{display:block;width:100%;text-align:left;border:0;background:none;padding:12px 16px;font-size:15px;cursor:pointer;color:#0f1419;}'
+ '.x-menu button:active{background:#f7f9f9;}'
+ '.x-menu button:disabled{color:#a8b8c8;cursor:default;}'
+ '.x-menu button.danger{color:#f4212e;}'
+ '.x-input{width:100%;box-sizing:border-box;border:1px solid #cfd9de;border-radius:12px;padding:11px 13px;font-size:15px;outline:none;background:#fff;color:#0f1419;margin-bottom:10px;}'
+ '.x-topbar{display:flex;align-items:center;gap:8px;padding:8px 12px;}'
+ '.x-topav{background:none;border:0;padding:0;cursor:pointer;display:flex;flex:none;}'
+ '.x-topav .x-av{width:32px;height:32px;font-size:14px;}'
+ '.x-topcenter{flex:1;display:flex;align-items:center;justify-content:center;min-width:0;font-size:17px;font-weight:800;}'
+ '.x-topcenter>svg{width:26px;height:26px;fill:#0f1419;}'
+ '.x-topright{display:flex;align-items:center;gap:2px;flex:none;}'
+ '.x-topicon{background:none;border:0;color:#0f1419;cursor:pointer;padding:6px;display:flex;position:relative;}'
+ '.x-topicon svg{width:24px;height:24px;}'
+ '.x-geardot{position:absolute;top:3px;right:3px;width:9px;height:9px;border-radius:50%;background:#1d9bf0;border:2px solid #fff;}'
+ '.x-tabchev{display:inline-flex;vertical-align:-3px;margin-left:3px;}'
+ '.x-tabchev svg{width:16px;height:16px;}'
+ '.x-tabplus{flex:none;width:46px;background:none;border:0;font-size:22px;line-height:1;color:#536471;cursor:pointer;padding:10px 0;}'
+ '.x-toppill{flex:1;display:flex;align-items:center;gap:8px;background:#eff3f4;border-radius:999px;padding:9px 14px;color:#536471;min-width:0;}'
+ '.x-toppill svg{width:18px;height:18px;flex:none;}'
+ '.x-toppill input{flex:1;border:0;background:none;outline:none;font-size:15px;color:#0f1419;min-width:0;text-align:center;}'
+ '.x-xtabs{display:flex;overflow-x:auto;border-bottom:1px solid #eff3f4;scrollbar-width:none;}'
+ '.x-xtabs::-webkit-scrollbar{display:none;}'
+ '.x-xtab{flex:none;padding:13px 16px;font-size:15px;font-weight:600;color:#536471;cursor:pointer;background:none;border:0;position:relative;white-space:nowrap;}'
+ '.x-xtab.on{color:#0f1419;}'
+ '.x-xtab.on:after{content:"";position:absolute;left:50%;bottom:0;width:48px;height:4px;margin-left:-24px;border-radius:4px;background:#0f1419;}'
+ '.x-trend{display:flex;justify-content:space-between;align-items:flex-start;gap:8px;}'
+ '.x-trend-more{color:#536471;font-size:16px;line-height:1;padding:2px 0;flex:none;}'
+ '.x-grok-intro{margin:16px;border:1px solid #cfd9de;border-radius:20px;padding:18px 16px 16px;position:relative;}'
+ '.x-grok-intro h3{margin:0 0 6px;font-size:17px;font-weight:800;}'
+ '.x-grok-intro p{margin:0 0 14px;font-size:14px;line-height:1.6;color:#536471;}'
+ '.x-grok-x{position:absolute;top:8px;right:8px;background:none;border:0;color:#536471;cursor:pointer;padding:6px;display:flex;}'
+ '.x-grok-x svg{width:18px;height:18px;}'
+ '.x-grok-logo{width:44px;height:44px;border-radius:50%;background:#0f1419;color:#fff;display:flex;align-items:center;justify-content:center;flex:none;}'
+ '.x-grok-logo svg{width:26px;height:26px;}'
+ '.gd-root[data-gd="x"] .x-grok-try{display:block;width:100%;background:#0f1419;color:#fff;border:0;border-radius:999px;padding:13px;font-size:16px;font-weight:700;cursor:pointer;}'
+ '.x-grok-cards{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;padding:0 16px;margin-top:4px;}'
+ '.x-grok-card{background:#fff;border:1px solid #cfd9de;border-radius:16px;padding:14px 10px 12px;text-align:left;cursor:pointer;display:flex;flex-direction:column;gap:10px;align-items:flex-start;color:#0f1419;}'
+ '.x-grok-card.hot{background:#dbeafe;border-color:#dbeafe;color:#1d9bf0;}'
+ '.x-grok-card svg{width:22px;height:22px;}'
+ '.x-grok-card span{font-size:14px;font-weight:600;color:#0f1419;}'
+ '.x-grok-card.hot span{color:#1d9bf0;}'
+ '.x-grok-input{margin:16px 16px 0;background:#f7f9f9;border-radius:20px;padding:14px 16px 12px;}'
+ '.x-grok-bottom{position:fixed;left:0;right:0;bottom:92px;z-index:6;background:rgba(255,255,255,.96);padding-bottom:6px;}'
+ '.x-grok-input textarea{width:100%;border:0;background:none;outline:none;resize:none;font-size:17px;line-height:1.5;color:#0f1419;font-family:inherit;min-height:52px;display:block;}'
+ '.x-grok-input-row{display:flex;align-items:center;gap:4px;margin-top:6px;}'
+ '.x-grok-tool{background:none;border:0;color:#0f1419;cursor:pointer;padding:8px;display:flex;}'
+ '.x-grok-tool svg{width:22px;height:22px;}'
+ '.x-grok-fast{margin-left:auto;display:flex;align-items:center;gap:3px;background:none;border:0;font-size:15px;font-weight:600;color:#0f1419;cursor:pointer;padding:8px;}'
+ '.x-grok-fast svg{width:18px;height:18px;}'
+ '.x-grok-mic{width:44px;height:44px;border-radius:50%;background:#0f1419;color:#fff;border:0;cursor:pointer;display:flex;align-items:center;justify-content:center;flex:none;}'
+ '.x-grok-mic svg{width:22px;height:22px;}'
+ '.x-grok-msgs{padding:16px;display:flex;flex-direction:column;gap:12px;}'
+ '.x-grok-msg{max-width:85%;padding:10px 14px;border-radius:18px;font-size:15px;line-height:1.55;white-space:pre-wrap;word-break:break-word;}'
+ '.x-grok-msg.me{margin-left:auto;background:#1d9bf0;color:#fff;border-bottom-right-radius:4px;}'
+ '.x-grok-msg.ai{background:#eff3f4;color:#0f1419;border-bottom-left-radius:4px;}'
+ '.x-scrim{position:fixed;inset:0;z-index:80;background:rgba(0,0,0,.45);}'
+ '.x-drawer{position:fixed;top:0;left:0;bottom:0;z-index:81;width:min(82vw,340px);background:#fff;color:#0f1419;overflow-y:auto;padding:18px 0 24px;box-shadow:8px 0 28px rgba(0,0,0,.18);animation:x-drawer-in .25s ease;}'
+ '@keyframes x-drawer-in{from{transform:translateX(-100%);}to{transform:translateX(0);}}'
+ '.x-drawer-head{display:flex;align-items:flex-start;justify-content:space-between;padding:0 20px;}'
+ '.x-drawer-av{width:48px;height:48px;border-radius:50%;background:#8a9ba8;color:#fff;display:flex;align-items:center;justify-content:center;font-size:19px;font-weight:700;overflow:hidden;}'
+ '.x-drawer-more{background:none;border:0;color:#0f1419;cursor:pointer;padding:6px;display:flex;}'
+ '.x-drawer-more svg{width:24px;height:24px;}'
+ '.x-drawer-name{font-size:22px;font-weight:800;padding:14px 20px 0;}'
+ '.x-drawer-handle{color:#536471;font-size:15px;padding:2px 20px 0;}'
+ '.x-drawer-counts{padding:12px 20px 0;font-size:15px;color:#536471;}'
+ '.x-drawer-counts b{color:#0f1419;}'
+ '.x-drawer-sep{border-top:1px solid #eff3f4;margin:18px 0 6px;}'
+ '.x-drawer-item{display:flex;align-items:center;gap:18px;width:100%;background:none;border:0;text-align:left;padding:13px 20px;font-size:19px;font-weight:600;color:#0f1419;cursor:pointer;}'
+ '.x-drawer-item svg{width:24px;height:24px;flex:none;}'
+ '.x-drawer-item:active{background:#f7f9f9;}'
+ '.x-dmpill{display:flex;align-items:center;gap:4px;background:none;border:1px solid #cfd9de;border-radius:999px;padding:7px 14px;font-size:15px;font-weight:600;color:#0f1419;cursor:pointer;}'
+ '.x-dmpill svg{width:16px;height:16px;}'
+ '.x-dmsearch{margin:12px 16px 4px;display:flex;align-items:center;gap:8px;background:#eff3f4;border-radius:999px;padding:10px 16px;color:#536471;}'
+ '.x-dmsearch svg{width:18px;height:18px;flex:none;}'
+ '.x-dmsearch input{flex:1;border:0;background:none;outline:none;font-size:15px;color:#0f1419;min-width:0;text-align:center;}'
+ '.x-reco h3{margin:0;padding:14px 16px 6px;font-size:17px;font-weight:800;}'
+ '.x-reco-row{display:flex;align-items:center;gap:12px;padding:12px 16px;}'
+ '.x-reco-ic{width:52px;height:52px;border-radius:50%;background:#eff3f4;color:#0f1419;display:flex;align-items:center;justify-content:center;flex:none;}'
+ '.x-reco-ic svg{width:26px;height:26px;}'
+ '.x-reco-btn{flex:none;background:#0f1419;color:#fff;border:0;border-radius:999px;padding:9px 18px;font-size:14px;font-weight:700;cursor:pointer;}'
+ '.x-reco-chat{flex:none;background:#eff3f4;color:#0f1419;border:0;border-radius:999px;padding:9px 18px;font-size:14px;font-weight:700;cursor:pointer;}'
+ '.x-fab-dm{position:fixed;right:16px;bottom:108px;z-index:7;width:56px;height:56px;border-radius:50%;border:0;background:#1d9bf0;color:#fff;cursor:pointer;box-shadow:0 4px 14px rgba(29,155,240,.45);display:flex;align-items:center;justify-content:center;}'
+ '.x-fab-dm svg{width:26px;height:26px;}'
+ '.x-fab-dm:active{transform:scale(.94);}'
+ '.x-toast{position:fixed;left:50%;bottom:120px;transform:translateX(-50%);z-index:90;background:#26282c;color:#fff;font-size:14px;line-height:1.5;border-radius:10px;padding:10px 18px;max-width:82vw;text-align:center;pointer-events:none;overflow:hidden;--m056-from:translateX(-50%) translateY(240px);--m056-to:translateX(-50%);animation:m056-in .35s cubic-bezier(.215,.61,.355,1) both;}'
+ '.x-toast .m056-bar{animation:m056-bar 1.8s linear both;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"],html[data-theme-resolved="dark"] .gd-root[data-gd="x"]{background:#000;color:#e7e9ea;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-top,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-top{background:rgba(0,0,0,.85);border-bottom-color:#2f3336;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-tab,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-tab{color:#71767b;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-tab.on,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-tab.on{color:#e7e9ea;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-post,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-post{border-bottom-color:#2f3336;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-post:active,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-post:active{background:#080808;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-handle,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-handle{color:#71767b;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-more,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-more{color:#71767b;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-media,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-media{border-color:#2f3336;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-act,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-act{color:#71767b;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-empty,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-empty{color:#71767b;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-empty b,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-empty b{color:#e7e9ea;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-bottomnav,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-bottomnav{background:rgba(0,0,0,.92);border-top-color:#2f3336;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-navbtn,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-navbtn{color:#71767b;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-navbtn.on,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-navbtn.on{color:#e7e9ea;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-subhead,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-subhead{background:rgba(0,0,0,.85);border-bottom-color:#2f3336;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-back,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-back{color:#e7e9ea;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-compose-head,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-compose-head{background:rgba(0,0,0,.9);border-bottom-color:#2f3336;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-compose-head button,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-compose-head button{color:#e7e9ea;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-post-btn,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-post-btn{background:#eff3f4;color:#0f1419;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-post-btn:disabled,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-post-btn:disabled{background:#2f3336;color:#71767b;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-compose-body textarea,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-compose-body textarea{color:#e7e9ea;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-aud,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-aud{border-color:#2f3336;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-compose-tools,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-compose-tools{border-top-color:#2f3336;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-ring .x-ring-bg,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-ring .x-ring-bg{stroke:#2f3336;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-ring-num,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-ring-num{color:#71767b;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-detail-meta,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-detail-meta{color:#71767b;border-bottom-color:#2f3336;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-detail-acts,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-detail-acts{border-bottom-color:#2f3336;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-replybox,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-replybox{background:rgba(0,0,0,.94);border-top-color:#2f3336;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-replybox input,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-replybox input{background:#16181c;border-color:#2f3336;color:#e7e9ea;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-pf-head,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-pf-head{border-bottom-color:#2f3336;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-pf-av,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-pf-av{border-color:#000;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-pf-handle,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-pf-handle{color:#71767b;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-pf-meta,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-pf-meta{color:#71767b;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-pf-meta b,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-pf-meta b{color:#e7e9ea;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-follow,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-follow{background:#eff3f4;color:#0f1419;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-follow.on,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-follow.on{background:#2f3336;color:#e7e9ea;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-pf-tabs,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-pf-tabs{border-bottom-color:#2f3336;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-pf-tab,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-pf-tab{color:#71767b;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-pf-tab.on,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-pf-tab.on{color:#e7e9ea;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-trend,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-trend{border-bottom-color:#2f3336;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-trend small,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-trend small{color:#71767b;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-trend span,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-trend span{color:#71767b;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-notif,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-notif{border-bottom-color:#2f3336;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-notif.unread,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-notif.unread{background:#080808;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-dmrow,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-dmrow{border-bottom-color:#2f3336;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-dmrow .x-dmprev,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-dmrow .x-dmprev{color:#71767b;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-dm.them,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-dm.them{background:#2f3336;color:#e7e9ea;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-dmtime,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-dmtime{color:#71767b;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-menu,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-menu{background:#16181c;border-color:#2f3336;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-menu button,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-menu button{color:#e7e9ea;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-menu button:active,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-menu button:active{background:#1d1f23;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-input,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-input{background:#16181c;border-color:#2f3336;color:#e7e9ea;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-topcenter>svg,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-topcenter>svg{fill:#e7e9ea;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-topicon,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-topicon{color:#e7e9ea;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-geardot,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-geardot{border-color:#000;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-tabplus,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-tabplus{color:#71767b;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-toppill,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-toppill{background:#16181c;color:#71767b;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-toppill input,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-toppill input{color:#e7e9ea;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-xtabs,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-xtabs{border-bottom-color:#2f3336;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-xtab,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-xtab{color:#71767b;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-xtab.on,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-xtab.on{color:#e7e9ea;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-trend-more,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-trend-more{color:#71767b;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-grok-intro,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-grok-intro{border-color:#2f3336;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-grok-intro p,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-grok-intro p{color:#71767b;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-grok-x,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-grok-x{color:#71767b;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-grok-try,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-grok-try{background:#eff3f4;color:#0f1419;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-grok-card,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-grok-card{background:#000;border-color:#2f3336;color:#e7e9ea;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-grok-card span,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-grok-card span{color:#e7e9ea;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-grok-card.hot,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-grok-card.hot{background:#0a2a4a;border-color:#0a2a4a;color:#1d9bf0;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-grok-input,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-grok-input{background:#16181c;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-grok-bottom,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-grok-bottom{background:rgba(0,0,0,.96);}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-grok-input textarea,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-grok-input textarea{color:#e7e9ea;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-grok-tool,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-grok-tool{color:#e7e9ea;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-grok-fast,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-grok-fast{color:#e7e9ea;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-grok-mic,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-grok-mic{background:#eff3f4;color:#0f1419;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-grok-msg.ai,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-grok-msg.ai{background:#2f3336;color:#e7e9ea;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-drawer,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-drawer{background:#000;color:#e7e9ea;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-drawer-more,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-drawer-more{color:#e7e9ea;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-drawer-handle,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-drawer-handle{color:#71767b;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-drawer-counts,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-drawer-counts{color:#71767b;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-drawer-counts b,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-drawer-counts b{color:#e7e9ea;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-drawer-sep,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-drawer-sep{border-top-color:#2f3336;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-drawer-item,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-drawer-item{color:#e7e9ea;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-drawer-item:active,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-drawer-item:active{background:#16181c;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-dmpill,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-dmpill{border-color:#2f3336;color:#e7e9ea;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-dmsearch,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-dmsearch{background:#16181c;color:#71767b;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-dmsearch input,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-dmsearch input{color:#e7e9ea;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-reco-ic,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-reco-ic{background:#2f3336;color:#e7e9ea;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-reco-chat,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-reco-chat{background:#2f3336;color:#e7e9ea;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-navbtn.on[data-nav="search"] .x-navic,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-navbtn.on[data-nav="search"] .x-navic{background:#2f3336;}'
+ 'html[data-theme="dark"] .gd-root[data-gd="x"] .x-navbtn.on[data-nav="grok"] .x-grok-ic,html[data-theme-resolved="dark"] .gd-root[data-gd="x"] .x-navbtn.on[data-nav="grok"] .x-grok-ic{background:#e7e9ea;color:#0f1419;}'
+ '</style>';

/* ── 应用壳工厂：render/mount/resume 与设置/论坛同构 ── */
function gdApp(id, title, sub, note, renderBody, bindBody) {
    var state = { win: null };
    var refresh = function () {
        if (!state.win) return;
        var body = state.win.querySelector('#gd-body-' + id);
        if (!body) return;
        body.innerHTML = renderBody();
        try { bindBody(state.win); } catch (e) { console.warn('[GroupD] bind 失败', id, e); }
    };
    return {
        init: function () {},
        render: function () {
            return GD_CSS
                + '<div class="gd-root" data-gd="' + id + '">'
                + '<div class="gd-head"><span class="gd-back" data-gd-back aria-label="返回桌面">‹</span>'
                + '<div class="gd-title">' + esc(title) + '</div>'
                + (sub ? '<div class="gd-sub">' + esc(sub) + '</div>' : '')
                + '</div>'
                + '<div class="gd-body" id="gd-body-' + id + '"></div>'
                + (note ? '<div class="gd-note">' + note + '</div>' : '')
                + '</div>';
        },
        mount: function (win) {
            state.win = win;
            var back = win.querySelector('[data-gd-back]');
            if (back) back.addEventListener('click', function () {
                try { if (typeof NavigationManager !== 'undefined') { NavigationManager.back(); return; } } catch (e) {}
                try { if (typeof AppManager !== 'undefined' && AppManager.minimize) AppManager.minimize(); } catch (e) {}
            });
            refresh();
        },
        resume: function (win) { state.win = win; refresh(); },
        show: function (win) { state.win = win; refresh(); },
        _refresh: refresh
    };
}
GD._gdApp = gdApp;

/* ══════════ 1. 习惯 · phone_habits_v1（GROUP-FIX7：日程 app 已删） ══════════
   GROUP-FIX7：独立的日程 app 整个删除（桌面入口、注册、增删改页面，
   原 IIFE 含 phone_schedule_v1 的增删改 UI 与保存提醒已整段移除）。
   习惯（GROUP-AD-HABITS，phone_habits_v1）原来寄生在日程页里当第二个
   标签，没有自己的 AppManager 注册；为不连带杀掉习惯，这里把它独立
   挂载为 'habits' app（GROUP-FIX7-HABITS），无桌面入口，只供习惯提醒
   点按进入。习惯代码本身一字未改。phone_schedule_v1 数据键不动，
   读它的提醒/来电/主动消息/导出等消费者也不动。 */
(function () {
    var app;
    var renderBody = function () {
        try { if (GD.habits) return GD.habits.renderPage(); } catch (e) {}
        return '<div class="gd-empty">习惯加载中…</div>';
    };
    var bindBody = function (win) {
        try { if (GD.habits) GD.habits.bind(win, app); } catch (e) {}
    };
    app = gdApp('habits', '习惯', '本机习惯 · 存在手机里，重启还在', '', renderBody, bindBody);
    GD.habitsApp = app;
    try { if (typeof AppManager !== 'undefined') AppManager.register('habits', app); } catch (e) {}
})();

/* ══════════ 2. 备忘录 · phone_memo_v1 ══════════
   [{id,content,updatedAt}] */
(function () {
    var KEY = 'phone_memo_v1';
    var load = function () { var a = store.get(KEY, []); return Array.isArray(a) ? a : []; };
    var save = function (a) { store.set(KEY, a); };
    var editingId = null; var q = '';
    var memoSaveTimer = null; /* [AD组] 备忘录自动保存 debounce 计时器 */
    var renderBody = function () {
        var items = load().slice().sort(function (a, b) { return b.updatedAt - a.updatedAt; });
        if (q) items = items.filter(function (x) { return (x.content || '').includes(q); });
        var html = '<div style="display:flex;gap:8px;"><input class="gd-input" id="gd-memo-q" placeholder="搜索备忘录…" value="' + esc(q) + '" style="flex:1;">'
            + '<button class="gd-btn" data-act="new">＋ 新建</button>'
            + '<button class="gd-btn-ghost" data-act="voice-memo">语音备忘</button></div>';
        if (editingId !== null) {
            var ed = load().find(function (x) { return x.id === editingId; });
            var content = ed ? ed.content : '';
            html += '<div class="gd-card" style="margin-top:12px;"><textarea class="gd-input" id="gd-memo-text" rows="10" placeholder="写点什么……" style="line-height:1.8;">' + esc(content) + '</textarea>'
                + (window.GroupAM ? window.GroupAM.memoStyleRow(ed) : '') + '<div style="display:flex;gap:8px;margin-top:10px;align-items:center;"><span id="gd-memo-autosave" style="flex:1;font-size:12px;color:#8a8580;">已自动保存</span>'
                + (ed ? '<button class="gd-btn-danger" data-act="del">删除</button>' : '')
                + '<button class="gd-btn-ghost" data-act="back">返回列表</button></div></div>';
            return html;
        }
        if (!items.length) { html += '<div class="gd-empty">还没有备忘录<br><span style="font-size:12px;">点「新建」写下第一条，存在本机。</span></div>'; return html; }
        items.forEach(function (it) {
            var lines = String(it.content || '').split('\n').filter(function (x) { return x.trim(); });
            html += '<div class="gd-card gd-row" data-act="open" data-id="' + it.id + '"' + (window.GroupAM ? window.GroupAM.memoCardAttr(it) : '') + '>'
                + '<div style="flex:1;min-width:0;"><div style="font-size:15px;font-weight:600;">' + esc(lines[0] || '（空备忘）') + '</div>'
                + '<div style="font-size:13px;color:#8a8580;margin-top:3px;line-height:1.5;">' + esc(String(it.content || '').slice(0, 60)) + '</div>'
                + '<div style="font-size:11px;color:#b5b0aa;margin-top:4px;">' + fmtDT(it.updatedAt) + '</div></div><span style="color:#c9c2bb;">›</span></div>';
        });
        return html;
    };
    var app;
    var bindBody = function (win) {
        if (!win._amMemoBound) {
            win._amMemoBound = true;
            win.addEventListener('change', function (ev) {
                try {
                    var t = ev.target; if (!t || !t.getAttribute) return;
                    var f = t.getAttribute('data-am-memo-field'); if (!f) return;
                    var v = (f === 'fontSize') ? (Number(t.value) || 15) : t.value;
                    if (editingId === 'new') { if (window.GroupAM) window.GroupAM._memoPending[f] = v; }
                    else {
                        var items = load(); var it = items.find(function (x) { return x.id === editingId; });
                        if (it) { it[f] = v; it.updatedAt = Date.now(); save(items); }
                    }
                    var ta = win.querySelector('#gd-memo-text');
                    if (ta) { if (f === 'fontSize') ta.style.fontSize = v + 'px'; if (f === 'font') ta.style.fontFamily = (window.GroupAM ? window.GroupAM.memoFontFamily(v) : 'inherit'); }
                } catch (e) {}
            });
        }
        var qi = win.querySelector('#gd-memo-q');
        if (qi) qi.addEventListener('input', function () { q = qi.value; var pos = qi.selectionStart; app._refresh(); var nq = win.querySelector('#gd-memo-q'); if (nq) { nq.focus(); nq.setSelectionRange(pos, pos); } });
        /* [AD组] 备忘录自动保存：输入后 debounce 600ms 写盘，不用点保存按钮；键与格式不变。 */
        var _adTa = win.querySelector('#gd-memo-text');
        if (_adTa) _adTa.addEventListener('input', function () {
            var _txt = _adTa.value; var _rid = _adTa.dataset.adMemoId || editingId;
            var _st = win.querySelector('#gd-memo-autosave'); if (_st) _st.textContent = '正在保存…';
            if (memoSaveTimer) clearTimeout(memoSaveTimer);
            memoSaveTimer = setTimeout(function () {
                var _items = load();
                if (_rid === 'new') {
                    if (_txt.trim()) { var _nm = Object.assign({ id: uid(), content: _txt, updatedAt: Date.now() }, (window.GroupAM ? window.GroupAM.memoDefaults() : {})); _items.unshift(_nm); save(_items); _adTa.dataset.adMemoId = _nm.id; }
                } else {
                    var _it = _items.find(function (x) { return x.id === _rid; });
                    if (_it) { _it.content = _txt; _it.updatedAt = Date.now(); save(_items); }
                }
                var _st2 = win.querySelector('#gd-memo-autosave'); if (_st2) _st2.textContent = '已自动保存 ' + fmtDT(Date.now());
            }, 600);
        });
        win.querySelectorAll('[data-act]').forEach(function (btn) {
            btn.onclick = function () {
                var act = btn.getAttribute('data-act'); var id = btn.getAttribute('data-id');
                var items = load();
                if (act === 'voice-memo') { if (window.GroupBG) window.GroupBG.openVoiceMemos(); }
                else if (act === 'new') { editingId = 'new'; app._refresh(); var t = win.querySelector('#gd-memo-text'); if (t) t.focus(); }
                else if (act === 'open') { editingId = id; app._refresh(); }
                else if (act === 'back') { editingId = null; app._refresh(); }
                else if (act === 'save') {
                    var text = (win.querySelector('#gd-memo-text') || {}).value || '';
                    if (!text.trim()) { alert('内容是空的'); return; }
                    if (editingId === 'new') items.unshift(Object.assign({ id: uid(), content: text, updatedAt: Date.now() }, (window.GroupAM ? window.GroupAM.memoDefaults() : {})));
                    else { var it = items.find(function (x) { return x.id === editingId; }); if (it) { it.content = text; it.updatedAt = Date.now(); } }
                    save(items); editingId = null; app._refresh();
                }
                else if (act === 'del') { save(items.filter(function (x) { return x.id !== editingId; })); editingId = null; app._refresh(); }
            };
        });
    };
    app = gdApp('memo', '备忘录', '本机记事 · 写完就存', '', renderBody, bindBody);
    GD.memoApp = app;
    try { if (typeof AppManager !== 'undefined') AppManager.register('memo', app); } catch (e) {}
})();

/* ══════════ 3. 电话 · phone_call_log_v1 + phone_manual_contacts_v1 ══════════
   通话记录 [{id,name,number,type:'outgoing',time,duration}]；
   联系人读微信 wxStore 会话（只读），手动联系人存 phone_manual_contacts_v1。 */
(function () {
    var LOG_KEY = 'phone_call_log_v1';
    var loadLog = function () { var a = store.get(LOG_KEY, []); return Array.isArray(a) ? a : []; };
    var saveLog = function (a) { store.set(LOG_KEY, a); };
    var tab = 'keypad'; var dial = ''; var callState = null; var callTimer = null; var bhKeypadPage = 0; /* 拨号键盘当前页：0=第1页1-6，1=第2页7-9星0井 */
    var bhMuted = false; var bhSpeaker = false; var bhInKeypad = false; var bhInCallDial = '';
    var recQ = '';
    var fmtMD = function (ts) { try { var d = new Date(ts); return (d.getMonth() + 1) + '月' + d.getDate() + '日'; } catch (e) { return ''; } };
    var dayBucket = function (ts) { try { var d = new Date(ts); var n = new Date(); var d0 = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); var n0 = new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime(); var diff = Math.round((n0 - d0) / 86400000); if (diff <= 0) return '今天'; if (diff === 1) return '昨天'; if (diff <= 7) return '7天内'; return '更早'; } catch (e) { return '更早'; } };
    var endCall = function (win) {
        if (callTimer) { clearInterval(callTimer); callTimer = null; }
        if (callState) {
            var sec = Math.round((Date.now() - callState.startedAt) / 1000);
            var logs = loadLog();
            logs.unshift({ id: uid(), name: callState.name, number: callState.number, type: 'outgoing', time: Date.now(), duration: fmtDur(sec) });
            try { if (window.GroupAH) window.GroupAH.onCallEnd(callState, sec); } catch (e) {}
            saveLog(logs.slice(0, 100));
        }
        callState = null;
        try { if (window.DynamicIsland) window.DynamicIsland.endActivity('call'); } catch (e) {}
        if (win) app._refresh();
    };
    var startCall = function (win, name, number) {
        callState = { name: name, number: number, startedAt: Date.now(), sec: 0 };
        try { if (window.DynamicIsland) window.DynamicIsland.showActivity({ type: 'call', source: 'phone', name: name, number: number, startedAt: Date.now(), phase: 'calling' }); } catch (e) {}
        bhMuted = false; bhSpeaker = false; bhInKeypad = false; bhInCallDial = '';
        try { if (window.GroupAH) window.GroupAH.onCallStart(name, number); } catch (e) {}
        // [AO] 回拨 char：慢回答——先响 5 秒，期间可点“改发文字”转消息
        try {
            if (window.GroupAO && window.GroupAO.isCharName(name)) {
                callState.ringing = true;
                setTimeout(function () { if (callState) { callState.ringing = false; app._refresh(); } }, 5000);
            }
        } catch (e) {}
        app._refresh();
        callTimer = setInterval(function () {
            if (!callState) return;
            callState.sec = Math.round((Date.now() - callState.startedAt) / 1000);
            var el = win.querySelector('#gd-call-timer');
            if (el) el.textContent = fmtDur(callState.sec);
        }, 1000);
    };
    var renderBody = function () {
        var html = '';
        var tabbar = '<div class="bh-bottombar"><div class="bh-tabbar">'
            + '<div class="bh-tab' + (tab === 'recents' ? ' on' : '') + '" data-tab="recents"><span class="bh-tab-ic">' + icSvg('clock',16) + '</span>最近通话</div>'
            + '<div class="bh-tab' + (tab === 'contacts' ? ' on' : '') + '" data-tab="contacts"><span class="bh-tab-ic">' + icSvg('person',16) + '</span>通讯录</div>'
            + '<div class="bh-tab' + (tab === 'keypad' ? ' on' : '') + '" data-tab="keypad"><span class="bh-tab-ic">' + icSvg('grid',16) + '</span>拨号键盘</div></div>'
            + '</div>';
        if (callState) {
            html += '<div class="bh-incall">'
                + '<div class="bh-incall-av">' + esc((callState.name || '?')[0]) + '</div>'
                + '<div class="bh-incall-name">' + esc(callState.name) + '</div>'
                + '<div class="bh-incall-num">' + esc(callState.number) + '</div>'
                + (callState.ringing ? '<div class="bh-incall-status">正在呼叫 TA…约 5 秒后接通</div><button class="gd-btn-ghost" data-act="ao-text-instead" style="margin-top:12px;">改发文字</button>' : '<div class="bh-incall-status" id="gd-call-timer">0秒</div>')
                + '<div class="bh-call-note" id="bh-call-note">' + (bhMuted ? '已静音' : (bhSpeaker ? '免提已开' : '')) + '</div>'
                + (bhInKeypad ? '<div class="bh-inkeypad-display" id="bh-inkeypad-display">' + (bhInCallDial ? '已拨：' + esc(bhInCallDial) : '拨号键盘') + '</div><div class="bh-mini-keys">' + [['1', ''], ['2', 'ABC'], ['3', 'DEF'], ['4', 'GHI'], ['5', 'JKL'], ['6', 'MNO'], ['7', 'PQRS'], ['8', 'TUV'], ['9', 'WXYZ'], ['*', ''], ['0', '+'], ['#', '']].map(function (k) { return '<div class="bh-mini-key" data-key2="' + k[0] + '">' + k[0] + '</div>'; }).join('') + '</div>' : '')
                + '<div class="bh-grid">'
                + '<button type="button" class="bh-grid-btn' + (bhMuted ? ' on' : '') + '" data-act="bh-mute"><span class="bh-grid-ic">' + icSvg('mute',16) + '</span>静音</button>'
                + '<button type="button" class="bh-grid-btn' + (bhSpeaker ? ' on' : '') + '" data-act="bh-speaker"><span class="bh-grid-ic">' + icSvg('vol',16) + '</span>免提</button>'
                + '<button type="button" class="bh-grid-btn' + (bhInKeypad ? ' on' : '') + '" data-act="bh-inkeypad"><span class="bh-grid-ic">' + icSvg('grid',16) + '</span>拨号键盘</button>'
                + '</div>'
                + '<button class="bh-end" data-act="hangup" aria-label="结束通话"><span class="bh-end-ic">' + icSvg('phone',18) + '</span></button></div>';
            return html;
        }
        if (tab === 'keypad') {
            var keys = [['1', ''], ['2', 'ABC'], ['3', 'DEF'], ['4', 'GHI'], ['5', 'JKL'], ['6', 'MNO'], ['7', 'PQRS'], ['8', 'TUV'], ['9', 'WXYZ'], ['*', ''], ['0', '+'], ['#', '']];
            /* 拨号键盘分页（TINA 2026-11-29）：一页两行——第 1 页 1–6，第 2 页 7–9、*、0、#；
               号码显示与拨打/删除不分页，两页都可见可用。翻页：点圆点/箭头，或左右滑动。 */
            var _pageKeys = bhKeypadPage === 1 ? keys.slice(6) : keys.slice(0, 6);
            var _dot = function (p) { return '<span data-bh-page="' + p + '" style="display:inline-block;width:8px;height:8px;border-radius:50%;margin:0 4px;cursor:pointer;background:' + (bhKeypadPage === p ? '#007AFF' : '#d1d1d6') + ';"></span>'; };
            html += '<div style="text-align:center;font-size:30px;font-weight:300;letter-spacing:3px;min-height:56px;margin-top:24px;">' + esc(dial || ' ') + '</div>'
                + '<div class="gd-keypad" id="bh-keypad-grid">' + _pageKeys.map(function (k) { return '<div class="gd-key" data-key="' + k[0] + '">' + k[0] + (k[1] ? '<small>' + k[1] + '</small>' : '') + '</div>'; }).join('') + '</div>'
                + '<div style="display:flex;align-items:center;justify-content:center;gap:14px;margin-top:14px;color:#8E8E93;"><span data-bh-page="prev" style="font-size:20px;cursor:pointer;padding:4px 8px;">‹</span>' + _dot(0) + _dot(1) + '<span data-bh-page="next" style="font-size:20px;cursor:pointer;padding:4px 8px;">›</span></div>'
                + '<div class="bh-dial-actions"><button class="bh-call-btn" data-act="call" aria-label="拨打">' + icSvg('phone',26) + '</button>'
                + '<button class="bh-del-btn" data-act="backspace" aria-label="删除">' + icSvg('backspace',20) + '</button></div>';
        } else if (tab === 'contacts') {
            var list = allContacts();
            html += '<div style="display:flex;gap:8px;"><input class="gd-input" id="gd-man-name" placeholder="手动添加联系人姓名" style="flex:1;"><input class="gd-input" id="gd-man-num" placeholder="号码" style="width:120px;"><button class="gd-btn" data-act="add-contact">添加</button></div>';
            if (!list.length) { html += '<div class="gd-empty">还没有联系人<br><span style="font-size:12px;">去微信添加好友后会出现在这里，也可以上面手动添加。</span></div>'; }
            list.forEach(function (c) {
                html += '<div class="bh-flat-row" data-act="call-contact" data-name="' + esc(c.name) + '" data-num="' + esc(c.number || c.name) + '">'
                    + '<div class="bh-flat-av">' + (c.avatarImg ? '<img src="' + esc(c.avatarImg) + '">' : esc(c.avatar)) + '</div>'
                    + '<div style="flex:1;min-width:0;"><div style="font-size:15px;font-weight:600;">' + esc(c.name) + '</div>'
                    + '<div style="font-size:12px;color:#5f6b7a;">' + esc(c.manual ? '手动添加' : (c.preview || '微信联系人')) + '</div></div>'
                    + '<span style="font-size:20px;color:#34a853;">' + icSvg('phone',18) + '</span><span style="font-size:20px;color:#007AFF;cursor:pointer;" data-act="sms-recents" data-name="' + esc(c.name) + '" data-num="' + esc(c.number || c.name) + '">' + icSvg('msgPlus',18) + '</span></div>';
            });
        } else {
            var logs = loadLog();
            html += '<div class="bh-search">' + icSvg('search',16) + '<input id="bh-rec-q" placeholder="搜索" value="' + esc(recQ) + '"></div>';
            if (!logs.length) { html += '<div class="gd-empty">还没有通话记录<br><span style="font-size:12px;">拨打一次机内模拟电话后，这里会出现记录。</span></div>'; }
            else {
                // 同号同日合并：取最新一条 + 计数（分组键 = 号码 + 日期）
                var merged = [], mIdx = {};
                logs.forEach(function (l) {
                    var dk = new Date(l.time); var key = (l.number || l.name) + '|' + dk.getFullYear() + '-' + (dk.getMonth() + 1) + '-' + dk.getDate();
                    if (mIdx[key] === undefined) { mIdx[key] = merged.length; merged.push({ l: l, n: 1 }); } else { merged[mIdx[key]].n++; }
                });
                var q = (recQ || '').toLowerCase();
                if (q) merged = merged.filter(function (m) { return ((m.l.name || '') + ' ' + (m.l.number || '')).toLowerCase().indexOf(q) !== -1; });
                if (!merged.length) { html += '<div class="gd-empty">没有匹配的通话记录</div>'; }
                var seenB = {};
                merged.forEach(function (m) {
                    var b = dayBucket(m.l.time);
                    if (!seenB[b]) { seenB[b] = true; html += '<div class="bh-group-h">' + b + '</div>'; }
                    html += '<div class="bh-flat-row" data-act="redial" data-name="' + esc(m.l.name) + '" data-num="' + esc(m.l.number) + '"><div class="bh-flat-av">' + icSvg('person',24) + '</div>'
                        + '<div style="flex:1;min-width:0;"><div style="font-size:15px;font-weight:600;' + (m.l.type === 'missed' ? 'color:#FF3B30;' : '') + '">' + esc(m.l.name) + (m.n > 1 ? '<span class="bh-count">' + m.n + '</span>' : '') + '</div>'
                        + '<div style="font-size:12px;color:' + (m.l.type === 'missed' ? '#FF3B30' : '#5f6b7a') + ';">' + (m.l.type === 'incoming' ? '接入' : (m.l.type === 'missed' ? '未接来电' : '呼出')) + ' · ' + fmtMD(m.l.time) + (m.l.duration ? ' · ' + esc(m.l.duration) : '') + '</div>' + (m.l.summary ? '<div style="font-size:12px;color:#5f6b7a;margin-top:2px;">' + esc(m.l.summary) + '</div>' : '') + '</div>'
                        + '<span class="bh-chev"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false" style="vertical-align:-2px;flex:none;" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg></span></div>';
                });
            }
            if (logs.length) html += '<button class="gd-btn-ghost" data-act="clear-log" style="width:100%;">清空通话记录</button>';
            html += '<button class="gd-btn-ghost" data-act="ao-test-call" style="width:100%;margin-top:8px;">让 TA 打来（模拟来电）</button>';
        }
        return html + tabbar;
    };
    var app;
    var bindBody = function (win) {
        win.querySelectorAll('[data-tab]').forEach(function (t) { t.onclick = function () { tab = t.getAttribute('data-tab'); bhKeypadPage = 0; app._refresh(); }; });
        /* 拨号键盘翻页：点圆点/箭头，或在键盘区左右滑动（横向 >30px 且主导方向是横向才翻页，点按数字键不受影响）。 */
        win.querySelectorAll('[data-bh-page]').forEach(function (el) {
            el.onclick = function () {
                var v = el.getAttribute('data-bh-page');
                if (v === 'prev') bhKeypadPage = Math.max(0, bhKeypadPage - 1);
                else if (v === 'next') bhKeypadPage = Math.min(1, bhKeypadPage + 1);
                else bhKeypadPage = (v === '1') ? 1 : 0;
                app._refresh();
            };
        });
        var _kg = win.querySelector('#bh-keypad-grid');
        if (_kg) {
            var _sx = null, _sy = null;
            _kg.addEventListener('touchstart', function (ev) { try { var t = ev.touches[0]; _sx = t.clientX; _sy = t.clientY; } catch (e) {} }, { passive: true });
            _kg.addEventListener('touchend', function (ev) {
                try {
                    if (_sx === null) return;
                    var t = ev.changedTouches[0]; var dx = t.clientX - _sx, dy = t.clientY - _sy;
                    if (Math.abs(dx) > 30 && Math.abs(dx) > Math.abs(dy) * 1.5) {
                        bhKeypadPage = dx < 0 ? Math.min(1, bhKeypadPage + 1) : Math.max(0, bhKeypadPage - 1);
                        app._refresh();
                    }
                } catch (e) {}
                _sx = null; _sy = null;
            }, { passive: true });
        }
        var rq = win.querySelector('#bh-rec-q');
        if (rq) { rq.oninput = function () { recQ = rq.value || ''; app._refresh(); var n = win.querySelector('#bh-rec-q'); if (n) { n.focus(); try { n.setSelectionRange(n.value.length, n.value.length); } catch (e) {} } }; }
        win.querySelectorAll('[data-key]').forEach(function (k) { k.onclick = function () { dial += k.getAttribute('data-key'); app._refresh(); }; });
        win.querySelectorAll('[data-key2]').forEach(function (k) { k.onclick = function () { bhInCallDial += k.getAttribute('data-key2'); try { if (window.GroupBH) window.GroupBH.dtmf(k.getAttribute('data-key2')); } catch (e) {} var d = win.querySelector('#bh-inkeypad-display'); if (d) d.textContent = '已拨：' + bhInCallDial; }; });
        win.querySelectorAll('[data-act]').forEach(function (btn) {
            btn.onclick = function (ev) {
                var act = btn.getAttribute('data-act');
                if (act === 'call') { if (!dial.trim()) { alert('请先输入号码'); return; } startCall(win, dial, dial); }
                else if (act === 'backspace') { dial = dial.slice(0, -1); app._refresh(); }
                else if (act === 'hangup') { endCall(win); }
                else if (act === 'ao-text-instead') { if (callTimer) { clearInterval(callTimer); callTimer = null; } callState = null; try { if (window.DynamicIsland) window.DynamicIsland.endActivity('call'); } catch (e) {} if (window.GroupAO) window.GroupAO.callToText(); app._refresh(); }
                else if (act === 'call-contact' || act === 'redial') { if (ev) ev.stopPropagation(); startCall(win, btn.getAttribute('data-name'), btn.getAttribute('data-num')); }
                else if (act === 'add-contact') {
                    var nm = (win.querySelector('#gd-man-name') || {}).value || '';
                    var nb = (win.querySelector('#gd-man-num') || {}).value || '';
                    if (!nm.trim()) { alert('请先写姓名'); return; }
                    var arr = manualContacts(); arr.push({ id: uid(), name: nm.trim(), number: nb.trim() || nm.trim() }); store.set('phone_manual_contacts_v1', arr); app._refresh();
                }
                else if (act === 'clear-log') { saveLog([]); app._refresh(); }
                else if (act === 'sms-recents') { if (ev) ev.stopPropagation(); var _nm = btn.getAttribute('data-name'), _nb = btn.getAttribute('data-num'); var _ths = []; try { _ths = store.get('phone_sms_v1', []); } catch (e) {} if (!Array.isArray(_ths)) _ths = []; if (!_ths.some(function (x) { return x.name === _nm; })) { _ths.unshift({ id: uid(), name: _nm, number: _nb, messages: [] }); try { store.set('phone_sms_v1', _ths); } catch (e) {} } try { if (typeof AppManager !== 'undefined' && AppManager.launch) AppManager.launch('sms'); } catch (e) {} }
                else if (act === 'bh-ringtone') { /* F2：直接进铃声子页，不再多一步 alert。设置行自带 data-act="bhRingtone"，点它即开子页；行没找到就停在设置首页（用户可再点“电话铃声”）。 */
                    try { if (typeof AppManager !== 'undefined' && AppManager.launch) AppManager.launch('settings'); } catch (e) {}
                    setTimeout(function () {
                        try {
                            var row = document.querySelector('.sys-app-window[data-app-sandbox="settings"] [data-act="bhRingtone"]');
                            if (row) row.click();
                        } catch (e) {}
                    }, 500);
                }
                else if (act === 'bh-mute') { bhMuted = !bhMuted; var _n = win.querySelector('#bh-call-note'); if (_n) _n.textContent = bhMuted ? '已静音' : ''; app._refresh(); }
                else if (act === 'bh-speaker') { bhSpeaker = !bhSpeaker; var _n2 = win.querySelector('#bh-call-note'); if (_n2) _n2.textContent = bhSpeaker ? '免提已开' : ''; app._refresh(); }
                else if (act === 'bh-inkeypad') { bhInKeypad = !bhInKeypad; app._refresh(); }
                else if (act === 'ao-test-call') { if (window.GroupAO) window.GroupAO.testIncomingCall('checkin'); }
            };
        });
    };
    app = gdApp('phone', '电话', '最近通话 · 通讯录 · 拨号键盘', '', renderBody, bindBody);
    GD.phoneApp = app;
    try { if (typeof AppManager !== 'undefined') AppManager.register('phone', app); } catch (e) {}
})();

/* ══════════ 4. 信息 · phone_sms_v1 ══════════
   threads [{id,name,number,messages:[{from:'me'|'them',text,time}]}] */
(function () {
    var KEY = 'phone_sms_v1';
    var load = function () { var a = store.get(KEY, []); return Array.isArray(a) ? a : []; };
    var save = function (a) { store.set(KEY, a); };
    var threadId = null;
    // GROUP-BA · BA-7 信息发送页 UI 状态（只存内存，不落 localStorage、不新增键）
    var smsDrawerOpen = false, smsEmojiOpen = false, smsMenuIdx = -1, smsMoreIdx = -1;
    var smsToast = '', smsDetailOpen = false, smsBigImg = '', smsDraft = '';
    /* SMS-01（F2）：自动回复默认关，开关存在 phone_sms_autoreply_v1（true/false）。
       开着时先走模型（AWGroup.replyForCharModel，复用 js/33 的调用链：模型接通
       返回 via:'model'，否则静默回落模板）；拿不到模型回复时用下面的 REPLIES
       关键词罐头，但消息带 via:'template'，开关行与消息下方同时标注
       “模板回复 · 未接模型”。关着时发完不回任何消息。 */
    var smsAutoReplyOn = function () { try { return store.get('phone_sms_autoreply_v1', false) === true; } catch (e) { return false; } };
    var smsSetAutoReply = function (on) { try { store.set('phone_sms_autoreply_v1', !!on); } catch (e) {} };
    var smsModelOn = function () { try { return !!(window.PhoneModel && PhoneModel.isEnabledFor && PhoneModel.isEnabledFor('chat')); } catch (e) { return false; } };
    /* DM reference style: contact avatar photo when the same name exists in WeChat with an avatar image, else the initial-letter tile. */
    var smsAvatarImg = function (name) {
        try {
            var _wx = (typeof wxStore === 'function') ? wxStore() : null;
            var _ss = (_wx && Array.isArray(_wx.sessions)) ? _wx.sessions : [];
            for (var i = 0; i < _ss.length; i++) { var s = _ss[i]; if (s && (s.name === name || s.remark === name) && s.avatarImg) return s.avatarImg; }
        } catch (e) {}
        return '';
    };
    var smsAvatarHtml = function (th) {
        var im = smsAvatarImg(th.name);
        if (im) return '<img src="' + esc(im) + '" alt="">';
        return esc((th.name || '?')[0]);
    };
    /* 已读回执：只标在最近一条我发的消息下（对方回了之后也保留，和参考图一致）。read 只存消息对象里，不新增键。 */
    var smsReadTimer = null;
    var markLastMeRead = function (tid) {
        var ts = load(); var t = ts.find(function (x) { return x.id === tid; }); if (!t || !Array.isArray(t.messages)) return false;
        for (var i = t.messages.length - 1; i >= 0; i--) { if (t.messages[i].from === 'me') { if (!t.messages[i].read) { t.messages[i].read = true; save(ts); return true; } return false; } }
        return false;
    };
    var scheduleMeRead = function (tid) {
        try { if (smsReadTimer) clearTimeout(smsReadTimer); } catch (e) {}
        smsReadTimer = setTimeout(function () {
            smsReadTimer = null;
            if (threadId !== tid) return;
            if (markLastMeRead(tid) && threadId === tid) { app._refresh(); }
        }, 1400);
    };
    var REPLIES = [
        { k: ['你好', '在吗', '在么', 'hi', 'hello'], r: ['在呢，怎么啦？', '在的，刚看到消息。'] },
        { k: ['吃饭', '吃了吗', '饿'], r: ['还没吃呢，你吃了没？', '正想问你吃什么，要不要一起？'] },
        { k: ['天气'], r: ['今天天气还行，出门记得看时间。', '我这边看着还不错，你那边呢？'] },
        { k: ['晚安', '睡了', '睡觉'], r: ['晚安，好梦。', '早点睡，别熬夜啦。'] },
        { k: ['谢谢', '谢啦'], r: ['不客气呀。', '小事～'] },
        { k: ['想你', '想你了'], r: ['我也想你。', '突然这么说……我也想你。'] }
    ];
    var autoReply = function (text) {
        for (var i = 0; i < REPLIES.length; i++) {
            var hit = REPLIES[i].k.some(function (k) { return text.indexOf(k) !== -1; });
            if (hit) return REPLIES[i].r[Math.floor(Math.random() * REPLIES[i].r.length)];
        }
        return ['收到啦，我晚点回你。', '嗯嗯，我知道了。', '好呀，那就这么说定了。', '哈哈，这个有意思。'][Math.floor(Math.random() * 4)];
    };
    var renderBody = function () {
        var threads = load().slice().sort(function (a, b) {
            var la = a.messages.length ? a.messages[a.messages.length - 1].time : 0;
            var lb = b.messages.length ? b.messages[b.messages.length - 1].time : 0;
            return lb - la;
        });
        if (threadId) {
            var th = load().find(function (x) { return x.id === threadId; });
            if (!th) { threadId = null; return renderBody(); }
            // GROUP-BA · BA-6 信息发送页按 iOS 重做（只改 UI：收发与存储逻辑不动）
            var dayKey = function (ts) { var d = new Date(ts); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
            var dayLabel = function (ts) { var d = new Date(ts); return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + WEEK_CN[d.getDay()]; };
            var streamHtml = '';
            var prevTs = 0, prevDay = '';
            th.messages.forEach(function (m, i) {
                var dk = dayKey(m.time);
                if (dk !== prevDay) { streamHtml += '<div class="ba-sms-date">' + dayLabel(m.time) + '</div>'; prevDay = dk; prevTs = 0; }
                else if (!prevTs || (m.time - prevTs) > 10 * 60 * 1000) { streamHtml += '<div class="ba-sms-time">' + fmtDT(m.time) + '</div>'; }
                prevTs = m.time;
                var inner = '';
                if (m.img) inner += '<img class="ba-sms-img" src="' + esc(m.img) + '" alt="图片">';
                if (m.text) inner += esc(m.text);
                if (!inner) inner = '[图片]';
                streamHtml += '<div class="ba-sms-row ' + (m.from === 'me' ? 'me' : 'them') + '"><div class="gd-bubble ba-sms-bubble ' + (m.from === 'me' ? 'me' : 'them') + '" data-ba-idx="' + i + '">' + inner + '</div></div>';
                if (m.from === 'me' && m.read) streamHtml += '<div class="ba-sms-read">已读</div>';
                /* SMS-01：对方消息凡不是模型回的，都在下方标“模板回复 · 未接模型”。
                   本 app 里 from:'them' 只由自动回复写入（旧消息也没有别的来源），所以
                   没带 via:'model' 的一律按模板标注，不存在误标真人消息的情况。 */
                if (m.from === 'them' && m.via !== 'model') streamHtml += '<div style="font-size:11px;color:#8e8e93;margin:2px 0 8px 14px;">模板回复 · 未接模型</div>';
                if (smsMenuIdx === i) {
                    streamHtml += '<div class="ba-sms-ctx"><button data-act="copy" data-idx="' + i + '">复制</button><button data-act="reply" data-idx="' + i + '">回复</button><button data-act="more" data-idx="' + i + '">更多</button><button data-act="ctx-done">完成</button></div>';
                    if (smsMoreIdx === i) streamHtml += '<div class="ba-sms-meta">' + fmtDT(m.time) + ' · 来自' + (m.from === 'me' ? '我' : '对方') + '</div>';
                }
            });
            if (!th.messages.length) streamHtml = '<div class="gd-empty">还没有短信<br><span style="font-size:12px;">在下面输入第一条消息吧，只存在本机。</span></div>';
            var drawerHtml = '';
            if (smsDrawerOpen) {
                drawerHtml = '<div class="ba-sms-drawer"><button data-act="camera">相机</button><button data-act="photo">照片</button><button data-act="drawer-emoji">' + icSvg('face',14) + ' 表情包</button><button data-act="loc">位置</button></div>'
                    + (smsEmojiOpen ? '<div class="ba-sms-emoji">' + ['😀','😂','🥰','😭','😡','👍','❤️','🎉','😴','🤔'].map(function (e) { return '<button data-act="emoji-pick" data-emoji="' + e + '">' + e + '</button>'; }).join('') + '</div>' : '');
            }
            var ovHtml = '';
            if (smsDetailOpen) ovHtml = '<div class="ba-sms-ov"><div class="ba-sms-card"><div class="ba-sms-av ba-sms-av-lg">' + smsAvatarHtml(th) + '</div><div style="font-size:17px;font-weight:600;margin:10px 0 4px;">' + esc(th.name) + '</div><div style="font-size:13px;color:#666;line-height:1.9;text-align:left;">号码：' + esc(th.number || '暂无') + '</div><div style="margin-top:12px;padding:10px 12px;background:#f5f5f5;border-radius:12px;font-size:12px;color:#5f6b7a;line-height:1.6;text-align:left;">' + (smsAutoReplyOn() ? (smsModelOn() ? '自动回复已开 · 接模型回复' : '自动回复已开 · 模板回复 · 未接模型') : '自动回复已关 · 对方不会自动回') + '</div><button class="gd-btn-ghost" style="margin-top:10px;width:100%;" data-act="sms-autoreply">' + (smsAutoReplyOn() ? '关闭自动回复' : '打开自动回复') + '</button><button class="gd-btn-ghost" style="margin-top:8px;width:100%;" data-act="detail-close">关闭</button></div></div>';
            if (smsBigImg) ovHtml = '<div class="ba-sms-ov"><div class="ba-sms-card"><img class="ba-sms-bigimg" src="' + esc(smsBigImg) + '" alt="大图"><button class="gd-btn-ghost" style="margin-top:14px;width:100%;" data-act="bigimg-close">关闭</button></div></div>';
            var html = '<div class="ba-sms-top"><div class="ba-sms-toprow"><button class="ba-sms-back" data-act="back" aria-label="返回会话列表"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button>'
                + '<div class="ba-sms-who"><div class="ba-sms-av">' + smsAvatarHtml(th) + '</div></div>'
                + '<div class="ba-sms-acts"><button class="ba-sms-more" data-act="detail" aria-label="更多" title="更多"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg></button></div></div>'
                + '<div class="ba-sms-namepill">' + esc(th.name) + (th.verified ? ' <span class="ba-sms-vcheck"><svg width="15" height="15" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#0099ff"/><path d="M8 12.5l2.5 2.5L16 9.5" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></span>' : '') + '</div></div>'
                + '<div id="gd-sms-stream" class="ba-sms-stream">' + streamHtml + '</div>'
                + (smsToast ? '<div class="ba-sms-toast">' + esc(smsToast) + '</div>' : '')
                + drawerHtml
                + '<div class="ba-sms-inputbar"><button class="ba-sms-plus" data-act="plus" aria-label="更多">＋</button><div class="ba-sms-inputwrap"><textarea class="ba-sms-input" id="gd-sms-input" rows="1" placeholder="私信">' + esc(smsDraft) + '</textarea></div><button class="ba-sms-send" data-act="send" disabled aria-label="发送">' + icSvg('up',14) + '</button></div>'
                + '<input type="file" id="ba-sms-file" accept="image/*" hidden><input type="file" id="ba-sms-file-cam" accept="image/*" capture="environment" hidden>'
                + ovHtml;
            return html;
        }
        var html = '<div class="gd-label" style="margin-top:0;">新建会话</div><div style="display:flex;gap:8px;flex-wrap:wrap;">'
            + allContacts().slice(0, 8).map(function (c) { return '<span class="gd-chip" data-act="new-thread" data-name="' + esc(c.name) + '">' + esc(c.name) + '</span>'; }).join('')
            + '</div><div style="display:flex;gap:8px;margin-top:6px;"><input class="gd-input" id="gd-sms-newname" placeholder="或输入对方名字…" style="flex:1;"><button class="gd-btn" data-act="new-custom">新建</button></div>';
        if (!threads.length) { html += '<div class="gd-empty">还没有短信会话<br><span style="font-size:12px;">点上面的人名新建一条，消息只存在本机。</span></div>'; return html; }
        threads.forEach(function (th) {
            var last = th.messages[th.messages.length - 1];
            html += '<div class="gd-card gd-row" data-act="open" data-id="' + th.id + '"><div class="gd-av">' + esc((th.name || '?')[0]) + '</div>'
                + '<div style="flex:1;min-width:0;"><div style="font-size:15px;font-weight:600;">' + esc(th.name) + '</div>'
                + '<div style="font-size:13px;color:#8a8580;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + esc(last ? last.text : '') + '</div></div>'
                + '<span style="font-size:11px;color:#b5b0aa;">' + (last ? fmtDT(last.time) : '') + '</span></div>';
        });
        return html;
    };
    var app;
    var bindBody = function (win) {
        // GROUP-BA · BA-8 发送页 thread 态只留 iOS 顶栏一个返回（.gd-head 隐藏，见 BA-5）
        try { var _root = win.querySelector('.gd-root'); if (_root) _root.classList.toggle('ba-sms-thread', !!threadId); } catch (e) {}
        var scrollStream = function () { try { var r = win.querySelector('.gd-root'); if (r) r.scrollTop = r.scrollHeight; } catch (e) {} };
        var currentThreadMsg = function (idx) { var ts = load(); var t = ts.find(function (x) { return x.id === threadId; }); return (t && t.messages) ? t.messages[idx] : null; };
        var syncSendState = function (inpEl) {
            var b = win.querySelector('[data-act="send"]'); var has = !!((inpEl && inpEl.value) || '').trim();
            if (b) { b.disabled = !has; b.classList.toggle('on', has); }
            if (inpEl) { inpEl.style.height = 'auto'; inpEl.style.height = Math.min(inpEl.scrollHeight || 0, 80) + 'px'; }
        };
        var copyText = function (t) {
            try {
                if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t).catch(function () {}); }
                else { var ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e) {} ta.remove(); }
                smsToast = '已复制';
            } catch (e) { smsToast = '复制失败'; }
            app._refresh();
            setTimeout(function () { smsToast = ''; if (threadId) app._refresh(); }, 1200);
        };
        /* SMS-01：自动回复只在开关开着时触发。先走模型（AWGroup.replyForCharModel：
           模型接通返回 via:'model'；未接通/调用失败静默回落模板，via:'template'），
           拿不到可用人物或模型链不存在时直接用本地关键词罐头（仍标模板）。 */
        var requestAutoReply = function (text, tid) {
            var pushReply = function (txt, via) {
                var ts = load(); var t2 = ts.find(function (x) { return x.id === tid; }); if (!t2) return;
                t2.messages.push({ from: 'them', text: txt, time: Date.now(), via: via }); save(ts);
                markLastMeRead(tid);
                if (threadId === tid) { app._refresh(); scrollStream(); }
            };
            var ch = null;
            try {
                if (window.AWGroup && AWGroup.listChars) {
                    var cs = AWGroup.listChars() || [];
                    for (var i = 0; i < cs.length; i++) if (cs[i] && (cs[i].enabled || cs[i].status === 'active')) { ch = cs[i]; break; }
                    if (!ch) ch = cs[0] || null;
                }
            } catch (e) {}
            if (ch && window.AWGroup && AWGroup.replyForCharModel) {
                try {
                    AWGroup.replyForCharModel(ch, text).then(function (r) {
                        if (r && r.via === 'model' && r.text) pushReply(r.text, 'model');
                        else pushReply((r && r.text) || autoReply(text), 'template');
                    }).catch(function () { pushReply(autoReply(text), 'template'); });
                    return;
                } catch (e) {}
            }
            setTimeout(function () { pushReply(autoReply(text), 'template'); }, 1200 + Math.random() * 800);
        };
        var sendImageFile = function (file) {
            var reader = new FileReader();
            reader.onload = function (ev) {
                var threads = load(); var th = threads.find(function (x) { return x.id === threadId; }); if (!th) return;
                th.messages.push({ from: 'me', text: '', img: ev.target.result, time: Date.now() }); save(threads);
                app._refresh(); scrollStream(); scheduleMeRead(threadId);
                if (smsAutoReplyOn()) requestAutoReply('', threadId);
            };
            try { reader.readAsDataURL(file); } catch (e) {}
        };
        var send = function () {
            var inp = win.querySelector('#gd-sms-input'); if (!inp) return;
            var text = inp.value.trim(); if (!text) return;
            var threads = load(); var th = threads.find(function (x) { return x.id === threadId; }); if (!th) return;
            th.messages.push({ from: 'me', text: text, time: Date.now() }); save(threads); inp.value = ''; smsDraft = '';
            app._refresh(); scrollStream(); scheduleMeRead(threadId);
            if (smsAutoReplyOn()) requestAutoReply(text, threadId);
        };
        win.querySelectorAll('[data-act]').forEach(function (btn) {
            btn.onclick = function () {
                var act = btn.getAttribute('data-act');
                if (act === 'open') { threadId = btn.getAttribute('data-id'); smsDrawerOpen = false; smsEmojiOpen = false; smsMenuIdx = -1; smsMoreIdx = -1; smsDetailOpen = false; smsBigImg = ''; smsDraft = ''; app._refresh(); scheduleMeRead(threadId); }
                else if (act === 'back') { threadId = null; smsDrawerOpen = false; smsEmojiOpen = false; smsMenuIdx = -1; smsMoreIdx = -1; smsDetailOpen = false; smsBigImg = ''; smsDraft = ''; app._refresh(); }
                else if (act === 'sms-autoreply') { smsSetAutoReply(!smsAutoReplyOn()); app._refresh(); }
                else if (act === 'send') { send(); }
                else if (act === 'plus') { smsDrawerOpen = !smsDrawerOpen; if (smsDrawerOpen) smsEmojiOpen = false; app._refresh(); }
                else if (act === 'photo') { var f = win.querySelector('#ba-sms-file'); if (f) f.click(); }
                else if (act === 'camera') { var fc = win.querySelector('#ba-sms-file-cam'); if (fc) fc.click(); }
                else if (act === 'drawer-emoji') { smsEmojiOpen = !smsEmojiOpen; app._refresh(); }
                else if (act === 'emoji-pick') { var em = btn.getAttribute('data-emoji') || ''; var ip = win.querySelector('#gd-sms-input'); if (ip) { ip.value = (ip.value || '') + em; smsDraft = ip.value; syncSendState(ip); ip.focus(); } }
                else if (act === 'loc') {
                    if (navigator.geolocation) navigator.geolocation.getCurrentPosition(function (p) {
                        var ip2 = win.querySelector('#gd-sms-input'); var txt = '我的位置：' + p.coords.latitude.toFixed(4) + ', ' + p.coords.longitude.toFixed(4);
                        if (ip2) { ip2.value = (ip2.value ? ip2.value + ' ' : '') + txt; smsDraft = ip2.value; syncSendState(ip2); }
                    }, function () { smsToast = '未能获取位置'; app._refresh(); setTimeout(function () { smsToast = ''; if (threadId) app._refresh(); }, 1200); }, { timeout: 5000 });
                    else { smsToast = '当前环境不支持定位'; app._refresh(); setTimeout(function () { smsToast = ''; if (threadId) app._refresh(); }, 1200); }
                }
                else if (act === 'detail') { smsDetailOpen = true; app._refresh(); }
                else if (act === 'detail-close') { smsDetailOpen = false; app._refresh(); }
                else if (act === 'bigimg-close') { smsBigImg = ''; app._refresh(); }
                else if (act === 'copy') { var ci = +btn.getAttribute('data-idx'); var cm = currentThreadMsg(ci); smsMenuIdx = -1; smsMoreIdx = -1; if (cm) copyText(cm.text || '[图片]'); }
                else if (act === 'reply') { var ri = +btn.getAttribute('data-idx'); var rm = currentThreadMsg(ri); if (rm) { smsDraft = '「' + String(rm.text || '[图片]').slice(0, 20) + '」'; smsMenuIdx = -1; smsMoreIdx = -1; app._refresh(); var ip3 = win.querySelector('#gd-sms-input'); if (ip3) ip3.focus(); } }
                else if (act === 'more') { var mi = +btn.getAttribute('data-idx'); smsMoreIdx = (smsMoreIdx === mi ? -1 : mi); app._refresh(); }
                else if (act === 'ctx-done') { smsMenuIdx = -1; smsMoreIdx = -1; app._refresh(); }
                else if (act === 'new-thread') {
                    var name = btn.getAttribute('data-name'); var threads = load();
                    var ex = threads.find(function (x) { return x.name === name; });
                    if (ex) { threadId = ex.id; } else { var nt = { id: uid(), name: name, number: name, messages: [] }; threads.unshift(nt); save(threads); threadId = nt.id; }
                    app._refresh();
                }
                else if (act === 'new-custom') {
                    var nm = ((win.querySelector('#gd-sms-newname') || {}).value || '').trim(); if (!nm) { alert('请先写对方名字'); return; }
                    var ts2 = load(); var ex2 = ts2.find(function (x) { return x.name === nm; });
                    if (ex2) threadId = ex2.id; else { var nt2 = { id: uid(), name: nm, number: nm, messages: [] }; ts2.unshift(nt2); save(ts2); threadId = nt2.id; }
                    app._refresh();
                }
            };
        });
        var inp = win.querySelector('#gd-sms-input');
        if (inp) {
            inp.addEventListener('input', function () { smsDraft = inp.value; syncSendState(inp); });
            inp.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
            inp.addEventListener('focus', function () { try { scrollStream(); inp.scrollIntoView({ block: 'nearest' }); } catch (e) {} });
            syncSendState(inp);
        }
        // GROUP-BA · BA-8 点按气泡：文字=复制，图片=看大图；长按=菜单（复制/回复/更多）
        win.querySelectorAll('.ba-sms-bubble').forEach(function (bub) {
            var bi = +bub.getAttribute('data-ba-idx');
            bub.addEventListener('click', function () {
                if (smsMenuIdx >= 0) { smsMenuIdx = -1; smsMoreIdx = -1; app._refresh(); return; }
                var m = currentThreadMsg(bi); if (!m) return;
                if (m.img) { smsBigImg = m.img; app._refresh(); return; }
                copyText(m.text || '');
            });
            bub.addEventListener('contextmenu', function (e) { e.preventDefault(); smsMenuIdx = bi; smsMoreIdx = -1; app._refresh(); });
            var lpTimer = null;
            bub.addEventListener('touchstart', function () { lpTimer = setTimeout(function () { smsMenuIdx = bi; smsMoreIdx = -1; app._refresh(); }, 500); }, { passive: true });
            bub.addEventListener('touchend', function () { if (lpTimer) clearTimeout(lpTimer); });
            bub.addEventListener('touchmove', function () { if (lpTimer) clearTimeout(lpTimer); });
        });
        var st0 = win.querySelector('#gd-sms-stream');
        if (st0) {
            st0.addEventListener('click', function (e) { if (e.target === st0 && smsMenuIdx >= 0) { smsMenuIdx = -1; smsMoreIdx = -1; app._refresh(); } });
            try { scrollStream(); } catch (e) {}
        }
        var f1 = win.querySelector('#ba-sms-file');
        if (f1) f1.addEventListener('change', function () { var file = f1.files && f1.files[0]; if (file) sendImageFile(file); f1.value = ''; });
        var f2 = win.querySelector('#ba-sms-file-cam');
        if (f2) f2.addEventListener('change', function () { var file = f2.files && f2.files[0]; if (file) sendImageFile(file); f2.value = ''; });
    };
    app = gdApp('sms', '信息', '本机短信会话', '', renderBody, bindBody);
    GD.smsApp = app;
    try { if (typeof AppManager !== 'undefined') AppManager.register('sms', app); } catch (e) {}
})();

/* ══════════ 5. 相册 · phone_album_local_v1（用户自添照片）+ phone_album_favs_v1（收藏） ══════════
   图片来源全部取自手机已有真实数据：当前壁纸、微信头像、朋友圈图片、聊天图片、自添照片。 */
(function () {
    var LOCAL_KEY = 'phone_album_local_v1';
    var FAV_KEY = 'phone_album_favs_v1';
    var loadLocal = function () { var a = store.get(LOCAL_KEY, []); return Array.isArray(a) ? a : []; };
    var loadFavs = function () { var a = store.get(FAV_KEY, []); return Array.isArray(a) ? a : []; };
    var lightbox = -1;
    function collectPhotos() {
        var out = [];
        var push = function (src, label, title) { if (src && typeof src === 'string' && (src.indexOf('http') === 0 || src.indexOf('data:') === 0)) out.push({ src: src, label: label, title: title }); };
        try { if (typeof SystemStore !== 'undefined') push(SystemStore.get('wallpaper'), '壁纸', '当前壁纸'); } catch (e) {}
        var wx = wxStore();
        try {
            (wx && Array.isArray(wx.sessions) ? wx.sessions : []).forEach(function (s) {
                if (s && s.avatarImg) push(s.avatarImg, '微信头像', s.remark || s.name || '头像');
                (s.messages || []).forEach(function (m) { if (m && m.type === 'image' && m.url) push(m.url, '聊天图片', (s.remark || s.name || '') + ' 的聊天图片'); if (m && m.type === 'image' && Array.isArray(m.photos)) m.photos.forEach(function (u) { push(u, '聊天图片', (s.remark || s.name || '') + ' 的聊天图片'); }); });
            });
            (wx && Array.isArray(wx.moments) ? wx.moments : []).forEach(function (m) {
                if (!m) return;
                if (m.img) push(m.img, '朋友圈', String(m.content || m.text || '朋友圈').slice(0, 14));
                (m.images || []).forEach(function (im) { push(im, '朋友圈', String(m.content || m.text || '朋友圈').slice(0, 14)); });
            });
        } catch (e) {}
        loadLocal().forEach(function (p) { out.push({ src: p.src, label: '我的照片', title: p.title || '本地照片', localId: p.id }); });
        var seen = {}; return out.filter(function (p) { if (seen[p.src]) return false; seen[p.src] = 1; return true; });
    }
    GD.collectPhotos = collectPhotos;
    var renderBody = function () {
        var photos = collectPhotos();
        var favs = loadFavs();
        var html = '<div style="display:flex;gap:8px;align-items:center;"><span style="font-size:13px;color:#6d6862;">共 ' + photos.length + ' 张 · 均来自本机已有内容</span>'
            + '<button class="gd-btn-ghost" data-act="add" style="margin-left:auto;">＋ 添加照片</button>'
            + '<button class="gd-btn-ghost" data-act="add-photo">拍照</button></div>'
            + '<input type="file" id="gd-album-file" accept="image/*" style="display:none;">';
        if (!photos.length) {
            html += '<div class="gd-empty">相册还是空的<br><span style="font-size:12px;">这里会汇总：当前壁纸、微信头像、朋友圈图片、聊天图片。<br>现在微信里还没有图片，也可以点「添加照片」从本机选一张。</span></div>';
            return html;
        }
        html += '<div class="gd-grid" style="margin-top:12px;">' + photos.map(function (p, i) {
            var fav = favs.indexOf(p.src) !== -1;
            return '<div class="gd-tile" data-act="open" data-i="' + i + '"><img src="' + esc(p.src) + '" loading="lazy"><div class="gd-tile-cap">' + (fav ? icSvg('heart',12) + ' ' : '') + esc(p.label) + ' · ' + esc(p.title) + '</div></div>';
        }).join('') + '</div>';
        if (lightbox >= 0 && photos[lightbox]) {
            var p = photos[lightbox]; var fav2 = favs.indexOf(p.src) !== -1;
            html += '<div style="position:fixed;inset:0;z-index:60;background:rgba(20,18,16,.92);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:18px;" id="gd-lightbox">'
                + '<img src="' + esc(p.src) + '" style="max-width:100%;max-height:68%;object-fit:contain;border-radius:14px;">'
                + '<div style="color:#fff;font-size:14px;margin-top:14px;text-align:center;">' + esc(p.title) + ' · ' + esc(p.label) + '（' + (lightbox + 1) + ' / ' + photos.length + '）</div>'
                + '<div style="display:flex;gap:10px;margin-top:16px;">'
                + '<button class="gd-btn-ghost" data-act="prev" style="background:rgba(255,255,255,.14);color:#fff;border-color:transparent;">‹ 上一张</button>'
                + '<button class="gd-btn-ghost" data-act="fav" style="background:rgba(255,255,255,.14);color:#fff;border-color:transparent;">' + (fav2 ? icSvg('heart',12) + ' 已收藏' : icSvg('heartO',12) + ' 收藏') + '</button>'
                + '<button class="gd-btn-ghost" data-act="next" style="background:rgba(255,255,255,.14);color:#fff;border-color:transparent;">下一张 ›</button>'
                + '<button class="gd-btn-ghost" data-act="close" style="background:rgba(255,255,255,.14);color:#fff;border-color:transparent;">关闭</button>'
                + '</div><div style="color:rgba(255,255,255,.55);font-size:11px;margin-top:10px;">左右滑动也可切换</div></div>';
        }
        return html;
    };
    var app;
    var bindBody = function (win) {
        var photos = collectPhotos();
        var nav = function (d) { lightbox = (lightbox + d + photos.length) % photos.length; app._refresh(); };
        win.querySelectorAll('[data-act]').forEach(function (btn) {
            btn.onclick = function (e) {
                if (e) e.stopPropagation();
                var act = btn.getAttribute('data-act');
                if (act === 'open') { lightbox = Number(btn.getAttribute('data-i')); app._refresh(); }
                else if (act === 'close') { lightbox = -1; app._refresh(); }
                else if (act === 'prev') { nav(-1); }
                else if (act === 'next') { nav(1); }
                else if (act === 'fav') {
                    var favs = loadFavs(); var src = photos[lightbox].src;
                    var ix = favs.indexOf(src); if (ix === -1) favs.push(src); else favs.splice(ix, 1);
                    store.set(FAV_KEY, favs); app._refresh();
                }
                else if (act === 'add-photo') { if (window.GroupBG) window.GroupBG.fillInputFromCamera('gd-album-file'); }
                else if (act === 'add') { var f = win.querySelector('#gd-album-file'); if (f) f.click(); }
            };
        });
        var fileInp = win.querySelector('#gd-album-file');
        if (fileInp) fileInp.onchange = function () {
            var f = fileInp.files && fileInp.files[0]; if (!f) return;
            if (f.size > 2 * 1024 * 1024) { alert('图片超过 2MB，请选小一点的'); fileInp.value = ''; return; }
            var r = new FileReader();
            r.onload = function (ev) {
                var arr = loadLocal();
                if (arr.length >= 20) { alert('本地照片已满 20 张，先删旧的再加'); return; }
                arr.unshift({ id: uid(), src: ev.target.result, title: f.name.slice(0, 16), addedAt: Date.now() });
                store.set(LOCAL_KEY, arr); fileInp.value = ''; app._refresh();
            };
            r.readAsDataURL(f);
        };
        var lb = win.querySelector('#gd-lightbox');
        if (lb) {
            var sx = 0;
            lb.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
            lb.addEventListener('touchend', function (e) {
                var dx = e.changedTouches[0].clientX - sx;
                if (dx < -40) nav(1); else if (dx > 40) nav(-1);
            }, { passive: true });
            lb.addEventListener('click', function (e) { if (e.target === lb) { lightbox = -1; app._refresh(); } });
        }
    };
    app = gdApp('album', '相册', '本机已有图片汇总', '', renderBody, bindBody);
    GD.albumApp = app;
    try { if (typeof AppManager !== 'undefined') AppManager.register('album', app); } catch (e) {}
})();

/* ══════════ 6. 天气（AF 组：Open-Meteo 实时 + 本地回退；新增键 weather_city_v1 / af_weather_cache_v1） ══════════ */
(function () {
    var PERIODS = [
        { h0: 0, h1: 5, name: '深夜', feel: '夜深了，体感偏凉', tip: '夜里风凉，早点休息。' },
        { h0: 5, h1: 8, name: '清晨', feel: '清晨微凉', tip: '早上出门可以带件薄外套。' },
        { h0: 8, h1: 11, name: '上午', feel: '上午温和', tip: '适合出门走走。' },
        { h0: 11, h1: 14, name: '正午', feel: '午间偏暖', tip: '中午阳光足，记得补水。' },
        { h0: 14, h1: 17, name: '午后', feel: '午后温和', tip: '适合喝杯茶、慢慢做事。' },
        { h0: 17, h1: 19, name: '傍晚', feel: '傍晚转凉', tip: '天色渐暗，适合散步。' },
        { h0: 19, h1: 22, name: '夜晚', feel: '夜里渐凉', tip: '晚上适合待在家里。' },
        { h0: 22, h1: 24, name: '深夜', feel: '夜深了，体感偏凉', tip: '夜里风凉，早点休息。' }
    ];
    /* C-轻-2（F2）：体感不再只按时段模板。优先读 AFWeather 的 Open-Meteo 实测
       temperature_2m（af_weather_cache_v1，经 AFWeather.loadCache），按温度分档
       推算体感与小贴士并注明实测温度与更新时间；读不到实测温度时仍用 PERIODS
       时段文案，但明确标注“按时段的通用提示，非实测体感”。 */
    var realTemp = function () {
        try {
            if (window.AFWeather && AFWeather.loadCache) {
                var c = AFWeather.loadCache();
                if (c && isFinite(+c.temp)) return { temp: +c.temp, fetchedAt: c.fetchedAt || 0, city: c.city || '' };
            }
        } catch (e) {}
        return null;
    };
    var feelForTemp = function (t) {
        if (t >= 32) return '体感闷热';
        if (t >= 28) return '体感炎热';
        if (t >= 24) return '体感温暖';
        if (t >= 18) return '体感舒适';
        if (t >= 12) return '体感偏凉';
        if (t >= 5) return '体感寒冷';
        return '体感严寒';
    };
    var tipForTemp = function (t) {
        if (t >= 32) return '天很热，多补水，尽量别在正午久晒。';
        if (t >= 28) return '天热注意防晒，记得补水。';
        if (t >= 24) return '温度正好，适合出门走走。';
        if (t >= 18) return '不冷不热，穿一件薄外套就够了。';
        if (t >= 12) return '有点凉了，出门带件外套。';
        if (t >= 5) return '天冷了，穿暖一点再出门。';
        return '非常冷，注意保暖，尽量少在户外久待。';
    };
    /* [WX-MAIN-SYNC] 主卡体感三行（体感/贴士/备注）的唯一算法：有实测温度按
       温度分档推算并注明实测温度与更新时间；无实测按时段给通用提示并标注
       “非实测体感”。renderBody 与 syncMainCard 共用，不复制两份文案。 */
    var feelParts = function () {
        var h = new Date().getHours();
        var p = PERIODS.find(function (x) { return h >= x.h0 && h < x.h1; }) || PERIODS[2];
        var real = realTemp();
        if (real) {
            return {
                feel: feelForTemp(real.temp),
                tip: tipForTemp(real.temp),
                feelNote: '实测 ' + real.temp + '°C 推算（Open-Meteo' + (real.fetchedAt ? '，' + fmtDT(real.fetchedAt) + '更新' : '') + (real.city ? ' · ' + real.city : '') + '）'
            };
        }
        return { feel: p.feel, tip: p.tip, feelNote: '暂无实测温度 · 按时段的通用提示，非实测体感' };
    };
    /* [WX-MAIN-SYNC] 取数成功后只刷新主卡的体感三行，不重跑 renderBody：
       主卡大号是时钟、温度只在实况卡是设计原意，但主卡既然写了“暂无实测
       温度”这行字，取数成功后它必须变成实测温度，否则就是自相矛盾的假空
       状态。无实测时不动主卡（renderBody 已诚实写了“暂无实测温度”），
       绝不编造数字。只改当前盒子里的三个节点，找不到节点就静默跳过。 */
    var syncMainCard = function (win) {
        var real = realTemp();
        if (!real) return;
        if (!win || !win.isConnected) return;
        var parts = feelParts();
        var set = function (id, txt) { var el = win.querySelector('#' + id); if (el) el.textContent = txt; };
        set('gd-wx-feel', parts.feel);
        set('gd-wx-tip', parts.tip);
        set('gd-wx-feelnote', parts.feelNote);
    };
    /* [WX-LOWCARD-SYNC] js/07 的唯一钩子：接 js/28 下卡按钮取数成功后派发的
       af-weather-refreshed。事件目标是 #af-weather-live，向上找包含主卡
       #gd-wx-feel 的天气窗口再调 syncMainCard；找不到（天气 app 未打开）就
       跳过。syncMainCard 本身不动，也不重跑 renderBody。 */
    window.addEventListener('af-weather-refreshed', function (ev) {
        var win = ev && ev.target && ev.target.nodeType === 1 ? ev.target : null;
        while (win && !win.querySelector('#gd-wx-feel')) win = win.parentElement;
        if (win) syncMainCard(win);
    });
    var renderBody = function () {
        var now = new Date();
        var h = now.getHours();
        var p = PERIODS.find(function (x) { return h >= x.h0 && h < x.h1; }) || PERIODS[2];
        var isNight = h < 6 || h >= 18;
        var parts = feelParts();
        var feel = parts.feel, tip = parts.tip, feelNote = parts.feelNote;
        var html = '<div class="gd-wx-glass" style="text-align:center;padding:22px 16px;">'
            + '<div style="font-size:52px;line-height:1;">' + (isNight ? icSvg('moon',48) : icSvg('sun',48)) + '</div>'
            + '<div style="font-size:40px;font-weight:300;margin-top:8px;letter-spacing:2px;">' + pad2(now.getHours()) + ':' + pad2(now.getMinutes()) + '</div>'
            + '<div style="font-size:14px;color:#6d6862;margin-top:4px;">' + (now.getMonth() + 1) + '月' + now.getDate() + '日 ' + WEEK_CN[now.getDay()] + ' · ' + p.name + '</div>'
            + '<div id="gd-wx-feel" style="font-size:15px;font-weight:600;margin-top:12px;">' + feel + '</div>'
            + '<div id="gd-wx-tip" style="font-size:13px;color:#5f6b7a;margin-top:4px;line-height:1.7;">' + tip + '</div>'
            + '<div id="gd-wx-feelnote" style="font-size:11px;color:#5f6b7a;margin-top:6px;">' + feelNote + '</div></div>'
            + '<div id="af-weather-live"></div>'
            + '<button class="gd-btn" data-act="refresh" style="width:100%;">刷新（重新读取实测温度）</button>';
        return html;
    };
    var app; var timer = null;
    var wxRefreshPending = false; // [WX-EMPTY] 下面的 bindBody 一次启动会被调两次，只留一次取数
    var bindBody = function (win) {
        win.querySelectorAll('[data-act]').forEach(function (btn) {
            btn.onclick = function () { if (btn.getAttribute('data-act') === 'refresh') app._refresh(); };
        });
        // [WX-EMPTY] 实况卡空白根因：AppManager 启动 gd 应用时 mount 与 show 各调一次
        // bindBody（js/00 launch：mount 后 show 各调一次 refresh），每次 refresh 都重建
        // #af-weather-live。第一次 AFWeather.refresh 置 _fetching=true 并把“正在取…”画进
        // 旧盒子，第二次重建出空盒子时 refresh 因 _fetching 撞上早退、什么都不画；随后
        // 第一条取数链失败，把“暂无实时天气”画进了已销毁的旧盒子，新盒子永远空白。
        // 有缓存时走 fresh 分支同步画、两次都画得上，所以只在干净档复现。
        // 修在渲染处（js/07）：把取数并成一次、等两次 bindBody 都跑完再调，让它画进
        // 当前盒子；js/28 的 AFWeather 与 js/00 的启动流程都不动。
        if (!wxRefreshPending) {
            wxRefreshPending = true;
            setTimeout(function () {
                wxRefreshPending = false;
                try {
                    if (window.AFWeather) {
                        // [WX-MAIN-SYNC] AFWeather.refresh 只画 #af-weather-live（下卡），主卡
                        // 的体感三行是 renderBody 在取数完成前一次性写死的；取数成功写进缓存后
                        // 必须把主卡也同步过来，否则主卡永远停在“暂无实测温度”。
                        var p = window.AFWeather.refresh(win, false);
                        if (p && p.then) p.then(function () { syncMainCard(win); }, function () { syncMainCard(win); });
                        else syncMainCard(win);
                    }
                } catch (e) {}
            }, 0);
        }
        if (timer) clearInterval(timer);
        timer = setInterval(function () { if (win.isConnected) app._refresh(); }, 60000);
    };
    app = gdApp('weather', '天气', 'Open-Meteo 实时天气 · 无网回退本地', '实时天气来自 Open-Meteo（免费、无需 key）；定位走 J2 组 LocationGateway，城市可保存（weather_city_v1）。没网或取数失败时回退本地数据并标注来源与时间，不编造天气。体感按 Open-Meteo 实测温度分档推算；没有实测温度时按时段给通用提示，并明确标注“非实测体感”。', renderBody, bindBody);
    GD.weatherApp = app;
    try { if (typeof AppManager !== 'undefined') AppManager.register('weather', app); } catch (e) {}
})();

/* ══════════ 7. X · phone_x_posts_v1 ══════════
   X（Twitter/X）1:1 仿真：时间线（为你推荐 / 正在关注）、帖子详情 + 回复串、
   个人主页、发帖器（280 字环 + 图片）、搜索、通知、私信。
   全部本机：帖子 / 关注 / 书签 / 浏览量 / 屏蔽 / 私信都只存在 localStorage，
   没有虚构种子帖，没有假账号。
   旧 key phone_weibo_posts_v1 一次性迁移到 phone_x_posts_v1（旧 key 保留不动）。 */
(function () {
    var KEY = 'phone_x_posts_v1';
    var OLD_KEY = 'phone_weibo_posts_v1';
    var PROFILE_KEY = 'phone_x_profile_v1';
    var FOLLOWS_KEY = 'phone_x_follows_v1';
    var BLOCKED_KEY = 'phone_x_blocked_v1';
    var DMS_KEY = 'phone_x_dms_v1';
    var NOTIFS_KEY = 'phone_x_notifs_v1';
    var X_LOGO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>';
    /* ── 数据 ── */
    var loadPosts = function () { var a = store.get(KEY, null); return a; };
    var savePosts = function (a) { store.set(KEY, a); };
    var normPost = function (p) {
        p = p || {};
        var handle = p.handle || ('@' + (p.author || '机主'));
        return { id: p.id || uid(), author: p.author || '机主', handle: handle,
            text: String(p.text || ''), time: p.time || Date.now(),
            likes: p.likes || 0, liked: !!p.liked,
            reposts: p.reposts || 0, reposted: !!p.reposted,
            bookmarks: p.bookmarks || 0, bookmarked: !!p.bookmarked,
            views: p.views || 0,
            comments: Array.isArray(p.comments) ? p.comments : [],
            media: Array.isArray(p.media) ? p.media : [],
            repostOf: p.repostOf || null, quoteOf: p.quoteOf || null,
            local: p.local !== false, from: p.from || '本地帖子' };
    };
    var migrateOnce = function () {
        try {
            if (Array.isArray(loadPosts())) return;
            var old = store.get(OLD_KEY, null);
            if (!Array.isArray(old) || !old.length) return;
            var moved = old.map(function (p) {
                var q = normPost(p);
                return q;
            });
            savePosts(moved);
        } catch (e) {}
    };
    var seed = function () {
        var posts = [];
        var wx = wxStore();
        try {
            (wx && Array.isArray(wx.moments) ? wx.moments : []).slice(0, 2).forEach(function (m) {
                if (m && (m.content || m.text)) {
                    var au = m.authorName || m.author || '机主';
                    posts.push(normPost({ id: uid(), author: au, handle: '@' + au, text: String(m.content || m.text), time: m.timestamp || Date.now(), local: true, from: '朋友圈' }));
                }
            });
        } catch (e) {}
        if (!posts.length) {
            var bits = worldBits();
            if (bits.length) posts.push(normPost({ id: uid(), author: '世界书', handle: '@世界书', text: '今日设定：' + bits[0].title + '——' + bits[0].content, time: Date.now(), local: true, from: '世界书' }));
        }
        /* 不放任何写死的示例帖子：没有内容就是空时间线（朋友圈/世界书派生的分支保留，那是用户自己的内容）。 */
        save(posts); return posts;
    };
    var _idMigrated = false;
    var migrateIdentity = function (ps) {
        if (_idMigrated || !Array.isArray(ps)) return ps;
        _idMigrated = true;
        var me = getProfile(); var changed = false;
        ps.forEach(function (pp) {
            if (pp && pp.author === '机主' && pp.handle === '@机主') { pp.author = me.name; pp.handle = me.handle; changed = true; }
            (pp && pp.comments || []).forEach(function (cc) { if (cc && cc.author === '机主' && (cc.handle || ('@' + cc.author)) === '@机主') { cc.author = me.name; cc.handle = me.handle; changed = true; } });
        });
        if (changed) savePosts(ps);
        return ps;
    };
    var getPosts = function () { migrateOnce(); var p = loadPosts(); if (!Array.isArray(p)) p = seed(); return migrateIdentity(p); };
    var getProfile = function () {
        var p = null;
        try { p = store.get(PROFILE_KEY, null); } catch (e) {}
        if (!p || typeof p !== 'object') p = { name: 'Hui Liu', handle: '@LiuHui21531', bio: '' };
        if (!p.handle) p.handle = '@LiuHui21531';
        if (!p.name) p.name = 'Hui Liu';
        return p;
    };
    var saveProfile = function (p) { try { store.set(PROFILE_KEY, p); } catch (e) {} };
    var getFollows = function () { try { var a = store.get(FOLLOWS_KEY, null); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
    var saveFollows = function (a) { try { store.set(FOLLOWS_KEY, a); } catch (e) {} };
    var getBlocked = function () { try { var a = store.get(BLOCKED_KEY, null); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
    var saveBlocked = function (a) { try { store.set(BLOCKED_KEY, a); } catch (e) {} };
    var getDMs = function () { try { var a = store.get(DMS_KEY, null); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
    var saveDMs = function (a) { try { store.set(DMS_KEY, a); } catch (e) {} };
    var getNotifs = function () { try { var a = store.get(NOTIFS_KEY, null); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
    var myHandle = function () { return getProfile().handle; };
    var isMine = function (p) { return p && p.handle === myHandle(); };
    var findPost = function (id) { var ps = getPosts(); for (var i = 0; i < ps.length; i++) if (ps[i].id === id) return ps[i]; return null; };
    var updatePost = function (p) { var ps = getPosts(); for (var i = 0; i < ps.length; i++) if (ps[i].id === p.id) { ps[i] = p; break; } savePosts(ps); };
    /* ── 小工具 ── */
    var xRel = function (ts) {
        var diff = Date.now() - (ts || 0);
        if (diff < 60000) return '刚刚';
        if (diff < 3600000) return Math.floor(diff / 60000) + '分钟前';
        if (diff < 86400000) return Math.floor(diff / 3600000) + '小时前';
        if (diff < 86400000 * 7) return Math.floor(diff / 86400000) + '天前';
        try { var d = new Date(ts); return (d.getMonth() + 1) + '月' + d.getDate() + '日'; } catch (e) { return ''; }
    };
    var xCountOpt = function (n) { return (n || 0) > 0 ? xCount(n) : ''; };
    var xCount = function (n) {
        n = n || 0;
        if (n >= 10000) { var v = Math.round(n / 1000) / 10; return (String(v).replace(/\.0$/, '')) + '万'; }
        return String(n);
    };
    var avLetter = function (name) { return esc((name || '?')[0]); };
    var xIco = function (name, cls) { return '<span class="x-ico' + (cls ? ' ' + cls : '') + '">' + icSvg(name, 18) + '</span>'; };
    /* ── 视图状态 ── */
    var _view = { name: 'home', tab: 'foryou', detailId: null, profileHandle: null, pfTab: 'posts', notifTab: 'all', dmHandle: null, quoteOf: null, searchQ: '' };
    var _hist = [];
    /* 再改版新增的子状态（不进 _view，导航不重置）：探索 tab / 私信筛选 / Grok 对话（仅内存） */
    var _exploreTab = 'explore';
    var _dmFilter = 'all';
    var _dmSearch = '';
    var _grokMsgs = [];
    var _grokIntroOff = false;
    var _grokFast = true;
    var _drawerEl = null;
    var _toastTimer = null;
    /* 轻提示：Grok / Premium / Money 等本机没有的功能，如实告知，不编假功能。 */
    var showXToast = function (msg) {
        try {
            var old = document.querySelector('.x-toast');
            if (old) old.remove();
            if (_toastTimer) { clearTimeout(_toastTimer); _toastTimer = null; }
            var t = document.createElement('div');
            t.className = 'x-toast';
            t.textContent = msg;
            var bar = document.createElement('span');
            bar.className = 'm056-bar';
            bar.setAttribute('aria-hidden', 'true');
            t.appendChild(bar);
            document.body.appendChild(t);
            /* #056：可见 1.8s（与时间条同长），再播 0.35s 退出动画后移除。 */
            var showMs = (window.Toast056 && Toast056.SHOW_MS) || 1800;
            _toastTimer = setTimeout(function () {
                _toastTimer = null;
                try {
                    if (window.Toast056) window.Toast056.exit(t, function () { try { t.remove(); } catch (e) {} });
                    else t.remove();
                } catch (e) {}
            }, showMs);
        } catch (e) {}
    };
    /* 侧边抽屉（真机截图 4919）：头像+名字+@handle+关注数，菜单进个人资料或如实提示未开放。 */
    var closeDrawer = function () {
        try { if (_drawerEl) { _drawerEl.remove(); _drawerEl = null; } } catch (e) {}
    };
    var openDrawer = function () {
        closeMenu();
        closeDrawer();
        var me = getProfile();
        var follows = getFollows();
        var wrap = document.createElement('div');
        wrap.innerHTML = '<div class="x-scrim" data-xd="close"></div>'
            + '<div class="x-drawer"><div class="x-drawer-head"><div class="x-drawer-av">' + avLetter(me.name) + '</div>'
            + '<button class="x-drawer-more" data-xd="more" aria-label="账号选项">' + icSvg('dotsV', 24) + '</button></div>'
            + '<div class="x-drawer-name">' + esc(me.name) + '</div><div class="x-drawer-handle">' + esc(me.handle) + '</div>'
            + '<div class="x-drawer-counts"><b>' + follows.length + '</b> 正在关注 &nbsp; <b>0</b> 关注者</div>'
            + '<div class="x-drawer-sep"></div>'
            + '<button class="x-drawer-item" data-xd="profile">' + icSvg('person', 24) + '个人资料</button>'
            + '<button class="x-drawer-item" data-xd="soon" data-why="Premium 需在 X 官方 App 内开通">' + icSvg('badgeCheck', 24) + 'Premium</button>'
            + '<button class="x-drawer-item" data-xd="soon" data-why="Money 需在 X 官方 App 内开通">' + icSvg('dollar', 24) + 'Money</button>'
            + '<button class="x-drawer-item" data-xd="soon" data-why="通话需在 X 官方 App 内使用">' + icSvg('phone', 24) + '通话</button>'
            + '<button class="x-drawer-item" data-xd="soon" data-why="社群暂未开放">' + icSvg('people', 24) + '社群</button>'
            + '<button class="x-drawer-item" data-xd="soon" data-why="历史暂未开放">' + icSvg('bookmark', 24) + '历史</button>'
            + '<button class="x-drawer-item" data-xd="soon" data-why="列表暂未开放">' + icSvg('list', 24) + '列表</button>'
            + '<button class="x-drawer-item" data-xd="soon" data-why="空间暂未开放">' + icSvg('mic', 24) + '空间</button>'
            + '<button class="x-drawer-item" data-xd="soon" data-why="创作者工作室需在 X 官方 App 内打开">' + icSvg('send', 24) + '创作者工作室</button>'
            + '</div>';
        wrap.addEventListener('click', function (e) {
            var c = e.target.closest ? e.target.closest('[data-xd]') : null;
            if (!c) return;
            var k = c.getAttribute('data-xd');
            if (k === 'close') { closeDrawer(); return; }
            if (k === 'more') { showXToast('账号管理暂未开放'); return; }
            if (k === 'soon') { showXToast(c.getAttribute('data-why') || '暂未开放'); return; }
            if (k === 'profile') {
                closeDrawer();
                go({ name: 'profile', tab: _view.tab, detailId: null, profileHandle: myHandle(), pfTab: 'posts', notifTab: 'all', dmHandle: null, quoteOf: null, searchQ: '' });
                return;
            }
        });
        document.body.appendChild(wrap);
        _drawerEl = wrap;
    };
    var _composeMedia = [];
    var _composeText = '';
    var go = function (v) {
        _hist.push({ name: _view.name, tab: _view.tab, detailId: _view.detailId, profileHandle: _view.profileHandle, pfTab: _view.pfTab, notifTab: _view.notifTab, dmHandle: _view.dmHandle, quoteOf: _view.quoteOf });
        _view = v;
        try { app._refresh(); } catch (e) {}
        try { var b = document.querySelector('#gd-body-x'); if (b) b.scrollTop = 0; } catch (e) {}
    };
    var back = function () {
        var prev = _hist.pop();
        _view = prev || { name: 'home', tab: 'foryou', detailId: null, profileHandle: null, pfTab: 'posts', notifTab: 'all', dmHandle: null, quoteOf: null, searchQ: '' };
        try { app._refresh(); } catch (e) {}
        try { var b = document.querySelector('#gd-body-x'); if (b) b.scrollTop = 0; } catch (e) {}
    };
    var navTo = function (name) {
        _hist = [];
        _view = { name: name, tab: _view.tab, detailId: null, profileHandle: null, pfTab: 'posts', notifTab: 'all', dmHandle: null, quoteOf: null, searchQ: '' };
        try { app._refresh(); } catch (e) {}
        try { var b = document.querySelector('#gd-body-x'); if (b) b.scrollTop = 0; } catch (e) {}
    };
    /* ── 帖子行 ── */
    var postRow = function (p, opts) {
        opts = opts || {};
        var blocked = getBlocked().indexOf(p.handle) !== -1;
        if (blocked && !opts.showBlocked) return '';
        var orig = null;
        if (p.repostOf) orig = findPost(p.repostOf);
        if (p.repostOf && !orig) {
            return '<div class="x-post" style="cursor:default;"><div class="x-av">' + avLetter(p.author) + '</div><div class="x-main">'
                + '<div class="x-line"><span class="x-name">' + esc(p.author) + '</span><span class="x-handle">' + esc(p.handle) + ' · ' + xRel(p.time) + '</span>'
                + (isMine(p) ? '<button class="x-more" data-x="more" data-id="' + p.id + '" aria-label="更多">···</button>' : '') + '</div>'
                + '<div class="x-text" style="color:#536471;">原帖已删除。</div></div></div>';
        }
        var media = (p.media || []).slice(0, 4).map(function (src) { return '<img src="' + esc(src) + '" alt="" loading="lazy">'; }).join('');
        var quote = '';
        if (p.quoteOf) { var qp = findPost(p.quoteOf); if (qp) quote = '<div style="border:1px solid #cfd9de;border-radius:16px;padding:10px 12px;margin-top:10px;"><div style="font-size:14px;color:#536471;"><b style="color:#0f1419;">' + esc(qp.author) + '</b> ' + esc(qp.handle) + ' · ' + xRel(qp.time) + '</div><div style="font-size:14px;line-height:1.55;margin-top:4px;white-space:pre-wrap;word-break:break-word;">' + esc(qp.text) + '</div></div>'; }
        var repostLine = p.repostOf ? '<div style="display:flex;align-items:center;gap:6px;color:#536471;font-size:13px;font-weight:600;margin:0 0 4px 50px;">' + icSvg('repost', 14) + ' ' + (isMine(p) ? '你转帖了' : esc(p.author) + '转帖了') + '</div>' : '';
        var inner = orig || p;
        return repostLine
            + '<div class="x-post" data-x="open-post" data-id="' + p.id + '">'
            + '<div class="x-av" data-x="open-profile" data-handle="' + esc(inner.handle) + '">' + avLetter(inner.author) + '</div>'
            + '<div class="x-main">'
            + '<div class="x-line"><span class="x-name" data-x="open-profile" data-handle="' + esc(inner.handle) + '">' + esc(inner.author) + '</span><span class="x-handle">' + esc(inner.handle) + ' · ' + xRel(inner.time) + '</span>'
            + '<button class="x-more" data-x="more" data-id="' + p.id + '" aria-label="更多">···</button></div>'
            + '<div class="x-text">' + esc(inner.text) + '</div>'
            + (media ? '<div class="x-media">' + media + '</div>' : '')
            + quote
            + '<div class="x-acts">'
            + '<button class="x-act" data-x="reply" data-id="' + p.id + '">' + xIco('reply') + '<span>' + xCountOpt((inner.comments || []).length) + '</span></button>'
            + '<button class="x-act' + (inner.reposted ? ' on-repost' : '') + '" data-x="repost" data-id="' + inner.id + '">' + xIco('repost') + '<span>' + xCountOpt(inner.reposts) + '</span></button>'
            + '<button class="x-act' + (inner.liked ? ' on-like' : '') + '" data-x="like" data-id="' + inner.id + '">' + xIco('heart' + (inner.liked ? '' : 'O')) + '<span>' + xCountOpt(inner.likes) + '</span></button>'
            + '<button class="x-act" data-x="views" data-id="' + inner.id + '">' + xIco('views') + '<span>' + xCountOpt(inner.views) + '</span></button>'
            + '<button class="x-act' + (inner.bookmarked ? ' on-bookmark' : '') + '" data-x="bookmark" data-id="' + inner.id + '">' + xIco('bookmark') + '<span>' + xCountOpt(inner.bookmarks) + '</span></button>'
            + '<button class="x-act" data-x="share" data-id="' + inner.id + '">' + xIco('share') + '</button>'
            + '</div></div></div>';
    };
    var bottomNav = function (active) {
        var unread = getNotifs().filter(function (n) { return !n.read; }).length;
        var b = function (name, iconHtml) {
            return '<button class="x-navbtn' + (active === name ? ' on' : '') + '" data-x="nav" data-nav="' + name + '"><span class="x-navic">' + iconHtml + '</span>' + (name === 'notifs' && unread ? '<span class="x-dot">' + (unread > 99 ? '99+' : unread) + '</span>' : '') + '</button>';
        };
        return '<div class="x-bottomnav">'
            + b('home', icSvg(active === 'home' ? 'homeF' : 'home', 26))
            + b('search', icSvg('search', 26))
            + b('grok', '<span class="x-grok-ic">' + icSvg('grok', 26) + '</span>')
            + b('notifs', icSvg(active === 'notifs' ? 'bellF' : 'bell', 26))
            + b('dms', icSvg(active === 'dms' ? 'mailF' : 'mail', 26))
            + '</div>';
    };
    /* 主 tab 通用顶栏：头像（左，开抽屉）+ 居中内容 + 右侧操作（真机截图 4913–4919） */
    var topBarMain = function (center, right) {
        var me = getProfile();
        return '<div class="x-topbar"><button class="x-topav" data-x="drawer" aria-label="打开菜单"><span class="x-av">' + avLetter(me.name) + '</span></button>'
            + '<div class="x-topcenter">' + center + '</div>'
            + '<div class="x-topright">' + (right || '') + '</div></div>';
    };
    var topBar = function () {
        return '<div class="x-top">' + topBarMain(X_LOGO, '<button class="x-topicon" data-x="find-people" aria-label="查找好友">' + icSvg('personPlus', 24) + '</button>')
            + '<div class="x-tabs"><button class="x-tab' + (_view.tab === 'foryou' ? ' on' : '') + '" data-x="tab" data-tab="foryou">为你推荐<span class="x-tabchev">' + icSvg('chevD', 16) + '</span></button>'
            + '<button class="x-tab' + (_view.tab === 'following' ? ' on' : '') + '" data-x="tab" data-tab="following">正在关注</button>'
            + '<button class="x-tabplus" data-x="tab-plus" aria-label="添加时间线">+</button></div></div>';
    };
    /* ── 各视图 ── */
    var renderHome = function () {
        var blocked = getBlocked();
        var all = getPosts().slice().sort(function (a, b) { return b.time - a.time; });
        var mine = myHandle();
        var list = all.filter(function (p) { return blocked.indexOf(p.handle) === -1; });
        if (_view.tab === 'following') {
            var follows = getFollows();
            list = list.filter(function (p) { return follows.indexOf(p.handle) !== -1; });
        }
        var html = topBar();
        if (!list.length) {
            html += '<div class="x-empty"><b>' + (_view.tab === 'following' ? '还没有关注任何人' : '还没有帖子') + '</b>'
                + (_view.tab === 'following' ? '关注别人之后，他们的帖子会出现在这里。' : '写下第一条帖子，只存在本机。') + '</div>';
        } else {
            list.forEach(function (p) { html += postRow(p); });
        }
        html += '<button class="x-fab" data-x="compose" aria-label="发帖">+</button>';
        html += bottomNav('home');
        html += '<div style="height:104px"></div>';
        return html;
    };
    var renderCompose = function () {
        var q = _view.quoteOf ? findPost(_view.quoteOf) : null;
        var thumbs = _composeMedia.map(function (src, i) { return '<div class="x-thumb"><img src="' + esc(src) + '" alt=""><button data-x="rm-media" data-i="' + i + '" aria-label="移除图片">×</button></div>'; }).join('');
        var len = _composeText.length;
        var over = len > 280;
        var frac = Math.min(1, len / 280);
        var C = 2 * Math.PI * 11;
        return '<div class="x-compose-head"><button data-x="back">取消</button><button class="x-post-btn" data-x="publish" ' + ((!len || over) ? 'disabled' : '') + '>发布</button></div>'
            + '<div class="x-compose-body"><div class="x-av">' + avLetter(getProfile().name) + '</div>'
            + '<textarea id="x-compose-text" placeholder="有什么新鲜事？！" maxlength="1000">' + esc(_composeText) + '</textarea></div>'
            + '<div><button class="x-aud" data-x="audience">' + icSvg('views', 14) + ' 所有人可以回复</button></div>'
            + (q ? '<div style="margin:0 16px 10px;border:1px solid #cfd9de;border-radius:16px;padding:10px 12px;"><div style="font-size:14px;color:#536471;"><b style="color:#0f1419;">' + esc(q.author) + '</b> ' + esc(q.handle) + ' · ' + xRel(q.time) + '</div><div style="font-size:14px;line-height:1.55;margin-top:4px;white-space:pre-wrap;word-break:break-word;">' + esc(q.text) + '</div></div>' : '')
            + (thumbs ? '<div class="x-thumbs">' + thumbs + '</div>' : '')
            + '<div class="x-compose-tools"><button data-x="add-media" aria-label="添加图片">' + icSvg('camera', 20) + '</button>'
            + '<button disabled title="暂未开放" aria-label="投票（暂未开放）">' + icSvg('grid', 20) + '</button>'
            + '<button disabled title="暂未开放" aria-label="位置（暂未开放）">' + icSvg('person', 20) + '</button>'
            + '<svg class="x-ring' + (over ? ' over' : '') + '" viewBox="0 0 26 26"><circle class="x-ring-bg" cx="13" cy="13" r="11"></circle><circle class="x-ring-fg" cx="13" cy="13" r="11" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + (C * (1 - frac)).toFixed(1) + '"></circle></svg>'
            + '<span class="x-ring-num' + (over ? ' over' : '') + '">' + (over ? (len - 280) : (280 - len)) + '</span></div>'
            + '<input type="file" id="x-media-input" accept="image/*" multiple style="display:none">';
    };
    var renderDetail = function () {
        var p = findPost(_view.detailId);
        if (!p) return '<div class="x-subhead"><button class="x-back" data-x="back">‹</button><h2>帖子</h2></div><div class="x-empty"><b>帖子找不到了</b>可能已被删除。</div>';
        if (p.repostOf) { var _orig = findPost(p.repostOf); if (_orig) p = _orig; }
        var blocked = getBlocked().indexOf(p.handle) !== -1;
        var html = '<div class="x-subhead"><button class="x-back" data-x="back">‹</button><h2>帖子</h2></div>';
        if (blocked) {
            html += '<div class="x-empty"><b>你已屏蔽 ' + esc(p.author) + '</b>他的帖子不再出现在时间线。</div>';
            return html;
        }
        var media = (p.media || []).slice(0, 4).map(function (src) { return '<img src="' + esc(src) + '" alt="" loading="lazy">'; }).join('');
        var quote = '';
        if (p.quoteOf) { var qp = findPost(p.quoteOf); if (qp) quote = '<div style="border:1px solid #cfd9de;border-radius:16px;padding:10px 12px;margin:10px 16px 0;"><div style="font-size:14px;color:#536471;"><b style="color:#0f1419;">' + esc(qp.author) + '</b> ' + esc(qp.handle) + ' · ' + xRel(qp.time) + '</div><div style="font-size:14px;line-height:1.55;margin-top:4px;white-space:pre-wrap;word-break:break-word;">' + esc(qp.text) + '</div></div>'; }
        html += '<div style="display:flex;gap:10px;padding:14px 16px 0;"><div class="x-av" data-x="open-profile" data-handle="' + esc(p.handle) + '">' + avLetter(p.author) + '</div>'
            + '<div class="x-main"><div class="x-line"><span class="x-name" data-x="open-profile" data-handle="' + esc(p.handle) + '">' + esc(p.author) + '</span><span class="x-handle">' + esc(p.handle) + '</span>'
            + '<button class="x-more" data-x="more" data-id="' + p.id + '" aria-label="更多">···</button></div></div></div>'
            + '<div class="x-detail-text">' + esc(p.text) + '</div>'
            + (media ? '<div style="padding:10px 16px 0;"><div class="x-media" style="margin-top:0;">' + media + '</div></div>' : '')
            + quote
            + '<div class="x-detail-meta">' + fmtDT(p.time) + (p.from && p.from !== '本地帖子' ? ' · 来自' + esc(p.from) : '') + ' · <b style="color:#0f1419;">' + xCount(p.views) + '</b> 浏览</div>'
            + '<div class="x-detail-acts"><div class="x-acts" style="max-width:none;">'
            + '<button class="x-act" data-x="reply-focus" data-id="' + p.id + '">' + xIco('reply') + '<span>' + xCountOpt((p.comments || []).length) + '</span></button>'
            + '<button class="x-act' + (p.reposted ? ' on-repost' : '') + '" data-x="repost" data-id="' + p.id + '">' + xIco('repost') + '<span>' + xCountOpt(p.reposts) + '</span></button>'
            + '<button class="x-act' + (p.liked ? ' on-like' : '') + '" data-x="like" data-id="' + p.id + '">' + xIco('heart' + (p.liked ? '' : 'O')) + '<span>' + xCountOpt(p.likes) + '</span></button>'
            + '<button class="x-act" data-x="views" data-id="' + p.id + '">' + xIco('views') + '<span>' + xCountOpt(p.views) + '</span></button>'
            + '<button class="x-act' + (p.bookmarked ? ' on-bookmark' : '') + '" data-x="bookmark" data-id="' + p.id + '">' + xIco('bookmark') + '<span>' + xCountOpt(p.bookmarks) + '</span></button>'
            + '<button class="x-act" data-x="share" data-id="' + p.id + '">' + xIco('share') + '</button>'
            + '</div></div>';
        var comments = (p.comments || []).slice().sort(function (a, b) { return (a.time || 0) - (b.time || 0); });
        if (!comments.length) html += '<div class="x-empty"><b>还没有回复</b>成为第一个回复的人。</div>';
        comments.forEach(function (c) {
            html += '<div class="x-post" style="cursor:default;"><div class="x-av">' + avLetter(c.author) + '</div><div class="x-main">'
                + '<div class="x-line"><span class="x-name">' + esc(c.author) + '</span><span class="x-handle">' + esc(c.handle || ('@' + c.author)) + ' · ' + xRel(c.time) + '</span></div>'
                + '<div class="x-text">' + esc(c.text) + '</div></div></div>';
        });
        html += '<div class="x-replybox"><div class="x-av" style="width:36px;height:36px;font-size:15px;">' + avLetter(getProfile().name) + '</div>'
            + '<input id="x-reply-input" placeholder="发布你的回复" maxlength="280"><button class="x-post-btn" data-x="send-reply" data-id="' + p.id + '">回复</button></div>';
        return html;
    };
    var renderProfile = function () {
        var handle = _view.profileHandle || myHandle();
        var me = getProfile();
        var mine = handle === me.handle;
        var posts = getPosts().slice().sort(function (a, b) { return b.time - a.time; });
        var authorPosts = posts.filter(function (p) { return p.handle === handle; });
        var name = mine ? me.name : (authorPosts[0] ? authorPosts[0].author : handle.replace(/^@/, ''));
        var bio = mine ? (me.bio || '') : '';
        var follows = getFollows();
        var followed = follows.indexOf(handle) !== -1;
        var blocked = getBlocked().indexOf(handle) !== -1;
        var joined = (function () { var _d = new Date(); return _d.getFullYear() + '年' + (_d.getMonth() + 1) + '月加入'; })();
        try { var raw = store.get(PROFILE_KEY, null); if (raw && raw.createdAt) { var d = new Date(raw.createdAt); joined = d.getFullYear() + '年' + (d.getMonth() + 1) + '月加入'; } } catch (e) {}
        var html = '<div class="x-subhead"><button class="x-back" data-x="back">‹</button><h2>' + esc(name) + '</h2></div>'
            + '<div class="x-banner"></div><div class="x-pf-head"><div style="display:flex;justify-content:space-between;align-items:flex-end;"><div class="x-pf-av">' + avLetter(name) + '</div>'
            + (mine
                ? '<button class="x-follow" data-x="edit-profile" style="background:#fff;color:#0f1419;border:1px solid #cfd9de;">编辑个人资料</button>'
                : (blocked
                    ? '<button class="x-follow" data-x="unblock" data-handle="' + esc(handle) + '">取消屏蔽</button>'
                    : '<button class="x-follow' + (followed ? ' on' : '') + '" data-x="follow" data-handle="' + esc(handle) + '">' + (followed ? '正在关注' : '关注') + '</button>'))
            + '</div>'
            + '<div class="x-pf-name">' + esc(name) + '</div><div class="x-pf-handle">' + esc(handle) + '</div>'
            + (bio ? '<div class="x-pf-bio">' + esc(bio) + '</div>' : '')
            + '<div class="x-pf-meta"><span>' + joined + '</span></div>'
            + '<div class="x-pf-meta"><b>' + (mine ? follows.length : 0) + '</b> 正在关注 &nbsp; <b>' + (mine ? 0 : (followed ? 1 : 0)) + '</b> 关注者</div>'
            + (blocked ? '<div class="x-pf-meta" style="color:#f4212e;">你已屏蔽此账号，他的帖子不会出现在时间线。</div>' : '')
            + (mine ? '' : '<div style="margin-top:10px;"><button class="x-follow" data-x="dm" data-handle="' + esc(handle) + '" style="background:#fff;color:#0f1419;border:1px solid #cfd9de;">私信</button></div>')
            + '</div>';
        if (blocked) return html;
        html += '<div class="x-pf-tabs">'
            + '<button class="x-pf-tab' + (_view.pfTab === 'posts' ? ' on' : '') + '" data-x="pf-tab" data-tab="posts">帖子</button>'
            + '<button class="x-pf-tab' + (_view.pfTab === 'replies' ? ' on' : '') + '" data-x="pf-tab" data-tab="replies">回复</button>'
            + '<button class="x-pf-tab' + (_view.pfTab === 'media' ? ' on' : '') + '" data-x="pf-tab" data-tab="media">媒体</button>'
            + '<button class="x-pf-tab' + (_view.pfTab === 'likes' ? ' on' : '') + '" data-x="pf-tab" data-tab="likes">喜欢</button></div>';
        var list = [];
        if (_view.pfTab === 'posts') list = authorPosts.filter(function (p) { return !p.repostOf; });
        else if (_view.pfTab === 'replies') {
            posts.forEach(function (p) { (p.comments || []).forEach(function (c) { if ((c.handle || ('@' + c.author)) === handle) list.push({ _reply: c, _post: p }); }); });
            list.sort(function (a, b) { return (b._reply.time || 0) - (a._reply.time || 0); });
        }
        else if (_view.pfTab === 'media') list = authorPosts.filter(function (p) { return (p.media || []).length; });
        else if (_view.pfTab === 'likes') list = posts.filter(function (p) { return p.liked && p.handle === handle; });
        if (!list.length) {
            html += '<div class="x-empty"><b>这里空空如也</b>' + (_view.pfTab === 'posts' ? '还没有发过帖子。' : _view.pfTab === 'replies' ? '还没有回复过。' : _view.pfTab === 'media' ? '还没有带图片的帖子。' : '还没有喜欢过帖子。') + '</div>';
        } else if (_view.pfTab === 'replies') {
            list.forEach(function (it) {
                html += '<div class="x-post" data-x="open-post" data-id="' + it._post.id + '"><div class="x-av">' + avLetter(it._reply.author) + '</div><div class="x-main">'
                    + '<div class="x-line"><span class="x-name">' + esc(it._reply.author) + '</span><span class="x-handle">' + esc(it._reply.handle || ('@' + it._reply.author)) + ' · ' + xRel(it._reply.time) + '</span></div>'
                    + '<div class="x-text">' + esc(it._reply.text) + '</div>'
                    + '<div style="font-size:13px;color:#536471;margin-top:6px;">回复给 ' + esc(it._post.author) + ' 的帖子</div></div></div>';
            });
        } else {
            list.forEach(function (p) { html += postRow(p); });
        }
        return html;
    };
    var renderSearch = function () {
        var q = (_view.searchQ || '').trim();
        var posts = getPosts().slice().sort(function (a, b) { return b.time - a.time; });
        var html = '<div class="x-top">' + topBarMain(
            '<div class="x-toppill">' + icSvg('search', 18) + '<input id="x-search-input" placeholder="搜索" value="' + esc(q) + '"></div>',
            '<button class="x-topicon" data-x="search-gear" aria-label="搜索设置">' + icSvg('gear', 24) + '<span class="x-geardot"></span></button>')
            + '</div>';
        if (!q) {
            var tabs = [['explore', '探索'], ['trending', '当前趋势'], ['news', '新闻'], ['sports', '体育'], ['ent', '娱乐']];
            html += '<div class="x-xtabs">' + tabs.map(function (t) {
                return '<button class="x-xtab' + (_exploreTab === t[0] ? ' on' : '') + '" data-x="explore-tab" data-tab="' + t[0] + '">' + t[1] + '</button>';
            }).join('') + '</div>';
            var tags = {};
            posts.forEach(function (p) { (String(p.text).match(/#[^\s#]{1,20}/g) || []).forEach(function (t) { tags[t] = (tags[t] || 0) + 1; }); });
            var keys = Object.keys(tags).sort(function (a, b) { return tags[b] - tags[a]; });
            var catWords = { news: ['新闻', '时政', '热点', '社会'], sports: ['体育', '足球', '篮球', '运动'], ent: ['娱乐', '明星', '综艺', '影视', '音乐'] };
            if (_exploreTab !== 'explore' && _exploreTab !== 'trending') {
                var words = catWords[_exploreTab] || [];
                keys = keys.filter(function (t) { return words.some(function (w) { return t.indexOf(w) !== -1; }); });
            }
            keys = keys.slice(0, 10);
            if (!keys.length) {
                var noCat = (_exploreTab === 'explore' || _exploreTab === 'trending');
                html += '<div class="x-empty"><b>' + (noCat ? '还没有热议话题' : '还没有这类话题') + '</b>' + (noCat ? '发帖时加上 #话题，它会出现在这里。' : '发帖时加上相关 #话题，它会出现在这里。') + '</div>';
            }
            keys.forEach(function (t) { html += '<div class="x-trend" data-x="trend" data-q="' + esc(t) + '"><div style="min-width:0;"><small>话题</small><b>' + esc(t) + '</b></div><span class="x-trend-more">···</span></div>'; });
        } else {
            var low = q.toLowerCase();
            var authors = {};
            posts.forEach(function (p) { authors[p.handle] = p.author; });
            var users = Object.keys(authors).filter(function (h) { return h.toLowerCase().indexOf(low) !== -1 || authors[h].toLowerCase().indexOf(low) !== -1; });
            var matched = posts.filter(function (p) { return p.text.toLowerCase().indexOf(low) !== -1 || p.author.toLowerCase().indexOf(low) !== -1 || p.handle.toLowerCase().indexOf(low) !== -1; });
            if (users.length) {
                html += '<div style="padding:14px 16px 6px;font-size:15px;font-weight:700;">用户</div>';
                users.forEach(function (h) {
                    html += '<div class="x-dmrow" data-x="open-profile" data-handle="' + esc(h) + '"><div class="x-av">' + avLetter(authors[h]) + '</div><div style="flex:1;min-width:0;"><div style="font-weight:700;font-size:15px;">' + esc(authors[h]) + '</div><div style="color:#536471;font-size:14px;">' + esc(h) + '</div></div></div>';
                });
            }
            if (!matched.length && !users.length) html += '<div class="x-empty"><b>没有找到“' + esc(q) + '”</b>换个关键词试试。</div>';
            matched.forEach(function (p) { html += postRow(p); });
        }
        html += '<button class="x-fab" data-x="compose" aria-label="发帖">+</button>';
        html += bottomNav('search');
        html += '<div style="height:104px"></div>';
        return html;
    };
    /* Grok 页（真机截图 4916）：介绍卡 + 4 张功能卡 + 底部输入框。Grok 未接进本机，问了如实说，不编 AI 回答。 */
    var renderGrok = function () {
        var html = '<div class="x-top">' + topBarMain('Grok',
            '<button class="x-topicon" data-x="grok-history" aria-label="历史对话">' + icSvg('history', 24) + '</button>'
            + '<button class="x-topicon" data-x="grok-new" aria-label="新对话">' + icSvg('edit', 24) + '</button>')
            + '</div>';
        if (_grokMsgs.length) {
            html += '<div class="x-grok-msgs">';
            _grokMsgs.forEach(function (m) {
                html += '<div class="x-grok-msg ' + (m.from === 'me' ? 'me' : 'ai') + '">' + esc(m.text) + '</div>';
            });
            html += '</div>';
        } else if (!_grokIntroOff) {
            html += '<div class="x-grok-intro"><button class="x-grok-x" data-x="grok-close-intro" aria-label="关闭">' + icSvg('xclose', 18) + '</button>'
                + '<div style="display:flex;gap:12px;"><div class="x-grok-logo">' + icSvg('grok', 26) + '</div>'
                + '<div style="min-width:0;"><h3>介绍 Grok Bot</h3><p>描述你拥有的任何目标，看看你的日常手动工作是如何被自动化的。</p></div></div>'
                + '<button class="x-grok-try" data-x="grok-try">免费试用</button></div>';
        }
        html += '<div class="x-grok-bottom">';
        if (!_grokMsgs.length) {
            html += '<div class="x-grok-cards">'
                + '<button class="x-grok-card hot" data-x="grok-card" data-k="link">' + icSvg('link', 22) + '<span>关联账号</span></button>'
                + '<button class="x-grok-card" data-x="grok-card" data-k="video">' + icSvg('video', 22) + '<span>创建视频</span></button>'
                + '<button class="x-grok-card" data-x="grok-card" data-k="image">' + icSvg('image', 22) + '<span>创建图片</span></button>'
                + '<button class="x-grok-card" data-x="grok-card" data-k="edit">' + icSvg('edit', 22) + '<span>编辑图片</span></button></div>';
        }
        html += '<div class="x-grok-input"><textarea id="x-grok-input" placeholder="随便问点什么" rows="2"></textarea>'
            + '<div class="x-grok-input-row"><button class="x-grok-tool" data-x="grok-attach" aria-label="添加附件">' + icSvg('paperclip', 22) + '</button>'
            + '<button class="x-grok-fast" data-x="grok-fast">' + icSvg('zap', 18) + '<span id="x-grok-fast-label">' + (_grokFast ? '快速' : '深度思考') + '</span>' + icSvg('chevD', 16) + '</button>'
            + '<button class="x-grok-mic" id="x-grok-mic" data-x="grok-mic" aria-label="语音输入">' + icSvg('micWave', 22) + '</button>'
            + '<button class="x-grok-mic" id="x-grok-send" data-x="grok-send" aria-label="发送" style="display:none;">' + icSvg('up', 22) + '</button>'
            + '</div></div></div>';
        html += bottomNav('grok');
        html += '<div style="height:' + (_grokMsgs.length ? 230 : 320) + 'px"></div>';
        return html;
    };
    var renderNotifs = function () {
        var all = getNotifs().slice().sort(function (a, b) { return b.time - a.time; });
        var list = all;
        if (_view.notifTab === 'mentions') list = all.filter(function (n) { return n.type === 'reply' || n.type === 'mention'; });
        if (_view.notifTab === 'verified') list = all.filter(function (n) { return n.verified; });
        var tab = function (id, label, ico) { return '<button class="x-pf-tab' + (_view.notifTab === id ? ' on' : '') + '" data-x="notif-tab" data-tab="' + id + '">' + (ico ? '<span style="display:inline-flex;vertical-align:-4px;margin-right:4px;">' + icSvg(ico, 18) + '</span>' : '') + label + '</button>'; };
        var html = '<div class="x-top">' + topBarMain('通知',
            '<button class="x-topicon" data-x="notif-gear" aria-label="通知设置">' + icSvg('gear', 24) + '</button>')
            + '</div>'
            + '<div class="x-pf-tabs">' + tab('all', '全部', 'bell') + tab('mentions', '提及') + tab('verified', '已认证') + '</div>';
        if (!list.length) {
            html += '<div class="x-empty"><b>还没有通知</b>有人喜欢、转帖或回复你的帖子时，通知会出现在这里。</div>';
        } else {
            list.forEach(function (n) {
                var ico = n.type === 'like' ? '<span style="color:#f91880;">' + icSvg('heart', 28) + '</span>'
                    : n.type === 'repost' ? '<span style="color:#00ba7c;">' + icSvg('repost', 28) + '</span>'
                    : n.type === 'follow' ? '<span style="color:#1d9bf0;">' + icSvg('person', 28) + '</span>'
                    : '<span style="color:#1d9bf0;">' + icSvg('reply', 28) + '</span>';
                html += '<div class="x-notif' + (n.read ? '' : ' unread') + '" data-x="notif-open" data-id="' + n.id + '"><div class="x-notif-ico">' + ico + '</div>'
                    + '<div style="flex:1;min-width:0;"><div style="font-size:15px;line-height:1.5;"><b>' + esc(n.actor || '') + '</b> ' + esc(n.text || '') + '</div>'
                    + (n.summary ? '<div style="font-size:14px;color:#536471;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(n.summary) + '</div>' : '')
                    + '<div style="font-size:13px;color:#536471;margin-top:4px;">' + xRel(n.time) + '</div></div></div>';
            });
        }
        html += '<button class="x-fab" data-x="compose" aria-label="发帖">+</button>';
        html += bottomNav('notifs');
        html += '<div style="height:104px"></div>';
        return html;
    };
    var nameOfHandle = function (handle) {
        var nm = (handle || '').replace(/^@/, '');
        var posts = getPosts();
        for (var i = 0; i < posts.length; i++) if (posts[i].handle === handle) { nm = posts[i].author; break; }
        return nm;
    };
    var renderDMs = function () {
        var threads = getDMs().slice().sort(function (a, b) { return (b.lastTime || 0) - (a.lastTime || 0); });
        if (_dmFilter === 'unread') threads = threads.filter(function (t) { return t.unread; });
        var dq = (_dmSearch || '').trim().toLowerCase();
        if (dq) threads = threads.filter(function (t) { return (t.name || '').toLowerCase().indexOf(dq) !== -1 || (t.handle || '').toLowerCase().indexOf(dq) !== -1; });
        var html = '<div class="x-top">' + topBarMain('聊天',
            '<button class="x-dmpill" data-x="dm-filter">' + (_dmFilter === 'unread' ? '未读' : '全部') + ' ' + icSvg('chevD', 16) + '</button>')
            + '</div>'
            + '<div class="x-dmsearch">' + icSvg('search', 18) + '<input id="x-dm-search-input" placeholder="搜索" value="' + esc(_dmSearch || '') + '"></div>';
        if (!threads.length) {
            html += '<div class="x-empty"><b>' + (dq ? '没有找到相关私信' : _dmFilter === 'unread' ? '没有未读私信' : '还没有私信') + '</b>' + (dq ? '换个关键词试试。' : _dmFilter === 'unread' ? '新私信来了会显示在这里。' : '从别人的个人主页点“私信”开始聊天。') + '</div>';
        } else {
            threads.forEach(function (t) {
                var last = (t.messages || [])[(t.messages || []).length - 1];
                html += '<div class="x-dmrow" data-x="open-dm" data-handle="' + esc(t.handle) + '"><div class="x-av">' + avLetter(t.name) + '</div>'
                    + '<div style="flex:1;min-width:0;"><div style="display:flex;justify-content:space-between;gap:8px;"><b style="font-size:15px;">' + esc(t.name) + '</b><span style="color:#536471;font-size:13px;flex:none;">' + (last ? xRel(last.time) : '') + '</span></div>'
                    + '<div class="x-dmprev">' + (last ? esc(last.text) : '') + '</div></div></div>';
            });
        }
        /* 推荐：已关注的人（本机真实关注数据，不编假账号） */
        var follows = getFollows();
        if (dq) follows = follows.filter(function (h) { return nameOfHandle(h).toLowerCase().indexOf(dq) !== -1 || (h || '').toLowerCase().indexOf(dq) !== -1; });
        html += '<div class="x-reco"><h3>推荐</h3>';
        if (!dq) {
            html += '<div class="x-reco-row"><div class="x-reco-ic">' + icSvg('people', 26) + '</div>'
                + '<div style="flex:1;min-width:0;"><div style="font-size:16px;font-weight:700;">在 X 上查找好友</div><div style="font-size:14px;color:#536471;line-height:1.45;margin-top:2px;">同步你的通讯录，看看谁在 X 上</div></div>'
                + '<button class="x-reco-btn" data-x="dm-sync">同步</button></div>';
        }
        if (!follows.length) {
            html += '<div style="padding:6px 16px 14px;font-size:14px;color:#536471;">' + (dq ? '没有找到相关的人。' : '关注别人之后，他们会出现在这里。') + '</div>';
        } else {
            follows.forEach(function (h) {
                var nm = nameOfHandle(h);
                html += '<div class="x-reco-row"><div class="x-av">' + avLetter(nm) + '</div>'
                    + '<div style="flex:1;min-width:0;"><div style="font-size:16px;font-weight:700;">' + esc(nm) + '</div><div style="font-size:14px;color:#536471;margin-top:2px;">你已关注他们</div></div>'
                    + '<button class="x-reco-chat" data-x="open-dm" data-handle="' + esc(h) + '">聊天</button></div>';
            });
        }
        html += '</div>';
        html += '<button class="x-fab-dm" data-x="new-dm" aria-label="新建私信">' + icSvg('msgPlus', 26) + '</button>';
        html += bottomNav('dms');
        html += '<div style="height:104px"></div>';
        return html;
    };
    var renderDMThread = function () {
        var handle = _view.dmHandle;
        var threads = getDMs();
        var t = null;
        threads.forEach(function (x) { if (x.handle === handle) t = x; });
        var name = t ? t.name : handle.replace(/^@/, '');
        var html = '<div class="x-subhead"><button class="x-back" data-x="back">‹</button><h2>' + esc(name) + '</h2></div>';
        var msgs = t ? (t.messages || []) : [];
        if (!msgs.length) html += '<div class="x-empty"><b>还没有消息</b>发第一条私信吧。</div>';
        else {
            html += '<div class="x-dmthread">';
            msgs.forEach(function (m) {
                html += '<div><div class="x-dm ' + (m.from === 'me' ? 'me' : 'them') + '">' + esc(m.text) + '</div><div class="x-dmtime">' + xRel(m.time) + '</div></div>';
            });
            html += '</div>';
        }
        html += '<div class="x-replybox"><input id="x-dm-input" placeholder="发私信…" maxlength="500"><button class="x-post-btn" data-x="send-dm" data-handle="' + esc(handle) + '">发送</button></div>';
        return html;
    };
    var renderEditProfile = function () {
        var me = getProfile();
        return '<div class="x-subhead"><button class="x-back" data-x="back">‹</button><h2>编辑个人资料</h2></div>'
            + '<div style="padding:16px;"><label style="font-size:13px;color:#536471;">名字</label><input class="x-input" id="x-pf-name" value="' + esc(me.name) + '" maxlength="20">'
            + '<label style="font-size:13px;color:#536471;">@handle（以 @ 开头）</label><input class="x-input" id="x-pf-handle" value="' + esc(me.handle) + '" maxlength="20">'
            + '<label style="font-size:13px;color:#536471;">简介</label><input class="x-input" id="x-pf-bio" value="' + esc(me.bio || '') + '" maxlength="80">'
            + '<button class="x-post-btn" data-x="save-profile" style="width:100%;padding:12px;">保存</button></div>';
    };
    var renderBody = function () {
        if (_view.name === 'compose') return renderCompose();
        if (_view.name === 'detail') return renderDetail();
        if (_view.name === 'profile') return renderProfile();
        if (_view.name === 'search') return renderSearch();
        if (_view.name === 'grok') return renderGrok();
        if (_view.name === 'notifs') return renderNotifs();
        if (_view.name === 'dms') return renderDMs();
        if (_view.name === 'dm') return renderDMThread();
        if (_view.name === 'editprofile') return renderEditProfile();
        return renderHome();
    };
    /* ── 菜单（转帖 / ···）── */
    var _menuEl = null;
    var closeMenu = function () { try { if (_menuEl) { _menuEl.remove(); _menuEl = null; } } catch (e) {} };
    var openMenu = function (items, x, y) {
        closeMenu();
        var m = document.createElement('div');
        m.className = 'x-menu';
        m.innerHTML = items.map(function (it, i) {
            return '<button data-mi="' + i + '"' + (it.disabled ? ' disabled' : '') + (it.danger ? ' class="danger"' : '') + '>' + esc(it.label) + '</button>';
        }).join('');
        document.body.appendChild(m);
        var w = m.offsetWidth || 180, h = m.offsetHeight || 40 * items.length;
        m.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, x)) + 'px';
        m.style.top = Math.max(8, Math.min(window.innerHeight - h - 8, y)) + 'px';
        m.addEventListener('click', function (e) {
            var b = e.target.closest('[data-mi]');
            if (!b || b.disabled) return;
            var it = items[Number(b.getAttribute('data-mi'))];
            closeMenu();
            if (it && it.fn) it.fn();
        });
        _menuEl = m;
        setTimeout(function () {
            document.addEventListener('click', function h(ev) {
                if (_menuEl && !_menuEl.contains(ev.target)) { closeMenu(); document.removeEventListener('click', h); }
            });
        }, 0);
    };
    /* ── 图片附件：压到 800px 内再存本机（localStorage 不塞原图）── */
    var downscaleImage = function (file, done) {
        try {
            var url = URL.createObjectURL(file);
            var img = new Image();
            img.onload = function () {
                try {
                    var w = img.naturalWidth || 0, h = img.naturalHeight || 0;
                    var s = Math.min(1, 800 / Math.max(w, h, 1));
                    var cv = document.createElement('canvas');
                    cv.width = Math.max(1, Math.round(w * s)); cv.height = Math.max(1, Math.round(h * s));
                    var ctx = cv.getContext('2d');
                    ctx.drawImage(img, 0, 0, cv.width, cv.height);
                    URL.revokeObjectURL(url);
                    done(cv.toDataURL('image/jpeg', 0.82));
                } catch (e) { URL.revokeObjectURL(url); done(null); }
            };
            img.onerror = function () { URL.revokeObjectURL(url); done(null); };
            img.src = url;
        } catch (e) { done(null); }
    };
    /* ── 动作 ── */
    var doLike = function (id) {
        var p = findPost(id); if (!p) return;
        p.liked = !p.liked;
        p.likes = Math.max(0, (p.likes || 0) + (p.liked ? 1 : -1));
        updatePost(p);
        try { app._refresh(); } catch (e) {}
        /* 喜欢爱心弹出动画由 CSS .x-act.on-like .x-ico svg 的 x-heart-pop 负责：重渲染后带 .on-like 的新节点挂载即播放。 */
    };
    var doRepostMenu = function (id, ev) {
        var p = findPost(id); if (!p) return;
        openMenu([
            { label: '转帖', fn: function () {
                var posts = getPosts();
                posts.unshift(normPost({ id: uid(), author: getProfile().name, handle: myHandle(), text: '', time: Date.now(), repostOf: p.id, local: true, from: '本地帖子' }));
                p.reposts = (p.reposts || 0) + 1; p.reposted = true;
                updatePost(p); savePosts(posts);
                navTo('home');
            } },
            { label: '引用', fn: function () { _composeMedia = []; _composeText = ''; go({ name: 'compose', tab: _view.tab, detailId: null, profileHandle: null, pfTab: 'posts', notifTab: 'all', dmHandle: null, quoteOf: p.id, searchQ: '' }); } }
        ], ev.clientX, ev.clientY);
    };
    var doMoreMenu = function (id, ev) {
        var p = findPost(id); if (!p) return;
        var items = [];
        if (isMine(p)) {
            items.push({ label: '删除这条帖子', danger: true, fn: function () { savePosts(getPosts().filter(function (x) { return x.id !== id; })); if (_view.name === 'detail' && _view.detailId === id) back(); else { try { app._refresh(); } catch (e) {} } } });
        } else {
            items.push({ label: '屏蔽 ' + p.author, fn: function () {
                var b = getBlocked(); if (b.indexOf(p.handle) === -1) b.push(p.handle);
                saveBlocked(b);
                if (_view.name === 'detail' && _view.detailId === id) back(); else { try { app._refresh(); } catch (e) {} }
            } });
            items.push({ label: '举报（暂未开放）', disabled: true });
            items.push({ label: '静音（暂未开放）', disabled: true });
        }
        openMenu(items, ev.clientX, ev.clientY);
    };
    var doPublish = function () {
        var text = (_composeText || '').trim();
        if (!text || text.length > 280) return;
        var me = getProfile();
        var posts = getPosts();
        posts.unshift(normPost({ id: uid(), author: me.name, handle: me.handle, text: text, time: Date.now(), media: _composeMedia.slice(), quoteOf: _view.quoteOf || null, local: true, from: '本地帖子' }));
        savePosts(posts);
        _composeMedia = []; _composeText = '';
        navTo('home');
    };
    var doReply = function (id, input) {
        var text = ((input && input.value) || '').trim();
        if (!text) return;
        var p = findPost(id); if (!p) return;
        p.comments = p.comments || [];
        p.comments.push({ author: getProfile().name, handle: myHandle(), text: text.slice(0, 280), time: Date.now() });
        updatePost(p);
        try { app._refresh(); } catch (e) {}
    };
    var doSendDM = function (handle, input) {
        var text = ((input && input.value) || '').trim();
        if (!text) return;
        var threads = getDMs();
        var t = null;
        threads.forEach(function (x) { if (x.handle === handle) t = x; });
        if (!t) {
            var nm = handle.replace(/^@/, '');
            var posts = getPosts();
            posts.forEach(function (p) { if (p.handle === handle) nm = p.author; });
            t = { handle: handle, name: nm, messages: [], lastTime: Date.now() };
            threads.push(t);
        }
        t.messages.push({ from: 'me', text: text.slice(0, 500), time: Date.now() });
        t.lastTime = Date.now();
        saveDMs(threads);
        try { app._refresh(); } catch (e) {}
    };
    /* ── 绑定 ── */
    var app;
    var bindBody = function (win) {
        var body = win.querySelector('#gd-body-x');
        if (body && !body._xBound) {
            body._xBound = true;
            body.addEventListener('click', function (e) {
                var t = e.target.closest ? e.target.closest('[data-x]') : null;
                if (!t) return;
                var act = t.getAttribute('data-x');
                var id = t.getAttribute('data-id');
                var handle = t.getAttribute('data-handle');
                if (act === 'back') { back(); return; }
                if (act === 'nav') { navTo(t.getAttribute('data-nav')); return; }
                if (act === 'tab') { _view.tab = t.getAttribute('data-tab'); try { app._refresh(); } catch (e2) {} return; }
                if (act === 'drawer') { openDrawer(); return; }
                if (act === 'find-people') { navTo('search'); return; }
                if (act === 'tab-plus') { showXToast('自定义时间线暂未开放'); return; }
                if (act === 'explore-tab') { _exploreTab = t.getAttribute('data-tab') || 'explore'; try { app._refresh(); } catch (e2) {} return; }
                if (act === 'search-gear') { showXToast('搜索设置暂未开放'); return; }
                if (act === 'notif-gear') { showXToast('通知设置暂未开放'); return; }
                if (act === 'dm-filter') {
                    openMenu([
                        { label: '全部', fn: function () { _dmFilter = 'all'; try { app._refresh(); } catch (e2) {} } },
                        { label: '未读', fn: function () { _dmFilter = 'unread'; try { app._refresh(); } catch (e2) {} } }
                    ], e.clientX, e.clientY);
                    return;
                }
                if (act === 'dm-sync') { showXToast('通讯录同步需在 X 官方 App 内完成'); return; }
                if (act === 'new-dm') {
                    var fl = getFollows();
                    if (!fl.length) { showXToast('还没有关注任何人，去个人主页关注别人再发私信'); return; }
                    openMenu(fl.map(function (h) {
                        return { label: nameOfHandle(h) + ' ' + h, fn: function () { go({ name: 'dm', tab: _view.tab, detailId: null, profileHandle: null, pfTab: 'posts', notifTab: 'all', dmHandle: h, quoteOf: null, searchQ: '' }); } };
                    }), e.clientX, e.clientY);
                    return;
                }
                if (act === 'grok-history') { showXToast(_grokMsgs.length ? '对话记录只存在本次打开期间' : '还没有 Grok 对话记录'); return; }
                if (act === 'grok-new') { _grokMsgs = []; try { app._refresh(); } catch (e2) {} return; }
                if (act === 'grok-close-intro') { _grokIntroOff = true; try { app._refresh(); } catch (e2) {} return; }
                if (act === 'grok-try') { showXToast('Grok 免费试用需在 X 官方 App 内开通'); return; }
                if (act === 'grok-card') {
                    var gk = t.getAttribute('data-k');
                    if (gk === 'link') showXToast('关联账号需在 X 官方 App 内完成');
                    else if (gk === 'video') showXToast('Grok 视频生成尚未接入本机');
                    else if (gk === 'image') showXToast('Grok 图片生成尚未接入本机');
                    else showXToast('Grok 图片编辑尚未接入本机');
                    return;
                }
                if (act === 'grok-attach') { showXToast('Grok 附件功能尚未接入本机'); return; }
                if (act === 'grok-fast') {
                    _grokFast = !_grokFast;
                    var lb = win.querySelector('#x-grok-fast-label');
                    if (lb) lb.textContent = _grokFast ? '快速' : '深度思考';
                    return;
                }
                if (act === 'grok-mic') { showXToast('语音输入尚未接入本机'); return; }
                if (act === 'grok-send') {
                    var gi = win.querySelector('#x-grok-input');
                    var gt = ((gi && gi.value) || '').trim();
                    if (!gt) return;
                    _grokMsgs.push({ from: 'me', text: gt.slice(0, 500) });
                    _grokMsgs.push({ from: 'ai', text: 'Grok 尚未接入本机，暂时答不了。如需使用 Grok，请在 X 官方 App 内打开。' });
                    try { app._refresh(); } catch (e2) {}
                    return;
                }
                if (act === 'compose') { _composeMedia = []; _composeText = ''; go({ name: 'compose', tab: _view.tab, detailId: null, profileHandle: null, pfTab: 'posts', notifTab: 'all', dmHandle: null, quoteOf: null, searchQ: '' }); return; }
                if (act === 'publish') { doPublish(); return; }
                if (act === 'open-post') {
                    var p = findPost(id);
                    if (p) { p.views = (p.views || 0) + 1; updatePost(p); }
                    go({ name: 'detail', tab: _view.tab, detailId: id, profileHandle: null, pfTab: 'posts', notifTab: 'all', dmHandle: null, quoteOf: null, searchQ: '' });
                    return;
                }
                if (act === 'open-profile') { e.stopPropagation(); go({ name: 'profile', tab: _view.tab, detailId: null, profileHandle: handle, pfTab: 'posts', notifTab: 'all', dmHandle: null, quoteOf: null, searchQ: '' }); return; }
                if (act === 'like') { e.stopPropagation(); doLike(id); return; }
                if (act === 'repost') { e.stopPropagation(); doRepostMenu(id, e); return; }
                if (act === 'bookmark') {
                    e.stopPropagation();
                    var bp = findPost(id); if (!bp) return;
                    bp.bookmarked = !bp.bookmarked;
                    bp.bookmarks = Math.max(0, (bp.bookmarks || 0) + (bp.bookmarked ? 1 : -1));
                    updatePost(bp);
                    try { app._refresh(); } catch (e2) {}
                    return;
                }
                if (act === 'reply') { e.stopPropagation(); go({ name: 'detail', tab: _view.tab, detailId: id, profileHandle: null, pfTab: 'posts', notifTab: 'all', dmHandle: null, quoteOf: null, searchQ: '' }); setTimeout(function () { var inp = win.querySelector('#x-reply-input'); if (inp) inp.focus(); }, 60); return; }
                if (act === 'reply-focus') { var ri = win.querySelector('#x-reply-input'); if (ri) ri.focus(); return; }
                if (act === 'views') { e.stopPropagation(); return; }
                if (act === 'share') {
                    e.stopPropagation();
                    var sp = findPost(id);
                    try { if (sp && navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(sp.text); } catch (e2) {}
                    return;
                }
                if (act === 'more') { e.stopPropagation(); doMoreMenu(id, e); return; }
                if (act === 'send-reply') { doReply(id, win.querySelector('#x-reply-input')); return; }
                if (act === 'follow') {
                    var f = getFollows();
                    var i = f.indexOf(handle);
                    if (i === -1) f.push(handle); else f.splice(i, 1);
                    saveFollows(f);
                    try { app._refresh(); } catch (e2) {}
                    return;
                }
                if (act === 'unblock') {
                    saveBlocked(getBlocked().filter(function (h) { return h !== handle; }));
                    try { app._refresh(); } catch (e2) {}
                    return;
                }
                if (act === 'dm') { go({ name: 'dm', tab: _view.tab, detailId: null, profileHandle: null, pfTab: 'posts', notifTab: 'all', dmHandle: handle, quoteOf: null, searchQ: '' }); return; }
                if (act === 'open-dm') {
                    var _th = getDMs();
                    _th.forEach(function (x) { if (x.handle === handle) x.unread = false; });
                    saveDMs(_th);
                    go({ name: 'dm', tab: _view.tab, detailId: null, profileHandle: null, pfTab: 'posts', notifTab: 'all', dmHandle: handle, quoteOf: null, searchQ: '' }); return;
                }
                if (act === 'send-dm') { doSendDM(handle, win.querySelector('#x-dm-input')); return; }
                if (act === 'pf-tab') { _view.pfTab = t.getAttribute('data-tab'); try { app._refresh(); } catch (e2) {} return; }
                if (act === 'notif-tab') { _view.notifTab = t.getAttribute('data-tab'); try { app._refresh(); } catch (e2) {} return; }
                if (act === 'notif-open') {
                    var ns = getNotifs();
                    ns.forEach(function (n) { if (n.id === id) n.read = true; });
                    try { store.set(NOTIFS_KEY, ns); } catch (e2) {}
                    var nn = null;
                    ns.forEach(function (n) { if (n.id === id) nn = n; });
                    if (nn && nn.postId) go({ name: 'detail', tab: _view.tab, detailId: nn.postId, profileHandle: null, pfTab: 'posts', notifTab: 'all', dmHandle: null, quoteOf: null, searchQ: '' });
                    else { try { app._refresh(); } catch (e2) {} }
                    return;
                }
                if (act === 'trend') { _view.searchQ = t.getAttribute('data-q') || ''; try { app._refresh(); } catch (e2) {} return; }
                if (act === 'add-media') { var fi = win.querySelector('#x-media-input'); if (fi) fi.click(); return; }
                if (act === 'rm-media') { var idx = Number(t.getAttribute('data-i')); if (!isNaN(idx)) _composeMedia.splice(idx, 1); try { app._refresh(); } catch (e2) {} return; }
                if (act === 'audience') { return; }
                if (act === 'edit-profile') { go({ name: 'editprofile', tab: _view.tab, detailId: null, profileHandle: null, pfTab: 'posts', notifTab: 'all', dmHandle: null, quoteOf: null, searchQ: '' }); return; }
                if (act === 'save-profile') {
                    var nm2 = ((win.querySelector('#x-pf-name') || {}).value || '').trim() || 'Hui Liu';
                    var hd2 = ((win.querySelector('#x-pf-handle') || {}).value || '').trim() || '@LiuHui21531';
                    if (hd2[0] !== '@') hd2 = '@' + hd2;
                    var bio2 = ((win.querySelector('#x-pf-bio') || {}).value || '').trim();
                    var oldHandle = myHandle();
                    var prof = getProfile();
                    prof.name = nm2.slice(0, 20); prof.handle = hd2.slice(0, 20); prof.bio = bio2.slice(0, 80);
                    if (!prof.createdAt) prof.createdAt = Date.now();
                    saveProfile(prof);
                    /* 改 handle 后，旧 handle 发的帖子一并改过来（都是机主自己的帖子）。 */
                    if (oldHandle !== prof.handle) {
                        var ps2 = getPosts();
                        ps2.forEach(function (pp) { if (pp.handle === oldHandle) { pp.handle = prof.handle; pp.author = prof.name; } (pp.comments || []).forEach(function (cc) { if ((cc.handle || ('@' + cc.author)) === oldHandle) { cc.handle = prof.handle; cc.author = prof.name; } }); });
                        savePosts(ps2);
                    }
                    back();
                    return;
                }
            });
            body.addEventListener('keydown', function (e) {
                if (e.key === 'Enter' && e.target && e.target.id === 'x-reply-input') { var b = body.querySelector('[data-x="send-reply"]'); if (b) b.click(); }
                if (e.key === 'Enter' && e.target && e.target.id === 'x-dm-input') { var b2 = body.querySelector('[data-x="send-dm"]'); if (b2) b2.click(); }
                if (e.key === 'Enter' && e.target && e.target.id === 'x-search-input') { _view.searchQ = e.target.value || ''; try { app._refresh(); } catch (e2) {} }
                if (e.key === 'Enter' && e.target && e.target.id === 'x-dm-search-input') { _dmSearch = e.target.value || ''; try { app._refresh(); } catch (e2) {} }
            });
        }
        /* 发帖器：字数环 + 自动增高（每次重渲染后重新接线，节点是新的，不会重绑）。
           输入时只更新字数环 / 计数 / 发布按钮，不整页重渲染（否则每敲一字就丢焦点、手机键盘会闪）。 */
        var ta = win.querySelector('#x-compose-text');
        if (ta) {
            var syncTa = function () {
                _composeText = ta.value || '';
                ta.style.height = 'auto';
                ta.style.height = Math.min(320, ta.scrollHeight) + 'px';
                var len = _composeText.length;
                var over = len > 280;
                var frac = Math.min(1, len / 280);
                var C = 2 * Math.PI * 11;
                var fg = win.querySelector('.x-ring-fg');
                if (fg) fg.setAttribute('stroke-dashoffset', (C * (1 - frac)).toFixed(1));
                var ring = win.querySelector('.x-ring');
                if (ring) ring.classList.toggle('over', over);
                var num = win.querySelector('.x-ring-num');
                if (num) { num.textContent = over ? (len - 280) : (280 - len); num.classList.toggle('over', over); }
                var pub = win.querySelector('[data-x="publish"]');
                if (pub) pub.disabled = !len || over;
            };
            ta.addEventListener('input', syncTa);
            ta.addEventListener('focus', function () { ta.style.height = 'auto'; ta.style.height = Math.min(320, ta.scrollHeight) + 'px'; });
        }
        var fi = win.querySelector('#x-media-input');
        if (fi) {
            fi.addEventListener('change', function () {
                var files = Array.prototype.slice.call(fi.files || []).slice(0, 4 - _composeMedia.length);
                if (!files.length) return;
                var pending = files.length;
                files.forEach(function (f) {
                    downscaleImage(f, function (dataUrl) {
                        if (dataUrl) _composeMedia.push(dataUrl);
                        if (--pending === 0) { try { app._refresh(); } catch (e) {} }
                    });
                });
                fi.value = '';
            });
        }
        var si = win.querySelector('#x-search-input');
        if (si) {
            si.addEventListener('input', function () { _view.searchQ = si.value || ''; });
            si.addEventListener('change', function () { try { app._refresh(); } catch (e) {} });
        }
        var dsi = win.querySelector('#x-dm-search-input');
        if (dsi) {
            dsi.addEventListener('input', function () { _dmSearch = dsi.value || ''; });
            dsi.addEventListener('change', function () { try { app._refresh(); } catch (e) {} });
        }
        /* Grok 输入框：有字时麦克风变发送键（真机行为），Enter 发送。 */
        var gi2 = win.querySelector('#x-grok-input');
        if (gi2) {
            var syncGrok = function () {
                var has = (gi2.value || '').trim().length > 0;
                var mic = win.querySelector('#x-grok-mic');
                var snd = win.querySelector('#x-grok-send');
                if (mic) mic.style.display = has ? 'none' : '';
                if (snd) snd.style.display = has ? '' : 'none';
            };
            gi2.addEventListener('input', syncGrok);
            gi2.addEventListener('keydown', function (ev) {
                if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); var sb = win.querySelector('#x-grok-send'); if (sb) sb.click(); }
            });
            syncGrok();
        }
        /* 详情页打开时浏览量已在 open-post 里 +1；这里不再重复加。 */
    };
    app = gdApp('x', 'X', '', '', renderBody, bindBody);
    GD.xApp = app;
    try { if (typeof AppManager !== 'undefined') AppManager.register('x', app); } catch (e) {}
})();



/* ══════════ 9. 音乐 · 3D 钢琴八音盒 GROUP-PIANO（接替银灰余音） ══════════
   唯一播放实现是 window.GroupPiano（js/85）：WebAudio 合成钢琴音 + 3D 八音盒，
   不再走网易云外链（旧三首链接全是 302→404 死链，已随银灰余音一起删掉）。
   结构（iOS 音乐 app 式）：先歌单列表，点歌或点底部迷你播放器展开 3D 钢琴
   正在播放页；播放时琴键动、音符飘、黑胶转，暂停就静下来。
   留着：三歌单 + 改名编辑、一起听 duet、本地曲目、char 跟节拍动。
   歌单编辑只改名：曲子是手机里合成的，不用链接，URL 输入框已随旧播放器删掉。
   一起听 / 本地曲目：点播放时按名字对上三首合成曲之一就弹那首，对不上就
   明说「还没有琴谱，手机里弹不了」，不编假播放。 */
(function () {
    var KEY = 'phone_music_list_v1';
    var loadCustom = function () { var a = store.get(KEY, []); return Array.isArray(a) ? a : []; };
    var localTracks = function () {
        var out = [];
        var wx = wxStore();
        try {
            (wx && Array.isArray(wx.sessions) ? wx.sessions : []).forEach(function (s) {
                (s.messages || []).forEach(function (m) {
                    if (m && m.type === 'music' && m.title) out.push({ id: 'wx-' + m.title, title: m.title, artist: m.artist || '', source: '微信音乐分享', base: 392 });
                });
            });
        } catch (e) {}
        loadCustom().forEach(function (t) { out.push({ id: t.id, title: t.title, artist: t.artist || '', source: '本地曲目', base: t.base || 392 }); });
        var seen = {}; return out.filter(function (t) { var k = t.title + '|' + t.artist; if (seen[k]) return false; seen[k] = 1; return true; });
    };
    GD.localTracks = localTracks;
    var PLAY_SVG = '<svg class="piano-play-icon" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l12-7.5Z"/></svg>';
    var PAUSE_SVG = '<svg class="piano-pause-icon" viewBox="0 0 24 24" fill="currentColor"><path d="M6 4h4v16H6zm8 0h4v16h-4Z"/></svg>';
    var renderBody = function () {
        if (!window.GroupFIX11) return '<div class="gd-empty">音乐播放器模块未加载，请重启手机再试。</div>';
        var piano = window.GroupFIX11;
        var st = piano.getState();
        var tracks = piano.getTracks();
        var nowCls = (window.GroupPiano && GroupPiano.isNowOpen && GroupPiano.isNowOpen()) ? ' piano-show-now' : '';
        var html = '<section class="piano-shell' + nowCls + '" aria-label="钢琴八音盒">';
        /* ── 正在播放页：3D 舞台 + 曲名 + 进度 + 弹奏 / 巡航 / 播放 / 暂停 ── */
        html += '<div class="piano-now" aria-label="正在播放">';
        html += '<div class="piano-now-head"><button type="button" class="piano-back" data-piano-act="close" aria-label="回歌单">‹ 歌单</button><span class="piano-now-cap">正在播放</span><span class="piano-now-cap-sub">HOURS OF FUN</span></div>';
        html += '<div class="piano-stage"><div class="piano-stage-hint">钢琴正在搬进来…</div></div>';
        html += '<div class="piano-now-meta"><p class="piano-now-title">' + esc(st.title || '曲目 01') + '</p><p class="piano-now-artist">' + esc(st.artist || '钢琴八音盒') + '</p></div>';
        html += '<div class="piano-prog-row"><time class="piano-time-cur">00:00</time><div class="piano-prog"><i class="piano-prog-fill"></i></div><time class="piano-time-dur">--:--</time></div>';
        html += '<div class="piano-controls piano-modes">';
        html += '<button type="button" class="piano-btn piano-btn-mode" data-piano-act="mode-play" aria-pressed="false" title="弹奏：点琴键就能弹">弹奏</button>';
        html += '<button type="button" class="piano-btn piano-btn-cruise" data-piano-act="cruise" aria-pressed="false" title="自动巡航：相机绕琴转">自动巡航</button>';
        html += '<button type="button" class="piano-btn piano-btn-duet" data-piano-act="duet" aria-pressed="false" title="共奏：桌宠坐上琴凳一起弹">共奏</button>';
        html += '</div>';
        html += '<div class="piano-controls">';
        html += '<button type="button" class="piano-btn piano-btn-prev" data-piano-act="prev" aria-label="上一首"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4h2v16H6zm12 1.5v13L9 12Z"/></svg></button>';
        html += '<button type="button" class="piano-btn piano-btn-play" data-piano-act="play" aria-label="播放或暂停">' + PLAY_SVG + PAUSE_SVG + '</button>';
        html += '<button type="button" class="piano-btn piano-btn-next" data-piano-act="next" aria-label="下一首"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M16 4h2v16h-2zM6 5.5v13l9-6.5Z"/></svg></button>';
        html += '<button type="button" class="piano-btn piano-btn-repeat" data-piano-act="repeat" aria-pressed="false" aria-label="单曲循环" title="当前：列表循环"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="m17 2 4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4m14-1v2a3 3 0 0 1-3 3H3"/></svg></button>';
        html += '</div>';
        html += '<div class="piano-vol"><span>音量</span><input class="piano-vol-range" type="range" min="0" max="100" step="1" value="' + Math.round(st.volume * 100) + '" aria-label="音量"><span class="piano-vol-val">' + Math.round(st.volume * 100) + '%</span></div>';
        html += '<p class="piano-status" role="status" aria-live="polite" hidden></p>';
        html += '<p class="piano-hint">弹奏模式下点琴键就能弹；打开共奏，桌宠会坐上琴凳一起弹；巡航是相机绕着琴转。</p>';
        html += '</div>';
        /* ── 歌单列表 ── */
        html += '<div class="piano-list">';
        html += '<div class="piano-list-head"><div><p class="piano-list-title">钢琴八音盒</p><p class="piano-list-sub">HOURS OF FUN · 会弹的钢琴，听得见的律动</p></div></div>';
        for (var ti = 0; ti < 3; ti++) {
            html += '<button type="button" class="piano-track" data-piano-track="' + ti + '" aria-pressed="' + String(ti === st.index) + '"><span class="piano-track-no">0' + (ti + 1) + '</span><span class="piano-track-meta"><span class="piano-track-name">' + esc(tracks[ti] ? tracks[ti].name : '') + '</span><span class="piano-track-sub">合成 · 八音盒</span></span><span class="piano-track-go">›</span></button>';
        }
        html += '<div class="piano-mini" data-piano-mini role="button" tabindex="0" aria-label="展开正在播放"><span class="piano-mini-keys" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span><span class="piano-mini-title">' + esc(st.title || '') + '</span><button type="button" class="piano-mini-toggle" data-piano-mini-toggle aria-label="播放或暂停">' + PLAY_SVG + PAUSE_SVG + '</button></div>';
        html += '<details class="piano-edit"><summary>编辑歌单 · 名字存在本机</summary><div class="piano-edit-rows">';
        for (var ei = 0; ei < 3; ei++) {
            html += '<label class="piano-edit-row"><span>0' + (ei + 1) + '</span><input data-piano-name="' + ei + '" value="' + esc(tracks[ei] ? tracks[ei].name : '') + '" placeholder="歌名" aria-label="第' + (ei + 1) + '首歌名"></label>';
        }
        html += '</div><div class="piano-edit-btns"><button type="button" class="piano-btn2" data-piano-act2="save-tracks">保存歌单</button>'
            + '<button type="button" class="piano-btn2 piano-btn2-ghost" data-piano-act2="reset-tracks">恢复默认三首</button></div>'
            + '<div class="piano-edit-hint">改完立即生效，重启手机还在。曲子是手机里合成的，不用填链接。</div></details>';
        html += (window.GroupN ? window.GroupN.duetSectionHTML() : '');
        var locals = localTracks();
        html += '<div class="piano-local"><div class="piano-local-title">本地曲目</div>';
        if (!locals.length) {
            html += '<div class="piano-local-empty">还没有本地曲目。微信聊天里分享过的音乐会出现在这里。</div>';
        } else {
            html += '<div class="piano-local-note">点播放时按名字对上三首合成曲就弹那首，对不上会直接告诉你弹不了，不会假装在放。</div>';
            locals.forEach(function (t) {
                html += '<div class="piano-local-row"><div style="width:34px;height:34px;border-radius:9px;background:#3a2417;display:flex;align-items:center;justify-content:center;font-size:16px;flex-shrink:0;">' + icSvg('music',16) + '</div>'
                    + '<div style="flex:1;min-width:0;"><div style="font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(t.title) + '</div>'
                    + '<div style="font-size:12px;color:#6e5a3a;">' + esc(t.artist || '未知歌手') + ' · ' + esc(t.source) + '</div></div>'
                    + '<button type="button" class="gd-btn" data-piano-act2="play-local" data-id="' + esc(t.id) + '" style="padding:8px 12px;font-size:13px;">' + icSvg('play',12) + ' 播放</button></div>';
            });
        }
        html += '</div>';
        html += '<div id="groupp-music-beat" class="groupp-beat"><span class="groupp-beat-char"><svg viewBox="0 0 60 80" xmlns="http://www.w3.org/2000/svg"><ellipse cx="30" cy="74" rx="14" ry="3" fill="rgba(0,0,0,0.18)"/><rect x="23" y="56" width="5" height="14" rx="2" fill="#4a4a4a"/><rect x="32" y="56" width="5" height="14" rx="2" fill="#4a4a4a"/><path d="M16 44 Q30 38 44 44 L46 60 Q30 64 14 60 Z" fill="#5b8def"/><circle cx="30" cy="28" r="17" fill="#ffe3c4"/><path d="M14 30 Q12 10 30 9 Q48 10 46 30 Q42 18 30 17 Q18 18 14 30 Z" fill="#5b3a1e"/><circle cx="24" cy="29" r="2.6" fill="#2b2b2b"/><circle cx="36" cy="29" r="2.6" fill="#2b2b2b"/><path d="M26 37 Q30 40 34 37" stroke="#c87a5a" stroke-width="2" fill="none" stroke-linecap="round"/></svg></span><span class="groupp-beat-meter"><i id="groupp-beat-fill"></i></span></div>';
        html += '</div>';
        html += '</section>';
        return html;
    };
    var app;
    var bindBody = function (win) {
        var root = win.querySelector('.piano-shell');
        if (root && window.GroupFIX11) { try { window.GroupFIX11.bind(root, win); } catch (e) {} }
        win.querySelectorAll('.piano-track').forEach(function (row) {
            row.onclick = function () {
                var piano = window.GroupFIX11;
                if (!piano) return;
                var ti = parseInt(row.getAttribute('data-piano-track') || '0', 10) || 0;
                piano.openNow();
                piano.select(ti, true);
            };
        });
        win.querySelectorAll('[data-piano-act2]').forEach(function (btn) {
            btn.onclick = function () {
                var act = btn.getAttribute('data-piano-act2');
                var piano = window.GroupFIX11;
                if (act === 'save-tracks') {
                    if (!piano) return;
                    var list = [0, 1, 2].map(function (i) {
                        var n = win.querySelector('[data-piano-name="' + i + '"]');
                        return { name: (n ? n.value : '').trim(), url: '' };
                    });
                    piano.setTracks(list);
                    app._refresh();
                } else if (act === 'reset-tracks') {
                    if (piano) piano.resetTracks();
                    app._refresh();
                } else if (act === 'play-local') {
                    var id = btn.getAttribute('data-id');
                    var t = localTracks().find(function (x) { return x.id === id; });
                    if (t && piano) piano.playCustom({ name: t.title, artist: t.artist || '', url: '', trackId: 'local-' + t.id });
                    /* 不 _refresh：playCustom 的诚实提示要留在界面上 */
                }
            };
        });
        win.querySelectorAll('[data-act]').forEach(function (btn) {
            btn.onclick = function () {
                var act = btn.getAttribute('data-act'); var id = btn.getAttribute('data-id');
                var piano = window.GroupFIX11;
                if (act === 'duet-add') {
                    if (window.GroupN && piano) { var st = piano.getState(); if (st.title) window.GroupN.duetAdd(st.title, st.artist || '', '我'); }
                    app._refresh();
                } else if (act === 'duet-play') {
                    var dt = (window.GroupN ? window.GroupN.duetLoad() : []).find(function (x) { return x.title === id; });
                    if (dt && piano) {
                        piano.playCustom({ name: dt.title, artist: dt.artist || '', url: '', trackId: 'duet-' + dt.title }).then(function (ok) {
                            if (ok && window.GroupN) { window.GroupN.duetRecord(dt.title); app._refresh(); }
                        });
                    }
                    /* 播不起来（无琴谱）时不刷新，保留提示；真播起来才记一条并刷新 */
                } else if (act === 'duet-del') { if (window.GroupN) window.GroupN.duetRemove(id); app._refresh(); }
            };
        });
    };
    app = gdApp('music', '音乐', '钢琴八音盒 · 合成演奏', '', renderBody, bindBody);
    GD.musicApp = app;
    try { if (typeof AppManager !== 'undefined') AppManager.register('music', app); } catch (e) {}
})();


/* ══════════ 10. 宠物市场 catos · phone_catos_v1 ══════════
   GROUP-DESKPET（建在 FIX-2 之上）：猫窝这只猫就是 3D 家 / 番茄钟 / 桌宠
   的同一只猫，不再是第二只。状态只存在共享宠物 otome_home_v1.pet 里，
   经 GroupW.catLoad/catTick/catSave 读写（3D 家那只猫的同一份数据）；
   phone_catos_v1 只作迁移备份：首次打开把旧数值并过去一次，之后不再写它。
   脸是 desksprite 像素猫（FIX-2 的 GroupFIX2.SKINS.cat，帧逐字照录；
   调色板由本组改成橘色，见 FIX2 CAT_PALETTE），画在 canvas 上；
   图片皮肤（五条猫猫 / 用户抠图）放同尺寸 <img>，见 drawFace；
   GroupFIX2 / GroupW 都不在时，用本文件内嵌的同一份猫帧副本
   （CAT_FALLBACK_ROWS / CAT_FALLBACK_PALETTE，逐字抄自 js/57
   SKINS.cat，desksprite cat.json，MIT）直接画，绝不用 emoji 脸。
   数值口径与旧猫窝一致：摸摸 心情+8/亲密度+3，喂食 饱食+25/亲密度+2，
   玩耍 心情+12/饱食-5/亲密度+2，全部免费（番茄钟的喂食/玩耍收金币是另一套，
   不动）；改名最多 20 字。衰减走共享猫的 catTick（饱食 -3/h、心情 -1/h、
   亲密度 -1/h，离线最多算 8 小时）；旧猫窝的 -4/-2 不封顶已不用。
   调试口径：GD.catosShared = { load, save, migrateOnce }（仅供测试/排障）。 */
(function () {
    var KEY = 'phone_catos_v1';
    var MERGED_FLAG = '_sharedMerged';
    var bubble = '';
    /* 屏幕菜单：三个圆钮改导航（左=上一个，右=下一个，中=确认），喂食/玩耍/摸摸收进屏幕菜单。
       _tamMenu 只放内存（不持久化），renderBody 按它画屏幕；app._refresh() 重渲染时它还在。
       效果口径不变：喂食 饱腹+25/亲密度+2，玩耍 心情+12/饱腹-5/亲密度+2，摸摸走 GroupW.catPat。 */
    var _tamMenu = null; /* null=宠物画面；{view:'menu',sel} 主菜单；{view:'feed-ing',sel} 选食材；{view:'feed-bowl',sel,ing} 选碗；{view:'rename'} 屏内改名（serve 端上桌页已退役，喂食成功直接回宠物画面、房间开演，见 tamDoFeed） */
    var _tamNameFlashUntil = 0; /* 屏里名字只闪一下：刚进主视图时记一个 2.6s 窗口，窗口内每次渲染都带名字（进视图常伴一次以上渲染，一次性标记会被第二遍渲染吃掉）；窗口外不渲染。 */
    var _tamNameRenameUntil = 0; /* 改名后同理，窗口 6s（留出手写名字的时间），随后名字淡出消失。卡带下面已有名字，不常驻。 */
    var _tamPrevCatosView = null; /* 上一次渲染的 catos 视图，用来判断是不是刚进主视图。 */
    var TAM_MENU_MAIN = ['喂食', '玩耍', '摸摸', '改名', '返回'];
    var TAM_MENU_ING = ['牛奶', '面包', '蛋糕', '取消'];
    var TAM_MENU_BOWL = ['陶瓷碗', '小鱼盘', '高脚杯', '取消'];
    var tamDoPat = function (d) {
        var done = false;
        try { if (window.GroupW && GroupW.catPat) { var r = GroupW.catPat(Date.now()); if (r && r.ok) { d = load(); done = true; } } } catch (e) {}
        if (!done) { d.affection = Math.min(100, d.affection + 3); d.mood = Math.min(100, d.mood + 8); save(d); }
        try { if (window.PetSfx && PetSfx.poke && PetSfx.poke() === 'angry' && window.PetHomeBook && PetHomeBook.markAngryToday) PetHomeBook.markAngryToday(); } catch (e) {}
        bubble = ['呼噜呼噜', '再摸摸嘛', '嘿嘿'][Math.floor(Math.random() * 3)];
        /* 房间在场时挂摸摸动画（手 + 压扁 + 爱心）：动画挂在 tamDoPat 内部，
           菜单摸摸和点按摸摸都经过这里，数值入口只有这一条，不分裂。 */
        try { if (window.TamRoom) TamRoom.pat(); } catch (e) {}
        return d;
    };
    var tamDoFeed = function (d, ing, bowl) {
        /* 饱腹 ≥98 不喂（Claude 的 PetConsole runAct 判 full）：只说吃不下啦，数值不动。
           回 false 告诉选碗分支别进端上桌（留在选碗页，气泡已经说了吃不下啦）；
           喂成了回 d（真值），分支照常回宠物画面、房间开演。 */
        if (d.satiety >= 98) { bubble = '吃不下啦'; return false; }
        d.satiety = Math.min(100, d.satiety + 25); d.affection = Math.min(100, d.affection + 2);
        save(d);
        if (window.TamRoom) {
            /* 房间在场：气泡先报菜名（serve 页的「微风奢华猫饭」搬过来），第 2 口时
               房间再换成 feed 文案；chew 的调度权交给房间 feed() 的 4 口，这里不排
               setTimeout——同一条时间线只留一个调度者。 */
            bubble = '「微风奢华猫饭」做好啦！';
            try { TamRoom.feed(ing, bowl); } catch (e) {}
        } else {
            bubble = ['好吃！', '咕噜咕噜～', '再来一碗！'][Math.floor(Math.random() * 3)];
            /* 房间不在场时的回退：仍播 4 声 chew，间隔 520ms（setTimeout 只排音效节奏，不对动画）。 */
            for (var i = 0; i < 4; i++) (function (k) { setTimeout(function () { try { if (window.PetSfx && PetSfx.chew) PetSfx.chew(); } catch (e) {} }, k * 520); })(i);
        }
        return d;
    };
    var tamDoPlay = function (d) { d.mood = Math.min(100, d.mood + 12); d.satiety = Math.max(0, d.satiety - 5); d.affection = Math.min(100, d.affection + 2); bubble = ['再来一次！', '抓到啦！', '嘿咻！'][Math.floor(Math.random() * 3)]; save(d); try { if (window.TamRoom) TamRoom.play(); } catch (e) {} return d; };
    var tamNav = function (act, win) {
        /* 动作进行中按任意圆钮：先取消房间动画再开菜单/回画面（和旧 serve 页
           “按任意钮回宠物画面”是同一个行为，只是提前结束的是动画不是文字页）。 */
        try { if (window.TamRoom && TamRoom.busy()) TamRoom.cancelAction(); } catch (e) {}
        if (!_tamMenu) { _tamMenu = { view: 'menu', sel: 0 }; try { app._refresh(); } catch (e) {} return; }
        /* 改名做到屏幕里（TINA 2026-11-29：机子下面的输入框 + 改名按钮拿掉）：
           菜单第 4 项“改名”进改名视图；输好名字按中间钮保存（写共享猫 + 按
           petSkin 记 custom name，书封面/屏幕名跟着走），左右钮回菜单不保存；
           空名字也回菜单（不保存、不清原名）。 */
        if (_tamMenu.view === 'rename') {
            var renamedName = '';
            if (act === 'nav-ok') {
                var inp = null;
                try { inp = (win || document).querySelector('#gd-tam-rename-input'); } catch (e) {}
                var nm = ((inp || {}).value || '').trim();
                if (nm) {
                    var d = load();
                    d.name = nm.slice(0, 20);
                    renamedName = d.name;
                    bubble = '我有新名字啦：' + d.name;
                    /* item 8c：改名记给当前这只宠物（按 petSkin 分开存），换宠物不串名；d.name 照旧写共享猫。 */
                    try { if (window.GroupPET && GroupPET.setPetCustomName) GroupPET.setPetCustomName(d.name); } catch (e) {}
                    save(d);
                    _tamMenu = null;
                    _tamNameRenameUntil = Date.now() + 6000; /* 改名后新名字在屏里写一遍再淡出（手写进 #gd-cat-name-text）。 */
                } else { _tamMenu = { view: 'menu', sel: 3 }; }
            } else { _tamMenu = { view: 'menu', sel: 3 }; }
            try { app._refresh(); } catch (e) {}
            /* GROUP-HANDWRITE：改名后新名字在屏幕上自己写一遍（与旧的机下改名一致）。 */
            if (renamedName) {
                try {
                    var nameEl = (win || document).querySelector('#gd-cat-name-text');
                    if (nameEl && window.GroupHandwrite) GroupHandwrite.write(nameEl, renamedName);
                } catch (e) {}
            }
            return;
        }
        var items = _tamMenu.view === 'menu' ? TAM_MENU_MAIN : (_tamMenu.view === 'feed-ing' ? TAM_MENU_ING : TAM_MENU_BOWL);
        if (act === 'nav-prev') { _tamMenu.sel = (_tamMenu.sel + items.length - 1) % items.length; }
        else if (act === 'nav-next') { _tamMenu.sel = (_tamMenu.sel + 1) % items.length; }
        else {
            var choice = items[_tamMenu.sel];
            if (_tamMenu.view === 'menu') {
                if (choice === '喂食') _tamMenu = { view: 'feed-ing', sel: 0 };
                else if (choice === '玩耍') { tamDoPlay(load()); _tamMenu = null; }
                else if (choice === '摸摸') { tamDoPat(load()); _tamMenu = null; }
                else if (choice === '改名') _tamMenu = { view: 'rename', sel: 0 };
                else _tamMenu = null;
            } else if (_tamMenu.view === 'feed-ing') {
                if (choice === '取消') _tamMenu = null;
                else _tamMenu = { view: 'feed-bowl', sel: 0, ing: choice };
            } else if (_tamMenu.view === 'feed-bowl') {
                if (choice === '取消') _tamMenu = null;
                else if (tamDoFeed(load(), _tamMenu.ing, choice)) _tamMenu = null; /* 喂成直接回宠物画面，房间开演（serve 页已退役）；拦截时 tamDoFeed 回 false，留在选碗页，气泡已说“吃不下啦”。 */
            }
        }
        try { app._refresh(); } catch (e) {}
    };
    var _catosView = 'room'; /* item 8：一页一个功能——main 拓麻歌子主视图 / mypet 设置子页；外部入口 GD.catosOpenTab 改它。领养子页已退役（TamCart 卡架接管），'adopt' 入口改开卡架。领养/设置两段式页签已删（内容全叠在一页上滚动是本项要改的毛病）。 */
    /* 共享猫读/写：优先走 GroupW（与 3D 家/番茄钟同一份 otome_home_v1.pet） */
    var sharedLoad = function () {
        try { if (window.GroupW && GroupW.catLoad) return GroupW.catLoad(); } catch (e) {}
        return null;
    };
    var sharedSave = function (cat, options) {
        try { if (window.GroupW && GroupW.catSave) return GroupW.catSave(cat, options); } catch (e) {}
        return false;
    };
    /* 旧猫窝数据一次性并入共享猫：共享猫已存在时只取亲密度最大值（其余数值以
       共享猫为准）；没有共享猫时按旧数值收养一只。phone_catos_v1 原样保留作备份。 */
    var migrateOnce = function () {
        try {
            var legacy = store.get(KEY, null);
            if (!legacy || typeof legacy !== 'object') return;
            var shared = sharedLoad();
            if (shared) {
                if (!legacy[MERGED_FLAG]) {
                    var b = Math.max(shared.bond || 0, legacy.affection || 0);
                    if (b !== (shared.bond || 0)) { shared.bond = b; sharedSave(shared); }
                    legacy[MERGED_FLAG] = true;
                    try { store.set(KEY, legacy); } catch (e) {}
                }
                return;
            }
            /* 共享猫缺失：按本机猫数值重建（哪怕之前某次失败已把 flag 打上，也视为未迁移、重试；flag 只在 catSave 成功并经 sharedLoad 复核后才打）。 */
            if (window.GroupW && GroupW.catSave && GroupW.catTick) {
                var now = Date.now();
                var fresh = { name: (legacy.name || '阿橘'), satiety: (legacy.satiety == null ? 70 : legacy.satiety), mood: (legacy.mood == null ? 70 : legacy.mood), bond: (legacy.affection || 0), energy: 60, coins: 0, xp: 0, level: 1, owned: [], equipped: {}, sleeping: false, adoptedAt: now, lastTick: (legacy.lastSeen || now) };
                try { var ticked = GroupW.catTick(fresh, now); if (ticked) fresh = ticked; } catch (e) {}
                GroupW.catSave(fresh);
                if (sharedLoad()) { legacy[MERGED_FLAG] = true; try { store.set(KEY, legacy); } catch (e) {} }
            }
        } catch (e) {}
    };
    /* 读猫：共享猫优先（读时跑一次共享衰减）；GroupW 不在时退回旧的本机逻辑 */
    var load = function () {
        migrateOnce();
        var c = sharedLoad();
        if (c) {
            try { var t = GroupW.catTick(c, Date.now()); if (t) { c = t; sharedSave(c, { passive: true }); } } catch (e) {}
            return { name: (c.name || '阿橘'), satiety: (c.satiety == null ? 70 : c.satiety), mood: (c.mood == null ? 70 : c.mood), affection: (c.bond || 0), energy: (c.energy == null ? 60 : c.energy), sleeping: !!c.sleeping };
        }
        var d = store.get(KEY, null);
        if (!d || typeof d !== 'object') d = { name: '阿橘', satiety: 70, mood: 70, affection: 0, lastSeen: Date.now() };
        var hours = Math.max(0, (Date.now() - (d.lastSeen || Date.now())) / 3600e3);
        d.satiety = Math.max(0, Math.round((d.satiety == null ? 70 : d.satiety) - hours * 4));
        d.mood = Math.max(0, Math.round((d.mood == null ? 70 : d.mood) - hours * 2));
        d.lastSeen = Date.now();
        return d;
    };
    var save = function (d) {
        var c = sharedLoad();
        if (c) {
            c.name = d.name; c.satiety = d.satiety; c.mood = d.mood; c.bond = d.affection;
            c.lastTick = Date.now();
            sharedSave(c);
            return;
        }
        d.lastSeen = Date.now(); store.set(KEY, d);
    };
    /* C-轻-5（F2）回落像素猫：帧与调色板逐字抄自 js/57 GroupFIX2 SKINS.cat
       （desksprite cat.json，MIT；橘色调色板是 GROUP-DESKPET 的改色）。
       只在 GroupW / GroupFIX2 都画不出来时用，不画任何新像素。 */
    var CAT_FALLBACK_ROWS = [
        '.B.........B.',
        'BB.........BB',
        'BBBbBBBBBbBBB',
        '.BBBNgGgNBBB.',
        '.BBBggPggBBB.',
        '.BBBBBBBbBBB.',
        '.BWWWBBBBBB..',
        '.BWWWbBBBBB..',
        '.BBBBBBBBBB..',
        '..BBBBBBBB...',
        '..BBBBBBBB...',
        '..BB....BB...',
        '..BB....BB...'
    ];
    var CAT_FALLBACK_PALETTE = { '.': null, B: '#D97B29', b: '#E89B4A', G: '#F2A950', g: '#F7BE78', W: '#FFF3E0', P: '#FF9EAD', N: '#3A2A1E' };
    var paintRows = function (cv, rows, pal, w, h) {
        if (!cv) return false;
        try {
            cv.width = w; cv.height = h;
            var ctx = cv.getContext('2d'); if (!ctx) return false;
            ctx.clearRect(0, 0, w, h);
            for (var y = 0; y < rows.length && y < h; y++) {
                var row = rows[y];
                for (var x = 0; x < row.length && x < w; x++) {
                    var col = pal[row.charAt(x)];
                    if (col) { ctx.fillStyle = col; ctx.fillRect(x, y, 1, 1); }
                }
            }
            return true;
        } catch (e) { return false; }
    };
    var drawFace = function (win) {
        try {
            var cv = win.querySelector('#gd-cat-canvas');
            var im = win.querySelector('#gd-cat-img');
            if (!cv) return;
            var prefs = {};
            try { prefs = JSON.parse(localStorage.getItem('phone_ui_prefs_v1') || '{}') || {}; } catch (e) {}
            /* 像素脸（原有逻辑，原样抽出）：图片皮肤加载失败时也走这里回落。 */
            var paintPixel = function () {
                /* 夜里睡觉的闭眼：画 idle 行之前先做行变换（TamGolden103.sleepRows，
                   眼位按 js/57 各帧核实过；校验不通过原样返回，不改帧）。图片皮肤
                   走 <img> 分支，像素改不了，只靠躺下 + Z + 暗屏表达睡觉。 */
                var _tamSleep = !!(window.TamGolden103 && TamGolden103.isNight(new Date()));
                var _rowsFor = function (rows, k) { return (_tamSleep && window.TamGolden103 && TamGolden103.sleepRows) ? TamGolden103.sleepRows(rows, k) : rows; };
                var ok = false;
                /* GROUP-PET-MERGE：状态卡的脸就是当前领养的模型（不是永远橘猫）；
                   没领养过（petSkin 缺省 / default）仍是橘猫。 */
                try {
                    var sk = (window.GroupFIX2 && window.GroupFIX2.SKINS) || null;
                    var key = 'cat';
                    if (prefs.petSkin && prefs.petSkin !== 'default' && prefs.petSkin !== 'cutout'
                        && window.GroupFIX2 && GroupFIX2.skinKeyForPetSkin) key = GroupFIX2.skinKeyForPetSkin(prefs.petSkin);
                    if (sk && sk[key] && sk[key].frames && sk[key].frames.idle) {
                        ok = paintRows(cv, _rowsFor(sk[key].frames.idle, key), sk[key].palette || CAT_FALLBACK_PALETTE, sk[key].w, sk[key].h);
                        if (ok) {
                            var nm = '';
                            try { if (window.GroupPET && GroupPET.MARKET) GroupPET.MARKET.forEach(function (m) { if (m.skin === prefs.petSkin) nm = m.name; }); } catch (e) {}
                            cv.setAttribute('aria-label', nm || '桌宠');
                        }
                    }
                } catch (e) {}
                if (!ok) {
                    try { ok = !!(window.GroupW && GroupW.drawPixelCat && GroupW.drawPixelCat(cv, 'idle')); } catch (e) {}
                }
                if (!ok) {
                    try {
                        var sk2 = (window.GroupFIX2 && window.GroupFIX2.SKINS && window.GroupFIX2.SKINS.cat) || null;
                        if (sk2 && sk2.frames && sk2.frames.idle) ok = paintRows(cv, _rowsFor(sk2.frames.idle, 'cat'), sk2.palette || CAT_FALLBACK_PALETTE, sk2.w, sk2.h);
                    } catch (e) {}
                }
                if (!ok) ok = paintRows(cv, _rowsFor(CAT_FALLBACK_ROWS, 'cat'), CAT_FALLBACK_PALETTE, 13, 13);
                /* canvas 画不出来（例如无 2d 上下文）也不回落 emoji 脸，只显示一行诚实说明。 */
                if (!ok) { var em = win.querySelector('#gd-cat-face-missing'); if (em) em.style.display = ''; }
                return ok;
            };
            /* GROUP-PET-MERGE：图片皮肤分支——MARKET 项带 img（五条猫猫）或用户
               抠图（cutout，localStorage data-URL，走 GroupW.petCutoutImg 的读法）
               时放同尺寸 <img>，藏 canvas；没有图才走像素逻辑。 */
            var src = '';
            var faceName = '';
            try {
                if (window.GroupPET && GroupPET.MARKET) GroupPET.MARKET.forEach(function (m) {
                    if (m.skin === prefs.petSkin && m.img) { src = m.img; faceName = m.name; }
                });
            } catch (e) {}
            if (!src && prefs.petSkin === 'cutout') {
                try { if (window.GroupW && GroupW.petCutoutImg) src = GroupW.petCutoutImg() || ''; } catch (e) {}
            }
            if (src && im) {
                im.onerror = function () { try { im.style.display = 'none'; cv.style.display = ''; } catch (e) {} paintPixel(); };
                im.setAttribute('aria-label', faceName || '宠物');
                im.src = src;
                im.style.display = '';
                cv.style.display = 'none';
                return;
            }
            if (im) im.style.display = 'none';
            cv.style.display = '';
            paintPixel();
        } catch (e) {}
    };
    /* 房间行为层（js/88 TamRoom）的两个出口——闭包里的 paintRows / bubble /
       tamDoPat，js/88 直接调不到，复制一份是重复逻辑（同一职责只有一个入口），
       所以由这里导出，js/88 只调： */
    /* GD.catosPetSpriteCanvas(skin)：当前皮肤的离屏 canvas 集 {idle, walkA, walkB,
       blink, sleep}（像素皮肤；blink/sleep 用 TamGolden103.sleepRows 把 idle 的眼
       睛改成闭眼合成，画法和 drawFace 的夜里闭眼同一支；图片皮肤返回 null，
       房间自己读 MARKET 的 img）。 */
    GD.catosPetSpriteCanvas = function (skinId) {
        try {
            var prefs = {};
            try { prefs = JSON.parse(localStorage.getItem('phone_ui_prefs_v1') || '{}') || {}; } catch (e) {}
            var skin = skinId || prefs.petSkin || 'cat';
            var imgSrc = '';
            try { if (window.GroupPET && GroupPET.MARKET) GroupPET.MARKET.forEach(function (m) { if (m.skin === skin && m.img) imgSrc = m.img; }); } catch (e) {}
            if (imgSrc || skin === 'cutout') return null;
            var sk = (window.GroupFIX2 && window.GroupFIX2.SKINS) || null;
            var key = 'cat';
            if (skin && skin !== 'default' && window.GroupFIX2 && GroupFIX2.skinKeyForPetSkin) key = GroupFIX2.skinKeyForPetSkin(skin);
            if (!sk || !sk[key] || !sk[key].frames || !sk[key].frames.idle) return null;
            var pal = sk[key].palette || CAT_FALLBACK_PALETTE;
            var mk = function (rows) { var cv = document.createElement('canvas'); return paintRows(cv, rows, pal, sk[key].w, sk[key].h) ? cv : null; };
            var idle = sk[key].frames.idle;
            var closed = (window.TamGolden103 && TamGolden103.sleepRows) ? TamGolden103.sleepRows(idle, key) : idle;
            var walk = sk[key].frames.walk || [idle, idle];
            var set = { idle: mk(idle), walkA: mk(walk[0]), walkB: mk(walk[1]), blink: mk(closed), sleep: mk(closed), w: sk[key].w, h: sk[key].h };
            if (!set.idle) return null;
            return set;
        } catch (e) { return null; }
    };
    /* GD.catosSay(text, ms)：房间闲聊写气泡的唯一口子——写 bubble + 刷新；
       ms 后只清自己那句（bubble 已被别的气泡顶掉就不管）；菜单开着时
       （尤其改名输入框有焦点）不刷新，免得重渲染吃掉输入。 */
    GD.catosSay = function (text, ms) {
        bubble = String(text == null ? '' : text);
        if (_tamMenu) return;
        try { app._refresh(); } catch (e) {}
        var t = bubble, m = ms || 1800;
        setTimeout(function () {
            if (bubble !== t) return;
            bubble = '';
            if (_tamMenu) return;
            try { app._refresh(); } catch (e) {}
        }, m);
    };
    /* GD.catosPat()：点宠物直接摸的数值入口——就是 tamDoPat（闭包内函数，
       js/88 的点按监听调不到），点按处不写任何数值，怒气计数不分裂。 */
    GD.catosPat = function () {
        var d = tamDoPat(load());
        try { app._refresh(); } catch (e) {}
        return d;
    };
    /* 屏幕内容：宠物画面或菜单画面（_tamMenu）。菜单样式走机身粉色；当前项淡粉底 + ▶。 */
    var tamScreenInner = function (displayName, status, d, coins) {
        if (!_tamMenu) {
            /* 屏里名字只闪一下就消失（卡带下面已有名字）：进视图/改名后的时间窗口内才渲染，
               动画走完收到 max-height:0 + visibility:hidden，不留空位；窗口外不渲染。 */
            /* 黄金时刻 #103 + 夜里睡觉：夜里（22:00–06:00，与桌宠同一窗口）
               宠物睡觉——状态行改文案，气泡不出现（睡着了不说话）；闭眼画在
               drawFace 的行变换里，躺下 + Z 由 .tam103-sleeping 的 CSS 做。
               data-tam103-day-status 存白天文案，tick 翻回白天时恢复用。
               睡觉的显示口径只有一个归属：js/88 TamRoom 的 OR 规则（时钟夜里 ||
               共享猫 sleeping）。房间在场时问它（走回床上期间它报 going，文案写
               “回床睡觉…”）；房间不在场时退回纯时钟（旧宠物块没有走路过程，
               睡着就是立刻躺下）。 */
            var _tamSleepState = null;
            try { if (window.TamRoom && TamRoom.sleepState) _tamSleepState = TamRoom.sleepState(); } catch (e) {}
            var _tamSleeping = _tamSleepState ? _tamSleepState.sleeping : !!(window.TamGolden103 && TamGolden103.isNight(new Date()));
            var _tamSleepSettled = _tamSleepState ? _tamSleepState.settled : _tamSleeping;
            var _nameMode = (Date.now() < _tamNameRenameUntil) ? 'rename' : ((Date.now() < _tamNameFlashUntil) ? 'flash' : null);
            var _nameHtml = _nameMode ? '<div id="gd-cat-name-text" style="font-size:17px;font-weight:600;margin-top:4px;max-height:24px;overflow:hidden;animation:' + (_nameMode === 'rename' ? 'gdTamNameRename 5.5s ease forwards' : 'gdTamNameFlash 2.8s ease forwards') + ';">' + esc(displayName) + '</div>' : '';
            /* 状态条进屏幕顶上：饱腹/心情/亲密度三条细条 + 右上角金币（照视频里屏幕顶部三状态条）；宠物在剩余空间里居中。 */
            var barRow = function (label, pct, color) {
                return '<div style="display:flex;align-items:center;gap:4px;height:11px;"><span style="font-size:10px;line-height:11px;color:#9a958f;width:32px;flex:none;text-align:left;">' + label + '</span><span style="flex:1;height:5px;background:rgba(120,70,80,.12);border-radius:2px;overflow:hidden;display:block;"><i style="display:block;height:100%;width:' + Math.max(0, Math.min(100, pct)) + '%;background:' + color + ';border-radius:2px;"></i></span></div>';
            };
            var statusTop = '<div style="display:flex;align-items:center;gap:8px;width:100%;margin-bottom:4px;">'
                + '<div style="flex:1;display:flex;flex-direction:column;gap:2px;">'
                + barRow('饱腹', d.satiety, '#e8a04c')
                + barRow('心情', d.mood, '#e78fb3')
                + barRow('亲密度', d.affection, '#9db98a')
                + '</div>'
                + '<div style="flex:none;display:flex;align-items:center;gap:3px;"><svg viewBox="0 0 24 24" style="width:15px;height:15px;display:block;" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#f7c948" stroke="#d99a00" stroke-width="1.5"/><circle cx="12" cy="12" r="6" fill="none" stroke="#d99a00" stroke-width="1.2"/></svg><span style="font-size:13px;font-weight:700;color:#8a6d1f;">' + coins + '</span></div>'
                + '</div>';
            /* 房间在场时宠物区不渲染旧的静态 .tam103-pet，改放一个占位（房间画布
               的挂载点，定位在 js/88 自注 CSS 里：absolute inset:0 z-index:-1，
               画布盖在状态条/气泡下面）；房间不在场时渲染旧宠物块（回退）。 */
            var _roomHtml = window.TamRoom ? '<div id="gd-tam-room"></div>' : '';
            var _petHtml = window.TamRoom ? '' : '<div class="tam103-pet" id="gd-tam-pet" style="position:relative;">'
                + '<div class="tam103-cast" aria-hidden="true"></div>'
                + '<canvas id="gd-cat-canvas" width="13" height="13" style="width:72px;height:72px;image-rendering:pixelated;margin:0 auto;display:block;" aria-label="橘猫"></canvas>'
                + '<img id="gd-cat-img" alt="" style="width:72px;height:72px;object-fit:contain;margin:0 auto;display:none;background:transparent;">'
                + '</div>';
            return '<div style="display:flex;flex-direction:column;height:100%;position:relative;z-index:1;">' + _roomHtml + statusTop
                + '<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;">'
                + _petHtml
                + '<div id="gd-cat-face-missing" style="display:none;font-size:12px;color:#5f6b7a;margin-top:8px;">猫的图片暂时画不出来，饱腹 / 心情 / 亲密度数字仍是真的。</div>'
                + _nameHtml
                /* 气泡出现时问候行让位（两者都是宠物在说话，只留一个，屏幕定高才装得下）。夜里睡着了不说话，气泡不出现，状态行改睡着文案（走回床上期间写“回床睡觉…”，躺下后写“睡着了”）。 */
                + ((!bubble || _tamSleeping) ? '<div id="gd-tam-status-line" data-tam103-day-status="' + esc(status) + '" style="font-size:14px;color:#8a8580;margin-top:2px;">' + (_tamSleeping ? (_tamSleepSettled ? '睡着了，Z z z…' : '回床睡觉…') : status) + '</div>' : '')
                + ((bubble && !_tamSleeping) ? '<div style="display:inline-block;background:#fff;border:1px solid #f0e6dc;border-radius:14px;padding:6px 14px;font-size:13px;margin-top:6px;box-shadow:0 4px 14px rgba(90,75,60,.08);">' + esc(bubble) + '</div>' : '')
                + '</div></div>';
        }
        if (_tamMenu.view === 'rename') {
            return '<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;position:relative;z-index:1;">'
                + '<div style="font-size:13px;color:#a08a90;margin-bottom:8px;">给宠物改名</div>'
                + '<input id="gd-tam-rename-input" value="' + esc(displayName) + '" maxlength="20" style="width:100%;max-width:170px;box-sizing:border-box;text-align:center;font-size:16px;font-weight:600;color:#2b2a28;background:#fff;border:1px solid #eec3cd;border-radius:10px;padding:8px 10px;outline:none;font-family:inherit;">'
                + '<div style="font-size:12px;color:#a08a90;margin-top:10px;">输好名字按中间钮保存 · 左右钮返回</div></div>';
        }
        var title = _tamMenu.view === 'menu' ? '菜单' : (_tamMenu.view === 'feed-ing' ? '选食材' : '选一个心仪的猫碗');
        var items = _tamMenu.view === 'menu' ? TAM_MENU_MAIN : (_tamMenu.view === 'feed-ing' ? TAM_MENU_ING : TAM_MENU_BOWL);
        var rows = items.map(function (it, i) {
            var on = i === _tamMenu.sel;
            return '<div style="font-size:14px;' + (on ? 'background:#fdeef1;color:#7a3b47;font-weight:600;' : 'color:#5a4a52;') + 'padding:3px 10px;border-radius:10px;text-align:left;"><span style="display:inline-block;width:15px;">' + (on ? '▶' : '') + '</span>' + esc(it) + '</div>';
        }).join('');
        /* 屏幕定高后菜单在固定高度里垂直居中（不再把机子撑高）。 */
        return '<div style="display:flex;flex-direction:column;justify-content:center;height:100%;position:relative;z-index:1;">'
            + '<div style="font-size:12px;color:#a08a90;margin-bottom:2px;">' + title + '</div>' + rows
            + '<div style="font-size:11px;color:#a08a90;margin-top:4px;">◀ ▶ 选 · 中间钮确认</div></div>';
    };
    var renderBody = function () {
        if (_catosView === 'room' && window.StarlightRooms) return '<div data-starlight-pet></div>';

        /* 屏里名字只在刚进主视图时闪一下：子页回来算进；应用重开（旧机身 DOM 已不在）也算进；
           主视图内刷新（喂食/玩耍/开关菜单）不算，名字不再出现。 */
        var _tamIsMain = (_catosView !== 'mypet' && _catosView !== 'shop'); /* 'adopt' 子页已退役，不再判它。 */
        try { if (_tamIsMain && (_tamPrevCatosView !== 'main' || !document.querySelector('#gd-tam-device'))) _tamNameFlashUntil = Date.now() + 2600; } catch (e) {}
        _tamPrevCatosView = _catosView;
        var d = load();
        var coins = 0;
        try { var sc = sharedLoad(); if (sc) coins = sc.coins || 0; } catch (e) {}
        var status = d.satiety < 25 ? '饿了，快喂我！' : ((d.energy != null && d.energy < 20) ? '累了，先睡一会儿…' : (d.mood < 30 ? '有点不开心，陪我玩玩吧。' : (d.affection > 30 ? '最喜欢你了～' : '今天也要好好相处哦。')));
        /* item 8c：屏幕名跟领养走（GroupPET.petDisplayName：市场名或给这只宠物的
           改名），不再直接读共享猫名 d.name（换皮肤时它不动，屏幕上一直是阿橘）。 */
        var displayName = d.name;
        try { if (window.GroupPET && GroupPET.petDisplayName) displayName = GroupPET.petDisplayName() || d.name; } catch (e) {}
        /* 拓麻歌子机身下的三个圆钮改导航（左=上一个，右=下一个，中=确认），摸摸/喂食/
           玩耍收进屏幕菜单（_tamMenu，见上）。按钮里只放小字形（‹ ✓ ›），不放文字。
           注意：css/09 的全局规则给 app 窗口内所有 <button> 和所有 [class*="btn"]
           元素强上 border-radius:16px !important，内联 50% 会被吃掉；所以圆形象由
           外层 div 来画（div 不在那条规则里，类名里也不能带 btn），里面的 button
           只留透明底 + 字形，不再跟圆角较劲。 */
        /* 拓麻歌子 1:1 重做（TINA 2026-11-29 21:20：照粉色真机照片 4974_15_domb.jpg 一比一改，
           取代 20:30“机子再做大、屏不变”——屏按真机改成大方形）：
           机子 340×372（高/宽 1.09，圆胖蛋身），390 视口下居中；
           屏幕 230×230 方形（border-box），银色金属边框改真机造型（SVG 画：上下沿中央
           各一个浅尖角缺口 + 内圈细深线），占机身约 68% 宽、62% 高，粉身包住屏幕；
           宠物图 72px，圆钮真机小白圆钮 36px；
           372 = 顶垫 54 + 屏幕 230 + 钮行 87（间距 51 + 钮 36）+ 底垫 1；钮在机身最底部（y 335–371，占机身高 90.1%–99.7%，底边只剩 1px 薄粉边，像真机）；机子上边距 44（整机在页面上下移）。
           屏内内容高 190（230 − 边框 24 − 内边距 16），五项菜单约 162、带气泡的宠物画面约 149，
           都在固定高度里垂直居中，机子尺寸各视图一致。
           机身：亮面塑料（左上高光 + 右下加深 + 内嵌光影）+ 盖子缝 + 11 颗爱心
           （深粉为主，只放露出来的机身：顶沿、左右窄边、底部两侧，避开屏幕、圆钮、
           天线、链子）；左上爱心天线（照真机在左）；右侧金属链子（挂环 + 6 节交错椭圆链节 +
           小猫挂件，只留一种，不含糊）；屏幕半调圆点滤镜 + 右下角小猫摆件；左/中钮之间一颗小粉爱心；
           卡带（小猫）在按钮下面。纯 CSS/SVG；翅膀不要。
           屏里名字只闪一下（_tamNameFlashUntil/_tamNameRenameUntil 时间窗口）：刚进主视图 /
           改名后出现，随后淡出消失，卡带下面已有名字。图标按 better-ui icons.md：一套描边图标，currentColor，
           stroke-width 2（24 格画在 20px 上，渲染约 1.7px，配 12px 字），20px 按渲染尺寸画简化形。 */
        var tamWrap = 'width:36px;height:36px;border-radius:50%;background:radial-gradient(circle at 35% 28%,#ffffff 0%,#f7f8fa 45%,#e3e6ea 78%,#cfd3d9 100%);border:1px solid #c3c8cf;box-shadow:0 2px 0 #b0b5bd,0 3px 7px rgba(120,70,80,.25),inset 0 1px 2px rgba(255,255,255,.95),inset 0 -2px 4px rgba(120,125,135,.18);';
        var tamBtn = 'width:100%;height:100%;padding:0;background:transparent;border:none;display:flex;align-items:center;justify-content:center;';
        var navCard = 'flex:1;background:rgba(253,238,241,.72);border:1px solid #eec3cd;border-radius:12px;box-shadow:0 1px 3px rgba(190,120,130,.12);';
        var navBtn = 'width:100%;background:transparent;border:none;display:flex;flex-direction:column;align-items:center;gap:4px;padding:8px 0 7px;font-size:12px;color:#7a3b47;white-space:nowrap;';
        /* 五键图标（better-ui icons.md：一套描边、currentColor、stroke 2px、20px 简化形）：
           领养=爪子、换装=短衫、商店=礼盒、宠物的家=书、设置=爱心；与文字同色 #7a3b47。 */
        var navIcon = function (kind) {
            var s = 'class="xwl-ui-vector" viewBox="0 0 24 24" style="width:20px;height:20px;display:block;" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
            if (kind === 'paw') return '<svg ' + s + '><circle cx="7.5" cy="8.5" r="1.7"/><circle cx="12" cy="6.8" r="1.7"/><circle cx="16.5" cy="8.5" r="1.7"/><path d="M12 12.5c-3.2 0-5.5 2.3-5.5 4.6 0 1.7 1.4 2.7 2.8 2.7 1 0 1.7-.5 2.7-.5s1.7.5 2.7.5c1.4 0 2.8-1 2.8-2.7 0-2.3-2.3-4.6-5.5-4.6z"/></svg>';
            if (kind === 'shirt') return '<svg ' + s + '><path d="M8.5 4 4 6.8 5.6 11l2-.9V20h8.8v-9.9l2 .9L20 6.8 15.5 4c-.6 1.4-1.9 2.2-3.5 2.2S9.1 5.4 8.5 4z"/></svg>';
            if (kind === 'gift') return '<svg ' + s + '><rect x="3" y="9" width="18" height="12" rx="1"/><path d="M2.5 6h19v3h-19z"/><path d="M12 6v15"/><path d="M12 6c-5 0-6-4-3-4s3 4 3 4z"/><path d="M12 6c5 0 6-4 3-4s-3 4-3 4z"/></svg>';
            if (kind === 'book') return '<svg ' + s + '><path d="M5 3.5A1.5 1.5 0 0 0 3.5 5v15c0 .8.9 1.3 1.6.9L12 17.5l6.9 3.4c.7.4 1.6-.1 1.6-.9V5A1.5 1.5 0 0 0 19 3.5H5z"/><path d="M12 4.5v13"/></svg>';
            return '<svg ' + s + '><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>';
        };
        /* 机身爱心 11 颗（圆胖身 340×372）：只放露出来的粉色机身（顶沿、左右窄边、底部两侧），
           避开屏幕（x 55–285、y 54–284）、圆钮（y 335–371、x 94–246）、
           天线（左上 x 24–54、y -14–24）、链子（右侧 y 48–174）。 */
        var tamBodyHearts = [
            ['left:96px;top:1px', 13, '#d14d6e', -12],
            ['left:150px;top:0px', 13, '#ef8ba6', 6],
            ['left:4px;top:48px', 13, '#d14d6e', -8],
            ['left:4px;top:130px', 14, '#ef8ba6', 8],
            ['left:4px;top:215px', 13, '#f6b8c6', -6],
            ['right:4px;top:190px', 13, '#d14d6e', 6],
            ['right:4px;top:250px', 13, '#ef8ba6', -10],
            ['left:22px;bottom:1px', 14, '#d14d6e', -8],
            ['right:22px;bottom:1px', 14, '#d14d6e', 10],
            ['left:52px;bottom:0px', 13, '#ef8ba6', 6],
            ['right:52px;bottom:0px', 13, '#f6b8c6', -6]
        ].map(function (h) {
            return '<div style="position:absolute;' + h[0] + ';width:' + h[1] + 'px;height:' + h[1] + 'px;pointer-events:none;opacity:.95;transform:rotate(' + h[3] + 'deg);" aria-hidden="true"><svg viewBox="0 0 24 24" style="width:100%;height:100%;display:block;" fill="' + h[2] + '"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg></div>';
        }).join('');
        /* 整体下移锚底（2026-11-30）：外层 flex 列 + min-height 顶满视口，整块（机子+卡带+文案+五键）
           推到底，五键底边离视口底 34px、贴手势条。min-height = 100dvh - 113（壳头 77 + 体部上 2 + 体部下 30 + 4 安全余量），
           视口高矮都自适应，不用定死 margin；定死 margin 在她较矮的视口上会把五键顶出屏外。 */
        var html = '<div style="position:relative;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;min-height:calc(100vh - 113px);min-height:calc(100dvh - 113px);">'
            + '<div style="width:100%;max-width:340px;margin:0 auto;flex:none;">'
            + '<div id="gd-tam-wrap" style="position:relative;">'
            + '<div id="gd-tam-device" style="position:relative;z-index:2;max-width:340px;margin:44px auto 0;background:radial-gradient(130% 115% at 50% 42%,rgba(255,255,255,0) 60%,rgba(170,90,105,.20) 100%),radial-gradient(120% 90% at 22% 12%,#fff2f3 0%,#fce4e8 30%,#f7cdd6 62%,#f0b9c6 100%);border-radius:170px 170px 160px 160px/186px 186px 174px 174px;padding:54px 55px 1px;box-shadow:0 26px 44px rgba(190,120,130,.38),0 8px 16px rgba(190,120,130,.22),inset 0 2px 0 rgba(255,255,255,.9),inset -14px -18px 28px rgba(160,80,95,.20),inset 0 -18px 28px rgba(160,80,95,.18),inset 6px 8px 14px rgba(255,255,255,.4);text-align:center;">'
            + '<style>@keyframes gdTamNameFlash{0%{opacity:0;max-height:24px;margin-top:4px}12%{opacity:1;max-height:24px;margin-top:4px}68%{opacity:1;max-height:24px;margin-top:4px}100%{opacity:0;visibility:hidden;max-height:0;margin-top:0}}@keyframes gdTamNameRename{0%{opacity:1;max-height:24px;margin-top:4px}70%{opacity:1;max-height:24px;margin-top:4px}100%{opacity:0;visibility:hidden;max-height:0;margin-top:0}}</style>'
            + '<div style="position:absolute;top:2px;left:50%;width:240px;height:64px;margin-left:-120px;background:radial-gradient(ellipse at center,rgba(255,255,255,.55),rgba(255,255,255,0) 70%);border-radius:50%;pointer-events:none;"></div>'
            + '<div style="position:absolute;top:6px;left:50%;width:120px;height:26px;margin-left:-60px;background:radial-gradient(ellipse at center,rgba(255,255,255,.85),rgba(255,255,255,0) 70%);border-radius:50%;pointer-events:none;"></div>'
            + '<div style="position:absolute;left:2px;top:64px;width:60px;height:116px;background:radial-gradient(ellipse at center,rgba(255,255,255,.38),rgba(255,255,255,0) 70%);border-radius:50%;pointer-events:none;"></div>'
            + '<div style="position:absolute;right:12px;bottom:30px;width:48px;height:100px;background:radial-gradient(ellipse at center,rgba(255,255,255,.28),rgba(255,255,255,0) 70%);border-radius:50%;pointer-events:none;"></div>'
            + '<div style="position:absolute;top:0px;left:50%;width:170px;height:12px;margin-left:-85px;pointer-events:none;" aria-hidden="true"><svg viewBox="0 0 170 12" style="width:170px;height:12px;display:block;" fill="none" stroke="rgba(90,50,60,.6)" stroke-width="3" stroke-linecap="round"><path d="M4 11 Q85 -2 166 11"/></svg></div>'
            + '<div style="position:absolute;top:-14px;left:24px;width:30px;height:38px;pointer-events:none;z-index:3;" aria-hidden="true"><div style="position:absolute;left:13px;top:14px;width:3px;height:20px;background:#e5a3b1;border-radius:2px;transform:rotate(-10deg);transform-origin:bottom center;"></div><svg viewBox="0 0 24 24" style="position:absolute;left:3px;top:0;width:24px;height:24px;filter:drop-shadow(0 2px 2px rgba(190,120,130,.35));" fill="#f27d9d"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg></div>'
            + '<div style="position:absolute;right:2px;top:48px;width:26px;height:126px;pointer-events:none;z-index:3;" aria-hidden="true"><svg viewBox="0 0 26 126" style="width:26px;height:126px;display:block;filter:drop-shadow(0 1px 1px rgba(90,95,105,.3));" aria-hidden="true"><defs><linearGradient id="tamChainMetal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".35" stop-color="#e2e6ea"/><stop offset=".7" stop-color="#bcc1c9"/><stop offset="1" stop-color="#969ca6"/></linearGradient></defs><circle cx="13" cy="7" r="5.5" fill="none" stroke="url(#tamChainMetal)" stroke-width="2.6"/><path d="M8.5 4.5 A5.5 5.5 0 0 1 13 1.5" fill="none" stroke="#ffffff" stroke-width="1.3" stroke-linecap="round" opacity=".9"/><g stroke="url(#tamChainMetal)" stroke-width="2.4" fill="rgba(255,255,255,.28)"><ellipse cx="13" cy="21" rx="6.5" ry="9.5" transform="rotate(28 13 21)"/><ellipse cx="13" cy="34" rx="6.5" ry="9.5" transform="rotate(-28 13 34)"/><ellipse cx="13" cy="47" rx="6.5" ry="9.5" transform="rotate(28 13 47)"/><ellipse cx="13" cy="60" rx="6.5" ry="9.5" transform="rotate(-28 13 60)"/><ellipse cx="13" cy="73" rx="6.5" ry="9.5" transform="rotate(28 13 73)"/><ellipse cx="13" cy="86" rx="6.5" ry="9.5" transform="rotate(-28 13 86)"/></g><g fill="#ffffff" opacity=".85"><ellipse cx="9" cy="15" rx="1.7" ry="1" transform="rotate(-30 9 15)"/><ellipse cx="17" cy="28" rx="1.7" ry="1" transform="rotate(30 17 28)"/><ellipse cx="9" cy="41" rx="1.7" ry="1" transform="rotate(-30 9 41)"/><ellipse cx="17" cy="54" rx="1.7" ry="1" transform="rotate(30 17 54)"/><ellipse cx="9" cy="67" rx="1.7" ry="1" transform="rotate(-30 9 67)"/><ellipse cx="17" cy="80" rx="1.7" ry="1" transform="rotate(30 17 80)"/></g></svg><div style="position:absolute;left:3px;top:102px;width:20px;height:19px;"><svg viewBox="0 0 22 20" style="width:20px;height:19px;display:block;" fill="#fffdf8" stroke="#e5a3b1" stroke-width="1"><path d="M4 9 L5.5 2.5 L10 5.5 L12 5.5 L16.5 2.5 L18 9 C18 14 15.5 17.5 11 17.5 C6.5 17.5 4 14 4 9 Z"/></svg></div></div>'
            + tamBodyHearts
            + '<div id="gd-tam-screen" style="position:relative;box-sizing:border-box;width:100%;height:230px;filter:drop-shadow(0 4px 8px rgba(120,70,80,.28));">'
            + '<svg viewBox="0 0 230 230" style="position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;" aria-hidden="true"><defs><linearGradient id="tamBezelGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f2f4f6"/><stop offset=".45" stop-color="#d3d7dc"/><stop offset="1" stop-color="#a8adb6"/></linearGradient></defs><path fill="url(#tamBezelGrad)" fill-rule="evenodd" d="M22 0H109L115 6 121 0H208A22 22 0 0 1 230 22V208A22 22 0 0 1 208 230H121L115 224 109 230H22A22 22 0 0 1 0 208V22A22 22 0 0 1 22 0ZM22 12H208A12 12 0 0 1 218 22V208A12 12 0 0 1 208 218H22A12 12 0 0 1 12 208V22A12 12 0 0 1 22 12Z"/><path d="M22 12H208A12 12 0 0 1 218 22V208A12 12 0 0 1 208 218H22A12 12 0 0 1 12 208V22A12 12 0 0 1 22 12Z" fill="none" stroke="#8a8f99" stroke-width="1"/><path d="M22 0H109L115 6 121 0H208A22 22 0 0 1 230 22V208A22 22 0 0 1 208 230H121L115 224 109 230H22A22 22 0 0 1 0 208V22A22 22 0 0 1 22 0Z" fill="none" stroke="rgba(90,95,105,.45)" stroke-width="1"/></svg>'
            + '<div id="gd-tam-screen-inner" style="position:absolute;left:12px;top:12px;width:206px;height:206px;box-sizing:border-box;border-radius:12px;overflow:hidden;background:linear-gradient(#fffdf4,#fffdf4);padding:8px;">'
            + (window.TamGolden103 ? TamGolden103.layerHTML() : '')
            + tamScreenInner(displayName, status, d, coins)
            + '</div>'
            + '<div style="position:absolute;right:-8px;bottom:-8px;width:32px;height:32px;pointer-events:none;z-index:2;transform:rotate(8deg);" aria-hidden="true"><svg viewBox="0 0 22 20" style="width:32px;height:32px;display:block;filter:drop-shadow(0 1px 2px rgba(120,70,80,.3));" fill="#fffdf8" stroke="#e5a3b1" stroke-width="1"><path d="M4 9 L5.5 2.5 L10 5.5 L12 5.5 L16.5 2.5 L18 9 C18 14 15.5 17.5 11 17.5 C6.5 17.5 4 14 4 9 Z"/><circle cx="8" cy="10.5" r="1" fill="#7a3b47" stroke="none"/><circle cx="14" cy="10.5" r="1" fill="#7a3b47" stroke="none"/></svg></div>'
            + '</div>'
            + '<div style="position:relative;display:flex;gap:22px;justify-content:center;margin-top:51px;">'
            + '<div style="position:absolute;left:calc(50% - 35px);top:12px;width:11px;height:11px;pointer-events:none;opacity:.9;" aria-hidden="true"><svg viewBox="0 0 24 24" style="width:11px;height:11px;display:block;" fill="#e87a95"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg></div>'
            + '<div class="gd-tam" style="' + tamWrap + '"><button class="gd-btn" data-act="nav-prev" style="' + tamBtn + '" aria-label="上一个" title="上一个"><svg viewBox="0 0 24 24" style="width:16px;height:16px;display:block;" fill="none" stroke="#9aa0ab" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5 L8 12 L15 19"/></svg></button></div>'
            + '<div class="gd-tam" style="' + tamWrap + '"><button class="gd-btn" data-act="nav-ok" style="' + tamBtn + '" aria-label="确认" title="确认"><svg viewBox="0 0 24 24" style="width:16px;height:16px;display:block;" fill="none" stroke="#e87a95" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5 L10 17.5 L19 7"/></svg></button></div>'
            + '<div class="gd-tam" style="' + tamWrap + '"><button class="gd-btn" data-act="nav-next" style="' + tamBtn + '" aria-label="下一个" title="下一个"><svg viewBox="0 0 24 24" style="width:16px;height:16px;display:block;" fill="none" stroke="#9aa0ab" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5 L16 12 L9 19"/></svg></button></div></div>'
            + '</div>'
            + '<div id="gd-tam-slot" style="position:relative;z-index:1;height:30px;margin-top:-8px;"><div style="position:absolute;top:0;left:50%;width:78px;height:7px;margin-left:-39px;background:#d89aa7;border-radius:0 0 6px 6px;"></div></div>'
            + '</div>'
            + '<div style="font-size:12px;color:#9a958f;line-height:1.6;margin-top:10px;">本机宠物 · 状态只存在这台手机里，记得回来看看它。</div>'
            + '<div style="display:flex;gap:10px;margin-top:14px;">'
            + '<div style="' + navCard + '"><button class="gd-btn-ghost" data-nav="adopt" style="' + navBtn + '">' + navIcon('paw') + '领养</button></div>'
            + '<div style="' + navCard + '"><button class="gd-btn-ghost" data-nav="wardrobe" style="' + navBtn + '">' + navIcon('shirt') + '换装</button></div>'
            + '<div style="' + navCard + '"><button class="gd-btn-ghost" data-nav="shop" style="' + navBtn + '">' + navIcon('gift') + '商店</button></div>'
            + '<div style="' + navCard + '"><button class="gd-btn-ghost" data-nav="home" style="' + navBtn + '">' + navIcon('book') + '宠物的家</button></div>'
            + '<div style="' + navCard + '"><button class="gd-btn-ghost" data-nav="mypet" style="' + navBtn + '">' + navIcon('heart') + '设置</button></div>'
            + '</div>'
            + '</div>'
            + '</div>';
        /* item 8：一页一个功能——主视图只留拓麻歌子机；设置是子页（带返回），
           不再把列表、设置、3D 全叠在主视图下面滚动。领养子页已退役（TamCart 卡架
           接管领养入口），_catosView='adopt' 不再有分支。 */
        if (_catosView === 'mypet') return subHead('设置') + settingsHTML() + market3DHTML();
        if (_catosView === 'shop') return subHead('商店') + shopHTML();
        return html;
    };
    /* item 8：子页头——返回键（44px 点按区 + 24px 字形，与本批第 7 项的
       返回键标准一致）+ 子页标题；点返回回到拓麻歌子主视图，不退桌面。 */
    /* 宠物商店子页——渲染走 GroupW.shopHTML（原番茄专注 shop 页签整段搬出）；
       商品/价格/金币/衣柜/购买逻辑都在 GroupW 里原样不动，这里只负责展示。 */
    var shopHTML = function () {
        try { if (window.GroupW && GroupW.shopHTML) return GroupW.shopHTML(); } catch (e) {}
        return '<div class="gd-empty">商店打不开，稍后再试。</div>';
    };
    var subHead = function (title) {
        return '<div style="display:flex;align-items:center;gap:4px;margin:2px 0 12px;">'
            + '<button type="button" data-catos-back aria-label="返回" style="width:44px;height:44px;min-width:44px;padding:0;background:transparent;border:none;font-size:24px;line-height:1;color:#2b2a28;cursor:pointer;">‹</button>'
            + '<div style="flex:1;font-size:17px;font-weight:600;color:#2b2a28;">' + esc(title) + '</div></div>';
    };
    /* GROUP-PET-MERGE：领养子页已退役（TamCart 卡架接管领养入口）——marketHTML、
       wireMarket 的 data-adopt 绑定、paintMarket 的 [data-preview] 画卡段全部删除，
       不留死代码。领养卡图片预加载（_petImgPreloaded）保留，卡架的 <img> 卡面还要用。
       设置页签与 3D 段保留（设置子页还在用）。 */
    var _homeHandle = null;
    var _shelfHandle = null;
    /* GROUP-PET-MERGE：设置页签——桌宠设置（js/16 renderPetSettingsHTML）
       不再独立成页，整段控制（速度/活跃度/跟随/皮肤/发色瞳色/图案/行为模式/
       收起/重置）都嵌在这里；控件读写仍走 GroupAB。 */
    var settingsHTML = function () {
        if (window.GroupAB && GroupAB.renderPetSettingsHTML) {
            return '<div style="margin-top:12px;">' + GroupAB.renderPetSettingsHTML() + '</div>';
        }
        return '<div class="gd-card" style="margin-top:12px;font-size:13px;color:#8a8580;">桌宠设置还没加载出来，关掉重进一次试试。</div>';
    };
    var market3DHTML = function () {
        if (!window.GroupPET) return '';
        var rooms = (GroupPET.ROOMS || []).filter(function (r) { return r.selectable; });
        var roomOpts = rooms.map(function (r) { return '<option value="' + r.id + '">' + r.title + ' · ' + r.author + '（约 ' + Math.round(r.size / 1024 / 1024) + ' MB）</option>'; }).join('');
        return '<div class="gd-card" style="margin-top:12px;"><div style="font-size:15px;font-weight:600;">3D 桌宠</div>'
            + '<div style="font-size:12px;color:#9a958f;line-height:1.6;margin-top:2px;">VRM 角色（three.js + @pixiv/three-vrm，走现有 CDN 0.128.0 / 0.6.7）。离线时诚实回落像素猫，不假装 3D。</div>'
            + '<div id="gd-3d-status" style="font-size:12px;color:#8a8580;line-height:1.6;margin-top:6px;">还没开 3D 桌宠，现在是像素猫。</div>'
            + '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">'
            + '<button class="gd-btn-ghost" data-3d="download-seed">下载 Seed-san（约 10.4 MB）</button>'
            + '<button class="gd-btn-ghost" data-3d="import-vrm">导入自己的 .vrm</button>'
            + '<button class="gd-btn-ghost" data-3d="toggle-3d">开 / 关 3D 桌宠</button>'
            + '</div>'
            + '<input type="file" id="gd-3d-vrm-file" accept=".vrm" style="display:none">'
            + '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">'
            + '<button class="gd-btn-ghost" data-3d="wave">挥手</button>'
            + '<button class="gd-btn-ghost" data-3d="bow">鞠躬</button>'
            + '<button class="gd-btn-ghost" data-3d="jump">跳一下</button>'
            + '<button class="gd-btn-ghost" data-3d="greet">打招呼</button>'
            + '<button class="gd-btn-ghost" data-3d="speak">说话试试</button>'
            + '</div>'
            + '<div id="gd-3d-models" style="font-size:12px;color:#8a8580;line-height:1.7;margin-top:8px;">本机模型：还没下载过。</div>'
            + '<div style="font-size:12px;color:#9a958f;line-height:1.7;margin-top:6px;">Seed-san.vrm：VRM Public License 1.0，署名 VirtualCast, Inc.；首次联网下载一次存本机，离线复用。其他 VRoid Hub / Booth 模型只许用、不许再分发，手机不内置，请自己导入。</div>'
            + '</div>'
            + '<div class="gd-card" style="margin-top:12px;"><div style="font-size:15px;font-weight:600;">3D 世界</div>'
            + '<div style="font-size:12px;color:#9a958f;line-height:1.6;margin-top:2px;">乙游 3D 家按 unfold 的折叠数学重做（three.js 在线跑，离线回落原来的 CSS 3D）。点一下家换房间，拖动转视角。</div>'
            + '<div id="gd-3d-home" style="height:220px;border-radius:12px;background:#f4f1ea;margin-top:8px;overflow:hidden;"></div>'
            + '<div style="display:flex;gap:8px;margin-top:8px;"><select id="gd-3d-room" class="gd-input" style="flex:1;">' + roomOpts + '</select><button class="gd-btn-ghost" data-3d="room-load">换 .glb 房间</button><button class="gd-btn-ghost" data-3d="home-preview">预览 3D 家</button></div>'
            + '<div id="gd-3d-home-status" style="font-size:12px;color:#8a8580;line-height:1.6;margin-top:6px;"></div>'
            + '<div style="font-size:12px;color:#9a958f;line-height:1.7;margin-top:6px;">.glb 房间：CC BY 4.0，逐间署名；超过 25 MB 不加载，超过 10 MB 会提示加载慢。其余 3 间（small-cafe / cute-isometric-room / rustic-bedroom）署名与大小还没核实完，暂不提供。</div>'
            + '<div id="gd-3d-shelf" style="height:200px;border-radius:12px;background:#f4f1ea;margin-top:8px;overflow:hidden;"></div>'
            + '<div style="display:flex;gap:8px;margin-top:8px;"><button class="gd-btn-ghost" data-3d="shelf-preview">预览 3D 书架</button></div>'
            + '<div id="gd-3d-shelf-status" style="font-size:12px;color:#8a8580;line-height:1.6;margin-top:6px;"></div>'
            + '</div>';
    };
    var set3DStatus = function (win, msg) {
        var st = win.querySelector('#gd-3d-status');
        if (st) st.textContent = msg;
    };
    var paintMarket = function (win) {
        /* 领养子页已退役，[data-preview] 画卡段随之删除；只剩 3D 状态行同步。 */
        paintMarket3D(win);
        /* GROUP-PET：状态行只在打开市场时同步一次（3D 开/关）；各按钮动作的提示由动作自己写，
           paintMarket3D 不再碰状态行——否则下载/开关的提示会被立刻盖回默认文案。 */
        var st = win.querySelector('#gd-3d-status');
        if (st) {
            try {
                st.textContent = GroupPET.isDesktopVRMOn() ? '3D 桌宠已开（桌面上是 VRM 角色）。' : '还没开 3D 桌宠，现在是像素猫。';
            } catch (e) {}
        }
    };
    var paintMarket3D = function (win) {
        if (!window.GroupPET) return;
        var box = win.querySelector('#gd-3d-models');
        if (box) {
            GroupPET.listStoredModels().then(function (list) {
                if (!list.length) { box.textContent = '本机模型：还没下载过。'; return; }
                box.textContent = '本机模型：' + list.map(function (m) { return m.name + '（' + Math.round((m.size || 0) / 1024 / 1024 * 10) / 10 + ' MB）'; }).join('、');
            });
        }
    };
    /* ── 卡带领养（设计简报 §2，wave 2 步骤 3） ──
       卡带从机身下方出现、向上滑进底部卡槽（0.6s，transitionend 收尾，不用
       setTimeout 对时）；插好后只剩写着宠物名字的尾巴露在机身底部。壳颜色
       按 MARKET id 查 5 行映射（简报 §2.3，不另开注册表）；标签脸 = 像素帧
       画 canvas（GroupPET.previewInto）或图片皮肤放小图；抠图皮肤（cutout）
       没有 MARKET 项，标签脸用 localStorage 里的 data-URL、名字用猫名。
       卡带状态只记在内存 _cartPetId 里：每次 app._refresh() 重渲染后
       bindBody 调 paintCartridge(win, false) 把尾巴原样画回来；领养成功时
       置 _cartAnimateNext，bindBody 里画一次带滑入动画的。adopt() 本身不动。 */
    var _cartPetId = '';
    var _cartAnimateNext = false;
    var _adoptBusy = false;
    var CART_SHELL = { 'cat': '#E8A04C', 'pet-claude': '#DB9678', 'pet-chatgpt': '#2b2b30', 'pet-muse': '#F3E6C8', 'pet-wumi': '#ffffff', 'pet-jiejieli': '#E09A58', 'pet-jinzi': '#D9A441' };
    var CART_TAB_INK = { 'pet-chatgpt': '#f5f2ea', 'pet-muse': '#7a5c3e', 'pet-wumi': '#5a4a52', 'pet-jiejieli': '#4a2c14', 'pet-jinzi': '#4a2c14' };
    var _cartEntry = function () {
        var m = null;
        try {
            if (_cartPetId && window.GroupPET && GroupPET.MARKET) GroupPET.MARKET.forEach(function (x) { if (x.id === _cartPetId) m = x; });
            if (!m && window.GroupPET && GroupPET.currentModel) {
                var cur = GroupPET.currentModel();
                if (cur === 'default') cur = 'cat'; /* 未领养过 = 默认橘猫（桌宠同款回落） */
                GroupPET.MARKET.forEach(function (x) { if (x.id === cur || x.skin === cur) m = x; });
            }
        } catch (e) {}
        /* 卡带名条的名字跟改名走：读 GroupPET.petDisplayName（市场名或给这只宠物的
           改名），不再直接读 MARKET.name——换皮肤改名后卡带名不动是根因级的小错。 */
        if (m) {
            var nm = m.name;
            try { if (window.GroupPET && GroupPET.petDisplayName) nm = GroupPET.petDisplayName(m.skin) || m.name; } catch (e) {}
            return { id: m.id, name: nm, frame: m.frame || null, img: m.img || '' };
        }
        /* 抠图皮肤：没有 MARKET 项，脸用 localStorage data-URL，名字用猫名。 */
        try {
            var prefs = JSON.parse(localStorage.getItem('phone_ui_prefs_v1') || '{}') || {};
            if (prefs.petSkin === 'cutout' && window.GroupW && GroupW.petCutoutImg) {
                var src = GroupW.petCutoutImg() || '';
                if (src) {
                    var nm = '阿橘';
                    try { var c = GroupW.catLoad(); if (c && c.name) nm = c.name; } catch (e2) {}
                    return { id: 'cutout', name: nm, frame: null, img: src };
                }
            }
        } catch (e) {}
        return null;
    };
    var _cartFace = function (entry, size, cls) {
        size = size || 40;
        cls = cls ? ' class="' + cls + '"' : '';
        if (entry.img) return '<img src="' + entry.img + '" alt=""' + cls + ' style="width:' + size + 'px;height:' + size + 'px;object-fit:contain;display:block;flex:none;">';
        if (entry.frame && window.GroupPET && GroupPET.previewInto) {
            /* canvas 像素不能走 outerHTML（序列化会丢像素，插回 DOM 是空白画布——
               这就是有的卡带没小动物的根因：4 只像素帧宠物（小猫/Claude/ChatGPT/Muse）全中招，
               3 只图片宠物（五条猫猫/杰杰狸/金子）走 <img> 不受影响。
               这里只留占位，像素由 paintCartridge 插进 DOM 后画进活 canvas。 */
            return '<canvas data-cartface="' + entry.id + '" width="14" height="14"' + cls + ' style="width:' + size + 'px;height:' + size + 'px;image-rendering:pixelated;display:block;flex:none;"></canvas>';
        }
        return '';
    };
    /* 卡带槽几何（与 TamCart 共用）：卡片 84×116 按 76/84 缩进槽口（宽 76、高 105），
       静止 translateY(-79px) 只露底部 26px 名条。-66px 是旧 92 高卡片的数，116 高
       卡片用 -66 会多露 13px；视觉“只露 26px 名条”不变，数字变了，见方案 §3.2。
       槽口卡的 .pc-card-name 移到卡片最底层（他的 cardHTML 里名条在标签内，底部
       26px 露出来的是握纹和金针脚、看不到名字；槽口的尾巴就是名条，名字必须在
       最底下）。金针脚在槽口卡上不要——会横穿名条的字；卡架里的卡照他的结构留着。 */
    var SLOT_CARD_SCALE = 76 / 84, SLOT_CARD_REST_Y = -79;
    var _slotIsPc = function () { return !!(window.TamCart && TamCart.cardVars && document.getElementById('tamcart-style')); };
    var _slotRestT = function () { return _slotIsPc() ? 'translateY(' + SLOT_CARD_REST_Y + 'px) scale(' + SLOT_CARD_SCALE + ')' : 'translateY(-66px)'; };
    var _slotFromT = function () { return _slotIsPc() ? 'translateY(34px) scale(' + SLOT_CARD_SCALE + ')' : 'translateY(34px)'; };
    var paintCartridge = function (win, animate) {
        var slot = win.querySelector('#gd-tam-slot');
        if (!slot) return null;
        var groove = '<div style="position:absolute;top:0;left:50%;width:78px;height:7px;margin-left:-39px;background:#d89aa7;border-radius:0 0 6px 6px;"></div>';
        var entry = _cartEntry();
        if (!entry) { slot.innerHTML = groove; return null; }
        var shell = CART_SHELL[entry.id] || '#E8A04C';
        var cart = document.createElement('div');
        cart.setAttribute('data-cart-pet', entry.id);
        if (_slotIsPc()) {
            /* TamCart 已加载：卡片走 .pc-card 结构（壳/标签/名条/握纹），脸仍用
               _cartFace；标签渐变用他的 mix 公式、以 CART_SHELL 为种子。 */
            var v = TamCart.cardVars(shell);
            cart.className = 'pc-card';
            cart.style.cssText = 'position:absolute;left:50%;top:0;margin-left:-42px;transform-origin:50% 0;--cc:' + v.cc + ';--cl:' + v.cl + ';--cd:' + v.cd + ';' + (animate ? 'transition:transform .6s ease-in-out;' : 'transition:none;') + 'transform:' + (animate ? _slotFromT() : _slotRestT()) + ';';
            cart.innerHTML = '<div class="pc-card-sh"><div class="pc-card-pl"></div></div>'
                + '<div class="pc-card-lab"><div class="pc-card-art"></div><div class="pc-card-hole"></div></div>'
                + '<div class="pc-card-grip"></div>'
                + _cartFace(entry, 56, 'pc-card-pet')
                + '<div class="pc-card-name">' + esc(entry.name) + '</div>'
                + '<div class="pc-card-ring"></div>';
        } else {
            /* js/87 没加载出来：回落旧卡片（76×92），卡架打不开时气泡会另外提示。 */
            var ink = CART_TAB_INK[entry.id] || '#5a3a2a';
            cart.className = 'gd-cart';
            cart.style.cssText = 'position:absolute;left:50%;top:0;width:76px;height:92px;margin-left:-38px;background:' + shell + ';border:1px solid rgba(90,60,50,.25);border-radius:8px 8px 4px 4px;box-shadow:0 3px 8px rgba(90,60,50,.3);' + (animate ? 'transition:transform .6s ease-in-out;' : 'transition:none;') + 'transform:translateY(' + (animate ? '34px' : '-66px') + ');';
            cart.innerHTML = '<div style="width:26px;height:6px;background:rgba(0,0,0,.18);border-radius:0 0 4px 4px;margin:0 auto;"></div>'
                + '<div style="margin:7px 6px 0;background:#fffdf4;border-radius:5px;padding:5px 2px 4px;display:flex;justify-content:center;">' + _cartFace(entry, 40) + '</div>'
                + '<div style="position:absolute;left:0;right:0;bottom:0;height:26px;display:flex;align-items:center;justify-content:center;gap:3px;padding:0 3px;box-sizing:border-box;">' + _cartFace(entry, 18) + '<span style="font-size:11px;font-weight:700;color:' + ink + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + entry.name + '</span></div>';
        }
        slot.innerHTML = groove;
        slot.appendChild(cart);
        /* canvas 脸画进活 canvas（见 _cartFace 注释）：占位 canvas 已在 DOM 里，逐个画。 */
        try {
            if (window.GroupPET && GroupPET.previewInto) {
                cart.querySelectorAll('canvas[data-cartface]').forEach(function (cv) {
                    GroupPET.previewInto(cv, cv.getAttribute('data-cartface'));
                });
            }
        } catch (e) {}
        if (animate) {
            void cart.offsetWidth;
            cart.style.transform = _slotRestT();
            try { if (window.PetSfx && PetSfx.cartridge) PetSfx.cartridge(); } catch (e) {}
        }
        return cart;
    };
    var slideOutCartridge = function (win, done) {
        var cart = win.querySelector('#gd-tam-slot .pc-card, #gd-tam-slot .gd-cart');
        if (!cart) { done(); return; }
        var fired = false;
        var go = function () { if (fired) return; fired = true; done(); };
        cart.addEventListener('transitionend', go, { once: true });
        /* 看门狗：transitionend 万一丢了（切后台等），600ms 后照常领养。
           不是对时——滑出本身 0.3s 由 transition 驱动，超时只救丢事件。 */
        setTimeout(go, 600);
        cart.style.transition = 'transform .3s ease-in, opacity .3s ease-in';
        /* 滑出目标带 scale（卡片现在是 84×116 按 76/84 缩的；只写 translateY(34px)
           会把 scale 丢了，卡片滑出时突然放大一圈）。 */
        cart.style.transform = _slotFromT();
        cart.style.opacity = '0';
        /* item 8d：滑出音不在这里播——调用方 stepAdopt 在“换卡带”的决策点播
           一次（见下）。卡带槽只在主视图，从领养子页领养时它不在屏上，若
           只在这里播，blip 永远响不起来。 */
    };
    /* 领养触发源改为卡架“插入”（见方案 §3.2、§5.3）：从卡架选一张卡点“插入”，
       屏幕 0.25s 淡出 → 旧卡带滑出 + blip（0.3s）→ 新卡带从卡架飞进卡带槽
       （TamCart.flyToSlot，两段 680ms + 560ms）→ adopt + 领养成功气泡
       “XXX，请多关照！”（XXX = petDisplayName，气泡在 _refresh 前先设，
       这样 _refresh 画屏幕时直接画出来）→ _refresh → 新卡带滑入 0.6s + 卡带声
       → 屏幕 0.45s 淡入 → boot 亮屏。
       旧 wireMarket（领养子页的 data-adopt 按钮链）已随领养子页一起退役。 */
    var adoptPetFromShelf = function (win, id) {
        if (_adoptBusy) return;
        if (_cartPetId === id) return;
        if (!window.GroupPET || !GroupPET.adopt) return;
        _adoptBusy = true;
        var scr = win.querySelector('#gd-tam-screen');
        /* 先淡出旧屏幕（0.25s，transitionend 收尾），再滑出旧卡带（0.3s），
           再飞入新卡带、adopt + 刷新（新屏幕从 0 淡入，见下），新卡带滑入。
           整条链只用 transitionend，不用 setTimeout 对时（飞入用 Promise 串）。 */
        var stepAdopt = function () {
            var finish = function () {
                var r = GroupPET.adopt(id);
                if (r && r.ok) {
                    _cartPetId = id;
                    _cartAnimateNext = true;
                    _tamMenu = null;
                    /* 领养成功气泡：_refresh 前先设，刷新画屏幕时直接画出来。 */
                    var nm = id;
                    try { if (GroupPET.petDisplayName) nm = GroupPET.petDisplayName(id) || id; } catch (e) {}
                    bubble = nm + '，请多关照！';
                    try { app._refresh(); } catch (e) {}
                    var scr2 = win.querySelector('#gd-tam-screen');
                    if (scr2) {
                        scr2.style.transition = 'none';
                        scr2.style.opacity = '0';
                        void scr2.offsetWidth;
                        scr2.style.transition = 'opacity .45s ease';
                        scr2.style.opacity = '';
                        scr2.addEventListener('transitionend', function h() {
                            scr2.removeEventListener('transitionend', h);
                            scr2.style.transition = '';
                        }, { once: true });
                    }
                    /* boot：新卡带插好后屏幕亮屏（白线擦除，只在屏幕里播，不出声）。 */
                    try { if (window.TamCart && TamCart.boot) TamCart.boot(win); } catch (e) {}
                    /* 换宠后房间换精灵 + 打招呼：挂在这里（adopt 成功的点）——js/87 的
                       insertSelected 末尾不挂，那时 adopt 还没跑，精灵会换早、招呼会
                       打在飞走途中；房间不在场时只走上面的气泡“XXX，请多关照！”。 */
                    try { if (window.TamRoom) { TamRoom.setSprite(id); TamRoom.hello(nm); } } catch (e) {}
                } else if (scr) { scr.style.opacity = ''; }
                _adoptBusy = false;
            };
            var flyThen = function () {
                /* 飞入：卡架里的卡飞进卡带槽；飞完再 adopt。TamCart 没加载出来
                   时不飞，直接 adopt（卡架打不开，这个分支走不到，留作保险）。 */
                if (window.TamCart && TamCart.flyToSlot) TamCart.flyToSlot(id, win).then(finish, finish);
                else finish();
            };
            if (_cartPetId && _cartPetId !== id) {
                /* 换卡带——旧卡带滑出时一声轻 blip（PetSfx.slideOut），
                   与新卡带滑入的卡带声配对。播在决策点：领养在卡架进行，卡带槽
                   不在屏上，播在这里才能保证每次换卡带都响一声，且只响一声。 */
                try { if (window.PetSfx && PetSfx.slideOut) PetSfx.slideOut(); } catch (e) {}
                slideOutCartridge(win, flyThen);
            } else flyThen();
        };
        if (scr) {
            var done = false;
            var go = function () { if (done) return; done = true; stepAdopt(); };
            scr.addEventListener('transitionend', go, { once: true });
            /* 看门狗：transitionend 万一丢了，400ms 后照常领养（淡出本身 0.25s）。 */
            setTimeout(go, 400);
            scr.style.transition = 'opacity .25s ease';
            scr.style.opacity = '0';
        } else stepAdopt();
    };
    GD.catosAdoptFromShelf = adoptPetFromShelf;
    /* 卡架打不开时的可见报错（js/87 没加载出来）：气泡直接说缺哪个文件，
       不静默失败。 */
    var openShelfSafely = function (win) {
        if (window.TamCart && TamCart.openShelf) { try { TamCart.openShelf(win); } catch (e) {} return; }
        bubble = '卡带架没加载出来（缺 js/87-group-tamcart.js），刷新一下再试';
        try { app._refresh(); } catch (e) {}
    };
    var wireMarket3D = function (win) {
        win.querySelectorAll('[data-3d]').forEach(function (btn) {
            btn.onclick = function () {
                var act = btn.getAttribute('data-3d');
                if (!window.GroupPET) return;
                if (act === 'download-seed') {
                    set3DStatus(win, '正在下载 Seed-san（约 10.4 MB）…');
                    GroupPET.downloadSeedSan().then(function (r) {
                        set3DStatus(win, r.ok ? ('Seed-san 下载好了（' + r.sizeMB + ' MB），已存本机，离线也能用。') : (r.message || '下载失败，已回落像素猫。'));
                        paintMarket3D(win);
                    });
                } else if (act === 'import-vrm') {
                    var inp = win.querySelector('#gd-3d-vrm-file');
                    if (inp) inp.click();
                } else if (act === 'toggle-3d') {
                    var on = !GroupPET.isDesktopVRMOn();
                    GroupPET.setDesktopVRM(on).then(function (r) {
                        set3DStatus(win, r.ok ? (on ? '3D 桌宠已开（桌面上是 VRM 角色）。' : '已切回像素猫。') : ((r.message || '开不了 3D 桌宠，已回落像素猫。')));
                        paintMarket3D(win);
                    });
                } else if (act === 'wave' || act === 'bow' || act === 'jump' || act === 'greet') {
                    var g = GroupPET.gesture(act);
                    set3DStatus(win, g.ok ? '正在做动作：' + act + '。' : (g.message || '先开 3D 桌宠再做手势（现在是像素猫）。'));
                } else if (act === 'speak') {
                    var s = GroupPET.speakTest('你好呀，我是桌宠，今天也要一起加油。');
                    set3DStatus(win, s.ok ? '正在说话（口型按 TTS 词边界驱动）。' : '这台设备没有语音合成功能。');
                } else if (act === 'home-preview') {
                    var host = win.querySelector('#gd-3d-home');
                    var hst = win.querySelector('#gd-3d-home-status');
                    var home = {};
                    try { if (window.OtomeF && OtomeF.loadHome) home = OtomeF.loadHome() || {}; } catch (e) {}
                    GroupPET.renderOtomeHome3D(host, home, {}).then(function (r) {
                        if (r && r.ok) { _homeHandle = r; if (hst) hst.textContent = '3D 家已打开（点一下换房间，拖动转视角）。'; }
                        else if (hst) hst.textContent = (r && r.message) || '3D 家打不开，仍用原来的 CSS 3D。';
                    });
                } else if (act === 'room-load') {
                    var sel = win.querySelector('#gd-3d-room');
                    var hst2 = win.querySelector('#gd-3d-home-status');
                    if (!_homeHandle || !sel) { if (hst2) hst2.textContent = '先点「预览 3D 家」，再换 .glb 房间。'; return; }
                    _homeHandle.loadGLB(sel.value).then(function (r) {
                        if (hst2) hst2.textContent = r.ok ? ('已换成「' + r.title + '」（' + r.author + '，CC BY 4.0）' + (r.warn || '') + '。') : (r.message || '换房间失败，已保留原来的程序化房间。');
                    });
                } else if (act === 'shelf-preview') {
                    var shost = win.querySelector('#gd-3d-shelf');
                    var sst = win.querySelector('#gd-3d-shelf-status');
                    var books = [];
                    try { if (window.NovelStore && NovelStore.books) books = NovelStore.books; } catch (e) {}
                    GroupPET.renderNovelShelf3D(shost, books, { onOpen: function (b) { if (sst) sst.textContent = '选了《' + (b.title || '未命名') + '》。'; } }).then(function (r) {
                        if (r && r.ok) { _shelfHandle = r; if (sst) sst.textContent = '3D 书架已打开（拖动滚动，点一下打开书）。'; }
                        else if (sst) sst.textContent = (r && r.message) || '3D 书架打不开，仍用原来的 CSS 3D 书架。';
                    });
                }
            };
        });
        var inp = win.querySelector('#gd-3d-vrm-file');
        if (inp) {
            inp.onchange = function () {
                GroupPET.importVRMFile(inp);
                set3DStatus(win, '已导入你自己的 .vrm（存在本机，不上传）；再点「开 / 关 3D 桌宠」就能看到它。');
                paintMarket3D(win);
            };
        }
    };
    var app;
    /* 领养页闪一下：三张图片宠物（五条猫猫/杰杰狸/金子）是 <img>，进领养子页时才现下载、首绘图位是空的，下载完才跳出来。打开市场时预加载一次进缓存，点领养时图已在，首绘即完整。bindBody 每次刷新都跑，flag 只让它预加载一次；holders 留住 Image 对象，免得还没下完就被回收。 */
    var _petImgPreloaded = false;
    var _petImgPreloadHolders = [];
    var _tam103Timer = null;
    var _tam103Win = null;
    var _tam103TickStart = function (win) {
        _tam103Win = win; /* 每次 bindBody 都更新：关掉重进会换窗口元素，tick 跟最新的走 */
        if (_tam103Timer) return;
        var tick = function () {
            try {
                var w = _tam103Win;
                if (!w || !w.isConnected) return;
                var inner = w.querySelector('#gd-tam-screen-inner');
                if (!inner || !window.TamGolden103) return;
                var r = TamGolden103.applyTo(inner, new Date());
                if (r && r.sleepingChanged) {
                    /* 睡眠翻转：房间在场时只重算睡姿 + 同步状态行文案（TamRoom.setDisplaySleep
                       按 OR 规则走，姿势由房间 update 的转场做，文案由 syncStatus 写——
                       js/07 不再直接写这行字）；房间不在场时重画脸（闭眼/睁眼行变换）
                       并直接改状态行文案。 */
                    if (window.TamRoom && TamRoom.isMounted && TamRoom.isMounted()) { try { TamRoom.setDisplaySleep(); } catch (e) {} }
                    else {
                        drawFace(w); /* 睡眠翻转：重画脸（闭眼/睁眼行变换） */
                        var st = w.querySelector('#gd-tam-status-line');
                        if (st) st.textContent = r.sleeping ? '睡着了，Z z z…' : (st.getAttribute('data-tam103-day-status') || st.textContent);
                    }
                }
            } catch (e) {}
        };
        _tam103Timer = setInterval(tick, 60000);
        /* 供 smoke 测试手动触发（改了 mock 时间后直接调，不用等 60s）。 */
        try { if (window.TamGolden103) window.TamGolden103._tickCatos = tick; } catch (e) {}
    };
    var bindBody = function (win) {
        if (window.StarlightRooms) {
            var room = win.querySelector('[data-starlight-pet]');
            StarlightRooms.unmount(win);
            if (room) {
                TamRoom.unmount();
                StarlightRooms.mountPet(win, room, function () { _catosView = 'main'; app._refresh(); });
                return;
            }
            var body = win.querySelector('#gd-body-catos');
            if (_catosView === 'main' && body) {
                var jump = document.createElement('button');
                jump.type = 'button'; jump.className = 'xwl-legacy-return'; jump.textContent = '回到 3D 宠物房';
                jump.onclick = function () { _catosView = 'room'; app._refresh(); };
                body.prepend(jump);
            }
        }

        if (!_petImgPreloaded) {
            _petImgPreloaded = true;
            try {
                if (window.GroupPET && GroupPET.MARKET) {
                    GroupPET.MARKET.forEach(function (m) {
                        if (m.img) { var im = new Image(); im.src = m.img; _petImgPreloadHolders.push(im); }
                    });
                }
            } catch (e) {}
        }
        /* 房间在场时画布由 TamRoom.mount 挂进 #gd-tam-room（bindBody 每次刷新都调，
           _refresh 后重挂；mount 失败——菜单/子页里没有占位——才回落 drawFace）。 */
        var _roomOk = false;
        try { if (window.TamRoom) _roomOk = !!TamRoom.mount(win); } catch (e) {}
        if (!_roomOk) drawFace(win);
        /* 黄金时刻 #103 + 夜里睡觉：进视图先按真实时间上一次光，之后 60s tick
           只改屏幕内层的 phase/class/CSS 变量，不整页重渲染（rename 输入不丢
           焦点）；睡眠翻转时重画一次脸（闭眼行变换），状态行文案也跟着翻。 */
        try { if (window.TamGolden103) TamGolden103.applyInitial(win); } catch (e) {}
        _tam103TickStart(win);
        paintMarket(win);
        wireMarket3D(win);
        paintCartridge(win, _cartAnimateNext);
        _cartAnimateNext = false;
        /* 卡带点击开架：槽口只露 26px 名条，点按区太小不好点，在槽口叠一层
           44px 透明热区。热区顶边贴着槽顶（offsetTop 实测定位），往下 44px——
           只盖到 caption 上半截，绝不往上越过机身底边：三圆钮的底边几乎贴着
           机身底边，往上多 1px 都会吃掉它们的点按。 */
        (function () {
            var slotEl = win.querySelector('#gd-tam-slot');
            var host = win.querySelector('#gd-tam-wrap');
            if (!slotEl || !host) return;
            var hit = win.querySelector('[data-tamcart-slot-hit]');
            if (!hit) {
                hit = document.createElement('div');
                hit.setAttribute('data-tamcart-slot-hit', '');
                hit.setAttribute('role', 'button');
                hit.setAttribute('aria-label', '打开卡带架');
                hit.style.cssText = 'position:absolute;left:50%;width:96px;height:44px;margin-left:-48px;top:' + slotEl.offsetTop + 'px;z-index:30;cursor:pointer;background:transparent;';
                host.appendChild(hit);
            }
            hit.onclick = function () { openShelfSafely(win); };
        })();
        /* item 8：子页返回——回拓麻歌子主视图，不退桌面。 */
        win.querySelectorAll('[data-catos-back]').forEach(function (btn) {
            btn.onclick = function () {
                _tamMenu = null;
                _catosView = 'main';
                try { app._refresh(); } catch (e) {}
            };
        });
        /* 宠物商店：购买/穿戴走 GroupW 的 catBuy/catEquip（商品/价格/金币/衣柜逻辑不动），买完重刷本页。 */
        win.querySelectorAll('[data-gw-buy]').forEach(function (btn) {
            btn.onclick = function () {
                try { if (window.GroupW && GroupW.catBuy) GroupW.catBuy(btn.getAttribute('data-gw-buy')); } catch (e) {}
                try { app._refresh(); } catch (e) {}
            };
        });
        win.querySelectorAll('[data-gw-equip]').forEach(function (btn) {
            btn.onclick = function () {
                try {
                    var parts = (btn.getAttribute('data-gw-equip') || '').split(':');
                    var slot = parts[0], id = parts[1];
                    if (window.GroupW && GroupW.catEquip) {
                        var d = null;
                        try { d = sharedLoad(); } catch (e2) {}
                        if (d && (d.equipped || {})[slot] === id) GroupW.catEquip(slot, null);
                        else GroupW.catEquip(slot, id);
                    }
                } catch (e) {}
                try { app._refresh(); } catch (e) {}
            };
        });
        /* 拓麻歌子按钮列：领养开卡架（子页已退役）；设置 / 商店是子页；
           换装进商店子页并滚到衣柜；宠物的家包一层缩放过渡再打开立体书。 */
        win.querySelectorAll('[data-nav]').forEach(function (btn) {
            btn.onclick = function () {
                _tamMenu = null;
                var nav = btn.getAttribute('data-nav');
                if (nav === 'adopt') {
                    openShelfSafely(win);
                } else if (nav === 'mypet') {
                    _catosView = 'mypet';
                    try { app._refresh(); } catch (e) {}
                } else if (nav === 'wardrobe' || nav === 'shop') {
                    _catosView = 'shop';
                    try { app._refresh(); } catch (e) {}
                    var anchor = document.getElementById(nav === 'wardrobe' ? 'gw-wardrobe' : 'gw-shop-section');
                    if (anchor && anchor.scrollIntoView) anchor.scrollIntoView({ behavior: 'smooth', block: 'start' });
                } else if (nav === 'home') {
                    /* 宠物的家：先从屏幕缩放过去再打开立体书（TamCart.zoomToHouse）；
                       TamCart 没加载出来时直接开书，不卡住。 */
                    if (window.TamCart && TamCart.zoomToHouse) { try { TamCart.zoomToHouse(win); } catch (e) {} }
                    else if (window.PetHomeBook && PetHomeBook.open) { try { PetHomeBook.open({ device: win.querySelector('#gd-tam-wrap'), screen: win.querySelector('#gd-tam-screen') }); } catch (e) {} }
                    else { bubble = '宠物的家还在做'; try { app._refresh(); } catch (e) {} }
                }
            };
        });
        win.querySelectorAll('[data-act]').forEach(function (btn) {
            btn.onclick = function () {
                var act = btn.getAttribute('data-act');
                /* 三个圆钮是导航（左/确认/右），走屏幕菜单（tamNav，改名也在菜单里）；效果口径见 tamDoPat/tamDoFeed/tamDoPlay。机子下面的改名输入框已拿掉，旧的 data-act="rename" 分支随之删掉。 */
                if (act === 'nav-prev' || act === 'nav-next' || act === 'nav-ok') { tamNav(act, win); return; }
            };
        });
        /* 改名视图打开时把光标放进屏内输入框（还在点按手势里，键盘能弹出来）；输完按中间钮保存。 */
        if (_tamMenu && _tamMenu.view === 'rename') {
            try { var ri = win.querySelector('#gd-tam-rename-input'); if (ri) { ri.focus(); try { ri.setSelectionRange(ri.value.length, ri.value.length); } catch (e2) {} } } catch (e) {}
        }
    };
    app = gdApp('catos', '', '', '', renderBody, bindBody);
    app.pause = function (win) { if (window.StarlightRooms) StarlightRooms.unmount(win); TamRoom.unmount(); _catosView = 'room'; };
    delete app.show;

    GD.catosApp = app;
    /* GROUP-PET-MERGE：程序化入口——打开 catos 并切到指定视图。
       R3-STEP6：设置首页“桌宠设置”行与主题美化“桌宠”行已删，站内暂无调用方；保留供外部调用。
       item 8：'settings' 旧入口仍认，指向“设置”子页（设置已并进去）。 */
    GD.catosOpenTab = function (tab) {
        _catosView = (tab === 'settings' || tab === 'mypet') ? 'mypet' : 'main';
        var opened = false;
        try { if (window.GroupFIX2 && GroupFIX2.openApp) opened = !!GroupFIX2.openApp('catos'); } catch (e) {}
        if (!opened) { try { if (typeof AppManager !== 'undefined' && AppManager.launch) { AppManager.launch('catos'); opened = true; } } catch (e) {} }
        /* 已在前台时也要重渲染（openApp/launch 未必回刷）；未打开时 refresh 是
           空操作，mount 时会按 _catosView 再渲染一次。 */
        try { app._refresh(); } catch (e) {}
        if (tab === 'adopt') {
            /* 领养子页已退役：回主视图，500ms 后开卡架（等挂载/渲染落定，
               再从应用窗里找 .gd-root 挂架子）。 */
            setTimeout(function () {
                try {
                    var w = document.querySelector('.sys-app-window[data-app-sandbox="catos"]');
                    if (w) openShelfSafely(w);
                } catch (e) {}
            }, 500);
        }
        return opened;
    };
    GD.catosShared = { load: load, save: save, migrateOnce: migrateOnce };
    try { if (typeof AppManager !== 'undefined') AppManager.register('catos', app); } catch (e) {}
})();

/* ══════════ 12. 查手机内嵌浏览器 / 音乐：本地真实记录汇总 ══════════
   供此刻 buildPhoneFallback 的 default 分支调用（见补丁锚点）。
   浏览器：扫描微信会话与朋友圈里出现过的真实链接；没有则返回 null（空态指引）。
   音乐：微信音乐分享 + 本机自添曲目；没有则返回空歌单（空态指引）。 */
(function () {
    function phoneFallback(appId) {
        var wx = wxStore();
        if (appId === 'browser') {
            var found = []; var seen = {};
            var scanText = function (text, time) {
                if (!text) return;
                var re = /https?:\/\/[^\s"'<>）】]+/g; var m;
                while ((m = re.exec(String(text))) !== null) {
                    var url = m[0].replace(/[.,;!?]+$/, '');
                    if (seen[url]) continue; seen[url] = 1;
                    var host = ''; try { host = new URL(url).host; } catch (e) { host = url; }
                    found.push({ title: host, url: url, summary: String(text).slice(0, 60), time: time || '' });
                }
            };
            try {
                (wx && Array.isArray(wx.sessions) ? wx.sessions : []).forEach(function (s) {
                    (s.messages || []).forEach(function (mm) { scanText(mm.text || mm.content || '', s.lastTime || ''); });
                });
                (wx && Array.isArray(wx.moments) ? wx.moments : []).forEach(function (mo) { scanText(mo.content || mo.text || '', mo.time || ''); });
            } catch (e) {}
            if (!found.length) return null;
            return { _local: true, history: found.slice(0, 10) };
        }
        if (appId === 'sim_music') {
            var songs = (GD.localTracks ? GD.localTracks() : []).map(function (t) {
                return { title: t.title, artist: t.artist || '', reason: t.source === '微信音乐分享' ? '来自微信聊天中的音乐分享' : '本地曲目（本机自添）' };
            });
            return { _local: true, songs: songs };
        }
        return null;
    }
    GD.phoneFallback = phoneFallback;
})();

/* ══════════ 13. 旧控制中心 ↔ 新 SystemCenter 双向同步 ══════════
   底层同一键 syscenter_cc_v1；新版读写走 SystemCenter.getCC/setCC（补丁锚点新增），
   蜂窝数据在新版里没有对应开关，以 cellular 字段存在同一键里。 */
(function () {
    var CC_KEY = 'syscenter_cc_v1';
    var MAP = { 'cc-btn-wifi': 'wifi', 'cc-btn-bt': 'bluetooth', 'cc-btn-cell': 'cellular', 'cc-btn-air': 'airplane' };
    var readState = function () {
        try { if (typeof SystemCenter !== 'undefined' && SystemCenter.getCC) return SystemCenter.getCC(); } catch (e) {}
        try { var r = localStorage.getItem(CC_KEY); return r ? JSON.parse(r) : {}; } catch (e) { return {}; }
    };
    var writeState = function (key, val) {
        try { if (typeof SystemCenter !== 'undefined' && SystemCenter.setCC) { SystemCenter.setCC(key, val); return; } } catch (e) {}
        try { var cur = readState(); cur[key] = val; localStorage.setItem(CC_KEY, JSON.stringify(cur)); } catch (e) {}
    };
    var paint = function () {
        var ccEl = document.getElementById('sys-control-center'); if (!ccEl) return;
        var st = readState();
        Object.keys(MAP).forEach(function (id) {
            var el = document.getElementById(id);
            if (el) el.classList.toggle('active', !!st[MAP[id]]);
        });
        var boxes = ccEl.querySelectorAll('.sys-cc-slider-box');
        if (boxes[0]) { var f0 = boxes[0].querySelector('.sys-cc-slider-fill'); if (f0 && st.brightness != null) f0.style.height = st.brightness + '%'; }
        if (boxes[1]) { var f1 = boxes[1].querySelector('.sys-cc-slider-fill'); if (f1 && st.volume != null) f1.style.height = st.volume + '%'; }
    };
    var syncOldCC = function () {
        var ccEl = document.getElementById('sys-control-center'); if (!ccEl) return;
        /* 捕获阶段拦截：先于 ControlCenterEngine 的本地切换处理，避免双重取反 */
        ccEl.addEventListener('click', function (e) {
            var btn = e.target.closest ? e.target.closest('.sys-cc-icon') : null;
            if (!btn || !btn.id || !MAP[btn.id]) return;
            e.stopPropagation();
            var key = MAP[btn.id];
            var st = readState(); var nv = !st[key];
            if (btn.id === 'cc-btn-air') {
                writeState('airplane', nv);
                if (nv) { writeState('wifi', false); writeState('bluetooth', false); writeState('cellular', false); }
                else { writeState('wifi', true); writeState('bluetooth', true); writeState('cellular', true); }
            } else {
                writeState(key, nv);
            }
            paint();
        }, true);
        /* 滑块松手后把亮度/音量写回同一键 */
        var persistSliders = function () {
            var boxes = ccEl.querySelectorAll('.sys-cc-slider-box');
            var readPct = function (box) { var f = box && box.querySelector('.sys-cc-slider-fill'); if (!f) return null; var v = parseFloat(String(f.style.height || '').replace('%', '')); return isNaN(v) ? null : Math.round(v); };
            var b = boxes[0] ? readPct(boxes[0]) : null;
            var v = boxes[1] ? readPct(boxes[1]) : null;
            if (b != null) writeState('brightness', b);
            if (v != null) writeState('volume', v);
            paint();
        };
        ccEl.addEventListener('mouseup', function () { setTimeout(persistSliders, 60); });
        ccEl.addEventListener('touchend', function () { setTimeout(persistSliders, 60); }, { passive: true });
        /* 打开旧控制中心时按新版状态重绘；新版变化时也重绘 */
        try {
            new MutationObserver(function () { if (ccEl.classList.contains('sys-active')) paint(); })
                .observe(ccEl, { attributes: true, attributeFilter: ['class'] });
        } catch (e) {}
        window.addEventListener('syscenter-cc-changed', paint);
        paint();
    };
    GD.syncOldCC = syncOldCC;
    GD._readCC = readState;
    GD._paintCC = paint;
    setTimeout(syncOldCC, 800);
})();

/* ══════════ Group I · 剧本 · Optical Archive 风格胶片阅读机 ══════════
   灵感/出处：Optical Archive（MIT）—— github.com/codedog2/undergrounder_template
   一台复古胶片阅读机：电脑上是可交互 3D 场景（three.js），手机和不支持 3D 的
   浏览器自动进入同风格 2D 简洁版；内容全在 content.json 里，改内容不用碰代码；
   机器（屏幕、悬挂机械臂、转轮、导轮闸、旋钮面板、吊灯）全部用代码生成。
   [GROUP-FIX9] 重做：人物选择器 + 视觉小说区收进本 app 的 renderBody（之前是
   AW 组以外挂注入 #aw-script-cast / #aw-script-vn 塞进来的，每次 _refresh
   都会被洗掉、要等 3 秒 tick 才回来；见 OA_HELPERS 前的注释）；3D 阅读机场景
   只在大屏上用 three.js（CDN 动态加载，与 VRM 组同一做法）作环境点缀，
   加载不到或手机上仍是 2D 基线；顶部屏幕框放映剧情、下面胶片条显示放映
   进度、转轮推进剧情、旋钮切换胶片、暖光吊灯；剧本就是一卷胶片，演完归
   档进记忆（档案架 = 一排胶片盒）。
   剧本数据结构（content.json 思路，改剧本不用碰代码）：
     script = { id, title, desc, setting, scenes, endings }
     scenes[i] = { id, title, bg, lines:[{who, text}], choice:{prompt, options:[{text, affection, reply}]} | null }
       who: 'char'（主角）/ 'you'（你）/ 'narr'（旁白）；bg 是场景底色 key
       choice 可为空（纯剧情场景）；options 的 affection 是好感变化（可正可负）
     endings[i] = { min, label, text }（按 min 从大到小，取第一个 affection >= min 的）
   新 localStorage 键：
     phone_script_custom_v1（自定义剧本数组，同上结构）
     phone_script_memories_v1（已保存记忆引用：归巢记忆 id + 剧本名/日期/结局摘要）
     phone_script_session_v1（进行中的演绎状态；放弃记忆时删掉它）
   AE 组新增键：phone_script_plays_v1（游玩记录）/ phone_script_achievements_v1
   （结局投票 + 成就计数）/ phone_event_log_v1（统一事件流）；回合制放映、暗线、
   char 小目标、每日一句、本地题库、玻璃拟态见 GROUP-AE-SCRIPT-ROUNDS 注释块。
   归巢记忆键 guichao.memories.v1 只按原形状追加/删除单条（分类 relationship），
   绝不改动用户已有的任何记忆。主角名字尽量从此刻数据取（SystemStore character），
   取不到用“机”；发色瞳色读 cike_char_look_v1，没有用默认深棕发 + 深色瞳。 */
(function () {
    var CUSTOM_KEY = 'phone_script_custom_v1';
    var SAVED_KEY = 'phone_script_memories_v1';
    var SESSION_KEY = 'phone_script_session_v1';
    var GC_KEY = 'guichao.memories.v1';
    var LOOK_KEY = 'cike_char_look_v1';
    var loadArr = function (k) { var a = store.get(k, []); return Array.isArray(a) ? a : []; };
    var saveArr = function (k, a) { store.set(k, a); };
    var todayStr2 = function () { var d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); };
    var getCharName = function () {
        try { var c = (typeof SystemStore !== 'undefined' && SystemStore.get('character')) || ''; if (c) return c; } catch (e) {}
        return '机';
    };
    var getLook = function () {
        try { var v = JSON.parse(localStorage.getItem(LOOK_KEY) || 'null'); if (v && v.hair && v.eye) return { hair: v.hair, eye: v.eye }; } catch (e) {}
        return { hair: '#3a2a1e', eye: '#2b2b2b' };
    };
    var SCENE_BG = {
        rain: 'linear-gradient(170deg,#5a6b7d 0%,#3c4a5c 55%,#2c3846 100%)',
        cafe: 'linear-gradient(170deg,#4a3a2e 0%,#33261e 55%,#1c2534 100%)',
        festival: 'linear-gradient(170deg,#6e3a4e 0%,#4e2a44 55%,#2a1e30 100%)',
        fireworks: 'linear-gradient(170deg,#2c2c54 0%,#4a2c6e 55%,#1e1e3a 100%)',
        snow: 'linear-gradient(170deg,#6b7f96 0%,#4e5e72 55%,#2e3a4e 100%)',
        station: 'linear-gradient(170deg,#5e6b7a 0%,#42506a 55%,#2e3a4e 100%)',
        bookstore: 'linear-gradient(170deg,#463a2e 0%,#33261e 55%,#1c2534 100%)',
        dusk: 'linear-gradient(170deg,#4a3a6e 0%,#33284e 55%,#1c2534 100%)'
    };
    var L = function (who, text) { return { who: who, text: text }; };
    var O = function (text, affection, reply) { return { text: text, affection: affection, reply: reply }; };
    var SCRIPT_BUILTINS = []; // [AJ] 4 卷内置剧本（雨夜咖啡馆/夏日祭/雪夜车站/旧书店重逢）已清空，只剩自定义剧本入口

/* ══════════ Group AE · 剧本回合制 / 暗线 / 游玩记录 / 统一事件流 ══════════
15 链接批量调研的“剧本 app / 归巢区”分组（只借玩法与结构层面的思路，
自己写代码，不复制任何项目代码）：
- DM 回合结构、暗线、本地剧本存取、JSONL 导出 + 复盘、摘要压缩、
统一事件流、结局投票、本地题库、每日一句：借鉴该批调研里“剧本/归巢”
分组归纳的做法（DM round structure, hidden plot threads, localStorage
scripts, JSONL export + recap, summary compression, unified event
stream, ending votes, local prompt decks, daily quote）。
- 随机事件触发：借鉴同批“桌宠”分组的两层状态机（persistent mood +
one-shot actions）与“otome 3D home”分组的隐藏概率规则（hidden
probability rules）——只借“按概率触发一次性事件”的思路，概率与文案自写。
- 未借：tux-pet-js（GPL-3.0）的任何代码与 Tux/GNU/Gopher/Ferris 形象；
chatbot-showdown / mini-games / notion-aesthetic-pomodoro 三个无许可证
项目的代码（只借了玩法结构）；Calender 演示站打不开，未验证，未用；
C 档（服务器/部署、真实大模型调用、多人联机、桌面端形态与输入、
外部依赖与联网内容）一项未做。DM 仍为本地模板，界面处处标注
“本地模板生成，非 AI 生成”；AG 组接模型已合入
（window.PhoneModel.dmLineForScript，仅在选项后追加一句 DM 旁白，不改
好感/结局，AE 的 choose 保留了该钩子），AE 本身不读任何 API Key。
许可红线：本批无 AGPL；GPL-3.0 代码与形象一行未搬；无许可证项目代码
一行未抄；未引入任何外链。
新增 localStorage 键（只新增这三个）：
phone_script_plays_v1（游玩记录数组）
phone_script_achievements_v1（结局投票 + 成就计数）
phone_event_log_v1（统一事件流数组）
只读/复用旧键：phone_script_custom_v1 / phone_script_memories_v1 /
phone_script_session_v1 / guichao.memories.v1（只按原形状追加/删除单条，
不改已有记忆）；otome_affection_v1 仅作 Z 组对接口说明，不读写
（剧本内好感只用 session.affection，评判 ±5 只改本场好感）。
Z 组对接口：window.ScriptAE.zInterface()；Z 组已合入本文件
（window.GroupZ，GROUP-Z-OTOME-HOME，otome_vote_v1 / otome_rewards_v1）：
AE 投票时同时调 GroupZ.voteEnding 写进 otome_vote_v1.endingVotes，
成就口径以 Z 为准（首票「结局之选」，累计 3 票「三部曲之选」）；
phone_script_achievements_v1 只是剧本 app 内的镜像（每部剧本首次投票
计 1 分，供游玩记录页展示），不与 Z 重复计分。
标记：GROUP-AE-SCRIPT-ROUNDS
══════════ */
var AE_MARK = 'GROUP-AE-SCRIPT-ROUNDS';
var PLAYS_KEY = 'phone_script_plays_v1';
var ACH_KEY = 'phone_script_achievements_v1';
var EVENT_KEY = 'phone_event_log_v1';
var AE_TEMPLATE_NOTE = '本地模板生成，非 AI 生成';
var AE_PHASE_NAMES = { dm: 'DM开场', char: 'char行动', you: '你行动', summary: '回合汇总'};
var aeClamp = function (v) { v = +v || 0; return v < 0? 0: (v > 100? 100: Math.round(v));};
/* 每日一句：全部为本组新写的中文文案，按日期轮换，不抄任何现成句子。 */
var AE_DAILY_QUOTES = [
'今天的雨下得正好，适合把想说的话慢慢说完。',
'路灯一盏一盏亮起来的时候，记得抬头看一眼天。',
'热牛奶要趁热喝，想见的人也要趁早去见。',
'旧书店的角落里，总有一本书在等一个对的人。',
'烟花散场之后，夏天还没有结束，别急着回家。',
'雪夜的站台很冷，但有人等你，就不算太冷。',
'把今天过成值得写进日记的一天，哪怕只是一件小事。',
'祭典的金鱼属于夏天，而你属于每一个正在发生的今天。',
'末班车开走了也没关系，首班车的光总会从远处来。',
'先把围巾围好，再慢慢想接下来要去哪里。'
];
var AE_QUIZ_QUESTIONS = [
'怪问题：如果今天必须用一种味道形容心情，你选哪种？为什么是它？',
'怪问题：如果可以把此刻的场景存进一只玻璃罐，你会往罐子里再塞点什么？',
'怪问题：假如这条街上的灯只能亮一盏，你希望是哪一盏？',
'怪问题：如果猫会说话，它刚才那一眼到底想说什么？',
'怪问题：用三样随身小东西，拼出你今天的心情。',
'怪问题：如果雨停的那一秒会定格，你想把那一秒留给谁？',
'怪问题：这家店里只能带走一样东西，你拿什么？',
'怪问题：假如今晚的月亮会回你的消息，你第一句发什么？'
];
var AE_SCENE_CARDS = [
'场景卡：深夜的便利店——只剩最后一罐热牛奶，你们一人一半。',
'场景卡：天台的风很大——他把外套脱下来，先给你披上。',
'场景卡：旧书店打烊前十分钟——你们同时伸手去够同一本书。',
'场景卡：雨停的站台——水洼里映着两盏路灯，和两个人的影子。',
'场景卡：祭典散场的人潮——他忽然牵住你的手，说别走散了。',
'场景卡：雪夜的电话亭——电话那头的人说，我在你楼下。',
'场景卡：清晨的菜市场——他认真地挑了一颗最圆的橘子给你。',
'场景卡：午后的阁楼——一箱旧信里，夹着一张写着你名字的车票。'
];
var AE_RANDOM_EVENTS = [
'路过的猫跳上窗台，看了你们一眼，又慢悠悠地走了。',
'一阵风吹过，桌上的纸杯垫翻了个面，像在替你们做决定。',
'远处传来一声烟花似的闷响，其实只是有人在放鞭炮。',
'店里的收音机忽然切到一首很老的歌，你们都没说话。',
'雨点敲在窗上，忽然密了一阵，又忽然停了。',
'一只纸飞机从楼上飘下来，落在你们桌边，上面什么都没写。'
];
var aeDailyQuote = function (d) {
d = d || new Date();
var start = new Date(d.getFullYear(), 0, 0);
var day = Math.floor((d - start) / 86400000);
return AE_DAILY_QUOTES[day % AE_DAILY_QUOTES.length];
};
var aePick = function (list, rand) {
var r = (typeof rand === 'function')? rand(): Math.random();
return list[Math.floor(r * list.length) % list.length];
};
var aeQuizDraw = function (kind, rand) {
if (kind === 'scene') return { kind: 'scene', text: aePick(AE_SCENE_CARDS, rand), note: '预置题库，非 AI 生成'};
return { kind: 'question', text: aePick(AE_QUIZ_QUESTIONS, rand), note: '预置题库，非 AI 生成'};
};
var aeMaybeRandomEvent = function (rand) {
var r = (typeof rand === 'function')? rand: Math.random;
if (r() >= 0.3) return null;
return AE_RANDOM_EVENTS[Math.floor(r() * AE_RANDOM_EVENTS.length) % AE_RANDOM_EVENTS.length];
};
var aeRoundDm = function (script, scene, round, charName) {
// GROUP-BK: 剧本 DM 先查世界书再生成（模板 DM 只记注入条目，不改台词；模型旁白走 PhoneModel.dmLineForScript，同样先查）。
try { if (window.WorldBook && window.WorldBook.first) window.WorldBook.first('script', charName, scene.title); } catch (e) {}
return '第' + round + '轮 · ' + scene.title + '。DM（' + (charName || '机') + '）说：' + (script.setting || script.desc || '') + '这一幕里，先看他怎么做，再轮到你。';
};
var aeCharAction = function (scene) {
var lines = (scene && scene.lines) || [];
for (var i = 0; i < lines.length; i++) if (lines[i].who === 'char') return lines[i].text;
return lines.length? lines[0].text: '他看着你，等你开口。';
};
var aeRoundSummary = function (script, scene, charAct, youAct, charName) {
var narr = ((scene && scene.lines) || []).filter(function (l) { return l.who === 'narr';}).map(function (l) { return l.text;}).slice(0, 1).join('');
var s = '这一轮，' + (charName || '机') + '先动了：' + charAct + '而你选择了：' + youAct + '。';
if (narr) s += narr;
s += '（本地模板汇总，非 AI 生成）';
return s;
};
var aeKeyFacts = function (script, ending, affection, charName, moments) {
var facts = [];
facts.push('主角：' + (charName || '机'));
facts.push('地点：' + String(script.setting || script.desc || '未注明').slice(0, 30));
facts.push('结局：' + ending.label + '（好感 ' + affection + '/100）');
var keys = (moments || []).filter(function (x) { return x;}).slice(0, 3);
if (keys.length) facts.push('关键情节：' + keys.join('；'));
var lines = [];
lines.push('' + script.title);
lines.push('关键事实：');
facts.forEach(function (f) { lines.push('· ' + f);});
lines.push('结局：' + (ending.text || ''));
lines.push('（本段只保留关键事实，其余情节折叠在剧本档案的摘要里。）');
return { facts: facts, content: lines.join('\n')};
};
var aeArchiveSummary = function (script, ending, affection, log, roundLog) {
var lines = [];
lines.push('');
lines.push('背景：' + (script.setting || script.desc || ''));
(roundLog || []).forEach(function (r) { lines.push('第' + r.round + '轮 · ' + (r.sceneTitle || '') + '：' + (r.summary || ''));});
var quotes = (log || []).filter(function (l) { return l.who === 'char';}).slice(-3);
if (quotes.length) { lines.push('他说：'); quotes.forEach(function (q) { lines.push('「' + String(q.text).replace(/[「」]/g, '') + '」');});}
lines.push('（本地模板汇总的折叠摘要，不进归巢。）');
return lines.join('\n');
};
var aePlaysToJsonl = function (plays) {
return (plays || []).map(function (p) { return JSON.stringify(p);}).join('\n') + ((plays && plays.length)? '\n': '');
};
var aeSearchPlays = function (plays, q) {
q = String(q || '').trim();
if (!q) return (plays || []).slice();
return (plays || []).filter(function (p) {
var hay = [p.scriptTitle, p.ending, (p.choices || []).join(' '), (p.hiddenThreads || []).map(function (x) { return x.text;}).join(' '), (p.randomEvents || []).map(function (x) { return x.text;}).join(' ')].join(' ');
return hay.indexOf(q) >= 0;
});
};

/* ── 统一事件流 + 游玩记录 + 成就（纯读写，可单测）── */
var logEvent = function (type, actor, summary, ref) {
var rows = readEvents();
var row = { id: uid(), ts: Date.now(), type: type, actor: actor || '你', summary: summary || '', ref: ref || {} };
rows.push(row);
if (rows.length > 500) rows = rows.slice(-500);
saveArr(EVENT_KEY, rows);
return row;
};
var readEvents = function () { return loadArr(EVENT_KEY); };
var loadPlays = function () { return loadArr(PLAYS_KEY); };
var savePlays = function (a) { saveArr(PLAYS_KEY, a); };
var loadAch = function () {
try { var r = localStorage.getItem(ACH_KEY); if (r) { var v = JSON.parse(r); if (v && typeof v === 'object' && !Array.isArray(v)) return v; } } catch (e) {}
return { votes: {}, votedEndings: [], counts: { plays: 0, votes: 0, goalsMet: 0, hiddenFound: 0 }, badges: [] };
};
var saveAch = function (a) { try { localStorage.setItem(ACH_KEY, JSON.stringify(a)); } catch (e) {} };
var recordPlay = function (play) {
var plays = loadPlays();
plays.unshift(play);
if (plays.length > 200) plays = plays.slice(0, 200);
savePlays(plays);
var ach = loadAch();
ach.counts = ach.counts || { plays: 0, votes: 0, goalsMet: 0, hiddenFound: 0 };
ach.counts.plays = (ach.counts.plays || 0) + 1;
ach.counts.hiddenFound = (ach.counts.hiddenFound || 0) + ((play.hiddenThreads || []).length);
if (play.goalMet) ach.counts.goalsMet = (ach.counts.goalsMet || 0) + 1;
saveAch(ach);
return play;
};
var recordVote = function (scriptId, scriptTitle, endingLabel) {
var ach = loadAch();
ach.votes = ach.votes || {};
var first = !ach.votes[scriptId];
ach.votes[scriptId] = { ending: endingLabel, votedAt: Date.now(), scriptTitle: scriptTitle };
ach.votedEndings = [];
Object.keys(ach.votes).forEach(function (sid) {
var v = ach.votes[sid];
ach.votedEndings.push({ scriptId: sid, scriptTitle: v.scriptTitle || sid, ending: v.ending, votedAt: v.votedAt });
});
ach.counts = ach.counts || { plays: 0, votes: 0, goalsMet: 0, hiddenFound: 0 };
ach.counts.votes = Object.keys(ach.votes).length;
saveAch(ach);
return { firstTime: first, points: ach.counts.votes };
};
var aeSummarizeEvents = function (events) {
var evs = events || [];
var byType = {};
var diaryLines = [];
var memoryTree = {};
var ach = { plays: 0, votes: 0, goalsMet: 0, hiddenFound: 0, randomEvents: 0 };
evs.forEach(function (e) {
byType[e.type] = (byType[e.type] || 0) + 1;
var d = new Date(e.ts || Date.now());
var ds = d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
if (!memoryTree[ds]) memoryTree[ds] = { count: 0, types: {} };
memoryTree[ds].count++;
memoryTree[ds].types[e.type] = (memoryTree[ds].types[e.type] || 0) + 1;
if (e.type === 'script_save') ach.plays++;
if (e.type === 'script_vote') ach.votes++;
if (e.type === 'script_goal' && e.ref && e.ref.met) ach.goalsMet++;
if (e.type === 'script_hidden') ach.hiddenFound++;
if (e.type === 'script_random') ach.randomEvents++;
});
evs.slice(-5).forEach(function (e) { diaryLines.push({ date: new Date(e.ts || Date.now()).toISOString().slice(0, 10), text: e.summary || '' }); });
return { total: evs.length, byType: byType, recent: evs.slice(-10), diaryLines: diaryLines, memoryTree: memoryTree, achievements: ach };
};
var aeZInterface = function () {
return { status: 'Z 组已合入（window.GroupZ，otome_vote_v1 / otome_rewards_v1）；AE 投票同时调 GroupZ.voteEnding 写进 otome_vote_v1，成就口径以 Z 为准', achievementKey: 'otome_vote_v1', achievementMirrorKey: ACH_KEY, eventKey: EVENT_KEY, playsKey: PLAYS_KEY, voteShape: { votes: '{scriptId: {ending, votedAt, scriptTitle}}', votedEndings: '[{scriptId, scriptTitle, ending, votedAt}]' }, pointsRule: 'Z 口径：每次投票记一票进 otome_vote_v1.endingVotes（上限 20 条），首票得「结局之选」徽章，累计 3 票得「三部曲之选」；AE 镜像按每部剧本首次投票计 1 分展示，不与 Z 重复计分；小目标达成不另计成就分，只影响本场好感 ±5', eventTypes: ['script_round', 'script_hidden', 'script_random', 'script_goal', 'script_end', 'script_vote', 'script_save', 'game_match', 'gift', 'explore', 'pomodoro_done'], externalWrites: { game_match: '斗地主 _ddzScore（已接）', gift: '赠礼 giveGift（已接）', explore: '探险 applyExploreChoice（已接）', pomodoro_done: '番茄专注 focusEnd（已接）' }, readInterface: 'window.ScriptAE.summarizeEvents(window.ScriptAE.readEvents()) 供日记 / 记忆树 / 成就汇总读取；写接口 window.ScriptAE.logEvent(type, actor, summary, ref)' };
};
/* ── 回合制会话字段（老会话缺字段时补默认值，不丢已有进度）── */
var ensureRoundFields = function () {
if (!session) return;
if (session.roundPhase == null) session.roundPhase = 'dm';
if (session.round == null) session.round = 1;
if (!Array.isArray(session.roundLog)) session.roundLog = [];
if (!Array.isArray(session.hiddenThreads)) session.hiddenThreads = [];
if (!Array.isArray(session.randomEvents)) session.randomEvents = [];
if (!('goalMet' in session)) session.goalMet = null;
if (!('goalJudged' in session)) session.goalJudged = false;
if (!('vote' in session)) session.vote = null;
if (!session.playId) session.playId = uid();
if (!('youAction' in session)) session.youAction = null;
if (!('deckDraw' in session)) session.deckDraw = null;
};
var maybeTriggerHidden = function (sc) {
if (!session || !sc || !sc.hiddenThread) return null;
ensureRoundFields();
var node = sc.hiddenThread.node || 0;
if (session.sceneIdx !== node) return null;
var found = null;
(session.hiddenThreads || []).forEach(function (x) { if (x.node === node) found = x; });
if (found) return found;
var rec = { node: node, text: sc.hiddenThread.text || '', triggeredAt: Date.now() };
session.hiddenThreads.push(rec);
logEvent('script_hidden', getCharName(), '暗线提示出现（' + sc.title + ' 第 ' + (node + 1) + ' 幕）', { kind: 'hidden', scriptId: sc.id, node: node });
persistSession(session);
return rec;
};
var finishRoundSummary = function (sc, scene) {
ensureRoundFields();
var charAct = aeCharAction(scene);
var youAct = session.youAction || '静观其变，继续向前';
var summary = aeRoundSummary(sc, scene, charAct, youAct, getCharName());
session.roundLog.push({ round: session.round || 1, sceneId: scene.id, sceneTitle: scene.title, charAction: charAct, youAction: youAct, summary: summary });
session.log.push({ who: 'narr', text: summary });
var ev = aeMaybeRandomEvent(Math.random);
if (ev) {
session.randomEvents.push({ round: session.round || 1, text: ev, at: Date.now() });
logEvent('script_random', getCharName(), '随机事件：' + ev, { kind: 'random', scriptId: sc.id, round: session.round || 1 });
}
logEvent('script_round', getCharName(), '第 ' + (session.round || 1) + ' 轮完成：' + scene.title + '——' + youAct, { kind: 'round', scriptId: sc.id, round: session.round || 1 });
session.roundPhase = 'summary';
persistSession(session);
};
var saveKeyFactsRecord = function (script, ending, affection, keyFacts, archiveSummary, dateStr, finished) {
var now = Date.now();
var mem = { id: uid(), title: '' + script.title + ' · ' + ending.label, category: 'relationship', content: keyFacts.content, created: now, updated: now };
var gc = loadArr(GC_KEY); gc.push(mem); saveArr(GC_KEY, gc);
var refs = loadArr(SAVED_KEY);
refs.unshift({ id: mem.id, scriptId: script.id, scriptTitle: script.title, date: dateStr, ending: ending.label, affection: affection, summary: keyFacts.content.slice(0, 90), keyFacts: keyFacts.facts, archiveSummary: archiveSummary });
saveArr(SAVED_KEY, refs);
return mem;
};
var aePhaseCards = function (sc, scene) {
ensureRoundFields();
var phase = session.roundPhase || 'dm';
var h = '';
if (phase === 'dm') {
h += '<div class="sc-glass"><div class="sc-glass-tag">DM 开场 · 第' + (session.round || 1) + '轮 <span style="display:inline-block;margin-left:6px;padding:1px 7px;border:1px solid rgba(207,224,242,.4);border-radius:999px;font-size:10px;letter-spacing:1px;color:#e8f3ff;background:rgba(28,37,52,.85);">模板 DM</span></div><div style="font-size:13.5px;line-height:1.7;color:#e8f3ff;margin-top:4px;">' + esc(aeRoundDm(sc, scene, session.round || 1, getCharName())) + '</div><div style="font-size:11px;color:#9fb4c8;margin-top:4px;">' + AE_TEMPLATE_NOTE + ' · 转轮进入 char 的行动</div></div>';
} else if (phase === 'char') {
h += '<div class="sc-glass"><div class="sc-glass-tag">char 的行动</div><div style="font-size:13.5px;line-height:1.7;color:#e8f3ff;margin-top:4px;">' + esc(aeCharAction(scene)) + '</div><div style="font-size:11px;color:#9fb4c8;margin-top:4px;">' + AE_TEMPLATE_NOTE + ' · 转轮进入你的行动</div></div>';
} else if (phase === 'summary') {
var last = session.roundLog[session.roundLog.length - 1];
if (last) h += '<div class="sc-glass"><div class="sc-glass-tag">回合汇总 · 第' + last.round + '轮</div><div style="font-size:13.5px;line-height:1.7;color:#e8f3ff;margin-top:4px;">' + esc(last.summary) + '</div><div style="font-size:11px;color:#9fb4c8;margin-top:4px;">' + AE_TEMPLATE_NOTE + '</div></div>';
var re = (session.randomEvents || []).filter(function (x) { return x.round === (session.round || 1); });
re.forEach(function (x) { h += '<div class="sc-glass" style="margin-top:10px;"><div class="sc-glass-tag">随机事件（本地预置）</div><div style="font-size:13px;line-height:1.65;color:#e8f3ff;margin-top:4px;">' + esc(x.text) + '</div></div>'; });
}
var ht = null;
(session.hiddenThreads || []).forEach(function (x) { if (x.node === session.sceneIdx) ht = x; });
if (ht) h += '<div class="sc-glass" style="margin-top:10px;"><div class="sc-glass-tag">暗线提示（只出现一次）</div><div style="font-size:13px;line-height:1.65;color:#e8f3ff;margin-top:4px;">' + esc(ht.text) + '</div></div>';
return h;
};
var aeEndingExtra = function (sc, ending) {
if (!sc) return '<div class="sc-card"><p>剧本找不到了，复盘不可用。</p></div>';
ensureRoundFields();
var h = '';
h += '<div class="sc-glass" style="margin-top:10px;"><div style="font-size:13px;font-weight:700;color:#e8f3ff;margin-bottom:6px;">复盘（本场）</div>';
var ht = session.hiddenThreads || [];
var re = session.randomEvents || [];
if (ht.length) { h += '<div style="font-size:12.5px;line-height:1.7;color:#e8f3ff;">触发的暗线：</div>'; ht.forEach(function (x) { h += '<div style="font-size:12.5px;line-height:1.7;color:#e8f3ff;">· 第' + (x.node + 1) + '幕：' + esc(x.text) + '</div>'; }); }
else h += '<div style="font-size:12.5px;line-height:1.7;color:#8fa5b8;">本场没有触发暗线。</div>';
if (re.length) { h += '<div style="font-size:12.5px;line-height:1.7;color:#e8f3ff;margin-top:4px;">随机事件：</div>'; re.forEach(function (x) { h += '<div style="font-size:12.5px;line-height:1.7;color:#e8f3ff;">· 第' + x.round + '轮：' + esc(x.text) + '</div>'; }); }
else h += '<div style="font-size:12.5px;line-height:1.7;color:#8fa5b8;">本场没有随机事件。</div>';
h += '<div style="font-size:11px;color:#9fb4c8;margin-top:4px;">暗线只在指定节点出现一次；随机事件为本地预置，按概率触发。</div></div>';
h += '<div class="sc-card" style="margin-top:10px;"><h3>选一个最喜欢的结局</h3><p>多个结局都在下面，选一个最喜欢的，计入成就（同步记进 Z 组 otome_vote_v1；AE 镜像按每部剧本首次投票计 1 分）。</p><div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;">';
(sc.endings || []).forEach(function (e, i) { h += '<button class="sc-btn' + (session.vote === e.label ? ' warm' : ' ghost') + '" data-act="vote-ending" data-i="' + i + '">' + esc(e.label) + '</button>'; });
h += '</div>' + (session.vote ? '<p style="margin-top:8px;">你最喜欢的结局：' + esc(session.vote) + '（已计入成就）</p>' : '') + '</div>';
if (sc.charGoal && sc.charGoal.goal) {
h += '<div class="sc-card" style="margin-top:10px;"><h3>char 的小目标</h3><p>这段支线里，' + esc(getCharName()) + ' 的小目标是：' + esc(sc.charGoal.goal) + '。你来评判达成与否——达成好感 +5，未达成好感 −5。</p>';
if (session.goalJudged) { h += '<p style="margin-top:8px;">你的评判：' + (session.goalMet ? '达成（好感 +5）' : '未达成（好感 −5）') + '。' + esc(session.goalMet ? (sc.charGoal.doneBranch || '') : (sc.charGoal.failBranch || '')) + ' 当前好感 ' + session.affection + ' / 100。</p>'; }
else h += '<div style="display:flex;gap:8px;margin-top:10px;"><button class="sc-btn warm" data-act="goal-yes">达成了</button><button class="sc-btn ghost" data-act="goal-no">没达成</button></div>';
h += '</div>';
} else {
h += '<div class="sc-card" style="margin-top:10px;"><h3>char 的小目标</h3><p>这本剧本没有给 char 设小目标（老剧本或自定义剧本可能没有这一项）。</p></div>';
}
h += '<div style="font-size:11px;color:#9fb4c8;margin-top:8px;">保存记忆时：关键事实（主角、地点、结局、好感）写进归巢，其余情节折叠成摘要存在档案架里，不全塞进归巢。' + AE_TEMPLATE_NOTE + '。</div>';
return h;
};

/* ── 纯函数（可抽出做 Node 冒烟测试；不碰 DOM）── */
var allScripts = function () { return SCRIPT_BUILTINS.concat(loadArr(CUSTOM_KEY));};
var findScript = function (id) { var a = allScripts(); for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null;};
var computeEnding = function (script, affection) {
var ends = (script.endings || []).slice().sort(function (a, b) { return b.min - a.min;});
for (var i = 0; i < ends.length; i++) if (affection >= ends[i].min) return ends[i];
return ends.length? ends[ends.length - 1]: { min: 0, label: '结局', text: ''};
};
var validateScript = function (sc) {
var errs = [];
if (!sc ||!String(sc.title || '').trim()) errs.push('标题不能为空');
if (!sc ||!Array.isArray(sc.scenes) ||!sc.scenes.length) errs.push('至少要有一个场景');
(sc.scenes || []).forEach(function (s, i) {
if (!Array.isArray(s.lines) ||!s.lines.length) errs.push('第' + (i + 1) + '幕没有台词');
(s.lines || []).forEach(function (ln) { if (!String(ln.text || '').trim()) errs.push('第' + (i + 1) + '幕有一句空台词');});
if (s.choice) {
if (!String(s.choice.prompt || '').trim()) errs.push('第' + (i + 1) + '幕的选项没有问题');
if (!Array.isArray(s.choice.options) ||!s.choice.options.length || s.choice.options.length > 3) errs.push('第' + (i + 1) + '幕的选项要 1–3 个');
(s.choice.options || []).forEach(function (o) { if (!String(o.text || '').trim()) errs.push('第' + (i + 1) + '幕有一个空选项');});
}
});
if (!Array.isArray(sc.endings) || sc.endings.length < 2) errs.push('至少要有两个结局（好结局 / 普通结局）');
return errs;
};
var parseLines = function (text) {
var out = [];
String(text || '').split('\n').forEach(function (raw) {
var line = String(raw || '').trim(); if (!line) return;
var m = line.match(/^(.{1,6})[：:]\s*(.+)$/);
if (m) {
var who = (m[1] === '你')? 'you': ((m[1] === '旁白' || m[1] === '叙述')? 'narr': 'char');
out.push({ who: who, text: m[2]});
} else out.push({ who: 'narr', text: line});
});
return out;
};
var parseOptions = function (text) {
var out = [];
String(text || '').split('\n').forEach(function (raw) {
var line = String(raw || '').trim(); if (!line) return;
var parts = line.split('|').map(function (x) { return String(x || '').trim();});
var aff = 0; var mm = (parts[1] || '').match(/([+-]?\d+)/); if (mm) aff = parseInt(mm[1], 10);
out.push({ text: parts[0] || '', affection: aff, reply: parts[2] || ''});
});
return out;
};
var buildMemoryContent = function (script, ending, affection, log, moments, dateStr, finished) {
var lines = [];
lines.push('' + script.title);
lines.push('日期：' + dateStr + (finished? '': '（未演完，中途保存）'));
lines.push('背景：' + (script.setting || script.desc || ''));
var keys = (moments || []).filter(function (x) { return x;});
if (keys.length) { lines.push('关键情节：'); keys.forEach(function (k) { lines.push('· ' + k);});}
var quotes = (log || []).filter(function (l) { return l.who === 'char';}).slice(-2);
if (quotes.length) { lines.push('他说：'); quotes.forEach(function (q) { lines.push('「' + q.text.replace(/[「」]/g, '') + '」');});}
lines.push('结局：' + ending.label + '（好感 ' + affection + '/100）');
lines.push(ending.text || '');
return lines.join('\n');
};
var saveMemoryRecord = function (script, ending, affection, log, moments, dateStr, finished) {
var content = buildMemoryContent(script, ending, affection, log, moments, dateStr, finished);
var now = Date.now();
var mem = { id: uid(), title: '' + script.title + ' · ' + ending.label, category: 'relationship', content: content, created: now, updated: now};
var gc = loadArr(GC_KEY); gc.push(mem); saveArr(GC_KEY, gc);
var refs = loadArr(SAVED_KEY);
refs.unshift({ id: mem.id, scriptId: script.id, scriptTitle: script.title, date: dateStr, ending: ending.label, affection: affection, summary: content.slice(0, 90)});
saveArr(SAVED_KEY, refs);
return mem;
};
var deleteSavedRecord = function (refId) {
saveArr(SAVED_KEY, loadArr(SAVED_KEY).filter(function (r) { return r.id!== refId;}));
saveArr(GC_KEY, loadArr(GC_KEY).filter(function (m) { return m.id!== refId;}));
};
var clearSession = function () { try { localStorage.removeItem(SESSION_KEY);} catch (e) {}};
var loadSession = function () { try { var v = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); return v && v.scriptId? v: null;} catch (e) { return null;}};
var persistSession = function (s) { try { localStorage.setItem(SESSION_KEY, JSON.stringify(s));} catch (e) {}};

/* ── 此刻 QQ 小人设计语言的 Live2D 风格立绘（圆头、刘海、大眼睛）── */
var charSvg = function (look, affection) {
var hair = (look && look.hair) || '#3a2a1e'; var eye = (look && look.eye) || '#2b2b2b';
var blush = (affection || 0) >= 50? '0.85': '0.4';
var heart = (affection || 0) >= 60? '<path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" transform="translate(92,10) scale(0.9)" fill="#d96a6a"/>': '';
return '<svg viewBox="0 0 120 150" style="width:100%;height:100%;display:block;" aria-label="主角立绘">'
+ '<path d="M22 150 C22 122 36 108 60 108 C84 108 98 122 98 150 Z" fill="#e8c9a8"/>'
+ '<path d="M52 108 L60 122 L68 108 Z" fill="#fff7ee"/>'
+ '<circle cx="60" cy="56" r="36" fill="' + esc(hair) + '"/>'
+ '<circle cx="60" cy="64" r="30" fill="#ffe9d6"/>'
+ '<path d="M30 62 Q32 30 60 28 Q88 30 90 62 Q84 46 74 52 Q70 38 60 40 Q50 38 46 52 Q36 46 30 62 Z" fill="' + esc(hair) + '"/>'
+ '<path d="M60 26 Q63 14 70 12 Q64 20 62 26 Z" fill="' + esc(hair) + '"/>'
+ '<ellipse cx="48" cy="66" rx="5.5" ry="7.5" fill="' + esc(eye) + '"/>'
+ '<ellipse cx="72" cy="66" rx="5.5" ry="7.5" fill="' + esc(eye) + '"/>'
+ '<circle cx="50" cy="63.5" r="2" fill="#fff"/><circle cx="74" cy="63.5" r="2" fill="#fff"/>'
+ '<path d="M42 56 Q48 53 54 56" stroke="' + esc(hair) + '" stroke-width="1.6" fill="none" stroke-linecap="round"/>'
+ '<path d="M66 56 Q72 53 78 56" stroke="' + esc(hair) + '" stroke-width="1.6" fill="none" stroke-linecap="round"/>'
+ '<ellipse cx="40" cy="78" rx="6" ry="3.6" fill="#f2a0a0" opacity="' + blush + '"/>'
+ '<ellipse cx="80" cy="78" rx="6" ry="3.6" fill="#f2a0a0" opacity="' + blush + '"/>'
+ '<path d="M54 84 Q60 89.5 66 84" stroke="#c97a5e" stroke-width="1.8" fill="none" stroke-linecap="round"/>' + heart + '</svg>';
};

/* ── 2D 阅读机样式：暖光吊灯 + 屏幕框 + 胶片条 + 转轮 + 旋钮 ── */
var SC_CSS = '<style>'
+ '.sc-wrap{background:radial-gradient(ellipse 200px 90px at 50% 0%,rgba(120,180,255,.16),transparent 70%),linear-gradient(180deg,#1c2534 0%,#0b0f16 100%);border-radius:18px;padding:14px 12px 16px;position:relative;}'
+ '.sc-lamprow{display:flex;align-items:flex-end;justify-content:center;gap:10px;margin-bottom:6px;min-height:34px;}'
+ '.sc-machine{background:linear-gradient(180deg,#232e40,#141c2a);border-radius:20px;padding:12px;box-shadow:0 10px 26px rgba(0,0,0,.5),inset 0 1px 0 rgba(207,224,242,.12);position:relative;z-index:1;}'
+ '.sc-screen{border:5px solid #0a0e14;border-radius:14px;overflow:hidden;background:#0b0f16;min-height:300px;position:relative;}'
+ '.sc-stage{height:300px;position:relative;display:flex;flex-direction:column;}'
+ '.sc-scene{flex:1;position:relative;overflow:hidden;}'
+ '.sc-standee{position:absolute;right:8px;bottom:0;width:118px;height:148px;filter:drop-shadow(0 4px 8px rgba(0,0,0,.35));}'
+ '.sc-scene-tag{position:absolute;left:10px;top:10px;background:rgba(0,0,0,.45);color:#ffe9c4;font-size:11px;padding:3px 9px;border-radius:20px;letter-spacing:1px;}'
+ '.sc-dialog{position:absolute;left:0;right:0;bottom:0;background:rgba(13,18,28,.94);border-top:1px solid #2e3a4a;padding:10px 12px 32px;min-height:86px;} /* GROUP-BM BM-2：底垫 10px→32px，避开 Home 条 */'
+ '.sc-who{font-size:12px;font-weight:700;color:#a8c8e8;margin-bottom:3px;}'
+ '.sc-line{font-size:14.5px;line-height:1.65;color:#e8f3ff;margin:0;}'
+ '.sc-aff{position:absolute;right:10px;top:10px;background:rgba(0,0,0,.45);color:#ffd9a0;font-size:11px;padding:3px 9px;border-radius:20px;}'
+ '.sc-film{display:flex;gap:6px;overflow-x:auto;padding:10px 2px 4px;scroll-behavior:smooth;}'
+ '.sc-frame{flex:0 0 auto;width:52px;border:2px solid #3a4a63;border-radius:6px;background:#141c2a;color:#a8c8e8;font-size:10px;text-align:center;padding:6px 2px;cursor:pointer;}'
+ '.sc-frame.on{border-color:#cfe0f2;background:#1c2534;color:#e8f3ff;box-shadow:0 0 10px rgba(120,180,255,.35);}'
+ '.sc-frame.done{border-color:#5a7a9a;}'
+ '.sc-frame.holes{display:block;letter-spacing:2px;color:#5a7a9a;font-size:8px;}'
+ '.sc-controls{display:flex;align-items:center;gap:10px;margin-top:10px;}'
+ '.sc-wheel{width:64px;height:64px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#2e3a4a,#1c2534 70%);border:3px solid #cfe0f2;color:#e8f3ff;font-size:22px;cursor:pointer;flex-shrink:0;box-shadow:0 4px 10px rgba(0,0,0,.4),0 0 14px rgba(120,180,255,.35);transition:transform .5s ease;position:relative;}'
+ '.sc-wheel::before{content:"";position:absolute;left:50%;top:5px;width:8px;height:8px;margin-left:-4px;background:#fff;transform:rotate(45deg);box-shadow:0 0 8px 2px rgba(190,220,255,.55);}'
+ '.sc-wheel:disabled{opacity:.45;cursor:default;}'
+ '.sc-knob{width:46px;height:46px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#2e3a4a,#1c2534 70%);border:3px solid #cfe0f2;color:#e8f3ff;font-size:17px;cursor:pointer;flex-shrink:0;box-shadow:0 0 10px rgba(120,180,255,.25);}'
+ '.sc-ctl-note{flex:1;font-size:11.5px;color:#a8c8e8;line-height:1.6;}'
+ '.sc-opt{display:block;width:100%;text-align:left;background:#232e40;border:0;border-radius:0;padding:13px 30px;margin-top:8px;font-size:14px;line-height:1.5;color:#fff;cursor:pointer;position:relative;clip-path:polygon(10px 0,100% 0,calc(100% - 10px) 100%,0 100%);filter:var(--jb-edge-sh);}'
+ '.sc-opt:hover{background:#2a3648;}'
+ '.sc-opt::before{content:"";position:absolute;left:12px;top:50%;width:6px;height:6px;margin-top:-3px;background:#fff;transform:rotate(45deg);}'
+ '.sc-opt::after{content:"";position:absolute;right:12px;top:50%;width:8px;height:14px;margin-top:-7px;background:linear-gradient(180deg,#fff,rgba(255,255,255,.75));clip-path:polygon(0 0,0 100%,100% 50%);}'
+ '.sc-opt .aff{float:right;color:#a8c8e8;font-size:12px;}'
+ '.sc-opt.aff{float:right;color:#a8c8e8;font-size:12px;}'
+ '.sc-tabrow{display:flex;gap:8px;margin:12px 0;}'
+ '.sc-tab{flex:1;text-align:center;padding:9px 4px;border:0;border-radius:0;background:rgba(28,37,52,.5);font-size:13px;color:#9fb4c8;cursor:pointer;clip-path:polygon(8px 0,100% 0,calc(100% - 8px) 100%,0 100%);}'
+ '.sc-tab.on{background:#1c2534;color:#e8f3ff;filter:var(--jb-edge-sh);}'
+ '.sc-card{background:#1c2534;border:1px solid rgba(207,224,242,.16);border-radius:16px;padding:13px 14px;margin-bottom:10px;box-shadow:0 3px 12px rgba(0,0,0,.3);}'
+ '.sc-card h3{margin:0 0 4px;font-size:16px;}'
+ '.sc-card p{margin:0;font-size:13px;line-height:1.65;color:#b8c8d8;}'
+ '.sc-card.meta{font-size:11px;color:#8fa5b8;margin-top:6px;}'
+ '.sc-btn{position:relative;display:inline-block;background:linear-gradient(180deg,#232e40,#141c2a);color:#e8f3ff;border:0;border-radius:0;padding:9px 14px;font-size:13.5px;font-weight:700;letter-spacing:.12em;cursor:pointer;clip-path:polygon(10px 0,100% 0,calc(100% - 10px) 100%,0 100%);filter:var(--jb-edge-sh);transition:filter .15s ease,transform .15s ease;}'
+ '.sc-btn.ghost{background:rgba(28,37,52,.4);color:#e8f3ff;}'
+ '.sc-btn.warm{background:linear-gradient(180deg,var(--jb-navy-1,#2e3a4a),var(--jb-navy-2,#1c2534));color:#e8f3ff;padding-left:30px;}'
+ '.sc-btn.warm::before{content:"";position:absolute;left:12px;top:50%;width:8px;height:8px;margin-top:-4px;background:#fff;transform:rotate(45deg);}'
+ '.sc-btn.danger{background:linear-gradient(180deg,#3a2530,#241821);color:#ffd9d2;filter:var(--jb-edge-red);}'
+ '.sc-btn:active{filter:brightness(.82) var(--jb-edge-sh);transform:translateY(1px);}'
+ '.sc-btn.danger:active{filter:brightness(.82) var(--jb-edge-red);transform:translateY(1px);}'
+ '.sc-btn:disabled{opacity:.45;filter:var(--jb-edge-sh);}'
+ '.sc-btn.danger:disabled{opacity:.45;filter:var(--jb-edge-red);}'
+ '.sc-btn.warm.on{filter:var(--jb-edge-sh) drop-shadow(0 0 26px rgba(120,180,255,.5));}'
+ '.sc-btn.warm.jb-cta{min-height:48px;box-sizing:border-box;font-size:15px;padding:12px 36px;background-image:url("data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20width=%22120%22%20height=%22120%22%3E%3Cfilter%20id=%22n%22%3E%3CfeTurbulence%20type=%22fractalNoise%22%20baseFrequency=%220.9%22%20numOctaves=%222%22/%3E%3CfeColorMatrix%20type=%22saturate%22%20values=%220%22/%3E%3C/filter%3E%3Crect%20width=%22120%22%20height=%22120%22%20filter=%22url(%23n)%22%20opacity=%220.05%22/%3E%3C/svg%3E"),radial-gradient(circle,var(--jb-dot,rgba(210,228,248,.16)) 1px,transparent 1.4px),linear-gradient(180deg,var(--jb-navy-1,#2e3a4a),var(--jb-navy-2,#1c2534));background-size:auto,7px 7px,auto;filter:var(--jb-edge-sh) drop-shadow(0 0 18px var(--jb-glow,rgba(120,180,255,.35)));}'
+ '.sc-btn.warm.jb-cta::before{width:10px;height:10px;margin-top:-5px;box-shadow:0 0 10px 3px rgba(190,220,255,.55),0 0 0 6px rgba(210,228,248,.18);}'
+ '.sc-btn.warm.jb-cta::after{content:"";position:absolute;right:14px;top:50%;width:12px;height:20px;margin-top:-10px;background:linear-gradient(180deg,#fff,rgba(255,255,255,.75));clip-path:polygon(0 0,0 100%,100% 50%);}'
+ '.sc-btn.warm.jb-cta:active{filter:brightness(.82) var(--jb-edge-sh);transform:translateY(1px);}'
+ '.sc-btn.warm.jb-cta:disabled{opacity:.45;filter:var(--jb-edge-sh);background-image:linear-gradient(180deg,var(--jb-navy-1,#2e3a4a),var(--jb-navy-2,#1c2534));}'
+ '.jb-tx{display:inline-block;transform:skewX(-6deg);letter-spacing:.12em;color:#eaf4ff;}'
+ '@supports ((-webkit-background-clip:text) or (background-clip:text)){.jb-tx{background:linear-gradient(180deg,var(--jb-ice-1,#e8f3ff),var(--jb-ice-2,#a8c8e8));-webkit-background-clip:text;background-clip:text;color:transparent;}}'
+ '.jb-tx .jb-lead{font-size:120%;color:#bcd9f5;}'
 + '.sc-2dnote{font-size:11px;color:#8fa5b8;text-align:center;margin-top:6px;}'
+ '.sc-can{background:linear-gradient(180deg,#1c2534,#141c2a);border-radius:12px;padding:11px 13px;margin-bottom:9px;color:#ffe9c4;cursor:pointer;}'
+ '.sc-can.t{font-size:14px;font-weight:600;}'
+ '.sc-can.m{font-size:11.5px;color:#a8c8e8;margin-top:3px;line-height:1.5;}'
+ '.sc-field{display:grid;gap:5px;margin-bottom:11px;}'
+ '.sc-field label{font-size:12px;color:#9fb4c8;}'
+ '.sc-field input,.sc-field textarea{border:1px solid #3a4a63;border-radius:10px;padding:9px 11px;background:#141c2a;color:#e8f3ff;width:100%;box-sizing:border-box;}'
+ '.sc-field textarea{min-height:74px;resize:vertical;line-height:1.6;}'
+ '.sc-notice{margin:0 0 10px;padding:9px 12px;background:rgba(28,37,52,.85);border:1px solid rgba(207,224,242,.3);border-radius:12px;font-size:12.5px;line-height:1.6;color:#e8f3ff;}'
+ '.sc-screen-title{color:#ffe9c4;text-align:center;padding:74px 18px 0;}'
+ '.sc-screen-title h2{margin:0 0 8px;font-size:22px;letter-spacing:2px;}'
+ '.sc-screen-title p{margin:0;font-size:13px;line-height:1.7;color:#a8c8e8;}'
+ '.sc-cover-emoji{font-size:40px;margin-bottom:8px;}'
 + '.sc-glass{background:rgba(28,37,52,.55);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border:1px solid rgba(207,224,242,.25);border-radius:16px;padding:13px 14px;box-shadow:0 4px 16px rgba(0,0,0,.3);}'
 + '.sc-3d{position:absolute;inset:0;z-index:0;pointer-events:none;overflow:hidden;border-radius:18px;}'
 + '.sc-3d canvas{width:100%;height:100%;display:block;}'
 + '.sc-reel{width:34px;height:34px;border-radius:50%;background:repeating-conic-gradient(#3a4a63 0 18deg,#1c2534 18deg 36deg);border:3px solid #0a0e14;box-shadow:0 2px 6px rgba(0,0,0,.35);flex-shrink:0;position:relative;}'
 + '.sc-reel:after{content:"";position:absolute;left:50%;top:50%;width:10px;height:10px;margin:-5px 0 0 -5px;border-radius:50%;background:#c9a86a;border:2px solid #0a0e14;}'
 + '.sc-lamprow .sc-reel:first-child{animation:jb-spin 24s linear infinite;}'
 + '.sc-lamprow .sc-reel:last-child{animation:jb-spin-rev 24s linear infinite;}'
 + '.sc-console{display:flex;align-items:center;gap:8px;margin-top:10px;padding:8px 10px;border-radius:12px;background:rgba(0,0,0,.35);color:#cfe0f2;font-size:11px;letter-spacing:2px;}'
 + '.sc-console .sc-knobdot{width:16px;height:16px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#2e3a4a,#1c2534 70%);border:2px solid #0a0e14;flex-shrink:0;}'
 + '.sc-console .sc-3d-toggle{margin-left:auto;letter-spacing:0;}'
 + '.sc-cast{margin-top:12px;}'
 + '.sc-cast-head{display:flex;align-items:baseline;gap:8px;margin-bottom:8px;}'
 + '.sc-cast-head b{font-size:14px;color:#e8f3ff;}'
 + '.sc-cast-head span{font-size:12px;color:#a8c8e8;}'
 + '.sc-cast-strip{display:flex;gap:10px;overflow-x:auto;padding:4px 2px 10px;scroll-snap-type:x mandatory;-webkit-overflow-scrolling:touch;scrollbar-width:thin;}'
 + '.sc-cast-card{flex:0 0 108px;scroll-snap-align:center;background:rgba(28,37,52,.6);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border:1px solid rgba(207,224,242,.25);border-radius:16px;padding:12px 8px;text-align:center;cursor:pointer;box-shadow:0 3px 10px rgba(0,0,0,.3);}'
 + '.sc-cast-card.on{border-color:#cfe0f2;background:rgba(28,37,52,.85);box-shadow:0 4px 16px rgba(120,180,255,.25);}'
 + '.sc-cast-av{width:52px;height:52px;margin:0 auto 6px;border-radius:50%;background:linear-gradient(155deg,#8a7bb8,#5e4e8a);color:#fff;display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:700;}'
 + '.sc-cast-av img{width:100%;height:100%;object-fit:cover;border-radius:inherit;display:block;}'
 + '.sc-cast-name{font-size:13px;font-weight:700;color:#e8f3ff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}'
 + '.sc-cast-sub{font-size:11px;color:#a8c8e8;margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}'
 + '.sc-cast-arrow{flex:0 0 auto;align-self:center;width:34px;height:34px;border-radius:50%;background:rgba(28,37,52,.55);backdrop-filter:blur(10px);border:1px solid rgba(207,224,242,.25);color:#cfe0f2;font-size:16px;cursor:pointer;}'
 + '.sc-mode-row{display:flex;gap:8px;margin-top:10px;}'
 + '.sc-mode-row .sc-btn{flex:1;padding:12px 10px;font-size:14px;}'
 + '.sc-mode-row .sc-btn.warm{padding-left:28px;}'
 + '.sc-cast-empty{background:rgba(28,37,52,.55);backdrop-filter:blur(12px);border:1px solid rgba(207,224,242,.25);border-radius:16px;padding:16px 14px;text-align:center;color:#9fb4c8;font-size:13px;line-height:1.8;}'
 + '.sc-vnrow{display:flex;gap:8px;align-items:center;background:#1c2534;border:1px solid rgba(207,224,242,.16);border-radius:16px;padding:12px 14px;margin-bottom:10px;}'
 + '.sc-glass .sc-glass-tag{font-size:11px;color:#9fb4c8;letter-spacing:2px;}'
 + '.gd-root[data-gd="script"]{--jb-navy-1:#2e3a4a;--jb-navy-2:#1c2534;--jb-edge:#cfe0f2;--jb-ice-1:#e8f3ff;--jb-ice-2:#a8c8e8;--jb-glow:rgba(120,180,255,.35);--jb-dot:rgba(210,228,248,.16);--jb-gold:#c9a86a;--jb-edge-sh:drop-shadow(1px 0 0 #cfe0f2) drop-shadow(-1px 0 0 #cfe0f2) drop-shadow(0 1px 0 #cfe0f2) drop-shadow(0 -1px 0 #cfe0f2);--jb-edge-red:drop-shadow(1px 0 0 #ff9d8a) drop-shadow(-1px 0 0 #ff9d8a) drop-shadow(0 1px 0 #ff9d8a) drop-shadow(0 -1px 0 #ff9d8a);background:#0b0f16;color:#e8f3ff;padding-bottom:calc(18px + env(safe-area-inset-bottom));}'
 + '.gd-root[data-gd="script"] .gd-body{padding:6px 12px 24px;}'
 + '.gd-root[data-gd="script"] .gd-note{margin:7px 12px 0;padding:7px 9px;font-size:10px;line-height:1.45;background:#1c2534;border-color:rgba(207,224,242,.16);color:#a8c8e8;}'
 + '.sys-app-window .gd-root[data-gd="script"] .sc-btn.ghost{color:#e8f3ff;}'
 + '.sys-app-window .gd-root[data-gd="script"] .sc-btn.danger{color:#ffd9d2;}'
 + '.sys-app-window .sc-opt{color:#fff;}'
 + '.sys-app-window .sc-wheel{color:#e8f3ff;}'
 + '.sys-app-window .sc-knob{color:#e8f3ff;}'
 + '.sys-app-window .sc-cast-arrow{color:#cfe0f2;}'
 + '.gd-root[data-gd="script"] .pm-mode-line{color:#8fa5b8;}'
 + '.gd-root[data-gd="script"] .sc-tabrow{display:flex;gap:6px;overflow-x:auto;margin:10px 0;padding-bottom:2px;}'
 + '.gd-root[data-gd="script"] .sc-tab{flex:0 0 auto;padding:8px 12px;border-radius:0;font-size:12px;}'
 + '.gd-root[data-gd="script"] .sc-wrap{padding:8px;border-radius:18px;background:#141c2a;box-shadow:0 5px 20px rgba(0,0,0,.3);}'
 + '.gd-root[data-gd="script"] .sc-lamprow{min-height:18px;margin-bottom:4px;}'
 + '.gd-root[data-gd="script"] .oa-home-machine{background:#101725;border:1px solid rgba(207,224,242,.18);box-shadow:0 5px 20px rgba(0,0,0,.3);}'
 + '.gd-root[data-gd="script"] .oa-home-machine .sc-lamprow{justify-content:space-around;}'
 + '.gd-root[data-gd="script"] .oa-home-machine .sc-machine{background:#1c2534;border:1px solid rgba(207,224,242,.18);box-shadow:0 6px 18px rgba(0,0,0,.35),inset 0 1px 0 rgba(207,224,242,.12);}'
 + '.gd-root[data-gd="script"] .oa-home-machine .sc-screen{height:170px;min-height:0;border-width:4px;border-radius:13px;}'
 + '.gd-root[data-gd="script"] .oa-home-machine .sc-stage{height:170px;}'
 + '.gd-root[data-gd="script"] .sc-console,.gd-root[data-gd="script"] .sc-2dnote,.gd-root[data-gd="script"] .sc-3d-toggle{display:none!important;}'
 + '.oa-cast-hero{display:flex;align-items:center;gap:11px;padding:10px 12px;background:#1c2534;border:1px solid rgba(207,224,242,.16);border-radius:17px;box-shadow:0 3px 12px rgba(0,0,0,.3);cursor:pointer;}'
 + '.oa-cast-portrait{width:48px;height:48px;border-radius:15px;flex:none;overflow:hidden;display:flex;align-items:center;justify-content:center;background:linear-gradient(145deg,#2e3a4a,#1c2534);color:#fff;font-size:22px;font-weight:700;}'
 + '.oa-cast-portrait img{width:100%;height:100%;object-fit:cover;}'
 + '.oa-cast-meta{flex:1;min-width:0;}'
 + '.oa-cast-meta small{display:block;color:#8fa5b8;font-size:10px;letter-spacing:1.5px;}'
 + '.oa-cast-meta b{display:block;margin-top:3px;color:#e8f3ff;font-size:16px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}'
 + '.oa-cast-actions{display:flex;flex-direction:column;gap:5px;}'
 + '.oa-cast-actions button{border:1px solid rgba(207,224,242,.25);background:#141c2a;color:#cfe0f2;border-radius:10px;padding:6px 8px;font-size:11px;white-space:nowrap;}'
 + '.oa-reel-shelf{display:flex;gap:9px;overflow-x:auto;padding:8px 1px 7px;scroll-snap-type:x mandatory;-webkit-overflow-scrolling:touch;}'
 + '.oa-reel-card{flex:0 0 82px;scroll-snap-align:center;border:1px solid rgba(207,224,242,.25);border-radius:10px;padding:5px 5px 7px;background:#1c2534;color:#e8f3ff;cursor:pointer;position:relative;box-shadow:0 3px 8px rgba(0,0,0,.3);}'
 + '.oa-reel-card:before,.oa-reel-card:after{content:"• • •";display:block;color:#5a7a9a;font-size:6px;letter-spacing:1px;white-space:nowrap;overflow:hidden;height:8px;line-height:8px;}'
 + '.oa-reel-card.on{outline:2px solid #cfe0f2;outline-offset:1px;background:#2a3648;box-shadow:0 0 12px rgba(120,180,255,.3);}'
 + '.oa-reel-art{height:57px;border-radius:5px;background:linear-gradient(145deg,#2e3a4a,#1c2534);display:flex;align-items:flex-end;justify-content:center;color:#fff;font-size:10px;font-weight:700;text-align:center;overflow:hidden;text-shadow:0 1px 4px #000;padding:4px;box-sizing:border-box;}'
 + '.oa-reel-label{font-size:10px;line-height:1.25;text-align:center;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#c9a86a;}'
 + '.oa-home-caption{display:flex;justify-content:space-between;align-items:center;margin:8px 32px 4px;color:#8fa5b8;font-size:11px;}'
 + '.oa-home-actions{display:flex;gap:7px;align-items:stretch;margin-top:8px;}'
 + '.oa-home-actions .sc-btn{flex:1;min-width:0;padding:10px 7px;font-size:12px;}'
 + '.oa-home-modes{display:flex;gap:8px;margin-top:8px;}'
 + '.oa-home-modes .sc-btn{flex:1;text-align:center;padding:9px 6px;font-size:12px;}'
 + '.oa-home-modes .sc-btn.warm{padding-left:28px;}'
 + '.oa-import-note{font-size:10.5px;color:#8fa5b8;line-height:1.55;margin:7px 2px 0;}'
 + '.oa-stage-cover{position:absolute;inset:0;background-position:center;background-size:cover;display:flex;align-items:center;justify-content:center;cursor:pointer;}'
 + '.oa-stage-cover:after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(20,17,13,.08),rgba(20,17,13,.64));}'
 + '.oa-stage-cover-info{position:relative;z-index:1;text-align:center;color:#fff;padding:16px 20px;width:100%;box-sizing:border-box;text-shadow:0 2px 8px rgba(0,0,0,.55);}'
 + '.oa-stage-cover-info h2{font-size:21px;letter-spacing:1px;margin:0 0 6px;}'
 + '.oa-stage-cover-info p{font-size:11px;line-height:1.55;margin:0;color:rgba(255,255,255,.9);}'
 + '.oa-cover-change{position:absolute;z-index:2;top:9px;right:9px;border:1px solid rgba(255,255,255,.65);background:rgba(20,17,13,.36);color:#fff;border-radius:999px;padding:6px 9px;font-size:10px;}'
 + '.oa-home-empty{height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;color:#f7ead3;padding:18px;box-sizing:border-box;}'
 + '.oa-home-empty b{font-size:18px;margin-bottom:5px;}'
 + '.oa-home-empty span{font-size:11px;line-height:1.6;color:#e3d2b6;}'
 + '.oa-play-castline{display:flex;align-items:center;gap:8px;padding:7px 10px;margin-bottom:8px;background:#1c2534;border:1px solid rgba(207,224,242,.16);border-radius:12px;color:#e8f3ff;font-size:12px;}'
 + '.oa-play-castline .sc-btn{padding:6px 10px;font-size:11px;clip-path:polygon(6px 0,100% 0,calc(100% - 6px) 100%,0 100%);}'
 + '.oa-play-castline img{width:28px;height:28px;border-radius:9px;object-fit:cover;}'
 + '.sc-standee img.oa-character-sprite{width:100%;height:100%;object-fit:contain;object-position:center bottom;}'
 + '@media(max-width:360px){.gd-root[data-gd="script"] .gd-body{padding-left:8px;padding-right:8px;}.oa-home-actions .sc-btn{font-size:11px;padding-left:4px;padding-right:4px;}.oa-cast-actions button{font-size:10px;padding:6px;}}'
 + '.jb-vortex{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:0;}'
 + '.jb-vortex-spin{position:absolute;left:50%;top:50%;width:320px;height:320px;margin:-160px 0 0 -160px;animation:jb-spin 60s linear infinite;}'
 + '.jb-ribbon{position:absolute;left:50%;top:50%;height:26px;background-image:radial-gradient(circle 2px at 8px 4px,rgba(11,15,22,.85) 2px,transparent 2.6px),radial-gradient(circle 2px at 8px 22px,rgba(11,15,22,.85) 2px,transparent 2.6px),repeating-linear-gradient(90deg,rgba(232,243,255,.6) 0 1px,transparent 1px 24px),linear-gradient(180deg,rgba(207,224,242,.42),rgba(207,224,242,.24));background-size:16px 26px,16px 26px,auto,auto;background-repeat:repeat-x,repeat-x,repeat,no-repeat;border-top:1px solid rgba(207,224,242,.75);border-bottom:1px solid rgba(207,224,242,.75);border-radius:3px;}'
 + '.jb-ribbon.jb-r1{width:200px;margin:-13px 0 0 -100px;transform:rotate(-24deg) translateY(-38px);}'
 + '.jb-ribbon.jb-r2{width:210px;margin:-13px 0 0 -105px;transform:rotate(16deg) translateY(34px);}'
 + '.jb-ribbon.jb-r3{width:170px;margin:-13px 0 0 -85px;transform:rotate(66deg) translateY(-4px);}'
 + '.jb-gear{position:absolute;left:56%;top:52%;width:120px;height:120px;margin:-60px 0 0 -60px;animation:jb-spin-rev 40s linear infinite;transform-box:fill-box;transform-origin:center;filter:drop-shadow(0 0 6px rgba(190,220,255,.4));}'
 + '.jb-ripple{position:absolute;left:50%;bottom:6px;width:150px;height:26px;margin-left:-75px;border:1px solid rgba(207,224,242,.8);border-radius:50%;animation:jb-ripple 8s ease-out infinite;}'
 + '.jb-ripple.jb-rp2{animation-delay:4s;}'
 + '.jb-shard{position:absolute;width:18px;height:24px;background:rgba(168,200,232,.5);clip-path:polygon(50% 0,100% 38%,82% 100%,18% 100%,0 38%);animation:jb-float 12s ease-in-out infinite alternate;}'
 + '.jb-shard.jb-s1{left:12%;top:16%;animation-delay:-2s;}'
 + '.jb-shard.jb-s2{left:82%;top:12%;width:13px;height:18px;animation-delay:-5s;}'
 + '.jb-shard.jb-s3{left:70%;top:64%;width:16px;height:21px;animation-delay:-8s;}'
 + '.jb-shard.jb-s4{left:22%;top:68%;width:12px;height:16px;animation-delay:-4s;}'
 + '.jb-shard.jb-s5{left:48%;top:8%;width:11px;height:15px;animation-delay:-10s;}'
 + '.jb-beam{position:absolute;top:28px;left:50%;width:170px;height:100%;margin-left:-85px;background:linear-gradient(180deg,rgba(232,243,255,.45),rgba(232,243,255,.12) 45%,transparent 75%);pointer-events:none;z-index:2;}'
 + '@keyframes jb-spin{to{transform:rotate(360deg);}}'
 + '@keyframes jb-spin-rev{to{transform:rotate(-360deg);}}'
 + '@keyframes jb-ripple{0%{transform:scale(.6);opacity:.8;}100%{transform:scale(1.4);opacity:0;}}'
 + '@keyframes jb-float{from{transform:translateY(-5px) rotate(-6deg);}to{transform:translateY(6px) rotate(8deg);}}'
 + '@media (prefers-reduced-motion:reduce){.jb-vortex,.jb-vortex-spin,.jb-gear,.jb-ripple,.jb-shard,.sc-lamprow .sc-reel:first-child,.sc-lamprow .sc-reel:last-child{animation:none;}.sc-wheel{transition:none;}}'
 + '</style>';

/* ── 界面状态 ── */
var view = 'reels';
var selId = (SCRIPT_BUILTINS[0] && SCRIPT_BUILTINS[0].id) || ''; // [AJ] 内置剧本已清空，无默认卷
var session = loadSession();
var detailId = null;
var playSearch = '';
var homeDeckDraw = null;
var detailPlayId = null;
var editId = null;
var editDraft = null;
var notice = '';
var charName = getCharName();
var look = getLook();
var homeWorkSel = '';
var _jbWheelDeg = 0; /* [JB] 转轮累计转角：每推一回合 +60°，放映内保持 */

var filmStrip = function (frames, current) {
var h = '<div class="sc-film">';
frames.forEach(function (f, i) {
var cls = 'sc-frame' + (i === current? ' on': '') + (i < current? ' done': '');
h += '<div class="' + cls + '" data-act="frame" data-i="' + i + '"><span class="holes">• • • •</span>' + esc(f) + '<span class="holes">• • • •</span></div>';
});
return h + '</div>';
};
var machineTop = function (inner, extraClass) {
/* [GROUP-FIX9] 机器外壳：顶部是吊灯（SVG）+ 两侧转轮（CSS 辐条圆盘），底部是旋钮面板
   （三个装饰旋钮 + 机名 + 3D 开关）；[data-oa-3d] 是 3D 场景挂载点，大屏才有内容，
   画布盖在暖底上、机器面板之下，只露机器周围的环境（悬挂臂、转轮、灯晕、台面）。 */
return '<div class="sc-wrap' + (extraClass ? ' ' + extraClass : '') + '"><div class="sc-3d" data-oa-3d></div><div class="jb-beam" aria-hidden="true"></div>'
+ '<div class="sc-lamprow"><span class="sc-reel" aria-hidden="true"></span><svg width="34" height="26" viewBox="0 0 34 26" aria-hidden="true"><path d="M17 0V6" stroke="#7fa8c8" stroke-width="2"/><path d="M4 24 L17 6 L30 24 Z" fill="#a8c8e8" stroke="#5a7a9a" stroke-width="1"/><circle cx="17" cy="24" r="3" fill="#e8f3ff"/></svg><span class="sc-reel" aria-hidden="true"></span></div>'
+ '<div class="sc-machine"><div class="sc-screen">' + inner + '</div>'
+ '<div class="sc-console"><span class="sc-knobdot"></span><span class="sc-knobdot"></span><span class="sc-knobdot"></span><span>胶片阅读机 · FILM READER</span><button type="button" class="sc-btn ghost sc-3d-toggle" data-act="3d-toggle">' + esc(oa3dLabel()) + '</button></div></div><div class="sc-2dnote">' + esc(oa3dNote()) + '</div></div>';
};
var tabsHtml = function () {
return '<div class="sc-tabrow">'
+ '<div class="sc-tab' + (view === 'reels'? ' on': '') + '" data-act="tab" data-v="reels">胶片架</div>'
+ '<div class="sc-tab' + ((view === 'editorList' || view === 'editorForm')? ' on': '') + '" data-act="tab" data-v="editorList">自定义剧本</div>'
+ '<div class="sc-tab' + ((view === 'archive' || view === 'savedDetail')? ' on': '') + '" data-act="tab" data-v="archive">档案架</div>'
 + '<div class="sc-tab' + ((view === 'plays' || view === 'playDetail')? ' on': '') + '" data-act="tab" data-v="plays">游玩记录</div></div>';
};


/* ══════════ [GROUP-FIX9] Optical Archive 重做 · 人物选择器 / VN 入口 / 3D 场景 ══════════
   出处：Optical Archive（codedog2/undergrounder_template，MIT）——只借视觉语言
   （复古胶片阅读机：屏幕、悬挂机械臂、转轮、导轮闸、旋钮面板、吊灯全部用代码生成；
   内容数据驱动；大屏 3D、手机同风格 2D），本实现全部自写，不抄原项目内容与占位名。
   结构说明：人物选择器与视觉小说区以前是 AW 组以外挂注入 #aw-script-cast /
   #aw-script-vn 塞进 #gd-body-script 的，每次 app._refresh()（renderBody 重写
   body.innerHTML）都会把它们洗掉，要等 3 秒 tick / observer 才回来、顺序也不稳。
   本次把两者收进 renderBody 的单一渲染路径；AW 侧的两个注入函数改为只清残留
   旧节点的兼容桩（见 F9-H），boot2/boot3 的 tick 继续调它们也不会再造出第二套。
   人物只取真实角色库（AW.allArchiveChars：主角 + 微信创建人物），不预填示例人物；
   闻砚不是预设——她只能由用户自己在角色库里创建/导入，这里绝不写死任何人名。
   档案直接复用已有的 AW.openArchive（刑侦档案样式），不另造一套档案 UI。
   文游接已有入口 AppManager.launch('wenyou')；视觉小说接已有 AW.openVNPlayer /
   AW.listVNs / AW.deleteVN / AW.handleVNFile，不另起播放器。
   3D 只在大屏（min-width:900px）上用 three.js（CDN 动态加载，与 VRM 组同一做法）
   作机器周围的环境点缀，DOM 机器仍是可交互的本体；加载不到、窄屏、减动效时是 2D 基线。 */
var OA_THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js';
var OA_3D_KEY = 'phone_script_3d_v1';
var oaAW = function () { try { return window.AWGroup || null; } catch (e) { return null; } };
var oaRoster = function () { var AW = oaAW(); if (!AW || !AW.allArchiveChars) return []; try { var l = AW.allArchiveChars() || []; return l.filter(function (ch) { return ch && ch.name; }); } catch (e) { return []; } };
var oaIsPlaceholderMain = function (ch) { return !!(ch && ch.isMain && (!ch.name || ch.name === '机')); };
var oaRealChars = function () { return oaRoster().filter(function (ch) { return !oaIsPlaceholderMain(ch); }); };
var oaSelCharId = function (real) {
  real = real || oaRealChars();
  try { var AW = oaAW(); if (AW && AW.scriptCharId) { var id = AW.scriptCharId(); if (id) { var ok = false; real.forEach(function (ch) { if (ch.id === id) ok = true; }); if (ok) return id; } } } catch (e) {}
  return (real[0] && real[0].id) || '';
};
var OA_PORTRAIT_KEY = 'phone_script_portraits_v1';
var oaPortraitMap = function () { try { var x = JSON.parse(localStorage.getItem(OA_PORTRAIT_KEY) || '{}'); return x && typeof x === 'object' ? x : {}; } catch (e) { return {}; } };
var oaPortraitData = function (id) { if (!id) return ''; var d = oaPortraitMap()[String(id)] || ''; return /^data:image\/(png|jpeg|webp);base64,/i.test(d) ? d : ''; };
var oaSetPortrait = function (id, data) { if (!id || !/^data:image\/png;base64,/i.test(data || '')) return false; var m = oaPortraitMap(); m[String(id)] = data; try { localStorage.setItem(OA_PORTRAIT_KEY, JSON.stringify(m)); return true; } catch (e) { return false; } };
var oaCharById = function (id) { var out = null; oaRealChars().forEach(function (ch) { if (ch.id === id) out = ch; }); return out; };
var oaCastAvatarHTML = function (ch, cls) { var src = oaPortraitData(ch && ch.id); if (!src && ch && /^data:image\//i.test(ch.avatar || '')) src = ch.avatar; return '<div class="' + (cls || 'sc-cast-av') + '">' + (src ? '<img src="' + esc(src) + '" alt="' + esc(ch.name || '人物立绘') + '">' : esc((ch && ch.name || '?').charAt(0))) + '</div>'; };
var oaHomeCastHTML = function () {
  var real = oaRealChars();
  if (!real.length) return '<div class="oa-cast-hero"><div class="oa-cast-portrait">＋</div><div class="oa-cast-meta"><small>出演人物</small><b>还没有角色</b><small style="letter-spacing:0">先去角色库创建人物，再上传 PNG 立绘</small></div><div class="oa-cast-actions"><button type="button" data-act="cast-library">角色库</button><button type="button" data-act="cast-new">创建</button></div></div>';
  var id = oaSelCharId(real), ch = oaCharById(id) || real[0], src = oaPortraitData(ch.id);
  var portrait = src ? '<img src="' + esc(src) + '" alt="' + esc(ch.name) + '立绘">' : esc((ch.name || '?').charAt(0));
  var sub = ch.occupation || ch.relationship || (ch.isMain ? '主角' : '已加入角色库');
  return '<div class="oa-cast-hero" data-act="cast-dossier" data-id="' + esc(ch.id) + '" role="button" tabindex="0"><div class="oa-cast-portrait">' + portrait + '</div><div class="oa-cast-meta"><small>本卷出演 · 点击查看档案</small><b>' + esc(ch.name) + '</b><small style="letter-spacing:0">' + esc(sub) + '</small></div><div class="oa-cast-actions"><button type="button" data-act="portrait-pick">上传 PNG</button><button type="button" data-act="cast-library">角色库</button></div></div>';
};
var oaPlayCastLine = function () {
  var real = oaRealChars(), id = oaSelCharId(real), ch = oaCharById(id); if (!ch) return '';
  var src = oaPortraitData(ch.id);
  return '<div class="oa-play-castline">' + (src ? '<img src="' + esc(src) + '" alt="">' : '<span class="oa-cast-portrait" style="width:28px;height:28px;border-radius:9px;font-size:13px">' + esc((ch.name || '?').charAt(0)) + '</span>') + '<span style="flex:1">出演：<b>' + esc(ch.name) + '</b></span><button type="button" class="sc-btn ghost" data-act="cast-dossier" style="padding:5px 9px;font-size:11px">查看档案</button></div>';
};
var oaScriptCoverKey = function (id) { return 'script:' + String(id || ''); };
var oaWorkCoverKey = function (work) { return work && work.kind === 'vn' ? String(work.id) : oaScriptCoverKey(work && work.id); };
var oaCoverBackground = function (bookId, title) { try { var B = window.BuCovers; if (B && B.frontBg) { var c = B.frontBg({ id: bookId, title: title || '' }, '#3a4a63'); if (c && c.bg) return c.bg; } } catch (e) {} return 'linear-gradient(145deg,#2e3a4a,#1c2534)'; };
var oaHomeWorks = function () {
  var out = allScripts().map(function (s) { return { key: 'script:' + s.id, kind: 'script', id: s.id, title: s.title, desc: s.desc || s.setting || '', count: (s.scenes || []).length, original: s }; });
  try { var AW = oaAW(), vns = AW && AW.listVNs ? AW.listVNs() || [] : []; vns.forEach(function (v) { out.push({ key: 'vn:' + v.id, kind: 'vn', id: v.id, title: v.title, desc: '视觉小说 · ' + ((v.scenes || []).length) + ' 个场景', count: (v.scenes || []).length, original: v }); }); } catch (e) {}
  return out;
};
var oaGetHomeWork = function (key) { var works = oaHomeWorks(), found = null; works.forEach(function (w) { if (w.key === key) found = w; }); return found; };
var oaFilmShelfHTML = function (list, selectedKey) {
  if (!list.length) return '<div class="oa-home-empty"><b>还没有剧本胶片</b><span>导入 TXT / EPUB，或新建一卷。导入的小说正文会自动整理成视觉小说草稿，并先让你审阅。</span></div>';
  return '<div class="oa-reel-shelf">' + list.map(function (s, i) {
    var cov = oaCoverBackground(oaWorkCoverKey(s), s.title), active = s.key === selectedKey;
    return '<button type="button" class="oa-reel-card' + (active ? ' on' : '') + '" data-act="sel-home-work" data-key="' + esc(s.key) + '" aria-pressed="' + (active ? 'true' : 'false') + '"><span class="oa-reel-art" style="background:' + esc(cov) + '">' + esc(s.title || '未命名') + '</span><span class="oa-reel-label">' + (s.kind === 'vn' ? '[VN] ' : '[文] ') + esc(s.title || '未命名') + '</span></button>';
  }).join('') + '</div>';
};
var oaCastHTML = function () {
  var AW = oaAW();
  if (!AW || !AW.allArchiveChars) return '<div class="sc-cast-empty">人物选择器需要角色库（微信创建人物），现在读不到角色库。</div>';
  var real = oaRealChars();
  if (!real.length) {
    return '<div class="sc-cast"><div class="sc-cast-head"><b>出演人物</b><span>还没有人物</span></div>'
      + '<div class="sc-cast-empty">还没有可以出演的人物。<br>去微信加好友创建人物，或在角色库里新建一个，ta 就会出现在这里。</div>'
      + '<div class="sc-mode-row"><button type="button" class="sc-btn warm" data-act="cast-library">打开角色库</button><button type="button" class="sc-btn ghost" data-act="cast-new">＋ 创建人物</button></div></div>';
  }
  var cur = oaSelCharId(real);
  var curCh = null; real.forEach(function (ch) { if (ch.id === cur) curCh = ch; });
  var cards = real.map(function (ch) {
    var sub = ch.isMain ? '主角' : (ch.occupation || ch.relationship || '联系人');
    return '<div class="sc-cast-card' + (ch.id === cur ? ' on' : '') + '" data-act="cast-sel" data-id="' + esc(ch.id) + '" role="button" tabindex="0">' + oaCastAvatarHTML(ch, 'sc-cast-av') + '<div class="sc-cast-name">' + esc(ch.name) + '</div><div class="sc-cast-sub">' + esc(sub) + '</div></div>';
  }).join('');
  return '<div class="sc-cast"><div class="sc-cast-head"><b>切换出演角色</b><span>横向滑动选择</span></div>'
    + '<div style="display:flex;gap:6px;align-items:stretch;"><button type="button" class="sc-cast-arrow" data-act="cast-prev" aria-label="上一个人物">‹</button><div class="sc-cast-strip">' + cards
    + '<div class="sc-cast-card" data-act="cast-new" role="button" tabindex="0"><div class="sc-cast-av" style="background:linear-gradient(155deg,#c9a86a,#8a6d3b);">＋</div><div class="sc-cast-name">创建人物</div><div class="sc-cast-sub">去角色库新建</div></div></div><button type="button" class="sc-cast-arrow" data-act="cast-next" aria-label="下一个人">›</button></div>'
    + '<div style="font-size:11px;color:#8fa5b8;margin-top:3px;">点击顶部人物卡查看档案；PNG 立绘只保存在本机。</div></div>';
};
var oaVNHTML = function () {
  var AW = oaAW();
  var vns = [];
  try { if (AW && AW.listVNs) vns = AW.listVNs() || []; } catch (e) {}
  var h = '<div class="sc-card"><h3>视觉小说</h3></div>';
  h += '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;align-items:center;"><button type="button" class="sc-btn warm" data-act="import-vn-open" aria-label="导入视觉小说" title="导入">＋</button><input type="file" accept=".sks,.txt,.json,.epub" style="display:none" data-oa-vn-upload></div>';
  if (!vns.length) h += '<div class="sc-card"><p>还没有视觉小说，上传一份 .txt 或 .json 剧本试试。</p></div>';
  vns.forEach(function (v) {
    h += '<div class="sc-vnrow"><div style="flex:1;min-width:0;"><b>《' + esc(v.title) + '》</b><small style="display:block;font-size:11.5px;color:#9fb4c8;margin-top:2px;">' + (v.scenes || []).length + ' 个场景 · ' + (v.source === 'structured' ? '模型整理' : (v.source === 'template' ? '模板规则整理' : (v.source === 'sks' ? 'SKS 导入' : '上传'))) + ' · ' + esc(((v.characters || []).join('、')) || '无说话人') + '</small></div><button type="button" class="sc-btn warm jb-cta" data-act="vn-play" data-id="' + esc(v.id) + '"><span class="jb-tx"><span class="jb-lead">玩</span></span></button><button type="button" class="sc-btn ghost" data-act="vn-audio" data-id="' + esc(v.id) + '">音频</button><button type="button" class="sc-btn ghost" data-act="vn-del" data-id="' + esc(v.id) + '">删除</button></div>';
  });
  h += '<button type="button" class="sc-btn ghost" data-act="tab" data-v="reels">‹ 返回胶片架</button>';
  return h;
};
var oa3dWide = function () { try { return typeof window.matchMedia === 'function' && window.matchMedia('(min-width: 900px)').matches; } catch (e) { return false; } };
var oa3dPref = function () { try { return window.localStorage.getItem(OA_3D_KEY) || ''; } catch (e) { return ''; } };
var oa3dSetPref = function (v) { try { window.localStorage.setItem(OA_3D_KEY, v); } catch (e) {} };
var oa3dEnabled = function () { var p = oa3dPref(); if (p === 'off') return false; return oa3dWide(); };
var oa3dLabel = function () { if (window.__oa3dFailed) return '3D 加载失败 · 2D 版'; if (!oa3dWide()) return '3D 场景（仅大屏）'; return oa3dEnabled() ? '3D 场景：开' : '3D 场景：关'; };
var oa3dNote = function () { if (window.__oa3dFailed) return '3D 加载失败，已用 2D 版（离线可用）。'; if (!oa3dWide()) return '手机 2D 简洁版 · 与桌面 3D 同风格（离线可用）。'; return oa3dEnabled() ? '桌面 3D 场景 · three.js 在线加载。' : '3D 场景已关 · 2D 版。'; };
var oaEnsure3D = function (win) {
  var host = null; try { host = (win || document).querySelector('[data-oa-3d]'); } catch (e) {}
  if (!host) return false;
  if (host.getAttribute('data-oa-3d-done')) return true;
  if (!oa3dEnabled()) return false;
  if (typeof window.THREE !== 'undefined' && window.THREE) { try { oaBuild3D(host); return true; } catch (e) { return false; } }
  if (window.__oa3dLoading) return false;
  window.__oa3dLoading = true;
  try {
    var s = document.createElement('script'); s.src = OA_THREE_URL;
    s.onload = function () { window.__oa3dLoading = false; try { var h = document.querySelector('[data-oa-3d]'); if (h) oaBuild3D(h); } catch (e) {} };
    s.onerror = function () { window.__oa3dLoading = false; window.__oa3dFailed = true; try { var h2 = document.querySelector('[data-oa-3d]'); if (h2) h2.setAttribute('data-oa-3d-done', 'fail'); } catch (e) {} try { if (window.GD && GD.scriptApp && GD.scriptApp._refresh) GD.scriptApp._refresh(); } catch (e2) {} };
    document.head.appendChild(s);
  } catch (e) { window.__oa3dLoading = false; }
  return false;
};
var oaBuild3D = function (host) {
  if (!host || host.getAttribute('data-oa-3d-done') || !window.THREE) return false;
  var T = window.THREE;
  var w = host.clientWidth || 0, hgt = host.clientHeight || 0;
  if (!w || !hgt) return false;
  var renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setSize(w, hgt); renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  host.appendChild(renderer.domElement);
  host.setAttribute('data-oa-3d-done', '1');
  var scene = new T.Scene();
  var cam = new T.PerspectiveCamera(42, w / hgt, 0.1, 100); cam.position.set(0, 0.4, 7.2); cam.lookAt(0, 0, 0);
  scene.add(new T.AmbientLight(0xfff2dd, 0.75));
  var lamp = new T.PointLight(0xffd9a0, 0.9, 12); lamp.position.set(0, 2.6, 2.2); scene.add(lamp);
  var wood = new T.MeshLambertMaterial({ color: 0x4a3a28 });
  var brass = new T.MeshLambertMaterial({ color: 0xc9a86a });
  var dark = new T.MeshLambertMaterial({ color: 0x2c2115 });
  var beam = new T.Mesh(new T.BoxGeometry(4.6, 0.14, 0.14), dark); beam.position.set(0, 2.5, 0); scene.add(beam);
  var rod = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 1.1, 10), brass); rod.position.set(0, 1.95, 0); scene.add(rod);
  var joint = new T.Mesh(new T.SphereGeometry(0.14, 12, 10), brass); joint.position.set(0, 1.4, 0); scene.add(joint);
  var reels = [];
  [-2.6, 2.6].forEach(function (x) {
    var g = new T.Group();
    g.add(new T.Mesh(new T.TorusGeometry(0.62, 0.09, 10, 28), wood));
    for (var i = 0; i < 4; i++) { var sp = new T.Mesh(new T.BoxGeometry(1.16, 0.07, 0.07), brass); sp.rotation.z = i * Math.PI / 4; g.add(sp); }
    var hub = new T.Mesh(new T.CylinderGeometry(0.16, 0.16, 0.18, 12), dark); hub.rotation.x = Math.PI / 2; g.add(hub);
    g.position.set(x, 0.9, -0.4); scene.add(g); reels.push(g);
  });
  var desk = new T.Mesh(new T.BoxGeometry(7.5, 0.16, 1.2), wood); desk.position.set(0, -2.1, -0.6); scene.add(desk);
  var cone = new T.Mesh(new T.ConeGeometry(1.1, 1.6, 24, 1, true), new T.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.10, side: T.DoubleSide, depthWrite: false })); cone.position.set(0, 1.1, 0.3); scene.add(cone);
  var reduce = false; try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  var tick = function () {
    if (!host.isConnected) return;
    reels.forEach(function (g) { g.rotation.z += 0.004; });
    renderer.render(scene, cam);
    if (!reduce) host._oaRaf = requestAnimationFrame(tick);
  };
  renderer.render(scene, cam);
  if (!reduce) host._oaRaf = requestAnimationFrame(tick);
  return true;
};

var pushLog = function (line) { if (session && line) session.log.push({ who: line.who, text: line.text});};
var startPlay = function (script) {
session = { scriptId: script.id, title: script.title, sceneIdx: 0, lineIdx: 0, affection: 20, log: [], moments: [], startedAt: Date.now(), ended: null, showingReply: null, exitConfirm: false, round: 1, roundPhase: 'dm', roundLog: [], hiddenThreads: [], randomEvents: [], goalMet: null, goalJudged: false, vote: null, youAction: null, deckDraw: null, playId: uid() };
pushLog({ who: 'narr', text: aeRoundDm(script, script.scenes[0], 1, getCharName()) });
persistSession(session); view = 'play'; notice = '';
maybeTriggerHidden(script);
persistSession(session);
};
var nextScene = function () {
var sc = findScript(session.scriptId); if (!sc) return;
ensureRoundFields();
if (session.sceneIdx < sc.scenes.length - 1) {
session.sceneIdx++; session.lineIdx = 0; session.showingReply = null;
session.round = (session.round || 1) + 1; session.roundPhase = 'dm'; session.youAction = null; session.deckDraw = null;
pushLog(sc.scenes[session.sceneIdx].lines[0]);
maybeTriggerHidden(sc);
} else {
session.ended = computeEnding(sc, session.affection);
view = 'ending';
}
persistSession(session);
};
var advance = function () {
if (!session || session.ended) return;
ensureRoundFields();
var sc = findScript(session.scriptId); if (!sc) return;
var scene = sc.scenes[session.sceneIdx];
if (session.roundPhase === 'dm') { session.roundPhase = 'char'; session.log.push({ who: 'char', text: aeCharAction(scene) }); }
else if (session.roundPhase === 'char') { session.roundPhase = 'you'; }
else if (session.roundPhase === 'you') {
if (scene.choice) return;
session.youAction = '静观其变，继续向前';
session.log.push({ who: 'you', text: session.youAction });
finishRoundSummary(sc, scene);
return;
}
else if (session.roundPhase === 'summary') { nextScene(); return; }
persistSession(session);
};
var choose = function (idx) {
if (!session || session.ended) return;
ensureRoundFields();
if (session.roundPhase !== 'you') return;
var sc = findScript(session.scriptId); if (!sc) return;
var scene = sc.scenes[session.sceneIdx];
if (!scene.choice) return;
var opt = scene.choice.options[idx]; if (!opt) return;
session.affection = aeClamp(session.affection + (opt.affection || 0));
session.log.push({ who: 'you', text: opt.text});
session.youAction = opt.text;
if (opt.affection > 0) session.moments.push('在「' + scene.title + '」选择了' + opt.text);
if (opt.reply) { session.log.push({ who: 'char', text: opt.reply});}
finishRoundSummary(sc, scene);
                // [AG组] 接模型 · 剧本 DM：选项的剧本台词不变；配好并打开时，模型再补一句 DM 旁白（不改好感、不改结局）；失败则只记回落，剧本照常放映
                try { if (window.PhoneModel && window.PhoneModel.dmLineForScript) window.PhoneModel.dmLineForScript({ title: sc.title, setting: sc.setting, scene: scene.title, choice: opt.text, reply: opt.reply, charName: charName }, function (line) { if (!session) return; if (line) { session.log.push({ who: 'narr', text: line, via: 'model' }); /* B-P1-1：模型 DM 旁白记 via:'model'，与模板 DM 区分 */ try { persistSession(session); } catch (e) {} } try { if (typeof app !== 'undefined' && app._refresh) app._refresh(); } catch (e) {} }); } catch (e) {}
persistSession(session);
};
var saveCurrent = function (finished) {
if (!session) return;
var sc = findScript(session.scriptId); if (!sc) return;
ensureRoundFields();
var ending = session.ended || computeEnding(sc, session.affection);
var keyFacts = aeKeyFacts(sc, ending, session.affection, getCharName(), session.moments);
var archiveSummary = aeArchiveSummary(sc, ending, session.affection, session.log, session.roundLog);
var mem = saveKeyFactsRecord(sc, ending, session.affection, keyFacts, archiveSummary, todayStr2(), !!finished);
logEvent('script_end', getCharName(), '演完《' + sc.title + '》：' + ending.label + '（好感 ' + session.affection + '/100）', { kind: 'end', scriptId: sc.id, ending: ending.label });
recordPlay({ id: session.playId || uid(), scriptId: sc.id, scriptTitle: sc.title, date: todayStr2(), startedAt: session.startedAt || Date.now(), endedAt: Date.now(), finished: !!finished, choices: (session.log || []).filter(function (l) { return l.who === 'you'; }).map(function (l) { return l.text; }), hiddenThreads: session.hiddenThreads || [], randomEvents: session.randomEvents || [], ending: ending.label, affection: session.affection, goalMet: session.goalMet, goalJudged: !!session.goalJudged, vote: session.vote || null, rounds: (session.roundLog || []).length, roundLog: session.roundLog || [] });
logEvent('script_save', getCharName(), '保存记忆《' + sc.title + ' · ' + ending.label + '》：关键事实进归巢，其余折叠为档案摘要', { kind: 'save', scriptId: sc.id, memoryId: mem.id });
clearSession(); session = null; view = 'archive';
notice = '已归档，关键事实（主角、地点、结局、好感）写进了归巢的「关系记忆」；其余情节折叠成摘要，存在档案架里；这场游玩也记进了「游玩记录」。';
};
var discardCurrent = function () {
clearSession(); session = null; view = 'reels';
notice = '胶片已作废，没有留下任何记录。归巢和档案架里都没有这段。';
};
var readDraftFromForm = function (win) {
if (!editDraft) return;
var v = function (id) { var el = win.querySelector('#' + id); return el? el.value: '';};
editDraft.title = v('sc-ed-title'); editDraft.desc = v('sc-ed-desc'); editDraft.setting = v('sc-ed-setting');
editDraft.hiddenThreadText = v('sc-ed-hidden-text'); editDraft.hiddenThreadNode = v('sc-ed-hidden-node'); editDraft.charGoal = v('sc-ed-goal'); editDraft.charGoalDone = v('sc-ed-goal-done'); editDraft.charGoalFail = v('sc-ed-goal-fail');
editDraft.endGood = v('sc-ed-end-good'); editDraft.endNormal = v('sc-ed-end-normal');
editDraft.scenes.forEach(function (s, i) {
s.title = v('sc-ed-sc-title-' + i); s.linesText = v('sc-ed-sc-lines-' + i);
s.choicePrompt = v('sc-ed-sc-prompt-' + i); s.optionsText = v('sc-ed-sc-opts-' + i);
});
};
var draftToScript = function (d) {
var bgs = ['cafe', 'dusk', 'rain', 'bookstore', 'festival', 'snow'];
return {
id: d.id, title: String(d.title || '').trim(), desc: String(d.desc || '').trim(), setting: String(d.setting || '').trim(),
hiddenThread: (String(d.hiddenThreadText || '').trim() ? { node: Math.max(0, Math.min(9, (parseInt(d.hiddenThreadNode || '1', 10) || 1) - 1)), text: String(d.hiddenThreadText).trim() } : null),
charGoal: (String(d.charGoal || '').trim() ? { goal: String(d.charGoal).trim(), doneBranch: String(d.charGoalDone || '').trim(), failBranch: String(d.charGoalFail || '').trim() } : null),
scenes: d.scenes.map(function (s, i) {
var opts = parseOptions(s.optionsText);
return { id: 'c' + i, title: String(s.title || '').trim() || ('第' + (i + 1) + '幕'), bg: bgs[i % bgs.length],
lines: parseLines(s.linesText),
choice: (String(s.choicePrompt || '').trim() && opts.length)? { prompt: String(s.choicePrompt).trim(), options: opts.slice(0, 3)}: null};
}),
endings: [
{ min: 60, label: '好结局', text: String(d.endGood || '').trim() || '你们走到了最好的结局。'},
{ min: 35, label: '普通结局', text: String(d.endNormal || '').trim() || '这段支线平静地结束了。'},
{ min: 0, label: '遗憾结局', text: '这段支线没有走到最好的结局。'}
]
};
};
var blankDraft = function () {
return { id: uid(), title: '', desc: '', setting: '', endGood: '', endNormal: '', hiddenThreadText: '', hiddenThreadNode: '', charGoal: '', charGoalDone: '', charGoalFail: '',
scenes: [
{ title: '第一幕', linesText: '旁白：故事从这里开始。\n' + charName + '：你好。', choicePrompt: '', optionsText: ''},
{ title: '第二幕', linesText: '旁白：然后……', choicePrompt: '你想……', optionsText: '答应他 | 好感+15 | 「太好了。」\n再想想 | 好感+0 | 「没关系，慢慢来。」'}
]};
};
var scriptToDraft = function (sc) {
var whoName = function (w) { return w === 'you'? '你': (w === 'narr'? '旁白': charName);};
return { id: sc.id, title: sc.title, desc: sc.desc || '', setting: sc.setting || '', hiddenThreadText: (sc.hiddenThread && sc.hiddenThread.text) || '', hiddenThreadNode: String(((sc.hiddenThread && sc.hiddenThread.node) || 0) + 1), charGoal: (sc.charGoal && sc.charGoal.goal) || '', charGoalDone: (sc.charGoal && sc.charGoal.doneBranch) || '', charGoalFail: (sc.charGoal && sc.charGoal.failBranch) || '',
endGood: (sc.endings[0] && sc.endings[0].text) || '', endNormal: (sc.endings[1] && sc.endings[1].text) || '',
scenes: sc.scenes.map(function (s) {
return { title: s.title,
linesText: s.lines.map(function (l) { return whoName(l.who) + '：' + l.text;}).join('\n'),
choicePrompt: s.choice? s.choice.prompt: '',
optionsText: s.choice? s.choice.options.map(function (o) { return o.text + ' | 好感' + (o.affection >= 0? '+': '') + o.affection + ' | ' + (o.reply || '');}).join('\n'): ''};
})};
};

var renderBody = function () {
charName = getCharName(); look = getLook();
if (!session) session = loadSession();
var h = SC_CSS;
if (notice) h += '<div class="sc-notice">' + esc(notice) + '</div>';
if (view === 'play' && session) {
var sc = findScript(session.scriptId);
if (!sc) { session = null; view = 'reels'; return renderBody();}
var scene = sc.scenes[session.sceneIdx];
var atEnd = session.lineIdx >= scene.lines.length;
ensureRoundFields();
maybeTriggerHidden(sc);
var phase = session.roundPhase || 'dm';
var dmText = aeRoundDm(sc, scene, session.round || 1, charName);
var charAct = aeCharAction(scene);
var cur = null;
if (phase === 'dm') cur = { who: 'narr', text: dmText };
else if (phase === 'char') cur = { who: 'char', text: charAct };
else if (phase === 'you') cur = scene.choice ? { who: 'narr', text: scene.choice.prompt } : { who: 'narr', text: '这一轮没有选项——由你决定怎么继续，转动转轮默认“静观其变”。' };
else cur = { who: 'narr', text: ((session.roundLog[session.roundLog.length - 1] || {}).summary || '本轮汇总生成中……') };
var whoLabel =!cur? '旁白': (cur.who === 'char'? charName: (cur.who === 'you'? '你': '旁白'));
var _oaSpriteSrc = oaPortraitData(oaSelCharId(oaRealChars()));
var stageInner = '<div class="sc-stage" style="background:' + (SCENE_BG[scene.bg] || SCENE_BG.cafe) + ';">'
+ '<div class="sc-scene-tag">' + esc(scene.title) + ' · 第' + (session.round || 1) + '轮 · ' + (AE_PHASE_NAMES[phase] || '') + '</div>'
+ '<div class="sc-aff">好感 ' + session.affection + '</div>'
+ '<div class="sc-standee">' + (_oaSpriteSrc ? '<img class="oa-character-sprite" src="' + esc(_oaSpriteSrc) + '" alt="' + esc(charName) + '立绘">' : charSvg(look, session.affection)) + '</div>'
+ '<div class="sc-dialog"><div class="sc-who">' + esc(whoLabel) + (phase === 'dm' ? ' <span style="display:inline-block;margin-left:6px;padding:1px 7px;border:1px solid rgba(207,224,242,.4);border-radius:999px;font-size:10px;letter-spacing:1px;color:#e8f3ff;background:rgba(28,37,52,.85);">模板 DM</span>' : '') + '</div>'
+ '<p class="sc-line">' + (cur? esc(cur.text): (atEnd && scene.choice? esc(scene.choice.prompt): '（本幕结束，转动转轮到下一幕）')) + '</p></div></div>';
h += oaPlayCastLine();
h += machineTop(stageInner);
h += (window.PhoneModel ? window.PhoneModel.statusLineHTML('scriptDm') : '');
h += filmStrip(sc.scenes.map(function (s) { return s.title;}), session.sceneIdx);
h += aePhaseCards(sc, scene);
if (session.exitConfirm) {
h += '<div class="sc-card"><h3>退出放映？</h3><p>这卷胶片还没放完。可以先把它归档成记忆，也可以直接作废。</p>'
+ '<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;"><button class="sc-btn warm" data-act="exit-save">保存这段记忆</button>'
+ '<button class="sc-btn danger" data-act="exit-discard">放弃并作废</button>'
+ '<button class="sc-btn ghost" data-act="exit-cancel">继续放映</button></div></div>';
} else if (phase === 'you' && scene.choice) {
scene.choice.options.forEach(function (o, i) {
h += '<button class="sc-opt" data-act="choose" data-i="' + i + '">' + esc(o.text) + '<span class="aff">好感 ' + (o.affection >= 0? '+': '') + o.affection + '</span></button>';
});
h += '<div class="sc-controls"><button class="sc-wheel" disabled style="transform:rotate(' + _jbWheelDeg + 'deg)">⟳</button><div class="sc-ctl-note">转轮暂停——先选一句回答（你的行动），再汇总成叙述。</div>'
 + '<button class="sc-btn ghost" data-act="exit-play">退出放映</button></div>';
} else {
var _phNote = phase === 'dm' ? 'DM开场：先看设定，再转轮进入 char 的行动' : (phase === 'char' ? 'char 的行动：转轮进入你的行动' : (phase === 'summary' ? '回合汇总已生成：转轮进入下一轮' : '转轮推进：没有选项时默认“静观其变”'));
h += '<div class="sc-controls"><button class="sc-wheel" data-act="next" title="转动转轮，推进回合" style="transform:rotate(' + _jbWheelDeg + 'deg)">⟳</button>'
 + '<div class="sc-ctl-note">' + _phNote + '<br>好感实时显示在屏幕右上角</div>'
 + '<button class="sc-btn ghost" data-act="exit-play">退出放映</button></div>';
}
h += '<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;"><button class="sc-btn ghost" data-act="deck-draw" data-kind="question">抽个怪问题</button><button class="sc-btn ghost" data-act="deck-draw" data-kind="scene">抽张场景卡</button></div>';
if (session.deckDraw) h += '<div class="sc-glass" style="margin-top:10px;"><div style="font-size:13px;line-height:1.65;color:#e8f3ff;">' + esc(session.deckDraw.text) + '</div><div style="font-size:11px;color:#9fb4c8;margin-top:4px;">预置题库，非 AI 生成 · 抽到什么就聊什么，不强制演进剧情</div></div>';
return h;
}
if (view === 'ending' && session) {
var sc2 = findScript(session.scriptId);
var ending = session.ended || (sc2? computeEnding(sc2, session.affection): { label: '结局', text: ''});
var endInner = '<div class="sc-stage" style="background:' + SCENE_BG.dusk + ';">'
+ '<div class="sc-screen-title"><div class="sc-cover-emoji">' + icSvg('film',20) + '</div><h2>' + esc(ending.label) + '</h2>'
+ '<p>' + esc(ending.text || '') + '</p><p style="margin-top:10px;">好感 ' + session.affection + ' / 100 · ' + esc(session.title || '') + '</p></div></div>';
h += machineTop(endInner);
h += '<div class="sc-card"><h3>这卷胶片放完了</h3><p>选「保存记忆」，这段支线就归档进记忆：关键事实写进归巢的「关系记忆」，其余情节折叠成摘要存在档案架里，档案架上也会多一盒胶片。选「放弃记忆」，胶片直接作废，不留任何记录。</p>'
 + aeEndingExtra(sc2, ending)
+ '<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;"><button class="sc-btn warm" data-act="save-memory">保存记忆</button>'
+ '<button class="sc-btn danger" data-act="discard-memory">放弃记忆</button></div></div>';
return h;
}
if (view !== 'reels') h += tabsHtml();
if (view === 'vn') {
h += oaVNHTML(); /* [GROUP-FIX9] 视觉小说视图：接已有 AW.openVNPlayer，不另起播放器 */
return h;
}
if (view === 'editorList') {
var customs = loadArr(CUSTOM_KEY);
h += '<button class="sc-btn" data-act="new-custom" style="width:100%;margin-bottom:12px;">＋ 新建自定义剧本</button>';
h += '<div class="sc-notice">自定义剧本存在本机（标题 / 背景设定 / 场景 / 台词 / 选项 / 结局），改剧本不用碰代码。</div>';
if (!customs.length) h += '<div class="sc-card"><p>还没有自定义剧本。点上面「新建」，写一卷属于你自己的胶片。</p></div>';
customs.forEach(function (c) {
h += '<div class="sc-card"><h3>' + esc(c.title) + '</h3><p>' + esc(c.desc || c.setting || '') + '</p>'
+ '<div class="meta">' + c.scenes.length + ' 幕 · ' + (c.endings || []).length + ' 个结局</div>'
+ '<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;"><button class="sc-btn warm jb-cta" data-act="play-custom" data-id="' + esc(c.id) + '"><span class="jb-tx"><span class="jb-lead">放</span>映</span></button>'
+ '<button class="sc-btn ghost" data-act="edit-custom" data-id="' + esc(c.id) + '">编辑</button>'
+ '<button class="sc-btn danger" data-act="del-custom" data-id="' + esc(c.id) + '">删除</button></div></div>';
});
return h;
}
if (view === 'editorForm' && editDraft) {
h += '<div class="sc-card"><h3>' + (loadArr(CUSTOM_KEY).some(function (c) { return c.id === editDraft.id;})? '编辑自定义剧本': '新建自定义剧本') + '</h3>'
+ '<p>台词每行一句，格式「' + esc(charName) + '：台词」「你：台词」「旁白：台词」。选项每行一个，格式「选项文本 | 好感+10 | 对方回复」。好感 60+ 是好结局，35+ 是普通结局，其余是遗憾结局。</p></div>';
h += '<div class="sc-field"><label>标题</label><input id="sc-ed-title" value="' + esc(editDraft.title) + '" placeholder="例如：雨夜便利店"></div>';
h += '<div class="sc-field"><label>一句话简介</label><input id="sc-ed-desc" value="' + esc(editDraft.desc) + '" placeholder="这卷胶片讲什么？"></div>';
h += '<div class="sc-field"><label>背景设定</label><textarea id="sc-ed-setting" placeholder="时间、地点、人物关系……">' + esc(editDraft.setting) + '</textarea></div>';
h += '<div class="sc-field"><label>暗线提示（可选：在指定幕出现一次的隐藏线索）</label><input id="sc-ed-hidden-text" value="' + esc(editDraft.hiddenThreadText || '') + '" placeholder="例如：吧台的老板娘多看了他一眼……"></div>';
h += '<div class="sc-field"><label>暗线触发幕（第几幕，数字）</label><input id="sc-ed-hidden-node" value="' + esc(editDraft.hiddenThreadNode || '') + '" placeholder="例如：2"></div>';
h += '<div class="sc-field"><label>char 的小目标（可选）</label><input id="sc-ed-goal" value="' + esc(editDraft.charGoal || '') + '" placeholder="例如：哄好闹别扭的猫"></div>';
h += '<div class="sc-field"><label>小目标达成时他会说（可选）</label><input id="sc-ed-goal-done" value="' + esc(editDraft.charGoalDone || '') + '" placeholder="留空用默认文案"></div>';
h += '<div class="sc-field"><label>小目标没达成时他会说（可选）</label><input id="sc-ed-goal-fail" value="' + esc(editDraft.charGoalFail || '') + '" placeholder="留空用默认文案"></div>';
editDraft.scenes.forEach(function (s, i) {
h += '<div class="sc-card"><h3>第' + (i + 1) + '幕</h3>'
+ '<div class="sc-field"><label>幕名</label><input id="sc-ed-sc-title-' + i + '" value="' + esc(s.title) + '"></div>'
+ '<div class="sc-field"><label>台词（每行一句）</label><textarea id="sc-ed-sc-lines-' + i + '" style="min-height:110px;">' + esc(s.linesText) + '</textarea></div>'
+ '<div class="sc-field"><label>本幕选项的问题（留空 = 纯剧情，无选项）</label><input id="sc-ed-sc-prompt-' + i + '" value="' + esc(s.choicePrompt) + '" placeholder="例如：你想说什么？"></div>'
+ '<div class="sc-field"><label>选项（每行一个：文本 | 好感变化 | 对方回复）</label><textarea id="sc-ed-sc-opts-' + i + '">' + esc(s.optionsText) + '</textarea></div>'
+ (editDraft.scenes.length > 1? '<button class="sc-btn danger" data-act="ed-del-scene" data-i="' + i + '">删掉这一幕</button>': '') + '</div>';
});
h += '<div style="display:flex;gap:8px;flex-wrap:wrap;"><button class="sc-btn ghost" data-act="ed-add-scene">＋ 加一幕</button></div>';
h += '<div class="sc-field" style="margin-top:12px;"><label>好结局文本（好感 60+）</label><textarea id="sc-ed-end-good">' + esc(editDraft.endGood) + '</textarea></div>';
h += '<div class="sc-field"><label>普通结局文本（好感 35+）</label><textarea id="sc-ed-end-normal">' + esc(editDraft.endNormal) + '</textarea></div>';
h += '<div style="display:flex;gap:8px;flex-wrap:wrap;"><button class="sc-btn warm" data-act="ed-save">保存剧本</button>'
+ '<button class="sc-btn ghost" data-act="ed-cancel">取消</button></div>';
return h;
}
if (view === 'plays') {
var _plays = aeSearchPlays(loadPlays(), playSearch);
var _ach = loadAch();
var _zTxt = '';
try { if (typeof window !== 'undefined' && window.GroupZ && window.GroupZ.voteLoad) { var _zd = window.GroupZ.voteLoad(); var _za = (_zd.achievements || []).map(function (a) { return a.label; }).join('、'); _zTxt = ' · Z 组投票 ' + ((_zd.endingVotes || []).length) + ' 票' + (_za ? '（徽章：' + _za + '）' : '') + '，成就口径以 Z 组 otome_vote_v1 为准'; } } catch (e) {}
h += '<div class="sc-card"><h3>成就（剧本）</h3><p>演完 ' + (_ach.counts.plays || 0) + ' 场 · 投票 ' + (_ach.counts.votes || 0) + ' 部剧本（AE 镜像，每部首次投票计 1 分） · 小目标达成 ' + (_ach.counts.goalsMet || 0) + ' 次 · 发现暗线 ' + (_ach.counts.hiddenFound || 0) + ' 条' + _zTxt + '。</p></div>';
h += '<div class="sc-field"><label>搜索游玩记录（剧本名 / 结局 / 选择 / 暗线 / 随机事件）</label><input id="sc-plays-q" value="' + esc(playSearch) + '" placeholder="例如：雨夜咖啡馆 / 好结局 / 金鱼"></div>';
h += '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;"><button class="sc-btn" data-act="plays-search">搜索</button><button class="sc-btn ghost" data-act="plays-export">导出 JSONL</button></div>';
if (!_plays.length) h += '<div class="sc-card"><p>' + (playSearch ? '没有找到包含「' + esc(playSearch) + '」的游玩记录。' : '还没有游玩记录。演完一卷胶片并选「保存记忆」，记录就会出现在这里。') + '</p></div>';
_plays.forEach(function (p) {
h += '<div class="sc-can" data-act="open-play" data-id="' + esc(p.id) + '"><div class="t">' + esc(p.scriptTitle) + ' · ' + esc(p.ending || '') + '</div><div class="m">' + esc(p.date || '') + ' · 好感 ' + (p.affection == null ? '—' : p.affection) + ' / 100 · ' + (p.rounds || 0) + ' 轮' + (p.finished ? '' : ' · 未演完') + '<br>' + esc((p.choices || []).slice(0, 2).join(' / ') || '没有留下选择记录') + '</div></div>';
});
return h;
}
if (view === 'playDetail' && detailPlayId) {
var _pl = null; loadPlays().forEach(function (p) { if (p.id === detailPlayId) _pl = p; });
if (!_pl) { view = 'plays'; return renderBody(); }
h += '<div class="sc-card"><h3>' + esc(_pl.scriptTitle) + ' · ' + esc(_pl.ending || '') + '</h3><p>' + esc(_pl.date || '') + ' · 好感 ' + (_pl.affection == null ? '—' : _pl.affection) + ' / 100 · ' + (_pl.rounds || 0) + ' 轮' + (_pl.finished ? ' · 已演完' : ' · 未演完') + '</p>';
if (_pl.vote) h += '<p>最喜欢的结局：' + esc(_pl.vote) + '（已计入成就）</p>';
if (_pl.goalJudged) h += '<p>小目标评判：' + (_pl.goalMet ? '达成' : '未达成') + '</p>';
h += '<div style="margin-top:8px;"><div style="font-size:12px;font-weight:700;color:#a8c8e8;">你的选择</div>' + ((_pl.choices || []).length ? _pl.choices.map(function (c) { return '<p>· ' + esc(c) + '</p>'; }).join('') : '<p>没有留下选择记录。</p>') + '</div>';
h += '<div style="margin-top:8px;"><div style="font-size:12px;font-weight:700;color:#a8c8e8;">暗线与随机事件（复盘）</div>' + ((_pl.hiddenThreads || []).map(function (x) { return '<p>第' + (x.node + 1) + '幕：' + esc(x.text) + '</p>'; }).join('') || '<p>本场没有触发暗线。</p>') + ((_pl.randomEvents || []).map(function (x) { return '<p>第' + x.round + '轮：' + esc(x.text) + '</p>'; }).join('') || '<p>本场没有随机事件。</p>') + '</div>';
if ((_pl.roundLog || []).length) { h += '<div style="margin-top:8px;"><div style="font-size:12px;font-weight:700;color:#a8c8e8;">回合叙述</div>' + _pl.roundLog.map(function (r) { return '<p>第' + r.round + '轮 · ' + esc(r.sceneTitle || '') + '：' + esc(r.summary || '') + '</p>'; }).join('') + '</div>'; }
h += '<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;"><button class="sc-btn ghost" data-act="tab" data-v="plays">返回游玩记录</button><button class="sc-btn danger" data-act="del-play" data-id="' + esc(_pl.id) + '">删除这场记录</button></div></div>';
return h;
}
if (view === 'archive' || view === 'savedDetail') {
var refs = loadArr(SAVED_KEY);
if (view === 'savedDetail' && detailId) {
var ref = null; refs.forEach(function (r) { if (r.id === detailId) ref = r;});
var mem = null; loadArr(GC_KEY).forEach(function (m) { if (m.id === detailId) mem = m;});
if (!ref &&!mem) { view = 'archive'; return renderBody();}
h += '<div class="sc-card"><h3>' + esc((mem && mem.title) || (ref && ('' + ref.scriptTitle + ' · ' + ref.ending)) || '已保存的记忆') + '</h3>'
+ '<p style="white-space:pre-wrap;">' + esc((mem && mem.content) || (ref && ref.summary) || '') + '</p>'
+ '<div class="meta">' + (ref? esc(ref.date) + ' · 好感 ' + ref.affection + ' / 100': '') + (mem? '': '（归巢里找不到这条全文，可能已在归巢里删掉）') + '</div>'
 + ((ref && ref.archiveSummary) ? '<div class="sc-glass" style="margin-top:10px;"><div style="font-size:12px;font-weight:700;color:#a8c8e8;margin-bottom:4px;">折叠摘要（只存在剧本档案里，不进归巢）</div><p style="white-space:pre-wrap;">' + esc(ref.archiveSummary) + '</p></div>' : '')
 + ((ref && ref.keyFacts && ref.keyFacts.length) ? '<div style="font-size:12px;color:#9fb4c8;margin-top:8px;">关键事实：' + esc(ref.keyFacts.join('；')) + '</div>' : '')
+ '<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;"><button class="sc-btn ghost" data-act="tab" data-v="archive">返回档案架</button>'
+ '<button class="sc-btn danger" data-act="del-saved" data-id="' + esc(detailId) + '">删除这条记忆</button></div></div>';
return h;
}
h += '<div class="sc-notice">档案架就是记忆库：每一盒胶片，都是演完后你选择「保存记忆」的那段支线。点一盒看全文；删除时，归巢里对应的那条记忆也会一起删掉，只删这一条。</div>';
if (!refs.length) h += '<div class="sc-card"><p>档案架还是空的。去放映一卷胶片，演完选「保存记忆」，它就会出现在这里。</p></div>';
refs.forEach(function (r) {
h += '<div class="sc-can" data-act="open-saved" data-id="' + esc(r.id) + '"><div class="t">' + esc(r.scriptTitle) + ' · ' + esc(r.ending) + '</div>'
+ '<div class="m">' + esc(r.date) + ' · 好感 ' + r.affection + ' / 100<br>' + esc(r.summary || '') + '</div></div>';
});
return h;
}
/* 默认：胶片架（阅读机主界面） */
var works = oaHomeWorks();
var selected = null;
works.forEach(function (w) { if (w.key === homeWorkSel) selected = w; });
if (!selected) { works.forEach(function (w) { if (!selected && w.kind === 'script' && w.id === selId) selected = w; }); }
if (!selected && works.length) selected = works[0];
homeWorkSel = selected ? selected.key : '';
if (selected && selected.kind === 'script') selId = selected.id;
h += oaHomeCastHTML();
/* 首页主角卡已经能打开档案；仅在有多位人物时显示横向切换条，避免重复占用首屏。 */
if (oaRealChars().length > 1) h += oaCastHTML();
h += tabsHtml();
var coverMeta = selected ? (selected.kind === 'vn' ? '视觉小说 · ' + selected.count + ' 个场景' : selected.count + ' 幕 · ' + ((selected.original.endings || []).length) + ' 个结局') : '';
var coverInner = selected
  ? '<div class="sc-stage"><div class="oa-stage-cover" data-act="cover-change-home" role="button" tabindex="0" aria-label="更换封面" style="background:' + esc(oaCoverBackground(oaWorkCoverKey(selected), selected.title)) + '"><div class="oa-stage-cover-info"><h2>' + esc(selected.title) + '</h2><p>' + esc(selected.desc || '把故事放进胶片，开始一场互动演绎。') + '</p><p style="margin-top:6px">' + esc(coverMeta) + ' · 出演 ' + esc(charName) + '</p></div></div><div class="jb-vortex" aria-hidden="true"><div class="jb-vortex-spin"><i class="jb-ribbon jb-r1"></i><i class="jb-ribbon jb-r2"></i><i class="jb-ribbon jb-r3"></i></div><svg class="jb-gear" viewBox="0 0 100 100" aria-hidden="true"><g fill="none" stroke="rgba(207,224,242,.9)" stroke-width="3"><circle cx="50" cy="50" r="34" stroke-width="9" stroke-dasharray="8 5.34"/><circle cx="50" cy="50" r="26"/><path d="M50 16 V84 M21 33 L79 67 M79 33 L21 67"/></g><circle cx="50" cy="50" r="8" fill="rgba(207,224,242,.9)"/></svg><i class="jb-ripple jb-rp1"></i><i class="jb-ripple jb-rp2"></i><i class="jb-shard jb-s1"></i><i class="jb-shard jb-s2"></i><i class="jb-shard jb-s3"></i><i class="jb-shard jb-s4"></i><i class="jb-shard jb-s5"></i></div></div>'
  : '<div class="sc-stage"><div class="oa-home-empty"><b>胶片架还空着</b><span>导入 TXT / EPUB，或新建一卷故事。没有可用模型时会用模板整理，并明确标注。</span></div></div>';
h += machineTop(coverInner, 'oa-home-machine');
h += '<div class="oa-home-caption"><span>胶片架</span><span>' + (selected ? (selected.kind === 'vn' ? '视觉小说' : '互动剧本') + ' · ' + (works.indexOf(selected) + 1) + ' / ' + works.length : '导入或新建你的第一卷') + '</span></div>';
h += oaFilmShelfHTML(works, homeWorkSel);
h += '<div class="oa-home-actions"><button class="sc-btn warm jb-cta" data-act="play-home-sel"' + (selected ? '' : ' disabled') + '><span class="jb-tx"><span class="jb-lead">开</span>始放映</span></button>'
+ '<button class="sc-btn ghost" data-act="import-vn-open" aria-label="导入" title="导入">＋</button></div>';
h += '<input type="file" accept=".sks,.txt,.json,.epub" style="display:none" data-oa-vn-upload>';
h += '<input type="file" accept="image/png" style="display:none" data-oa-portrait-input>';
h += '<div class="oa-home-modes"><button class="sc-btn warm" data-act="mode-wenyou"><span class="jb-tx"><span class="jb-lead">文</span>游</span></button><button class="sc-btn ghost" data-act="mode-vn"><span class="jb-tx"><span class="jb-lead">视</span>觉小说</span></button></div>';
if (!works.length) h += '<button class="sc-btn ghost" data-act="new-custom" style="width:100%;margin-top:8px;">新建自定义互动剧本</button>';
if (session &&!session.ended) {
h += '<div class="sc-card"><h3>放映进行中</h3><p>《' + esc(session.title) + '》第 ' + (session.sceneIdx + 1) + ' 幕 · 好感 ' + session.affection + '</p>'
+ '<div style="display:flex;gap:8px;margin-top:10px;"><button class="sc-btn warm jb-cta" data-act="resume-play"><span class="jb-tx"><span class="jb-lead">继</span>续放映</span></button>'
+ '<button class="sc-btn danger" data-act="discard-memory">放弃这卷</button></div></div>';
}
return h;
};
var bindBody = function (win) {
var cycleReel = function (dir) {
var all = allScripts(); if (!all.length) return;
var i = all.indexOf(findScript(selId)); if (i < 0) i = 0;
i = (i + dir + all.length) % all.length; selId = all[i].id; notice = ''; app._refresh();
};
var openHomeCoverChooser = function (work) {
if (!work) return;
try { var _caw = oaAW(); if (_caw && _caw.openScriptCoverChooser) _caw.openScriptCoverChooser(oaWorkCoverKey(work), work.title, function () { app._refresh(); }); }
catch (e) { notice = '封面组件暂不可用，请稍后再试。'; app._refresh(); }
};
win.querySelectorAll('[data-act]').forEach(function (btn) {
btn.onclick = function (ev) {
if (ev) ev.stopPropagation();
var act = btn.getAttribute('data-act');
var id = btn.getAttribute('data-id');
var idx = parseInt(btn.getAttribute('data-i') || '0', 10);
if (act === 'tab') { view = btn.getAttribute('data-v'); detailId = null; notice = ''; app._refresh();}
else if (act === 'sel-home-work') { var _key = btn.getAttribute('data-key') || ''; var _hw = oaGetHomeWork(_key); if (_key === homeWorkSel) openHomeCoverChooser(_hw); else { homeWorkSel = _key; if (_hw && _hw.kind === 'script') selId = _hw.id; notice = ''; app._refresh(); } }
else if (act === 'play-home-sel') { var _pw = oaGetHomeWork(homeWorkSel); if (_pw && _pw.kind === 'vn') { try { var _paw = oaAW(); if (_paw && _paw.openVNPlayer) _paw.openVNPlayer(_pw.id); } catch (e) {} } else if (_pw) { var _psc = findScript(_pw.id); if (_psc) startPlay(_psc); app._refresh(); } }
else if (act === 'cover-change-home') { openHomeCoverChooser(oaGetHomeWork(homeWorkSel)); }
else if (act === 'import-vn-open') { try { var _fi = win.querySelector('[data-oa-vn-upload]'); if (_fi) _fi.click(); } catch (e) {} }
else if (act === 'cast-sel') { try { var AW9a = oaAW(); if (AW9a && AW9a.setScriptChar) AW9a.setScriptChar(id); } catch (e) {} notice = ''; app._refresh();}
else if (act === 'cast-prev' || act === 'cast-next') { try { var AW9b = oaAW(); var _real = oaRealChars(); if (_real.length) { var _cur = oaSelCharId(_real); var _i = 0; _real.forEach(function (ch, j) { if (ch.id === _cur) _i = j; }); _i = (_i + (act === 'cast-next' ? 1 : -1) + _real.length) % _real.length; if (AW9b && AW9b.setScriptChar) AW9b.setScriptChar(_real[_i].id); } } catch (e) {} app._refresh(); try { var _card = win.querySelector('.sc-cast-card.on'); if (_card && _card.scrollIntoView) _card.scrollIntoView({ block: 'nearest', inline: 'center' }); } catch (e) {}}
else if (act === 'cast-dossier') { try { var AW9c = oaAW(); var _rid = id || oaSelCharId(oaRealChars()); if (AW9c && AW9c.openArchive && _rid) AW9c.openArchive(_rid, null, { scope: 'script' }); } catch (e) {}}
else if (act === 'portrait-pick') { try { var _hero = btn.closest('.oa-cast-hero'); var _pid = _hero && _hero.getAttribute('data-id') || oaSelCharId(oaRealChars()); var _pi = win.querySelector('[data-oa-portrait-input]'); if (_pi && _pid) { _pi.dataset.charId = _pid; _pi.click(); } } catch (e) {}}
else if (act === 'cast-library') { try { var AW9d = oaAW(); if (AW9d && AW9d.openCharLibrary) AW9d.openCharLibrary(); } catch (e) {}}
else if (act === 'cast-new') { try { var AW9e = oaAW(); if (AW9e && AW9e.openCreateChar) AW9e.openCreateChar(); else if (AW9e && AW9e.openCharLibrary) AW9e.openCharLibrary(); } catch (e) {}}
else if (act === 'mode-wenyou') { try { if (typeof AppManager !== 'undefined' && AppManager.launch) AppManager.launch('wenyou'); } catch (e) {}}
else if (act === 'mode-vn') { view = 'vn'; notice = ''; app._refresh();}
else if (act === 'vn-play') { try { var AW9f = oaAW(); if (AW9f && AW9f.openVNPlayer) AW9f.openVNPlayer(id); } catch (e) {}}
else if (act === 'vn-del') { try { var AW9g = oaAW(); if (AW9g && AW9g.deleteVN) AW9g.deleteVN(id); } catch (e) {} notice = '已删除这部视觉小说。'; app._refresh();}
else if (act === 'vn-audio') { try { var _vn = null; try { var AW9a2 = oaAW(); if (AW9a2 && AW9a2.getVN) _vn = AW9a2.getVN(id); } catch (e) {} if (window.XWLAudio) window.XWLAudio.openPanel(id, _vn ? '《' + _vn.title + '》的音频' : '作品音频'); } catch (e) {}}
else if (act === '3d-toggle') { try { if (!oa3dWide()) { notice = '3D 场景只在大屏（宽屏）上开启，手机用 2D 版。'; } else { oa3dSetPref(oa3dPref() === 'on' ? 'off' : 'on'); notice = ''; } } catch (e) {} app._refresh();}
else if (act === 'prev-reel') cycleReel(-1);
else if (act === 'next-reel') cycleReel(1);
else if (act === 'sel-reel') { var all = allScripts(); if (all[idx]) { selId = all[idx].id; notice = ''; app._refresh();}}
else if (act === 'frame') { /* 放映中胶片条只做进度展示，不跳转 */}
else if (act === 'play-sel') { var s = findScript(selId); if (s) startPlay(s); app._refresh();}
else if (act === 'play-sel-id') { var s2 = findScript(id); if (s2) startPlay(s2); app._refresh();}
else if (act === 'play-custom') { var s3 = findScript(id); if (s3) startPlay(s3); app._refresh();}
else if (act === 'resume-play') { view = 'play'; notice = ''; app._refresh();}
else if (act === 'next') { advance(); app._refresh(); try { if (!window.matchMedia || !window.matchMedia('(prefers-reduced-motion: reduce)').matches) { _jbWheelDeg = (_jbWheelDeg + 60) % 360; var _jw = win.querySelector('.sc-wheel[data-act="next"]'); if (_jw) { var _jd = _jbWheelDeg; requestAnimationFrame(function () { requestAnimationFrame(function () { try { if (_jw.isConnected) _jw.style.transform = 'rotate(' + _jd + 'deg)'; } catch (e) {} }); }); } } } catch (e) {} }
else if (act === 'choose') { choose(idx); app._refresh();}
else if (act === 'exit-play') { if (session) session.exitConfirm = true; persistSession(session); app._refresh();}
else if (act === 'exit-cancel') { if (session) { session.exitConfirm = false; persistSession(session);} app._refresh();}
else if (act === 'exit-save') { if (session) session.exitConfirm = false; saveCurrent(false); app._refresh();}
else if (act === 'exit-discard') { discardCurrent(); app._refresh();}
else if (act === 'save-memory') { saveCurrent(true); app._refresh();}
else if (act === 'discard-memory') { discardCurrent(); app._refresh();}
else if (act === 'goal-yes' || act === 'goal-no') { if (session && !session.goalJudged) { var scg = findScript(session.scriptId); if (scg && scg.charGoal && scg.charGoal.goal) { session.goalMet = (act === 'goal-yes'); session.goalJudged = true; session.affection = aeClamp(session.affection + (session.goalMet ? 5 : -5)); session.ended = computeEnding(scg, session.affection); logEvent('script_goal', getCharName(), '小目标评判：' + scg.charGoal.goal + '——' + (session.goalMet ? '达成（好感+5）' : '未达成（好感-5）'), { kind: 'goal', scriptId: scg.id, met: session.goalMet }); persistSession(session); } } app._refresh();}
else if (act === 'vote-ending') { if (session) { var scv = findScript(session.scriptId); if (scv && scv.endings && scv.endings[idx]) { session.vote = scv.endings[idx].label; var vr = recordVote(scv.id, scv.title, session.vote); try { if (typeof window !== 'undefined' && window.GroupZ && window.GroupZ.voteEnding) window.GroupZ.voteEnding(scv.id, session.vote); } catch (e) {} logEvent('script_vote', getCharName(), '投票最喜欢的结局：' + session.vote + '（《' + scv.title + '》' + (vr.firstTime ? '，首次投票：AE 镜像+1，已同步 Z 组（结局之选）' : '，更新选择：Z 组记一票，AE 镜像不重复计分') + '）', { kind: 'vote', scriptId: scv.id, ending: session.vote }); persistSession(session); } } app._refresh();}
else if (act === 'deck-draw') { var dk = aeQuizDraw(btn.getAttribute('data-kind') || 'question'); if (session && (view === 'play' || view === 'ending')) { session.deckDraw = dk; persistSession(session); } else { homeDeckDraw = dk; } app._refresh();}
else if (act === 'plays-search') { var q = win.querySelector('#sc-plays-q'); playSearch = q ? q.value : ''; app._refresh();}
else if (act === 'plays-export') { try { var jl = aePlaysToJsonl(loadPlays()); var doc = win.ownerDocument || document; var blob = new Blob([jl], { type: 'application/jsonl' }); var url = URL.createObjectURL(blob); var a = doc.createElement('a'); a.href = url; a.download = 'script-plays.jsonl'; doc.body.appendChild(a); a.click(); setTimeout(function () { try { URL.revokeObjectURL(url); if (a.parentNode) a.parentNode.removeChild(a); } catch (e) {} }, 800); notice = '游玩记录已导出 JSONL（' + loadPlays().length + ' 场）。'; } catch (e) { notice = '导出失败：' + (e && e.message); } app._refresh();}
else if (act === 'open-play') { detailPlayId = id; view = 'playDetail'; notice = ''; app._refresh();}
else if (act === 'del-play') { try { if (!window.confirm('确定删除这场游玩记录吗？归巢记忆不受影响。')) return; } catch (e) {} saveArr(PLAYS_KEY, loadPlays().filter(function (p) { return p.id !== id; })); if (detailPlayId === id) { detailPlayId = null; view = 'plays'; } notice = '已删除这场游玩记录（不影响归巢记忆）。'; app._refresh();}
else if (act === 'open-saved') { detailId = id; view = 'savedDetail'; notice = ''; app._refresh();}
else if (act === 'del-saved') { try { if (!window.confirm('确定删除这条记忆吗？归巢里对应的那条记忆也会一起删掉，不可恢复。')) return; } catch (e) {} deleteSavedRecord(id); detailId = null; view = 'archive'; notice = '已删除，归巢里对应的那条记忆也一起删了。'; app._refresh();}
else if (act === 'new-custom') { editDraft = blankDraft(); editId = null; view = 'editorForm'; notice = ''; app._refresh();}
else if (act === 'edit-custom') { var c = findScript(id); if (c) { editDraft = scriptToDraft(c); editId = id; view = 'editorForm'; notice = ''; app._refresh();}}
else if (act === 'del-custom') {
var cf = null; try { cf = window.confirm('确定删除这个自定义剧本吗？已保存的记忆不受影响。');} catch (e) { cf = null;}
if (cf === false) return;
saveArr(CUSTOM_KEY, loadArr(CUSTOM_KEY).filter(function (x) { return x.id!== id;}));
notice = '自定义剧本已删除。'; app._refresh();
}
else if (act === 'ed-add-scene') { readDraftFromForm(win); editDraft.scenes.push({ title: '第' + (editDraft.scenes.length + 1) + '幕', linesText: '旁白：', choicePrompt: '', optionsText: ''}); app._refresh();}
else if (act === 'ed-del-scene') { try { if (!window.confirm('确定删掉这一幕吗？这一幕的台词和选项都会丢掉。')) return; } catch (e) {} readDraftFromForm(win); editDraft.scenes.splice(idx, 1); app._refresh();}
else if (act === 'ed-cancel') { editDraft = null; view = 'editorList'; notice = ''; app._refresh();}
else if (act === 'ed-save') {
readDraftFromForm(win);
var sc = draftToScript(editDraft);
var errs = validateScript(sc);
if (errs.length) { notice = '还不能保存：' + errs.join('；'); app._refresh(); return;}
var arr = loadArr(CUSTOM_KEY);
var k = -1; arr.forEach(function (x, i) { if (x.id === sc.id) k = i;});
if (k >= 0) arr[k] = sc; else arr.push(sc);
saveArr(CUSTOM_KEY, arr);
editDraft = null; view = 'editorList'; notice = '剧本「' + sc.title + '」已保存，可以放映了。'; app._refresh();
}
};
});
/* [GROUP-FIX9] VN 上传接线 + 人物条滑动选中 + 3D 初始化（每次 renderBody 重绘后
   bindBody 都会跑，节点是新造的，不会重复绑；滑动选中只在真有横向溢出时才生效）。 */
try { var _oaUp = win.querySelector('[data-oa-vn-upload]'); if (_oaUp) _oaUp.addEventListener('change', function (ev) { var f = ev.target && ev.target.files && ev.target.files[0]; if (!f) return; try { var AW9u = oaAW(); if (AW9u && AW9u.handleVNFile) AW9u.handleVNFile(f); } catch (e) {} }); } catch (e) {}
try {
  var _oaPortraitInput = win.querySelector('[data-oa-portrait-input]');
  if (_oaPortraitInput) _oaPortraitInput.addEventListener('change', function (ev) {
    var f = ev.target && ev.target.files && ev.target.files[0], cid = _oaPortraitInput.dataset.charId || oaSelCharId(oaRealChars());
    if (!f || !cid) return;
    if (!(f.type === 'image/png' || /\.png$/i.test(f.name)) || f.size > 8 * 1024 * 1024) { window.alert('请选择 8MB 以内的 PNG 图片。'); _oaPortraitInput.value = ''; return; }
    var rd = new FileReader();
    rd.onload = function () {
      var im = new Image();
      im.onload = function () {
        try {
          var scale = Math.min(1, 520 / (im.naturalWidth || im.width), 720 / (im.naturalHeight || im.height));
          var cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round((im.naturalWidth || im.width) * scale)); cv.height = Math.max(1, Math.round((im.naturalHeight || im.height) * scale));
          var cx = cv.getContext('2d'); cx.clearRect(0, 0, cv.width, cv.height); cx.drawImage(im, 0, 0, cv.width, cv.height);
          var data = cv.toDataURL('image/png');
          if (data.length > 2100000) { window.alert('这张 PNG 仍然太大，请换一张较小的透明立绘。'); return; }
          if (!oaSetPortrait(cid, data)) { window.alert('保存失败：本机存储空间不足，请先移除较大的本地图片。'); return; }
          app._refresh();
        } catch (e) { window.alert('PNG 处理失败，请尝试另一张图片。'); }
        finally { _oaPortraitInput.value = ''; }
      };
      im.onerror = function () { window.alert('无法读取这张 PNG 图片。'); _oaPortraitInput.value = ''; };
      im.src = String(rd.result || '');
    };
    rd.onerror = function () { window.alert('读取图片失败。'); _oaPortraitInput.value = ''; };
    rd.readAsDataURL(f);
  });
} catch (e) {}
try { var _oaStrip = win.querySelector('.sc-cast-strip'); if (_oaStrip) _oaStrip.addEventListener('scroll', function () { try { if (_oaStrip.scrollWidth <= _oaStrip.clientWidth + 4) return; if (_oaStrip._oaT) clearTimeout(_oaStrip._oaT); _oaStrip._oaT = setTimeout(function () { var cards = _oaStrip.querySelectorAll('.sc-cast-card[data-id]'); if (!cards.length) return; var mid = _oaStrip.scrollLeft + _oaStrip.clientWidth / 2; var best = null, bestD = 1e9; for (var i = 0; i < cards.length; i++) { var c = cards[i]; var cc = c.offsetLeft + c.offsetWidth / 2; var d = Math.abs(cc - mid); if (d < bestD) { bestD = d; best = c; } } if (!best) return; var bid = best.getAttribute('data-id'); var AW9h = oaAW(); var cur = ''; try { cur = AW9h.scriptCharId(); } catch (e) {} if (bid && bid !== cur) { try { AW9h.setScriptChar(bid); } catch (e) {} var all = _oaStrip.querySelectorAll('.sc-cast-card'); for (var j = 0; j < all.length; j++) all[j].classList.toggle('on', all[j] === best); var lab = win.querySelector('[data-oa-curcast]'); if (lab) lab.textContent = best.querySelector('.sc-cast-name').textContent; } }, 140); } catch (e) {} }, { passive: true }); } catch (e) {}
try { oaEnsure3D(win); } catch (e) {}
/* [JB] 放映胶片条：每次重绘后把当前帧滚到条中间（直接算 scrollLeft，不用 scrollIntoView，避免拖动整页）。 */
try { var _ff = win.querySelector('.sc-film .sc-frame.on'); if (_ff) { var _fc = win.querySelector('.sc-film'); if (_fc) { var _fr = _ff.getBoundingClientRect(), _cr = _fc.getBoundingClientRect(); _fc.scrollLeft = Math.max(0, _fc.scrollLeft + (_fr.left + _fr.width / 2) - (_cr.left + _cr.width / 2)); } } } catch (e) {}
};
var app = gdApp('script', '', '', '演完选「保存记忆」才会写进归巢。', renderBody, bindBody);
GD.scriptApp = app;
GD.scriptCore = { BUILTINS: SCRIPT_BUILTINS, CUSTOM_KEY: CUSTOM_KEY, SAVED_KEY: SAVED_KEY, SESSION_KEY: SESSION_KEY, GC_KEY: GC_KEY,
allScripts: allScripts, findScript: findScript, computeEnding: computeEnding, validateScript: validateScript,
parseLines: parseLines, parseOptions: parseOptions, buildMemoryContent: buildMemoryContent,
saveMemoryRecord: saveMemoryRecord, deleteSavedRecord: deleteSavedRecord, clearSession: clearSession,
loadSession: loadSession, getCharName: getCharName, getLook: getLook, charSvg: charSvg,
AE_MARK: AE_MARK, PLAYS_KEY: PLAYS_KEY, ACH_KEY: ACH_KEY, EVENT_KEY: EVENT_KEY,
logEvent: logEvent, readEvents: readEvents, loadPlays: loadPlays, savePlays: savePlays, loadAch: loadAch, recordVote: recordVote, recordPlay: recordPlay,
dailyQuote: aeDailyQuote, quizDraw: aeQuizDraw, maybeRandomEvent: aeMaybeRandomEvent, roundDm: aeRoundDm, charAction: aeCharAction, roundSummary: aeRoundSummary,
keyFacts: aeKeyFacts, archiveSummary: aeArchiveSummary, playsToJsonl: aePlaysToJsonl, searchPlays: aeSearchPlays, summarizeEvents: aeSummarizeEvents, zInterface: aeZInterface,
saveKeyFactsRecord: saveKeyFactsRecord, ensureRoundFields: ensureRoundFields, finishRoundSummary: finishRoundSummary, maybeTriggerHidden: maybeTriggerHidden};
window.ScriptAE = { MARK: AE_MARK, PLAYS_KEY: PLAYS_KEY, ACH_KEY: ACH_KEY, EVENT_KEY: EVENT_KEY, TEMPLATE_NOTE: AE_TEMPLATE_NOTE,
DAILY_QUOTES: AE_DAILY_QUOTES, QUIZ_QUESTIONS: AE_QUIZ_QUESTIONS, SCENE_CARDS: AE_SCENE_CARDS, RANDOM_EVENTS: AE_RANDOM_EVENTS,
dailyQuote: aeDailyQuote, pick: aePick, quizDraw: aeQuizDraw, maybeRandomEvent: aeMaybeRandomEvent, roundDm: aeRoundDm, charAction: aeCharAction, roundSummary: aeRoundSummary,
keyFacts: aeKeyFacts, archiveSummary: aeArchiveSummary, playsToJsonl: aePlaysToJsonl, searchPlays: aeSearchPlays,
logEvent: logEvent, readEvents: readEvents, summarizeEvents: aeSummarizeEvents,
loadPlays: loadPlays, savePlays: savePlays, recordPlay: recordPlay, loadAch: loadAch, saveAch: saveAch, recordVote: recordVote,
zInterface: aeZInterface, core: GD.scriptCore };
GD.scriptAE = window.ScriptAE;
try { if (typeof AppManager!== 'undefined') AppManager.register('script', app);} catch (e) {}
})();

/* ══════════ AD组 · 习惯 · phone_habits_v1 ══════════
   GROUP-AD-HABITS：日程习惯区 8 项，原接 D 组日程 app；GROUP-FIX7 起日程 app 已删，习惯独立挂载（见第 1 节）
   与备忘录（phone_memo_v1），不另起 app。
   做法出处（只借思路，未复制代码）：
   - habit-tracker（批量调研）：习惯数组 + habitId:date 扁平映射、
     今日/周/月三视图、91 天热力图、只数计划日的 streak、
     待办 + 自动保存速记、专注/闲逛/睡眠 + 话痨滑杆。
   - notion-aesthetic-pomodoro（批量调研）：今日完成率进度环、
     最长连续展示；其循环/打卡是 Future Improvements，未借实现。
   - 小组件：数据接口供 W/AC 组件系统挂接（本文件尚未合入该系统，
     见 widgetData/renderWidgetHTML 注释）。
   - 报喜：走微信主动消息通道（与 M 组 wxPush / O 组 _dispatch 同款
     做法），受 phone_settings_v3 proactiveMsg 与 CharInnerLife
     节流门约束。
   新增键：phone_habits_v1（见补丁头注释）。只读复用：
   phone_schedule_v1、phone_memo_v1、phone_settings_v3、
   phone_wechat_store_v2。无外链，不连真实账号。 */
(function () {
var KEY = 'phone_habits_v1';
var MILESTONES = [7, 14, 30, 60, 100];
var CATEGORIES = ['运动', '健康', '学习', '生活', '其他'];
var EMOJIS = ['🌱', '🏃', '📚', '💧', '🧘', '🎵', '✍️', '🥗', '😴', '🧹', '💰', '🌙'];
var COLORS = ['#5b8c5a', '#e07856', '#5a7ba6', '#b08968', '#8a7ca8', '#c25e7a'];
var HEAT_COLORS = ['#f0ebe6', '#d3e8c2', '#a9d18e', '#6faf5e', '#3d7a37'];
var MODES = { focus: '专注', roam: '闲逛', sleep: '睡眠' };

function p2(n) { return String(n).padStart(2, '0'); }
function dstr(d) { return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
function parseD(s) { var p = String(s || '').split('-'); return new Date(+p[0], (+p[1] || 1) - 1, +p[2] || 1); }
function addDays(s, n) { var d = parseD(s); d.setDate(d.getDate() + n); return dstr(d); }
function dow(s) { return parseD(s).getDay(); }
function clampN(v, lo, hi) { v = +v || 0; return v < lo ? lo : (v > hi ? hi : v); }

function defaultData() {
    return { habits: [], checks: {}, todos: [], quickNote: '', settings: { mode: 'roam', chattiness: 50, celebrated: {} } };
}
function load() {
    var d = store.get(KEY, null);
    if (!d || typeof d !== 'object') { d = defaultData(); store.set(KEY, d); return d; }
    if (!Array.isArray(d.habits)) d.habits = [];
    if (!d.checks || typeof d.checks !== 'object') d.checks = {};
    if (!Array.isArray(d.todos)) d.todos = [];
    if (typeof d.quickNote !== 'string') d.quickNote = '';
    if (!d.settings || typeof d.settings !== 'object') d.settings = {};
    if (MODES[d.settings.mode] === undefined) d.settings.mode = 'roam';
    if (typeof d.settings.chattiness !== 'number') d.settings.chattiness = 50;
    if (!d.settings.celebrated || typeof d.settings.celebrated !== 'object') d.settings.celebrated = {};
    d.habits.forEach(function (h, i) {
        if (!h.freq || typeof h.freq !== 'object') h.freq = { type: 'daily', days: [] };
        if (['daily', 'weekdays', 'weekends', 'custom'].indexOf(h.freq.type) < 0) h.freq.type = 'daily';
        if (!Array.isArray(h.freq.days)) h.freq.days = [];
        if (typeof h.archived !== 'boolean') h.archived = false;
        if (!h.color) h.color = COLORS[i % COLORS.length];
    });
    return d;
}
function save(d) { store.set(KEY, d); return d; }

/* ── 频率：某天是不是计划日（纯函数）── */
function isPlanned(h, dateStr) {
    var t = (h && h.freq && h.freq.type) || 'daily';
    var w = dow(dateStr);
    if (t === 'daily') return true;
    if (t === 'weekdays') return w >= 1 && w <= 5;
    if (t === 'weekends') return w === 0 || w === 6;
    if (t === 'custom') return (h.freq.days || []).indexOf(w) >= 0;
    return true;
}
function isChecked(d, hid, dateStr) { return d.checks[hid + ':' + dateStr] === true; }

/* ── 连续打卡：只数计划日，跳过非计划日；今天未打卡时从昨天起算（纯函数）── */
function streakFor(h, d, refDate) {
    refDate = refDate || todayStr();
    var cur = refDate;
    if (isPlanned(h, cur) && !isChecked(d, h.id, cur)) cur = addDays(cur, -1);
    var n = 0;
    for (var i = 0; i < 370; i++) {
        if (!isPlanned(h, cur)) { cur = addDays(cur, -1); continue; }
        if (isChecked(d, h.id, cur)) { n++; cur = addDays(cur, -1); }
        else break;
    }
    return n;
}
function longestStreak(h, d, refDate) {
    refDate = refDate || todayStr();
    var best = 0, run = 0;
    var cur = refDate;
    for (var i = 0; i < 370; i++) {
        if (!isPlanned(h, cur)) { cur = addDays(cur, -1); continue; }
        if (isChecked(d, h.id, cur)) { run++; if (run > best) best = run; }
        else run = 0;
        cur = addDays(cur, -1);
    }
    return best;
}
function completionRate(h, d, days, refDate) {
    days = days || 28; refDate = refDate || todayStr();
    var planned = 0, done = 0;
    for (var i = 0; i < days; i++) {
        var ds = addDays(refDate, -i);
        if (!isPlanned(h, ds)) continue;
        planned++;
        if (isChecked(d, h.id, ds)) done++;
    }
    return { planned: planned, done: done, pct: planned ? Math.round(done * 100 / planned) : 0 };
}
function weekCounts(h, d, refDate) {
    refDate = refDate || todayStr();
    var w = dow(refDate);
    var thisMon = addDays(refDate, -(w === 0 ? 6 : w - 1));
    var lastMon = addDays(thisMon, -7);
    var count = function (mon) {
        var n = 0;
        for (var i = 0; i < 7; i++) { var ds = addDays(mon, i); if (isPlanned(h, ds) && isChecked(d, h.id, ds)) n++; }
        return n;
    };
    return { thisWeek: count(thisMon), lastWeek: count(lastMon), weekStart: thisMon };
}
function weeklyInsight(h, d, refDate) {
    var c = weekCounts(h, d, refDate);
    var delta = c.thisWeek - c.lastWeek;
    var cmp = delta > 0 ? '比上周多 ' + delta + ' 次' : (delta < 0 ? '比上周少 ' + (-delta) + ' 次' : '和上周一样');
    return { text: '本周' + h.name + ' ' + c.thisWeek + ' 次，' + cmp, thisWeek: c.thisWeek, lastWeek: c.lastWeek, delta: delta };
}
function weekBuckets(h, d, refDate) {
    refDate = refDate || todayStr();
    var w = dow(refDate);
    var thisMon = addDays(refDate, -(w === 0 ? 6 : w - 1));
    var out = [];
    for (var k = 3; k >= 0; k--) {
        var mon = addDays(thisMon, -7 * k);
        var planned = 0, done = 0;
        for (var i = 0; i < 7; i++) { var ds = addDays(mon, i); if (isPlanned(h, ds)) { planned++; if (isChecked(d, h.id, ds)) done++; } }
        out.push({ weekStart: mon, planned: planned, done: done });
    }
    return out;
}
/* 91 天热力图：按当天打卡总数分 5 档（0 / 1 / 2 / 3 / 4+），纯函数 */
function heatmap(d, refDate) {
    refDate = refDate || todayStr();
    var out = [];
    for (var i = 90; i >= 0; i--) {
        var ds = addDays(refDate, -i);
        var n = 0;
        d.habits.forEach(function (h) { if (!h.archived && isChecked(d, h.id, ds)) n++; });
        out.push({ date: ds, count: n, level: n >= 4 ? 4 : n });
    }
    return out;
}
function activeHabits(d) { return d.habits.filter(function (h) { return !h.archived; }); }
function todayStats(d, refDate) {
    refDate = refDate || todayStr();
    var hs = activeHabits(d).filter(function (h) { return isPlanned(h, refDate); });
    var done = hs.filter(function (h) { return isChecked(d, h.id, refDate); }).length;
    var best = 0;
    activeHabits(d).forEach(function (h) { var l = longestStreak(h, d, refDate); if (l > best) best = l; });
    return { total: hs.length, done: done, pct: hs.length ? Math.round(done * 100 / hs.length) : 0, longest: best };
}

/* ── 习惯增删改 / 归档 / 拖拽排序 ── */
function addHabit(input) {
    var d = load();
    var name = String((input && input.name) || '').trim();
    if (!name) return null;
    var h = {
        id: uid('hb'), name: name.slice(0, 20),
        emoji: (input && input.emoji) || '🌱',
        category: (input && input.category) || '生活',
        color: COLORS[d.habits.length % COLORS.length],
        freq: { type: ((input && input.freq && input.freq.type) || 'daily'), days: ((input && input.freq && input.freq.days) || []).slice() },
        archived: false, createdAt: Date.now()
    };
    d.habits.push(h); save(d); return h;
}
function findHabit(d, id) { return d.habits.find(function (h) { return h.id === id; }) || null; }
function updateHabit(id, patch) {
    var d = load(); var h = findHabit(d, id); if (!h) return null;
    if (patch.name !== undefined) h.name = String(patch.name).trim().slice(0, 20) || h.name;
    if (patch.emoji !== undefined) h.emoji = patch.emoji;
    if (patch.category !== undefined) h.category = patch.category;
    if (patch.freq !== undefined) h.freq = { type: patch.freq.type || 'daily', days: (patch.freq.days || []).slice() };
    save(d); return h;
}
function deleteHabit(id) {
    var d = load();
    d.habits = d.habits.filter(function (h) { return h.id !== id; });
    Object.keys(d.checks).forEach(function (k) { if (k.indexOf(id + ':') === 0) delete d.checks[k]; });
    save(d); return true;
}
function archiveHabit(id, archived) {
    var d = load(); var h = findHabit(d, id); if (!h) return null;
    h.archived = !!archived; save(d); return h;
}
function moveHabit(id, toIndex) {
    var d = load();
    var from = -1;
    d.habits.forEach(function (h, i) { if (h.id === id) from = i; });
    if (from < 0) return false;
    toIndex = clampN(toIndex, 0, d.habits.length - 1);
    var h = d.habits.splice(from, 1)[0];
    d.habits.splice(toIndex, 0, h);
    save(d); return true;
}
function setCheck(id, dateStr, done) {
    var d = load();
    if (done) d.checks[id + ':' + dateStr] = true; else delete d.checks[id + ':' + dateStr];
    save(d); return done;
}
function toggleCheck(id, dateStr, opts) {
    var d = load(); var h = findHabit(d, id);
    if (!h) return null;
    dateStr = dateStr || todayStr();
    var before = streakFor(h, d, dateStr);
    var done = !isChecked(d, id, dateStr);
    if (done) d.checks[id + ':' + dateStr] = true; else delete d.checks[id + ':' + dateStr];
    save(d);
    var after = streakFor(h, load(), dateStr);
    var res = { done: done, streak: after, longest: longestStreak(h, load(), dateStr), celebrates: [] };
    if (done) {
        MILESTONES.forEach(function (m) {
            if (before < m && after >= m) res.celebrates.push(celebrate(h, m, opts));
        });
    }
    return res;
}

/* ── 待办 + 速记（待办即时写盘；速记由 UI debounce 后调 setQuickNote）── */
function addTodo(text) {
    var d = load(); text = String(text || '').trim(); if (!text) return null;
    var t = { id: uid('td'), text: text.slice(0, 80), done: false, createdAt: Date.now() };
    d.todos.push(t); save(d); return t;
}
function toggleTodo(id) { var d = load(); var t = d.todos.find(function (x) { return x.id === id; }); if (!t) return null; t.done = !t.done; save(d); return t; }
function delTodo(id) { var d = load(); d.todos = d.todos.filter(function (x) { return x.id !== id; }); save(d); return true; }
function setQuickNote(text) { var d = load(); d.quickNote = String(text || ''); save(d); return d.quickNote; }

/* ── 模式 + 话痨程度 ── */
function getMode() { return load().settings.mode; }
function setMode(m) { if (MODES[m] === undefined) return null; var d = load(); d.settings.mode = m; save(d); return m; }
function getChattiness() { return load().settings.chattiness; }
function setChattiness(v) { var d = load(); d.settings.chattiness = clampN(Math.round(v), 0, 100); save(d); return d.settings.chattiness; }

/* ── 报喜：走微信主动消息通道 ── */
function charName() {
    try {
        if (typeof AppRegistry !== 'undefined' && AppRegistry.wechat && AppRegistry.wechat.wxStore) {
            var ss = AppRegistry.wechat.wxStore.sessions || [];
            var s0 = ss.find(function (x) { return x && !x.isGroup && x.name; });
            if (s0) return s0.name;
        }
    } catch (e) {}
    try {
        var raw = localStorage.getItem('phone_wechat_store_v2');
        if (raw) { var ss2 = (JSON.parse(raw).sessions || []).filter(function (x) { return x && !x.isGroup && x.name; }); if (ss2.length) return ss2[0].name; }
    } catch (e) {}
    return '他';
}
function proactiveAllowed() {
    try { var s = store.get('phone_settings_v3', null); return !!(s && s.proactiveMsg === true); } catch (e) { return false; }
}
function deliverToWeChat(name, text) {
    var delivered = false;
    try {
        var st = (typeof AppRegistry !== 'undefined' && AppRegistry.wechat) ? AppRegistry.wechat.wxStore : null;
        var sess = st && (st.sessions || []).find(function (x) { return x.name === name && !x.isGroup; });
        if (sess) {
            sess.messages = sess.messages || [];
            sess.messages.push({ id: 'ad_' + Date.now(), sender: name, type: 'text', content: text, time: '刚刚' });
            sess.preview = text; sess.unread = (sess.unread || 0) + 1; delivered = true;
            try { if (typeof WeChatAppEngine !== 'undefined' && WeChatAppEngine.renderUpdates) WeChatAppEngine.renderUpdates(); } catch (e) {}
        }
    } catch (e) {}
    if (!delivered) {
        try {
            var raw = localStorage.getItem('phone_wechat_store_v2');
            if (raw) {
                var data = JSON.parse(raw);
                var s2 = (data.sessions || []).find(function (x) { return x.name === name && !x.isGroup; });
                if (s2) {
                    s2.messages = s2.messages || [];
                    s2.messages.push({ id: 'ad_' + Date.now(), sender: name, type: 'text', content: text, time: '刚刚' });
                    s2.preview = text; s2.unread = (s2.unread || 0) + 1;
                    localStorage.setItem('phone_wechat_store_v2', JSON.stringify(data));
                    delivered = true;
                }
            }
        } catch (e) {}
    }
    return delivered;
}
function celebrateText(h, milestone, chattiness) {
    var base = '你已经连续' + h.name + ' ' + milestone + ' 天了，好厉害！';
    if (chattiness < 30) return base;
    if (chattiness >= 70) return base + '我都看在眼里呢，今天也要一起加油呀。';
    return base + '继续保持呀。';
}
function celebrate(h, milestone, opts) {
    opts = opts || {};
    var d = load();
    var key = h.id + ':' + milestone;
    if (d.settings.celebrated[key] && !opts.force) return { sent: false, reason: 'already_celebrated', milestone: milestone };
    if (d.settings.mode === 'focus' && !opts.force) return { sent: false, reason: 'focus_mode', milestone: milestone };
    if (!proactiveAllowed() && !opts.force) return { sent: false, reason: 'proactive_off', milestone: milestone };
    if (!opts.force) {
        try {
            if (window.CharInnerLife && window.CharInnerLife.canSendProactive) {
                var g = window.CharInnerLife.canSendProactive(new Date());
                if (!g.ok) { try { window.CharInnerLife.noteSuppressed('habit_celebrate:' + g.reason); } catch (e) {} return { sent: false, reason: 'inner_gate:' + g.reason, milestone: milestone }; }
            }
        } catch (e) {}
    }
    var text = celebrateText(h, milestone, d.settings.chattiness);
    var ok = deliverToWeChat(charName(), text);
    if (ok) {
        var d2 = load(); d2.settings.celebrated[key] = Date.now(); save(d2);
        try { if (window.CharInnerLife && window.CharInnerLife.noteSent) window.CharInnerLife.noteSent('habit_celebrate', text, charName()); } catch (e) {}
        return { sent: true, reason: 'ok', milestone: milestone, text: text };
    }
    return { sent: false, reason: 'no_session', milestone: milestone, text: text };
}

/* ── 小组件数据接口 ──
   W/AC 组的小组件系统在本文件里尚未合入：没有组件仓库 /
   widgetRegistry，只有 desktop_widgets_v2 的硬编码渲染
   （clock/token/diary/ahui*）。F2 于 2026-11-27 查过 js/13 ACWidgets：
   它的商店 CATALOG 只有 heatmap/focus/pet/game/read/quote 六个 id，
   没有 todos/habits，addWidget 会直接拒绝未知 id，所以这里不硬接桌面，
   习惯设置页也不再放静态预览与说明按钮（见 renderSettings，只留一行
   “预览图 · 尚未上线”的诚实说明）。下面只保留同一份数据的只读接口 +
   可直接放进渲染映射的 HTML 字符串，等 W/AC 提供对应组件 id 后挂接。 */
function widgetData(refDate) {
    refDate = refDate || todayStr();
    var d = load();
    return {
        date: refDate,
        todos: d.todos.filter(function (t) { return !t.done; }).slice(0, 5),
        todosDone: d.todos.filter(function (t) { return t.done; }).length,
        habitsToday: activeHabits(d).filter(function (h) { return isPlanned(h, refDate); }).map(function (h) {
            return { id: h.id, name: h.name, emoji: h.emoji, color: h.color, done: isChecked(d, h.id, refDate), streak: streakFor(h, d, refDate) };
        }),
        todayPct: todayStats(d, refDate).pct
    };
}
function renderWidgetHTML(kind, refDate) {
    var w = widgetData(refDate);
    if (kind === 'todos') {
        var items = w.todos.map(function (t) { return '<div style="font-size:13px;padding:5px 0;border-bottom:1px solid #f0edea;">• ' + esc(t.text) + '</div>'; }).join('');
        return '<div class="sys-widget" data-hb-widget="todos"><div style="font-size:13px;font-weight:600;">今日待办 · ' + w.todos.length + ' 件待做</div>'
            + (items || '<div style="font-size:13px;color:#a8a29c;padding:6px 0;">今天没有待办，享受空闲吧。</div>') + '</div>';
    }
    var rows = w.habitsToday.map(function (h) { return '<div style="font-size:13px;padding:5px 0;border-bottom:1px solid #f0edea;">' + (h.done ? icSvg('check',12) + ' ' : '• ') + esc(h.emoji + ' ' + h.name) + ' · ' + h.streak + ' 天</div>'; }).join('');
    return '<div class="sys-widget" data-hb-widget="habits"><div style="font-size:13px;font-weight:600;">习惯打卡 · 今日 ' + w.todayPct + '%</div>'
        + (rows || '<div style="font-size:13px;color:#a8a29c;padding:6px 0;">今天没有计划中的习惯。</div>') + '</div>';
}

/* ── 习惯页 UI 状态（只活在内存里，不另开 localStorage 键）── */
var ui = {
    page: 'habits', view: 'today', detailId: null, monthSel: null, /* GROUP-FIX7：日程页已删，默认即习惯页 */
    weekOffset: 0, monthCursor: null, showForm: false,
    formEmoji: '🌱', formFreq: 'daily', formDays: [1, 2, 3, 4, 5],
    newName: '', dragId: null, qnTimer: null, celebrateToast: ''
};
function tabBar(page) { /* GROUP-FIX7：日程 app 已删，只剩习惯一个标签 */
    return '<div class="gd-tabbar" style="margin:12px 16px 0;">'
        + '<div class="gd-tab' + (page === 'habits' ? ' on' : '') + '" data-act="page-habits">习惯</div></div>';
}
function freqLabel(h) {
    var t = (h.freq && h.freq.type) || 'daily';
    if (t === 'daily') return '每天';
    if (t === 'weekdays') return '工作日';
    if (t === 'weekends') return '周末';
    return '每周' + (h.freq.days || []).map(function (d) { return '日一二三四五六'[d]; }).join('、');
}
function ring(pct) {
    var c = 188.5;
    return '<svg width="76" height="76" viewBox="0 0 76 76"><circle cx="38" cy="38" r="30" fill="none" stroke="#f0ebe6" stroke-width="7"/>'
        + '<circle cx="38" cy="38" r="30" fill="none" stroke="#5b8c5a" stroke-width="7" stroke-linecap="round" stroke-dasharray="' + (pct / 100 * c).toFixed(1) + ' ' + c + '" transform="rotate(-90 38 38)"/>'
        + '<text x="38" y="43" text-anchor="middle" font-size="15" font-weight="700" fill="#2b2a28">' + pct + '%</text></svg>';
}
function renderToday(d) {
    var today = todayStr();
    var st = todayStats(d, today);
    var hs = activeHabits(d);
    var html = '<div class="gd-card" style="display:flex;gap:16px;align-items:center;">' + ring(st.pct)
        + '<div style="flex:1;"><div style="font-size:15px;font-weight:600;">今日完成率 ' + st.done + ' / ' + st.total + '</div>'
        + '<div style="font-size:12px;color:#9a958f;margin-top:4px;">最长连续打卡 ' + st.longest + ' 天 · ' + today + ' ' + WEEK_CN[new Date().getDay()] + '</div>'
        + '<div style="font-size:12px;color:#9a958f;margin-top:2px;">点圆圈打卡，习惯只在计划日出现。</div></div></div>';
    /* HB-U（F2）：里程碑报喜用应用内卡片，不再弹原生 alert；8 秒后自动收起，也可点“知道了”关闭。 */
    if (ui.celebrateToast) html += '<div class="gd-card" style="background:#fffdf8;border:1px solid rgba(30,39,72,.25);"><div style="font-size:13px;line-height:1.7;">里程碑 · ' + esc(ui.celebrateToast) + '</div><div style="text-align:right;margin-top:6px;"><button class="gd-btn-ghost" data-hb-act="toast-close" style="padding:6px 12px;font-size:12px;">知道了</button></div></div>';
    if (!hs.length) {
        html += '<div class="gd-empty">还没有习惯<br><span style="font-size:12px;">点下面「新建习惯」，从每天一件小事开始。</span></div>';
    }
    hs.forEach(function (h, idx) {
        var planned = isPlanned(h, today);
        var done = isChecked(d, h.id, today);
        var sk = streakFor(h, d, today);
        var ins = weeklyInsight(h, d, today);
        html += '<div class="gd-card" data-hb-drag="' + h.id + '" data-hb-index="' + idx + '" draggable="true" style="cursor:grab;">'
            + '<div class="gd-row"><div style="font-size:26px;">' + esc(h.emoji) + '</div>'
            + '<div style="flex:1;min-width:0;"><div style="font-size:15px;font-weight:600;" data-hb-act="detail-open" data-id="' + h.id + '">' + esc(h.name) + ' <span style="font-size:11px;color:#a8a29c;font-weight:400;">' + esc(h.category) + ' · ' + esc(freqLabel(h)) + '</span></div>'
            + '<div style="font-size:12px;color:#9a958f;margin-top:3px;">连续 ' + sk + ' 天 · ' + esc(ins.text) + '</div></div>'
            + '<button class="gd-btn-ghost" data-hb-act="toggle" data-id="' + h.id + '" data-date="' + today + '" style="min-width:52px;' + (done ? 'background:#5b8c5a;color:#fff;border-color:#5b8c5a;' : '') + '" ' + (planned ? '' : 'disabled') + '>' + (done ? '已打卡' : (planned ? '打卡' : '非计划日')) + '</button>'
            + '<button class="gd-btn-ghost" data-hb-act="archive" data-id="' + h.id + '" style="padding:7px 9px;font-size:12px;">归档</button>'
            + '</div><div style="font-size:11px;color:#b5b0aa;margin-top:6px;">长按拖动可调整顺序 · 点名字看详情、曲线与编辑</div></div>';
    });
    var archived = d.habits.filter(function (h) { return h.archived; });
    if (archived.length) {
        html += '<div class="gd-label">已归档（数据保留，不计入今日）</div>';
        archived.forEach(function (h) {
            html += '<div class="gd-card gd-row" style="opacity:.65;"><div style="font-size:22px;">' + esc(h.emoji) + '</div><div style="flex:1;"><div style="font-size:14px;">' + esc(h.name) + '</div><div style="font-size:12px;color:#9a958f;">最长 ' + longestStreak(h, d, today) + ' 天</div></div>'
                + '<button class="gd-btn-ghost" data-hb-act="restore" data-id="' + h.id + '" style="padding:7px 10px;font-size:12px;">恢复</button></div>';
        });
    }
    html += renderTodos(d) + renderHeatmap(d, today) + renderNewForm(d) + renderSettings(d);
    return html;
}
function renderTodos(d) {
    var html = '<div class="gd-label">待办清单 · 输入即保存</div>';
    html += '<div class="gd-card"><div style="display:flex;gap:8px;"><input class="gd-input" id="hb-todo-input" placeholder="写一件待办，回车或点添加…" style="flex:1;"><button class="gd-btn" data-hb-act="todo-add">添加</button></div>';
    if (!d.todos.length) html += '<div style="font-size:13px;color:#a8a29c;padding:10px 2px 2px;">还没有待办。</div>';
    d.todos.forEach(function (t) {
        html += '<div class="gd-row" style="padding:8px 2px;border-bottom:1px solid #f6f1ec;"><span data-hb-act="todo-toggle" data-id="' + t.id + '" style="cursor:pointer;font-size:16px;">' + (t.done ? icSvg('checkSq',16) : icSvg('sq',16)) + '</span>'
            + '<span style="flex:1;font-size:14px;' + (t.done ? 'text-decoration:line-through;color:#a8a29c;' : '') + '">' + esc(t.text) + '</span>'
            + '<span data-hb-act="todo-del" data-id="' + t.id + '" style="cursor:pointer;color:#c9c2bb;">×</span></div>';
    });
    html += '<div class="gd-label">速记 · 输入后自动保存，不用点按钮</div>'
        + '<textarea class="gd-input" id="hb-qn" rows="3" placeholder="随手记一句……" style="line-height:1.7;">' + esc(d.quickNote) + '</textarea>'
        + '<div id="hb-qn-status" style="font-size:12px;color:#8a8580;margin-top:5px;">已自动保存</div></div>';
    return html;
}
function renderHeatmap(d, refDate) {
    var hm = heatmap(d, refDate);
    var cells = hm.map(function (c) {
        return '<div title="' + c.date + ' · 打卡 ' + c.count + ' 次" data-hb-heat="' + c.date + '" data-hb-count="' + c.count + '" style="width:12px;height:12px;border-radius:3px;background:' + HEAT_COLORS[c.level] + ';"></div>';
    }).join('');
    return '<div class="gd-label">最近 91 天 · 热力图（颜色越深，当天打卡越多；悬停看日期与次数）</div>'
        + '<div class="gd-card"><div style="display:grid;grid-template-rows:repeat(7,12px);grid-auto-flow:column;gap:3px;overflow-x:auto;">' + cells + '</div>'
        + '<div style="display:flex;gap:4px;align-items:center;margin-top:8px;font-size:11px;color:#9a958f;"><span>少</span>'
        + HEAT_COLORS.map(function (c) { return '<span style="width:12px;height:12px;border-radius:3px;background:' + c + ';display:inline-block;"></span>'; }).join('')
        + '<span>多 · 0 / 1 / 2 / 3 / 4+ 次</span></div></div>';
}
function renderWeek(d) {
    var today = todayStr();
    var w = dow(today);
    var mon = addDays(today, -(w === 0 ? 6 : w - 1) + ui.weekOffset * 7);
    var days = [];
    for (var i = 0; i < 7; i++) days.push(addDays(mon, i));
    var html = '<div class="gd-card"><div style="display:flex;align-items:center;justify-content:space-between;"><button class="gd-btn-ghost" data-hb-act="week-prev">‹ 上周</button>'
        + '<div style="font-size:14px;font-weight:600;">' + mon + ' 起的一周</div>'
        + '<button class="gd-btn-ghost" data-hb-act="week-next">下周 ›</button></div>'
        + '<div style="font-size:12px;color:#9a958f;margin-top:6px;">点格子可以补打卡：点过去某天的格子就能补上（只补计划日）。</div></div>';
    var hs = activeHabits(d);
    if (!hs.length) { html += '<div class="gd-empty">还没有习惯，先去今日页新建一个。</div>'; return html; }
    hs.forEach(function (h) {
        var weekDone = 0;
        var cells = days.map(function (ds) {
            var planned = isPlanned(h, ds);
            var done = isChecked(d, h.id, ds);
            if (done) weekDone++;
            var bg = done ? '#5b8c5a' : (planned ? '#f4f1ee' : '#faf8f6');
            var ch = done ? icSvg('check',12) : (planned ? '' : '·');
            var col = done ? '#fff' : '#b5b0aa';
            return '<div data-hb-act="week-cell" data-id="' + h.id + '" data-date="' + ds + '" title="' + ds + ' ' + WEEK_CN[dow(ds)] + (planned ? (done ? ' · 已打卡' : ' · 计划日，未打卡') : ' · 非计划日') + '" style="flex:1;aspect-ratio:1;border-radius:8px;background:' + bg + ';color:' + col + ';display:flex;align-items:center;justify-content:center;font-size:14px;cursor:pointer;">' + ch + '</div>';
        }).join('');
        html += '<div class="gd-card"><div style="display:flex;justify-content:space-between;font-size:14px;font-weight:600;"><span>' + esc(h.emoji + ' ' + h.name) + '</span><span style="font-size:12px;color:#9a958f;font-weight:400;">本周 ' + weekDone + ' 次</span></div>'
            + '<div style="display:flex;gap:5px;margin-top:10px;">' + cells + '</div>'
            + '<div style="display:flex;gap:5px;margin-top:4px;">' + days.map(function (ds) { return '<div style="flex:1;text-align:center;font-size:10px;color:#b5b0aa;">' + ds.slice(5) + '<br>' + WEEK_CN[dow(ds)].slice(1) + '</div>'; }).join('') + '</div></div>';
    });
    return html;
}
function renderMonth(d) {
    var today = todayStr();
    var cursor = ui.monthCursor || today.slice(0, 7);
    var y = +cursor.slice(0, 4), m = +cursor.slice(5, 7);
    var first = new Date(y, m - 1, 1);
    var startW = first.getDay();
    var daysInMonth = new Date(y, m, 0).getDate();
    var cells = '';
    for (var i = 0; i < startW; i++) cells += '<div></div>';
    for (var dd = 1; dd <= daysInMonth; dd++) {
        var ds = y + '-' + p2(m) + '-' + p2(dd);
        var dots = '';
        activeHabits(d).forEach(function (h) { if (isChecked(d, h.id, ds)) dots += '<span style="width:7px;height:7px;border-radius:50%;background:' + h.color + ';display:inline-block;margin:0 1px;"></span>'; });
        var sel = ui.monthSel === ds;
        cells += '<div data-hb-act="month-day" data-date="' + ds + '" style="aspect-ratio:1;border-radius:10px;border:1px solid ' + (sel ? '#5b8c5a' : '#f0edea') + ';background:' + (ds === today ? '#fdf0e4' : '#fff') + ';padding:4px 2px;cursor:pointer;text-align:center;"><div style="font-size:12px;' + (ds === today ? 'font-weight:700;' : '') + '">' + dd + '</div><div style="margin-top:3px;line-height:7px;">' + dots + '</div></div>';
    }
    var html = '<div class="gd-card"><div style="display:flex;align-items:center;justify-content:space-between;"><button class="gd-btn-ghost" data-hb-act="month-prev">‹</button>'
        + '<div style="font-size:15px;font-weight:600;">' + y + '年' + m + '月</div>'
        + '<button class="gd-btn-ghost" data-hb-act="month-next">›</button></div>'
        + '<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:5px;margin-top:10px;text-align:center;font-size:11px;color:#9a958f;"><span>日</span><span>一</span><span>二</span><span>三</span><span>四</span><span>五</span><span>六</span></div>'
        + '<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:5px;margin-top:5px;">' + cells + '</div>'
        + '<div style="font-size:12px;color:#9a958f;margin-top:8px;">彩色圆点 = 当天打卡的习惯（一点一个习惯）；点日期格看当天打了哪些卡。</div></div>';
    var selDate = ui.monthSel || today;
    var doneList = activeHabits(d).filter(function (h) { return isChecked(d, h.id, selDate); });
    html += '<div class="gd-card"><div style="font-size:14px;font-weight:600;">' + selDate + ' ' + WEEK_CN[dow(selDate)] + '</div>'
        + (doneList.length ? doneList.map(function (h) { return '<div style="font-size:14px;padding:6px 0;">' + esc(h.emoji + ' ' + h.name) + '</div>'; }).join('') : '<div style="font-size:13px;color:#a8a29c;padding:8px 0;">这天没有打卡记录。</div>') + '</div>';
    return html;
}

function renderDetail(d, h) {
    var today = todayStr();
    var sk = streakFor(h, d, today);
    var lg = longestStreak(h, d, today);
    var cr = completionRate(h, d, 28, today);
    var ins = weeklyInsight(h, d, today);
    var buckets = weekBuckets(h, d, today);
    var maxPlanned = 1;
    buckets.forEach(function (b) { if (b.planned > maxPlanned) maxPlanned = b.planned; });
    var bars = buckets.map(function (b) {
        var pct = b.planned ? Math.round(b.done * 100 / b.planned) : 0;
        var ht = b.planned ? Math.max(6, Math.round(b.done / maxPlanned * 56)) : 6;
        return '<div style="flex:1;text-align:center;"><div style="height:64px;display:flex;align-items:flex-end;justify-content:center;"><div style="width:22px;height:' + ht + 'px;background:#5b8c5a;border-radius:5px 5px 0 0;"></div></div>'
            + '<div style="font-size:11px;margin-top:4px;">' + b.done + '/' + b.planned + '</div><div style="font-size:10px;color:#b5b0aa;">' + b.weekStart.slice(5) + '</div></div>';
    }).join('');
    var dayBoxes = [0, 1, 2, 3, 4, 5, 6].map(function (wd) {
        var on = (h.freq.days || []).indexOf(wd) >= 0;
        return '<label style="font-size:13px;margin-right:8px;"><input type="checkbox" class="hb-ed-day" value="' + wd + '" ' + (on ? 'checked' : '') + '> ' + '日一二三四五六'[wd] + '</label>';
    }).join('');
    var html = '<button class="gd-btn-ghost" data-hb-act="detail-back">‹ 返回习惯</button>'
        + '<div class="gd-card" style="margin-top:12px;"><div style="font-size:22px;">' + esc(h.emoji) + ' <span style="font-size:18px;font-weight:600;">' + esc(h.name) + '</span></div>'
        + '<div style="font-size:12px;color:#9a958f;margin-top:4px;">' + esc(h.category) + ' · ' + esc(freqLabel(h)) + (h.archived ? ' · 已归档' : '') + '</div>'
        + '<div style="display:flex;gap:8px;margin-top:12px;">'
        + '<div style="flex:1;background:#f6f2ee;border-radius:12px;padding:10px;text-align:center;"><div style="font-size:18px;font-weight:700;">' + sk + ' 天</div><div style="font-size:11px;color:#9a958f;">当前连续</div></div>'
        + '<div style="flex:1;background:#f6f2ee;border-radius:12px;padding:10px;text-align:center;"><div style="font-size:18px;font-weight:700;">' + lg + ' 天</div><div style="font-size:11px;color:#9a958f;">最长纪录</div></div>'
        + '<div style="flex:1;background:#f6f2ee;border-radius:12px;padding:10px;text-align:center;"><div style="font-size:18px;font-weight:700;">' + cr.pct + '%</div><div style="font-size:11px;color:#9a958f;">近 28 天完成率</div></div></div>'
        + '<div style="font-size:13px;margin-top:12px;">' + esc(ins.text) + '</div></div>'
        + '<div class="gd-label">完成曲线 · 近 4 周（每周 打卡 / 计划）</div>'
        + '<div class="gd-card"><div style="display:flex;gap:6px;">' + bars + '</div></div>'
        + '<div class="gd-label">编辑习惯</div>'
        + '<div class="gd-card"><input class="gd-input" id="hb-ed-name" value="' + esc(h.name) + '">'
        + '<div style="display:flex;gap:8px;margin-top:8px;"><select class="gd-input" id="hb-ed-emoji" style="flex:1;">' + EMOJIS.map(function (e) { return '<option ' + (e === h.emoji ? 'selected' : '') + '>' + e + '</option>'; }).join('') + '</select>'
        + '<select class="gd-input" id="hb-ed-cat" style="flex:1;">' + CATEGORIES.map(function (c) { return '<option ' + (c === h.category ? 'selected' : '') + '>' + c + '</option>'; }).join('') + '</select></div>'
        + '<div style="display:flex;gap:8px;margin-top:8px;"><select class="gd-input" id="hb-ed-freq" style="flex:1;">'
        + '<option value="daily"' + (h.freq.type === 'daily' ? ' selected' : '') + '>每天</option>'
        + '<option value="weekdays"' + (h.freq.type === 'weekdays' ? ' selected' : '') + '>工作日</option>'
        + '<option value="weekends"' + (h.freq.type === 'weekends' ? ' selected' : '') + '>周末</option>'
        + '<option value="custom"' + (h.freq.type === 'custom' ? ' selected' : '') + '>自定义星期几</option></select></div>'
        + '<div id="hb-ed-days" style="margin-top:8px;' + (h.freq.type === 'custom' ? '' : 'display:none;') + '">' + dayBoxes + '</div>'
        + '<div style="display:flex;gap:8px;margin-top:12px;"><button class="gd-btn" data-hb-act="detail-save" data-id="' + h.id + '" style="flex:1;">保存修改</button>'
        + '<button class="gd-btn-ghost" data-hb-act="' + (h.archived ? 'restore' : 'archive') + '" data-id="' + h.id + '">' + (h.archived ? '恢复' : '归档') + '</button>'
        + '<button class="gd-btn-danger" data-hb-act="delete" data-id="' + h.id + '">删除</button></div></div>';
    return html;
}
function renderNewForm(d) {
    if (!ui.showForm) return '<button class="gd-btn" data-hb-act="form-toggle" style="width:100%;">＋ 新建习惯</button>';
    var dayBoxes = [0, 1, 2, 3, 4, 5, 6].map(function (wd) {
        var on = ui.formDays.indexOf(wd) >= 0;
        return '<label style="font-size:13px;margin-right:8px;"><input type="checkbox" class="hb-new-day" value="' + wd + '" ' + (on ? 'checked' : '') + '> ' + '日一二三四五六'[wd] + '</label>';
    }).join('');
    return '<div class="gd-card"><div class="gd-label" style="margin-top:0;">新建习惯</div>'
        + '<input class="gd-input" id="hb-new-name" placeholder="习惯名字，例如：跑步" value="' + esc(ui.newName) + '">'
        + '<div style="margin-top:8px;">' + EMOJIS.map(function (e) { return '<span data-hb-act="form-emoji" data-emoji="' + e + '" style="font-size:22px;cursor:pointer;padding:3px;border-radius:8px;' + (ui.formEmoji === e ? 'background:#fdf0e4;' : '') + '">' + e + '</span>'; }).join('') + '</div>'
        + '<div style="display:flex;gap:8px;margin-top:8px;"><select class="gd-input" id="hb-new-cat" style="flex:1;">' + CATEGORIES.map(function (c) { return '<option>' + c + '</option>'; }).join('') + '</select>'
        + '<select class="gd-input" id="hb-new-freq" style="flex:1;">'
        + '<option value="daily"' + (ui.formFreq === 'daily' ? ' selected' : '') + '>每天</option>'
        + '<option value="weekdays"' + (ui.formFreq === 'weekdays' ? ' selected' : '') + '>工作日</option>'
        + '<option value="weekends"' + (ui.formFreq === 'weekends' ? ' selected' : '') + '>周末</option>'
        + '<option value="custom"' + (ui.formFreq === 'custom' ? ' selected' : '') + '>自定义星期几</option></select></div>'
        + '<div id="hb-new-days" style="margin-top:8px;' + (ui.formFreq === 'custom' ? '' : 'display:none;') + '">' + dayBoxes + '</div>'
        + '<div style="display:flex;gap:8px;margin-top:12px;"><button class="gd-btn" data-hb-act="habit-add" style="flex:1;">保存习惯</button>'
        + '<button class="gd-btn-ghost" data-hb-act="form-toggle">取消</button></div></div>';
}
function renderSettings(d) {
    var s = d.settings;
    var modeBtns = Object.keys(MODES).map(function (k) {
        return '<button class="gd-btn-ghost" data-hb-act="mode" data-mode="' + k + '" style="flex:1;' + (s.mode === k ? 'background:#1e2748;color:#fff;border-color:#1e2748;' : '') + '">' + MODES[k] + '模式</button>';
    }).join('');
    return '<div class="gd-label">模式与话痨程度</div>'
        + '<div class="gd-card"><div style="display:flex;gap:8px;">' + modeBtns + '</div>'
        + '<div style="font-size:12px;color:#9a958f;margin-top:8px;line-height:1.7;">专注：主动消息暂停，少打扰；闲逛：正常；睡眠：只发重要提醒（连续打卡 7 天以上的报喜算重要提醒）。</div>'
        + '<div style="display:flex;align-items:center;gap:10px;margin-top:12px;"><span style="font-size:13px;white-space:nowrap;">话痨程度</span>'
        + '<input type="range" id="hb-chatty" min="0" max="100" value="' + s.chattiness + '" style="flex:1;">'
        + '<span id="hb-chatty-val" style="font-size:13px;width:34px;text-align:right;">' + s.chattiness + '</span></div>'
        + '<div style="font-size:12px;color:#9a958f;margin-top:4px;">0 安静、100 话痨：报喜的话会变长变短。</div></div>'
        + '<div class="gd-label">桌面小组件 · 今日待办 / 习惯打卡</div>'
        + '<div class="gd-card"><div style="font-size:13px;line-height:1.7;">桌面小组件尚未上线（预览图 · 尚未上线）：查过 js/13 ACWidgets 的组件商店，里面没有待办 / 习惯组件，addWidget 也只接受商店里的 id，所以这里不放静态预览、不弹说明。数据接口已就绪：HabitCore.widgetData() 读今日待办与今日习惯打卡，renderWidgetHTML("todos" / "habits") 返回可直接挂进组件仓库的 HTML，等 W/AC 组提供对应组件 id 后再挂接。</div></div>';
}
function renderPage() {
    var d = load();
    var html = tabBar('habits');
    if (ui.detailId) {
        var h = findHabit(d, ui.detailId);
        if (!h) { ui.detailId = null; }
        else return html + renderDetail(d, h);
    }
    html += '<div class="gd-tabbar" style="margin:12px 16px 0;">'
        + '<div class="gd-tab' + (ui.view === 'today' ? ' on' : '') + '" data-hb-act="view" data-view="today">今日</div>'
        + '<div class="gd-tab' + (ui.view === 'week' ? ' on' : '') + '" data-hb-act="view" data-view="week">周</div>'
        + '<div class="gd-tab' + (ui.view === 'month' ? ' on' : '') + '" data-hb-act="view" data-view="month">月</div></div>';
    if (ui.view === 'week') return html + renderWeek(d);
    if (ui.view === 'month') return html + renderMonth(d);
    return html + renderToday(d);
}
function monthShift(delta) {
    var cursor = ui.monthCursor || todayStr().slice(0, 7);
    var y = +cursor.slice(0, 4), m = +cursor.slice(5, 7) + delta;
    while (m < 1) { m += 12; y--; }
    while (m > 12) { m -= 12; y++; }
    ui.monthCursor = y + '-' + p2(m);
}
function bind(win, app) {
    win.querySelectorAll('[data-hb-act]').forEach(function (el) {
        el.addEventListener('click', function () {
            var act = el.getAttribute('data-hb-act');
            var id = el.getAttribute('data-id');
            var refresh = function () { try { app._refresh(); } catch (e) {} };
            if (act === 'view') { ui.view = el.getAttribute('data-view') || 'today'; ui.detailId = null; refresh(); }
            else if (act === 'toggle') {
                var r = toggleCheck(id, el.getAttribute('data-date'));
                if (r && r.celebrates) r.celebrates.forEach(function (c) { if (c.sent) ui.celebrateToast = c.text; });
                refresh();
                if (ui.celebrateToast) setTimeout(function () { ui.celebrateToast = ''; try { app._refresh(); } catch (e) {} }, 8000);
            }
            else if (act === 'toast-close') { ui.celebrateToast = ''; refresh(); }
            else if (act === 'week-cell') { toggleCheck(id, el.getAttribute('data-date')); refresh(); }
            else if (act === 'month-day') { ui.monthSel = el.getAttribute('data-date'); refresh(); }
            else if (act === 'month-prev') { monthShift(-1); refresh(); }
            else if (act === 'month-next') { monthShift(1); refresh(); }
            else if (act === 'week-prev') { ui.weekOffset--; refresh(); }
            else if (act === 'week-next') { ui.weekOffset++; refresh(); }
            else if (act === 'detail-open') { ui.detailId = id; refresh(); }
            else if (act === 'detail-back') { ui.detailId = null; refresh(); }
            else if (act === 'archive') { archiveHabit(id, true); refresh(); }
            else if (act === 'restore') { archiveHabit(id, false); refresh(); }
            else if (act === 'delete') { try { if (confirm('确定删除这个习惯吗？它的打卡记录也会一起删掉。')) { deleteHabit(id); ui.detailId = null; refresh(); } } catch (e) { deleteHabit(id); ui.detailId = null; refresh(); } }
            else if (act === 'form-toggle') { ui.showForm = !ui.showForm; refresh(); }
            else if (act === 'form-emoji') { ui.formEmoji = el.getAttribute('data-emoji') || '🌱'; refresh(); }
            else if (act === 'habit-add') {
                var nameEl = win.querySelector('#hb-new-name');
                var catEl = win.querySelector('#hb-new-cat');
                var freqEl = win.querySelector('#hb-new-freq');
                var days = [];
                win.querySelectorAll('.hb-new-day:checked').forEach(function (c) { days.push(+c.value); });
                var h = addHabit({ name: nameEl ? nameEl.value : ui.newName, emoji: ui.formEmoji, category: catEl ? catEl.value : '生活', freq: { type: freqEl ? freqEl.value : ui.formFreq, days: days } });
                if (!h) { try { alert('请先写习惯名字'); } catch (e) {} return; }
                ui.showForm = false; ui.newName = ''; ui.formFreq = 'daily'; ui.formDays = [1, 2, 3, 4, 5]; ui.view = 'today'; refresh();
            }
            else if (act === 'detail-save') {
                var days2 = [];
                win.querySelectorAll('.hb-ed-day:checked').forEach(function (c) { days2.push(+c.value); });
                var freqEl2 = win.querySelector('#hb-ed-freq');
                var nameEl2 = win.querySelector('#hb-ed-name');
                var emEl2 = win.querySelector('#hb-ed-emoji');
                var catEl2 = win.querySelector('#hb-ed-cat');
                updateHabit(id, { name: nameEl2 ? nameEl2.value : '', emoji: emEl2 ? emEl2.value : undefined, category: catEl2 ? catEl2.value : undefined, freq: { type: freqEl2 ? freqEl2.value : 'daily', days: days2 } });
                refresh();
            }
            else if (act === 'todo-add') {
                var inp = win.querySelector('#hb-todo-input');
                if (inp && inp.value.trim()) { addTodo(inp.value); refresh(); }
            }
            else if (act === 'todo-toggle') { toggleTodo(id); refresh(); }
            else if (act === 'todo-del') { delTodo(id); refresh(); }
            else if (act === 'mode') { setMode(el.getAttribute('data-mode')); refresh(); }
        });
    });
    win.querySelectorAll('[data-hb-drag]').forEach(function (row) {
        row.addEventListener('dragstart', function (ev) { ui.dragId = row.getAttribute('data-hb-drag'); try { ev.dataTransfer.setData('text/plain', ui.dragId); } catch (e) {} });
        row.addEventListener('dragover', function (ev) { ev.preventDefault(); });
        row.addEventListener('drop', function (ev) {
            ev.preventDefault();
            var target = row.getAttribute('data-hb-index');
            if (ui.dragId) { moveHabit(ui.dragId, +target); ui.dragId = null; try { app._refresh(); } catch (e) {} }
        });
    });
    var freqSel = win.querySelector('#hb-new-freq');
    if (freqSel) freqSel.addEventListener('change', function () { ui.formFreq = freqSel.value; try { app._refresh(); } catch (e) {} });
    var nameInp = win.querySelector('#hb-new-name');
    if (nameInp) nameInp.addEventListener('input', function () { ui.newName = nameInp.value; });
    var edFreq = win.querySelector('#hb-ed-freq');
    if (edFreq) edFreq.addEventListener('change', function () {
        var box = win.querySelector('#hb-ed-days');
        if (box) box.style.display = edFreq.value === 'custom' ? '' : 'none';
    });
    var chatty = win.querySelector('#hb-chatty');
    if (chatty) chatty.addEventListener('input', function () {
        var v = setChattiness(chatty.value);
        var lab = win.querySelector('#hb-chatty-val'); if (lab) lab.textContent = String(v);
    });
    var qn = win.querySelector('#hb-qn');
    if (qn) qn.addEventListener('input', function () {
        var txt = qn.value;
        var st = win.querySelector('#hb-qn-status'); if (st) st.textContent = '正在保存…';
        if (ui.qnTimer) clearTimeout(ui.qnTimer);
        ui.qnTimer = setTimeout(function () {
            setQuickNote(txt);
            var st2 = win.querySelector('#hb-qn-status'); if (st2) st2.textContent = '已自动保存 ' + fmtDT(Date.now());
        }, 600);
    });
    var todoInp = win.querySelector('#hb-todo-input');
    if (todoInp) todoInp.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter') { if (todoInp.value.trim()) { addTodo(todoInp.value); try { app._refresh(); } catch (e) {} } }
    });
}

var HabitCore = {
    KEY: KEY, MILESTONES: MILESTONES, CATEGORIES: CATEGORIES, EMOJIS: EMOJIS,
    ui: ui, load: load, save: save,
    isPlanned: isPlanned, isChecked: isChecked,
    streakFor: streakFor, longestStreak: longestStreak,
    completionRate: completionRate, weekCounts: weekCounts,
    weeklyInsight: weeklyInsight, weekBuckets: weekBuckets,
    heatmap: heatmap, todayStats: todayStats,
    addHabit: addHabit, updateHabit: updateHabit, deleteHabit: deleteHabit,
    archiveHabit: archiveHabit, moveHabit: moveHabit,
    setCheck: setCheck, toggleCheck: toggleCheck,
    addTodo: addTodo, toggleTodo: toggleTodo, delTodo: delTodo,
    setQuickNote: setQuickNote,
    getMode: getMode, setMode: setMode,
    getChattiness: getChattiness, setChattiness: setChattiness,
    celebrate: celebrate, celebrateText: celebrateText,
    deliverToWeChat: deliverToWeChat, charName: charName,
    widgetData: widgetData, renderWidgetHTML: renderWidgetHTML,
    tabBar: tabBar, renderPage: renderPage, bind: bind
};
GD.habits = HabitCore;
window.HabitCore = HabitCore;
})();


/* ── 对外出口 ── */
window.GroupD = GD;
})();

