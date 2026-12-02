/* ── 收藏 · 集装箱码头（GROUP-DEPOT）──
 * IIFE，只暴露一个 window.GroupDepot；CSS 选择器用 wdep- 前缀。
 * 效果照 Nadia's Depot：陶土页上奶油巨字“收藏”，一堆集装箱坐在字上，顶上一条
 * 轨道 + 天车；点一个箱子 → 天车开过去 → 放缆 → 抓住 → 吊到顶中放大 → 两扇门
 * 像对开门一样打开 → 里面直接就是口袋视图（js/86 的 DOM，只换皮，逻辑不动）。
 *
 * 动作时间线（方案自定值，prompt §§4–7 缺失）：点箱子（150ms 点按反馈）→ 天车行走
 * （350–700ms，按距离）→ 放缆（400ms）→ 抓取（150ms）→ 吊起 + 放大（650ms）
 * → 开门（550ms，左门先 60ms）→ 停 250ms → 口袋淡入（250ms）。合计约 2.4 秒。
 * 合上逆序约 1.5 秒。
 *
 * 几何（竖屏子页，正交相机，世界单位 = overlay CSS px，原点 = overlay 中心）：
 * 箱子 118×84×40（×k，k = W/400；不用方案 118×58——2:1 的箱子按 0.86W 放大后
 * 只有 0.42W 高，装不下口袋内容，1.4:1 才够高，见汇报）；吊起后前脸宽 0.86W，
 * 高按比例；门开 105°，门在屏幕上占的斜边由口袋矩形扣掉（口袋 = 开口内径，
 * 不是整张前脸）；相机全程正对（不倾斜），口袋矩形才能算死。
 * 3D 只负责码头 + 吊车 + 开门那一下；口袋永远是 DOM（js/86）。
 * 技术：vendored r128（window.THREE），不用 CDN import map；圆角用
 * vendor/rounded-box-geometry-r128.js（没有就回退 BoxGeometry）。
 * WebGL 失败 / js/89 被拦时 GroupCollection.open() 走 DOM 扁平网格回退。 */
(function () {
  'use strict';
  var T = window.THREE;
  var RM = false;
  try { RM = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}

  /* ── 常量 ── */
  var TERRA = '#E27657';
  var CREAM = '#F6EDE1';
  var INSIDE = '#1A1D2B';
  var STEEL = '#E4E1DC';
  var BOLT = '#9b968f';
  var ROD = '#d8d3cb';
  var NAVY = '#1F2E5C';
  var DOOR_ANGLE = 105 * Math.PI / 180; /* 开门角度 */
  var BW = 118, BH = 84, BD = 40; /* 箱子（设计 px，W=400 时） */
  var GROUND_FRAC = 0.78; /* 地面线：overlay 高度的 78% */
  var PARK_CABLE = 24; /* 收起时缆绳长度 */

  var _mounted = false, _overlay = null, _layer = null, _body = null;
  var _W = 390, _H = 700, _k = 1, _headH = 54, _railScreenY = 110, _railY = 0, _groundY = 0;
  var _renderer = null, _scene = null, _camera = null, _raycaster = null;
  var _pile = null, _trolley = null, _cable = null, _spreader = null, _rail = null;
  var _cableLen = PARK_CABLE, _parkX = 0;
  var _entries = []; /* {id, folder, group, doorL, doorR, labelCanvas, texL, texR, matL, matR, bodyMat, home, ghost} */
  var _ghost = null;
  var _st = 'depot'; /* depot | busy | open */
  var _openId = null, _attached = null, _dirty = false, _lastSig = '';
  var _pileX = 0, _maxShift = 0, _dragging = false, _velX = 0, _inertiaGen = 0;
  var _tweens = [], _raf = 0, _lastTick = 0, _ro = null;
  var _geos = [], _mats = [], _texs = [];
  var _matCache = {};
  var _bumpTex = null;

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeInOut(p) { return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; }
  function easeIn(p) { return p * p; }
  function easeOut(p) { return 1 - Math.pow(1 - p, 3); }
  function hashSeed(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }

  /* ── 颜色 ── */
  function parseColor(v) {
    if (!v) return null;
    v = String(v).trim();
    if (v.charAt(0) === '#') {
      if (v.length === 4) return '#' + v[1] + v[1] + v[2] + v[2] + v[3] + v[3];
      return v.slice(0, 7);
    }
    var m = v.match(/rgba?\(([^)]+)\)/);
    if (m) {
      var p = m[1].split(',').map(function (x) { return Math.round(parseFloat(x)) || 0; });
      return '#' + p.slice(0, 3).map(function (n) { var s = Math.max(0, Math.min(255, n)).toString(16); return s.length < 2 ? '0' + s : s; }).join('');
    }
    return null;
  }
  function themeAccent() {
    try {
      var el = _overlay || document.documentElement;
      var v = window.getComputedStyle(el).getPropertyValue('--gv-accent');
      return parseColor(v) || '#34363b';
    } catch (e) { return '#34363b'; }
  }
  function shade(hex, f) {
    var n = parseInt(hex.slice(1), 16);
    var r = clamp(Math.round(((n >> 16) & 255) * f), 0, 255);
    var g = clamp(Math.round(((n >> 8) & 255) * f), 0, 255);
    var b = clamp(Math.round((n & 255) * f), 0, 255);
    return '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0');
  }
  function luminance(hex) {
    var n = parseInt(hex.slice(1), 16);
    var r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  }
  function inkFor(hex) { return luminance(hex) > 0.6 ? NAVY : '#FFFFFF'; }

  /* ── 小补间（减动效时 dur 归零，直接到位）── */
  function tween(dur, ease, update, done) {
    if (RM || !dur || dur <= 0) { try { update(1); } catch (e) {} if (done) { try { done(); } catch (e2) {} } return null; }
    var tw = { t: 0, dur: dur, ease: ease || easeInOut, update: update, done: done };
    _tweens.push(tw);
    return tw;
  }
  function stepTweens(dt) {
    for (var i = _tweens.length - 1; i >= 0; i--) {
      var tw = _tweens[i];
      tw.t += dt;
      var p = Math.min(1, tw.t / tw.dur);
      try { tw.update(tw.ease(p)); } catch (e) {}
      if (p >= 1) { _tweens.splice(i, 1); if (tw.done) { try { tw.done(); } catch (e2) {} } }
    }
  }
  function seq(steps, done) {
    var i = 0;
    (function next() {
      if (i >= steps.length) { if (done) done(); return; }
      var s = steps[i++];
      /* 根因修：step 自带的 done（挂天车 / 放回 pile）必须跑，否则箱子留在错误的父级里。 */
      tween(s.dur, s.ease, s.update, function () { if (s.done) s.done(); next(); });
    })();
  }

  /* ── 贴图 ── */
  function bumpTexture() {
    if (_bumpTex) return _bumpTex;
    var cv = document.createElement('canvas'); cv.width = 64; cv.height = 64;
    var c = cv.getContext('2d');
    c.fillStyle = '#808080'; c.fillRect(0, 0, 64, 64);
    for (var x = 0; x < 64; x += 8) {
      var g = c.createLinearGradient(x, 0, x + 8, 0);
      g.addColorStop(0, '#3a3a3a'); g.addColorStop(0.5, '#c8c8c8'); g.addColorStop(1, '#3a3a3a');
      c.fillStyle = g; c.fillRect(x, 0, 8, 64);
    }
    var t = new T.CanvasTexture(cv);
    t.wrapS = T.RepeatWrapping; t.wrapT = T.RepeatWrapping; t.repeat.set(3, 1);
    _texs.push(t); _bumpTex = t;
    return t;
  }
  /* 箱面标签：一张 canvas，左半是名（左门）、右半是计数 + 收藏戳（右门）。 */
  function drawLabel(entry) {
    var cv = entry.labelCanvas;
    var c = cv.getContext('2d');
    var color = entry.color;
    var ink = inkFor(color);
    var count = entry.count;
    c.clearRect(0, 0, 640, 256);
    c.fillStyle = color; c.fillRect(0, 0, 640, 256);
    var x;
    for (x = 0; x < 640; x += 16) {
      c.fillStyle = 'rgba(255,255,255,0.05)'; c.fillRect(x, 0, 4, 256);
      c.fillStyle = 'rgba(0,0,0,0.06)'; c.fillRect(x + 8, 0, 4, 256);
    }
    var name = entry.name.length > 8 ? entry.name.slice(0, 8) + '…' : entry.name;
    c.fillStyle = ink; c.textBaseline = 'middle'; c.textAlign = 'left';
    var fs = 62;
    try { c.fontStretch = '125%'; } catch (e) {}
    c.font = '900 ' + fs + 'px Archivo, "PingFang SC", "Microsoft YaHei", sans-serif';
    while (c.measureText(name).width > 296 && fs > 26) {
      fs -= 4;
      c.font = '900 ' + fs + 'px Archivo, "PingFang SC", "Microsoft YaHei", sans-serif';
    }
    c.fillText(name, 24, 108);
    c.font = '800 42px Manrope, "PingFang SC", "Microsoft YaHei", sans-serif';
    c.fillText(count + ' 张', 352, 92);
    c.strokeStyle = ink; c.lineWidth = 3;
    c.strokeRect(352, 138, 118, 52);
    c.font = '800 28px Manrope, "PingFang SC", "Microsoft YaHei", sans-serif';
    c.fillText('收 藏', 364, 165);
    entry.texL.needsUpdate = true;
    entry.texR.needsUpdate = true;
  }
  function makeLabelTextures(entry) {
    var cv = document.createElement('canvas'); cv.width = 640; cv.height = 256;
    entry.labelCanvas = cv;
    var texL = new T.CanvasTexture(cv);
    var texR = new T.CanvasTexture(cv);
    texL.repeat.set(0.5, 1); texL.offset.set(0, 0);
    texR.repeat.set(0.5, 1); texR.offset.set(0.5, 0);
    texL.anisotropy = 4; texR.anisotropy = 4;
    _texs.push(texL); _texs.push(texR);
    entry.texL = texL; entry.texR = texR;
    drawLabel(entry);
  }

  /* ── 材质缓存（按色）── */
  function bodyMat(color, dim) {
    var key = color + (dim ? '|dim' : '');
    if (_matCache[key]) return _matCache[key];
    var m = new T.MeshStandardMaterial({
      color: dim ? shade(color, 0.92) : color,
      roughness: 0.78, metalness: 0.05, bumpMap: bumpTexture(), bumpScale: 1.2
    });
    _mats.push(m); _matCache[key] = m;
    return m;
  }
  function beamMat(color, dim) {
    var key = color + (dim ? '|dim' : '') + '|beam';
    if (_matCache[key]) return _matCache[key];
    var m = new T.MeshStandardMaterial({ color: shade(color, dim ? 0.66 : 0.72), roughness: 0.7, metalness: 0.08 });
    _mats.push(m); _matCache[key] = m;
    return m;
  }
  function cornerMat() {
    if (_matCache.corner) return _matCache.corner;
    var m = new T.MeshStandardMaterial({ color: '#2b2b30', roughness: 0.6, metalness: 0.2 });
    _mats.push(m); _matCache.corner = m;
    return m;
  }
  function insideMat() {
    if (_matCache.inside) return _matCache.inside;
    var m = new T.MeshStandardMaterial({ color: INSIDE, roughness: 0.95, metalness: 0 });
    _mats.push(m); _matCache.inside = m;
    return m;
  }
  function steelMat() {
    if (_matCache.steel) return _matCache.steel;
    var m = new T.MeshStandardMaterial({ color: STEEL, roughness: 0.38, metalness: 0.1 });
    _mats.push(m); _matCache.steel = m;
    return m;
  }

  /* ── 箱子工厂 ── */
  function roundedBox(w, h, d, r) {
    if (T.RoundedBoxGeometry) {
      try { var g = new T.RoundedBoxGeometry(w, h, d, 2, r); _geos.push(g); return g; } catch (e) {}
    }
    var g2 = new T.BoxGeometry(w, h, d); _geos.push(g2); return g2;
  }
  function box(w, h, d) { var g = new T.BoxGeometry(w, h, d); _geos.push(g); return g; }
  function mesh(geo, mat) {
    var m = new T.Mesh(geo, mat);
    m.castShadow = true;
    return m;
  }
  function makeContainer(folder, count) {
    var color = (folder && folder.color) ? folder.color : themeAccent();
    var entry = {
      id: folder.id, name: folder.name, kind: folder.kind, color: color, count: count,
      group: new T.Group(), ghost: false, home: null
    };
    var g = entry.group;
    var bw = BW * _k, bh = BH * _k, bd = BD * _k;
    /* 四壁（前后敞开：前面是门，后面就是 DOM 口袋）+ 顶梁底梁 + 角件 */
    var wallL = mesh(box(2, bh, bd), bodyMat(color, false)); wallL.position.set(-(bw / 2 - 1), 0, 0); wallL.userData.part = 'body'; g.add(wallL);
    var wallR = mesh(box(2, bh, bd), bodyMat(color, false)); wallR.position.set(bw / 2 - 1, 0, 0); wallR.userData.part = 'body'; g.add(wallR);
    var wallT = mesh(box(bw, 2, bd), bodyMat(color, false)); wallT.position.set(0, bh / 2 - 1, 0); wallT.userData.part = 'body'; g.add(wallT);
    var wallB = mesh(box(bw, 2, bd), bodyMat(color, false)); wallB.position.set(0, -(bh / 2 - 1), 0); wallB.userData.part = 'body'; g.add(wallB);
    var beamT = mesh(box(bw + 2, 5, bd + 2), beamMat(color, false)); beamT.position.set(0, bh / 2 + 1, 0); beamT.userData.part = 'beam'; g.add(beamT);
    var beamB = mesh(box(bw + 2, 5, bd + 2), beamMat(color, false)); beamB.position.set(0, -(bh / 2 + 1), 0); beamB.userData.part = 'beam'; g.add(beamB);
    var cg = box(5, 5, 5);
    [[-1, -1, -1], [1, -1, -1], [-1, 1, -1], [1, 1, -1], [-1, -1, 1], [1, -1, 1], [-1, 1, 1], [1, 1, 1]].forEach(function (s) {
      var c = mesh(cg, cornerMat());
      c.position.set(s[0] * (bw / 2 - 1), s[1] * (bh / 2 - 1), s[2] * (bd / 2 - 1));
      g.add(c);
    });
    /* 两扇门：铰链在左右竖边，标签一分为二画在门外侧（左门是名，右门是计数 + 戳）。
     * 门比半宽多 2、向中间各挪 1.5：两门在正中交叠 3 个单位，堵住接缝——
     * 否则箱子无后壁，点正中时射线从缝里穿空、什么都点不中（见 smoke）。右叶
     * 整体前移 0.6，交叠处不 z-fight；开门时两叶向外分开，不会相撞。 */
    makeLabelTextures(entry);
    var doorGeo = roundedBox(bw / 2 + 2, bh - 4, 2, 1.5);
    var rodGeo = new T.CylinderGeometry(1.1, 1.1, bh - 12, 8); _geos.push(rodGeo);
    entry.matL = new T.MeshBasicMaterial({ map: entry.texL }); _mats.push(entry.matL);
    entry.matR = new T.MeshBasicMaterial({ map: entry.texR }); _mats.push(entry.matR);
    var doorSide = bodyMat(color, false);
    function makeDoor(side) { /* side: -1 左门，+1 右门 */
      var pivot = new T.Group();
      pivot.position.set(side * bw / 2, 0, bd / 2 + (side > 0 ? 0.6 : 0));
      var mats = [doorSide, doorSide, doorSide, doorSide, side < 0 ? entry.matL : entry.matR, insideMat()];
      var d = mesh(doorGeo, mats);
      d.position.set(-side * (bw / 4 + 1.5), 0, 0);
      pivot.add(d);
      [-1, 1].forEach(function (o) {
        var rod = mesh(rodGeo, new T.MeshStandardMaterial({ color: ROD, roughness: 0.4, metalness: 0.3 }));
        _mats.push(rod.material);
        rod.position.set(-side * (bw / 4 + 1.5) + o * (bw / 8), 0, 1.8);
        pivot.add(rod);
      });
      g.add(pivot);
      return pivot;
    }
    entry.doorL = makeDoor(-1);
    entry.doorR = makeDoor(1);
    g.userData.entry = entry;
    return entry;
  }
  function makeGhost() {
    var g = new T.Group();
    var bw = BW * _k, bh = BH * _k, bd = BD * _k;
    var wire = new T.Mesh(
      box(bw, bh, bd),
      new T.MeshBasicMaterial({ color: '#ffffff', wireframe: true, transparent: true, opacity: 0.55 })
    );
    _mats.push(wire.material);
    g.add(wire);
    var cv = document.createElement('canvas'); cv.width = 256; cv.height = 128;
    var c = cv.getContext('2d');
    c.clearRect(0, 0, 256, 128);
    c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 6; c.lineCap = 'round';
    c.beginPath(); c.moveTo(128, 28); c.lineTo(128, 76); c.moveTo(104, 52); c.lineTo(152, 52); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.9)';
    c.font = '800 24px Manrope, "PingFang SC", sans-serif'; c.textAlign = 'center';
    c.fillText('新建', 128, 112);
    var tex = new T.CanvasTexture(cv); _texs.push(tex);
    var face = new T.Mesh(
      new T.PlaneGeometry(bw - 10, (bw - 10) / 2),
      new T.MeshBasicMaterial({ map: tex, transparent: true })
    );
    _mats.push(face.material); _geos.push(face.geometry);
    face.position.set(0, 0, bd / 2 + 0.5);
    g.add(face);
    var entry = { id: null, name: '', color: '#ffffff', count: 0, group: g, ghost: true, home: null };
    g.userData.entry = entry;
    return entry;
  }

  /* ── 堆法 ── */
  function slotFor(i) {
    var col, row;
    if (i < 3) { row = 0; col = i; }
    else if (i < 6) { row = 1; col = i - 3; }
    else { row = (i % 2 === 0) ? 0 : 1; col = 3 + Math.floor((i - 6) / 2); }
    return { x: (0.18 + col * 0.32) * _W - _W / 2, y: _groundY + (row ? 30 : 0), row: row };
  }
  function layoutPile() {
    if (!_pile) return;
    var folders = readFolders();
    _entries.forEach(function (e, i) {
      var s = slotFor(i);
      var h = hashSeed(e.id || 'ghost');
      var ry = (((h % 9) - 4) * Math.PI) / 180;
      var rz = (((h % 7) - 3) * 0.5 * Math.PI) / 180;
      var sc = s.row ? 0.92 : 1;
      e.home = { x: s.x, y: s.y + (BH * _k) / 2 * sc, z: 0, ry: ry, rz: rz, scale: sc, row: s.row };
      if (e.group.parent !== _pile || _st !== 'busy') {
        /* 只有不在吊车手里的箱子才按槽位放；吊着的箱子别动。 */
        if (!_attached || _attached !== e) {
          e.group.position.set(s.x, e.home.y, 0);
          e.group.rotation.set(0, ry, rz);
          e.group.scale.setScalar(sc);
        }
      }
      if (s.row) {
        /* 后排暗 8%（按槽位换材质，来回移动时能换回来）。 */
        e.group.children.forEach(function (ch) {
          if (ch.userData.part === 'body') ch.material = bodyMat(e.color, true);
          else if (ch.userData.part === 'beam') ch.material = beamMat(e.color, true);
        });
      } else {
        e.group.children.forEach(function (ch) {
          if (ch.userData.part === 'body') ch.material = bodyMat(e.color, false);
          else if (ch.userData.part === 'beam') ch.material = beamMat(e.color, false);
        });
      }
    });
    /* 拖动范围：内容宽 − 视口宽 */
    var last = slotFor(Math.max(0, _entries.length - 1));
    var contentRight = last.x + (BW * _k) / 2 + 24;
    var contentLeft = slotFor(0).x - (BW * _k) / 2 - 24;
    _maxShift = Math.max(0, (contentRight - contentLeft) - _W);
    _pileX = clamp(_pileX, -_maxShift, 0);
    _pile.position.x = _pileX;
    var gl = _layer && _layer.querySelector('.wdep-gl');
    if (gl) gl.classList.toggle('wdep-drag', _maxShift > 0 && _st === 'depot');
  }
  function readFolders() {
    try {
      var t = window.GroupCollection && GroupCollection._test ? GroupCollection._test() : null;
      if (t && !t.error && Array.isArray(t.folders)) return t.folders;
    } catch (e) {}
    return [];
  }
  function rebuildPile() {
    if (!_pile) return;
    /* 只清箱子组（几何/材质是共享缓存，不 dispose，只清标签贴图和门面材质）。 */
    _entries.forEach(function (e) {
      if (e.texL) { try { e.texL.dispose(); } catch (err) {} }
      if (e.texR) { try { e.texR.dispose(); } catch (err) {} }
      if (e.matL) { try { e.matL.dispose(); } catch (err2) {} }
      if (e.matR) { try { e.matR.dispose(); } catch (err3) {} }
      if (e.group.parent) e.group.parent.remove(e.group);
    });
    _entries = [];
    var folders = readFolders();
    folders.forEach(function (f) {
      _entries.push(makeContainer(f, f.n || 0));
    });
    _ghost = makeGhost();
    _entries.push(_ghost);
    _entries.forEach(function (e) { _pile.add(e.group); });
    layoutPile();
    updateEyebrow(folders.length);
  }
  function updateEyebrow(n) {
    var el = _layer && _layer.querySelector('.wdep-eyebrow');
    if (el) el.textContent = '收藏 · ' + n + ' 个箱子 · 2026';
  }

  /* ── 吊车 ── */
  function positionCable() {
    if (!_cable || !_spreader) return;
    _cable.scale.y = Math.max(1, _cableLen);
    _cable.position.y = -_cableLen / 2;
    _spreader.position.y = -_cableLen;
  }
  function trolleyX() { return _trolley ? _trolley.position.x : 0; }
  function setTrolleyX(x) { if (_trolley) _trolley.position.x = x; }
  function boxWorldX(entry) {
    if (entry.group.parent === _pile) return _pileX + entry.group.position.x;
    if (entry.group.parent === _trolley) return _trolley.position.x;
    return entry.group.position.x;
  }
  function boxTopWorldY(entry) {
    var sc = entry.group.scale.x || 1;
    return entry.group.position.y + (BH * _k * sc) / 2;
  }
  function reachLen(entry) {
    /* 缆绳要伸到箱顶：轨道 y − 箱顶 y（箱子还在 pile 里时按槽位算）。 */
    var topY = entry.home ? (entry.home.y + (BH * _k * entry.home.scale) / 2) : boxTopWorldY(entry);
    return Math.max(30, _railY - topY);
  }
  function hoistLen() {
    var hoistedTop = _H / 2 - (_railScreenY + 30);
    return Math.max(24, _railY - hoistedTop);
  }
  function hoistScale() { return (0.86 * _W) / (BW * _k); }
  function hoistCenterY() {
    var hoistedH = 0.86 * _W * (BH / BW);
    var topScreen = _railScreenY + 30;
    return _H / 2 - (topScreen + hoistedH / 2);
  }
  function pocketRect() {
    var hoistedW = 0.86 * _W;
    var hoistedH = hoistedW * (BH / BW);
    var sliver = (hoistedW / 2) * Math.abs(Math.cos(DOOR_ANGLE));
    var topScreen = _railScreenY + 30;
    var headH = _headH;
    return {
      left: Math.round(0.07 * _W + sliver),
      top: Math.round(topScreen + 4 - headH),
      width: Math.round(hoistedW - 2 * sliver),
      height: Math.round(hoistedH - 8)
    };
  }
  function findEntry(id) {
    for (var i = 0; i < _entries.length; i++) if (_entries[i].id === id) return _entries[i];
    return null;
  }

  function pickContainer(id) {
    if (!_mounted || _st !== 'depot') return;
    var entry = findEntry(id);
    if (!entry || entry.ghost) return;
    _st = 'busy';
    var targetX = _pileX + entry.home.x;
    var startX = trolleyX();
    var dist = Math.abs(targetX - startX);
    var walkDur = clamp(350 + (dist / Math.max(1, _W)) * 350, 350, 700);
    var startLen = _cableLen;
    var reach = reachLen(entry);
    var hs = hoistScale();
    var hc = hoistCenterY();
    var hl = hoistLen();
    var homeScale = entry.home.scale;
    seq([
      { /* 1 点按反馈 */
        dur: 150, ease: easeOut, update: function (p) {
          var s = homeScale * (1 + 0.04 * Math.sin(p * Math.PI));
          entry.group.scale.setScalar(s);
        }
      },
      { /* 2 天车行走 */
        dur: walkDur, update: function (p) { setTrolleyX(lerp(startX, targetX, p)); }
      },
      { /* 3 放缆 */
        dur: 400, ease: easeIn, update: function (p) {
          _cableLen = lerp(startLen, reach, p);
          positionCable();
        }
      },
      { /* 4 抓取：提一下 + 挂到天车上 */
        dur: 150, ease: easeOut, update: function (p) {
          entry.group.position.y = entry.home.y + 4 * Math.sin(p * Math.PI);
        },
        done: function () {
          _trolley.attach(entry.group);
          _attached = entry;
        }
      },
      { /* 5 吊起 + 放大 + 回正 */
        dur: 650, update: function (p) {
          setTrolleyX(lerp(targetX, 0, p));
          _cableLen = lerp(reach, hl, p);
          positionCable();
          var s = lerp(homeScale, hs, p);
          entry.group.scale.setScalar(s);
          entry.group.rotation.y = lerp(entry.home.ry, 0, p);
          entry.group.rotation.z = lerp(entry.home.rz, 0, p);
          entry.group.position.y = -(_cableLen + (BH * _k * s) / 2);
          entry.group.position.x = 0;
        }
      },
      { /* 6 开门：左门先 60ms */
        dur: 550, update: function (p) {
          var pl = clamp(p * 550 / (550 - 60), 0, 1);
          var pr = clamp((p * 550 - 60) / (550 - 60), 0, 1);
          entry.doorL.rotation.y = -DOOR_ANGLE * easeInOut(pl);
          entry.doorR.rotation.y = DOOR_ANGLE * easeInOut(pr);
        }
      },
      { /* 7 停一下，开口袋 */
        dur: 250, update: function () {}
      }
    ], function () {
      _st = 'open';
      _openId = id;
      if (_overlay) _overlay.classList.add('wdep-pocket');
      var gl = _layer && _layer.querySelector('.wdep-gl');
      if (gl) gl.classList.remove('wdep-drag');
      try {
        if (window.GroupCollection && GroupCollection._depot && GroupCollection._depot.openFolder) GroupCollection._depot.openFolder(id, pocketRect());
      } catch (e) {}
    });
  }

  function closeContainer() {
    if (!_mounted || _st !== 'open') return;
    var entry = findEntry(_openId);
    if (!entry) { _st = 'depot'; _openId = null; return; }
    _st = 'busy';
    var homeX = _pileX + entry.home.x;
    var homeScale = entry.home.scale;
    var homeLen = reachLen(entry);
    var startX = trolleyX();
    var startLen = _cableLen;
    var startScale = entry.group.scale.x;
    /* 口袋先淡出 */
    var pv = _overlay && _overlay.querySelector('.wcol-pocket-view');
    if (pv && !RM) {
      pv.style.transition = 'opacity .2s ease';
      pv.style.opacity = '0';
    }
    seq([
      { dur: RM ? 0 : 200, update: function () {} },
      {
        dur: 1, update: function () {
          try { if (window.GroupCollection && GroupCollection._showDepot) GroupCollection._showDepot(); } catch (e) {}
          if (_overlay) _overlay.classList.remove('wdep-pocket');
        }
      },
      { /* 门合上 */
        dur: 450, update: function (p) {
          entry.doorL.rotation.y = -DOOR_ANGLE * (1 - easeInOut(p));
          entry.doorR.rotation.y = DOOR_ANGLE * (1 - easeInOut(p));
        }
      },
      { /* 降回原位 */
        dur: 550, update: function (p) {
          setTrolleyX(lerp(startX, homeX, p));
          _cableLen = lerp(startLen, homeLen, p);
          positionCable();
          var s = lerp(startScale, homeScale, p);
          entry.group.scale.setScalar(s);
          entry.group.rotation.y = lerp(0, entry.home.ry, p);
          entry.group.rotation.z = lerp(0, entry.home.rz, p);
          entry.group.position.y = -(_cableLen + (BH * _k * s) / 2);
          entry.group.position.x = 0;
        },
        done: function () {
          _pile.attach(entry.group);
          _attached = null;
          entry.group.position.set(entry.home.x, entry.home.y, 0);
          entry.group.rotation.set(0, entry.home.ry, entry.home.rz);
          entry.group.scale.setScalar(entry.home.scale);
          entry.doorL.rotation.y = 0;
          entry.doorR.rotation.y = 0;
        }
      },
      { /* 收缆 + 天车回停放位 */
        dur: 400, update: function (p) {
          _cableLen = lerp(homeLen, PARK_CABLE, p);
          positionCable();
          setTrolleyX(lerp(homeX, _parkX, p));
        }
      }
    ], function () {
      _st = 'depot';
      _openId = null;
      if (_dirty) { _dirty = false; refresh(true); }
      layoutPile();
    });
  }

  function dropIn(newId) {
    if (!_mounted) return;
    var folders = readFolders();
    var f = null;
    folders.forEach(function (x) { if (x.id === newId) f = x; });
    if (!f) return;
    refresh(true); /* 强制重建 + 更新签名 */
    var entry = findEntry(newId);
    if (!entry) return;
    _st = 'busy';
    /* 先把 pile 滑到新槽位看得见的地方 */
    var slotX = entry.home.x;
    var wantPileX = clamp(0.05 * _W - slotX, -_maxShift, 0);
    var startPileX = _pileX;
    var startTX = _parkX;
    setTrolleyX(_W / 2 + 80);
    _cableLen = 60;
    positionCable();
    _trolley.attach(entry.group);
    _attached = entry;
    entry.group.position.set(0, -(_cableLen + (BH * _k) / 2), 0);
    entry.group.rotation.set(0, 0, 0);
    entry.group.scale.setScalar(1);
    var targetX = _pileX + slotX;
    seq([
      { /* pile 先滑到位 */
        dur: 300, update: function (p) {
          _pileX = lerp(startPileX, wantPileX, p);
          _pile.position.x = _pileX;
        }
      },
      { /* 天车吊着新箱子从右侧进来 */
        dur: 600, update: function (p) {
          setTrolleyX(lerp(_W / 2 + 80, _pileX + slotX, p));
          entry.group.position.y = -(_cableLen + (BH * _k) / 2);
        }
      },
      { /* 轻轻放下 + 弹一下 */
        dur: 300, ease: easeIn, update: function (p) {
          _cableLen = lerp(60, reachLen(entry), p);
          positionCable();
          entry.group.position.y = -(_cableLen + (BH * _k) / 2);
        },
        done: function () {
          _pile.attach(entry.group);
          _attached = null;
          entry.group.position.set(entry.home.x, entry.home.y, 0);
          entry.group.rotation.set(0, entry.home.ry, entry.home.rz);
          entry.group.scale.setScalar(entry.home.scale);
        }
      },
      {
        dur: 150, ease: easeOut, update: function (p) {
          var s = entry.home.scale * (1 - 0.06 * Math.sin(p * Math.PI));
          entry.group.scale.setScalar(s);
        }
      },
      { /* 收缆回位 */
        dur: 300, update: function (p) {
          _cableLen = lerp(reachLen(entry), PARK_CABLE, p);
          positionCable();
          setTrolleyX(lerp(_pileX + slotX, _parkX, p));
        }
      }
    ], function () {
      _st = 'depot';
      layoutPile();
      try {
        if (window.GroupCollection) { /* toast 走 js/86 的路子 */
          var o = document.getElementById('wx-fav-overlay');
          if (o) {
            var t = o.querySelector('.wcol-toast'); if (t) t.remove();
            t = document.createElement('div'); t.className = 'wcol-toast'; t.textContent = '已新建';
            o.appendChild(t);
            setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 1600);
          }
        }
      } catch (e) {}
    });
  }

  /* ── 刷新：签名没变就跳过；箱子吊着时只记 dirty ── */
  function sigOf(folders) {
    return folders.map(function (f) { return f.id + '|' + f.name + '|' + (f.color || '') + '|' + (f.n || 0); }).join(';');
  }
  function refresh(force) {
    if (!_mounted) return;
    var folders = readFolders();
    var sig = sigOf(folders);
    if (!force && sig === _lastSig) return;
    _lastSig = sig;
    if (_st !== 'depot') { _dirty = true; updateEyebrow(folders.length); return; }
    rebuildPile();
  }
  /* 改色实时生效：口袋开着时 refresh() 只记 _dirty 不重建，箱子颜色不会变；
   * 这里直接给这个箱子换材质（壁/梁按所在排暗 8%，门面始终满色，与建箱时一致），
   * 标签还是旧名——改名要重画门面贴图，等合上后 refresh 重建时一起换。 */
  function recolor(id) {
    if (!_mounted) return;
    var entry = findEntry(id);
    if (!entry || entry.ghost) return;
    var folders = readFolders();
    var f = null; folders.forEach(function (x) { if (x.id === id) f = x; });
    if (!f) return;
    var c = f.color ? f.color : themeAccent();
    entry.color = c;
    var dim = !!(entry.home && entry.home.row);
    entry.group.children.forEach(function (ch) {
      if (ch.userData.part === 'body') ch.material = bodyMat(c, dim);
      else if (ch.userData.part === 'beam') ch.material = beamMat(c, dim);
    });
    var side = bodyMat(c, false);
    [entry.doorL, entry.doorR].forEach(function (pivot) {
      if (!pivot) return;
      var d = pivot.children[0];
      if (d && Array.isArray(d.material)) d.material = [side, side, side, side, d.material[4], d.material[5]];
    });
  }

  /* ── 巨字 ── */
  function sizeWord() {
    var el = _layer && _layer.querySelector('.wdep-word');
    if (!el) return;
    var span = el.firstChild;
    try {
      var cv = document.createElement('canvas');
      var c = cv.getContext('2d');
      var fs = 100;
      c.font = '900 ' + fs + 'px Archivo, "PingFang SC", sans-serif';
      try { c.fontStretch = '125%'; } catch (e) {}
      var w100 = c.measureText('收藏').width || 140;
      fs = Math.round(((_W * 1.005) / w100) * 100);
      c.font = '900 ' + fs + 'px Archivo, "PingFang SC", sans-serif';
      var m = c.measureText('收藏');
      var fA = m.fontBoundingBoxAscent || m.actualBoundingBoxAscent || fs * 0.72;
      var fD = m.fontBoundingBoxDescent || m.actualBoundingBoxDescent || fs * 0.2;
      var baseGap = Math.round(35 * _k);
      var bottom = baseGap - ((fs - (fA + fD)) / 2 + fD);
      span.style.fontSize = fs + 'px';
      el.style.bottom = Math.round(bottom) + 'px';
      el.style.left = Math.round(-_W * 0.004) + 'px';
    } catch (e) {
      span.style.fontSize = Math.round(_W * 0.7) + 'px';
      el.style.bottom = '0px';
    }
  }

  /* ── 场景搭建 ── */
  function buildScene() {
    var renderer;
    try {
      renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    } catch (e) { return false; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(_W, _H, false);
    try { renderer.outputEncoding = T.sRGBEncoding; } catch (e) {}
    renderer.shadowMap.enabled = true;
    try { renderer.shadowMap.type = T.PCFSoftShadowMap; } catch (e) {}
    _renderer = renderer;

    _scene = new T.Scene();
    _camera = new T.OrthographicCamera(-_W / 2, _W / 2, _H / 2, -_H / 2, 0.1, 1200);
    _camera.position.set(0, 0, 600);
    _camera.lookAt(0, 0, 0);
    _raycaster = new T.Raycaster();

    var hemi = new T.HemisphereLight(0xfff2e0, 0xc96a4a, 0.85);
    _scene.add(hemi);
    var dir = new T.DirectionalLight(0xffffff, 1.0);
    dir.position.set(140, 260, 320);
    dir.castShadow = true;
    dir.shadow.mapSize.set(1024, 1024);
    dir.shadow.camera.left = -_W / 2 - 60;
    dir.shadow.camera.right = _W / 2 + 60;
    dir.shadow.camera.top = _H / 2 + 60;
    dir.shadow.camera.bottom = -_H / 2 - 60;
    dir.shadow.camera.near = 10;
    dir.shadow.camera.far = 900;
    _scene.add(dir);
    _scene.add(dir.target);
    dir.target.position.set(0, -40, 0);

    /* 接影背板（竖着的，相机正对才能看见）+ 地面线 */
    var catcher = new T.Mesh(
      new T.PlaneGeometry(_W + 120, _H + 120),
      new T.ShadowMaterial({ opacity: 0.22 })
    );
    _geos.push(catcher.geometry); _mats.push(catcher.material);
    catcher.position.set(0, 0, -46);
    catcher.receiveShadow = true;
    _scene.add(catcher);
    var strip = new T.Mesh(
      box(_W + 8, 3, 4),
      new T.MeshStandardMaterial({ color: '#c96a4a', roughness: 0.9, metalness: 0 })
    );
    _mats.push(strip.material);
    strip.position.set(0, _groundY - 1.5, 0);
    _scene.add(strip);

    /* 轨道 + 螺栓（都挂在 _rail 组里，组 y = 轨道高，resize 只移组）。 */
    _rail = new T.Group();
    var railBar = mesh(box(_W + 8, 6, 8), steelMat());
    railBar.position.set(0, 0, -6);
    _rail.add(railBar);
    var boltGeo = new T.CylinderGeometry(1.6, 1.6, 2, 8); _geos.push(boltGeo);
    var boltMat = new T.MeshStandardMaterial({ color: BOLT, roughness: 0.5, metalness: 0.3 }); _mats.push(boltMat);
    for (var i = 0; i < 12; i++) {
      var b = new T.Mesh(boltGeo, boltMat);
      b.rotation.x = Math.PI / 2;
      b.position.set(-_W / 2 + 16 + i * ((_W - 32) / 11), 0, -1);
      _rail.add(b);
    }
    _rail.position.y = _railY;
    _scene.add(_rail);

    /* 天车 */
    _trolley = new T.Group();
    var block = mesh(box(30, 14, 10), steelMat());
    block.position.set(0, -8, 0);
    _trolley.add(block);
    var wheelGeo = new T.CylinderGeometry(4.5, 4.5, 3, 12); _geos.push(wheelGeo);
    [-10, 10].forEach(function (x) {
      var w = new T.Mesh(wheelGeo, steelMat());
      w.rotation.z = Math.PI / 2;
      w.position.set(x, 7, 0);
      _trolley.add(w);
    });
    _cable = new T.Mesh(box(2, 1, 2), new T.MeshStandardMaterial({ color: '#3a3340', roughness: 0.6, metalness: 0.2 }));
    _mats.push(_cable.material); _geos.push(_cable.geometry);
    _trolley.add(_cable);
    _spreader = mesh(box(44, 4, 6), steelMat());
    _trolley.add(_spreader);
    _trolley.position.set(_parkX, _railY, 0);
    _scene.add(_trolley);
    positionCable();

    _pile = new T.Group();
    _scene.add(_pile);
    rebuildPile();
    return true;
  }

  /* ── 指针：点选 / 横向拖 / 长按 420ms 菜单 ── */
  var _pd = null, _lpTimer = 0, _lpFired = false, _lpEntry = null;
  function canvasPos(ev) {
    var r = _renderer.domElement.getBoundingClientRect();
    return { x: ev.clientX - r.left, y: ev.clientY - r.top, rect: r };
  }
  function raycastAt(cx, cy) {
    if (!_raycaster || !_camera) return null;
    var nx = (cx / _W) * 2 - 1;
    var ny = -((cy / _H) * 2 - 1);
    _raycaster.setFromCamera({ x: nx, y: ny }, _camera);
    var hits = _raycaster.intersectObjects(_pile.children, true);
    for (var i = 0; i < hits.length; i++) {
      var o = hits[i].object;
      while (o) {
        if (o.userData && o.userData.entry) return o.userData.entry;
        o = o.parent;
      }
    }
    return null;
  }
  function clearLongPress() {
    if (_lpTimer) { clearTimeout(_lpTimer); _lpTimer = 0; }
    _lpEntry = null;
  }
  function bindPointer() {
    var cv = _renderer.domElement;
    cv.addEventListener('pointerdown', function (ev) {
      if (!_mounted || _st === 'busy') return;
      /* 根因：惯性循环是闭包里的 rAF 递归，旧循环不认新拖拽——连续拖会叠加
         多个方向相反的惯性循环互相打架，pile 滑很久不停。按下即换代，旧循环下一帧自停。 */
      _inertiaGen++;
      var p = canvasPos(ev);
      _pd = { x: p.x, y: p.y, pileX: _pileX, t: Date.now() };
      _dragging = false; _velX = 0; _lpFired = false;
      clearLongPress();
      if (_st === 'depot') {
        var hit = raycastAt(p.x, p.y);
        if (hit && !hit.ghost) {
          _lpEntry = hit;
          _lpTimer = setTimeout(function () {
            _lpTimer = 0;
            if (!_pd || _dragging) return;
            _lpFired = true;
            try { if (navigator.vibrate) navigator.vibrate(10); } catch (e) {}
            try { if (window.GroupCollection && GroupCollection.openFolderSheet) GroupCollection.openFolderSheet(_lpEntry.id); } catch (e2) {}
          }, 420);
        }
      }
      try { cv.setPointerCapture(ev.pointerId); } catch (e) {}
    });
    cv.addEventListener('pointermove', function (ev) {
      if (!_pd) return;
      var p = canvasPos(ev);
      var dx = p.x - _pd.x;
      if (!_dragging && Math.abs(dx) > 8) {
        _dragging = true;
        clearLongPress();
        try { if (_renderer) _renderer.shadowMap.autoUpdate = false; } catch (e) {}
      }
      if (_dragging) {
        if (_maxShift > 0) {
          var nx = _pd.pileX + dx;
          if (nx > 0) nx = nx * 0.4;
          if (nx < -_maxShift) nx = -_maxShift + (nx + _maxShift) * 0.4;
          _pileX = nx;
          _pile.position.x = _pileX;
          _velX = dx * 0.12;
        }
      }
    });
    function up(ev) {
      if (!_pd) return;
      var wasDrag = _dragging;
      var lp = _lpFired;
      clearLongPress();
      var p = canvasPos(ev);
      _pd = null; _dragging = false;
      try { if (_renderer) { _renderer.shadowMap.autoUpdate = true; _renderer.shadowMap.needsUpdate = true; } } catch (e) {}
      if (_st !== 'depot' && _st !== 'open') return;
      if (wasDrag) {
        /* 惯性 + 回弹（带换代：新 pointerdown 换代后，旧循环下一帧自停，不再打架） */
        var v = _velX, gen = _inertiaGen;
        (function inertia() {
          if (!_mounted || gen !== _inertiaGen) return;
          if (Math.abs(v) < 0.4) {
            if (_pileX > 0 || _pileX < -_maxShift) {
              tween(220, easeOut, function (q) {
                if (gen !== _inertiaGen) return;
                _pileX = lerp(_pileX, clamp(_pileX, -_maxShift, 0), q);
                _pile.position.x = _pileX;
              });
            }
            return;
          }
          _pileX += v;
          if (_pileX > 40) _pileX = 40;
          if (_pileX < -_maxShift - 40) _pileX = -_maxShift - 40;
          _pile.position.x = _pileX;
          v *= 0.92;
          requestAnimationFrame(inertia);
        })();
        return;
      }
      if (lp) return;
      if (_st === 'open') { closeContainer(); return; }
      var hit = raycastAt(p.x, p.y);
      if (!hit) return;
      if (hit.ghost) {
        try { if (window.GroupCollection && GroupCollection.newFolder) GroupCollection.newFolder(); } catch (e) {}
        return;
      }
      pickContainer(hit.id);
    }
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', function () { _pd = null; _dragging = false; clearLongPress(); });
  }

  /* ── 挂载 / 尺寸 / 循环 / 销毁 ── */
  function measure() {
    var o = _overlay;
    _W = (o && o.clientWidth) || 390;
    _H = (o && o.clientHeight) || 700;
    _k = _W / 400;
    var head = o && o.querySelector('.wcol-head-slot');
    _headH = (head && head.firstElementChild && head.firstElementChild.offsetHeight) || 54;
    _railScreenY = _headH + Math.round(0.08 * _H);
    _railY = _H / 2 - _railScreenY;
    _groundY = _H / 2 - GROUND_FRAC * _H;
    _parkX = -_W / 2 + 44;
  }
  function buildDom() {
    var layer = _overlay.querySelector('.wdep-layer');
    if (!layer) {
      layer = document.createElement('div');
      layer.className = 'wdep-layer';
      layer.style.cssText = 'position:absolute;inset:0;z-index:2;pointer-events:none;';
      _overlay.appendChild(layer);
    }
    _layer = layer;
    layer.innerHTML = '';
    var word = document.createElement('div');
    word.className = 'wdep-word';
    word.appendChild(document.createElement('span')).textContent = '收藏';
    layer.appendChild(word);
    var gl = document.createElement('div');
    gl.className = 'wdep-gl';
    gl.style.pointerEvents = 'auto';
    layer.appendChild(gl);
    var pill = document.createElement('div');
    pill.className = 'wdep-pill';
    pill.textContent = '选一个箱子 ↓';
    layer.appendChild(pill);
    var brow = document.createElement('div');
    brow.className = 'wdep-eyebrow';
    layer.appendChild(brow);
    var k = _k;
    pill.style.right = Math.round(34 * k) + 'px';
    pill.style.top = Math.round(_railScreenY + 26 * k) + 'px';
    brow.style.left = Math.round(35 * k) + 'px';
    brow.style.top = Math.round(_railScreenY + 26 * k) + 'px';
  }
  function onResize() {
    if (!_mounted) return;
    measure();
    if (_camera) {
      _camera.left = -_W / 2; _camera.right = _W / 2;
      _camera.top = _H / 2; _camera.bottom = -_H / 2;
      _camera.updateProjectionMatrix();
    }
    if (_renderer) _renderer.setSize(_W, _H, false);
    sizeWord();
    var pill = _layer && _layer.querySelector('.wdep-pill');
    if (pill) { pill.style.right = Math.round(34 * _k) + 'px'; pill.style.top = Math.round(_railScreenY + 26 * _k) + 'px'; }
    var brow = _layer && _layer.querySelector('.wdep-eyebrow');
    if (brow) { brow.style.left = Math.round(35 * _k) + 'px'; brow.style.top = Math.round(_railScreenY + 26 * _k) + 'px'; }
    if (_rail) _rail.position.y = _railY;
    if (_trolley) _trolley.position.y = _railY;
    layoutPile();
    if (_st === 'open' && _openId) {
      /* 吊着的箱子按新尺寸贴回吊起位（缆长、缩放重算，tick 的跟随会接住 y）。 */
      var entry = findEntry(_openId);
      if (entry) {
        _cableLen = hoistLen();
        positionCable();
        entry.group.scale.setScalar(hoistScale());
      }
      var pv = _overlay && _overlay.querySelector('.wcol-pocket-view');
      var r = pocketRect();
      if (pv) {
        pv.style.left = r.left + 'px'; pv.style.top = r.top + 'px';
        pv.style.width = r.width + 'px'; pv.style.height = r.height + 'px';
      }
    }
  }
  function tick() {
    if (!_mounted) return;
    _raf = requestAnimationFrame(tick);
    /* 真实 dt（夹 50ms）：低帧率下动画按墙钟走，不慢动作。 */
    var now = Date.now();
    var dt = _lastTick ? Math.min(50, now - _lastTick) : 16.7;
    _lastTick = now;
    stepTweens(dt);
    /* 吊着的箱子跟缆绳走 */
    if (_attached) {
      var s = _attached.group.scale.x || 1;
      _attached.group.position.y = -(_cableLen + (BH * _k * s) / 2);
      _attached.group.position.x = 0;
    }
    if (_renderer && _scene && _camera) {
      try { _renderer.render(_scene, _camera); } catch (e) {}
    }
  }
  function mount(overlay) {
    if (_mounted) return true;
    if (!T) return false;
    _overlay = overlay;
    measure();
    buildDom();
    var ok = false;
    try { ok = buildScene(); } catch (e) { ok = false; }
    if (!ok) return false;
    var gl = _layer.querySelector('.wdep-gl');
    gl.appendChild(_renderer.domElement);
    _overlay.classList.add('wdep-on');
    sizeWord();
    bindPointer();
    try {
      if (document.fonts && document.fonts.load) {
        document.fonts.load('900 40px Archivo');
        document.fonts.load('800 20px Manrope');
        document.fonts.ready.then(function () {
          sizeWord();
          _entries.forEach(function (e) { if (!e.ghost) drawLabel(e); });
        });
      }
    } catch (e) {}
    if (window.ResizeObserver) {
      try {
        _ro = new ResizeObserver(function () { onResize(); });
        _ro.observe(_overlay);
      } catch (e) { _ro = null; }
    }
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    _mounted = true;
    _st = 'depot';
    _raf = requestAnimationFrame(tick);
    return true;
  }
  function dispose() {
    _mounted = false;
    if (_raf) { try { cancelAnimationFrame(_raf); } catch (e) {} _raf = 0; }
    _tweens = []; _lastTick = 0;
    clearLongPress();
    _pd = null;
    window.removeEventListener('resize', onResize);
    window.removeEventListener('orientationchange', onResize);
    if (_ro) { try { _ro.disconnect(); } catch (e) {} _ro = null; }
    if (_overlay) {
      _overlay.classList.remove('wdep-on');
      _overlay.classList.remove('wdep-pocket');
    }
    if (_scene) {
      try {
        _scene.traverse(function (o) {
          if (o.geometry) { try { o.geometry.dispose(); } catch (e) {} }
          if (o.material) {
            var ms = Array.isArray(o.material) ? o.material : [o.material];
            ms.forEach(function (m) { try { if (m.map) { try { m.map.dispose(); } catch (e2) {} } m.dispose(); } catch (e3) {} });
          }
        });
      } catch (e) {}
    }
    _texs.forEach(function (t) { try { t.dispose(); } catch (e) {} });
    _geos.forEach(function (g) { try { g.dispose(); } catch (e) {} });
    _mats.forEach(function (m) { try { m.dispose(); } catch (e) {} });
    _texs = []; _geos = []; _mats = []; _matCache = {}; _bumpTex = null;
    if (_renderer) { try { _renderer.dispose(); } catch (e) {} }
    _renderer = null; _scene = null; _camera = null; _raycaster = null;
    _pile = null; _trolley = null; _cable = null; _spreader = null; _rail = null;
    _entries = []; _ghost = null;
    _attached = null; _openId = null; _st = 'depot'; _dirty = false; _lastSig = '';
    _pileX = 0; _maxShift = 0; _cableLen = PARK_CABLE;
    if (_layer) { try { _layer.innerHTML = ''; } catch (e) {} }
    _layer = null; _overlay = null; _body = null;
  }

  /* ── 供 smoke 定位箱子（overlay 坐标）── */
  function boxCenter(id) {
    var e = findEntry(id);
    if (!e) return null;
    var wx, wy;
    if (e.group.parent === _trolley) { wx = _trolley.position.x; wy = _railY - (_cableLen + (BH * _k * e.group.scale.x) / 2); }
    else { wx = _pileX + e.group.position.x; wy = e.group.position.y; }
    return { x: Math.round(wx + _W / 2), y: Math.round(_H / 2 - wy), w: Math.round(BW * _k * e.group.scale.x), h: Math.round(BH * _k * e.group.scale.x) };
  }

  window.GroupDepot = {
    mount: mount,
    dispose: dispose,
    refresh: refresh,
    recolor: recolor,
    pickContainer: pickContainer,
    closeContainer: closeContainer,
    dropIn: dropIn,
    isMounted: function () { return _mounted; },
    isOpen: function () { return _mounted && _st === 'open'; },
    boxCenter: boxCenter,
    _test: function () {
      return {
        mounted: _mounted, state: _st, W: _W, H: _H, openId: _openId, pileX: _pileX, maxShift: _maxShift,
        railY: _railY, railScreenY: _railScreenY, headH: _headH, cableLen: _cableLen, k: _k,
        trolleyY: _trolley ? _trolley.position.y : null,
        attached: _attached ? { ly: +_attached.group.position.y.toFixed(1), s: +_attached.group.scale.x.toFixed(3), parentIsTrolley: _attached.group.parent === _trolley } : null,
        boxes: _entries.map(function (e) {
          var c = boxCenter(e.id);
          return { id: e.id, ghost: !!e.ghost, name: e.name, color: e.color, count: e.count, cx: c ? c.x : null, cy: c ? c.y : null, door: (e.doorL ? +e.doorL.rotation.y.toFixed(2) : null) };
        })
      };
    }
  };
})();
