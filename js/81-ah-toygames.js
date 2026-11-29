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
  var stopFn = null, getState = null;
  try {
    var r = g.mount(stage, ctx) || null;
    if (typeof r === 'function') stopFn = r;
    else if (r && typeof r === 'object') { stopFn = r.stop || null; getState = r.getState || null; }
  } catch (e) { stage.innerHTML = '<div class="atg-note">这个游戏打不开：' + esc(e && e.message || e) + '</div>'; }
  _current = { id: id, stop: (typeof stopFn === 'function') ? stopFn : null, getState: getState };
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

/* ── 1. 超级玛丽复刻：五条猫猫横版过关，蘑菇换蛋糕 ── */
(function () {
  var T = 16, VW = 480, VH = 288, WORLD_W = 120;
  var GROUND = [[0, 20], [23, 40], [43, 68], [71, 120]]; // 地面段 [x0, x1)，顶行 15；缺口是坑
  var PIPES = [{ x: 28, h: 2 }, { x: 36, h: 3 }, { x: 52, h: 2 }, { x: 78, h: 3 }, { x: 92, h: 2 }];
  var BLOCK_DEFS = [
    { x: 16, y: 11, kind: 'qcoin' }, { x: 20, y: 11, kind: 'brick' }, { x: 21, y: 11, kind: 'qcoin' },
    { x: 22, y: 11, kind: 'brick' }, { x: 21, y: 8, kind: 'qcake' },
    { x: 32, y: 11, kind: 'brick' }, { x: 33, y: 11, kind: 'qcoin' }, { x: 34, y: 11, kind: 'brick' },
    { x: 46, y: 11, kind: 'qcoin' }, { x: 48, y: 11, kind: 'brick' }, { x: 50, y: 11, kind: 'qcoin' },
    { x: 60, y: 11, kind: 'brick' }, { x: 61, y: 11, kind: 'qcake' }, { x: 62, y: 11, kind: 'brick' },
    { x: 61, y: 8, kind: 'qcoin' },
    { x: 74, y: 11, kind: 'qcoin' }, { x: 76, y: 11, kind: 'qcoin' },
    { x: 84, y: 11, kind: 'brick' }, { x: 85, y: 11, kind: 'brick' }, { x: 86, y: 11, kind: 'qcoin' },
    { x: 96, y: 11, kind: 'qcoin' }, { x: 98, y: 11, kind: 'qcoin' }, { x: 100, y: 11, kind: 'brick' }
  ];
  var COIN_DEFS = [
    { x: 20, y: 13 }, { x: 21, y: 13 }, { x: 22, y: 13 }, { x: 41, y: 13 }, { x: 42, y: 13 },
    { x: 69, y: 13 }, { x: 70, y: 13 }, { x: 36, y: 10 }, { x: 37, y: 10 },
    { x: 44, y: 13 }, { x: 45, y: 13 }, { x: 64, y: 13 }, { x: 65, y: 13 },
    { x: 80, y: 13 }, { x: 81, y: 13 }, { x: 108, y: 13 }, { x: 109, y: 13 }
  ];
  var ENEMY_DEFS = [30, 44, 56, 58, 66, 80, 88, 90, 104, 106];
  var FLAG_X = 112;
  var CLOUDS = [[8, 3], [18, 2], [30, 4], [44, 2], [58, 3], [72, 2], [86, 4], [100, 3]];
  var HILLS = [5, 24, 50, 95];
  var CAT_SRC = 'assets/pets/wumi.png';

  function buildLevel() {
    return {
      blocks: BLOCK_DEFS.map(function (b) { return { x: b.x, y: b.y, kind: b.kind, used: false, broken: false, bump: 0 }; }),
      coins: COIN_DEFS.map(function (c) { return { x: c.x * T + 8, y: c.y * T + 8, got: false }; }),
      enemies: ENEMY_DEFS.map(function (x) { return { x: x * T, y: 15 * T - 14, w: 14, h: 14, vx: -0.5, vy: 0, onGround: false, squash: 0 }; }),
      cakes: [], pops: [], debris: []
    };
  }
  function blockAt(L, tx, ty) {
    for (var i = 0; i < L.blocks.length; i++) { var b = L.blocks[i]; if (!b.broken && b.x === tx && b.y === ty) return b; }
    return null;
  }
  function isSolid(L, tx, ty) {
    if (tx < 0 || tx >= WORLD_W) return ty >= 0; // 世界左右边界实心
    if (ty >= 15 && ty <= 17) {
      for (var i = 0; i < GROUND.length; i++) if (tx >= GROUND[i][0] && tx < GROUND[i][1]) return true;
      return false;
    }
    for (var j = 0; j < PIPES.length; j++) { var p = PIPES[j]; if (tx >= p.x && tx < p.x + 2 && ty >= 15 - p.h && ty < 15) return true; }
    return !!blockAt(L, tx, ty);
  }

  function mountMario(stage, ctx) {
    var catImg = new Image();
    var imgLoaded = false;
    catImg.onload = function () { imgLoaded = true; };
    catImg.onerror = function () { imgLoaded = false; };
    catImg.src = CAT_SRC;

    stage.innerHTML =
      '<div class="atg-mario-hud"><span>分数 <b id="atg-m-score">0</b></span><span>金币 <b id="atg-m-coins">0</b></span><span>命 <b id="atg-m-lives">3</b></span><span>时间 <b id="atg-m-time">200</b></span></div>'
      + '<div class="atg-stage" id="atg-m-wrap"><canvas id="atg-m-canvas" class="atg-canvas" width="480" height="288"></canvas></div>'
      + '<div class="atg-touch"><button type="button" class="atg-tbtn" id="atg-m-left" aria-label="向左">‹</button><button type="button" class="atg-tbtn" id="atg-m-right" aria-label="向右">›</button><button type="button" class="atg-tbtn atg-jump" id="atg-m-jump">跳</button></div>'
      + '<div class="atg-note">方向键 / A D 移动，空格 / W 跳；踩敌人头顶消灭，顶问号砖拿金币和蛋糕，吃蛋糕变大。碰到敌人或掉坑会丢命。</div>';
    var cv = document.getElementById('atg-m-canvas');
    var g = cv.getContext('2d');
    var elScore = document.getElementById('atg-m-score');
    var elCoins = document.getElementById('atg-m-coins');
    var elLives = document.getElementById('atg-m-lives');
    var elTime = document.getElementById('atg-m-time');
    var wrap = document.getElementById('atg-m-wrap');

    var keys = { left: false, right: false };
    var S = null; // 本局状态
    var raf = null, last = 0, acc = 0, frames = 0, cam = 0, flagY = 4 * T, winShown = false;

    function newGame() {
      S = {
        state: 'play', score: 0, coins: 0, lives: 3, time: 200,
        L: buildLevel(),
        p: { x: 2 * T, y: 15 * T - 14, w: 14, h: 14, vx: 0, vy: 0, face: 1, onGround: false, coyote: 0, jumpBuf: 0, big: false, invuln: 0 }
      };
      cam = 0; flagY = 4 * T; winShown = false;
      var ov = wrap.querySelector('.atg-overlay'); if (ov) ov.remove();
      updateHud();
    }
    function updateHud() {
      if (!S) return;
      elScore.textContent = String(S.score);
      elCoins.textContent = String(S.coins);
      elLives.textContent = String(S.lives);
      elTime.textContent = String(S.time);
    }
    function tilesOverlap(x, y, w, h) {
      var tx0 = Math.floor(x / T), tx1 = Math.floor((x + w - 0.01) / T);
      var ty0 = Math.floor(y / T), ty1 = Math.floor((y + h - 0.01) / T);
      var out = [];
      for (var ty = ty0; ty <= ty1; ty++) for (var tx = tx0; tx <= tx1; tx++) if (isSolid(S.L, tx, ty)) out.push({ tx: tx, ty: ty });
      return out;
    }
    function moveX(e, dx) {
      e.x += dx;
      var hits = tilesOverlap(e.x, e.y, e.w, e.h);
      if (!hits.length) return false;
      if (dx > 0) { var minL = Infinity; hits.forEach(function (h) { var l = h.tx * T; if (l < minL) minL = l; }); e.x = minL - e.w - 0.01; }
      else if (dx < 0) { var maxR = -Infinity; hits.forEach(function (h) { var r = (h.tx + 1) * T; if (r > maxR) maxR = r; }); e.x = maxR + 0.01; }
      return true;
    }
    function moveY(e, dy) {
      e.y += dy; e.onGround = false;
      var hits = tilesOverlap(e.x, e.y, e.w, e.h);
      if (!hits.length) return null;
      if (dy > 0) { var minT = Infinity; hits.forEach(function (h) { var t = h.ty * T; if (t < minT) minT = t; }); e.y = minT - e.h; e.vy = 0; e.onGround = true; }
      else if (dy < 0) { var maxB = -Infinity, hit = null; hits.forEach(function (h) { var b = (h.ty + 1) * T; if (b > maxB) { maxB = b; hit = h; } }); e.y = maxB + 0.01; e.vy = 0; return hit; }
      return null;
    }
    function pressJump() { if (S && S.state === 'play') S.p.jumpBuf = 8; }
    function releaseJump() { if (S && S.p.vy < -4) S.p.vy = -4; }
    function onHeadHit(tile) {
      var b = blockAt(S.L, tile.tx, tile.ty);
      if (!b) return;
      if (b.kind === 'brick') {
        if (S.p.big) {
          b.broken = true; S.score += 50;
          for (var i = 0; i < 4; i++) S.L.debris.push({ x: b.x * T + 4 + (i % 2) * 8, y: b.y * T + 4 + Math.floor(i / 2) * 8, vx: (i % 2 ? 1.6 : -1.6), vy: -3 - (i % 2), life: 40 });
        } else b.bump = 10;
        return;
      }
      if (b.used) { b.bump = 10; return; }
      b.used = true; b.bump = 10;
      if (b.kind === 'qcoin') {
        S.L.pops.push({ x: b.x * T + 8, y: b.y * T - 6, vy: -4, life: 26 });
        S.coins++; S.score += 200;
      } else if (b.kind === 'qcake') {
        S.L.cakes.push({ x: b.x * T + 1, y: b.y * T - 14, w: 14, h: 14, vx: 0.9, vy: -5, onGround: false });
      }
      updateHud();
    }
    function hurt() {
      var p = S.p;
      if (p.invuln > 0) return;
      if (p.big) { p.big = false; p.h = 14; p.y += 14; p.invuln = 110; }
      else die();
    }
    function die() {
      if (S.state !== 'play') return;
      S.state = 'dying'; S.p.vy = -10; S.p.vx = 0;
    }
    function afterDeath() {
      S.lives--;
      updateHud();
      if (S.lives <= 0) { S.state = 'over'; showOverlay('游戏结束', '分数 ' + S.score + ' · 金币 ' + S.coins, '再来一局'); }
      else { var keep = { score: S.score, coins: S.coins, lives: S.lives }; S.L = buildLevel(); S.p = { x: 2 * T, y: 15 * T - 14, w: 14, h: 14, vx: 0, vy: 0, face: 1, onGround: false, coyote: 0, jumpBuf: 0, big: false, invuln: 0 }; S.score = keep.score; S.coins = keep.coins; S.lives = keep.lives; S.time = 200; S.state = 'play'; cam = 0; }
    }
    function showOverlay(title, sub, btnText) {
      var old = wrap.querySelector('.atg-overlay'); if (old) old.remove();
      var d = document.createElement('div');
      d.className = 'atg-overlay';
      d.innerHTML = '<b>' + esc(title) + '</b><p>' + esc(sub) + '</p>'
        + '<div><button type="button" class="atg-btn atg-btn-pri" id="atg-m-again">' + esc(btnText) + '</button>'
        + '<button type="button" class="atg-btn" data-atg-act="back">返回玩具盒</button></div>';
      wrap.appendChild(d);
      var again = document.getElementById('atg-m-again');
      if (again) again.addEventListener('click', function () { newGame(); });
    }
    function tick() {
      if (!S) return;
      frames++;
      if (S.state === 'play') {
        if (frames % 60 === 0) { S.time--; updateHud(); if (S.time <= 0) { die(); return; } }
        var p = S.p;
        if (p.invuln > 0) p.invuln--;
        var ax = 0;
        if (keys.left) ax -= 0.35;
        if (keys.right) ax += 0.35;
        p.vx += ax;
        if (!keys.left && !keys.right) { p.vx *= (p.onGround ? 0.78 : 0.94); if (Math.abs(p.vx) < 0.06) p.vx = 0; }
        p.vx = Math.max(-2.6, Math.min(2.6, p.vx));
        if (p.vx > 0.1) p.face = 1; else if (p.vx < -0.1) p.face = -1;
        moveX(p, p.vx);
        p.vy = Math.min(9.5, p.vy + 0.55);
        if (p.coyote > 0) p.coyote--;
        if (p.jumpBuf > 0) p.jumpBuf--;
        var wasGround = p.onGround;
        if (p.jumpBuf > 0 && (p.onGround || p.coyote > 0)) { p.vy = -10.5; p.onGround = false; p.coyote = 0; p.jumpBuf = 0; }
        var headHit = moveY(p, p.vy);
        if (wasGround && !p.onGround && p.vy >= 0) p.coyote = 7;
        if (headHit) onHeadHit(headHit);
        // 敌人
        for (var i = S.L.enemies.length - 1; i >= 0; i--) {
          var e = S.L.enemies[i];
          if (e.squash > 0) { e.squash--; if (e.squash === 0) S.L.enemies.splice(i, 1); continue; }
          e.vy = Math.min(9.5, e.vy + 0.55);
          if (moveX(e, e.vx)) e.vx = -e.vx;
          moveY(e, e.vy);
          if (e.y > VH + 80) { S.L.enemies.splice(i, 1); continue; }
          if (p.x < e.x + e.w && p.x + p.w > e.x && p.y < e.y + e.h && p.y + p.h > e.y) {
            if (p.vy > 0 && (p.y + p.h) - e.y < 12) { e.squash = 22; p.vy = keys.jump ? -11 : -8; S.score += 100; updateHud(); }
            else hurt();
          }
        }
        // 蛋糕
        for (var ci = S.L.cakes.length - 1; ci >= 0; ci--) {
          var ck = S.L.cakes[ci];
          ck.vy = Math.min(9.5, ck.vy + 0.55);
          if (moveX(ck, ck.vx)) ck.vx = -ck.vx;
          moveY(ck, ck.vy);
          if (ck.y > VH + 80) { S.L.cakes.splice(ci, 1); continue; }
          if (p.x < ck.x + ck.w && p.x + p.w > ck.x && p.y < ck.y + ck.h && p.y + p.h > ck.y) {
            if (!p.big) { p.big = true; p.h = 28; p.y -= 14; }
            else S.score += 1000;
            S.L.cakes.splice(ci, 1); updateHud();
          }
        }
        // 金币
        for (var gi = 0; gi < S.L.coins.length; gi++) {
          var cn = S.L.coins[gi];
          if (cn.got) continue;
          if (p.x < cn.x + 7 && p.x + p.w > cn.x - 7 && p.y < cn.y + 7 && p.y + p.h > cn.y - 7) { cn.got = true; S.coins++; S.score += 200; updateHud(); }
        }
        // 砖块弹跳 / 金币弹出 / 碎块
        S.L.blocks.forEach(function (b) { if (b.bump > 0) b.bump--; });
        for (var pi = S.L.pops.length - 1; pi >= 0; pi--) { var pp = S.L.pops[pi]; pp.y += pp.vy; pp.vy += 0.4; pp.life--; if (pp.life <= 0) S.L.pops.splice(pi, 1); }
        for (var di = S.L.debris.length - 1; di >= 0; di--) { var db = S.L.debris[di]; db.x += db.vx; db.y += db.vy; db.vy += 0.5; db.life--; if (db.life <= 0) S.L.debris.splice(di, 1); }
        // 终点旗 / 掉坑
        if (p.x + p.w >= FLAG_X * T) { S.state = 'win'; S.score += S.time * 10; updateHud(); }
        else if (p.y > VH + 40) die();
        cam = Math.max(0, Math.min(WORLD_W * T - VW, p.x + p.w / 2 - VW * 0.4));
      } else if (S.state === 'dying') {
        S.p.vy += 0.55; S.p.y += S.p.vy;
        if (S.p.y > VH + 80) afterDeath();
      } else if (S.state === 'win') {
        if (flagY < 13 * T) flagY += 2;
        else if (!winShown) { winShown = true; showOverlay('通关！', '五条猫猫到达终点 · 分数 ' + S.score + ' · 金币 ' + S.coins + ' · 剩余时间奖励已计入', '再玩一次'); }
      }
    }
    function drawTileGround(x, y, top) {
      g.fillStyle = '#c84c0c'; g.fillRect(x, y, T, T);
      if (top) { g.fillStyle = '#00a800'; g.fillRect(x, y, T, 5); }
      g.fillStyle = 'rgba(0,0,0,.18)';
      g.fillRect(x + 3, y + 8, 2, 2); g.fillRect(x + 10, y + 11, 2, 2);
    }
    function draw() {
      if (!S) return;
      var sky = g.createLinearGradient(0, 0, 0, VH);
      sky.addColorStop(0, '#5c94fc'); sky.addColorStop(1, '#9fd0fb');
      g.fillStyle = sky; g.fillRect(0, 0, VW, VH);
      // 云 / 山
      g.fillStyle = 'rgba(255,255,255,.92)';
      CLOUDS.forEach(function (c) { var x = c[0] * T - cam * 0.5, y = c[1] * T; g.beginPath(); g.arc(x, y, 10, 0, 7); g.arc(x + 12, y + 2, 8, 0, 7); g.arc(x + 24, y, 9, 0, 7); g.fill(); });
      g.fillStyle = '#00a800';
      HILLS.forEach(function (hx) { var x = hx * T - cam; g.beginPath(); g.moveTo(x - 26, 15 * T); g.quadraticCurveTo(x, 15 * T - 46, x + 26, 15 * T); g.closePath(); g.fill(); });
      // 终点旗
      var fx = FLAG_X * T - cam;
      g.fillStyle = '#00a800'; g.fillRect(fx, 4 * T, 3, 11 * T);
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(fx + 3, flagY); g.lineTo(fx + 22, flagY + 6); g.lineTo(fx + 3, flagY + 12); g.closePath(); g.fill();
      g.fillStyle = '#00a800'; g.beginPath(); g.arc(fx + 1, 4 * T, 4, 0, 7); g.fill();
      // 地面
      for (var gi = 0; gi < GROUND.length; gi++) {
        for (var tx = GROUND[gi][0]; tx < GROUND[gi][1]; tx++) {
          var sx = tx * T - cam; if (sx < -T || sx > VW) continue;
          for (var ty = 15; ty <= 17; ty++) drawTileGround(sx, ty * T, ty === 15);
        }
      }
      // 水管
      PIPES.forEach(function (pp) {
        var px = pp.x * T - cam, py = (15 - pp.h) * T;
        g.fillStyle = '#00a800'; g.fillRect(px - 2, py, T * 2 + 4, 14);
        g.fillStyle = '#00c800'; g.fillRect(px + 2, py + 2, 6, 10);
        g.fillStyle = '#00a800'; g.fillRect(px, py + 14, T * 2, pp.h * T - 14);
        g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(px + 5, py + 16, 4, pp.h * T - 18);
      });
      // 砖块
      S.L.blocks.forEach(function (b) {
        var bx = b.x * T - cam, by = b.y * T;
        if (b.broken) return;
        if (b.bump > 0) by -= Math.sin((10 - b.bump) / 10 * Math.PI) * 5;
        if (b.kind === 'brick') {
          g.fillStyle = '#c84c0c'; g.fillRect(bx, by, T, T);
          g.fillStyle = '#7a2d05'; g.fillRect(bx, by + 7, T, 1); g.fillRect(bx + 7, by, 1, 7); g.fillRect(bx + 3, by + 8, 1, 7);
        } else {
          g.fillStyle = b.used ? '#9c5a24' : '#f8b800';
          g.fillRect(bx, by, T, T);
          g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(bx, by, T, 2); g.fillRect(bx, by + T - 2, T, 2); g.fillRect(bx, by, 2, T); g.fillRect(bx + T - 2, by, 2, T);
          if (!b.used) { g.fillStyle = '#7a4a00'; g.font = 'bold 11px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', bx + 8, by + 9); }
        }
      });
      // 金币
      S.L.coins.forEach(function (cn) {
        if (cn.got) return;
        var cx = cn.x - cam, cy = cn.y + Math.sin(frames / 18 + cn.x) * 1.5;
        g.fillStyle = '#f8b800'; g.beginPath(); g.arc(cx, cy, 6, 0, 7); g.fill();
        g.fillStyle = '#ffd83d'; g.beginPath(); g.arc(cx, cy, 4, 0, 7); g.fill();
        g.fillStyle = '#b87e00'; g.fillRect(cx - 1, cy - 3, 2, 6);
      });
      // 蛋糕（蘑菇的替代）
      S.L.cakes.forEach(function (ck) {
        var kx = ck.x - cam, ky = ck.y;
        g.fillStyle = '#fff'; g.fillRect(kx + 1, ky + 8, 12, 5);
        g.fillStyle = '#f78fb3'; g.fillRect(kx + 1, ky + 5, 12, 4);
        g.fillStyle = '#fff'; g.fillRect(kx + 1, ky + 2, 12, 3);
        g.fillStyle = '#e84393'; g.beginPath(); g.arc(kx + 7, ky + 1, 2, 0, 7); g.fill();
        g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(kx + 1, ky + 12, 12, 2);
      });
      // 敌人
      S.L.enemies.forEach(function (e) {
        var ex = e.x - cam, ey = e.y;
        if (e.squash > 0) { g.fillStyle = '#7a3b12'; g.fillRect(ex, ey + 10, 14, 4); return; }
        g.fillStyle = '#a0522d'; g.beginPath(); g.ellipse(ex + 7, ey + 7, 7, 7, 0, 0, 7); g.fill();
        g.fillStyle = '#1e2748'; g.fillRect(ex + 3, ey + 5, 2, 3); g.fillRect(ex + 9, ey + 5, 2, 3);
        g.fillStyle = '#5c2e0e'; g.fillRect(ex + 1, ey + 12, 5, 2); g.fillRect(ex + 8, ey + 12, 5, 2);
      });
      // 弹出币 / 碎块
      S.L.pops.forEach(function (pp) { g.fillStyle = '#ffd83d'; g.beginPath(); g.arc(pp.x - cam, pp.y, 6, 0, 7); g.fill(); g.fillStyle = '#b87e00'; g.fillRect(pp.x - cam - 1, pp.y - 3, 2, 6); });
      S.L.debris.forEach(function (db) { g.fillStyle = '#c84c0c'; g.fillRect(db.x - cam, db.y, 5, 5); });
      // 猫猫
      var p = S.p;
      var px = p.x - cam, py = p.y;
      if (!(p.invuln > 0 && Math.floor(frames / 4) % 2 === 0)) {
        if (imgLoaded) {
          g.save();
          g.translate(px + p.w / 2, py);
          g.scale(p.face, 1);
          g.drawImage(catImg, -p.w / 2 - 2, p.big ? -2 : 0, p.w + 4, p.h + 2);
          g.restore();
        } else {
          g.fillStyle = '#fff'; g.beginPath(); g.arc(px + p.w / 2, py + p.h / 2, p.w / 2 + 1, 0, 7); g.fill();
          g.fillStyle = '#1e2748'; g.fillRect(px + 1, py + p.h / 2 - 3, p.w - 2, 3);
        }
      }
    }
    function frame(ts) {
      raf = requestAnimationFrame(frame);
      if (!last) last = ts;
      var dt = Math.min(100, ts - last); last = ts; acc += dt;
      while (acc >= 1000 / 60) { acc -= 1000 / 60; tick(); }
      draw();
    }
    function bindHold(el, on, off) {
      if (!el) return;
      el.addEventListener('pointerdown', function (e) { e.preventDefault(); on(); });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { el.addEventListener(ev, function () { off(); }); });
    }
    bindHold(document.getElementById('atg-m-left'), function () { keys.left = true; }, function () { keys.left = false; });
    bindHold(document.getElementById('atg-m-right'), function () { keys.right = true; }, function () { keys.right = false; });
    bindHold(document.getElementById('atg-m-jump'), function () { pressJump(); }, function () { releaseJump(); });
    ctx.bindKeys(function (e) {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { keys.left = true; e.preventDefault(); }
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { keys.right = true; e.preventDefault(); }
      else if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { if (!e.repeat) pressJump(); e.preventDefault(); }
    });
    function onKeyUp(e) {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
      else if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') releaseJump();
    }
    document.addEventListener('keyup', onKeyUp);
    newGame();
    raf = requestAnimationFrame(frame);
    window.__atgMario = {
      state: function () { return S ? { state: S.state, score: S.score, coins: S.coins, lives: S.lives, time: S.time, px: Math.round(S.p.x), py: Math.round(S.p.y), big: S.p.big, imgLoaded: imgLoaded, enemies: S.L.enemies.length, enemiesX: S.L.enemies.map(function (e) { return Math.round(e.x); }), blocks: S.L.blocks.length, cakes: S.L.cakes.length } : null; },
      setPos: function (x, y) { if (S) { S.p.x = x; S.p.y = y; S.p.vy = 0; } },
      setVy: function (vy) { if (S) S.p.vy = vy; }
    };
    return {
      stop: function () {
        if (raf) cancelAnimationFrame(raf);
        raf = null;
        document.removeEventListener('keyup', onKeyUp);
        try { delete window.__atgMario; } catch (e) { window.__atgMario = undefined; }
      },
      getState: function () { try { return window.__atgMario ? window.__atgMario.state() : null; } catch (e) { return null; } }
    };
  }
  GAMES.push({ id: 'mario', name: '超级玛丽', desc: '五条猫猫横版过关，蛋糕变大', mount: mountMario });
})();

/* ── 2. 你画我猜：用户画、角色猜 ── */
(function () {
  var WORDS = [
    { w: '猫', wrong: ['是只小老虎？', '嗯……一团毛线？', '是兔子？不对，耳朵不对……'] },
    { w: '太阳', wrong: ['煎鸡蛋？', '是向日葵？', '向日葵不对……是太阳？'] },
    { w: '雨伞', wrong: ['蘑菇？', '是降落伞？', '降落伞不对……是雨伞！'] },
    { w: '蛋糕', wrong: ['是帽子？', '汉堡？', '汉堡不对……是蛋糕！'] },
    { w: '房子', wrong: ['盒子？', '是城堡？', '城堡不对……是房子！'] },
    { w: '花', wrong: ['是太阳？', '棒棒糖？', '棒棒糖不对……是花！'] },
    { w: '鱼', wrong: ['是香蕉？', '小船？', '小船不对……是鱼！'] },
    { w: '月亮', wrong: ['是香蕉？', '是小船？', '小船不对……是月亮！'] },
    { w: '汽车', wrong: ['是房子？', '盒子在跑？', '盒子不对……是汽车！'] },
    { w: '书', wrong: ['是砖头？', '盒子？', '盒子不对……是书！'] },
    { w: '爱心', wrong: ['是桃子？', '屁股？', '屁股不对……是爱心！'] },
    { w: '树', wrong: ['是棒棒糖？', '雨伞？', '雨伞不对……是树！'] }
  ];
  var COLORS = ['#1e2748', '#e84393', '#e84118', '#0097e6', '#00b894', '#fbc531'];
  var ROUND_SECONDS = 60;

  function mountDraw(stage, ctx) {
    stage.innerHTML =
      '<p class="atg-word" id="atg-d-word"></p>'
      + '<div class="atg-stage"><canvas id="atg-d-cv" class="atg-draw-cv" width="360" height="260"></canvas></div>'
      + '<div class="atg-palette" id="atg-d-palette"></div>'
      + '<div class="atg-row"><button type="button" class="atg-btn" id="atg-d-clear">清画板</button>'
      + '<button type="button" class="atg-btn" id="atg-d-thin">细笔</button>'
      + '<button type="button" class="atg-btn" id="atg-d-thick">粗笔</button>'
      + '<button type="button" class="atg-btn" id="atg-d-newword">换词</button>'
      + '<span class="atg-status" id="atg-d-time" style="margin:0 0 0 auto;"></span></div>'
      + '<div class="atg-log" id="atg-d-log"></div>'
      + '<div class="atg-row"><button type="button" class="atg-btn atg-btn-pri" id="atg-d-again" style="display:none">再来一局</button></div>'
      + '<div class="atg-note">你在画板上画出这个词，他会来猜。画得多、画得像，他猜得越快。</div>';
    var cv = document.getElementById('atg-d-cv');
    var g = cv.getContext('2d');
    var elWord = document.getElementById('atg-d-word');
    var elTime = document.getElementById('atg-d-time');
    var elLog = document.getElementById('atg-d-log');
    var elAgain = document.getElementById('atg-d-again');
    var elPalette = document.getElementById('atg-d-palette');

    var S = null;
    var timerId = null, guessTimeout = null, typingTimeout = null;
    var color = COLORS[0], brush = 4, drawing = false, last = null, guessing = false;

    function pickWord(except) {
      var pool = WORDS.filter(function (x) { return !except || x.w !== except.w; });
      return pool[Math.floor(Math.random() * pool.length)];
    }
    function newRound() {
      clearTimeout(guessTimeout); clearTimeout(typingTimeout);
      guessing = false;
      if (S) S.word = pickWord(S.word);
      else S = { word: pickWord(null), strokes: 0, guesses: 0, won: false, over: false, timeLeft: ROUND_SECONDS, elapsed: 0, wins: 0 };
      S.strokes = 0; S.guesses = 0; S.won = false; S.over = false; S.timeLeft = ROUND_SECONDS; S.elapsed = 0;
      g.clearRect(0, 0, cv.width, cv.height);
      elLog.innerHTML = '';
      elAgain.style.display = 'none';
      elWord.innerHTML = '你要画的是：<b>' + esc(S.word.w) + '</b>（别说出来）';
      updateTime();
      scheduleGuess();
    }
    function updateTime() { elTime.textContent = '还剩 ' + S.timeLeft + ' 秒'; }
    function addBubble(who, text, cls) {
      var d = document.createElement('div');
      d.className = 'atg-bubble' + (cls ? ' ' + cls : '');
      d.innerHTML = '<small>' + esc(who) + '</small>' + esc(text);
      elLog.appendChild(d);
      return d;
    }
    function scheduleGuess() {
      clearTimeout(guessTimeout);
      guessTimeout = setTimeout(function () { fireGuess(); }, S.guesses === 0 ? 6000 : 8000);
    }
    function fireGuess() {
      if (!S || S.over || S.won || guessing) return;
      guessing = true;
      var typing = addBubble(ctx.char, '……', '');
      clearTimeout(typingTimeout);
      typingTimeout = setTimeout(function () {
        guessing = false;
        if (!S || S.over || S.won) return;
        var w = S.word;
        if (S.guesses < w.wrong.length) {
          typing.innerHTML = '<small>' + esc(ctx.char) + '</small>' + esc(w.wrong[S.guesses]);
          S.guesses++;
          scheduleGuess();
        } else {
          typing.innerHTML = '<small>' + esc(ctx.char) + '</small>' + esc('啊！是' + w.w + '！我猜对啦！');
          typing.classList.add('atg-win');
          winRound();
        }
      }, 1000);
    }
    function winRound() {
      if (!S || S.over) return;
      S.won = true; S.over = true; S.wins++;
      stopTimer();
      addBubble('系统', '猜对啦！用时 ' + S.elapsed + ' 秒 · 共猜对 ' + S.wins + ' 次', 'atg-win');
      elAgain.style.display = '';
    }
    function loseRound() {
      if (!S || S.over) return;
      S.over = true;
      stopTimer();
      addBubble(ctx.char, '时间到……词是「' + S.word.w + '」呀，下次画慢点告诉我。', '');
      elAgain.style.display = '';
    }
    function startTimer() {
      stopTimer();
      timerId = setInterval(function () {
        if (!S || S.over) return;
        S.timeLeft--; S.elapsed++;
        updateTime();
        if (S.guesses === 0 && !guessing && (S.elapsed >= 6 || S.strokes >= 5)) { clearTimeout(guessTimeout); fireGuess(); }
        if (S.timeLeft <= 0) loseRound();
      }, 1000);
    }
    function stopTimer() { if (timerId) { clearInterval(timerId); timerId = null; } }
    function pos(e) {
      var r = cv.getBoundingClientRect();
      return { x: (e.clientX - r.left) * cv.width / r.width, y: (e.clientY - r.top) * cv.height / r.height };
    }
    function onDown(e) {
      e.preventDefault();
      if (!S || S.over) return;
      drawing = true; last = pos(e);
      S.strokes++;
      g.beginPath(); g.moveTo(last.x, last.y);
      g.strokeStyle = color; g.lineWidth = brush; g.lineCap = 'round'; g.lineJoin = 'round';
    }
    function onMove(e) {
      if (!drawing) return;
      e.preventDefault();
      var p = pos(e);
      g.beginPath(); g.moveTo(last.x, last.y); g.lineTo(p.x, p.y);
      g.strokeStyle = color; g.lineWidth = brush; g.lineCap = 'round'; g.lineJoin = 'round';
      g.stroke();
      last = p;
    }
    function onUp() { drawing = false; last = null; }
    cv.addEventListener('pointerdown', onDown);
    cv.addEventListener('pointermove', onMove);
    cv.addEventListener('pointerup', onUp);
    cv.addEventListener('pointerleave', onUp);
    cv.addEventListener('pointercancel', onUp);
    elPalette.innerHTML = '<span class="atg-sw-label">颜色</span>' + COLORS.map(function (c, i) {
      return '<button type="button" class="atg-sw' + (i === 0 ? ' on' : '') + '" data-c="' + c + '" style="background:' + c + '" aria-label="颜色"></button>';
    }).join('');
    elPalette.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-c]') : null;
      if (!b) return;
      color = b.getAttribute('data-c');
      Array.prototype.forEach.call(elPalette.querySelectorAll('.atg-sw'), function (s) { s.classList.toggle('on', s === b); });
    });
    document.getElementById('atg-d-clear').addEventListener('click', function () { g.clearRect(0, 0, cv.width, cv.height); });
    document.getElementById('atg-d-thin').addEventListener('click', function () { brush = 3; });
    document.getElementById('atg-d-thick').addEventListener('click', function () { brush = 9; });
    document.getElementById('atg-d-newword').addEventListener('click', function () { newRound(); });
    elAgain.addEventListener('click', function () { newRound(); });

    newRound();
    startTimer();
    window.__atgDraw = {
      state: function () { return S ? { word: S.word.w, strokes: S.strokes, guesses: S.guesses, won: S.won, over: S.over, timeLeft: S.timeLeft, wins: S.wins } : null; },
      nextGuess: function () { clearTimeout(guessTimeout); fireGuess(); }
    };
    return {
      stop: function () {
        stopTimer();
        clearTimeout(guessTimeout); clearTimeout(typingTimeout);
        try { delete window.__atgDraw; } catch (e) { window.__atgDraw = undefined; }
      },
      getState: function () { try { return window.__atgDraw ? window.__atgDraw.state() : null; } catch (e) { return null; } }
    };
  }
  GAMES.push({ id: 'draw', name: '你画我猜', desc: '你画画，他来猜', mount: mountDraw });
})();

/* ── 3. 下象棋：中国象棋，角色当对手 ── */
(function () {
  var VAL = { K: 100000, R: 600, N: 280, C: 300, B: 130, A: 130, P: 70 };
  var CHAR = { K: ['帥', '將'], A: ['仕', '士'], B: ['相', '象'], N: ['馬', '馬'], R: ['車', '車'], C: ['炮', '砲'], P: ['兵', '卒'] };
  function isRed(p) { return !!p && p === p.toUpperCase(); }
  function colorOf(p) { return isRed(p) ? 'red' : 'black'; }
  function other(c) { return c === 'red' ? 'black' : 'red'; }
  function inPalace(r, c, color) {
    if (c < 3 || c > 5) return false;
    return color === 'red' ? (r >= 7 && r <= 9) : (r >= 0 && r <= 2);
  }
  function initialBoard() {
    var b = [];
    for (var i = 0; i < 10; i++) { b.push([null, null, null, null, null, null, null, null, null]); }
    var back = ['R', 'N', 'B', 'A', 'K', 'A', 'B', 'N', 'R'];
    for (var j = 0; j < 9; j++) { b[0][j] = back[j].toLowerCase(); b[9][j] = back[j]; }
    b[2][1] = 'c'; b[2][7] = 'c'; b[7][1] = 'C'; b[7][7] = 'C';
    [0, 2, 4, 6, 8].forEach(function (x) { b[3][x] = 'p'; b[6][x] = 'P'; });
    return b;
  }
  function cloneBoard(b) { return b.map(function (row) { return row.slice(); }); }
  function findGeneral(b, color) {
    for (var i = 0; i < 10; i++) for (var j = 0; j < 9; j++) { var p = b[i][j]; if (p && p.toUpperCase() === 'K' && colorOf(p) === color) return { r: i, c: j }; }
    return null;
  }
  function pseudoMoves(b, r, c) {
    var p = b[r][c]; if (!p) return [];
    var me = colorOf(p), type = p.toUpperCase();
    var out = [];
    function tryAdd(nr, nc) {
      if (nr < 0 || nr > 9 || nc < 0 || nc > 8) return;
      var t = b[nr][nc];
      if (!t || colorOf(t) !== me) out.push({ fr: r, fc: c, tr: nr, tc: nc, piece: p, captured: t || null });
    }
    function ray(dr, dc, cannon) {
      var screens = 0, nr = r + dr, nc = c + dc;
      while (nr >= 0 && nr <= 9 && nc >= 0 && nc <= 8) {
        var t = b[nr][nc];
        if (!cannon) {
          if (!t) out.push({ fr: r, fc: c, tr: nr, tc: nc, piece: p, captured: null });
          else { if (colorOf(t) !== me) out.push({ fr: r, fc: c, tr: nr, tc: nc, piece: p, captured: t }); break; }
        } else {
          if (!t) { if (screens === 0) out.push({ fr: r, fc: c, tr: nr, tc: nc, piece: p, captured: null }); }
          else if (screens === 0) screens = 1;
          else { if (colorOf(t) !== me) out.push({ fr: r, fc: c, tr: nr, tc: nc, piece: p, captured: t }); break; }
        }
        nr += dr; nc += dc;
      }
    }
    if (type === 'K') {
      [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(function (d) { var nr = r + d[0], nc = c + d[1]; if (inPalace(nr, nc, me)) tryAdd(nr, nc); });
      var dir = me === 'red' ? -1 : 1, nr = r + dir;
      while (nr >= 0 && nr <= 9) { var t = b[nr][c]; if (t) { if (t.toUpperCase() === 'K' && colorOf(t) !== me) out.push({ fr: r, fc: c, tr: nr, tc: c, piece: p, captured: t }); break; } nr += dir; }
    } else if (type === 'A') {
      [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(function (d) { var nr = r + d[0], nc = c + d[1]; if (inPalace(nr, nc, me)) tryAdd(nr, nc); });
    } else if (type === 'B') {
      [[-2, -2], [-2, 2], [2, -2], [2, 2]].forEach(function (d) {
        var nr = r + d[0], nc = c + d[1];
        if (nr < 0 || nr > 9 || nc < 0 || nc > 8) return;
        if (me === 'red' && nr < 5) return;
        if (me === 'black' && nr > 4) return;
        if (b[r + d[0] / 2][c + d[1] / 2]) return;
        tryAdd(nr, nc);
      });
    } else if (type === 'N') {
      [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]].forEach(function (d) {
        var nr = r + d[0], nc = c + d[1];
        if (nr < 0 || nr > 9 || nc < 0 || nc > 8) return;
        var legR = r + (Math.abs(d[0]) === 2 ? d[0] / 2 : 0), legC = c + (Math.abs(d[1]) === 2 ? d[1] / 2 : 0);
        if (b[legR][legC]) return;
        tryAdd(nr, nc);
      });
    } else if (type === 'R') { ray(-1, 0); ray(1, 0); ray(0, -1); ray(0, 1); }
    else if (type === 'C') { ray(-1, 0, true); ray(1, 0, true); ray(0, -1, true); ray(0, 1, true); }
    else if (type === 'P') {
      var fwd = me === 'red' ? -1 : 1;
      tryAdd(r + fwd, c);
      var crossed = me === 'red' ? (r <= 4) : (r >= 5);
      if (crossed) { tryAdd(r, c - 1); tryAdd(r, c + 1); }
    }
    return out;
  }
  function applyMove(b, m) {
    var nb = cloneBoard(b);
    nb[m.tr][m.tc] = nb[m.fr][m.fc];
    nb[m.fr][m.fc] = null;
    return nb;
  }
  function isAttacked(b, r, c, byColor) {
    for (var i = 0; i < 10; i++) for (var j = 0; j < 9; j++) {
      var p = b[i][j];
      if (!p || colorOf(p) !== byColor) continue;
      var ms = pseudoMoves(b, i, j);
      for (var k = 0; k < ms.length; k++) if (ms[k].tr === r && ms[k].tc === c) return true;
    }
    return false;
  }
  function inCheck(b, color) {
    var g = findGeneral(b, color);
    return !!g && isAttacked(b, g.r, g.c, other(color));
  }
  function legalMoves(b, color) {
    var out = [];
    for (var i = 0; i < 10; i++) for (var j = 0; j < 9; j++) {
      var p = b[i][j];
      if (!p || colorOf(p) !== color) continue;
      pseudoMoves(b, i, j).forEach(function (m) {
        var nb = applyMove(b, m);
        var g = findGeneral(nb, color);
        if (g && !isAttacked(nb, g.r, g.c, other(color))) out.push(m);
      });
    }
    return out;
  }
  function evaluate(b, forColor) {
    var s = 0;
    for (var i = 0; i < 10; i++) for (var j = 0; j < 9; j++) {
      var p = b[i][j]; if (!p) continue;
      var v = VAL[p.toUpperCase()];
      if (p.toUpperCase() === 'P') { var crossed = isRed(p) ? (i <= 4) : (i >= 5); v = crossed ? 120 : 70; }
      s += (colorOf(p) === forColor ? v : -v);
    }
    return s;
  }
  function aiPick(b) {
    var moves = legalMoves(b, 'black');
    if (!moves.length) return null;
    var best = null, bestScore = -Infinity;
    moves.forEach(function (m) {
      var nb = applyMove(b, m);
      var sc = evaluate(nb, 'black') + Math.random() * 8;
      if (inCheck(nb, 'red')) sc += 25;
      if (sc > bestScore) { bestScore = sc; best = m; }
    });
    return best;
  }
  function moveText(m, color) {
    var file = color === 'red' ? (9 - m.fc) : (m.fc + 1);
    var tfile = color === 'red' ? (9 - m.tc) : (m.tc + 1);
    var rank = color === 'red' ? (10 - m.fr) : (m.fr + 1);
    var trank = color === 'red' ? (10 - m.tr) : (m.tr + 1);
    return CHAR[m.piece.toUpperCase()][color === 'red' ? 0 : 1] + ' ' + file + '路' + rank + '线→' + tfile + '路' + trank + '线';
  }

  function mountXiangqi(stage, ctx) {
    var cell = 36, pad = 18;
    stage.innerHTML =
      '<div class="atg-xq-wrap"><p class="atg-status" id="atg-x-status">轮到你走（红方在下）</p>'
      + '<div class="atg-xq-board" id="atg-x-board"></div>'
      + '<div class="atg-row"><button type="button" class="atg-btn" id="atg-x-undo">悔棋</button>'
      + '<button type="button" class="atg-btn" id="atg-x-resign">认输</button>'
      + '<button type="button" class="atg-btn" id="atg-x-new">重新开局</button></div>'
      + '<div class="atg-note" id="atg-x-log">点自己的棋子，再点要走到的位置。</div></div>';
    var boardEl = document.getElementById('atg-x-board');
    var elStatus = document.getElementById('atg-x-status');
    var elLog = document.getElementById('atg-x-log');
    var wrap = stage.querySelector('.atg-xq-wrap');

    var S = null, aiTimer = null;
    function boardSVG() {
      var W = 8 * cell + pad * 2, H = 9 * cell + pad * 2;
      function X(c) { return pad + c * cell; }
      function Y(r) { return pad + r * cell; }
      var s = '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '">';
      s += '<rect x="1" y="1" width="' + (W - 2) + '" height="' + (H - 2) + '" fill="none" stroke="#8a6d3b" stroke-width="1.5"/>';
      var L = '#8a6d3b';
      for (var r = 0; r < 10; r++) s += '<line x1="' + X(0) + '" y1="' + Y(r) + '" x2="' + X(8) + '" y2="' + Y(r) + '" stroke="' + L + '" stroke-width="1"/>';
      for (var c = 0; c < 9; c++) {
        if (c === 0 || c === 8) s += '<line x1="' + X(c) + '" y1="' + Y(0) + '" x2="' + X(c) + '" y2="' + Y(9) + '" stroke="' + L + '" stroke-width="1"/>';
        else {
          s += '<line x1="' + X(c) + '" y1="' + Y(0) + '" x2="' + X(c) + '" y2="' + Y(4) + '" stroke="' + L + '" stroke-width="1"/>';
          s += '<line x1="' + X(c) + '" y1="' + Y(5) + '" x2="' + X(c) + '" y2="' + Y(9) + '" stroke="' + L + '" stroke-width="1"/>';
        }
      }
      [[3, 0, 5, 2], [5, 0, 3, 2], [3, 7, 5, 9], [5, 7, 3, 9]].forEach(function (d) {
        s += '<line x1="' + X(d[0]) + '" y1="' + Y(d[1]) + '" x2="' + X(d[2]) + '" y2="' + Y(d[3]) + '" stroke="' + L + '" stroke-width="1"/>';
      });
      // 兵炮位角标
      var marks = [[1, 2], [7, 2], [1, 7], [7, 7], [0, 3], [2, 3], [4, 3], [6, 3], [8, 3], [0, 6], [2, 6], [4, 6], [6, 6], [8, 6]];
      marks.forEach(function (m) {
        var x = X(m[0]), y = Y(m[1]), g = 4, l = 7;
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (d) {
          if (m[0] === 0 && d[0] < 0) return;
          if (m[0] === 8 && d[0] > 0) return;
          s += '<path d="M' + (x + d[0] * g) + ' ' + (y + d[1] * (g + l)) + ' L' + (x + d[0] * g) + ' ' + (y + d[1] * g) + ' L' + (x + d[0] * (g + l)) + ' ' + (y + d[1] * g) + '" fill="none" stroke="' + L + '" stroke-width="1"/>';
        });
      });
      s += '<text x="' + X(1.5) + '" y="' + (Y(4) + cell / 2 + 7) + '" font-size="19" fill="#8a6d3b" font-family="serif">楚 河</text>';
      s += '<text x="' + X(5.5) + '" y="' + (Y(4) + cell / 2 + 7) + '" font-size="19" fill="#8a6d3b" font-family="serif">漢 界</text>';
      return s + '</svg>';
    }
    function newGame() {
      clearTimeout(aiTimer);
      var ov = wrap.querySelector('.atg-overlay'); if (ov) ov.remove();
      S = { board: initialBoard(), turn: 'red', selected: null, selMoves: [], history: [], over: false, result: '', lastMove: null, wins: 0, losses: 0 };
      fitBoard();
      render();
      setStatus('轮到你走（红方在下）');
    }
    function fitBoard() {
      var w = stage.clientWidth || 358;
      cell = Math.max(30, Math.min(40, Math.floor((w - 40) / 8)));
      pad = Math.round(cell / 2);
      boardEl.style.width = (8 * cell + pad * 2) + 'px';
      boardEl.style.height = (9 * cell + pad * 2) + 'px';
    }
    function setStatus(t) { elStatus.textContent = t; }
    function render() {
      boardEl.innerHTML = boardSVG();
      if (S.lastMove) {
        [[S.lastMove.fr, S.lastMove.fc], [S.lastMove.tr, S.lastMove.tc]].forEach(function (pt) {
          var mk = document.createElement('div');
          mk.className = 'atg-xq-mark';
          mk.style.width = (cell * 0.9) + 'px'; mk.style.height = (cell * 0.9) + 'px';
          mk.style.margin = (-cell * 0.45) + 'px 0 0 ' + (-cell * 0.45) + 'px';
          mk.style.left = (pad + pt[1] * cell) + 'px'; mk.style.top = (pad + pt[0] * cell) + 'px';
          boardEl.appendChild(mk);
        });
      }
      if (S.selected) {
        S.selMoves.forEach(function (m) {
          var h = document.createElement('div');
          h.className = 'atg-xq-hint';
          h.style.width = '12px'; h.style.height = '12px';
          h.style.left = (pad + m.tc * cell) + 'px'; h.style.top = (pad + m.tr * cell) + 'px';
          boardEl.appendChild(h);
        });
      }
      var size = Math.round(cell * 0.88);
      for (var r = 0; r < 10; r++) for (var c = 0; c < 9; c++) {
        var p = S.board[r][c]; if (!p) continue;
        var d = document.createElement('div');
        var red = isRed(p);
        d.className = 'atg-xq-piece ' + (red ? 'atg-red' : 'atg-black') + ((S.selected && S.selected.r === r && S.selected.c === c) ? ' atg-sel' : '');
        d.style.width = size + 'px'; d.style.height = size + 'px';
        d.style.margin = (-size / 2) + 'px 0 0 ' + (-size / 2) + 'px';
        d.style.left = (pad + c * cell) + 'px'; d.style.top = (pad + r * cell) + 'px';
        d.style.fontSize = Math.round(size * 0.58) + 'px';
        d.textContent = CHAR[p.toUpperCase()][red ? 0 : 1];
        boardEl.appendChild(d);
      }
    }
    function doMove(m, byUser) {
      S.history.push({ board: cloneBoard(S.board), move: m });
      S.board = applyMove(S.board, m);
      S.lastMove = m;
      S.selected = null; S.selMoves = [];
      var mover = colorOf(m.piece);
      elLog.textContent = (mover === 'red' ? '你：' : ctx.char + '：') + moveText(m, mover);
      var opp = other(mover);
      var oppGen = findGeneral(S.board, opp);
      if (!oppGen) return endGame(mover, '将帅被吃');
      var oppMoves = legalMoves(S.board, opp);
      if (!oppMoves.length) {
        if (inCheck(S.board, opp)) return endGame(mover, '将死');
        return endGame(mover, '困毙');
      }
      S.turn = opp;
      if (inCheck(S.board, opp)) setStatus(opp === 'red' ? '将军！轮到你走' : '将军！他思考中…');
      else setStatus(opp === 'red' ? '轮到你走' : '他思考中…');
      render();
      if (opp === 'black' && !S.over) {
        clearTimeout(aiTimer);
        aiTimer = setTimeout(function () {
          if (!S || S.over || S.turn !== 'black') return;
          var am = aiPick(S.board);
          if (!am) { endGame('red', '对方无棋可走'); return; }
          doMove(am, false);
        }, 700);
      }
    }
    function endGame(winner, how) {
      S.over = true;
      clearTimeout(aiTimer);
      var youWin = winner === 'red';
      if (youWin) S.wins++; else S.losses++;
      S.result = (youWin ? '你赢了' : '他赢了') + '（' + how + '）· 战绩 ' + S.wins + ' 胜 ' + S.losses + ' 负';
      setStatus(S.result);
      render();
      var d = document.createElement('div');
      d.className = 'atg-overlay';
      d.innerHTML = '<b>' + esc(youWin ? '你赢了' : '他赢了') + '</b><p>' + esc(how + ' · 战绩 ' + S.wins + ' 胜 ' + S.losses + ' 负') + '</p>'
        + '<div><button type="button" class="atg-btn atg-btn-pri" id="atg-x-again">再来一局</button>'
        + '<button type="button" class="atg-btn" data-atg-act="back">返回玩具盒</button></div>';
      wrap.appendChild(d);
      document.getElementById('atg-x-again').addEventListener('click', function () { newGame(); });
    }
    function boardPoint(e) {
      var r = boardEl.getBoundingClientRect();
      var x = (e.clientX - r.left) * (boardEl.offsetWidth / r.width);
      var y = (e.clientY - r.top) * (boardEl.offsetHeight / r.height);
      var c = Math.round((x - pad) / cell), rr = Math.round((y - pad) / cell);
      if (c < 0 || c > 8 || rr < 0 || rr > 9) return null;
      if (Math.abs(x - (pad + c * cell)) > cell * 0.45 || Math.abs(y - (pad + rr * cell)) > cell * 0.45) return null;
      return { r: rr, c: c };
    }
    boardEl.addEventListener('click', function (e) {
      if (!S || S.over || S.turn !== 'red') return;
      var pt = boardPoint(e);
      if (!pt) return;
      var p = S.board[pt.r][pt.c];
      if (S.selected) {
        var dest = null;
        S.selMoves.forEach(function (m) { if (m.tr === pt.r && m.tc === pt.c) dest = m; });
        if (dest) { doMove(dest, true); return; }
      }
      if (p && colorOf(p) === 'red') {
        S.selected = pt;
        S.selMoves = legalMoves(S.board, 'red').filter(function (m) { return m.fr === pt.r && m.fc === pt.c; });
        render();
      } else { S.selected = null; S.selMoves = []; render(); }
    });
    document.getElementById('atg-x-undo').addEventListener('click', function () {
      if (!S || S.over || S.turn !== 'red' || S.history.length < 2) return;
      clearTimeout(aiTimer);
      var ov = wrap.querySelector('.atg-overlay'); if (ov) ov.remove();
      var target = S.history[S.history.length - 2].board;
      S.history.length = S.history.length - 2;
      S.board = cloneBoard(target);
      S.turn = 'red'; S.selected = null; S.selMoves = []; S.lastMove = null; S.over = false;
      setStatus('已悔棋，轮到你走');
      render();
    });
    document.getElementById('atg-x-resign').addEventListener('click', function () {
      if (!S || S.over) return;
      endGame('black', '你认输了');
    });
    document.getElementById('atg-x-new').addEventListener('click', function () { newGame(); });

    newGame();
    function countPieces(b) { var n = 0; b.forEach(function (row) { row.forEach(function (p) { if (p) n++; }); }); return n; }
    window.__atgXq = {
      state: function () {
        if (!S) return null;
        var red = 0, black = 0;
        S.board.forEach(function (row) { row.forEach(function (p) { if (!p) return; if (isRed(p)) red++; else black++; }); });
        return { turn: S.turn, pieces: red + black, red: red, black: black, over: S.over, result: S.result, history: S.history.length, check: inCheck(S.board, S.turn) ? S.turn : null };
      },
      move: function (fr, fc, tr, tc) {
        if (!S || S.over || S.turn !== 'red') return false;
        var ms = legalMoves(S.board, 'red');
        var m = null;
        ms.forEach(function (x) { if (x.fr === fr && x.fc === fc && x.tr === tr && x.tc === tc) m = x; });
        if (!m) return false;
        doMove(m, true);
        return true;
      },
      legal: function (r, c) { if (!S) return []; return legalMoves(S.board, 'red').filter(function (m) { return m.fr === r && m.fc === c; }).map(function (m) { return [m.tr, m.tc]; }); },
      setBoard: function (pieces, turn) {
        clearTimeout(aiTimer);
        var b = [];
        for (var i = 0; i < 10; i++) b.push([null, null, null, null, null, null, null, null, null, null].slice(0, 9));
        pieces.forEach(function (pc) { b[pc[1]][pc[2]] = pc[0]; });
        S.board = b; S.turn = turn || 'red'; S.history = []; S.selected = null; S.selMoves = []; S.lastMove = null; S.over = false; S.result = '';
        render();
        setStatus('轮到你走');
        return true;
      }
    };
    return {
      stop: function () {
        clearTimeout(aiTimer);
        try { delete window.__atgXq; } catch (e) { window.__atgXq = undefined; }
      },
      getState: function () { try { return window.__atgXq ? window.__atgXq.state() : null; } catch (e) { return null; } }
    };
  }
  GAMES.push({ id: 'xiangqi', name: '下象棋', desc: '和他下一盘中国象棋', mount: mountXiangqi });
})();

/* ── 4. 五子棋：15×15，角色当对手 ── */
(function () {
  var N = 15;
  var DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];
  function emptyBoard() {
    var b = [];
    for (var i = 0; i < N; i++) { var row = []; for (var j = 0; j < N; j++) row.push(null); b.push(row); }
    return b;
  }
  function patternScore(count, open) {
    if (count >= 5) return 1000000;
    if (count === 4) return open === 2 ? 100000 : 10000;
    if (count === 3) return open === 2 ? 5000 : 500;
    if (count === 2) return open === 2 ? 500 : 50;
    return open === 2 ? 50 : 5;
  }
  function scoreCell(b, r, c, color) {
    var total = 0;
    DIRS.forEach(function (d) {
      var count = 1, open = 0;
      [1, -1].forEach(function (s) {
        var nr = r + d[0] * s, nc = c + d[1] * s, run = 0;
        while (nr >= 0 && nr < N && nc >= 0 && nc < N && b[nr][nc] === color) { run++; nr += d[0] * s; nc += d[1] * s; }
        count += run;
        if (nr >= 0 && nr < N && nc >= 0 && nc < N && !b[nr][nc]) open++;
      });
      total += patternScore(count, open);
    });
    return total;
  }
  function aiPick(b) {
    var best = null, bestScore = -Infinity;
    for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) {
      if (b[r][c]) continue;
      var sc = scoreCell(b, r, c, 'W') + scoreCell(b, r, c, 'B') * 0.95;
      sc += (7 - Math.max(Math.abs(r - 7), Math.abs(c - 7))) * 2;
      sc += Math.random() * 10;
      if (sc > bestScore) { bestScore = sc; best = { r: r, c: c }; }
    }
    return best;
  }
  function hasFive(b, r, c, color) {
    for (var i = 0; i < DIRS.length; i++) {
      var d = DIRS[i], n = 1;
      [1, -1].forEach(function (s) {
        var nr = r + d[0] * s, nc = c + d[1] * s;
        while (nr >= 0 && nr < N && nc >= 0 && nc < N && b[nr][nc] === color) { n++; nr += d[0] * s; nc += d[1] * s; }
      });
      if (n >= 5) return true;
    }
    return false;
  }

  function mountGomoku(stage, ctx) {
    var cell = 22, pad = 11;
    stage.innerHTML =
      '<div class="atg-xq-wrap"><p class="atg-status" id="atg-g-status">轮到你下（黑子先行）</p>'
      + '<div class="atg-go-board" id="atg-g-board"></div>'
      + '<div class="atg-row"><button type="button" class="atg-btn" id="atg-g-undo">悔棋</button>'
      + '<button type="button" class="atg-btn" id="atg-g-new">重新开局</button></div>'
      + '<div class="atg-note">点棋盘交叉点落子，黑子先行，连成五子就赢。</div></div>';
    var boardEl = document.getElementById('atg-g-board');
    var elStatus = document.getElementById('atg-g-status');
    var wrap = stage.querySelector('.atg-xq-wrap');

    var S = null, aiTimer = null;
    function boardSVG() {
      var W = 14 * cell + pad * 2, H = 14 * cell + pad * 2;
      function X(c) { return pad + c * cell; }
      function Y(r) { return pad + r * cell; }
      var s = '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '">';
      for (var r = 0; r < N; r++) s += '<line x1="' + X(0) + '" y1="' + Y(r) + '" x2="' + X(14) + '" y2="' + Y(r) + '" stroke="#8a6d3b" stroke-width="1"/>';
      for (var c = 0; c < N; c++) s += '<line x1="' + X(c) + '" y1="' + Y(0) + '" x2="' + X(c) + '" y2="' + Y(14) + '" stroke="#8a6d3b" stroke-width="1"/>';
      [[3, 3], [3, 11], [11, 3], [11, 11], [7, 7]].forEach(function (p) {
        s += '<circle cx="' + X(p[1]) + '" cy="' + Y(p[0]) + '" r="3" fill="#8a6d3b"/>';
      });
      return s + '</svg>';
    }
    function newGame() {
      clearTimeout(aiTimer);
      var ov = wrap.querySelector('.atg-overlay'); if (ov) ov.remove();
      S = { board: emptyBoard(), turn: 'B', history: [], over: false, result: '', lastMove: null, wins: 0, losses: 0, draws: 0 };
      fitBoard();
      render();
      setStatus('轮到你下（黑子先行）');
    }
    function fitBoard() {
      var w = stage.clientWidth || 358;
      cell = Math.max(19, Math.min(24, Math.floor((w - 36) / 14)));
      pad = Math.round(cell / 2);
      boardEl.style.width = (14 * cell + pad * 2) + 'px';
      boardEl.style.height = (14 * cell + pad * 2) + 'px';
    }
    function setStatus(t) { elStatus.textContent = t; }
    function render() {
      boardEl.innerHTML = boardSVG();
      var size = Math.round(cell * 0.92);
      for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) {
        var p = S.board[r][c]; if (!p) continue;
        var d = document.createElement('div');
        d.className = 'atg-go-stone ' + (p === 'B' ? 'atg-b' : 'atg-w');
        d.style.width = size + 'px'; d.style.height = size + 'px';
        d.style.margin = (-size / 2) + 'px 0 0 ' + (-size / 2) + 'px';
        d.style.left = (pad + c * cell) + 'px'; d.style.top = (pad + r * cell) + 'px';
        boardEl.appendChild(d);
      }
      if (S.lastMove) {
        var mk = document.createElement('div');
        mk.className = 'atg-go-last';
        mk.style.width = '6px'; mk.style.height = '6px';
        mk.style.margin = '-3px 0 0 -3px';
        mk.style.left = (pad + S.lastMove.c * cell) + 'px'; mk.style.top = (pad + S.lastMove.r * cell) + 'px';
        boardEl.appendChild(mk);
      }
    }
    function countStones() { var n = 0; S.board.forEach(function (row) { row.forEach(function (p) { if (p) n++; }); }); return n; }
    function place(r, c, color) {
      S.board[r][c] = color;
      S.history.push({ r: r, c: c, color: color });
      S.lastMove = { r: r, c: c };
      if (hasFive(S.board, r, c, color)) return endGame(color);
      if (countStones() >= N * N) return endGame(null);
      S.turn = color === 'B' ? 'W' : 'B';
      setStatus(S.turn === 'B' ? '轮到你下' : '他思考中…');
      render();
      if (S.turn === 'W' && !S.over) {
        clearTimeout(aiTimer);
        aiTimer = setTimeout(function () {
          if (!S || S.over || S.turn !== 'W') return;
          var mv = aiPick(S.board);
          if (mv) place(mv.r, mv.c, 'W');
        }, 600);
      }
    }
    function endGame(winner) {
      S.over = true;
      clearTimeout(aiTimer);
      var youWin = winner === 'B', draw = winner === null;
      if (youWin) S.wins++; else if (!draw) S.losses++; else S.draws++;
      S.result = draw ? '平局' : (youWin ? '你赢了' : '他赢了');
      setStatus(S.result + ' · 战绩 ' + S.wins + ' 胜 ' + S.losses + ' 负 ' + S.draws + ' 平');
      render();
      var d = document.createElement('div');
      d.className = 'atg-overlay';
      d.innerHTML = '<b>' + esc(S.result) + '</b><p>' + esc('战绩 ' + S.wins + ' 胜 ' + S.losses + ' 负 ' + S.draws + ' 平') + '</p>'
        + '<div><button type="button" class="atg-btn atg-btn-pri" id="atg-g-again">再来一局</button>'
        + '<button type="button" class="atg-btn" data-atg-act="back">返回玩具盒</button></div>';
      wrap.appendChild(d);
      document.getElementById('atg-g-again').addEventListener('click', function () { newGame(); });
    }
    boardEl.addEventListener('click', function (e) {
      if (!S || S.over || S.turn !== 'B') return;
      var r = boardEl.getBoundingClientRect();
      var x = (e.clientX - r.left) * (boardEl.offsetWidth / r.width);
      var y = (e.clientY - r.top) * (boardEl.offsetHeight / r.height);
      var c = Math.round((x - pad) / cell), rr = Math.round((y - pad) / cell);
      if (c < 0 || c > 14 || rr < 0 || rr > 14) return;
      if (Math.abs(x - (pad + c * cell)) > cell * 0.45 || Math.abs(y - (pad + rr * cell)) > cell * 0.45) return;
      if (S.board[rr][c]) return;
      place(rr, c, 'B');
    });
    document.getElementById('atg-g-undo').addEventListener('click', function () {
      if (!S || S.over || S.turn !== 'B' || S.history.length < 2) return;
      clearTimeout(aiTimer);
      var ov = wrap.querySelector('.atg-overlay'); if (ov) ov.remove();
      for (var i = 0; i < 2; i++) { var h = S.history.pop(); if (h) S.board[h.r][h.c] = null; }
      S.lastMove = S.history.length ? S.history[S.history.length - 1] : null;
      S.turn = 'B';
      setStatus('已悔棋，轮到你下');
      render();
    });
    document.getElementById('atg-g-new').addEventListener('click', function () { newGame(); });

    newGame();
    window.__atgGomoku = {
      state: function () {
        if (!S) return null;
        var b = 0, w = 0;
        S.board.forEach(function (row) { row.forEach(function (p) { if (p === 'B') b++; else if (p === 'W') w++; }); });
        return { turn: S.turn, stones: b + w, black: b, white: w, over: S.over, result: S.result, history: S.history.length };
      },
      move: function (r, c) {
        if (!S || S.over || S.turn !== 'B' || S.board[r][c]) return false;
        place(r, c, 'B');
        return true;
      },
      aiNow: function () {
        if (!S || S.over || S.turn !== 'W') return false;
        clearTimeout(aiTimer);
        var mv = aiPick(S.board);
        if (mv) place(mv.r, mv.c, 'W');
        return !!mv;
      },
      setBoard: function (stones, turn) {
        clearTimeout(aiTimer);
        S.board = emptyBoard();
        stones.forEach(function (st) { S.board[st[1]][st[2]] = st[0]; });
        S.history = stones.map(function (st) { return { r: st[1], c: st[2], color: st[0] }; });
        S.lastMove = S.history.length ? S.history[S.history.length - 1] : null;
        S.turn = turn || 'B'; S.over = false; S.result = '';
        render();
        setStatus(S.turn === 'B' ? '轮到你下' : '他思考中…');
        return true;
      }
    };
    return {
      stop: function () {
        clearTimeout(aiTimer);
        try { delete window.__atgGomoku; } catch (e) { window.__atgGomoku = undefined; }
      },
      getState: function () { try { return window.__atgGomoku ? window.__atgGomoku.state() : null; } catch (e) { return null; } }
    };
  }
  GAMES.push({ id: 'gomoku', name: '五子棋', desc: '黑子先行，连五子就赢', mount: mountGomoku });
})();

/* ── 5. 飞行棋：骰子 + 棋盘，用户（红）vs 角色（蓝） ── */
(function () {
  // 52 格环道（顺时针），起点 index 0 = (6,0)
  var TRACK = [
    [6, 0], [6, 1], [6, 2], [6, 3], [6, 4], [6, 5], [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
    [0, 7], [0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8], [6, 9], [6, 10], [6, 11], [6, 12], [6, 13],
    [6, 14], [7, 14], [8, 14], [8, 13], [8, 12], [8, 11], [8, 10], [8, 9], [9, 8], [10, 8], [11, 8],
    [12, 8], [13, 8], [14, 8], [14, 7], [14, 6], [13, 6], [12, 6], [11, 6], [10, 6], [9, 6], [8, 5],
    [8, 4], [8, 3], [8, 2], [8, 1], [8, 0], [7, 0]
  ];
  var START = { red: 1, green: 14, yellow: 27, blue: 40 };
  var SAFE = { 1: 1, 2: 1, 14: 1, 16: 1, 27: 1, 29: 1, 40: 1, 42: 1 }; // 出发格 + 星格不可吃
  var HOME_COL = {
    red: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
    green: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
    yellow: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
    blue: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]]
  };
  var BASE_SPOTS = {
    red: [[2, 2], [2, 3], [3, 2], [3, 3]],
    green: [[2, 11], [2, 12], [3, 11], [3, 12]],
    yellow: [[11, 11], [11, 12], [12, 11], [12, 12]],
    blue: [[11, 2], [11, 3], [12, 2], [12, 3]]
  };
  var COLOR = { red: '#e74c3c', green: '#27ae60', yellow: '#f1c40f', blue: '#3498db' };
  var COLOR_LT = { red: '#f5b7b1', green: '#a9dfbf', yellow: '#f9e79f', blue: '#aed6f1' };
  var COLORS4 = ['red', 'green', 'yellow', 'blue'];

  function trackIndex(color, steps) { return (START[color] + steps) % 52; }
  function pieceCell(color, piece) {
    if (piece.pos < 0) return BASE_SPOTS[color][piece.idx];
    if (piece.pos <= 50) return TRACK[trackIndex(color, piece.pos)];
    if (piece.pos <= 55) return HOME_COL[color][piece.pos - 51];
    return [7, 7]; // 到家（中心）
  }
  function canMove(piece, dice) {
    if (piece.pos < 0) return dice === 6;
    return piece.pos + dice <= 56;
  }
  function diceSVG(v) {
    var dots = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [0, 2], [2, 0], [2, 2]], 5: [[0, 0], [0, 2], [1, 1], [2, 0], [2, 2]], 6: [[0, 0], [0, 1], [0, 2], [2, 0], [2, 1], [2, 2]] }[v] || [];
    var s = '<svg viewBox="0 0 36 36" width="36" height="36" aria-hidden="true">';
    dots.forEach(function (d) { s += '<circle cx="' + (8 + d[1] * 10) + '" cy="' + (8 + d[0] * 10) + '" r="3.4" fill="#1e2748"/>'; });
    return s + '</svg>';
  }

  function mountLudo(stage, ctx) {
    var cell = 22;
    stage.innerHTML =
      '<div class="atg-xq-wrap"><p class="atg-status" id="atg-l-status">轮到你掷骰子（红方）</p>'
      + '<div class="atg-ludo-board" id="atg-l-board"></div>'
      + '<div class="atg-ludo-row"><div class="atg-dice" id="atg-l-dice">' + diceSVG(1) + '</div>'
      + '<button type="button" class="atg-btn atg-btn-pri" id="atg-l-roll">掷骰子</button>'
      + '<span class="atg-status" id="atg-l-info" style="margin:0;"></span></div>'
      + '<div class="atg-row"><button type="button" class="atg-btn" id="atg-l-new">重新开局</button></div>'
      + '<div class="atg-note">掷到 6 才能出发；落在对方棋子上把它送回起点（星格安全）；走满一圈进归家列，点数正好才能到家；掷到 6 可以再掷一次，连掷三个 6 轮空。</div></div>';
    var boardEl = document.getElementById('atg-l-board');
    var elStatus = document.getElementById('atg-l-status');
    var elDice = document.getElementById('atg-l-dice');
    var elRoll = document.getElementById('atg-l-roll');
    var elInfo = document.getElementById('atg-l-info');
    var wrap = stage.querySelector('.atg-xq-wrap');

    var S = null, rollTimer = null, rollTimeout = null, aiTimer = null, animTimer = null;
    function newGame() {
      clearTimeout(aiTimer); clearInterval(rollTimer); clearTimeout(rollTimeout); clearTimeout(animTimer);
      var ov = wrap.querySelector('.atg-overlay'); if (ov) ov.remove();
      function mk(color) { var a = []; for (var i = 0; i < 4; i++) a.push({ idx: i, pos: -1 }); return a; }
      S = { red: mk('red'), blue: mk('blue'), turn: 'red', dice: null, rolling: false, movable: [], sixCount: 0, over: false, result: '', wins: 0, losses: 0 };
      elDice.innerHTML = diceSVG(1);
      elInfo.textContent = '';
      fitBoard();
      render();
      setStatus('轮到你掷骰子（红方）');
      elRoll.disabled = false;
    }
    function fitBoard() {
      var w = stage.clientWidth || 358;
      cell = Math.max(19, Math.min(23, Math.floor((w - 16) / 15)));
      boardEl.style.width = (15 * cell) + 'px';
      boardEl.style.height = (15 * cell) + 'px';
    }
    function setStatus(t) { elStatus.textContent = t; }
    function boardSVG() {
      var W = 15 * cell;
      var s = '<svg width="' + W + '" height="' + W + '" viewBox="0 0 ' + W + ' ' + W + '">';
      function X(c) { return c * cell; }
      function Y(r) { return r * cell; }
      // 四个基地
      var bases = { red: [0, 0], green: [0, 9], yellow: [9, 9], blue: [9, 0] };
      COLORS4.forEach(function (col) {
        var b = bases[col];
        s += '<rect x="' + X(b[1]) + '" y="' + Y(b[0]) + '" width="' + (6 * cell) + '" height="' + (6 * cell) + '" fill="' + COLOR[col] + '"/>';
        s += '<rect x="' + X(b[1] + 1) + '" y="' + Y(b[0] + 1) + '" width="' + (4 * cell) + '" height="' + (4 * cell) + '" rx="6" fill="#fff"/>';
      });
      // 环道格
      TRACK.forEach(function (pt, i) {
        var fill = '#fff';
        if (i === START.red) fill = COLOR.red;
        else if (i === START.green) fill = COLOR.green;
        else if (i === START.yellow) fill = COLOR.yellow;
        else if (i === START.blue) fill = COLOR.blue;
        s += '<rect x="' + X(pt[1]) + '" y="' + Y(pt[0]) + '" width="' + cell + '" height="' + cell + '" fill="' + fill + '" stroke="#d8cfc0" stroke-width="1"/>';
        if (SAFE[i] && [2, 16, 29, 42].indexOf(i) >= 0) {
          var cx = X(pt[1]) + cell / 2, cy = Y(pt[0]) + cell / 2, r = cell * 0.28;
          s += '<path d="M' + cx + ' ' + (cy - r) + ' L' + (cx + r * 0.3) + ' ' + (cy - r * 0.3) + ' L' + (cx + r) + ' ' + cy + ' L' + (cx + r * 0.3) + ' ' + (cy + r * 0.3) + ' L' + cx + ' ' + (cy + r) + ' L' + (cx - r * 0.3) + ' ' + (cy + r * 0.3) + ' L' + (cx - r) + ' ' + cy + ' L' + (cx - r * 0.3) + ' ' + (cy - r * 0.3) + ' Z" fill="#8a6d3b"/>';
        }
      });
      // 归家列
      COLORS4.forEach(function (col) {
        HOME_COL[col].forEach(function (pt) {
          s += '<rect x="' + X(pt[1]) + '" y="' + Y(pt[0]) + '" width="' + cell + '" height="' + cell + '" fill="' + COLOR_LT[col] + '" stroke="#d8cfc0" stroke-width="1"/>';
        });
      });
      // 中心四色三角
      var cx = X(7) + cell / 2, cy = Y(7) + cell / 2;
      s += '<polygon points="' + X(6) + ',' + Y(6) + ' ' + X(9) + ',' + Y(6) + ' ' + cx + ',' + cy + '" fill="' + COLOR.green + '"/>';
      s += '<polygon points="' + X(9) + ',' + Y(6) + ' ' + X(9) + ',' + Y(9) + ' ' + cx + ',' + cy + '" fill="' + COLOR.yellow + '"/>';
      s += '<polygon points="' + X(9) + ',' + Y(9) + ' ' + X(6) + ',' + Y(9) + ' ' + cx + ',' + cy + '" fill="' + COLOR.blue + '"/>';
      s += '<polygon points="' + X(6) + ',' + Y(9) + ' ' + X(6) + ',' + Y(6) + ' ' + cx + ',' + cy + '" fill="' + COLOR.red + '"/>';
      return s + '</svg>';
    }
    function render() {
      boardEl.innerHTML = boardSVG();
      ['red', 'blue'].forEach(function (col) {
        // 同格叠子错开
        var atCell = {};
        S[col].forEach(function (pc) {
          var pt = pieceCell(col, pc);
          var key = pt[0] + ',' + pt[1];
          atCell[key] = (atCell[key] || 0) + 1;
          var n = atCell[key];
          var d = document.createElement('div');
          var size = Math.round(cell * 0.86);
          d.className = 'atg-ludo-piece' + ((S.turn === col && !S.over && S.movable.indexOf(pc.idx) >= 0) ? ' atg-movable' : '');
          d.setAttribute('data-ludo', col + '-' + pc.idx);
          d.style.width = size + 'px'; d.style.height = size + 'px';
          d.style.margin = (-size / 2) + 'px 0 0 ' + (-size / 2) + 'px';
          var ox = 0, oy = 0;
          if (n > 1) { ox = (n % 2 ? -1 : 1) * size * 0.22; oy = (n <= 2 ? -1 : 1) * size * 0.22; }
          if (pc.pos === 56) { ox = (pc.idx % 2 ? 1 : -1) * size * 0.3; oy = (pc.idx < 2 ? -1 : 1) * size * 0.3; }
          d.style.left = ((pt[1] + 0.5) * cell + ox) + 'px';
          d.style.top = ((pt[0] + 0.5) * cell + oy) + 'px';
          d.style.background = COLOR[col];
          d.textContent = String(pc.idx + 1);
          boardEl.appendChild(d);
        });
      });
    }
    function movablePieces(color, dice) {
      var out = [];
      S[color].forEach(function (pc) { if (canMove(pc, dice)) out.push(pc.idx); });
      return out;
    }
    function rollDice(force) {
      if (!S || S.over || S.rolling) return;
      S.rolling = true;
      elRoll.disabled = true;
      var n = 0;
      clearInterval(rollTimer);
      rollTimer = setInterval(function () { elDice.innerHTML = diceSVG(1 + Math.floor(Math.random() * 6)); if (++n >= 7) { clearInterval(rollTimer); } }, 70);
      clearTimeout(rollTimeout);
      rollTimeout = setTimeout(function () {
        var v = force || (1 + Math.floor(Math.random() * 6));
        elDice.innerHTML = diceSVG(v);
        S.dice = v;
        S.rolling = false;
        elInfo.textContent = (S.turn === 'red' ? '你掷出 ' : '他掷出 ') + v + ' 点';
        afterRoll(v);
      }, 520);
    }
    function afterRoll(v) {
      S.movable = movablePieces(S.turn, v);
      if (!S.movable.length) {
        setStatus('掷出 ' + v + ' 点，无子可走');
        setTimeout(function () { endTurn(false); }, 900);
        render();
        return;
      }
      render();
      if (S.turn === 'red') {
        setStatus('掷出 ' + v + ' 点，点一颗发光的棋子走');
        elRoll.disabled = true;
      } else {
        setStatus('他掷出 ' + v + ' 点，思考中…');
        clearTimeout(aiTimer);
        aiTimer = setTimeout(function () { aiMovePiece(); }, 600);
      }
    }
    function aiMovePiece() {
      if (!S || S.over || S.turn !== 'blue' || !S.movable.length) return;
      var best = null, bestScore = -Infinity;
      S.movable.forEach(function (idx) {
        var pc = S.blue[idx];
        var sc = Math.random() * 5 + pc.pos;
        var ns = pc.pos < 0 ? 0 : pc.pos + S.dice;
        if (ns === 56) sc += 100;
        if (pc.pos < 0) sc += 40;
        if (ns >= 0 && ns <= 50) {
          var ti = trackIndex('blue', ns);
          if (!SAFE[ti]) {
            var hit = false;
            S.red.forEach(function (rp) { if (rp.pos >= 0 && rp.pos <= 50 && trackIndex('red', rp.pos) === ti) hit = true; });
            if (hit) sc += 80;
          } else sc += 20;
        }
        if (sc > bestScore) { bestScore = sc; best = idx; }
      });
      if (best !== null) movePiece('blue', best);
    }
    function movePiece(color, idx) {
      var pc = S[color][idx];
      var target = pc.pos < 0 ? 0 : pc.pos + S.dice;
      var step = 0;
      var from = pc.pos;
      function oneStep() {
        pc.pos = from + (++step);
        if (pc.pos > target) pc.pos = target;
        render();
        if (step < S.dice && pc.pos < target) { animTimer = setTimeout(oneStep, 150); return; }
        afterLand(color, pc);
      }
      if (S.dice === 6 && from < 0) { pc.pos = 0; render(); afterLand(color, pc); return; }
      oneStep();
    }
    function afterLand(color, pc) {
      S.movable = [];
      var opp = color === 'red' ? 'blue' : 'red';
      var captured = false;
      if (pc.pos >= 0 && pc.pos <= 50) {
        var ti = trackIndex(color, pc.pos);
        if (!SAFE[ti]) {
          S[opp].forEach(function (op) {
            if (op.pos >= 0 && op.pos <= 50 && trackIndex(opp, op.pos) === ti) { op.pos = -1; captured = true; }
          });
        }
      }
      if (captured) elInfo.textContent += '，吃掉对方一子！';
      render();
      var finished = S[color].every(function (p) { return p.pos === 56; });
      if (finished) return endGame(color);
      if (S.dice === 6) {
        S.sixCount++;
        if (S.sixCount >= 3) { setStatus('连掷三个 6，轮空'); setTimeout(function () { endTurn(true); }, 900); return; }
        setStatus(color === 'red' ? '掷到 6，再掷一次' : '他掷到 6，再掷一次');
        if (color === 'red') elRoll.disabled = false;
        else { clearTimeout(aiTimer); aiTimer = setTimeout(function () { rollDice(); }, 800); }
        return;
      }
      endTurn(false);
    }
    function endTurn(forfeit) {
      if (!S || S.over) return;
      S.sixCount = 0;
      S.turn = S.turn === 'red' ? 'blue' : 'red';
      S.dice = null;
      render();
      if (S.turn === 'red') { setStatus('轮到你掷骰子（红方）'); elRoll.disabled = false; }
      else {
        setStatus('轮到他掷骰子');
        elRoll.disabled = true;
        clearTimeout(aiTimer);
        aiTimer = setTimeout(function () { rollDice(); }, 800);
      }
    }
    function endGame(winner) {
      S.over = true;
      clearTimeout(aiTimer); clearInterval(rollTimer); clearTimeout(animTimer);
      var youWin = winner === 'red';
      if (youWin) S.wins++; else S.losses++;
      S.result = (youWin ? '你赢了' : '他赢了') + ' · 战绩 ' + S.wins + ' 胜 ' + S.losses + ' 负';
      setStatus(S.result);
      elRoll.disabled = true;
      render();
      var d = document.createElement('div');
      d.className = 'atg-overlay';
      d.innerHTML = '<b>' + esc(youWin ? '你赢了' : '他赢了') + '</b><p>' + esc('四颗棋子都到家了 · 战绩 ' + S.wins + ' 胜 ' + S.losses + ' 负') + '</p>'
        + '<div><button type="button" class="atg-btn atg-btn-pri" id="atg-l-again">再来一局</button>'
        + '<button type="button" class="atg-btn" data-atg-act="back">返回玩具盒</button></div>';
      wrap.appendChild(d);
      document.getElementById('atg-l-again').addEventListener('click', function () { newGame(); });
    }
    boardEl.addEventListener('click', function (e) {
      if (!S || S.over || S.turn !== 'red' || !S.movable.length) return;
      var t = e.target.closest ? e.target.closest('[data-ludo]') : null;
      if (!t) return;
      var parts = t.getAttribute('data-ludo').split('-');
      if (parts[0] !== 'red') return;
      var idx = parseInt(parts[1], 10);
      if (S.movable.indexOf(idx) < 0) return;
      movePiece('red', idx);
    });
    elRoll.addEventListener('click', function () { if (S && !S.over && S.turn === 'red' && !S.rolling) rollDice(); });
    document.getElementById('atg-l-new').addEventListener('click', function () { newGame(); });

    newGame();
    window.__atgLudo = {
      state: function () {
        if (!S) return null;
        return {
          turn: S.turn, dice: S.dice, over: S.over, result: S.result,
          red: S.red.map(function (p) { return p.pos; }),
          blue: S.blue.map(function (p) { return p.pos; }),
          movable: S.movable.slice()
        };
      },
      roll: function (v) { if (!S || S.over || S.turn !== 'red' || S.rolling) return false; rollDice(v); return true; },
      setPos: function (color, idx, pos) {
        if (!S) return false;
        S[color][idx].pos = pos;
        render();
        return true;
      },
      setTurn: function (t) { if (!S) return false; clearTimeout(aiTimer); clearTimeout(rollTimeout); clearInterval(rollTimer); S.rolling = false; S.turn = t; render(); return true; }
    };
    return {
      stop: function () {
        clearTimeout(aiTimer); clearInterval(rollTimer); clearTimeout(rollTimeout); clearTimeout(animTimer);
        try { delete window.__atgLudo; } catch (e) { window.__atgLudo = undefined; }
      },
      getState: function () { try { return window.__atgLudo ? window.__atgLudo.state() : null; } catch (e) { return null; } }
    };
  }
  GAMES.push({ id: 'ludo', name: '飞行棋', desc: '掷骰子，吃子回起点', mount: mountLudo });
})();

/* ── 6. 真心话大冒险：情侣向，点一下随机抽一张卡 ── */
(function () {
  var TRUTHS = [
    '第一次见到我的时候，你心里在想什么？',
    '你最喜欢我身上的哪一点？',
    '如果可以回到过去，你最想改变和我之间的一件事是什么？',
    '你有没有偷偷做过让我感动的事？',
    '我们在一起之后，你最大的改变是什么？',
    '你觉得我什么时候最可爱？',
    '如果明天是世界末日，你最想和我做什么？',
    '你手机里最喜欢的一张我的照片是哪张？',
    '你有没有吃过我的醋？是因为谁？',
    '用三个词形容我。',
    '你最想带我去哪里旅行？',
    '你睡觉前最后一个想的人是谁？',
    '如果我变成了一只猫，你还会认出我吗？',
    '你最想对我说的一句肉麻的话是什么？',
    '我们第一次牵手是什么时候？',
    '你觉得我们之间最默契的一件事是什么？',
    '如果可以交换身体一天，你最想体验什么？',
    '你有没有梦见过我？梦里发生了什么？',
    '你最喜欢我们一起做的一件小事是什么？',
    '如果给你一个超能力，你想用它为我做什么？'
  ];
  var DARES = [
    '对着我唱一句你最喜欢的歌。',
    '给我一个大大的拥抱，持续 10 秒不许松手。',
    '模仿我平时说话的样子说一句话。',
    '亲一下我的额头。',
    '用三种不同的方式说“我喜欢你”。',
    '给我讲一个你小时候的糗事。',
    '闭上眼睛，让我喂你吃一口东西。',
    '学猫叫三声，要很像的那种。',
    '在我手心上画一颗爱心。',
    '说出你今天最想对我做的一件事。',
    '让我给你扎一个小辫子（或戴一个发卡）。',
    '和我对视 10 秒，谁先笑谁输。',
    '给我起一个专属的外号。',
    '模仿我走路的样子走三步。',
    '打电话给你的好朋友说“我谈恋爱了，她特别好”。',
    '用身体摆一个爱心的形状。',
    '让我在你脸上画一颗小星星。',
    '连续说五遍“你最可爱”，不能笑场。',
    '给我做一个 30 秒的肩膀按摩。',
    '选一首歌，和我一起跳一段即兴舞。'
  ];
  function mountTruth(stage, ctx) {
    stage.innerHTML =
      '<div class="atg-xq-wrap"><p class="atg-status" id="atg-t-status">点一下，抽一张真心话或大冒险</p>'
      + '<div class="atg-card-stage" id="atg-t-stage"><div class="atg-card atg-card-idle"><div style="font-size:34px;line-height:1;">?</div><p style="margin:0;">真心话 · 大冒险</p></div></div>'
      + '<div class="atg-row"><button type="button" class="atg-btn atg-btn-pri" id="atg-t-draw">抽一张</button>'
      + '<button type="button" class="atg-btn" id="atg-t-again">换一张</button></div>'
      + '<div class="atg-note" id="atg-t-count">还没抽过卡</div></div>';
    var stageEl = document.getElementById('atg-t-stage');
    var elStatus = document.getElementById('atg-t-status');
    var elCount = document.getElementById('atg-t-count');

    var S = { count: 0, type: '', text: '', lastKey: '' };
    function drawCard() {
      var key = '', type = '', text = '';
      for (var i = 0; i < 5; i++) {
        type = Math.random() < 0.5 ? 'truth' : 'dare';
        var list = type === 'truth' ? TRUTHS : DARES;
        var idx = Math.floor(Math.random() * list.length);
        key = type + ':' + idx;
        if (key !== S.lastKey) { text = list[idx]; break; }
        text = list[idx];
      }
      S.lastKey = key;
      S.count++;
      S.type = type;
      S.text = text;
      var label = type === 'truth' ? '真心话' : '大冒险';
      stageEl.innerHTML = '<div class="atg-card ' + (type === 'truth' ? 'atg-card-truth' : 'atg-card-dare') + ' atg-card-in">'
        + '<span class="atg-card-tag">' + label + '</span>'
        + '<div class="atg-card-text">' + esc(text) + '</div>'
        + '<div class="atg-card-num">第 ' + S.count + ' 张 · 共 ' + (TRUTHS.length + DARES.length) + ' 张卡</div></div>';
      elStatus.textContent = label + '：照卡上说的做';
      elCount.textContent = '已抽 ' + S.count + ' 张';
    }
    document.getElementById('atg-t-draw').addEventListener('click', drawCard);
    document.getElementById('atg-t-again').addEventListener('click', drawCard);

    window.__atgTruth = {
      state: function () { return { count: S.count, type: S.type, text: S.text }; },
      draw: function () { drawCard(); return S.text; }
    };
    return {
      stop: function () {
        try { delete window.__atgTruth; } catch (e) { window.__atgTruth = undefined; }
      },
      getState: function () { try { return window.__atgTruth ? window.__atgTruth.state() : null; } catch (e) { return null; } }
    };
  }
  GAMES.push({ id: 'truth', name: '真心话大冒险', desc: '情侣向，抽一张卡', mount: mountTruth });
})();

/* ── 7. 记忆翻牌：8 对牌，翻两张配对 ── */
(function () {
  var FACES = [
    { name: '爱心', color: '#e84393', svg: '<svg viewBox="0 0 24 24" width="34" height="34"><path d="M12 21 C5 15 2 11 2 7.5 C2 4.5 4.5 2.5 7 2.5 C9 2.5 11 4 12 6 C13 4 15 2.5 17 2.5 C19.5 2.5 22 4.5 22 7.5 C22 11 19 15 12 21Z" fill="#e84393"/></svg>' },
    { name: '星星', color: '#f5b90a', svg: '<svg viewBox="0 0 24 24" width="34" height="34"><path d="M12 2 L14.6 8.6 L21.5 9 L16.5 13.4 L18.2 20.2 L12 16.6 L5.8 20.2 L7.5 13.4 L2.5 9 L9.4 8.6Z" fill="#f5b90a"/></svg>' },
    { name: '月亮', color: '#7c5cd6', svg: '<svg viewBox="0 0 24 24" width="34" height="34"><path d="M20 13.5 A8.5 8.5 0 1 1 10.5 4 A7 7 0 0 0 20 13.5Z" fill="#7c5cd6"/></svg>' },
    { name: '小鱼', color: '#3498db', svg: '<svg viewBox="0 0 24 24" width="34" height="34"><path d="M2 12 C6 6 12 6 16 12 C12 18 6 18 2 12Z" fill="#3498db"/><path d="M16 12 L22 8 L22 16Z" fill="#3498db"/><circle cx="7" cy="11" r="1.4" fill="#fff"/></svg>' },
    { name: '蛋糕', color: '#e67e22', svg: '<svg viewBox="0 0 24 24" width="34" height="34"><rect x="4" y="12" width="16" height="8" rx="2" fill="#e67e22"/><rect x="4" y="9" width="16" height="4" rx="1.5" fill="#f5b7b1"/><rect x="11" y="3" width="2" height="6" fill="#f5b90a"/><circle cx="12" cy="2.4" r="1.2" fill="#f39c12"/></svg>' },
    { name: '花朵', color: '#27ae60', svg: '<svg viewBox="0 0 24 24" width="34" height="34"><circle cx="12" cy="12" r="3.4" fill="#f5b90a"/><circle cx="12" cy="5.4" r="3" fill="#e84393"/><circle cx="12" cy="18.6" r="3" fill="#e84393"/><circle cx="5.4" cy="12" r="3" fill="#e84393"/><circle cx="18.6" cy="12" r="3" fill="#e84393"/></svg>' },
    { name: '猫咪', color: '#1e2748', svg: '<svg viewBox="0 0 24 24" width="34" height="34"><path d="M5 8 L4 3 L9 5.5 C10 4.6 11 4 12 4 C13 4 14 4.6 15 5.5 L20 3 L19 8 C20.5 9.8 21 12 20 14.5 C19 17.5 15.8 20 12 20 C8.2 20 5 17.5 4 14.5 C3 12 3.5 9.8 5 8Z" fill="#1e2748"/><circle cx="9" cy="12" r="1.2" fill="#fff"/><circle cx="15" cy="12" r="1.2" fill="#fff"/></svg>' },
    { name: '音符', color: '#e74c3c', svg: '<svg viewBox="0 0 24 24" width="34" height="34"><path d="M9 18.5 A3 3 0 1 1 6 15.5 A3 3 0 0 1 9 18.5Z" fill="#e74c3c"/><path d="M9 15.5 L9 4 L19 2.5 L19 13.5" stroke="#e74c3c" stroke-width="2.4" fill="none"/><path d="M19 13.5 A3 3 0 1 1 16 10.5" fill="#e74c3c"/></svg>' }
  ];
  function shuffledDeck() {
    var d = [];
    for (var i = 0; i < 8; i++) { d.push(i); d.push(i); }
    for (var j = d.length - 1; j > 0; j--) { var k = Math.floor(Math.random() * (j + 1)); var t = d[j]; d[j] = d[k]; d[k] = t; }
    return d;
  }
  function fmtTime(sec) { var m = Math.floor(sec / 60), s = sec % 60; return m + '分' + (s < 10 ? '0' : '') + s + '秒'; }
  function mountMemory(stage, ctx) {
    stage.innerHTML =
      '<div class="atg-xq-wrap"><p class="atg-status" id="atg-m-status">翻两张牌，找一样的</p>'
      + '<div class="atg-mem-grid" id="atg-m-grid"></div>'
      + '<div class="atg-ludo-row"><span class="atg-status" id="atg-m-time" style="margin:0;">用时 0分00秒</span>'
      + '<span class="atg-status" id="atg-m-moves" style="margin:0;">步数 0</span></div>'
      + '<div class="atg-row"><button type="button" class="atg-btn" id="atg-m-new">重新洗牌</button></div>'
      + '<div class="atg-note">8 对牌，点两张翻开，一样就留下、不一样翻回去。</div></div>';
    var gridEl = document.getElementById('atg-m-grid');
    var elStatus = document.getElementById('atg-m-status');
    var elTime = document.getElementById('atg-m-time');
    var elMoves = document.getElementById('atg-m-moves');
    var wrap = stage.querySelector('.atg-xq-wrap');

    var S = null, timer = null, flipBackTimer = null;
    function newGame(deck) {
      clearInterval(timer); clearTimeout(flipBackTimer);
      var ov = wrap.querySelector('.atg-overlay'); if (ov) ov.remove();
      S = { deck: deck || shuffledDeck(), matched: {}, open: [], moves: 0, seconds: 0, started: false, lock: false, over: false, result: '' };
      render();
      elTime.textContent = '用时 0分00秒';
      elMoves.textContent = '步数 0';
      elStatus.textContent = '翻两张牌，找一样的';
    }
    function render() {
      gridEl.innerHTML = '';
      S.deck.forEach(function (face, i) {
        var c = document.createElement('div');
        c.className = 'atg-mem-card' + ((S.open.indexOf(i) >= 0 || S.matched[i]) ? ' atg-flipped' : '') + (S.matched[i] ? ' atg-matched' : '');
        c.setAttribute('data-mem', String(i));
        c.innerHTML = '<div class="atg-mem-inner">'
          + '<div class="atg-mem-face atg-mem-back">?</div>'
          + '<div class="atg-mem-face atg-mem-front" title="' + esc(FACES[face].name) + '">' + FACES[face].svg + '</div></div>';
        gridEl.appendChild(c);
      });
    }
    function tick() {
      if (!S || S.over) return;
      S.seconds++;
      elTime.textContent = '用时 ' + fmtTime(S.seconds);
    }
    function flip(i) {
      if (!S || S.over || S.lock || S.open.indexOf(i) >= 0 || S.matched[i]) return false;
      if (!S.started) { S.started = true; timer = setInterval(tick, 1000); }
      S.open.push(i);
      render();
      if (S.open.length === 2) {
        S.moves++;
        elMoves.textContent = '步数 ' + S.moves;
        var a = S.open[0], b = S.open[1];
        if (S.deck[a] === S.deck[b]) {
          S.matched[a] = true; S.matched[b] = true;
          S.open = [];
          var matchedCount = Object.keys(S.matched).length;
          elStatus.textContent = '配对成功！已找到 ' + (matchedCount / 2) + ' / 8 对';
          render();
          if (matchedCount === 16) endGame();
        } else {
          S.lock = true;
          elStatus.textContent = '不一样，再试一次';
          clearTimeout(flipBackTimer);
          flipBackTimer = setTimeout(function () {
            S.open = [];
            S.lock = false;
            render();
          }, 800);
        }
      }
      return true;
    }
    function endGame() {
      S.over = true;
      clearInterval(timer);
      S.result = '通关！用时 ' + fmtTime(S.seconds) + '，共 ' + S.moves + ' 步';
      elStatus.textContent = S.result;
      var d = document.createElement('div');
      d.className = 'atg-overlay';
      d.innerHTML = '<b>通关！</b><p>' + esc('用时 ' + fmtTime(S.seconds) + ' · 共 ' + S.moves + ' 步') + '</p>'
        + '<div><button type="button" class="atg-btn atg-btn-pri" id="atg-m-again">再来一局</button>'
        + '<button type="button" class="atg-btn" data-atg-act="back">返回玩具盒</button></div>';
      wrap.appendChild(d);
      document.getElementById('atg-m-again').addEventListener('click', function () { newGame(); });
    }
    gridEl.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('[data-mem]') : null;
      if (!t) return;
      flip(parseInt(t.getAttribute('data-mem'), 10));
    });
    document.getElementById('atg-m-new').addEventListener('click', function () { newGame(); });

    newGame();
    window.__atgMemory = {
      state: function () {
        if (!S) return null;
        return { moves: S.moves, matched: Object.keys(S.matched).length / 2, seconds: S.seconds, over: S.over, result: S.result, open: S.open.length, total: 16 };
      },
      flip: function (i) { return flip(i); },
      setBoard: function (deck) { newGame(deck.slice()); return true; },
      peek: function () { return S ? S.deck.slice() : null; }
    };
    return {
      stop: function () {
        clearInterval(timer); clearTimeout(flipBackTimer);
        try { delete window.__atgMemory; } catch (e) { window.__atgMemory = undefined; }
      },
      getState: function () { try { return window.__atgMemory ? window.__atgMemory.state() : null; } catch (e) { return null; } }
    };
  }
  GAMES.push({ id: 'memory', name: '记忆翻牌', desc: '翻牌配对，8 对', mount: mountMemory });
})();

window.AhToyGames = {
  version: MARK,
  cardsHTML: cardsHTML,
  open: openGame,
  back: back,
  stop: stop,
  charName: charName,
  games: function () { return GAMES.map(function (g) { return { id: g.id, name: g.name }; }); },
  _register: function (g) { if (g && g.id && !gameById(g.id)) GAMES.push(g); return GAMES.length; },
  _dbg: function () { try { return (_current && _current.getState) ? _current.getState() : null; } catch (e) { return null; } }
};
})();
