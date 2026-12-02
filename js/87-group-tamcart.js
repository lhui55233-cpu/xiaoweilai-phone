/* TamCart — 拓麻歌子卡带架（Claude 的 PetConsole 卡带做法，嵌进我们的 catos）
 * 只取：卡片视觉 .pc-card、卡架 .pc-shelf、点选/420ms 长按手势、飞入动画、
 * 开机擦除视觉、小家缩放过渡壳。建模一律不取：他的宠物建模（SHAPES/PALS/SELF）、
 * 两种机身、客厅场景、折纸小屋后备、HUD、注册为 catos。
 * 卡面脸走我们 _cartFace 的做法（<img> 或 previewInto 画活 canvas），不用他的 spriteFor。
 * IIFE，只暴露一个 window.TamCart；样式自注（#tamcart-style），不新建 css/ 文件；
 * 不写新 localStorage 键、不新增 prefs 键；数值不动（不碰 Pet/fbPet）。
 * 依赖：GroupPET.MARKET / currentModel / adopt / petDisplayName / previewInto；
 * PetSfx（tap/move/ok/pop/click/chew/slideOut/cartridge）；GD.catosAdoptFromShelf（js/07）。
 * 卡片几何（与 js/07 paintCartridge 共用，改一处要两边一起改）：
 * 卡片 84×116，按 76/84 缩进槽口（宽 76、高 105），静止 translateY(-79px) 只露
 * 底部 26px 名条。-66px 是旧 92 高卡片的数，116 高卡片用 -66 会多露 13px，
 * 所以静止位改 -79px；视觉“只露 26px 名条”不变，数字变了，见方案 §3.2。
 */
(function () {
'use strict';
if (window.TamCart) return;

/* ── 小工具（取自他的文件约 16–46 行，纯函数） ── */
function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function reduced() { try { return window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
function hex2rgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2]; return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)]; }
function rgb2hex(r) { return '#' + r.map(function (v) { v = Math.round(clamp(v, 0, 255)); return (v < 16 ? '0' : '') + v.toString(16); }).join(''); }
function mix(a, b, t) { var x = hex2rgb(a), y = hex2rgb(b); return rgb2hex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]); }
function animate(el, frames, opts) {
  if (!el || !el.animate) return { finished: Promise.resolve(), cancel: function () {} };
  opts = opts || {}; if (reduced()) opts.duration = 1;
  var a = el.animate(frames, opts);
  if (!a.finished) a.finished = new Promise(function (r) { a.onfinish = r; });
  return a;
}

var CARD_W = 84, CARD_H = 116;
var SLOT_SCALE = 76 / 84; /* 槽口卡片缩放：84 宽缩到 76 */
var SLOT_REST_Y = -79; /* 槽口静止位：116 高卡片缩后 105 高，-79 只露底部 26px */
var SLOT_W = 76;

/* ── 样式自注（只含取用的 .pc-card / .pc-shelf / .pc-fly / .pc-boot 规则，
 * 逐条照他的 CSS；另加三条自己的：.pc-shelf.open（他的开架靠 .pc-root[data-mode]，
 * 我们没有，改成 .open 类）、.pc-mask（遮罩关架）、.pc-cap-back（标题栏 ‹ 钮），
 * 关闭方式是方案定死的遮罩 + ‹，他用 back 键/B 键，我们没有。 */
var CSS_TEXT = [
'.pc-card{position:relative;width:84px;height:116px;flex:none;transition:transform .35s cubic-bezier(.3,1.4,.5,1);-webkit-touch-callout:none;transform:translateY(var(--tam-lift,0px)) scale(var(--tam-scale,1));}',
'.pc-card-sh{position:absolute;inset:0;filter:drop-shadow(0 5px 0 rgba(60,45,90,.22)) drop-shadow(0 8px 10px rgba(60,45,90,.16));}',
'.pc-card-pl{position:absolute;inset:0;clip-path:polygon(0 0,80% 0,100% 9%,100% 100%,0 100%);background:linear-gradient(160deg,#6a6e8a,#4a4e6a 60%,#3e4260);}',
'.pc-card-pl:before{content:"";position:absolute;left:0;right:0;top:0;height:3px;background:rgba(255,255,255,.35);}',
'.pc-card-lab{position:absolute;left:7px;right:7px;top:8px;height:78px;border-radius:5px;overflow:hidden;background:linear-gradient(180deg,var(--cl),var(--cc));box-shadow:inset 0 0 0 2px rgba(255,255,255,.55);}',
'.pc-card-art{position:absolute;inset:0;background:radial-gradient(circle at 20% 22%,rgba(255,255,255,.75) 0 7px,transparent 8px),radial-gradient(circle at 78% 30%,rgba(255,255,255,.55) 0 5px,transparent 6px),radial-gradient(circle at 70% 78%,rgba(255,255,255,.4) 0 9px,transparent 10px);}',
'.pc-card-art:after{content:"";position:absolute;left:-4px;right:-4px;bottom:-4px;height:26px;background:var(--cd);opacity:.38;border-radius:50% 50% 0 0/100% 100% 0 0;}',
'.pc-card-hole{position:absolute;left:50%;top:50%;width:46px;height:30px;margin:-4px 0 0 -23px;border-radius:50%;background:radial-gradient(closest-side,rgba(40,25,70,.45),rgba(40,25,70,0));opacity:0;transition:opacity .25s;}',
'.pc-card-name{position:absolute;left:0;right:0;bottom:0;height:17px;line-height:17px;text-align:center;font-size:10px;font-weight:900;letter-spacing:.14em;color:#fff;background:var(--cd);text-shadow:0 1px 0 rgba(0,0,0,.25);white-space:nowrap;overflow:hidden;}',
'.pc-card-grip{position:absolute;left:12px;right:12px;top:92px;height:10px;background:repeating-linear-gradient(90deg,rgba(255,255,255,.22) 0 2px,transparent 2px 5px);border-radius:2px;}',
'.pc-card-pins{position:absolute;left:14px;right:14px;bottom:3px;height:7px;display:flex;justify-content:space-between;}',
'.pc-card-pins i{display:block;width:5px;height:7px;background:linear-gradient(180deg,#f3d37a,#c9992b);border-radius:1px;}',
'.pc-card-pet{position:absolute;left:50%;top:14px;z-index:2;image-rendering:pixelated;transform:translate(-50%,0);transform-origin:50% 100%;transition:transform .5s cubic-bezier(.3,1.6,.5,1),filter .3s;pointer-events:none;filter:drop-shadow(0 2px 0 rgba(0,0,0,.22));}',
'.pc-card.is-pop .pc-card-pet{transform:translate(-50%,-52px) scale(1.5);filter:drop-shadow(0 9px 0 rgba(60,45,90,.2));animation:pcpetbob 1.1s ease-in-out .5s infinite;}',
'@keyframes pcpetbob{50%{transform:translate(-50%,-58px) scale(1.5,1.46);}}',
'.pc-card.is-pop .pc-card-hole{opacity:1;}',
'.pc-card-ring{position:absolute;left:50%;top:44px;width:20px;height:20px;margin:-10px 0 0 -10px;border-radius:50%;border:3px solid #fff;opacity:0;pointer-events:none;z-index:3;}',
'.pc-card.ring .pc-card-ring{animation:pcring .6s ease-out;}',
'@keyframes pcring{0%{opacity:.95;transform:scale(.4);}100%{opacity:0;transform:scale(4.2);}}',
'.pc-card.is-sel{--tam-lift:-14px;}',
'.pc-card.is-sel .pc-card-lab{box-shadow:inset 0 0 0 2px #fff,0 0 0 2px #ffd666;}',
'.pc-card.is-cur:after{content:"使用中";position:absolute;right:-4px;top:-8px;background:#ff7f9f;color:#fff;font-size:8px;font-weight:900;letter-spacing:.1em;padding:2px 5px;border-radius:6px;box-shadow:0 2px 0 rgba(0,0,0,.18);z-index:4;}',
'.pc-shelf{position:absolute;left:0;right:0;bottom:0;height:300px;z-index:7;transform:translateY(108%);transition:transform .55s cubic-bezier(.2,.9,.25,1);pointer-events:none;}',
'.pc-shelf.open{transform:none;pointer-events:auto;}',
'.pc-shelf-bg{position:absolute;left:0;right:0;bottom:0;top:40px;background:linear-gradient(180deg,rgba(255,255,255,.0),rgba(255,255,255,.7) 22%,#fff 100%);border-radius:26px 26px 0 0;box-shadow:0 -10px 30px rgba(120,90,150,.14);}',
'.pc-shelf-bg:before{content:"";position:absolute;left:50%;top:8px;width:42px;height:4px;margin-left:-21px;border-radius:2px;background:#e3d9ee;}',
'.pc-cap{position:absolute;left:18px;right:18px;top:54px;height:50px;display:flex;align-items:center;gap:10px;}',
'.pc-cap-t{flex:1;min-width:0;}',
'.pc-cap-n{font-size:15px;font-weight:900;letter-spacing:.08em;color:#5a4670;}',
'.pc-cap-d{font-size:11px;line-height:1.45;color:#8a7aa0;margin-top:2px;max-height:32px;overflow:hidden;}',
'.pc-ins{flex:none;height:40px;min-width:88px;white-space:nowrap;padding:0 16px;border-radius:20px;background:linear-gradient(180deg,#ff9bb5,#ff6f91);color:#fff;font-size:13px;font-weight:900;letter-spacing:.12em;box-shadow:0 4px 0 #d9507a,0 8px 14px rgba(255,111,145,.35);transition:transform .1s,box-shadow .1s,opacity .25s;display:flex;align-items:center;justify-content:center;}',
'.pc-ins:active{transform:translateY(3px);box-shadow:0 1px 0 #d9507a;}',
'.pc-ins[data-off]{opacity:0;pointer-events:none;}',
'.pc-strip{position:absolute;left:0;right:0;bottom:0;height:190px;display:flex;align-items:flex-end;gap:14px;padding:0 calc(50% - 42px) 14px;overflow-x:auto;overflow-y:visible;scroll-snap-type:x mandatory;scrollbar-width:none;-webkit-overflow-scrolling:touch;mask-image:linear-gradient(90deg,transparent 0,#000 12%,#000 88%,transparent 100%);}',
'.pc-strip::-webkit-scrollbar{display:none;}',
'.pc-strip .pc-card{scroll-snap-align:center;}',
'.pc-strip.leaving .pc-card:not(.is-fly){opacity:0;--tam-lift:40px;transition:transform .4s ease-in,opacity .3s;}',
'.pc-hint{position:absolute;left:0;right:0;top:112px;text-align:center;font-size:10px;font-weight:800;letter-spacing:.18em;color:#b9a9cc;pointer-events:none;}',
'.pc-fly{position:absolute;inset:0;z-index:12;pointer-events:none;}',
'.pc-fly .pc-card{position:absolute;left:0;top:0;transform-origin:0 0;transition:none;}',
'.pc-boot{position:absolute;inset:0;pointer-events:none;z-index:6;display:none;}',
'.pc-boot b{position:absolute;left:0;right:0;height:50%;background:#0d0a14;}',
'.pc-boot b.t{top:0;}.pc-boot b.b{bottom:0;}',
'.pc-boot i{position:absolute;left:0;right:0;top:50%;height:2px;margin-top:-1px;background:#fff;box-shadow:0 0 12px 2px #fff;opacity:0;}',
'.pc-boot-t{position:absolute;left:0;right:0;top:50%;margin-top:-34px;text-align:center;font-size:12px;font-weight:700;letter-spacing:.14em;color:#fff;text-shadow:0 1px 4px rgba(0,0,0,.5);}',
'.pc-boot-bar{position:absolute;left:50%;top:50%;width:120px;height:2px;margin:-14px 0 0 -60px;background:rgba(255,255,255,.25);border-radius:1px;overflow:hidden;}',
'.pc-boot-bar i{position:absolute;left:0;top:0;width:100%;height:100%;margin:0;background:#ffd666;box-shadow:none;transform:scaleX(0);transform-origin:left center;opacity:1;}',
'.pc-strip-drag{position:absolute;left:50%;top:120px;transform:translateX(-50%);z-index:8;padding:3px 10px;border-radius:10px;background:rgba(255,255,255,.88);box-shadow:0 2px 8px rgba(120,90,150,.18);font-size:10px;font-weight:800;letter-spacing:.12em;color:#8a7aa0;pointer-events:none;white-space:nowrap;transition:opacity .4s;}',
/* 以下三条是我们自己的（他的 CSS 里没有）：遮罩、标题栏 ‹ 钮、开架类名 */
'.pc-mask{position:absolute;inset:0;z-index:6;background:rgba(60,45,90,.28);}',
'.pc-cap-back{flex:none;width:36px;height:36px;border-radius:50%;background:#fff;box-shadow:0 2px 0 rgba(120,90,150,.18),0 6px 14px rgba(120,90,150,.14);display:flex;align-items:center;justify-content:center;font-size:22px;line-height:1;color:#6a5280;}',
'.pc-cap-back:active{transform:scale(.92);}',
'@media (prefers-reduced-motion:reduce){.pc-shelf,.pc-shelf *,.pc-fly,.pc-fly *,.pc-boot,.pc-boot *{animation-duration:.001s !important;transition-duration:.001s !important;}.pc-card{--tam-scale:1 !important;}}'
].join('\n');

function ensureCss() {
  if (document.getElementById('tamcart-style')) return;
  var s = document.createElement('style');
  s.id = 'tamcart-style';
  s.textContent = CSS_TEXT;
  document.head.appendChild(s);
}

/* ── 状态 ── */
var _win = null, _root = null;
var _mode = 'closed'; /* closed | shelf */
var _busy = false, _houseOpen = false;
var _selId = null, _popId = null;
var _mask = null, _shelf = null, _strip = null, _fly = null;
var _capN = null, _capD = null, _insBtn = null, _hint = null;
var _gen = 0;
var _savedOverflow = null;
/* 卡带居中缩放（GAME BOYANG 视频 §2.2）：每张卡中心距的缓存（开架时算一次，
   resize 时重算，滚动循环里只读缓存、不读 offsetLeft）；_programmaticScroll
   挡开架那次程序化 scrollTo 触发的选卡；_draggedOnce 是内存标志（不持久化）。 */
var _cardCenters = [];
var _programmaticScroll = false;
var _draggedOnce = false;
var _scaleRaf = 0, _scrollEndT = 0, _settledAt = 0;
var _dragEl = null;
var _resizeBound = false;

/* ── 读数：只走现有接口 ── */
function marketList() {
  try { if (window.GroupPET && GroupPET.MARKET) return GroupPET.MARKET.slice(); } catch (e) {}
  return [];
}
function petById(id) {
  var l = marketList();
  for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i];
  return l[0] || null;
}
function curMarketId() {
  try {
    if (window.GroupPET && GroupPET.currentModel) {
      var cur = GroupPET.currentModel();
      if (cur === 'default') cur = 'cat';
      var l = marketList();
      for (var i = 0; i < l.length; i++) if (l[i].id === cur || l[i].skin === cur) return l[i].id;
      return cur;
    }
  } catch (e) {}
  return 'cat';
}
function petDisplayName(m) {
  try { if (m && window.GroupPET && GroupPET.petDisplayName) return GroupPET.petDisplayName(m.skin) || m.name; } catch (e) {}
  return (m && m.name) || '';
}
/* 标签渐变三色：以壳色为种子（他的 mix 公式）；js/07 paintCartridge 也用这组值。 */
function cardVars(shell) {
  var s = shell || '#E8A04C';
  return { cc: mix(s, '#ffffff', 0.18), cl: mix(s, '#ffffff', 0.72), cd: mix(s, '#3a2a5a', 0.42) };
}
function mountRoot(el) {
  if (!el) return _root;
  if (el.classList && el.classList.contains('gd-root')) return el;
  if (el.querySelector) { var r = el.querySelector('.gd-root'); if (r) return r; }
  if (el.closest) { var c = el.closest('.gd-root'); if (c) return c; }
  return el;
}
function sfx(name) {
  try { if (window.PetSfx && PetSfx[name]) PetSfx[name](); } catch (e) {}
}

/* ── 卡片 ── */
function faceHTML(m) {
  if (!m) return '';
  if (m.img) return '<img class="pc-card-pet" src="' + esc(m.img) + '" alt="" style="width:56px;height:56px;object-fit:contain;">';
  if (m.frame) return '<canvas class="pc-card-pet" data-tamcart-face="' + esc(m.id) + '" width="14" height="14" style="width:56px;height:56px;"></canvas>';
  return '';
}
function cardHTML(m) {
  /* 壳色种子：与 js/07 CART_SHELL 同一张表（js/07 的拿不到，这里照抄一份，
     改壳色要两边一起改，值一字不改）。 */
  var SHELLS = { 'cat': '#E8A04C', 'pet-claude': '#DB9678', 'pet-chatgpt': '#2b2b30', 'pet-muse': '#F3E6C8', 'pet-wumi': '#ffffff', 'pet-jiejieli': '#E09A58', 'pet-jinzi': '#D9A441' };
  var shell = SHELLS[m.id] || '#E8A04C';
  var v = cardVars(shell);
  var pins = ''; for (var i = 0; i < 8; i++) pins += '<i></i>';
  return '<div class="pc-card" data-id="' + esc(m.id) + '" style="--cc:' + v.cc + ';--cl:' + v.cl + ';--cd:' + v.cd + '">' +
    '<div class="pc-card-sh"><div class="pc-card-pl"></div></div>' +
    '<div class="pc-card-lab"><div class="pc-card-art"></div><div class="pc-card-hole"></div><div class="pc-card-name">' + esc(petDisplayName(m)) + '</div></div>' +
    '<div class="pc-card-grip"></div><div class="pc-card-pins">' + pins + '</div>' +
    faceHTML(m) +
    '<div class="pc-card-ring"></div></div>';
}
/* canvas 脸画进活 canvas（与 js/07 _cartFace 同一个坑：canvas 不能走 outerHTML
   序列化，克隆出来的 canvas 是空白的，插进 DOM 后必须重画）。 */
function paintFaces(scope) {
  try {
    if (!window.GroupPET || !GroupPET.previewInto || !scope || !scope.querySelectorAll) return;
    var cvs = scope.querySelectorAll('canvas[data-tamcart-face]');
    for (var i = 0; i < cvs.length; i++) GroupPET.previewInto(cvs[i], cvs[i].getAttribute('data-tamcart-face'));
  } catch (e) {}
}

/* ── 卡架 ── */
function buildStrip() {
  var list = marketList();
  _strip.innerHTML = list.map(cardHTML).join('');
  var cur = curMarketId();
  var cards = _strip.querySelectorAll('.pc-card');
  for (var i = 0; i < cards.length; i++) {
    if (cards[i].getAttribute('data-id') === cur) cards[i].classList.add('is-cur');
  }
  paintFaces(_strip);
  cacheCardCenters();
  applyScales();
}
function cacheCardCenters() {
  _cardCenters = [];
  if (!_strip) return;
  var cards = _strip.querySelectorAll('.pc-card');
  for (var i = 0; i < cards.length; i++) {
    _cardCenters.push({ el: cards[i], c: cards[i].offsetLeft + CARD_W / 2 });
  }
}
/* 居中缩放：按卡中心离 strip 中心的距离分三档（视频目测：居中约比两侧大 1.3 倍，
   卡带只有 7 张，档位差收敛到 1.06/0.92/0.8）。只写 --tam-scale 和 filter，
   transform 的上浮/沉下各管自己的 --tam-lift 变量，互不覆盖（见 .pc-card 规则）。 */
function applyScales() {
  _scaleRaf = 0;
  if (!_strip || !_strip.isConnected) return;
  if (_strip.classList.contains('leaving')) return;
  var center = _strip.scrollLeft + _strip.clientWidth / 2;
  for (var i = 0; i < _cardCenters.length; i++) {
    var it = _cardCenters[i];
    if (!it.el.isConnected) continue;
    var d = Math.abs(it.c - center);
    var s = 1.06, b = 1;
    if (d > 160) { s = 0.8; b = 0.55; }
    else if (d > 60) { s = 0.92; b = 0.75; }
    it.el.style.setProperty('--tam-scale', s);
    it.el.style.filter = (b === 1) ? '' : 'brightness(' + b + ')';
  }
}
function onScrollSettled() {
  var now = Date.now();
  if (now - _settledAt < 150) return;
  _settledAt = now;
  if (_mode !== 'shelf' || !_strip) return;
  if (_strip.classList.contains('leaving')) return;
  if (_programmaticScroll) { _programmaticScroll = false; return; }
  var center = _strip.scrollLeft + _strip.clientWidth / 2;
  var best = null, bd = Infinity;
  for (var i = 0; i < _cardCenters.length; i++) {
    var d = Math.abs(_cardCenters[i].c - center);
    if (d < bd) { bd = d; best = _cardCenters[i]; }
  }
  if (best && best.el.isConnected) {
    var id = best.el.getAttribute('data-id');
    if (id && id !== _selId) selectCard(id);
  }
}
function setIns(on) {
  if (!_insBtn) return;
  if (on) _insBtn.removeAttribute('data-off');
  else _insBtn.setAttribute('data-off', '1');
}
function setCaption() {
  if (!_capN || !_capD) return;
  if (!_selId) {
    _capN.textContent = '挑一张卡带';
    _capD.textContent = '点一下选中，长按让桌宠跳出来看看。';
    setIns(false);
    if (_hint) _hint.style.opacity = 1;
    return;
  }
  var m = petById(_selId);
  _capN.textContent = petDisplayName(m);
  _capD.textContent = (m && m.note) || '';
  setIns(true);
  if (_hint) _hint.style.opacity = 0;
}
function selectCard(id) {
  _selId = id;
  if (!_strip) return;
  var cards = _strip.querySelectorAll('.pc-card');
  for (var i = 0; i < cards.length; i++) {
    cards[i].classList.toggle('is-sel', cards[i].getAttribute('data-id') === id);
  }
  setCaption();
}
function popCard(id) {
  _popId = id;
  selectCard(id);
  if (!_strip) return;
  var cards = _strip.querySelectorAll('.pc-card');
  for (var i = 0; i < cards.length; i++) {
    var on = cards[i].getAttribute('data-id') === id;
    cards[i].classList.toggle('is-pop', on);
    if (on) { cards[i].classList.remove('ring'); void cards[i].offsetWidth; cards[i].classList.add('ring'); }
  }
  sfx('pop');
  try { if (navigator.vibrate) navigator.vibrate(14); } catch (e) {}
}
function bindStrip() {
  if (!_strip) return;
  var timer = 0, down = null, fired = false;
  _strip.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  _strip.addEventListener('pointerdown', function (e) {
    var c = e.target.closest && e.target.closest('.pc-card');
    if (!c || _busy) return;
    down = { id: c.getAttribute('data-id'), x: e.clientX, y: e.clientY };
    fired = false;
    clearTimeout(timer);
    timer = setTimeout(function () { if (down) { fired = true; popCard(down.id); } }, 420);
  });
  _strip.addEventListener('pointermove', function (e) {
    if (down && Math.abs(e.clientX - down.x) + Math.abs(e.clientY - down.y) > 10) { clearTimeout(timer); down = null; }
  });
  function up() {
    clearTimeout(timer);
    if (down && !fired) {
      var id = down.id;
      if (_selId === id) {
        /* 点已选中的卡 = 插入（触屏版 ▶ Play，和视频“点居中的卡进整页”同一个
           手势；旧的“轻跳一下”不保留，pop 里已有更强的跳）。 */
        insertSelected();
      } else {
        if (_popId && _popId !== id) {
          _popId = null;
          var pops = _strip.querySelectorAll('.is-pop');
          for (var i = 0; i < pops.length; i++) pops[i].classList.remove('is-pop');
        }
        selectCard(id);
        sfx('tap');
      }
    }
    down = null;
  }
  _strip.addEventListener('pointerup', up);
  _strip.addEventListener('pointercancel', function () { clearTimeout(timer); down = null; });
  /* 居中缩放 + 松手居中选卡（GAME BOYANG 视频 §2.2）：scroll 只写合成层属性，
     rAF 节流；scrollend 停稳后取离中心最近的卡选中（无 scrollend 的旧 WebView
     用 120ms 防抖 scroll 收尾，两处共用 onScrollSettled，150ms 内只跑一次）。 */
  _strip.addEventListener('scroll', function () {
    if (_mode !== 'shelf') return;
    if (!_programmaticScroll && !_draggedOnce) {
      _draggedOnce = true;
      if (_dragEl) _dragEl.style.opacity = '0';
    }
    if (!_scaleRaf) _scaleRaf = requestAnimationFrame(applyScales);
    clearTimeout(_scrollEndT);
    _scrollEndT = setTimeout(onScrollSettled, 120);
  }, { passive: true });
  if ('onscrollend' in window) _strip.addEventListener('scrollend', onScrollSettled);
  if (!_resizeBound) {
    _resizeBound = true;
    window.addEventListener('resize', function () { if (_mode === 'shelf') { cacheCardCenters(); applyScales(); } });
  }
  applyScales();
}
function _teardown() {
  _gen++;
  try { if (_mask && _mask.parentNode) _mask.parentNode.removeChild(_mask); } catch (e) {}
  try { if (_shelf && _shelf.parentNode) _shelf.parentNode.removeChild(_shelf); } catch (e) {}
  try { if (_fly && _fly.parentNode) _fly.parentNode.removeChild(_fly); } catch (e) {}
  _mask = _shelf = _strip = _fly = null;
  _capN = _capD = _insBtn = _hint = null;
  _dragEl = null;
  _cardCenters = [];
}
function _syncStale(root) {
  if (_root && _root !== root) {
    _mode = 'closed'; _busy = false; _houseOpen = false;
    _selId = null; _popId = null;
    _root = null; _win = null;
  }
  if (_shelf && !_shelf.isConnected) {
    _mode = 'closed'; _selId = null; _popId = null;
    _mask = _shelf = _strip = _fly = null;
    _capN = _capD = _insBtn = _hint = null;
  }
}
function openShelf(win) {
  try {
    if (_busy || _houseOpen) return false;
    var root = mountRoot(win || _win);
    if (!root) return false;
    _syncStale(root);
    if (_mode === 'shelf') return true;
    _win = win || _win;
    _root = root;
    ensureCss();
    _teardown();
    _mode = 'shelf'; _selId = null; _popId = null;
    try { if (root.scrollTop) root.scrollTop = 0; } catch (e) {}
    _mask = document.createElement('div');
    _mask.className = 'pc-mask';
    _mask.addEventListener('click', function () { closeShelf(); });
    _shelf = document.createElement('div');
    _shelf.className = 'pc-shelf';
    _shelf.innerHTML = '<div class="pc-shelf-bg"></div>' +
      '<div class="pc-cap"><div class="pc-cap-back" role="button" tabindex="0" aria-label="关闭">‹</div>' +
      '<div class="pc-cap-t"><div class="pc-cap-n"></div><div class="pc-cap-d"></div></div>' +
      '<div class="pc-ins" role="button" tabindex="0" data-off="1">插入</div></div>' +
      '<div class="pc-hint"></div><div class="pc-strip-drag">↔ 左右拖动</div><div class="pc-strip"></div>';
    _fly = document.createElement('div');
    _fly.className = 'pc-fly';
    root.appendChild(_mask);
    root.appendChild(_shelf);
    root.appendChild(_fly);
    _strip = _shelf.querySelector('.pc-strip');
    _capN = _shelf.querySelector('.pc-cap-n');
    _capD = _shelf.querySelector('.pc-cap-d');
    _insBtn = _shelf.querySelector('.pc-ins');
    _hint = _shelf.querySelector('.pc-hint');
    _dragEl = _shelf.querySelector('.pc-strip-drag');
    /* 拖动提示：没拖过才显示，拖过一次就不再出现（内存标志，不持久化）。 */
    if (_draggedOnce && _dragEl) _dragEl.style.opacity = '0';
    var back = _shelf.querySelector('.pc-cap-back');
    if (back) back.addEventListener('click', function () { closeShelf(); });
    if (_insBtn) _insBtn.addEventListener('click', function () { insertSelected(); });
    bindStrip();
    buildStrip();
    /* 开架默认选中正在用的那张卡（不是 null：null 选不中任何卡，插入钮也没目标）。 */
    selectCard(curMarketId());
    /* 开架后当前卡滚到可见（他的 openShelf 做法：300ms 后 scrollTo）。 */
    setTimeout(function () {
      try {
        if (_mode !== 'shelf' || !_strip) return;
        var c = _strip.querySelector('.is-cur');
        if (!c) return;
        /* 居中目标直接算（卡中心 − 半个 strip 宽），不用 offsetLeft-90 的近似；
           目标就是当前位置时不滚、也不置标志——否则一次没动的 scrollTo 会把
           _programmaticScroll 留下，吃掉用户接下来第一次拖动的选卡。 */
        var target = Math.max(0, c.offsetLeft + CARD_W / 2 - _strip.clientWidth / 2);
        if (target !== _strip.scrollLeft) { _programmaticScroll = true; _strip.scrollTo({ left: target, behavior: 'smooth' }); }
      } catch (e) {}
    }, 300);
    void _shelf.offsetWidth;
    _shelf.classList.add('open');
    sfx('tap');
    return true;
  } catch (e) { return false; }
}
function closeShelf() {
  try {
    if (_mode !== 'shelf') return false;
    _mode = 'closed'; _selId = null; _popId = null;
    var g = _gen;
    if (_mask) { try { _mask.parentNode.removeChild(_mask); } catch (e) {} _mask = null; }
    if (_shelf) {
      _shelf.classList.remove('open');
      var shelf = _shelf, fly = _fly;
      setTimeout(function () {
        if (g !== _gen) return;
        try { if (shelf && shelf.parentNode) shelf.parentNode.removeChild(shelf); } catch (e) {}
        try { if (fly && fly.parentNode) fly.parentNode.removeChild(fly); } catch (e) {}
        if (_shelf === shelf) { _shelf = null; _strip = null; _capN = null; _capD = null; _insBtn = null; _hint = null; _dragEl = null; }
        if (_fly === fly) _fly = null;
      }, 600);
    }
    return true;
  } catch (e) { return false; }
}
function insertSelected() {
  if (_busy || _mode !== 'shelf' || !_selId) return;
  var id = _selId;
  if (id === curMarketId()) {
    /* 选中的就是正在用的那张：不用换，直接合上架子。 */
    sfx('tap');
    closeShelf();
    return;
  }
  _busy = true;
  /* 领养链在 js/07（GroupD.catosAdoptFromShelf）：屏幕淡出 → 滑出旧卡 → 飞新卡进槽 →
     adopt → 刷新 → 新卡滑入 → 屏幕淡入 → 气泡 + boot。飞行动画在链里跑。
     注意：js/07 的 GD 是它顶层 IIFE 里的局部变量，对外出口是 window.GroupD，
     裸写 GD 拿到的是另一个对象（或 undefined），链会静默不跑——这是之前
     smoke 里插入没反应的根因。 */
  try {
    if (window.GroupD && GroupD.catosAdoptFromShelf) GroupD.catosAdoptFromShelf(_win, id);
  } catch (e) {}
  setTimeout(function () { _busy = false; }, 2500);
}

/* ── 飞入动画（他的 insertSelected 前半段，落点与裁切按我们底部卡槽重算） ──
 * 他的槽在机顶、clip 从下方裁；我们的槽在机底、卡片从下方滑进机身、只露底部
 * 26px 名条，所以 clip 从上方裁：clipTop =（机身底边 − 卡片终点顶边）/ 缩放。
 * 飞完合上架子，再 resolve，链路继续 adopt。 */
function flyToSlot(id, win) {
  return new Promise(function (resolve) {
    var done = function () { _busy = false; resolve(); };
    try {
      var root = mountRoot(win || _win);
      var strip = root && root.querySelector('.pc-strip');
      var cardEl = strip && strip.querySelector('.pc-card[data-id="' + id + '"]');
      var slotEl = root && root.querySelector('#gd-tam-slot');
      var devEl = root && root.querySelector('#gd-tam-device');
      var fly = root && root.querySelector('.pc-fly');
      if (!cardEl || !slotEl || !devEl || !strip || !fly) { done(); return; }
      var rr = root.getBoundingClientRect(), cr = cardEl.getBoundingClientRect();
      var slotR = slotEl.getBoundingClientRect(), devR = devEl.getBoundingClientRect();
      var sx = cr.left - rr.left, sy = cr.top - rr.top;
      var slotTop = slotR.top - rr.top, slotCx = slotR.left + slotR.width / 2 - rr.left;
      var devBottom = devR.bottom - rr.top;
      var fl = slotCx - SLOT_W / 2, ft = slotTop + SLOT_REST_Y;
      var clipTop = Math.max(0, Math.round((devBottom - ft) / SLOT_SCALE));
      var ht = ft + 30;
      cardEl.classList.remove('is-pop');
      strip.classList.add('leaving');
      cardEl.classList.add('is-fly');
      var clone = cardEl.cloneNode(true);
      clone.classList.remove('is-sel', 'is-pop', 'is-fly', 'ring');
      clone.style.transform = '';
      clone.style.visibility = '';
      fly.appendChild(clone);
      paintFaces(clone);
      cardEl.style.visibility = 'hidden';
      sfx('tap');
      function T(x, y, s) { return 'translate(' + x + 'px,' + y + 'px) scale(' + s + ')'; }
      animate(clone, [
        { transform: T(sx, sy, 1) },
        { transform: T(sx, sy - 46, 1.12), offset: 0.3 },
        { transform: T(fl, ht, SLOT_SCALE) }
      ], { duration: 680, easing: 'cubic-bezier(.3,.9,.35,1)', fill: 'forwards' }).finished.then(function () {
        sfx('click');
        return animate(clone, [
          { transform: T(fl, ht, SLOT_SCALE), clipPath: 'inset(0px 0 0 0)' },
          { transform: T(fl, ft, SLOT_SCALE), clipPath: 'inset(' + clipTop + 'px 0 0 0)' }
        ], { duration: 560, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' }).finished;
      }).then(function () {
        try { clone.remove(); } catch (e) {}
        closeShelf();
        done();
      }, done);
    } catch (e) { done(); }
  });
}

/* ── 开机擦除视觉（他的 bootScreen，音效不取，cartridge() 的 chime 已盖住这个时刻） ── */
function boot(win) {
  try {
    var root = mountRoot(win || _win);
    var scr = root && root.querySelector('#gd-tam-screen');
    if (!scr) return false;
    var old = scr.querySelector('.pc-boot');
    if (old) old.remove();
    var b = document.createElement('div');
    b.className = 'pc-boot';
    /* 开机这一拍补名字 + 进度（GAME BOYANG 视频 f_014：屏幕亮起显示标题 + 进度）：
       名字取当前宠（adopt 已跑完，就是新宠），进度线 0→100% 走 380ms，和白线
       上下拉开同一个时长，不另设时间。 */
    var bootName = '';
    try { if (window.GroupPET && GroupPET.petDisplayName) bootName = GroupPET.petDisplayName() || ''; } catch (e) {}
    b.innerHTML = '<b class="t"></b><b class="b"></b><i></i>'
      + '<div class="pc-boot-t">正在唤醒 / ' + esc(bootName) + '</div>'
      + '<div class="pc-boot-bar"><i></i></div>';
    scr.appendChild(b);
    b.style.display = 'block';
    var t = b.querySelector('.t'), bb = b.querySelector('.b'), li = b.querySelector('i');
    var bt = b.querySelector('.pc-boot-t'), bar = b.querySelector('.pc-boot-bar'), bari = b.querySelector('.pc-boot-bar i');
    animate(li, [{ opacity: 0, transform: 'scaleX(0)' }, { opacity: 1, transform: 'scaleX(1)' }], { duration: 200, fill: 'forwards' }).finished.then(function () {
      animate(t, [{ transform: 'translateY(0)' }, { transform: 'translateY(-101%)' }], { duration: 380, easing: 'cubic-bezier(.6,0,.3,1)', fill: 'forwards' });
      animate(bb, [{ transform: 'translateY(0)' }, { transform: 'translateY(101%)' }], { duration: 380, easing: 'cubic-bezier(.6,0,.3,1)', fill: 'forwards' });
      if (bari) animate(bari, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 380, fill: 'forwards' });
      if (bt) animate(bt, [{ opacity: 1 }, { opacity: 0 }], { duration: 380, fill: 'forwards' });
      if (bar) animate(bar, [{ opacity: 1 }, { opacity: 0 }], { duration: 380, fill: 'forwards' });
      return animate(li, [{ opacity: 1 }, { opacity: 0 }], { duration: 380, fill: 'forwards' }).finished;
    }).then(function () { try { b.remove(); } catch (e) {} }, function () { try { b.remove(); } catch (e) {} });
    return true;
  } catch (e) { return false; }
}

/* ── 小家缩放过渡（只取过渡壳；内容仍走 PetHomeBook.open，调用本身不动） ──
 * 几何按 #gd-tam-screen 的实测矩形重算，不用他的 SCREEN_C 常量。 */
function zoomToHouse(win) {
  try {
    if (_busy || _houseOpen) return false;
    var root = mountRoot(win || _win);
    var wrap = root && root.querySelector('#gd-tam-wrap');
    var scr = root && root.querySelector('#gd-tam-screen');
    if (!wrap || !scr || !window.PetHomeBook || !PetHomeBook.open) return false;
    _busy = true; _houseOpen = true;
    var rr = root.getBoundingClientRect(), sr = scr.getBoundingClientRect(), wr = wrap.getBoundingClientRect();
    var K = Math.max(rr.width / sr.width, rr.height / sr.height) * 1.04;
    var scx = sr.left + sr.width / 2 - rr.left, scy = sr.top + sr.height / 2 - rr.top;
    var ox = wr.left - rr.left, oy = wr.top - rr.top;
    var tx = (rr.width / 2 - ox) - K * (scx - ox), ty = (rr.height / 2 - oy) - K * (scy - oy);
    var from = 'translate(0px,0px) scale(1)';
    var to = 'translate(' + tx + 'px,' + ty + 'px) scale(' + K + ')';
    /* 缩放期间锁住根滚动条：放大后的机身会撑出滚动区，滚条闪一下很难看。 */
    try { _savedOverflow = root.style.overflow; root.style.overflow = 'hidden'; } catch (e) {}
    wrap.style.transformOrigin = '0 0';
    sfx('tap');
    var za = animate(wrap, [{ transform: from }, { transform: to }], { duration: 680, easing: 'cubic-bezier(.65,0,.25,1)', fill: 'forwards' });
    za.finished.then(function () {
      var used = false;
      try { used = !!PetHomeBook.open({ device: wrap, screen: scr }); } catch (e) { used = false; }
      if (!used) { zoomBack(wrap, from, to, root); return; }
      var n = 0;
      var iv = setInterval(function () {
        n++;
        if (!document.querySelector('.phb-overlay') || n > 7200) { clearInterval(iv); zoomBack(wrap, from, to, root); }
      }, 250);
    }, function () { zoomBack(wrap, from, to, root); });
    return true;
  } catch (e) { _busy = false; _houseOpen = false; return false; }
}
function zoomBack(wrap, from, to, root) {
  try {
    if (!wrap || !wrap.isConnected) {
      _busy = false; _houseOpen = false;
      try { if (root) root.style.overflow = _savedOverflow || ''; } catch (e) {}
      return;
    }
    animate(wrap, [{ transform: to }, { transform: from }], { duration: 560, easing: 'cubic-bezier(.3,0,.2,1)' }).finished.then(function () {
      try { wrap.style.transform = ''; wrap.style.transformOrigin = ''; } catch (e) {}
      try { if (root) root.style.overflow = _savedOverflow || ''; } catch (e) {}
      _busy = false; _houseOpen = false;
    }, function () {
      try { wrap.style.transform = ''; wrap.style.transformOrigin = ''; } catch (e) {}
      try { if (root) root.style.overflow = _savedOverflow || ''; } catch (e) {}
      _busy = false; _houseOpen = false;
    });
  } catch (e) { _busy = false; _houseOpen = false; }
}

/* 自注 CSS：模块加载时注一次（#tamcart-style 守卫防重复）。js/07 的
   _slotIsPc() 靠这个 style 元素判断 TamCart 是否可用——不注它，卡带槽
   回落旧卡片、卡架打不开。 */
ensureCss();

window.TamCart = {
  openShelf: openShelf,
  closeShelf: closeShelf,
  flyToSlot: flyToSlot,
  boot: boot,
  zoomToHouse: zoomToHouse,
  cardVars: cardVars,
  SLOT_SCALE: SLOT_SCALE,
  SLOT_REST_Y: SLOT_REST_Y,
  _test: {
    state: function () { return { mode: _mode, busy: _busy, houseOpen: _houseOpen, selId: _selId, popId: _popId }; },
    selectCard: selectCard,
    popCard: popCard
  }
};
})();
