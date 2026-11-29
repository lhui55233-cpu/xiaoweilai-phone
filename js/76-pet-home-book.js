/* js/76-pet-home-book.js — 折纸公寓书：封面 + 清晨卧室（wave 2 步骤 5）
 * 设计简报 ~/workspace/your_files/pet-market-tamagotchi-design.md §4（只做封面 +
 * 卧室；厨房/浴室/阳台、彩蛋、配乐、polish 都不在本波）。
 * IIFE，只暴露一个 window.PetHomeBook；内部 CSS 选择器用 phb- 前缀。
 * Three.js 复用 GroupPET.ensureThree(false)（懒加载 CDN three@0.128.0，15s 超时；
 * 离线/超时 = 诚实报“没联网，书打不开”，不假装 3D）。不引入新依赖，不导外部模型。
 * 折叠数学复用两套现成的纯函数，不写第三套（只借数学，不借它们的 stage/管线）：
 *  · 卷曲：window.RealFlip（js/00:21151）：curlBend / curlRadius / droop /
 *    foldTiltDeg / easeSineInOut / hermiteRelease / COMMIT_P / FLING_V / flipMs；
 *  · 立体折叠：GroupPET.fold（js/58 §4）：pageAngles / pageRotations / floorApex。
 * 相机：OrthographicCamera，固定等距 3/4 视角，全程静止；拖动只翻页，不转视角。
 * 封面标题 = [猫名]的公寓（共享猫 name，打开书时现读）；书里画的永远是当前领养
 * 的那只宠物（打开书时按 GroupPET.currentModel() 取 MARKET 项，图片皮肤用图、
 * 像素皮肤用 FIX2 idle 帧画 CanvasTexture、抠图皮肤用 localStorage data-URL）。
 * 房间状态默认按宠物分（localStorage phb_page_<skinId> = cover | bedroom）。
 * 封面命名歧义（已向 TINA 标记）：简报 §4 写的是猫名（阿橘的公寓）；如果要改成
 * 市场物种名（五条猫猫的公寓），只改 _coverTitle() 一行。
 * 家具全部是立在地面上的平面纸卡（简报 §4.4 第三折）：只有房间完全打开时才立
 * 起来，合上就躺平；墙、窗、书架、画都画进墙面 Canvas 纹理里（水彩纸纹生成器）。
 * 减 motion：翻页/放大改瞬切，环境动画（呼吸）静止。退出时清 rAF、清纹理、清
 * renderer。音效：翻页走 PetSfx.pageFlip()，点宠物走 PetSfx.poke()（均守卫；
 * 配乐 bookMusic/bookStop 是后面的步骤，PetSfx 里还没有，本波不调）。 */
(function () {
'use strict';

/* ── 常量：配色全部取自视频 4 实测近似值（简报 §4.3 房间表） ── */
var W = 1.15, D = 1.15, H = 0.9; /* 一页宽 / 进深 / 墙高（世界单位） */
var BED = {
  wallL: '#C59990', wallR: '#CFAC98', floor: '#CB9E77', rug: '#CD8887',
  blanket: '#9B8494', curtain: '#AF6C73', sky: '#D1D5C5', sun: '#FDDFC5',
  cream: '#F7EEDC', spine: '#8E3B4D', ink: '#2B2B33', dot: '#A33B4A',
  wood: '#8A6A4F', woodLight: '#A97E55', terra: '#B07A5A', leaf: '#7A9A6A'
};
var FAN_COLORS = ['#7A6AA8', '#8BA391', '#E8C86A', '#D08A9A'];
var TINT = { cover: '#E9E5DF', room: '#D8D2C8' };
var FLIP_MS = 850, COMMIT_P = 0.35, FLING_V = 0.4, TAP_PX = 8;

/* ── 状态 ── */
var _open = false, _busy = false, _reduced = false, _disposed = false;
var _overlay = null, _stage = null, _headCover = null, _headRoom = null, _hint = null, _loadBox = null, _diaryBtn = null, _diaryPanel = null;
var _renderer = null, _scene = null, _camera = null, _three = null;
var _raf = 0, _loopOn = false, _resizeHandler = null;
var _pet = null;                 /* { skin, id, name, frame, img } */
var _page = 'cover';             /* 'cover' | 'bedroom' */
var _p = 0;                      /* 翻页进度：0 = 封面合着，1 = 卧室全开 */
var _grabH = 0.5;                /* 拖拽抓点高度（0 顶 ~ 1 底），喂 foldTiltDeg */
var _flipAnim = null;            /* { from, to, v0, t0 } */
var _stretch = null;             /* { t0 } 宠物伸懒腰进行中 */
var _petAsleep = true;           /* 卧室里宠物默认睡着（纸卡躺平在地毯上） */
var _zoom = null;                /* { wrap, placeholder, appWin, overlay, loadBox, done } */
var _threeDone = false, _zoomDone = false, _cutDone = false;
var _textures = [], _geoms = [], _mats = [];
var _pose = {};                  /* 场景节点引用 */
var _raycaster = null, _pointer = null;

/* ── 小工具 ── */
function clamp01(x) { return Math.max(0, Math.min(1, x)); }
function lerp(a, b, t) { return a + (b - a) * t; }
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function rm() { try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } }
function rf() { try { return window.RealFlip || null; } catch (e) { return null; } }
function fold() { try { return (window.GroupPET && GroupPET.fold) || null; } catch (e) { return null; } }
function easeIO(t) { var R = rf(); if (R && R.easeSineInOut) return R.easeSineInOut(t); t = clamp01(t); return 0.5 - 0.5 * Math.cos(Math.PI * t); }
function curlBend(p) { var R = rf(); if (R && R.curlBend) return R.curlBend(p); return Math.sin(Math.PI * clamp01(p)); }
function _catName() {
  try { if (window.GroupW && GroupW.catLoad) { var c = GroupW.catLoad(); if (c && c.name) return c.name; } } catch (e) {}
  return '阿橘';
}
function _currentPet() {
  var skin = 'cat';
  try { if (window.GroupPET && GroupPET.currentModel) skin = GroupPET.currentModel() || 'cat'; } catch (e) {}
  if (skin === 'default') skin = 'cat';
  var m = null;
  try { (GroupPET.MARKET || []).forEach(function (x) { if (x.id === skin || x.skin === skin) m = x; }); } catch (e) {}
  /* item 8c：封面名跟领养走——领养的市场名（五条猫猫）或用户给这只宠物的
   * 改名；GroupPET 不在时回落共享猫名（旧行为）。 */
  var name = _catName();
  try { if (window.GroupPET && GroupPET.petDisplayName) name = GroupPET.petDisplayName(skin) || name; } catch (e) {}
  if (m) return { skin: skin, id: m.id, name: name, frame: m.frame || null, img: m.img || '' };
  if (skin === 'cutout') {
    var src = '';
    try { if (window.GroupW && GroupW.petCutoutImg) src = GroupW.petCutoutImg() || ''; } catch (e) {}
    return { skin: skin, id: 'cutout', name: name, frame: null, img: src };
  }
  return { skin: 'cat', id: 'cat', name: name, frame: 'cat', img: '' };
}
function _storedPage(skin) {
  try { var v = localStorage.getItem('phb_page_' + (skin || 'cat')); return v === 'bedroom' ? 'bedroom' : 'cover'; } catch (e) { return 'cover'; }
}
function _savePage(skin, page) {
  try { localStorage.setItem('phb_page_' + (skin || 'cat'), page); } catch (e) {}
}
function _coverTitle() { return (_pet ? _pet.name : _catName()) + '的公寓'; }

/* ── CSS（phb- 前缀；随模块注入，不动现有样式表） ── */
var _cssDone = false;
function _ensureCss() {
  if (_cssDone) return;
  _cssDone = true;
  var s = document.createElement('style');
  s.id = 'phb-style';
  s.textContent =
    '.phb-overlay{position:fixed;inset:0;z-index:30000;overflow:hidden;background-color:#E9E5DF;' +
    'background-image:linear-gradient(rgba(60,50,40,.055) 1px,transparent 1px),linear-gradient(90deg,rgba(60,50,40,.055) 1px,transparent 1px);' +
    'background-size:28px 28px;transition:background-color .6s ease,opacity .3s ease;' +
    'font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;}' +
    '.phb-stage{position:absolute;inset:0;}' +
    '.phb-stage canvas{display:block;width:100%;height:100%;touch-action:none;}' +
    '.phb-head{position:absolute;left:0;right:0;top:0;text-align:center;padding:20px 56px 0;pointer-events:none;transition:opacity .4s ease;}' +
    '.phb-kicker{font-size:12px;letter-spacing:.35em;color:#8E3B4D;font-weight:600;}' +
    '.phb-head h1{font-family:Georgia,"Songti SC",serif;font-size:30px;line-height:1.25;margin:6px 0 4px;color:#2B2B33;font-weight:700;}' +
    '.phb-sub{font-size:13px;color:#8a8580;line-height:1.6;}' +
    '.phb-page-no{position:absolute;top:60px;right:18px;font-size:12px;color:#8a8580;letter-spacing:.12em;}' +
    '.phb-hint{position:absolute;left:0;right:0;bottom:28px;text-align:center;font-size:13px;color:#8a8580;pointer-events:none;transition:opacity .4s ease;}' +
    '.phb-back,.phb-close{position:absolute;top:14px;width:38px;height:38px;border-radius:50%;border:1px solid #e3ddd6;background:rgba(255,253,248,.94);color:#5a4a52;font-size:20px;line-height:36px;text-align:center;padding:0;z-index:3;}' +
    '.phb-back{left:14px;}' +
    '.phb-close{right:14px;}' +
    '.phb-load{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:240px;text-align:center;background:rgba(255,253,244,.96);border:1px solid #eee3d8;border-radius:14px;padding:18px 16px;box-shadow:0 8px 24px rgba(90,75,60,.12);z-index:4;}' +
    '.phb-load-txt{font-size:14px;color:#5a4a52;line-height:1.7;word-break:break-all;}' +
    '.phb-bar{height:4px;border-radius:2px;background:#f0e6dc;margin-top:12px;overflow:hidden;}' +
    '.phb-bar i{display:block;height:100%;width:0;background:#e59aa9;border-radius:2px;transition:width .3s ease;}' +
    '.phb-load button{margin-top:14px;border:1px solid #e3ddd6;background:#fff;border-radius:999px;padding:8px 20px;font-size:14px;color:#5a4a52;}' +
    '.phb-zoom{position:fixed;inset:0;z-index:29990;background:#fffdf8;}' +
    '.phb-zoom-load{position:absolute;inset:0;background:rgba(255,253,244,.97);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;text-align:center;padding:12px;}' +
    '.phb-zoom-load .phb-load-txt{font-size:13px;color:#5a4a52;line-height:1.7;word-break:break-all;}' +
    '.phb-zoom-load .phb-bar{width:150px;height:4px;border-radius:2px;background:#f0e6dc;overflow:hidden;margin-top:0;}' +
    '.phb-zoom-load .phb-bar i{display:block;height:100%;width:0;background:#e59aa9;border-radius:2px;transition:width .3s ease;}' +
    '.phb-zoom-load button{border:1px solid #e3ddd6;background:#fff;border-radius:999px;padding:8px 20px;font-size:13px;color:#5a4a52;}' +
    '.phb-diary-btn{position:absolute;top:14px;right:60px;height:38px;border-radius:999px;border:1px solid #e3ddd6;background:rgba(255,253,248,.94);color:#5a4a52;font-size:14px;padding:0 16px;z-index:3;opacity:0;transition:opacity .4s ease;}' +
    '.phb-diary{position:absolute;inset:0;z-index:5;background:#f3edde;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:70px 20px 44px;}' +
    '.phb-diary-close{position:absolute;top:14px;right:14px;width:38px;height:38px;border-radius:50%;border:1px solid #e3ddd6;background:rgba(255,253,248,.94);color:#5a4a52;font-size:20px;line-height:36px;text-align:center;padding:0;z-index:2;}' +
    '.phb-diary-frame{position:relative;max-width:340px;margin:0 auto;background:#e7bd73;border:3px solid #8a6a3b;border-radius:12px;padding:10px;box-shadow:0 10px 24px rgba(90,70,40,.25);}' +
    '.phb-diary-frame:before{content:"";position:absolute;top:-26px;left:50%;width:10px;height:10px;margin-left:-5px;border:3px solid #8a6a3b;border-radius:50%;background:#f3edde;}' +
    '.phb-diary-nail{position:absolute;top:6px;width:12px;height:12px;border-radius:50%;background:#8a6a3b;opacity:.55;}' +
    '.phb-diary-pic{position:relative;height:180px;border-radius:8px;background:linear-gradient(180deg,#d8ecdf 0%,#f6ecd7 100%);overflow:hidden;}' +
    '.phb-diary-pic img{position:absolute;left:50%;bottom:0;transform:translateX(-50%);height:150px;object-fit:contain;}' +
    '.phb-diary-pic .phb-diary-noname{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-family:Georgia,"Songti SC",serif;font-size:26px;color:#6a5a44;}' +
    '.phb-diary-paper{margin-top:10px;background:#fffdf4;border-radius:8px;padding:14px 16px 16px;}' +
    '.phb-diary-title{text-align:center;font-size:18px;font-weight:700;color:#3d3226;}' +
    '.phb-diary-date{text-align:center;font-size:12px;color:#8a8580;margin-top:4px;}' +
    '.phb-diary-text{margin-top:10px;padding-top:10px;border-top:1px solid #eee3d8;font-size:14px;line-height:1.9;color:#4a3b2a;}' +
    '.phb-diary-list{max-width:340px;margin:18px auto 0;}' +
    '.phb-diary-list h3{font-size:13px;color:#8a8580;font-weight:600;margin:0 0 8px;}' +
    '.phb-diary-item{background:#fffdf4;border:1px solid #eee3d8;border-radius:10px;padding:10px 14px;margin-bottom:8px;font-size:13px;line-height:1.7;color:#4a3b2a;}' +
    '.phb-diary-item b{display:block;font-size:12px;color:#8a8580;font-weight:600;margin-bottom:2px;}';
  document.head.appendChild(s);
}

/* ── overlay DOM（封面/卧室两套页眉，照视频 4 的版式） ── */
function _buildOverlay() {
  var ov = document.createElement('div');
  ov.className = 'phb-overlay';
  ov.style.visibility = 'hidden';
  ov.innerHTML =
    '<div class="phb-stage"></div>' +
    '<div class="phb-head phb-head-cover">' +
      '<div class="phb-kicker">封 COVER</div>' +
      '<h1>' + esc(_coverTitle()) + '</h1>' +
      '<div class="phb-sub">点一下封面，翻开纸上的第一间房。</div>' +
      '<div class="phb-page-no">VOL. 01</div>' +
    '</div>' +
    '<div class="phb-head phb-head-room" style="opacity:0;">' +
      '<div class="phb-kicker">东 EAST / BEDROOM</div>' +
      '<h1>卧室</h1>' +
      '<div class="phb-sub">晨光落在被面，床头还有没读完的书。</div>' +
      '<div class="phb-page-no">01 / 04</div>' +
    '</div>' +
    '<button class="phb-back" type="button" aria-label="返回">‹</button>' +
    '<button class="phb-diary-btn" type="button" aria-label="日记">日记</button>' +
    '<button class="phb-close" type="button" aria-label="关闭">×</button>' +
    '<div class="phb-diary" style="display:none;"></div>' +
    '<div class="phb-hint">翻开第一页 ↗</div>' +
    '<div class="phb-load" style="display:none;">' +
      '<div class="phb-load-txt">正在打开 ' + esc(_coverTitle()) + '…</div>' +
      '<div class="phb-bar"><i></i></div>' +
    '</div>';
  _stage = ov.querySelector('.phb-stage');
  _headCover = ov.querySelector('.phb-head-cover');
  _headRoom = ov.querySelector('.phb-head-room');
  _hint = ov.querySelector('.phb-hint');
  _loadBox = ov.querySelector('.phb-load');
  ov.querySelector('.phb-back').addEventListener('click', function () { close(); });
  ov.querySelector('.phb-close').addEventListener('click', function () { close(); });
  _diaryBtn = ov.querySelector('.phb-diary-btn');
  _diaryPanel = ov.querySelector('.phb-diary');
  if (_diaryBtn) _diaryBtn.addEventListener('click', function () { _diaryOpen(); });
  return ov;
}
function _barEl() {
  if (_zoom && _zoom.loadBox) { var b = _zoom.loadBox.querySelector('.phb-bar i'); if (b) return b; }
  if (_loadBox) return _loadBox.querySelector('.phb-bar i');
  return null;
}
function _setBar(pct, creep) {
  var bar = _barEl();
  if (!bar) return;
  bar.style.transition = creep ? 'width 2.5s linear' : 'width .3s ease';
  bar.style.width = Math.max(0, Math.min(100, pct)) + '%';
}
function _setLoadText(html) {
  if (_zoom && _zoom.loadBox) { var t = _zoom.loadBox.querySelector('.phb-load-txt'); if (t) t.innerHTML = html; return; }
  if (_loadBox) { var t2 = _loadBox.querySelector('.phb-load-txt'); if (t2) t2.innerHTML = html; }
}

/* ── 放大过渡（简报 §3，照视频 3）：机身整体向镜头放大 ~1s，直到屏幕占满画面；
 * 加载态在屏幕内（“正在打开 [猫名]的公寓…” + 进度条），正好掩盖 Three.js 懒加载。
 * 放大用 CSS transform，transitionend 收尾；看门狗只救丢事件，不对时。 */
function _startZoom(device, screen) {
  var rect = device.getBoundingClientRect();
  if (!rect.width || !rect.height) { _zoomDone = true; return; }
  var appWin = null;
  try { appWin = device.closest ? device.closest('.sys-app-window') : null; } catch (e) {}
  var zo = document.createElement('div');
  zo.className = 'phb-zoom';
  var holder = document.createElement('div');
  holder.style.cssText = 'position:absolute;left:' + rect.left + 'px;top:' + rect.top + 'px;width:' + rect.width + 'px;';
  var ph = document.createElement('div');
  ph.style.cssText = 'width:' + rect.width + 'px;height:' + rect.height + 'px;';
  device.parentNode.insertBefore(ph, device);
  holder.appendChild(device);
  zo.appendChild(holder);
  document.body.appendChild(zo);
  var loadBox = null;
  if (screen) {
    loadBox = document.createElement('div');
    loadBox.className = 'phb-zoom-load';
    loadBox.innerHTML = '<div class="phb-load-txt">正在打开 ' + esc(_coverTitle()) + '…</div><div class="phb-bar"><i></i></div>';
    screen.appendChild(loadBox);
  }
  if (appWin) { appWin.style.transition = 'opacity 1s ease'; appWin.style.opacity = '0'; }
  _zoom = { wrap: device, holder: holder, placeholder: ph, appWin: appWin, overlay: zo, loadBox: loadBox, done: false };
  _setBar(20);
  /* 量屏幕：屏幕占满画面为目标，绕屏幕中心放大。 */
  var sr = screen ? screen.getBoundingClientRect() : rect;
  var vw = window.innerWidth || 390, vh = window.innerHeight || 844;
  var s = (vw * 1.04) / Math.max(1, sr.width);
  var ox = (sr.left + sr.width / 2) - rect.left, oy = (sr.top + sr.height / 2) - rect.top;
  var dx = vw / 2 - (sr.left + sr.width / 2), dy = vh / 2 - (sr.top + sr.height / 2);
  var finished = false;
  var done = function () {
    if (finished) return;
    finished = true;
    _zoom.done = true;
    _zoomDone = true;
    _maybeCut();
  };
  holder.addEventListener('transitionend', done, { once: true });
  setTimeout(done, 1400); /* 看门狗：transitionend 万一丢了，1.4s 后照常往下走（放大本身 1s）。 */
  void holder.offsetWidth;
  holder.style.transition = 'transform 1s ease-in-out';
  holder.style.transformOrigin = ox.toFixed(1) + 'px ' + oy.toFixed(1) + 'px';
  holder.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px) scale(' + s.toFixed(3) + ')';
}
function _reverseZoom(cb) {
  if (!_zoom) { if (cb) cb(); return; }
  var z = _zoom;
  _zoom = null;
  var done = false;
  var finish = function () {
    if (done) return;
    done = true;
    try {
      z.placeholder.parentNode.insertBefore(z.wrap, z.placeholder);
      z.placeholder.parentNode.removeChild(z.placeholder);
      z.wrap.style.transition = ''; z.wrap.style.transform = ''; z.wrap.style.transformOrigin = '';
      if (z.loadBox && z.loadBox.parentNode) z.loadBox.parentNode.removeChild(z.loadBox);
      if (z.appWin) { z.appWin.style.opacity = ''; z.appWin.style.transition = ''; }
      if (z.overlay.parentNode) z.overlay.parentNode.removeChild(z.overlay);
    } catch (e) {}
    if (cb) cb();
  };
  if (_reduced) { finish(); return; }
  z.holder.addEventListener('transitionend', finish, { once: true });
  setTimeout(finish, 1400); /* 看门狗，同上。 */
  z.holder.style.transform = '';
}

/* ── 打开：zoom 与 Three 加载并行；两道门都过了才硬切进书 ── */
function open(opts) {
  if (_open || _busy) return false;
  opts = opts || {};
  _pet = _currentPet();
  _page = _storedPage(_pet.skin);
  _p = _page === 'bedroom' ? 1 : 0;
  _petAsleep = true;
  _stretch = null;
  _flipAnim = null;
  _open = true;
  _busy = true;
  _disposed = false;
  _reduced = rm();
  _three = null;
  _threeDone = false;
  _zoomDone = false;
  _cutDone = false;
  _textures = []; _geoms = []; _mats = []; _pose = {};
  _ensureCss();
  _overlay = _buildOverlay();
  document.body.appendChild(_overlay);
  var device = opts.device || null, screen = opts.screen || null;
  if (device && !_reduced) _startZoom(device, screen);
  else {
    _zoomDone = true;
    if (_loadBox) { _loadBox.style.display = ''; _setBar(20); }
  }
  var tp = null;
  try { tp = (window.GroupPET && GroupPET.ensureThree) ? GroupPET.ensureThree(false) : Promise.resolve(null); }
  catch (e) { tp = Promise.resolve(null); }
  /* 进度条只爬到 85% 就停着等——Three 没到不假装走完（简报 §3.1）。 */
  _setBar(85, true);
  tp.then(function (T) {
    _three = T || null;
    _threeDone = true;
    if (!T) { _showThreeError(); return; }
    _setBar(100);
    _maybeCut();
  });
  return true;
}
function _showThreeError() {
  _busy = false;
  var reason = '';
  try { if (window.GroupPET && GroupPET.threeError) reason = GroupPET.threeError() || ''; } catch (e) {}
  var msg = '没联网，书打不开，先回市场' + (reason ? '（' + esc(reason) + '）' : '');
  _setBar(0);
  if (_zoom && _zoom.loadBox) {
    var lb = _zoom.loadBox;
    lb.innerHTML = '<div class="phb-load-txt">' + msg + '</div><button type="button">回市场</button>';
    lb.querySelector('button').addEventListener('click', function () { _abortToMarket(); });
    return;
  }
  if (_loadBox) {
    _loadBox.style.display = '';
    _loadBox.innerHTML = '<div class="phb-load-txt">' + msg + '</div><button type="button">回市场</button>';
    _loadBox.querySelector('button').addEventListener('click', function () { _abortToMarket(); });
  }
}
function _abortToMarket() {
  _open = false;
  _busy = false;
  _teardownOverlay();
  _reverseZoom();
}
function _maybeCut() {
  if (_cutDone || !_threeDone || !_zoomDone || !_three) return;
  _cutDone = true;
  var bar = _barEl();
  var cut = function () { _cutToBook(); };
  if (_reduced || !bar) { cut(); return; }
  var fired = false;
  var go = function () { if (fired) return; fired = true; cut(); };
  bar.addEventListener('transitionend', go, { once: true });
  setTimeout(go, 600); /* 看门狗：进度条到 100% 的 transitionend 万一丢了，照常硬切。 */
}
function _cutToBook() {
  try { _buildScene(_three); } catch (e) { _showBuildError(e); return; }
  _busy = false;
  if (_overlay) _overlay.style.visibility = '';
  _applyPose();
  _renderOnce();
  _ensureLoop();
  if (_zoom && _zoom.loadBox && _zoom.loadBox.parentNode) _zoom.loadBox.parentNode.removeChild(_zoom.loadBox);
  if (_zoom) _zoom.loadBox = null;
  if (_loadBox) _loadBox.style.display = 'none';
}
function _showBuildError(e) {
  _busy = false;
  _setLoadText('书搭不起来：' + esc((e && e.message) || '未知错误') + '，先回市场');
  if (_loadBox) {
    _loadBox.style.display = '';
    if (!_loadBox.querySelector('button')) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = '回市场';
      b.addEventListener('click', function () { _abortToMarket(); });
      _loadBox.appendChild(b);
    }
  }
}
function _teardownOverlay() {
  try { if (_overlay && _overlay.parentNode) _overlay.parentNode.removeChild(_overlay); } catch (e) {}
  _overlay = null; _stage = null; _headCover = null; _headRoom = null; _hint = null; _loadBox = null; _diaryBtn = null; _diaryPanel = null;
}

/* ── 水彩纸纹（Canvas 纹理生成器：底色 → 纸纹颗粒 → 水彩晕染 → 细描边） ── */
function _paper(w, h, base, washes) {
  var cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  var ctx = cv.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);
  var i, x, y, g;
  for (i = 0; i < 700; i++) {
    x = Math.random() * w; y = Math.random() * h;
    ctx.fillStyle = Math.random() < 0.5 ? 'rgba(90,70,50,0.045)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(x, y, 1.5, 1.5);
  }
  (washes || []).forEach(function (ws) {
    g = ctx.createRadialGradient(ws.x, ws.y, 0, ws.x, ws.y, ws.r);
    g.addColorStop(0, ws.color);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(ws.x, ws.y, ws.r, 0, Math.PI * 2); ctx.fill();
  });
  return { cv: cv, ctx: ctx };
}
function _tex(cv) {
  var t = new _three.CanvasTexture(cv);
  t.anisotropy = 4;
  _textures.push(t);
  return t;
}
function _wash(x, y, r, color) { return { x: x, y: y, r: r, color: color }; }
function _floorTex() {
  var p = _paper(512, 512, BED.floor, [_wash(120, 120, 180, 'rgba(255,230,190,0.10)'), _wash(400, 380, 200, 'rgba(120,70,40,0.10)')]);
  var ctx = p.ctx;
  ctx.strokeStyle = 'rgba(90,60,40,0.20)'; ctx.lineWidth = 2;
  var y;
  for (y = 64; y < 512; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(90,60,40,0.13)';
  var x, off = 0;
  for (y = 0; y < 512; y += 64) { off = (off + 170) % 512; for (x = off; x < 512; x += 256) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 64); ctx.stroke(); } }
  return _tex(p.cv);
}
function _rugTex() {
  var p = _paper(256, 192, BED.rug, [_wash(128, 96, 110, 'rgba(255,220,210,0.12)')]);
  var ctx = p.ctx;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3;
  ctx.strokeRect(10, 10, 236, 172);
  ctx.strokeStyle = 'rgba(255,255,255,0.20)'; ctx.lineWidth = 2;
  ctx.strokeRect(22, 22, 212, 148);
  return _tex(p.cv);
}
function _wallLeftTex() {
  var p = _paper(512, 400, BED.wallL, [_wash(100, 100, 160, 'rgba(255,220,200,0.10)'), _wash(420, 300, 150, 'rgba(120,60,50,0.08)')]);
  var ctx = p.ctx;
  ctx.fillStyle = 'rgba(90,50,40,0.18)'; ctx.fillRect(0, 384, 512, 16);
  /* 左墙书架：木板 + 彩书 + 盆栽（照视频 4 卧室左墙）。 */
  ctx.fillStyle = '#8A6A4F'; ctx.fillRect(48, 118, 240, 10);
  var books = ['#C96A5A', '#E8C86A', '#7A9A6A', '#6A8AB0', '#D08A9A', '#8A6AA8'];
  var bx = 60, bi;
  for (bi = 0; bi < books.length; bi++) {
    var bh = 52 + (bi % 3) * 12;
    ctx.fillStyle = books[bi];
    ctx.fillRect(bx, 118 - bh, 26, bh);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(bx, 118 - bh, 26, 4);
    bx += 32;
  }
  ctx.fillStyle = '#B07A5A'; ctx.fillRect(300, 92, 34, 26);
  ctx.fillStyle = '#7A9A6A';
  [[306, 84], [318, 74], [330, 84]].forEach(function (pt) { ctx.beginPath(); ctx.arc(pt[0], pt[1], 12, 0, Math.PI * 2); ctx.fill(); });
  ctx.strokeStyle = 'rgba(60,40,30,0.30)'; ctx.lineWidth = 2;
  ctx.strokeRect(48, 118, 240, 10);
  return _tex(p.cv);
}
function _wallBackLTex() {
  var p = _paper(512, 400, BED.wallR, [_wash(150, 120, 170, 'rgba(255,235,210,0.10)')]);
  var ctx = p.ctx;
  ctx.fillStyle = 'rgba(90,50,40,0.18)'; ctx.fillRect(0, 384, 512, 16);
  /* 一幅小画：框 + 山。 */
  ctx.fillStyle = '#FFFDF8'; ctx.fillRect(300, 90, 110, 84);
  ctx.strokeStyle = 'rgba(60,40,30,0.45)'; ctx.lineWidth = 3; ctx.strokeRect(300, 90, 110, 84);
  ctx.fillStyle = '#D1D5C5'; ctx.fillRect(308, 98, 94, 68);
  ctx.fillStyle = '#8AA078';
  ctx.beginPath(); ctx.moveTo(308, 166); ctx.lineTo(340, 118); ctx.lineTo(372, 166); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(350, 166); ctx.lineTo(384, 128); ctx.lineTo(402, 166); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#FDDFC5'; ctx.beginPath(); ctx.arc(382, 116, 11, 0, Math.PI * 2); ctx.fill();
  return _tex(p.cv);
}
function _wallBackRTex() {
  var p = _paper(512, 400, BED.wallR, [_wash(380, 120, 170, 'rgba(255,235,210,0.10)')]);
  var ctx = p.ctx;
  ctx.fillStyle = 'rgba(90,50,40,0.18)'; ctx.fillRect(0, 384, 512, 16);
  /* 拱形窗：拱顶 + 天空 + 太阳 + 绿山 + 窗框十字；两侧玫瑰窗帘。 */
  var cx = 210, top = 66, wHalf = 105, base = 300;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx - wHalf, base); ctx.lineTo(cx - wHalf, top + wHalf);
  ctx.arc(cx, top + wHalf, wHalf, Math.PI, 0);
  ctx.lineTo(cx + wHalf, base); ctx.closePath(); ctx.clip();
  var sky = ctx.createLinearGradient(0, top, 0, base);
  sky.addColorStop(0, '#D1D5C5'); sky.addColorStop(1, '#E9E5D3');
  ctx.fillStyle = sky; ctx.fillRect(cx - wHalf, top, wHalf * 2, base - top);
  ctx.fillStyle = '#FDDFC5'; ctx.beginPath(); ctx.arc(cx + 42, top + 78, 26, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8AA078';
  ctx.beginPath(); ctx.moveTo(cx - wHalf, base); ctx.quadraticCurveTo(cx - 40, base - 90, cx + 10, base - 30); ctx.lineTo(cx + 10, base); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#7A9068';
  ctx.beginPath(); ctx.moveTo(cx - 10, base); ctx.quadraticCurveTo(cx + 60, base - 110, cx + wHalf, base - 40); ctx.lineTo(cx + wHalf, base); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(90,60,50,0.55)'; ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx - wHalf, base); ctx.lineTo(cx - wHalf, top + wHalf);
  ctx.arc(cx, top + wHalf, wHalf, Math.PI, 0);
  ctx.lineTo(cx + wHalf, base); ctx.closePath(); ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(cx, top); ctx.lineTo(cx, base); ctx.moveTo(cx - wHalf, 210); ctx.lineTo(cx + wHalf, 210); ctx.stroke();
  /* 窗帘。 */
  ctx.fillStyle = '#AF6C73';
  ctx.fillRect(cx - wHalf - 34, top - 8, 30, base - top + 22);
  ctx.fillRect(cx + wHalf + 4, top - 8, 30, base - top + 22);
  ctx.strokeStyle = 'rgba(90,40,45,0.35)'; ctx.lineWidth = 2;
  var i;
  for (i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.moveTo(cx - wHalf - 26 + i * 9, top - 8); ctx.lineTo(cx - wHalf - 26 + i * 9, base + 14); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + wHalf + 12 + i * 9, top - 8); ctx.lineTo(cx + wHalf + 12 + i * 9, base + 14); ctx.stroke();
  }
  /* 右侧两幅小画。 */
  [[392, 84, 76, 62], [404, 168, 56, 48]].forEach(function (r) {
    ctx.fillStyle = '#FFFDF8'; ctx.fillRect(r[0], r[1], r[2], r[3]);
    ctx.strokeStyle = 'rgba(60,40,30,0.45)'; ctx.lineWidth = 3; ctx.strokeRect(r[0], r[1], r[2], r[3]);
    ctx.fillStyle = '#D1D5C5'; ctx.fillRect(r[0] + 6, r[1] + 6, r[2] - 12, r[3] - 12);
    ctx.fillStyle = '#8AA078';
    ctx.beginPath(); ctx.moveTo(r[0] + 6, r[1] + r[3] - 6); ctx.lineTo(r[0] + r[2] / 2, r[1] + 14); ctx.lineTo(r[0] + r[2] - 6, r[1] + r[3] - 6); ctx.closePath(); ctx.fill();
  });
  return _tex(p.cv);
}
function _coverTex() {
  var p = _paper(1024, 512, BED.cream, [_wash(200, 130, 220, 'rgba(232,160,76,0.08)'), _wash(850, 380, 220, 'rgba(175,108,115,0.08)')]);
  var ctx = p.ctx;
  ctx.strokeStyle = 'rgba(43,43,51,0.55)'; ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, 976, 464);
  ctx.strokeStyle = 'rgba(43,43,51,0.25)'; ctx.lineWidth = 1.5;
  ctx.strokeRect(36, 36, 952, 440);
  /* 线条立方 logo（照视频 4 封面）。 */
  ctx.strokeStyle = 'rgba(43,43,51,0.7)'; ctx.lineWidth = 3;
  var cx = 512, cy = 128;
  ctx.beginPath();
  ctx.moveTo(cx - 34, cy - 8); ctx.lineTo(cx, cy - 30); ctx.lineTo(cx + 34, cy - 8); ctx.lineTo(cx + 34, cy + 26); ctx.lineTo(cx, cy + 48); ctx.lineTo(cx - 34, cy + 26); ctx.closePath(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - 34, cy - 8); ctx.lineTo(cx, cy + 14); ctx.lineTo(cx + 34, cy - 8); ctx.moveTo(cx, cy + 14); ctx.lineTo(cx, cy + 48); ctx.stroke();
  ctx.fillStyle = '#A33B4A'; ctx.beginPath(); ctx.arc(cx, cy - 38, 5, 0, Math.PI * 2); ctx.fill();
  /* 标题与副文。 */
  ctx.fillStyle = '#2B2B33'; ctx.textAlign = 'center';
  ctx.font = '700 86px Georgia,"Songti SC","PingFang SC",serif';
  ctx.fillText(_coverTitle(), 512, 300);
  ctx.font = '26px Georgia,"Songti SC","PingFang SC",serif';
  ctx.fillStyle = 'rgba(43,43,51,0.75)';
  ctx.fillText('东  ·  南  ·  西  ·  北', 512, 356);
  ctx.font = '20px Georgia,serif';
  ctx.fillStyle = 'rgba(43,43,51,0.55)';
  ctx.fillText('PAPER APARTMENT  ·  POP-UP EDITION', 512, 402);
  /* 封面右缘小圆点 = 点按目标（照视频 4）。 */
  ctx.fillStyle = '#A33B4A'; ctx.beginPath(); ctx.arc(956, 256, 11, 0, Math.PI * 2); ctx.fill();
  return p.cv;
}
/* 家具纸卡纹理：透明底 + 手绘正视图（水彩纸感）。 */
function _furnitureTex(kind) {
  var cv = document.createElement('canvas');
  var ctx = cv.getContext('2d');
  var ink = 'rgba(60,40,30,0.4)';
  ctx.lineWidth = 3; ctx.strokeStyle = ink;
  if (kind === 'bed') {
    cv.width = 384; cv.height = 224;
    ctx.fillStyle = '#8A6A4F';
    ctx.fillRect(18, 26, 46, 150); /* 床头 */
    ctx.strokeRect(18, 26, 46, 150);
    ctx.fillStyle = '#FFFDF8'; ctx.fillRect(64, 108, 300, 56); ctx.strokeRect(64, 108, 300, 56);
    ctx.fillStyle = '#9B8494'; ctx.fillRect(150, 108, 214, 56); ctx.strokeRect(150, 108, 214, 56);
    ctx.fillStyle = '#FFFDF8';
    ctx.fillRect(74, 78, 62, 34); ctx.strokeRect(74, 78, 62, 34);
    ctx.fillRect(142, 78, 62, 34); ctx.strokeRect(142, 78, 62, 34);
    ctx.fillStyle = '#8A6A4F'; ctx.fillRect(30, 176, 12, 30); ctx.fillRect(340, 176, 12, 30);
    ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(150, 118); ctx.lineTo(364, 118); ctx.stroke();
  } else if (kind === 'table') {
    cv.width = 256; cv.height = 224;
    ctx.fillStyle = '#A97E55'; ctx.fillRect(16, 66, 224, 20); ctx.strokeRect(16, 66, 224, 20);
    ctx.fillStyle = '#8A6A4F';
    ctx.fillRect(30, 86, 12, 110); ctx.fillRect(214, 86, 12, 110);
    ctx.fillRect(96, 86, 10, 110); ctx.fillRect(150, 86, 10, 110);
    ctx.fillStyle = '#6A8AB0'; ctx.fillRect(96, 44, 64, 22); ctx.strokeRect(96, 44, 64, 22);
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(96, 44, 64, 5);
  } else if (kind === 'stool') {
    cv.width = 128; cv.height = 160;
    ctx.fillStyle = '#C97E7E';
    ctx.beginPath(); ctx.ellipse(64, 42, 46, 14, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#D08A8A';
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(22, 46, 84, 92, 10) : ctx.rect(22, 46, 84, 92); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(22, 66); ctx.lineTo(106, 66); ctx.stroke();
  } else if (kind === 'plant') {
    cv.width = 192; cv.height = 256;
    ctx.fillStyle = '#B07A5A';
    ctx.beginPath(); ctx.moveTo(56, 156); ctx.lineTo(136, 156); ctx.lineTo(126, 226); ctx.lineTo(66, 226); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#7A9A6A';
    [[96, 60], [66, 96], [126, 96], [80, 130], [112, 130]].forEach(function (pt) {
      ctx.beginPath(); ctx.ellipse(pt[0], pt[1], 16, 30, (pt[0] - 96) * 0.02, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    });
  }
  return _tex(cv);
}
/* 宠物纸卡纹理：纸底 + 当前宠物的脸（像素帧画 canvas / 图片皮肤画图）。 */
function _petFaceCanvas() {
  var sk = null;
  try {
    if (window.GroupFIX2 && GroupFIX2.SKINS) {
      var key = _pet.frame || null;
      if (!key && GroupFIX2.skinKeyForPetSkin) key = GroupFIX2.skinKeyForPetSkin(_pet.skin);
      sk = GroupFIX2.SKINS[key];
    }
  } catch (e) {}
  if (!sk || !sk.frames || !sk.frames.idle) return null;
  var rows = sk.frames.idle, pal = sk.palette || {};
  var cv = document.createElement('canvas');
  cv.width = sk.w; cv.height = sk.h;
  var ctx = cv.getContext('2d');
  for (var y = 0; y < rows.length; y++) {
    for (var x = 0; x < (rows[y] || '').length; x++) {
      var c = pal[rows[y].charAt(x)];
      if (c) { ctx.fillStyle = c; ctx.fillRect(x, y, 1, 1); }
    }
  }
  return cv;
}
function _petTex() {
  var p = _paper(256, 320, '#FFFDF8', [_wash(128, 150, 130, 'rgba(232,160,76,0.07)')]);
  var ctx = p.ctx;
  ctx.strokeStyle = 'rgba(60,40,30,0.3)'; ctx.lineWidth = 3;
  ctx.strokeRect(8, 8, 240, 304);
  var tex = _tex(p.cv);
  tex.magFilter = _three.NearestFilter;
  var face = _petFaceCanvas();
  if (face) {
    ctx.imageSmoothingEnabled = false;
    var s = Math.min(200 / face.width, 200 / face.height);
    var dw = Math.floor(face.width * s), dh = Math.floor(face.height * s);
    ctx.drawImage(face, Math.floor((256 - dw) / 2), 44, dw, dh);
    tex.needsUpdate = true;
  } else if (_pet.img) {
    var im = new Image();
    im.onload = function () {
      try {
        var s2 = Math.min(200 / im.width, 200 / im.height);
        var dw2 = Math.floor(im.width * s2), dh2 = Math.floor(im.height * s2);
        ctx.drawImage(im, Math.floor((256 - dw2) / 2), 44, dw2, dh2);
        tex.needsUpdate = true;
        _renderOnce();
      } catch (e) {}
    };
    im.onerror = function () {
      try {
        ctx.fillStyle = '#E8A04C';
        ctx.beginPath(); ctx.arc(128, 150, 52, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(88, 118); ctx.lineTo(96, 78); ctx.lineTo(122, 106); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(168, 118); ctx.lineTo(160, 78); ctx.lineTo(134, 106); ctx.closePath(); ctx.fill();
        tex.needsUpdate = true;
      } catch (e) {}
    };
    im.src = _pet.img;
  }
  return tex;
}

/* ── 场景搭建（OrthographicCamera，固定等距 3/4 视角，全程静止） ── */
function _lambert(opts) { var m = new _three.MeshLambertMaterial(opts); _mats.push(m); return m; }
function _mesh(geo, mat) { _geoms.push(geo); return new _three.Mesh(geo, mat); }
function _mixColor(a, b, t) {
  var pa = [parseInt(a.slice(1, 3), 16), parseInt(a.slice(3, 5), 16), parseInt(a.slice(5, 7), 16)];
  var pb = [parseInt(b.slice(1, 3), 16), parseInt(b.slice(3, 5), 16), parseInt(b.slice(5, 7), 16)];
  return 'rgb(' + Math.round(lerp(pa[0], pb[0], t)) + ',' + Math.round(lerp(pa[1], pb[1], t)) + ',' + Math.round(lerp(pa[2], pb[2], t)) + ')';
}
function _card(w, h, tex, x, z, parent, lie) {
  /* 立起的纸卡：外层定位置 + 朝向相机，内层 pivot 管立起/躺平（第三折）。
     lie = +1 躺平时倒向前方、-1 倒向后方——每张卡倒向离自己最近的页边，
     合上时没有一张会伸出书页之外。 */
  var outer = new _three.Group();
  outer.position.set(x, 0.034, z);
  outer.rotation.y = 0.44;
  var pivot = new _three.Group();
  outer.add(pivot);
  var mesh = _mesh(new _three.PlaneGeometry(w, h),
    _lambert({ map: tex, transparent: true, side: _three.DoubleSide, alphaTest: 0.05 }));
  mesh.position.set(0, h / 2, 0);
  pivot.add(mesh);
  (parent || _pose.book).add(outer);
  return { outer: outer, pivot: pivot, mesh: mesh, lie: lie || 1 };
}
function _buildScene(T) {
  _three = T;
  _raycaster = new T.Raycaster();
  _pointer = new T.Vector2();
  var stage = _stage;
  var vw = (stage && stage.clientWidth) || window.innerWidth || 390;
  var vh = (stage && stage.clientHeight) || window.innerHeight || 844;
  var renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(vw, vh);
  stage.appendChild(renderer.domElement);
  _renderer = renderer;
  var scene = new T.Scene();
  _scene = scene;
  var aspect = vw / vh, halfW = 1.4, halfH = halfW / aspect;
  var camera = new T.OrthographicCamera(-halfW, halfW, halfH - 0.6, -halfH - 0.6, 0.1, 50);
  camera.position.set(2.0, 3.0, 2.6);
  camera.lookAt(0, -0.02, 0);
  _camera = camera;
  var amb = new T.AmbientLight(0xfff6ea, 0.9);
  scene.add(amb);
  var sun = new T.DirectionalLight(0xffe0b8, 0.55);
  sun.position.set(2, 4, 3);
  scene.add(sun);
  var book = new T.Group();
  scene.add(book);
  _pose.book = book; _pose.amb = amb; _pose.sun = sun;
  var cream = _lambert({ color: 0xF7EEDC });
  var wine = _lambert({ color: 0x8E3B4D });

  /* 书底页块 + 书脊（合上时是一本有厚度的书）。 */
  var block = _mesh(new T.BoxGeometry(2 * W, 0.03, D), cream);
  block.position.set(0, 0.015, 0);
  book.add(block);
  _pose.pageBlock = block;
  var spine = _mesh(new T.BoxGeometry(0.07, 0.055, D), wine);
  spine.position.set(-W - 0.005, 0.028, 0);
  book.add(spine);

  /* 地板：沿中央竖中缝铰接的两半（左半静止，右半随翻页折起）。 */
  var floorTex = _floorTex();
  var floorL = _mesh(new T.PlaneGeometry(W, D), _lambert({ map: floorTex }));
  floorL.rotation.x = -Math.PI / 2;
  floorL.position.set(-W / 2, 0.032, 0);
  book.add(floorL);
  var rightFloor = new T.Group();
  book.add(rightFloor);
  _pose.rightFloor = rightFloor;
  var floorR = _mesh(new T.PlaneGeometry(W, D), _lambert({ map: floorTex }));
  floorR.rotation.x = -Math.PI / 2;
  floorR.position.set(W / 2, 0.032, 0);
  rightFloor.add(floorR);

  /* 墙：左墙（左页）+ 后墙两半（左半在左页，右半随右地板折）。 */
  var wallL = new T.Group();
  wallL.position.set(-W, 0.032, 0);
  book.add(wallL);
  _pose.wallL = wallL;
  var wallLMesh = _mesh(new T.PlaneGeometry(D, H), _lambert({ map: _wallLeftTex() }));
  wallLMesh.rotation.y = Math.PI / 2;
  wallLMesh.position.set(0, H / 2, 0);
  wallL.add(wallLMesh);
  var wallBackL = new T.Group();
  wallBackL.position.set(-W / 2, 0.032, -D / 2);
  book.add(wallBackL);
  _pose.wallBackL = wallBackL;
  var wallBackLMesh = _mesh(new T.PlaneGeometry(W, H), _lambert({ map: _wallBackLTex() }));
  wallBackLMesh.position.set(0, H / 2, 0);
  wallBackL.add(wallBackLMesh);
  var wallBackR = new T.Group();
  wallBackR.position.set(W / 2, 0.032, -D / 2);
  rightFloor.add(wallBackR);
  _pose.wallBackR = wallBackR;
  var wallBackRMesh = _mesh(new T.PlaneGeometry(W, H), _lambert({ map: _wallBackRTex() }));
  wallBackRMesh.position.set(0, H / 2, 0);
  wallBackR.add(wallBackRMesh);

  /* 地毯 + 家具纸卡（床/宠物在左页，桌/凳/植物在右页，随地板折）。 */
  var rug = _mesh(new T.PlaneGeometry(0.95, 0.62), _lambert({ map: _rugTex() }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(-0.35, 0.034, 0.28);
  book.add(rug);
  _pose.cards = [];
  var bed = _card(0.95, 0.55, _furnitureTex('bed'), -0.55, -0.28, book, 1);
  _pose.cards.push(bed);
  var pet = _card(0.36, 0.44, _petTex(), -0.35, 0.3, book, -1);
  _pose.petPivot = pet.pivot; _pose.petMesh = pet.mesh;
  var table = _card(0.5, 0.38, _furnitureTex('table'), 0.55, 0.05, rightFloor, -1);
  _pose.cards.push(table);
  var stool = _card(0.22, 0.26, _furnitureTex('stool'), 0.78, 0.38, rightFloor, -1);
  _pose.cards.push(stool);
  var plant = _card(0.3, 0.4, _furnitureTex('plant'), 0.85, -0.38, rightFloor, 1);
  _pose.cards.push(plant);

  /* 页边扇子：右侧一叠彩色页边（紫、绿、黄、粉，照视频 4），一直留在右缘。 */
  var fan = new T.Group();
  fan.position.set(W + 0.03, 0.1, -0.25);
  book.add(fan);
  _pose.fan = fan;
  for (var i = 0; i < 4; i++) {
    var leaf = _mesh(new T.BoxGeometry(0.018, 0.38, D * 0.35),
      _lambert({ color: parseInt(FAN_COLORS[i].slice(1), 16) }));
    leaf.position.set(i * 0.035, 0.12, -0.22 + i * 0.06);
    leaf.rotation.z = (i - 1.5) * 0.14;
    fan.add(leaf);
  }

  /* 拖鞋：地毯边上的一双（照视频 4 卧室，宠物旁边）。 */
  var slipMat = _lambert({ color: 0xC9A06A });
  [[-0.62, 0.42, 0.3], [-0.48, 0.46, -0.2]].forEach(function (sp) {
    var slip = _mesh(new T.BoxGeometry(0.1, 0.02, 0.18), slipMat);
    slip.position.set(sp[0], 0.045, sp[1]);
    slip.rotation.y = sp[2];
    book.add(slip);
  });

  /* 封面：铰接在左缘书脊上（Z 轴），两段——外段多一段卷曲（RealFlip curlBend）。
     封面纹理一张画布切两段贴（repeat/offset），标题居中不断开。 */
  var coverCv = _coverTex();
  var texA = _tex(coverCv); texA.repeat.x = 0.6; texA.offset.x = 0;
  var texB = _tex(coverCv); texB.repeat.x = 0.4; texB.offset.x = 0.6;
  var cover = new T.Group();
  cover.position.set(-W, 0.06, 0);
  book.add(cover);
  _pose.cover = cover;
  var segA = new T.Group();
  cover.add(segA);
  var boxA = _mesh(new T.BoxGeometry(1.2 * W, 0.04, D),
    [cream, cream, _lambert({ map: texA }), cream, cream, cream]);
  boxA.position.set(0.6 * W, 0, 0);
  segA.add(boxA);
  _pose.coverA = boxA;
  var segB = new T.Group();
  segB.position.set(1.2 * W, 0, 0);
  segA.add(segB);
  _pose.segB = segB;
  var boxB = _mesh(new T.BoxGeometry(0.8 * W, 0.04, D),
    [cream, cream, _lambert({ map: texB }), cream, cream, cream]);
  boxB.position.set(0.4 * W, 0, 0);
  segB.add(boxB);
  _pose.coverB = boxB;

  _bindPointer(renderer.domElement);
  _resizeHandler = function () { _resize(); };
  window.addEventListener('resize', _resizeHandler);
  _resize();
}

/* ── 姿态：翻页进度 p 驱动一切（封面卷曲 + 地板 V 折 + 家具立起/躺平 + 页眉/底色） ── */
function _applyPose() {
  var p = _p, e = easeIO(p), bend = curlBend(p);
  var F = fold();
  /* 地板右半沿中缝折起：V 形在翻页中途最弯、两头平铺（floorApex 算尖端高度）。 */
  var alpha = bend * Math.PI / 2 * 0.8;
  if (F && F.floorApex) {
    try {
      var ap = F.floorApex(W, 90 * (1 - bend));
      alpha = Math.asin(Math.max(0, Math.min(1, ap.height / W)));
    } catch (e2) {}
  }
  if (_pose.rightFloor) _pose.rightFloor.rotation.z = alpha;
  /* 封面：整页绕书脊翻 180°，外段再卷 curlBend，折叠轴随抓点高度倾斜。
     翻开后封面沉到书页之下（不挡房间）。 */
  if (_pose.cover) {
    _pose.cover.rotation.z = Math.PI * e;
    _pose.cover.position.y = lerp(0.06, -0.04, e);
    var R = rf(), tilt = 0;
    if (R && R.foldTiltDeg) tilt = R.foldTiltDeg(_grabH) * Math.PI / 180 * 0.5;
    _pose.cover.rotation.x = tilt;
  }
  if (_pose.segB) _pose.segB.rotation.z = bend * 0.5;
  /* 第三折：墙与纸卡只有全开时立起，合上躺平（每张卡倒向最近的页边）。 */
  var flat = (1 - e) * Math.PI / 2;
  if (_pose.wallL) _pose.wallL.rotation.z = -flat;
  if (_pose.wallBackL) _pose.wallBackL.rotation.x = flat;
  if (_pose.wallBackR) _pose.wallBackR.rotation.x = flat;
  (_pose.cards || []).forEach(function (c) { if (c.pivot) c.pivot.rotation.x = (c.lie || 1) * flat; });
  /* 页边扇子留在右缘，焦点换页时扇形角跟着变（pageRotations 的扇形角）。 */
  if (_pose.fan && F && F.pageRotations) {
    try {
      var rots = F.pageRotations(2, _page === 'bedroom' ? 1 : 0);
      _pose.fan.rotation.z = (rots[0] || 0) * 0.08;
    } catch (e3) {}
  }
  /* 页眉 crossfade + 底色 + 灯光按页插值。 */
  if (_headCover) _headCover.style.opacity = (1 - e).toFixed(2);
  if (_headRoom) _headRoom.style.opacity = e.toFixed(2);
  if (_diaryBtn) _diaryBtn.style.opacity = e.toFixed(2);
  if (_hint) _hint.textContent = _page === 'bedroom' ? '向右拖回封面 · 点地毯上的宠物' : '翻开第一页 ↗';
  if (_overlay) _overlay.style.backgroundColor = _mixColor(TINT.cover, TINT.room, e);
  if (_pose.amb) _pose.amb.intensity = lerp(0.85, 0.95, e);
}
function _petPose(now) {
  var pivot = _pose.petPivot, mesh = _pose.petMesh;
  if (!pivot || !mesh) return;
  var s = easeIO(_p);
  /* 宠物睡着时纸卡躺平在地毯上（倒向后方，不伸出书页前缘）。 */
  var base = -((1 - s) * Math.PI / 2 + s * (_petAsleep ? 1.35 : 0));
  var rot = base, sy = 1, sx = 1;
  if (_stretch) {
    var k = (now - _stretch.t0) / 900;
    if (k >= 1) { _stretch = null; }
    else if (k < 1 / 3) { var u = k * 3; rot = base * (1 - u); sy = 1 + 0.25 * u; }
    else { var v = (k - 1 / 3) / (2 / 3); rot = base * v; sy = 1 + 0.25 * (1 - v); }
  } else if (_page === 'bedroom' && !_reduced) {
    /* 睡着的呼吸：2.4s 一起伏（宠物音效计划 L1 的节奏）。 */
    var b = Math.sin(2 * Math.PI * now / 2400);
    sx = 1 + 0.02 * b; sy = 1 + 0.015 * b;
  }
  pivot.rotation.x = rot;
  mesh.scale.set(sx, sy, 1);
}
function _renderOnce() {
  if (!_renderer || !_scene || !_camera) return;
  _applyPose();
  _petPose(performance.now());
  _renderer.render(_scene, _camera);
}
function _resize() {
  if (!_renderer || !_camera || !_stage) return;
  var vw = _stage.clientWidth || window.innerWidth || 390;
  var vh = _stage.clientHeight || window.innerHeight || 844;
  var aspect = vw / vh, halfW = 1.4, halfH = halfW / aspect;
  _camera.left = -halfW; _camera.right = halfW;
  _camera.top = halfH - 0.6; _camera.bottom = -halfH - 0.6;
  _camera.updateProjectionMatrix();
  _renderer.setSize(vw, vh);
  _renderOnce();
}

/* ── 翻页：rAF 驱动，Hermite 带释放速度；提交阈值 = RealFlip.COMMIT_P ── */
function _flipTo(page, v0) {
  var to = page === 'bedroom' ? 1 : 0;
  if (Math.abs(_p - to) < 0.001) {
    _p = to; _page = page; _savePage(_pet.skin, page);
    _applyPose(); _renderOnce();
    return;
  }
  if (_reduced) {
    _p = to; _page = page; _savePage(_pet.skin, page);
    _applyPose(); _renderOnce();
    try { if (window.PetSfx && PetSfx.pageFlip) PetSfx.pageFlip(); } catch (e) {}
    return;
  }
  _flipAnim = { from: _p, to: to, v0: v0 || 0, t0: performance.now() };
  _ensureLoop();
}
function _settleFlip() {
  _page = _p >= 0.5 ? 'bedroom' : 'cover';
  _p = _page === 'bedroom' ? 1 : 0;
  _savePage(_pet.skin, _page);
  try { if (window.PetSfx && PetSfx.pageFlip) PetSfx.pageFlip(); } catch (e) {}
  _applyPose();
}
function _ensureLoop() {
  if (_loopOn || _disposed) return;
  _loopOn = true;
  var step = function (now) {
    if (!_loopOn) return;
    _tick(now);
    if (_loopOn) _raf = requestAnimationFrame(step);
  };
  _raf = requestAnimationFrame(step);
}
function _stopLoop() {
  _loopOn = false;
  if (_raf) { try { cancelAnimationFrame(_raf); } catch (e) {} _raf = 0; }
}
function _tick(now) {
  now = now || performance.now();
  var busy = false;
  if (_flipAnim) {
    var R = rf();
    var dur = (R && R.flipMs) || FLIP_MS;
    var el = now - _flipAnim.t0;
    if (el >= dur) { _p = _flipAnim.to; _flipAnim = null; _settleFlip(); }
    else if (R && R.hermiteRelease) _p = R.hermiteRelease(_flipAnim.from, _flipAnim.v0, _flipAnim.to, dur, el);
    else _p = lerp(_flipAnim.from, _flipAnim.to, easeIO(el / dur));
    _p = clamp01(_p);
    busy = true;
  }
  if (_stretch) busy = true;
  if (_page === 'bedroom' && !_reduced) busy = true; /* 呼吸 */
  _applyPose();
  _petPose(now);
  if (_renderer && _scene && _camera) _renderer.render(_scene, _camera);
  if (!busy) { _loopOn = false; _raf = 0; }
}

/* ── 点按 / 拖拽：pointer 事件；横向拖跟手，松手按阈值提交或弹回 ── */
function _bindPointer(el) {
  var drag = null;
  el.addEventListener('pointerdown', function (ev) {
    if (!_open || _flipAnim) return;
    try { el.setPointerCapture(ev.pointerId); } catch (e) {}
    var r = el.getBoundingClientRect();
    _grabH = clamp01((ev.clientY - r.top) / Math.max(1, r.height));
    drag = { x0: ev.clientX, y0: ev.clientY, t0: performance.now(), p0: _p, moved: 0, dragging: false };
  });
  el.addEventListener('pointermove', function (ev) {
    if (!drag) return;
    var dx = ev.clientX - drag.x0;
    drag.moved = Math.max(drag.moved, Math.abs(dx) + Math.abs(ev.clientY - drag.y0));
    if (!drag.dragging && drag.moved > TAP_PX) drag.dragging = true;
    if (drag.dragging) {
      /* 封面往回翻过头 = 合上书（向右拖 40px 以上）。 */
      if (_page === 'cover' && drag.p0 <= 0 && dx > 40) { drag = null; close(); return; }
      _p = clamp01(drag.p0 - dx / 220);
      _applyPose();
      _renderOnce();
    }
  });
  var up = function (ev) {
    if (!drag) return;
    var d = drag; drag = null;
    if (!d.dragging) { _onTap(ev); return; }
    var dt = Math.max(1, performance.now() - d.t0) / 1000;
    var v = (_p - d.p0) / dt;
    var commit = (_p >= COMMIT_P) || (v > FLING_V);
    _flipTo(commit ? 'bedroom' : 'cover', v);
  };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', function () { drag = null; });
}
function _onTap(ev) {
  if (!_renderer || !_scene || !_camera || !_raycaster) return;
  var r = _renderer.domElement.getBoundingClientRect();
  _pointer.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
  _raycaster.setFromCamera(_pointer, _camera);
  var targets = [_pose.petMesh, _pose.coverA, _pose.coverB, _pose.pageBlock].filter(Boolean);
  var hits = _raycaster.intersectObjects(targets, false);
  if (!hits.length) return;
  var obj = hits[0].object;
  if (obj === _pose.petMesh) { _onPetTap(); return; }
  _flipTo(_page === 'cover' ? 'bedroom' : 'cover', 0);
}
function _onPetTap() {
  if (_page !== 'bedroom') return;
  try { if (window.PetSfx && PetSfx.poke) PetSfx.poke(); } catch (e) {}
  if (_reduced) { _petAsleep = !_petAsleep; _applyPose(); _renderOnce(); return; }
  _stretch = { t0: performance.now() };
  _ensureLoop();
}

/* ── 退出与清理 ── */
function close() {
  if (!_open) return false;
  _open = false;
  _stopLoop();
  _flipAnim = null;
  var ov = _overlay;
  var finish = function () {
    _disposeGL();
    _teardownOverlay();
    _reverseZoom();
  };
  if (!ov || _reduced) { finish(); return true; }
  var fired = false;
  var go = function () { if (fired) return; fired = true; finish(); };
  ov.addEventListener('transitionend', go, { once: true });
  setTimeout(go, 500); /* 看门狗：淡出 transitionend 万一丢了，照常清理。 */
  ov.style.opacity = '0';
  return true;
}
function _disposeGL() {
  _stopLoop();
  try { if (_resizeHandler) window.removeEventListener('resize', _resizeHandler); } catch (e) {}
  _resizeHandler = null;
  try {
    if (_scene) _scene.traverse(function (o) {
      if (o.geometry) { try { o.geometry.dispose(); } catch (e) {} }
      if (o.material) {
        var ms = Array.isArray(o.material) ? o.material : [o.material];
        ms.forEach(function (m) {
          try { if (m.map) m.map.dispose(); } catch (e) {}
          try { m.dispose(); } catch (e) {}
        });
      }
    });
  } catch (e) {}
  _textures.forEach(function (t) { try { t.dispose(); } catch (e) {} });
  _textures = []; _geoms = []; _mats = [];
  try {
    if (_renderer) {
      _renderer.dispose();
      if (_renderer.forceContextLoss) _renderer.forceContextLoss();
      if (_renderer.domElement && _renderer.domElement.parentNode) _renderer.domElement.parentNode.removeChild(_renderer.domElement);
    }
  } catch (e) {}
  _renderer = null; _scene = null; _camera = null; _pose = {};
  _raycaster = null; _pointer = null;
  _disposed = true;
}


/* ── 宠物日记：木框 + 小画 + 一行字，每天一条，存在本机 ── */
var DIARY_KEY = 'phone_pet_diary_v1';
function _diaryLoad() {
  try { var v = JSON.parse(localStorage.getItem(DIARY_KEY) || 'null'); return Array.isArray(v) ? v : []; } catch (e) { return []; }
}
function _diarySave(list) {
  try { localStorage.setItem(DIARY_KEY, JSON.stringify((list || []).slice(0, 30))); } catch (e) {}
}
function _diaryToday() {
  var d = new Date();
  return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
}
function _diaryDateLabel(ds) {
  var p = (ds || '').split('-');
  if (p.length !== 3) return ds || '';
  return (+p[1]) + '月' + (+p[2]) + '日';
}
function _diaryCat() {
  var c = null;
  try { if (window.GroupW && GroupW.catLoad) c = GroupW.catLoad() || null; } catch (e) {}
  if (!c) { try { var o = JSON.parse(localStorage.getItem('otome_home_v1') || 'null'); c = (o && o.pet) || null; } catch (e2) {} }
  return c || {};
}
function _diaryWeather() {
  try {
    if (window.AFWeather && AFWeather.loadCache) {
      var c = AFWeather.loadCache();
      if (c && isFinite(+c.temp)) return +c.temp;
    }
  } catch (e) {}
  return null;
}
function _diaryMakeText(name, temp, cat) {
  var w, s;
  if (temp == null) w = '今天天气不错，' + name + '在屋里转了一圈。';
  else if (temp >= 24) w = '今天暖和，' + name + '在窗边晒了会太阳。';
  else if (temp >= 18) w = '今天不冷不热，' + name + '在屋里转了一圈。';
  else if (temp >= 12) w = '今天有点凉，' + name + '找了个暖和的角落趴着。';
  else w = '今天很冷，' + name + '缩在被窝里没出来。';
  var sat = +cat.satiety, mood = +cat.mood, aff = +cat.affection;
  if (isFinite(sat) && sat < 40) s = '有点饿了，等着喂食。';
  else if (isFinite(mood) && mood >= 75) s = '心情很好，玩了一下午。';
  else if (isFinite(mood) && mood < 40) s = '今天有点蔫蔫的，提不起劲。';
  else if (isFinite(aff) && aff >= 80) s = '越来越粘人了，走到哪跟到哪。';
  else s = '吃得饱饱的，心情也不错。';
  return w + s;
}
function _diaryEnsureToday() {
  var list = _diaryLoad();
  var today = _diaryToday();
  if (list.length && list[0].d === today) return list;
  var pet = _currentPet();
  var cat = _diaryCat();
  var temp = _diaryWeather();
  list.unshift({ d: today, text: _diaryMakeText(pet.name || '阿橘', temp, cat), temp: temp });
  _diarySave(list);
  return list;
}
function _diaryPicHTML(pet) {
  var img = (pet && pet.img) || '';
  if (img) return '<div class="phb-diary-pic"><img src="' + esc(img) + '" alt=""></div>';
  return '<div class="phb-diary-pic"><div class="phb-diary-noname">' + esc((pet && pet.name) || '阿橘') + '</div></div>';
}
function _diaryOpen() {
  if (!_diaryPanel) return;
  var list = _diaryEnsureToday();
  var pet = _currentPet();
  var first = list[0] || { d: _diaryToday(), text: '' };
  var html = '<button class="phb-diary-close" type="button" aria-label="关闭日记">×</button>' +
    '<div class="phb-diary-frame">' +
      '<i class="phb-diary-nail" style="left:8px;"></i><i class="phb-diary-nail" style="right:8px;"></i>' +
      _diaryPicHTML(pet) +
      '<div class="phb-diary-paper">' +
        '<div class="phb-diary-title">' + esc(pet.name || '阿橘') + '的日记</div>' +
        '<div class="phb-diary-date">' + esc(_diaryDateLabel(first.d)) + (first.temp != null ? ' · ' + first.temp + '°C' : '') + '</div>' +
        '<div class="phb-diary-text">' + esc(first.text) + '</div>' +
      '</div>' +
    '</div>';
  if (list.length > 1) {
    html += '<div class="phb-diary-list"><h3>以前的日记</h3>';
    list.slice(1).forEach(function (it) {
      html += '<div class="phb-diary-item"><b>' + esc(_diaryDateLabel(it.d)) + '</b>' + esc(it.text || '') + '</div>';
    });
    html += '</div>';
  }
  _diaryPanel.innerHTML = html;
  _diaryPanel.style.display = '';
  var c = _diaryPanel.querySelector('.phb-diary-close');
  if (c) c.addEventListener('click', function () { _diaryClose(); });
}
function _diaryClose() {
  if (_diaryPanel) _diaryPanel.style.display = 'none';
}

/* ── 对外 ── */
function _testState() {
  return {
    open: _open, page: _page, p: +_p.toFixed(3),
    pet: _pet ? { skin: _pet.skin, id: _pet.id, name: _pet.name } : null,
    hasRenderer: !!_renderer, hasScene: !!_scene, reduced: _reduced,
    coverTitle: _pet ? _coverTitle() : null,
    stretching: !!_stretch, petAsleep: _petAsleep, diaryOpen: !!(_diaryPanel && _diaryPanel.style.display !== 'none'),
    petRot: _pose.petPivot ? +_pose.petPivot.rotation.x.toFixed(3) : null,
    zoomActive: !!_zoom, zoomDone: _zoomDone, threeDone: _threeDone
  };
}
function _petScreenPos() {
  if (!_renderer || !_camera || !_pose.petMesh) return null;
  try {
    var v = new _three.Vector3();
    _pose.petMesh.getWorldPosition(v);
    v.project(_camera);
    var r = _renderer.domElement.getBoundingClientRect();
    return { x: Math.round(r.left + (v.x + 1) / 2 * r.width), y: Math.round(r.top + (1 - v.y) / 2 * r.height) };
  } catch (e) { return null; }
}
window.PetHomeBook = {
  open: open,
  close: close,
  isOpen: function () { return _open; },
  state: _testState,
  flipTo: function (page) {
    if (!_open) return false;
    if (page !== 'bedroom' && page !== 'cover') return false;
    _flipTo(page, 0);
    return true;
  },
  _test: {
    state: _testState,
    flipTo: function (page) { return window.PetHomeBook.flipTo(page); },
    pet: function () { return _pet; },
    petScreenPos: _petScreenPos
  }
};
})();
