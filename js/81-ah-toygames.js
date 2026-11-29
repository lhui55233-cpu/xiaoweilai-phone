/* AH-TOYGAMES · 玩具盒内置小游戏 ============================================================
   挂在微信玩具盒（GroupAH.open('toys')）下：超级玛丽 / 你画我猜 / 下象棋 / 五子棋 /
   飞行棋 / 真心话大冒险 / 记忆翻牌。打地鼠与导入玩具不动（仍在 js/24）。
   每个游戏一个 mount(stage, ctx) + stop()；入口卡片由 cardsHTML() 输出，js/24 的
   renderPage('toys') 拼进去；打开游戏时替换 #ah-body，返回时 GroupAH.open('toys')。
   标记：AhToyGames-v1
   ========================================================================================== */
(function () {
'use strict';
var MARK = 'AhToyGames-v1';
var _current = null; // { id, stop }
var _keyHandler = null;

function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function charName() {
  try { if (typeof SystemStore !== 'undefined' && SystemStore.get) { var c = SystemStore.get('character'); if (c) return c; } } catch (e) {}
  try { if (typeof MemoryCore !== 'undefined' && MemoryCore.world) { var a = MemoryCore.world.get('activeChar'); if (a) return a; } } catch (e) {}
  return '他';
}
function toast(msg) {
  try { if (typeof WeChatAppEngine !== 'undefined' && WeChatAppEngine.triggerToast) { WeChatAppEngine.triggerToast(msg); return; } } catch (e) {}
  try { if (typeof SysDialog !== 'undefined' && SysDialog.alert) { SysDialog.alert(msg); return; } } catch (e) {}
  try { alert(msg); } catch (e) {}
}
function stop() {
  if (_current && _current.stop) { try { _current.stop(); } catch (e) {} }
  _current = null;
  if (_keyHandler) { try { document.removeEventListener('keydown', _keyHandler); } catch (e) {} _keyHandler = null; }
  try { if (window.GroupAH && window.GroupAH.stopWhack) window.GroupAH.stopWhack(); } catch (e) {}
}
function bindKeys(fn) {
  if (_keyHandler) { try { document.removeEventListener('keydown', _keyHandler); } catch (e) {} }
  _keyHandler = fn;
  document.addEventListener('keydown', fn);
}
function back() { stop(); try { if (window.GroupAH) window.GroupAH.open('toys'); } catch (e) {} }

/* ── 入口卡片：线稿 SVG 图标（禁 emoji；棋子本身画出来不是装饰）── */
var ICONS = {
  mario: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#1e2748" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 21v-3l4-3 3 2 4-5 5 2"/><path d="M4 21h16"/><circle cx="17" cy="7" r="2.4"/></svg>',
  draw: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#1e2748" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3.5 20.5 7 9 18.5l-4.5 1 1-4.5Z"/><path d="M14.5 6l3.5 3.5"/></svg>',
  xiangqi: '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="#fffdf8" stroke="#1e2748" stroke-width="1.8"/><text x="12" y="16.5" text-anchor="middle" font-size="11" fill="#1e2748" font-weight="700">将</text></svg>',
  gomoku: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#1e2748" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M8.5 3.5v17M13.5 3.5v17M18.5 3.5v17M3.5 8.5h17M3.5 13.5h17M3.5 18.5h17"/><circle cx="8.5" cy="8.5" r="2.2" fill="#1e2748" stroke="none"/><circle cx="13.5" cy="13.5" r="2.2" fill="#fff" stroke="#1e2748" stroke-width="1.4"/></svg>',
  ludo: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#1e2748" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><circle cx="8.5" cy="8.5" r="1.4" fill="#1e2748" stroke="none"/><circle cx="15.5" cy="8.5" r="1.4" fill="#1e2748" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="#1e2748" stroke="none"/><circle cx="8.5" cy="15.5" r="1.4" fill="#1e2748" stroke="none"/><circle cx="15.5" cy="15.5" r="1.4" fill="#1e2748" stroke="none"/></svg>',
  truth: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#1e2748" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="3"/><path d="M12 16.5s-4-2.6-4-5.2a2.2 2.2 0 0 1 4-1.3 2.2 2.2 0 0 1 4 1.3c0 2.6-4 5.2-4 5.2Z"/></svg>',
  memory: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#1e2748" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="11" height="14" rx="2"/><rect x="10" y="5" width="11" height="14" rx="2" transform="rotate(8 15 12)"/><path d="M8.5 12l1 1 2-2.5"/></svg>'
};

var GAMES = [
  /* 各游戏在自己的批次里 push 进来：{ id, name, desc, icon, mount(stage, ctx) } */
];

function gameById(id) { for (var i = 0; i < GAMES.length; i++) if (GAMES[i].id === id) return GAMES[i]; return null; }
function cardsHTML() {
  if (!GAMES.length) return '';
  return '<div class="ah-card"><b>小游戏</b> · 和他一起玩'
    + '<div class="atg-grid" style="margin-top:10px;">'
    + GAMES.map(function (g) {
        return '<button type="button" class="atg-card" data-atg-game="' + esc(g.id) + '">'
          + '<span class="atg-card-ico">' + (ICONS[g.id] || ICONS.memory) + '</span>'
          + '<b>' + esc(g.name) + '</b><span>' + esc(g.desc) + '</span></button>';
      }).join('')
    + '</div></div>';
}
function openGame(id) {
  var g = gameById(id);
  if (!g) return false;
  stop();
  var body = document.getElementById('ah-body');
  if (!body) return false;
  body.innerHTML = '<div class="atg-game">'
    + '<div class="atg-top"><button type="button" class="atg-back" data-atg-act="back" aria-label="返回玩具盒">‹</button>'
    + '<span class="atg-title">' + esc(g.name) + '</span></div>'
    + '<div id="atg-stage"></div></div>';
  var stage = document.getElementById('atg-stage');
  var ctx = { char: charName(), toast: toast, back: back, bindKeys: bindKeys };
  var stopFn = null;
  try { stopFn = g.mount(stage, ctx) || null; } catch (e) { stage.innerHTML = '<div class="atg-note">这个游戏打不开：' + esc(e && e.message || e) + '</div>'; }
  _current = { id: id, stop: (typeof stopFn === 'function') ? stopFn : null };
  return true;
}
function onDocClick(e) {
  try {
    var t = e.target;
    if (!t || !t.closest) return;
    var card = t.closest('[data-atg-game]');
    if (card) { openGame(card.getAttribute('data-atg-game')); return; }
    var act = t.closest('[data-atg-act]');
    if (act && act.getAttribute('data-atg-act') === 'back') { back(); return; }
  } catch (err) {}
}
function init() {
  try { document.addEventListener('click', onDocClick); } catch (e) {}
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();

window.AhToyGames = {
  version: MARK,
  cardsHTML: cardsHTML,
  open: openGame,
  back: back,
  stop: stop,
  charName: charName,
  games: function () { return GAMES.map(function (g) { return { id: g.id, name: g.name }; }); },
  _register: function (g) { if (g && g.id && !gameById(g.id)) GAMES.push(g); return GAMES.length; }
};
})();
