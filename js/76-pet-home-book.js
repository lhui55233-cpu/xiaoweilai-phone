/* js/76-pet-home-book.js — 折纸公寓书：封面 + 四间正方形方间 + 片尾卡（wave 3 重做）
 * 参考视频：小红书 丙丙大王《折纸公寓》（38.19s）；运动规格见
 * ~/workspace/your_files/paper-apartment-motion-spec.md（逐帧实测，未猜）。
 * IIFE，只暴露一个 window.PetHomeBook；内部 CSS 选择器用 phb- 前缀。
 * Three.js 复用 GroupPET.ensureThree(false)（懒加载 CDN three@0.128.0，15s 超时；
 * 离线/超时 = 诚实报“没联网，书打不开”，不假装 3D）。不引入新依赖，不导外部模型。
 * 折叠数学复用两套现成的纯函数，不写第三套（只借数学，不借它们的 stage/管线）：
 *  · 卷曲：window.RealFlip（js/00:21151）：curlBend / curlRadius / droop /
 *    foldTiltDeg / easeSineInOut / hermiteRelease / COMMIT_P / FLING_V；
 *  · 立体折叠：GroupPET.fold（js/58 §4）：pageAngles / pageRotations / floorApex。
 * 相机：PerspectiveCamera（fov 25°，近等距），进屋是相机沿视线推近（dolly，有视差），
 * 不是正交收窄视口；拖动只翻页，不转视角。
 * 房间是正方形方间（地板 1.15×1.15，左墙 + 后墙，两面墙交于后角，右侧扇形页边），
 * 照视频：一页一间房，共 4 间（卧室/厨房/浴室/阳台）+ 封面 + 片尾卡 = 6 站。
 * 封面标题 = [猫名]的公寓（共享猫 name，打开书时现读）；书里画的永远是当前领养
 * 的那只宠物（打开书时按 GroupPET.currentModel() 取 MARKET 项，图片皮肤用图、
 * 像素皮肤用 FIX2 idle 帧画 CanvasTexture、抠图皮肤用 localStorage data-URL）。
 * 宠物只在卧室出现（站立纸片，点按伸懒腰）；其余房间没有宠物（照视频）。
 * 房间状态按宠物分（localStorage phb_page_<skinId> = cover | bedroom | kitchen |
 * bath | balcony；片尾卡不记页，记回阳台）。
 * 家具全部是立在地面上的平面纸卡（第三折）：只有房间完全打开时才立起来，
 * 合上就躺平；墙、窗、书架、画都画进墙面 Canvas 纹理里（水彩纸纹生成器）。
 * 开场（照视频，无加载条、无缩放）：封面淡入 0.3s → 封面旋转打开 0.4s（linear）+
 * 房间升起 0.55s（ease-out，两拍，共 0.95s，实测 1.20–2.17s）；打开后如记页在卧室之后，自动快翻到那间。
 * 翻页 1.1s（ease-in-out + 卷曲），页眉在约 55% 处切换；拖动跟手，松手按阈值
 * COMMIT_P 0.35 / 甩速 FLING_V 0.4 提交或弹回。底色按房间走，进阳台时浅绿网格 →
 * 深紫夜空 crossfade 0.5s（CSS transition，实测 27.50–28.00s）。冰箱/玻璃门灯是离散事件（各进一次），
 * 浴缸气泡随机闪烁 + 缓慢漂移（无固定周期），锅蒸汽是画上去的静态白烟，不做动画。
 * 减 motion：翻页/开场改瞬切，环境动画（呼吸/气泡/星星）静止。退出时清 rAF、
 * 清纹理、清 renderer。音效：翻页走 PetSfx.pageFlip()，点宠物走 PetSfx.poke()
 *（均守卫；配乐 bookMusic/bookStop 是后面的步骤，PetSfx 里还没有，本波不调）。 */
(function () {
'use strict';

/* ── 常量 ── */
var W = 0.575, D = 1.15, H = 0.9; /* 半页宽 / 进深 / 墙高（世界单位）；地板 2W×D = 正方形 */
var CAM_OFF_Y = 0.36; /* 相机取景纵向偏移：书垂直居中。0 时房间中心仍比视口中心高约 74px（墙比地板在屏上占的纵向多，视觉中心在取景目标上方），+0.36 把它推回正中。_buildScene 与 _resize 共用，改一处即两处。 */
var CAM_FOV = 25; /* 透视相机视场角（度）：25° 近等距，dolly 推近时有轻微视差、房间不变形；太宽会透视变形，太窄则推近无视差。 */
var STOPS = ['cover', 'bedroom', 'kitchen', 'bath', 'balcony', 'endcard'];
var ROOM = {
  bedroom: { kicker: '东 EAST / BEDROOM', title: '卧室', sub: '晨光落在被面，床头还有没读完的书。', no: '01 / 04', tint: '#D8D2C8' },
  kitchen: { kicker: '南 SOUTH / KITCHEN', title: '厨房', sub: '小锅在炉上，桌上插着刚买的花。', no: '02 / 04', tint: '#DDD5C2' },
  bath: { kicker: '西 WEST / BATH', title: '浴室', sub: '浴缸里有细泡，绿格瓷砖透着凉意。', no: '03 / 04', tint: '#CFDDD3' },
  balcony: { kicker: '北 NORTH / BALCONY', title: '阳台', sub: '月亮升到栏杆上方，几盏窗灯还亮着。', no: '04 / 04', tint: '#2E2A4A' }
};
var HINTS = {
  cover: '点一下封面，进屋',
  bedroom: '点小房子翻页 · 点房间进屋',
  kitchen: '点小房子翻页 · 点冰箱试试',
  bath: '点小房子翻页 · 点房间进屋',
  balcony: '点小房子翻页 · 再翻就是结尾',
  endcard: '点小房子回阳台'
};
/* 进屋放大后（全屏家里）的提示。 */
var HINTS_ZOOM = {
  bedroom: '点小房子翻页 · 点家具试试',
  kitchen: '点小房子翻页 · 点锅盖试试',
  bath: '点小房子翻页 · 点浴缸试试',
  balcony: '点小房子翻页 · 点玻璃门试试'
};
var TINT_COVER = '#E9E5DF';
var OPEN_MS = 950, TURN_MS = 1100, CATCHUP_MS = 700; /* 开场 0.95s：封面翻开（前 70%）+ 房间同步立起，相机后段推近；房间之间翻页 1.1s（参考视频约 1s） */
var COMMIT_P = 0.35, FLING_V = 0.4, TAP_PX = 8; /* 拖拽提交阈值（p≥0.35 或 fling）；页眉在叶子转到一半（f=0.5）时切换 */
var BED = {
  wallL: '#C59990', wallR: '#CFAC98', floor: '#CB9E77', rug: '#CD8887',
  blanket: '#9B8494', curtain: '#AF6C73', sky: '#D1D5C5', sun: '#FDDFC5',
  cream: '#F7EEDC', spine: '#8E3B4D', ink: '#2B2B33', dot: '#A33B4A',
  wood: '#8A6A4F', woodLight: '#A97E55', terra: '#B07A5A', leaf: '#7A9A6A'
};
var KIT = {
  wallL: '#C2AC85', wallR: '#D9CBA6', floorA: '#EFE6D2', floorB: '#8FA98A',
  counter: '#5E8A6A', counterTop: '#EFE6D2', fridge: '#E8A87C', fridgeDark: '#D18A5E',
  wood: '#8A6A4F', woodLight: '#A97E55', cream: '#F7EEDC', ink: '#2B2B33'
};
var BATH = {
  wallL: '#A8C8B8', wallR: '#B8D4C4', floorA: '#BFE0D2', floorB: '#F4F8F4',
  tub: '#D89A9E', tubDark: '#C07E84', water: '#7FB8C9', sink: '#6A9A7A',
  cream: '#F7EEDC', ink: '#2B2B33', wood: '#8A6A4F'
};
var BALC = {
  wallL: '#3A3358', wallR: '#2E2A4A', floor: '#8A7A8E', rug: '#6A5A78',
  chair: '#B08AA8', chairDark: '#8F6A88', doorWarm: '#FFD98A', doorDark: '#4A4468',
  cream: '#F7EEDC', ink: '#EDE8F5', wood: '#6A5568', leaf: '#5E8A6A'
};
var FAN_COLORS = ['#7A6AA8', '#8BA391', '#E8C86A', '#D08A9A'];

/* ── 状态 ── */
var _open = false, _busy = false, _reduced = false, _disposed = false;
var _overlay = null, _stage = null, _headCover = null, _headRoom = null, _hint = null,
    _loadBox = null, _diaryBtn = null, _diaryPanel = null, _endCard = null, _gridNight = null, _flipBtn = null,
    _items = {}, _fx = {}, _steams = [];
var _renderer = null, _scene = null, _camera = null, _three = null;
var _raf = 0, _loopOn = false, _resizeHandler = null;
var _pet = null;                 /* { skin, id, name, frame, img } */
var _pageIdx = 0;                /* 0 封面 1 卧室 2 厨房 3 浴室 4 阳台 5 片尾卡 */
var _page = 'cover';
var _roomIdx = 0;                /* 3D 场景当前显示的房间：0 无（封面）1–4 房；片尾卡时仍为 4 */
var _turn = null;                /* { from, to, mode:'open'|'turn', f, f0, target, v0, t0, dur, dragging } */
var _grabH = 0.5;                /* 拖拽抓点高度（0 顶 ~ 1 底），喂 foldTiltDeg */
var _stretch = null;             /* { t0 } 宠物伸懒腰进行中 */
var _petAsleep = false;          /* 卧室里宠物默认站着（站立纸片，像立体书里弹起来的纸片人；点按伸懒腰）。之前默认 true 让它以 1.35rad 近乎躺平在地毯上，且点按伸懒腰的 !_petAsleep 守卫永远过不去。 */
var _fridge = null;              /* { t0, phase:'open'|'hold'|'close'|'done' } 冰箱门动画 */
var _fridgeTimer = 0;            /* 厨房停留后自动开冰箱的定时器 */
var _door = null;                /* { t0 } 阳台玻璃门灯渐灭动画 */
var _doorTimer = 0;              /* 阳台停留后门灯渐灭的定时器 */
var _bubbles = [];               /* [{ mesh, mat, next, target }] 浴缸气泡 */
var _stars = [];                 /* [{ mesh, mat, next, target }] 阳台星星（极微闪） */
var _autoChain = null;           /* 开场自动链：{ target } 快翻到记页 */
var _textures = [], _geoms = [], _mats = [];
var _pose = {};                  /* 场景节点引用 */
var _roomData = {};              /* room -> { floorMat, wallLMat, wallBLMat, wallBRMat, cards, extras } */
var _allCards = [];              /* 全部房间的纸卡（供 lie-flat 动画） */
var _raycaster = null, _pointer = null;
var _zoomF = 0;                  /* 进屋放大进度：0 书尺度 / 1 全屏家；由翻页进度驱动 */
var ZOOM_HALF_W = 0.72;         /* 全屏时的横向半宽目标（书尺度 0.95）；透视 dolly 的推近终点按它算距离（d=halfW/(tan(fov/2)·aspect)）。0.66 会裁掉房间左右角（浴室镜子/洗手台出屏），0.72 刚好装下 */
var _hintZoomed = false;         /* 当前提示用的是不是全屏版 */

/* ── 小工具 ── */
function clamp01(x) { return Math.max(0, Math.min(1, x)); }
function clampIdx(i) { return Math.max(0, Math.min(STOPS.length - 1, i | 0)); }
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
  try {
    var v = localStorage.getItem('phb_page_' + (skin || 'cat'));
    if (v === 'bedroom' || v === 'kitchen' || v === 'bath' || v === 'balcony' || v === 'cover') return v;
  } catch (e) {}
  return 'cover';
}
function _savePage(skin, page) {
  try { localStorage.setItem('phb_page_' + (skin || 'cat'), page === 'endcard' ? 'balcony' : page); } catch (e) {}
}
function _coverTitle() { return (_pet ? _pet.name : _catName()) + '的公寓'; }
function _roomOfStop(idx) { return idx === 5 ? 4 : (idx === 0 ? 0 : idx); } /* 片尾卡的 3D 场景仍是阳台 */
function _tintOfStop(idx) {
  if (idx === 0) return TINT_COVER;
  if (idx === 5) return ROOM.balcony.tint;
  return ROOM[STOPS[idx]].tint;
}
function _isNightStop(idx) { return idx === 4 || idx === 5; }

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
    'background-size:28px 28px;transition:background-color .5s ease,opacity .3s ease;' +
    'font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;}' +
    '.phb-grid-night{position:absolute;inset:0;pointer-events:none;' +
    'background-image:linear-gradient(rgba(255,255,255,.07) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.07) 1px,transparent 1px);' +
    'background-size:28px 28px;opacity:0;transition:opacity .5s ease;}' +
    '.phb-stage{position:absolute;inset:0;}' +
    '.phb-stage canvas{display:block;width:100%;height:100%;touch-action:none;}' +
    '.phb-head{position:absolute;left:0;right:0;top:0;text-align:center;padding:20px 56px 0;pointer-events:none;transition:opacity .4s ease;}' +
    '.phb-kicker{font-size:12px;letter-spacing:.35em;color:#8E3B4D;font-weight:600;transition:color .6s ease;}' +
    '.phb-head h1{font-family:Georgia,"Songti SC",serif;font-size:30px;line-height:1.25;margin:6px 0 4px;color:#2B2B33;font-weight:700;transition:color .6s ease;}' +
    '.phb-sub{font-size:13px;color:#8a8580;line-height:1.6;transition:color .6s ease;}' +
    '.phb-page-no{position:absolute;top:60px;right:18px;font-size:12px;color:#8a8580;letter-spacing:.12em;transition:color .6s ease;}' +
    '.phb-overlay.phb-night .phb-kicker{color:#E8C86A;}' +
    '.phb-overlay.phb-night .phb-head h1{color:#FFF8EE;}' +
    '.phb-overlay.phb-night .phb-sub{color:#C9C4DE;}' +
    '.phb-overlay.phb-night .phb-page-no{color:#B9B4D6;}' +
    '.phb-overlay.phb-night .phb-hint{color:#B9B4D6;}' +
    '.phb-hint{position:absolute;left:0;right:0;bottom:28px;text-align:center;font-size:13px;color:#8a8580;pointer-events:none;transition:opacity .4s ease,color .6s ease;}' +
    '.phb-back{position:absolute;top:14px;width:44px;height:44px;border-radius:50%;border:1px solid #e3ddd6;background:rgba(255,253,248,.94);color:#5a4a52;font-size:20px;line-height:42px;text-align:center;padding:0;z-index:3;}' +
    '.phb-back{left:14px;}' +
    '.phb-load{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:240px;text-align:center;background:rgba(255,253,244,.96);border:1px solid #eee3d8;border-radius:14px;padding:18px 16px;box-shadow:0 8px 24px rgba(90,75,60,.12);z-index:4;}' +
    '.phb-load-txt{font-size:14px;color:#5a4a52;line-height:1.7;word-break:break-all;}' +
    '.phb-load button{margin-top:14px;border:1px solid #e3ddd6;background:#fff;border-radius:999px;padding:8px 20px;font-size:14px;color:#5a4a52;}' +
    '.phb-endcard{position:absolute;inset:0;z-index:5;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24px;background-color:#2E2A4A;' +
    'background-image:linear-gradient(rgba(255,255,255,.06) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.06) 1px,transparent 1px);background-size:28px 28px;' +
    'opacity:0;pointer-events:none;transition:opacity .9s ease;}' +
    '.phb-endcard.on{opacity:1;pointer-events:auto;}' +
    '.phb-endcard svg,.phb-endcard h2,.phb-endcard .phb-ec-sub,.phb-endcard .phb-ec-line,.phb-endcard .phb-ec-pet{opacity:0;transform:translateY(8px);transition:opacity .5s ease,transform .5s ease;}' +
    '.phb-endcard.on svg,.phb-endcard.on h2{opacity:1;transform:none;transition-delay:.05s;}' +
    '.phb-endcard.on .phb-ec-sub{opacity:1;transform:none;transition-delay:.2s;}' +
    '.phb-endcard.on .phb-ec-line{opacity:1;transform:none;transition-delay:.35s;}' +
    '.phb-endcard.on .phb-ec-pet{opacity:1;transform:none;transition-delay:.5s;}' +
    '.phb-endcard .phb-ec-star{position:absolute;color:rgba(255,248,238,.75);font-size:10px;}' +
    '.phb-endcard h2{font-family:Georgia,"Songti SC",serif;font-size:34px;color:#FFF8EE;font-weight:700;margin:18px 0 8px;}' +
    '.phb-endcard .phb-ec-sub{font-size:12px;letter-spacing:.3em;color:#B9B4D6;}' +
    '.phb-endcard .phb-ec-line{width:64px;height:1px;background:rgba(255,248,238,.4);margin:20px 0 14px;}' +
    '.phb-endcard .phb-ec-pet{font-size:15px;color:#E8C86A;line-height:1.8;}' +
    '.phb-diary-btn{position:absolute;bottom:24px;right:14px;height:38px;border-radius:999px;border:1px solid #e3ddd6;background:rgba(255,253,248,.94);color:#5a4a52;font-size:14px;padding:0 16px;z-index:3;opacity:0;transition:opacity .4s ease;}' +
    '.phb-flip-btn{position:absolute;bottom:74px;right:14px;width:52px;height:52px;border-radius:50%;border:1px solid #e3ddd6;background:rgba(255,253,248,.95);z-index:6;padding:0;box-shadow:0 4px 14px rgba(90,75,60,.18);opacity:0;pointer-events:none;transition:opacity .4s ease,transform .15s ease;}' +
    '.phb-flip-btn.on{opacity:1;pointer-events:auto;}' +
    '.phb-flip-btn:active{transform:scale(.92);}' +
    '.phb-flip-btn svg{display:block;margin:0 auto;}' +
    '.phb-diary{position:absolute;inset:0;z-index:6;background:radial-gradient(120% 55% at 50% 0%,#eef0f2 0%,#e8eaec 45%,#dbe0e4 100%);overflow-y:auto;-webkit-overflow-scrolling:touch;padding:72px 26px 40px;opacity:0;transition:opacity .3s ease;}' +
    '.phb-diary.on{opacity:1;}' +
    '.phb-diary-close{position:absolute;top:12px;right:12px;width:36px;height:36px;border-radius:50%;border:1px solid #c9ced4;background:rgba(255,255,255,.92);color:#4a5560;font-size:20px;line-height:34px;text-align:center;padding:0;z-index:8;}' +
    /* 桌上的日记本：书是一件放在桌面上的实体（四周露出桌面、柔和投影；封面磨砂、绕左脊翻开 0.8s，透过能看到里面四样东西的模糊轮廓；白名片约四分之一宽；书身是纸面 + 左书脊 + 右页边）；纸团在书外的桌面上散开摆，不在书里；每篇日记是一页，翻页 0.6s。 */
    '.phb-book{position:relative;max-width:320px;margin:0 auto;display:grid;perspective:1200px;filter:drop-shadow(0 22px 30px rgba(55,65,78,.32));}' +
    '.phb-book>*{grid-area:1/1;}' +
    '.phb-book-cover{position:relative;z-index:2;min-height:420px;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;border-radius:6px 16px 16px 6px;background:linear-gradient(155deg,rgba(255,255,255,.78) 0%,rgba(198,210,222,.50) 100%);border:1px solid rgba(255,255,255,.8);border-left:4px solid rgba(70,80,95,.30);box-shadow:0 20px 44px rgba(70,80,95,.28);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);transform-origin:left center;transition:transform .8s cubic-bezier(.65,0,.35,1),opacity .8s ease;cursor:pointer;padding:40px 22px;}' +
    /* 磨砂盖板后面四样东西的模糊轮廓（视频里透过磨砂能看到的：大简历、小便签、横票、方拍立得），各带角度和不同的浅灰调，blur 4px。 */
    '.phb-book-ghost{position:absolute;inset:0;overflow:hidden;}' +
    '.phb-book-ghost i{position:absolute;background:rgba(244,247,249,.62);border-radius:3px;filter:blur(4px);box-shadow:0 0 0 1px rgba(255,255,255,.35);}' +
    '.phb-book-ghost .g1{left:13%;top:11%;width:112px;height:148px;transform:rotate(-4deg);background:rgba(247,249,250,.68);}' +
    '.phb-book-ghost .g2{right:11%;top:19%;width:84px;height:104px;transform:rotate(5deg);background:rgba(240,244,246,.60);}' +
    '.phb-book-ghost .g3{left:9%;bottom:13%;width:150px;height:42px;transform:rotate(-2deg);background:rgba(223,230,234,.62);}' +
    '.phb-book-ghost .g4{right:13%;bottom:19%;width:62px;height:74px;transform:rotate(3deg);background:rgba(247,249,250,.66);}' +
    '.phb-book-card{position:relative;width:112px;background:#fdfdfa;border-radius:4px;box-shadow:0 10px 24px rgba(60,70,80,.22);padding:14px 10px 10px;text-align:center;transform:rotate(-1.5deg);}' +
    '.phb-book-card-name{font-family:Georgia,"Songti SC","STSong",serif;font-size:16px;font-weight:700;color:#23272b;}' +
    '.phb-book-card-sub{margin-top:6px;font-size:10px;letter-spacing:.22em;color:#7a828c;}' +
    '.phb-book-seal{display:inline-block;width:24px;height:24px;margin-top:10px;background:#b03a2e;color:#fff;font-family:Georgia,"Songti SC",serif;font-size:13px;line-height:24px;border-radius:2px;box-shadow:inset 0 0 0 2px rgba(255,255,255,.35);}' +
    '.phb-book-count{position:relative;margin-top:18px;font-size:12px;color:#7a828c;}' +
    '.phb-book-hint{position:relative;margin-top:34px;font-size:12px;color:#7a828c;border:1px solid #c9ced4;border-radius:999px;padding:6px 14px;background:rgba(255,255,255,.65);}' +
    '.phb-book.open .phb-book-cover{transform:rotateY(-160deg);opacity:0;pointer-events:none;}' +
    '.phb-book-body{visibility:hidden;background:linear-gradient(180deg,#f5f7f8 0%,#e9ebed 100%);border-radius:6px 14px 14px 6px;border-left:4px solid #c9ced4;box-shadow:inset 10px 0 14px -10px rgba(70,80,95,.35);padding:14px;}' +
    '.phb-book.open .phb-book-body{visibility:visible;animation:phb-book-in .5s ease-out;}' +
    '@keyframes phb-book-in{from{opacity:0;transform:translateY(8px);}to{opacity:1;transform:none;}}' +
    '.phb-book-pagewrap{position:relative;perspective:1200px;}' +
    '.phb-page{position:relative;}' +
    '.phb-page-leaf{position:absolute;inset:0;z-index:4;pointer-events:none;transform-origin:left center;visibility:hidden;overflow:hidden;background:linear-gradient(180deg,#f5f7f8,#e9ebed);border-radius:14px;}' +
    '.phb-page-leaf>*{height:100%;box-sizing:border-box;}' +
    /* 当前那篇是托盘顶上一张松散的纸（小宠物图 + 标题 + 正文，带倾斜），不再是占半页的主卡。 */
    '.phb-folio-lead{width:86%;margin-left:4%;background:#f7f8f9;border-radius:10px;padding:12px 14px;box-shadow:0 8px 20px rgba(60,70,80,.18);cursor:pointer;transform:rotate(var(--rot,0deg));}' +
    '.phb-folio-lead-pic{position:relative;height:64px;border-radius:8px;background:linear-gradient(180deg,#dfe6ea 0%,#eef0f2 100%);overflow:hidden;}' +
    '.phb-folio-lead-pic img{position:absolute;left:50%;bottom:0;transform:translateX(-50%);height:56px;object-fit:contain;}' +
    '.phb-folio-lead-noname{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-family:Georgia,"Songti SC",serif;font-size:26px;color:#4a5560;}' +
    '.phb-folio-lead-tag{display:inline-block;margin-top:8px;font-size:11px;letter-spacing:.2em;color:#7a828c;}' +
    '.phb-folio-lead-title{text-align:center;font-family:Georgia,"Songti SC",serif;font-size:16px;font-weight:700;color:#23272b;margin-top:4px;}' +
    '.phb-folio-lead-date{text-align:center;font-size:12px;color:#7a828c;margin-top:4px;}' +
    '.phb-folio-lead-text{margin-top:10px;padding-top:10px;border-top:1px solid #dde0e4;font-family:Georgia,"Songti SC",serif;font-size:14px;line-height:1.8;color:#3a4148;}' +
    '.phb-folio-tray{margin-top:10px;background:rgba(255,255,255,.45);border:1px solid rgba(70,80,95,.14);border-radius:14px;padding:12px;}' +
    '.phb-folio-tray-h{font-size:12px;color:#7a828c;margin-bottom:10px;}' +
    '.phb-folio-tray-grid{display:block;}' +
    /* 托盘里的纸大小不一、二维散开：宽/左移/上叠/角度由 _folioCardGeo 按位置定（宽 62–86%、左移 0–24%、上叠 34–40px 约三分之一、角度 -5°~+5°）。卡片最小高 124px、底部留白 28px：文字只占上半截，下半截空白被下一张压住，文字不会被吃掉。 */
    '.phb-folio-card{width:var(--w,80%);background:#f7f8f9;border-radius:10px;padding:10px 12px 28px;min-height:124px;box-sizing:border-box;box-shadow:0 4px 12px rgba(60,70,80,.16);transform:rotate(var(--rot,0deg));transition:transform .3s ease;cursor:pointer;margin-top:var(--mt,0);margin-left:var(--ml,0);}' +
    '.phb-folio-card:first-child{margin-top:0;}' +
    '.phb-folio-card:active{transform:rotate(var(--rot,0deg)) translateY(-2px);}' +
    '.phb-folio-card b{display:block;font-size:12px;color:#7a828c;font-weight:600;margin-bottom:2px;}' +
    '.phb-folio-card span{display:block;font-size:13px;line-height:1.7;color:#3a4148;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;}' +
    '.phb-folio-tray.shake .phb-folio-card{animation:phb-folio-shake .5s ease-out;}' +
    '@keyframes phb-folio-shake{0%,100%{transform:rotate(var(--rot,0deg));}25%{transform:rotate(calc(var(--rot,0deg) - 1.5deg));}75%{transform:rotate(calc(var(--rot,0deg) + 1.5deg));}}' +
    /* 票：按真票做的票面，只改样子、不改功能。
     * 机票 = 白底登机牌：蓝头条（航司 + BOARDING PASS）+ 姓名/航班/日期/舱位 + 大站名 + 三字码 +
     *   右侧红框登机口/登机时间/座位 + 底部一维码；车票 = 浅蓝底高铁票：左上红流水号 +
     *   大站名 + 中间车次 + 右上检票口 + 日期时间 + 车厢座位 + 二等座 + 右下二维码 + 12306 脚注。
     * 票价行程里没有，不写；距离只在详情规格表里，不上面。票根可拖撕（.phb-tk-stub），
     * 撕下后 .torn 藏票根、主票留毛边。 */
    '.phb-tk-card{width:100%;margin:-32px 0 0 0;transform:rotate(-2.5deg);display:flex;flex-direction:column;background:#d8edf7;border-radius:10px;box-shadow:0 4px 12px rgba(60,70,80,.16);overflow:hidden;}' +
    '.phb-tk-card.plane{background:#fff;}' +
    '.phb-tk-bodyrow{display:flex;flex:1;min-height:0;}' +
    '.phb-tk-main{flex:1;padding:8px 10px;min-width:0;color:#1c2b38;}' +
    '.phb-tk-top{display:flex;justify-content:space-between;align-items:baseline;gap:8px;font-size:10px;color:#5a6a76;}' +
    '.phb-tk-top .phb-tk-no{color:#c0392b;font-weight:700;letter-spacing:.5px;white-space:nowrap;}' +
    '.phb-tk-top .phb-tk-gate{font-weight:700;color:#1c2b38;white-space:nowrap;}' +
    '.phb-tk-route{display:flex;align-items:baseline;justify-content:space-between;gap:4px;margin-top:4px;}' +
    '.phb-tk-route .phb-tk-stn{font-size:16px;font-weight:800;color:#111;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;}' +
    '.phb-tk-route .phb-tk-no2{font-size:14px;font-weight:800;color:#111;white-space:nowrap;flex:none;}' +
    '.phb-tk-sub{display:flex;justify-content:space-between;gap:8px;margin-top:5px;font-size:11px;color:#33454f;}' +
    '.phb-tk-sub .phb-tk-l{white-space:normal;line-height:1.5;min-width:0;}' +
    '.phb-tk-sub .phb-tk-r{text-align:right;white-space:nowrap;flex:none;}' +
    '.phb-tk-sub small{display:block;font-size:9px;color:#7a8a96;margin-top:1px;}' +
    '.phb-tk-foot{display:flex;justify-content:space-between;align-items:flex-end;gap:8px;margin-top:6px;}' +
    '.phb-tk-foot .phb-tk-name{font-size:11px;color:#33454f;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}' +
    '.phb-tk-foot .phb-tk-name small{display:block;font-size:8px;color:#7a8a96;margin-top:2px;white-space:normal;}' +
    '.phb-tk-qr{flex:none;line-height:0;}' +
    '.phb-tk-qr svg{display:block;border:2px solid #fff;border-radius:2px;background:#fff;}' +
    '.phb-tk-head{background:#1e5aa8;color:#fff;font-size:11px;font-weight:700;padding:5px 10px;display:flex;justify-content:space-between;gap:8px;}' +
    '.phb-tk-head span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' +
    '.phb-tk-cols{display:flex;gap:8px;}' +
    '.phb-tk-col{flex:1;min-width:0;}' +
    '.phb-tk-frow{display:flex;gap:8px;}' +
    '.phb-tk-frow .phb-tk-f{flex:1;min-width:0;}' +
    '.phb-tk-f{margin-top:5px;min-width:0;}' +
    '.phb-tk-f i{display:block;font-style:normal;font-size:8px;color:#7a828c;letter-spacing:.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' +
    '.phb-tk-f b{display:block;font-size:12px;color:#222;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' +
    '.phb-tk-bprow{display:flex;align-items:flex-end;gap:5px;margin-top:5px;}' +
    '.phb-tk-bprow .phb-tk-bp{flex:1;min-width:0;}' +
    '.phb-tk-bprow .phb-tk-bp i{display:block;font-style:normal;font-size:8px;color:#7a828c;letter-spacing:.5px;white-space:nowrap;}' +
    '.phb-tk-bprow .phb-tk-bp b{font-size:15px;color:#111;white-space:nowrap;}' +
    '.phb-tk-bprow .phb-tk-bp b small{font-size:10px;color:#7a8a96;font-weight:700;}' +
    '.phb-tk-bprow .phb-tk-arrow{font-size:13px;color:#1e5aa8;flex:none;padding-bottom:1px;}' +
    '.phb-tk-side{flex:none;width:78px;}' +
    '.phb-tk-box{margin-top:5px;border:1px solid #c0392b;border-radius:2px;padding:2px 5px;}' +
    '.phb-tk-box i{display:block;font-style:normal;font-size:8px;color:#7a828c;letter-spacing:.5px;white-space:nowrap;}' +
    '.phb-tk-box b{font-size:13px;color:#222;}' +
    '.phb-tk-barcode{height:16px;margin-top:7px;background:repeating-linear-gradient(90deg,#222 0 2px,transparent 2px 4px, #222 4px 5px,transparent 5px 8px);}' +
    '.phb-tk-note{margin-top:3px;font-size:8px;color:#7a828c;}' +
    '.phb-tk-perf{width:0;border-left:2px dashed #b9bfc6;position:relative;flex:none;}' +
    '.phb-tk-perf:before,.phb-tk-perf:after{content:"";position:absolute;left:-7px;width:12px;height:12px;border-radius:50%;background:#eef0f2;}' +
    '.phb-tk-perf:before{top:-7px;}' +
    '.phb-tk-perf:after{bottom:-7px;}' +
    '.phb-tk-stub{flex:none;width:76px;background:#c2deef;text-align:center;padding:8px 5px;cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none;color:#1c2b38;}' +
    '.phb-tk-card.plane .phb-tk-stub{width:84px;background:#eef3fa;}' +
    '.phb-tk-stub:active{cursor:grabbing;}' +
    '.phb-tk-stub i{display:block;font-style:normal;font-size:8px;color:#7a8a96;letter-spacing:.4px;white-space:nowrap;overflow:hidden;}' +
    '.phb-tk-stub b{display:block;font-size:12px;color:#111;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' +
    '.phb-tk-stub em{display:block;font-style:normal;font-size:17px;font-weight:800;color:#111;margin-top:1px;}' +
    '.phb-tk-stub span{display:block;font-size:9px;color:#7a8a96;margin-top:1px;}' +
    '.phb-tk-stub .phb-tk-qr{margin-top:5px;display:flex;justify-content:center;}' +
    '.phb-tk-card.torn .phb-tk-stub{display:none;}' +
    '.phb-tk-card.torn .phb-tk-main{border-right:2px dashed #b9bfc6;}' +
    '.phb-tk-keep{display:inline-flex;align-items:center;gap:6px;margin-top:10px;background:#f4f6f7;border:1px dashed #aab2bb;border-radius:999px;padding:6px 12px;font-size:12px;color:#4a5560;cursor:pointer;}' +
    /* 桌上的纸团（在日记本外面、桌面上散开摆）：揉皱的纸——不规则边缘 + 褶皱明暗，不是光滑渐变球；白球 = 高兴那天，深蓝球 = 难过那天，暖红球 = 生气那天；点开 0.5s ease-out 展成一张完整平纸（掉的动作见 phb-sheet-drop，纸加宽到 184px、文字换行放宽）。 */
    '.phb-desk-balls{position:relative;z-index:2;max-width:320px;margin:28px auto 0;}' +
    '.phb-desk-balls-h{font-size:12px;color:#7a828c;}' +
    '.phb-desk-balls-row{position:relative;height:124px;padding:0;}' +
    '.phb-ball-wrap{position:absolute;width:52px;height:52px;}' +
    '.phb-ball{position:absolute;inset:0;border-radius:46% 54% 51% 49%/52% 47% 53% 48%;cursor:pointer;box-shadow:0 8px 16px rgba(50,60,70,.32),inset -6px -8px 14px rgba(0,0,0,.20),inset 5px 7px 10px rgba(255,255,255,.45);transition:transform .3s ease,opacity .3s ease;}' +
    '.phb-ball.happy{background:radial-gradient(circle at 28% 22%,rgba(255,255,255,.95),transparent 40%),radial-gradient(circle at 68% 30%,rgba(120,110,90,.28),transparent 34%),radial-gradient(circle at 40% 68%,rgba(120,110,90,.22),transparent 38%),radial-gradient(circle at 74% 72%,rgba(255,255,255,.7),transparent 36%),linear-gradient(115deg,transparent 44%,rgba(90,80,60,.20) 46%,transparent 48%,transparent 62%,rgba(90,80,60,.16) 64%,transparent 66%),linear-gradient(35deg,transparent 55%,rgba(90,80,60,.18) 57%,transparent 59%),radial-gradient(circle at 38% 32%,#ffffff,#ece9e0 55%,#cfc9ba);}' +
    '.phb-ball.sad{background:radial-gradient(circle at 28% 22%,rgba(255,255,255,.5),transparent 40%),radial-gradient(circle at 68% 30%,rgba(0,0,0,.38),transparent 34%),radial-gradient(circle at 40% 68%,rgba(0,0,0,.32),transparent 38%),radial-gradient(circle at 74% 72%,rgba(255,255,255,.28),transparent 36%),linear-gradient(115deg,transparent 44%,rgba(0,0,0,.32) 46%,transparent 48%,transparent 62%,rgba(0,0,0,.26) 64%,transparent 66%),linear-gradient(35deg,transparent 55%,rgba(0,0,0,.28) 57%,transparent 59%),radial-gradient(circle at 38% 32%,#6a7080,#3a3f4a 55%,#23262e);}' +
    '.phb-ball.angry{background:radial-gradient(circle at 28% 22%,rgba(255,255,255,.55),transparent 40%),radial-gradient(circle at 68% 30%,rgba(60,10,5,.35),transparent 34%),radial-gradient(circle at 40% 68%,rgba(60,10,5,.3),transparent 38%),radial-gradient(circle at 74% 72%,rgba(255,200,180,.4),transparent 36%),linear-gradient(115deg,transparent 44%,rgba(60,10,5,.3) 46%,transparent 48%,transparent 62%,rgba(60,10,5,.24) 64%,transparent 66%),linear-gradient(35deg,transparent 55%,rgba(60,10,5,.26) 57%,transparent 59%),radial-gradient(circle at 38% 32%,#d4695a,#a83c30 55%,#7c271e);}' +
    '@keyframes phb-sheet-drop{0%{transform:translate(var(--phb-tx,-50%),-50%) scale(.25) rotate(-14deg) translateY(-18px);opacity:0;}55%{transform:translate(var(--phb-tx,-50%),-50%) scale(.92) rotate(6deg) translateY(12px);opacity:1;}100%{transform:translate(var(--phb-tx,-50%),-50%) scale(1) rotate(-2deg) translateY(0);opacity:1;}}' +
    '.phb-ball-sheet{position:absolute;left:50%;top:50%;--phb-tx:-50%;width:184px;background:#f7f8f9;border-radius:6px;box-shadow:0 14px 30px rgba(50,60,70,.35);padding:12px 14px;transform:translate(-50%,-50%) scale(.25) rotate(-10deg);opacity:0;pointer-events:none;transition:transform .4s ease-in,opacity .3s ease;z-index:5;cursor:pointer;}' +
    '.phb-ball-sheet.l{left:0;--phb-tx:0;transform:translate(0,-50%) scale(.25) rotate(-10deg);}' +
    '.phb-ball-sheet.r{left:auto;right:0;--phb-tx:0;transform:translate(0,-50%) scale(.25) rotate(-10deg);}' +
    '.phb-ball-wrap.open .phb-ball{transform:scale(.2);opacity:0;pointer-events:none;}' +
    '.phb-ball-wrap.open .phb-ball-sheet{transform:translate(-50%,-50%) scale(1) rotate(-2deg);opacity:1;pointer-events:auto;animation:phb-sheet-drop .5s ease-out forwards;}' +
    '.phb-ball-wrap.open .phb-ball-sheet.l{transform:translate(0,-50%) scale(1) rotate(-2deg);}' +
    '.phb-ball-wrap.open .phb-ball-sheet.r{transform:translate(0,-50%) scale(1) rotate(-2deg);}' +
    '.phb-ball-sheet i{display:block;font-style:normal;font-size:10px;letter-spacing:.25em;color:#b03a2e;margin-bottom:4px;}' +
    '.phb-ball-sheet b{display:block;font-size:11px;color:#7a828c;font-weight:600;margin-bottom:2px;}' +
    '.phb-ball-sheet span{display:block;font-family:Georgia,"Songti SC",serif;font-size:13px;line-height:1.8;color:#3a4148;}' +
    '.phb-book-foot{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:16px;}' +
    '.phb-book-foot button{height:38px;border-radius:999px;border:1px solid #c9ced4;background:rgba(255,255,255,.92);color:#4a5560;font-size:14px;padding:0 16px;}' +
    '.phb-book-pager{display:flex;align-items:center;gap:8px;font-size:13px;color:#7a828c;}' +
    '.phb-book-pager button{width:30px;height:30px;border-radius:50%;padding:0;font-size:16px;line-height:28px;}' +
    '.phb-book-pager button:disabled{opacity:.35;}' +
    '.phb-book-acts{display:flex;gap:8px;}' +
    '.phb-book-note{text-align:center;font-size:11px;color:#8a929c;margin-top:14px;}' +
    /* 详情全屏：大衬线标题（宠物名 + 日记 + 日期）+ 规格表，中间卡片放大成主角、可翻面（0.6s）；底右 ‹ n/m › | 翻面 | 放回去；票的详情里放的就是放大的票本身。 */
    '.phb-detail-full{position:relative;padding:6px 2px 24px;animation:phb-detail-in .35s ease-out;}' +
    '@keyframes phb-detail-in{from{opacity:0;transform:translateY(10px);}to{opacity:1;transform:none;}}' +
    '.phb-detail-full .phb-book-foot{margin-top:22px;}' +
    '.phb-folio-detail-title{font-family:Georgia,"Songti SC",serif;font-size:30px;font-weight:700;color:#23272b;}' +
    '.phb-folio-detail-date{font-family:Georgia,"Songti SC",serif;font-size:18px;color:#3a4148;margin-top:4px;}' +
    '.phb-folio-detail-sub{font-size:13px;color:#7a828c;margin-top:6px;}' +
    '.phb-folio-spec{margin-top:18px;border-top:1px solid #c9ced4;}' +
    '.phb-folio-spec div{display:flex;justify-content:space-between;gap:12px;padding:9px 2px;border-bottom:1px solid #dde0e4;font-size:13px;color:#3a4148;}' +
    '.phb-folio-spec div span:first-child{color:#7a828c;flex:none;}' +
    '.phb-folio-spec div span:last-child{text-align:right;}' +
    '.phb-folio-detail-card{perspective:1000px;margin-top:22px;}' +
    '.phb-folio-flip{position:relative;transform-style:preserve-3d;transition:transform .6s cubic-bezier(.65,0,.35,1);}' +
    '.phb-folio-flip.flipped{transform:rotateY(180deg);}' +
    '.phb-folio-face{backface-visibility:hidden;-webkit-backface-visibility:hidden;border-radius:12px;background:#f7f8f9;box-shadow:0 10px 26px rgba(60,70,80,.20);padding:24px;min-height:280px;display:flex;flex-direction:column;justify-content:center;}' +
    '.phb-folio-face.ticket{padding:0;background:transparent;box-shadow:none;min-height:0;}' +
    '.phb-detail-full .phb-tk-card{width:100%;margin:0;transform:none;}' +
    '.phb-folio-face.back{position:absolute;inset:0;transform:rotateY(180deg);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;}' +
    '.phb-folio-face.back img{max-height:200px;object-fit:contain;}' +
    '.phb-folio-face-txt{font-family:Georgia,"Songti SC",serif;font-size:17px;line-height:2.2;color:#3a4148;}' +
    '.phb-folio-face-date{font-size:12px;color:#7a828c;margin-bottom:8px;}' +
    '.phb-folio-face-name{font-family:Georgia,"Songti SC",serif;font-size:18px;font-weight:700;color:#23272b;margin-top:10px;}' +
    '.phb-folio-face-note{font-size:12px;color:#7a828c;margin-top:4px;line-height:1.8;}';
  document.head.appendChild(s);
}

/* ── overlay DOM（封面 + 房间共用一套页眉，内容按房间换；片尾卡是全屏 DOM 卡） ── */
function _cubeSVG(color) {
  return '<svg viewBox="0 0 100 100" width="72" height="72" fill="none" stroke="' + (color || '#FFF8EE') + '" stroke-width="2.5" stroke-linejoin="round">' +
    '<path d="M50 12 L84 31 L84 69 L50 88 L16 69 L16 31 Z"/>' +
    '<path d="M16 31 L50 50 L84 31 M50 50 L50 88"/>' +
    '<circle cx="50" cy="8" r="3" fill="#E8C86A" stroke="none"/></svg>';
}
function _buildOverlay() {
  var ov = document.createElement('div');
  ov.className = 'phb-overlay';
  ov.style.visibility = 'hidden';
  ov.style.opacity = '0';
  ov.innerHTML =
    '<div class="phb-grid-night"></div>' +
    '<div class="phb-stage"></div>' +
    '<div class="phb-head phb-head-cover">' +
      '<div class="phb-kicker">封 COVER</div>' +
      '<h1>' + esc(_coverTitle()) + '</h1>' +
      '<div class="phb-sub">点一下封面，翻开纸上的第一间房。</div>' +
      '<div class="phb-page-no">VOL. 01</div>' +
    '</div>' +
    '<div class="phb-head phb-head-room" style="opacity:0;">' +
      '<div class="phb-kicker"></div>' +
      '<h1></h1>' +
      '<div class="phb-sub"></div>' +
      '<div class="phb-page-no"></div>' +
    '</div>' +
    '<button class="phb-back" type="button" aria-label="返回">‹</button>' +
    '<button class="phb-diary-btn" type="button" aria-label="日记">日记</button>' +
    '<button class="phb-flip-btn" type="button" aria-label="下一间"><svg width="34" height="34" viewBox="0 0 48 48"><polygon points="24,4 40,12 24,20 8,12" fill="#B03A2E"/><polygon points="8,12 24,20 24,38 8,30" fill="#F2A950"/><polygon points="40,12 24,20 24,38 40,30" fill="#E8C36A"/><polygon points="21,38 21,28 27,28 27,38" fill="#8E3B4D"/><polygon points="30,20 34,18 34,24 30,26" fill="#FFF8EE"/></svg></button>' +
    '<div class="phb-diary" style="display:none;"></div>' +
    '<div class="phb-endcard">' +
      '<i class="phb-ec-star" style="left:12%;top:18%;">◆</i>' +
      '<i class="phb-ec-star" style="left:82%;top:14%;">◆</i>' +
      '<i class="phb-ec-star" style="left:70%;top:32%;">◆</i>' +
      '<i class="phb-ec-star" style="left:18%;top:62%;">◆</i>' +
      '<i class="phb-ec-star" style="left:86%;top:58%;">◆</i>' +
      '<i class="phb-ec-star" style="left:38%;top:82%;">◆</i>' +
      _cubeSVG('#FFF8EE') +
      '<h2>' + esc(_coverTitle()) + '</h2>' +
      '<div class="phb-ec-sub">PAPER APARTMENT · POP-UP EDITION</div>' +
      '<div class="phb-ec-line"></div>' +
      '<div class="phb-ec-pet">住在这里的是 ' + esc(_pet ? _pet.name : _catName()) + '</div>' +
    '</div>' +
    '<div class="phb-hint">翻开第一页 ↗</div>' +
    '<div class="phb-load" style="display:none;"><div class="phb-load-txt"></div></div>';
  _stage = ov.querySelector('.phb-stage');
  _gridNight = ov.querySelector('.phb-grid-night');
  _headCover = ov.querySelector('.phb-head-cover');
  _headRoom = ov.querySelector('.phb-head-room');
  _hint = ov.querySelector('.phb-hint');
  _loadBox = ov.querySelector('.phb-load');
  _endCard = ov.querySelector('.phb-endcard');
  ov.querySelector('.phb-back').addEventListener('click', function () { close(); });
  _diaryBtn = ov.querySelector('.phb-diary-btn');
  _diaryPanel = ov.querySelector('.phb-diary');
  if (_diaryBtn) _diaryBtn.addEventListener('click', function () { _diaryOpen(); });
  _flipBtn = ov.querySelector('.phb-flip-btn');
  if (_flipBtn) _flipBtn.addEventListener('click', function () { _flipNext(); });
  return ov;
}
function _setRoomHead(stop) {
  if (!_headRoom) return;
  var m = ROOM[stop];
  if (!m) return;
  _headRoom.querySelector('.phb-kicker').textContent = m.kicker;
  _headRoom.querySelector('h1').textContent = m.title;
  _headRoom.querySelector('.phb-sub').textContent = m.sub;
  _headRoom.querySelector('.phb-page-no').textContent = m.no;
}
function _setHint(stop) {
  if (!_hint) return;
  _hint.textContent = (_zoomF > 0.5 && HINTS_ZOOM[stop]) ? HINTS_ZOOM[stop] : (HINTS[stop] || '');
}

/* ── 打开：无缩放、无加载条。Three 懒加载在后台跑；就绪后淡入 0.3s → 自动开场
 * （封面旋转 0.4s + 房间升起 0.2s）；记页在卧室之后时再快翻到那间。
 * 离线/超时 = 诚实报错（只有报错时才出现提示框），不假装加载。 */
function open(opts) {
  if (_open || _busy) return false;
  opts = opts || {};
  _pet = _currentPet();
  /* 进场就是翻页进场：每次都从封面进，点封面翻开进屋；不按记页直接跳进房间。 */
  _pageIdx = 0;
  _page = 'cover';
  _roomIdx = 0;
  _petAsleep = false;
  _stretch = null;
  _turn = null;
  _fridge = null; _door = null;
  _autoChain = null;
  _open = true;
  _busy = true;
  _disposed = false;
  _reduced = rm();
  _three = null;
  _textures = []; _geoms = []; _mats = []; _pose = {}; _roomData = {}; _allCards = [];
  _bubbles = []; _stars = []; _items = {}; _fx = {}; _steams = [];
  _ensureCss();
  _overlay = _buildOverlay();
  document.body.appendChild(_overlay);
  var tp = null;
  try { tp = (window.GroupPET && GroupPET.ensureThree) ? GroupPET.ensureThree(false) : Promise.resolve(null); }
  catch (e) { tp = Promise.resolve(null); }
  tp.then(function (T) {
    if (!_open || _disposed) return;
    if (!T) { _showThreeError(); return; }
    _three = T;
    _cutToBook();
  });
  return true;
}
function _showThreeError() {
  _busy = false;
  var reason = '';
  try { if (window.GroupPET && GroupPET.threeError) reason = GroupPET.threeError() || ''; } catch (e) {}
  var msg = '没联网，书打不开，先回市场' + (reason ? '（' + esc(reason) + '）' : '');
  if (_overlay) { _overlay.style.visibility = ''; _overlay.style.opacity = '1'; }
  if (_loadBox) {
    _loadBox.style.display = '';
    _loadBox.innerHTML = '<div class="phb-load-txt">' + msg + '</div><button type="button">回市场</button>';
    _loadBox.querySelector('button').addEventListener('click', function () { _abortToMarket(); });
  }
}
function _abortToMarket() {
  _open = false;
  _busy = false;
  _clearAmbientTimers();
  _teardownOverlay();
}
function _cutToBook() {
  try { _buildScene(_three); } catch (e) { _showBuildError(e); return; }
  _busy = false;
  if (_overlay) {
    _overlay.style.visibility = '';
    void _overlay.offsetWidth;
    _overlay.style.opacity = '1'; /* 封面淡入 0.3s（CSS transition） */
  }
  _applyRoom(0); /* 场景先按封面摆（房间合着，内容是卧室，盖在封面下） */
  _applyPose();
  _renderOnce();
  _ensureLoop();
  /* 停在封面等她点：点封面（或右下角小房子）封面翻开、屋子同步放大到全屏。 */
}
function _showBuildError(e) {
  _busy = false;
  if (_overlay) { _overlay.style.visibility = ''; _overlay.style.opacity = '1'; }
  if (_loadBox) {
    _loadBox.style.display = '';
    _loadBox.innerHTML = '<div class="phb-load-txt">书搭不起来：' + esc((e && e.message) || '未知错误') + '，先回市场</div><button type="button">回市场</button>';
    _loadBox.querySelector('button').addEventListener('click', function () { _abortToMarket(); });
  }
}
function _teardownOverlay() {
  try { if (_overlay && _overlay.parentNode) _overlay.parentNode.removeChild(_overlay); } catch (e) {}
  _overlay = null; _stage = null; _headCover = null; _headRoom = null; _hint = null; _loadBox = null; _diaryBtn = null; _diaryPanel = null; _endCard = null; _gridNight = null;
}
function _clearAmbientTimers() {
  if (_fridgeTimer) { clearTimeout(_fridgeTimer); _fridgeTimer = 0; }
  if (_doorTimer) { clearTimeout(_doorTimer); _doorTimer = 0; }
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
/* 木地板：横向木板 + 接缝（base 换色复用：卧室暖木 / 阳台灰紫木）。 */
function _floorTex(base) {
  var p = _paper(512, 512, base, [_wash(120, 120, 180, 'rgba(255,230,190,0.10)'), _wash(400, 380, 200, 'rgba(120,70,40,0.10)')]);
  var ctx = p.ctx;
  ctx.strokeStyle = 'rgba(90,60,40,0.20)'; ctx.lineWidth = 2;
  var y;
  for (y = 64; y < 512; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(90,60,40,0.13)';
  var x, off = 0;
  for (y = 0; y < 512; y += 64) { off = (off + 170) % 512; for (x = off; x < 512; x += 256) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 64); ctx.stroke(); } }
  return _tex(p.cv);
}
/* 格子地：8×8 方格（厨房奶油+鼠尾草 / 浴室薄荷+白）。 */
function _checkerTex(a, b) {
  var p = _paper(512, 512, a, [_wash(256, 256, 260, 'rgba(255,255,255,0.08)')]);
  var ctx = p.ctx;
  ctx.fillStyle = b;
  var s = 64, i, j;
  for (i = 0; i < 8; i++) for (j = 0; j < 8; j++) {
    if ((i + j) % 2 === 0) ctx.fillRect(i * s, j * s, s, s);
  }
  ctx.strokeStyle = 'rgba(90,80,60,0.10)'; ctx.lineWidth = 1;
  for (i = 0; i <= 8; i++) {
    ctx.beginPath(); ctx.moveTo(i * s, 0); ctx.lineTo(i * s, 512); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i * s); ctx.lineTo(512, i * s); ctx.stroke();
  }
  return _tex(p.cv);
}
function _rugTex(color) {
  var p = _paper(256, 192, color, [_wash(128, 96, 110, 'rgba(255,220,210,0.12)')]);
  var ctx = p.ctx;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3;
  ctx.strokeRect(10, 10, 236, 172);
  ctx.strokeStyle = 'rgba(255,255,255,0.20)'; ctx.lineWidth = 2;
  ctx.strokeRect(22, 22, 212, 148);
  return _tex(p.cv);
}
/* 拱形窗（画进后墙纹理）：拱顶 + 天空 + 太阳 + 绿山 + 窗框十字 + 两侧窗帘。 */
/* _archWindow（画在墙上的拱窗）已删：三间房的窗都改成 3D 件 _archWindow3D，画上去的窗不再用。 */
function _smallPic(ctx, x, y, w, h, sun) {
  ctx.fillStyle = '#FFFDF8'; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(60,40,30,0.45)'; ctx.lineWidth = 3; ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = '#D1D5C5'; ctx.fillRect(x + 6, y + 6, w - 12, h - 12);
  ctx.fillStyle = '#8AA078';
  ctx.beginPath(); ctx.moveTo(x + 6, y + h - 6); ctx.lineTo(x + w / 2, y + 14); ctx.lineTo(x + w - 6, y + h - 6); ctx.closePath(); ctx.fill();
  if (sun) { ctx.fillStyle = '#FDDFC5'; ctx.beginPath(); ctx.arc(x + w - 18, y + 16, 8, 0, Math.PI * 2); ctx.fill(); }
}
/* ── 墙面纹理：左墙 512×400（通深 D），后墙两半各 256×400（各宽 W） ── */
/* 卧室左墙：书架已改 3D 件（_bookshelf3D 挂在左墙），墙上只留踢脚线。 */
function _wallLeftTexBed() {
  var p = _paper(512, 400, BED.wallL, [_wash(100, 100, 160, 'rgba(255,220,200,0.10)'), _wash(420, 300, 150, 'rgba(120,60,50,0.08)')]);
  var ctx = p.ctx;
  ctx.fillStyle = 'rgba(90,50,40,0.18)'; ctx.fillRect(0, 384, 512, 16);
  /* 书架已改 3D 件（_bookshelf3D 挂在左墙），墙上不再画。 */
  return _tex(p.cv);
}
function _wallBackLTexBed() {
  var p = _paper(256, 400, BED.wallR, [_wash(150, 120, 170, 'rgba(255,235,210,0.10)')]);
  var ctx = p.ctx;
  ctx.fillStyle = 'rgba(90,50,40,0.18)'; ctx.fillRect(0, 384, 256, 16);
  _smallPic(ctx, 60, 90, 110, 84, true);
  return _tex(p.cv);
}
function _wallBackRTexBed() {
  var p = _paper(256, 400, BED.wallR, [_wash(150, 120, 170, 'rgba(255,235,210,0.10)')]);
  var ctx = p.ctx;
  ctx.fillStyle = 'rgba(90,50,40,0.18)'; ctx.fillRect(0, 384, 256, 16);
  /* 拱窗已改 3D 件（_archWindow3D 挂在后墙右），墙上只留小画。 */
  _smallPic(ctx, 202, 56, 44, 36, false);
  return _tex(p.cv);
}
/* 厨房左墙：木架已改 3D 件（_wallShelf3D 挂在左墙），墙上只留踢脚线。 */
function _wallLeftTexKit() {
  var p = _paper(512, 400, KIT.wallL, [_wash(120, 100, 170, 'rgba(255,235,200,0.10)')]);
  var ctx = p.ctx;
  ctx.fillStyle = 'rgba(90,60,40,0.18)'; ctx.fillRect(0, 384, 512, 16);
  /* 木架已改 3D 件（_wallShelf3D 挂在左墙），墙上不再画。 */
  return _tex(p.cv);
}
function _wallBackLTexKit() {
  var p = _paper(256, 400, KIT.wallR, [_wash(150, 120, 170, 'rgba(255,235,210,0.10)')]);
  var ctx = p.ctx;
  ctx.fillStyle = 'rgba(90,60,40,0.18)'; ctx.fillRect(0, 384, 256, 16);
  _smallPic(ctx, 60, 90, 110, 84, true);
  return _tex(p.cv);
}
/* 厨房后墙右：窗、橱柜、灶上锅都已改 3D 件，墙上只留踢脚线。 */
function _wallBackRTexKit() {
  var p = _paper(256, 400, KIT.wallR, [_wash(150, 120, 170, 'rgba(255,235,210,0.10)')]);
  var ctx = p.ctx;
  ctx.fillStyle = 'rgba(90,60,40,0.18)'; ctx.fillRect(0, 384, 256, 16);
  /* 窗改 3D 件（_archWindow3D），橱柜改 3D 件（_cabinet3D），灶上锅改 3D 件（_furniture3D('stove')），墙上不再画。 */
  return _tex(p.cv);
}
/* 浴室左墙：毛巾架、置物架已改 3D 件，墙上只留小画和踢脚线。 */
function _wallLeftTexBath() {
  var p = _paper(512, 400, BATH.wallL, [_wash(120, 100, 170, 'rgba(255,255,255,0.10)')]);
  var ctx = p.ctx;
  ctx.fillStyle = 'rgba(60,80,70,0.18)'; ctx.fillRect(0, 384, 512, 16);
  /* 毛巾架改 3D 件（_towelRack3D），置物架并入墙架，墙上不再画。 */
  _smallPic(ctx, 390, 80, 90, 70, false);
  return _tex(p.cv);
}
function _wallBackLTexBath() {
  var p = _paper(256, 400, BATH.wallR, [_wash(150, 120, 170, 'rgba(255,255,255,0.10)')]);
  var ctx = p.ctx;
  ctx.fillStyle = 'rgba(60,80,70,0.18)'; ctx.fillRect(0, 384, 256, 16);
  _smallPic(ctx, 60, 90, 110, 84, true);
  return _tex(p.cv);
}
/* 浴室后墙右：窗、圆镜、洗手台都已改 3D 件，墙上只留踢脚线。 */
function _wallBackRTexBath() {
  var p = _paper(256, 400, BATH.wallR, [_wash(150, 120, 170, 'rgba(255,255,255,0.10)')]);
  var ctx = p.ctx;
  ctx.fillStyle = 'rgba(60,80,70,0.18)'; ctx.fillRect(0, 384, 256, 16);
  /* 窗改 3D 件（_archWindow3D），圆镜改 3D 件（_mirror3D），洗手台改 3D 件（_sinkVanity3D），墙上不再画。 */
  return _tex(p.cv);
}
/* 阳台左墙：深紫墙 + 小画 + 墙上串灯（小圆灯泡，恒亮）。 */
function _wallLeftTexBalc() {
  var p = _paper(512, 400, BALC.wallL, [_wash(120, 100, 170, 'rgba(120,100,180,0.12)')]);
  var ctx = p.ctx;
  ctx.fillStyle = 'rgba(20,16,40,0.30)'; ctx.fillRect(0, 384, 512, 16);
  /* 串灯：沿顶部微垂的线 + 暖黄小圆灯。 */
  ctx.strokeStyle = 'rgba(255,220,150,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(20, 34); ctx.quadraticCurveTo(256, 62, 492, 34); ctx.stroke();
  var lx;
  for (lx = 40; lx <= 470; lx += 54) {
    var ly = 34 + Math.sin((lx / 470) * Math.PI) * 22;
    ctx.fillStyle = '#FFD98A';
    ctx.beginPath(); ctx.arc(lx, ly + 8, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,217,138,0.25)';
    ctx.beginPath(); ctx.arc(lx, ly + 8, 12, 0, Math.PI * 2); ctx.fill();
  }
  _smallPic(ctx, 300, 120, 96, 76, false);
  return _tex(p.cv);
}
/* 阳台后墙：深紫夜空 + 星星 + 楼群剪影（窗灯亮）；右半多一弯月。 */
function _nightSkyBack(ctx, withMoon) {
  var i;
  for (i = 0; i < 26; i++) {
    var sx = 12 + Math.random() * 232, sy = 16 + Math.random() * 200;
    ctx.fillStyle = 'rgba(255,248,238,' + (0.35 + Math.random() * 0.5).toFixed(2) + ')';
    ctx.beginPath(); ctx.arc(sx, sy, 1.6 + Math.random() * 1.6, 0, Math.PI * 2); ctx.fill();
  }
  if (withMoon) {
    ctx.fillStyle = '#FFE9A8';
    ctx.beginPath(); ctx.arc(196, 74, 22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2E2A4A';
    ctx.beginPath(); ctx.arc(206, 66, 19, 0, Math.PI * 2); ctx.fill();
  }
  /* 楼群剪影 + 亮窗。 */
  var bx = 0;
  while (bx < 256) {
    var bw = 34 + Math.random() * 30, bh = 70 + Math.random() * 60;
    ctx.fillStyle = '#1E1B38';
    ctx.fillRect(bx, 384 - bh, bw, bh);
    var wy, wx;
    for (wy = 384 - bh + 12; wy < 372; wy += 22) {
      for (wx = bx + 8; wx < bx + bw - 8; wx += 18) {
        if (Math.random() < 0.55) { ctx.fillStyle = '#FFD98A'; ctx.fillRect(wx, wy, 7, 9); }
      }
    }
    bx += bw + 4;
  }
}
function _wallBackLTexBalc() {
  var p = _paper(256, 400, BALC.wallR, [_wash(128, 100, 180, 'rgba(120,100,180,0.12)')]);
  var ctx = p.ctx;
  _nightSkyBack(ctx, false);
  return _tex(p.cv);
}
function _wallBackRTexBalc() {
  var p = _paper(256, 400, BALC.wallR, [_wash(128, 100, 180, 'rgba(120,100,180,0.12)')]);
  var ctx = p.ctx;
  _nightSkyBack(ctx, true);
  return _tex(p.cv);
}
/* 封面：方形画布（1024×1024），标题按名自适应字号，不断开。 */
function _coverTex() {
  var p = _paper(1024, 1024, BED.cream, [_wash(200, 200, 320, 'rgba(232,160,76,0.08)'), _wash(850, 800, 320, 'rgba(175,108,115,0.08)')]);
  var ctx = p.ctx;
  ctx.strokeStyle = 'rgba(43,43,51,0.55)'; ctx.lineWidth = 3;
  ctx.strokeRect(48, 48, 928, 928);
  ctx.strokeStyle = 'rgba(43,43,51,0.25)'; ctx.lineWidth = 1.5;
  ctx.strokeRect(72, 72, 880, 880);
  ctx.strokeStyle = 'rgba(43,43,51,0.7)'; ctx.lineWidth = 3;
  var cx = 512, cy = 300;
  ctx.beginPath();
  ctx.moveTo(cx - 52, cy - 12); ctx.lineTo(cx, cy - 46); ctx.lineTo(cx + 52, cy - 12); ctx.lineTo(cx + 52, cy + 40); ctx.lineTo(cx, cy + 74); ctx.lineTo(cx - 52, cy + 40); ctx.closePath(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - 52, cy - 12); ctx.lineTo(cx, cy + 22); ctx.lineTo(cx + 52, cy - 12); ctx.moveTo(cx, cy + 22); ctx.lineTo(cx, cy + 74); ctx.stroke();
  ctx.fillStyle = '#A33B4A'; ctx.beginPath(); ctx.arc(cx, cy - 58, 7, 0, Math.PI * 2); ctx.fill();
  var title = _coverTitle();
  ctx.fillStyle = '#2B2B33'; ctx.textAlign = 'center';
  var fs = 120;
  ctx.font = '700 ' + fs + 'px Georgia,"Songti SC","PingFang SC",serif';
  var tw = ctx.measureText(title).width;
  if (tw > 880) { fs = Math.floor(fs * 880 / tw); ctx.font = '700 ' + fs + 'px Georgia,"Songti SC","PingFang SC",serif'; }
  ctx.fillText(title, 512, 560);
  ctx.font = '34px Georgia,"Songti SC","PingFang SC",serif';
  ctx.fillStyle = 'rgba(43,43,51,0.75)';
  ctx.fillText('东  ·  南  ·  西  ·  北', 512, 640);
  ctx.font = '26px Georgia,serif';
  ctx.fillStyle = 'rgba(43,43,51,0.55)';
  ctx.fillText('PAPER APARTMENT  ·  POP-UP EDITION', 512, 700);
  ctx.fillStyle = '#A33B4A'; ctx.beginPath(); ctx.arc(940, 512, 14, 0, Math.PI * 2); ctx.fill();
  return p.cv;
}

/* 家具纸卡纹理：透明底 + 手绘正视图（水彩纸感）。 */
function _furnitureTex(kind) {
  var cv = document.createElement('canvas');
  var ctx = cv.getContext('2d');
  var ink = 'rgba(60,40,30,0.4)';
  ctx.lineWidth = 3; ctx.strokeStyle = ink;
  /* 只有冰箱两支还在用（体素箱体前脸 + 薄盒门前脸）；其余家具已改体素方块，分支已删。 */
  if (kind === 'fridge') {
    /* 桃色双门冰箱：上半是白色内里（带搁架），门板另有独立网格，合上时盖住内里。
       内里只画到门板下沿（canvas y 202），不露边。 */
    cv.width = 256; cv.height = 464;
    ctx.fillStyle = '#E8A87C'; ctx.fillRect(0, 0, 256, 464); ctx.strokeRect(0, 0, 256, 464);
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(14, 8, 228, 194);
    ctx.fillStyle = '#CFE0E8'; ctx.fillRect(14, 8, 228, 194);
    ctx.strokeStyle = 'rgba(60,40,30,0.35)'; ctx.lineWidth = 3;
    ctx.strokeRect(14, 8, 228, 194);
    ctx.fillStyle = '#EFE6D2'; ctx.fillRect(14, 88, 228, 8); ctx.fillRect(14, 148, 228, 8);
    ctx.fillStyle = '#C96A5A'; ctx.fillRect(40, 52, 26, 36);
    ctx.fillStyle = '#6A8AB0'; ctx.fillRect(90, 46, 22, 42);
    ctx.fillStyle = '#E8C86A'; ctx.fillRect(150, 114, 30, 34);
    ctx.fillStyle = '#7A9A6A'; ctx.fillRect(190, 104, 24, 44);
    ctx.fillStyle = '#E8A87C'; ctx.fillRect(14, 232, 228, 218);
    ctx.strokeStyle = 'rgba(60,40,30,0.4)'; ctx.lineWidth = 3;
    ctx.strokeRect(14, 232, 228, 218);
    ctx.beginPath(); ctx.moveTo(14, 232); ctx.lineTo(242, 232); ctx.stroke();
    ctx.fillStyle = '#8A6A4F'; ctx.fillRect(216, 300, 10, 64);
    ctx.fillStyle = '#C96A5A'; ctx.fillRect(40, 260, 22, 22);
    ctx.fillStyle = '#E8C86A'; ctx.fillRect(74, 262, 22, 22);
    ctx.fillStyle = '#7A9A6A'; ctx.fillRect(108, 260, 22, 22);
  } else if (kind === 'fridgeDoor') {
    /* 冰箱上门：桃色 + 竖把手 + 两枚磁贴。 */
    cv.width = 128; cv.height = 112;
    ctx.fillStyle = '#E8A87C'; ctx.fillRect(0, 0, 128, 112); ctx.strokeRect(0, 0, 128, 112);
    ctx.fillStyle = '#8A6A4F'; ctx.fillRect(104, 24, 8, 64);
    ctx.fillStyle = '#C96A5A'; ctx.fillRect(20, 20, 18, 18);
    ctx.fillStyle = '#7A9A6A'; ctx.fillRect(48, 22, 18, 18);
    ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(128, 8); ctx.stroke();
  }
  return _tex(cv);
}

function _doorLightTex() {
  var cv = document.createElement('canvas');
  cv.width = 128; cv.height = 256;
  var ctx = cv.getContext('2d');
  var g = ctx.createRadialGradient(64, 128, 8, 64, 128, 130);
  g.addColorStop(0, 'rgba(255,224,150,0.98)');
  g.addColorStop(0.6, 'rgba(255,205,120,0.85)');
  g.addColorStop(1, 'rgba(255,190,100,0.55)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 256);
  return _tex(cv);
}
/* ── 体素 3D：像素风（方块）——6 只像素宠物直接变成立体，样子不改；房子也用方块搭。
 * 宠物：像素帧（js/57 SKINS 的 13×13 帧 + 下面两张图宠的体素帧 + 金子手画帧）→
 * InstancedMesh 体素浮雕（每像素一枚小方块，正面是原画、纵深 3 层、后层稍暗），
 * 一只宠物一次 draw call。金子：做成像素风体素狗（跟其他 6 只统一；仿真照片狗
 * 放在体素房子里会跳——方块狗保留金毛、立耳、红项圈、吐舌头、坐姿这些特征）。
 * 家具：全部是方块搭（BoxGeometry），不用球/柱/锥——棱角明显、跟宠物统一。 */
function _box3(w, h, d, color, x, y, z, parent) {
  var m = _mesh(new _three.BoxGeometry(w, h, d), _lambert({ color: color }));
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  (parent || _pose.book).add(m);
  return m;
}
/* 体素帧：wumi（五条猫猫，512 图 24×24 NEAREST 下采样、去首尾噪行剩 22 行）、
   jiejieli（杰杰狸，手画 14×13：单侧刘海、眯眯眼、奶油嘴、橘围巾、粉脚）、
   jinzi（金子，手画 14×13 坐姿金毛：立耳、红项圈、吐舌头）。 */
var _VOXEL_FRAMES = {
  wumi: { palette: { W: '#FFFFFF', g: '#C9C9D4', B: '#1A1A2E', b: '#2F3648', P: '#FFB3A0', p: '#FF9EAD' }, frame: [
    '...................BgB..',
    '.......B.WW.......B.gg..',
    '.......B..Wg........gg..',
    '..........WWB....WWWggB.',
    '..........WWgWWWgWWWpgB.',
    '.........WWWWWWWWWWWpgW.',
    '........WWWWWWWWWWWWWgW.',
    '........WWWWWWWWWWWWWWg.',
    '.......WWWBBWWWWWBBWWWW.',
    '......WWWbbBBbWWbbBBWWW.',
    '.......WWbBBBBBBbBBBWWW.',
    '...BB.WWgBBBBBBWBBBBWWW.',
    '......BWggBBBWgBWBBBgWg.',
    '.W....gWWggWWWgWWWWgWWg.',
    '.Wgg.gBgWWWWWWWWWWWWWgg.',
    '.WgggBWggWWWWBWgWWWWWgB.',
    '.WWWgWWWWWWWWWgWWWWWWWB.',
    '.WWWWWWWWWWWWgBBWWWWWWW.',
    '.WWWWgWWWWWWWWWWWWWWWWW.',
    '.ggWWWBWWWWWWWWWWWWWWWg.',
    '.gggWgggWWWWWWWWWWWWWWg.',
    '..ggggggggWWWWWWWWWWggg.'
  ] },
  jiejieli: { palette: { O: '#E8A04C', o: '#C07830', C: '#FFF3E0', E: '#3A2A1E', S: '#D97B29', P: '#FFB3A0' }, frame: [
    '..O........O..',
    '..OO......OO..',
    '.OOOOoooooOO..',
    '..OOOOOOOOOO..',
    '..OOEEOOEEOO..',
    '..OOOCCCCOOO..',
    '...OOCCCCOO...',
    '....SSSSSS....',
    '..OOOOOOOOOO..',
    '..OOCCCCOOOO..',
    '..OOCCCCOOOO..',
    '..OOOOOOOOOO..',
    '...PP....PP...'
  ] },
  jinzi: { palette: { G: '#D9A05A', g: '#B07830', C: '#FFF3E0', E: '#3A2A1E', R: '#C0392B', P: '#FF9EAD' }, frame: [
    '.G.........G.',
    'GG.........GG',
    'GGG.......GGG',
    '.GGGGGGGGGGG.',
    '.GGEEGGGEEGG.',
    '.GGGCCCCGGGG.',
    '..GGGECGGGG..',
    '..GGGPCGGGG..',
    '...RRRRRRR...',
    '..GGGGGGGGGG..',
    '.GGCCCCCCGGGG.',
    '.GGGGGGGGGGGG.',
    '.GG........GG.'
  ] }
};
function _shadeHex(hex, f) {
  var c = [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
  return new _three.Color(Math.round(c[0] * f) / 255, Math.round(c[1] * f) / 255, Math.round(c[2] * f) / 255);
}
var _petDepthMax = 0, _petVoxelCount = 0; /* 供 smoke 验：真 3D 宠物的最大纵深层数 */
/* 真 3D 体素宠物：像素帧按行分层纵深（耳薄/头中/身最厚/腿中），每只的身体/头/耳/腿/尾
   都是各自有纵深的方块堆，不再是 2D 帧沿 z 均匀挤 3 层（那才是猫扁平的根因：厚/宽只有
   12–23%，从等距 3/4 视角看就是一块薄板）。profile：d=每行纵深层数；front=向前凸出的
   字符（吻/鼻/舌）；back=向后移的字符（狐狸尾巴像素）；tail=另加的尾巴体素段 [行,列,z0,z1,字符]。 */
var _PET_PROFILES = {
  cat: { d: [2, 2, 5, 5, 5, 5, 7, 7, 7, 7, 7, 4, 4], front: { P: 1 }, tail: [[8, 11, 0, -2, 'B'], [7, 11, -1, -3, 'B'], [6, 11, -2, -3, 'B']] },
  crab: { d: [4, 4, 4, 6, 6, 6, 6, 6, 6, 6, 6, 4, 4] },
  fox: { d: [2, 2, 5, 5, 5, 6, 6, 5, 7, 7, 7, 7, 4], front: { S: 1, T: 1 }, back: { h: 2, o: 2 } },
  jolly: { d: [4, 5, 6, 7, 7, 7, 7, 7, 7, 7, 6, 5, 4] },
  wumi: { d: [2, 2, 2, 2, 5, 5, 5, 5, 6, 6, 6, 6, 6, 6, 7, 7, 7, 7, 7, 7, 7, 7], tail: [[16, 23, 0, -2, 'W'], [15, 23, -1, -3, 'W'], [14, 23, -2, -3, 'W']] },
  jiejieli: { d: [2, 2, 5, 5, 5, 6, 6, 5, 7, 7, 7, 7, 4], front: { C: 1 }, tail: [[9, 12, 0, -2, 'O'], [8, 12, -1, -3, 'O'], [7, 12, -2, -3, 'O']] },
  jinzi: { d: [2, 2, 2, 5, 5, 6, 6, 6, 5, 7, 7, 7, 4], front: { C: 1, P: 1 }, tail: [[10, 12, 0, -2, 'G'], [9, 12, -1, -3, 'G']] }
};
function _voxelPet(frame, palette, targetH, prof) {
  var rows = frame.length, cols = 0, i, r, c;
  for (i = 0; i < rows; i++) cols = Math.max(cols, (frame[i] || '').length);
  var v = targetH / rows;
  prof = prof || {};
  var dArr = prof.d || null, front = prof.front || {}, back = prof.back || {}, tail = prof.tail || [];
  function layersAt(rr, ch) {
    var d = dArr ? (dArr[rr] || 4) : 3;
    var f = front[ch] || 0, b = back[ch] || 0;
    return { front: f, total: f + d + b };
  }
  var count = 0, maxD = 0;
  for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) {
    var ch = (frame[r] || '').charAt(c);
    if (ch && ch !== '.' && palette[ch]) { var L0 = layersAt(r, ch); count += L0.total; if (L0.total > maxD) maxD = L0.total; }
  }
  for (i = 0; i < tail.length; i++) count += Math.abs(tail[i][3] - tail[i][2]) + 1;
  var geo = new _three.BoxGeometry(v, v, v);
  _geoms.push(geo);
  var inst = new _three.InstancedMesh(geo, _lambert({ color: 0xffffff }), Math.max(count, 1));
  inst.castShadow = true; inst.receiveShadow = true;
  var m4 = new _three.Matrix4(), idx = 0;
  function put(x, y, z, hex, k) {
    m4.makeTranslation(x, y, z);
    inst.setMatrixAt(idx, m4);
    inst.setColorAt(idx, _shadeHex(hex, Math.max(0.70, 1 - 0.06 * k)));
    idx++;
  }
  for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) {
    var ch2 = (frame[r] || '').charAt(c);
    if (!ch2 || ch2 === '.' || !palette[ch2]) continue;
    var x = (c - (cols - 1) / 2) * v;
    var y = (rows - 1 - r) * v + v / 2;
    var L = layersAt(r, ch2);
    for (var l = 0; l < L.total; l++) put(x, y, (L.front - l) * v, palette[ch2], l);
  }
  for (i = 0; i < tail.length; i++) {
    var t = tail[i], tr = t[0], tc = t[1], tz0 = t[2], tz1 = t[3], tch = t[4];
    if (!palette[tch]) continue;
    var tx = (tc - (cols - 1) / 2) * v, ty = (rows - 1 - tr) * v + v / 2;
    var step = tz1 >= tz0 ? 1 : -1, kk = 0;
    for (var z = tz0; ; z += step) { put(tx, ty, z * v, palette[tch], 2 + kk); kk++; if (z === tz1) break; }
  }
  inst.count = idx;
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  _petDepthMax = maxD; _petVoxelCount = idx;
  return inst;
}
/* 当前宠物的体素模型：像素帧皮肤用 js/57 SKINS 的 idle 帧；图宠用上面的体素帧。 */
function _pet3D() {
  var sk = null, key = null;
  try {
    if (window.GroupFIX2 && GroupFIX2.SKINS) {
      key = _pet.frame || null;
      if (!key && GroupFIX2.skinKeyForPetSkin) key = GroupFIX2.skinKeyForPetSkin(_pet.skin);
      sk = GroupFIX2.SKINS[key];
    }
  } catch (e) {}
  if (sk && sk.frames && sk.frames.idle) return _voxelPet(sk.frames.idle, sk.palette || {}, 0.30, _PET_PROFILES[key]);
  /* 根因：_VOXEL_FRAMES 的键是 wumi/jiejieli/jinzi，但 _pet.skin 是 pet-wumi，
     直接查永远落空、掉进小猫兜底。去掉 pet- 前缀再查，三只图宠都走同一条路。 */
  var vkey = (_pet.skin || '').replace(/^pet-/, '');
  var vf = _VOXEL_FRAMES[vkey] || _VOXEL_FRAMES[_pet.skin] || _VOXEL_FRAMES[_pet.id];
  if (vf) return _voxelPet(vf.frame, vf.palette, 0.30, _PET_PROFILES[vkey]);
  /* 兜底：小猫帧。 */
  try {
    var cs = GroupFIX2.SKINS.cat;
    return _voxelPet(cs.frames.idle, cs.palette || {}, 0.30, _PET_PROFILES.cat);
  } catch (e2) { return null; }
}

/* ── 体素家具：全部方块搭（BoxGeometry），底座 y=0、朝 +z；颜色取 BED/KIT/BATH/BALC。 */
function _furniture3D(kind) {
  if (kind === 'cabinet') return _cabinet3D();
  if (kind === 'sinkvanity') return _sinkVanity3D();
  var g = new _three.Group();
  var P = BED, Q = KIT, B = BATH, L = BALC;
  function bx(w, h, d, c, x, y, z) { return _box3(w, h, d, c, x, y, z, g); }
  if (kind === 'bed') {
    bx(0.48, 0.10, 0.28, 0x8A6A4F, 0, 0.05, 0);           /* 床架 */
    bx(0.46, 0.06, 0.26, 0xF7EEDC, 0, 0.13, 0);           /* 床垫 */
    /* 被子：铰接在后沿，可掀开（点按）；前沿垂下一块，看着像盖着的被子不是平板。 */
    var qHinge = new _three.Group();
    qHinge.position.set(0, 0.155, -0.05);
    g.add(qHinge);
    var quilt = _mesh(new _three.BoxGeometry(0.46, 0.045, 0.18), _lambert({ color: 0x9B8494 }));
    quilt.position.set(0, 0, 0.09); quilt.castShadow = true; quilt.receiveShadow = true;
    qHinge.add(quilt);
    var qDrop = _mesh(new _three.BoxGeometry(0.46, 0.09, 0.02), _lambert({ color: 0x8A7584 }));
    qDrop.position.set(0, -0.03, 0.175); qDrop.castShadow = true;
    qHinge.add(qDrop);
    bx(0.16, 0.05, 0.10, 0xFFFDF8, -0.11, 0.175, -0.08);  /* 枕头左 */
    bx(0.16, 0.05, 0.10, 0xFFFDF8, 0.11, 0.175, -0.08);   /* 枕头右 */
    bx(0.48, 0.22, 0.03, 0x8A6A4F, 0, 0.15, -0.135);      /* 床头板 */
    g.userData.parts = { quiltHinge: qHinge };
  } else if (kind === 'nightstand') {
    bx(0.20, 0.16, 0.16, 0xA97E55, 0, 0.08, 0);
    var dr = new _three.Group(); g.add(dr);               /* 抽屉：可拉开 */
    _box3(0.17, 0.06, 0.012, 0x8A6A4F, 0, 0.10, 0.082, dr);/* 抽屉面 */
    _box3(0.024, 0.024, 0.012, 0xE8C86A, 0, 0.10, 0.09, dr);/* 抽屉把手 */
    bx(0.015, 0.02, 0.015, 0x8A6A4F, -0.085, 0.01, 0.065);
    bx(0.015, 0.02, 0.015, 0x8A6A4F, 0.085, 0.01, 0.065);
    bx(0.015, 0.02, 0.015, 0x8A6A4F, -0.085, 0.01, -0.065);
    bx(0.015, 0.02, 0.015, 0x8A6A4F, 0.085, 0.01, -0.065);
    g.userData.parts = { drawer: dr };
  } else if (kind === 'lamp') {
    bx(0.06, 0.015, 0.06, 0xB07A5A, 0, 0.008, 0);         /* 底座 */
    bx(0.012, 0.10, 0.012, 0x8A6A4F, 0, 0.065, 0);        /* 灯杆 */
    var shadeMat = _lambert({ color: 0xFFD98A, emissive: 0xFFC86A, emissiveIntensity: 0.55 });
    var shade = _mesh(new _three.BoxGeometry(0.09, 0.06, 0.09), shadeMat);
    shade.position.set(0, 0.145, 0); shade.castShadow = true; g.add(shade);
    bx(0.10, 0.012, 0.10, 0xE8A04C, 0, 0.115, 0);         /* 灯罩下沿 */
    var bulb = new _three.PointLight(0xFFD98A, 0.5, 0.9);
    bulb.position.set(0, 0.18, 0);
    g.add(bulb);
    g.userData.parts = { lampMat: shadeMat, lampLight: bulb };
  } else if (kind === 'table') {
    bx(0.30, 0.02, 0.20, 0xA97E55, 0, 0.14, 0);           /* 桌面 */
    bx(0.02, 0.14, 0.02, 0x8A6A4F, -0.13, 0.07, 0.08);
    bx(0.02, 0.14, 0.02, 0x8A6A4F, 0.13, 0.07, 0.08);
    bx(0.02, 0.14, 0.02, 0x8A6A4F, -0.13, 0.07, -0.08);
    bx(0.02, 0.14, 0.02, 0x8A6A4F, 0.13, 0.07, -0.08);
    bx(0.10, 0.012, 0.07, 0x6A8AB0, -0.05, 0.152, 0);     /* 蓝书书页 */
    /* 蓝书封面：铰接在书脊上，可翻开。 */
    var bkHinge = new _three.Group();
    bkHinge.position.set(-0.10, 0.156, 0);
    g.add(bkHinge);
    var bkCover = _mesh(new _three.BoxGeometry(0.10, 0.008, 0.07), _lambert({ color: 0x5A7AB0 }));
    bkCover.position.set(0.05, 0.006, 0); bkCover.castShadow = true;
    bkHinge.add(bkCover);
    bx(0.08, 0.015, 0.06, 0x9B8494, 0.07, 0.158, 0.02);   /* 桌上的书（紫） */
    g.userData.parts = { bookHinge: bkHinge };
  } else if (kind === 'stool') {
    bx(0.14, 0.02, 0.14, 0xC97E7E, 0, 0.14, 0);           /* 凳面 */
    bx(0.12, 0.12, 0.12, 0xD08A8A, 0, 0.07, 0);           /* 凳身 */
  } else if (kind === 'plant') {
    bx(0.10, 0.08, 0.10, 0xB07A5A, 0, 0.04, 0);           /* 花盆 */
    bx(0.11, 0.012, 0.11, 0x8A5A3A, 0, 0.082, 0);         /* 盆口 */
    bx(0.03, 0.09, 0.03, 0x7A9A6A, 0, 0.13, 0);           /* 叶1 直立 */
    bx(0.025, 0.07, 0.025, 0x8AAA7A, -0.035, 0.115, 0.01);/* 叶2 左 */
    bx(0.025, 0.07, 0.025, 0x6A8A5A, 0.035, 0.115, -0.01);/* 叶3 右 */
    bx(0.025, 0.06, 0.025, 0x7A9A6A, 0, 0.11, 0.035);    /* 叶4 前 */
    bx(0.025, 0.06, 0.025, 0x8AAA7A, 0.01, 0.11, -0.035); /* 叶5 后 */
  } else if (kind === 'dining-table') {
    bx(0.34, 0.02, 0.22, 0xA97E55, 0, 0.15, 0);           /* 桌面 */
    bx(0.02, 0.15, 0.02, 0x8A6A4F, -0.15, 0.075, 0.09);
    bx(0.02, 0.15, 0.02, 0x8A6A4F, 0.15, 0.075, 0.09);
    bx(0.02, 0.15, 0.02, 0x8A6A4F, -0.15, 0.075, -0.09);
    bx(0.02, 0.15, 0.02, 0x8A6A4F, 0.15, 0.075, -0.09);
    bx(0.04, 0.05, 0.04, 0xD08A9A, -0.08, 0.185, 0);      /* 花瓶 */
    var flG = new _three.Group(); flG.position.set(-0.08, 0.16, 0); g.add(flG); /* 花：点按摇一下 */
    _box3(0.012, 0.05, 0.012, 0x7A9A6A, 0, 0.065, 0, flG);/* 花茎 */
    _box3(0.03, 0.03, 0.03, 0xC96A5A, 0, 0.095, 0, flG);  /* 花 */
    bx(0.10, 0.006, 0.10, 0xFFFDF8, 0.08, 0.163, 0.02);   /* 盘子 */
    g.userData.parts = { flower: flG };
  } else if (kind === 'bucket') {
    bx(0.11, 0.12, 0.11, 0xA97E55, 0, 0.06, 0);           /* 桶身 */
    bx(0.12, 0.015, 0.12, 0x8A6A4F, 0, 0.125, 0);         /* 桶口 */
  } else if (kind === 'armchair') {
    bx(0.22, 0.10, 0.20, 0xB08AA8, 0, 0.08, 0);           /* 椅座 */
    bx(0.22, 0.18, 0.06, 0x8F6A88, 0, 0.18, -0.08);       /* 椅背 */
    bx(0.05, 0.10, 0.18, 0x8F6A88, -0.115, 0.13, 0);      /* 左扶手 */
    bx(0.05, 0.10, 0.18, 0x8F6A88, 0.115, 0.13, 0);       /* 右扶手 */
    bx(0.18, 0.04, 0.16, 0xC79AB8, 0, 0.14, 0.01);        /* 坐垫 */
    bx(0.02, 0.03, 0.02, 0x6A5568, -0.09, 0.015, 0.08);
    bx(0.02, 0.03, 0.02, 0x6A5568, 0.09, 0.015, 0.08);
    bx(0.02, 0.03, 0.02, 0x6A5568, -0.09, 0.015, -0.08);
    bx(0.02, 0.03, 0.02, 0x6A5568, 0.09, 0.015, -0.08);
  } else if (kind === 'round-table') {
    var rtTop = _mesh(new _three.CylinderGeometry(0.11, 0.11, 0.015, 8), _lambert({ color: 0xA97E55 }));
    rtTop.position.set(0, 0.16, 0); rtTop.castShadow = true; rtTop.receiveShadow = true; g.add(rtTop); /* 圆桌：八角面，看着圆 */
    bx(0.03, 0.15, 0.03, 0x8A6A4F, 0, 0.08, 0);           /* 桌腿 */
    bx(0.10, 0.012, 0.10, 0x8A6A4F, 0, 0.006, 0);         /* 底座 */
    var cup = bx(0.03, 0.02, 0.03, 0xFFFDF8, -0.05, 0.178, 0.02);   /* 杯子：点按晃一下 */
    bx(0.06, 0.012, 0.045, 0x6A8AB0, 0.05, 0.174, -0.02); /* 书 */
    g.userData.parts = { cup: cup };
  } else if (kind === 'stove') {
    bx(0.22, 0.06, 0.18, 0x6A6A6A, 0, 0.03, 0);           /* 灶台（深灰） */
    bx(0.20, 0.02, 0.16, 0x4A4A4A, 0, 0.07, 0);           /* 灶面 */
    bx(0.05, 0.008, 0.05, 0x2A2A2A, -0.05, 0.082, 0);     /* 灶眼左 */
    bx(0.05, 0.008, 0.05, 0x2A2A2A, 0.05, 0.082, 0);      /* 灶眼右 */
    bx(0.09, 0.07, 0.09, 0x8A8A8A, -0.05, 0.115, 0);      /* 小锅（灰） */
    var lidG = new _three.Group();                         /* 锅盖：可掀开，掀开冒蒸汽 */
    lidG.position.set(-0.05, 0.155, 0);
    g.add(lidG);
    _box3(0.10, 0.01, 0.10, 0x6A6A6A, 0, 0, 0, lidG);
    _box3(0.02, 0.02, 0.02, 0x4A4A4A, 0, 0.012, 0, lidG);
    g.userData.parts = { potLid: lidG };
  }
  return g;
}
/* 体素家具上架：复用 _propCard 的 pivot（立起/躺平），只把纸卡换成方块组。 */
function _prop3D(kind, x, z, parent, lie, ry, y0) {
  var c = _propCard(0.3, 0.3, x, z, parent, lie, ry, y0);
  var g = _furniture3D(kind);
  c.pivot.add(g);
  c.group = g;
  return c;
}

/* ── 场景搭建（OrthographicCamera，固定等距 3/4 视角，全程静止） ── */
function _lambert(opts) { var m = new _three.MeshLambertMaterial(opts); _mats.push(m); return m; }
function _basic(opts) { var m = new _three.MeshBasicMaterial(opts); _mats.push(m); return m; }
function _mesh(geo, mat) { _geoms.push(geo); return new _three.Mesh(geo, mat); }
function _mixColor(a, b, t) {
  var pa = [parseInt(a.slice(1, 3), 16), parseInt(a.slice(3, 5), 16), parseInt(a.slice(5, 7), 16)];
  var pb = [parseInt(b.slice(1, 3), 16), parseInt(b.slice(3, 5), 16), parseInt(b.slice(5, 7), 16)];
  return 'rgb(' + Math.round(lerp(pa[0], pb[0], t)) + ',' + Math.round(lerp(pa[1], pb[1], t)) + ',' + Math.round(lerp(pa[2], pb[2], t)) + ')';
}
/* 纸卡骨架：外层定位置 + 朝向，内层 pivot 管立起/躺平（第三折）。
   lie = +1 躺平时倒向前方、-1 倒向后方——每张卡倒向离自己最近的页边，
   合上时没有一张会伸出书页之外。ry 覆盖默认朝向（栏杆沿前缘放时用）。 */
function _propCard(w, h, x, z, parent, lie, ry, y0) {
  var outer = new _three.Group();
  outer.position.set(x, (y0 == null ? 0.034 : y0), z);
  outer.rotation.y = (ry == null ? 0.44 : ry);
  var pivot = new _three.Group();
  outer.add(pivot);
  (parent || _pose.book).add(outer);
  return { outer: outer, pivot: pivot, lie: lie || 1 };
}

/* ── 房间内容：每间房一套材质（地板/左墙/后墙两半）+ 一组纸卡/小道具 ── */
function _roomShell(room, floorMat, wallLMat, wallBLMat, wallBRMat) {
  _roomData[room] = { mats: { floor: floorMat, wallL: wallLMat, wallBL: wallBLMat, wallBR: wallBRMat }, show: [], cards: [] };
  return _roomData[room];
}
function _roomAdd(room, card) {
  _roomData[room].cards.push(card);
  _roomData[room].show.push(card.outer);
  _allCards.push(card);
  return card;
}
function _roomShow(room, obj) { _roomData[room].show.push(obj); return obj; }
function _rugMesh(tex, w, h, x, z) {
  var m = _mesh(new _three.PlaneGeometry(w, h), _lambert({ map: tex }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, 0.034, z);
  _pose.book.add(m);
  return m;
}
/* ============ 墙面 3D 件（挂在墙上，随墙折叠；窗扇/柜门可开） ============ */
function _windowViewTex(skyTop, skyBot) {
  var cv = document.createElement('canvas'); cv.width = 128; cv.height = 256;
  var c = cv.getContext('2d');
  var gr = c.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, skyTop); gr.addColorStop(1, skyBot);
  c.fillStyle = gr; c.fillRect(0, 0, 128, 256);
  c.fillStyle = 'rgba(255, 232, 160, 0.95)';
  c.beginPath(); c.arc(88, 52, 16, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(255, 255, 255, 0.85)';
  c.beginPath(); c.ellipse(34, 66, 22, 8, 0, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.ellipse(96, 110, 18, 6, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(122, 154, 106, 0.9)';
  c.beginPath(); c.ellipse(20, 250, 70, 42, 0, Math.PI, 0); c.fill();
  c.beginPath(); c.ellipse(110, 252, 70, 38, 0, Math.PI, 0); c.fill();
  return _tex(cv);
}
/* 拱窗 3D：框（阶梯拱顶）+ 远景 + 窗帘 + 可开窗扇（铰链在左框）。w/h 是窗洞尺寸，组原点在窗台。 */
function _archWindow3D(w, h, sky) {
  var g = new _three.Group();
  var frame = 0x8A6A4F;
  _box3(0.02, h, 0.02, frame, -w / 2 + 0.01, h / 2, 0, g);
  _box3(0.02, h, 0.02, frame, w / 2 - 0.01, h / 2, 0, g);
  _box3(w, 0.03, 0.02, frame, 0, h - 0.015, 0, g);
  _box3(w * 0.7, 0.03, 0.02, frame, 0, h + 0.015, 0, g);
  _box3(w * 0.4, 0.03, 0.02, frame, 0, h + 0.045, 0, g);
  _box3(w + 0.02, 0.025, 0.03, frame, 0, 0.012, 0, g);
  var view = _mesh(new _three.PlaneGeometry(w - 0.04, h - 0.06),
    _basic({ map: _windowViewTex(sky[0], sky[1]) }));
  view.position.set(0, h / 2, 0.004);
  g.add(view);
  _box3(0.035, h * 0.85, 0.015, 0xAF6C73, -w / 2 - 0.028, h * 0.45, 0.012, g);
  _box3(0.035, h * 0.85, 0.015, 0xAF6C73, w / 2 + 0.028, h * 0.45, 0.012, g);
  var hinge = new _three.Group();
  hinge.position.set(-w / 2 + 0.01, 0, 0.012);
  g.add(hinge);
  var glass = _mesh(new _three.PlaneGeometry(w - 0.04, h - 0.06),
    _basic({ color: 0xCFE0D8, transparent: true, opacity: 0.35, side: _three.DoubleSide }));
  glass.position.set((w - 0.04) / 2, h / 2, 0);
  hinge.add(glass);
  _box3(w - 0.04, 0.015, 0.012, frame, (w - 0.04) / 2, h - 0.03, 0, hinge);
  _box3(w - 0.04, 0.015, 0.012, frame, (w - 0.04) / 2, 0.03, 0, hinge);
  _box3(0.012, h - 0.06, 0.012, frame, w - 0.04, h / 2, 0, hinge);
  g.userData.parts = { sash: hinge };
  return g;
}
/* 书架 3D：背板 + 上下板 + 8 本竖书（中间一本可抽）+ 小盆栽。挂在左墙，沿墙走 Z。 */
function _bookshelf3D() {
  var g = new _three.Group();
  var wood = 0xA97E55, dark = 0x8A6A4F;
  _box3(0.03, 0.19, 0.54, wood, 0.015, 0.095, 0, g);
  _box3(0.05, 0.015, 0.54, dark, 0.02, 0.02, 0, g);
  _box3(0.05, 0.015, 0.54, dark, 0.02, 0.185, 0, g);
  var cols = [0x6A8AB0, 0xD9714E, 0x7A9A6A, 0xC9A86A, 0x9B8494, 0x5A7AB0, 0xD08A9A, 0x8A6A4F];
  var book = null, i;
  for (i = 0; i < 8; i++) {
    var bh = 0.11 + (i % 3) * 0.02;
    var b = _box3(0.035, bh, 0.045, cols[i], 0.02, 0.028 + bh / 2, -0.20 + i * 0.055, g);
    if (i === 3) book = b;
  }
  _box3(0.05, 0.04, 0.05, 0xD08A9A, 0.02, 0.21, 0.20, g);
  _box3(0.03, 0.05, 0.03, 0x7A9A6A, 0.02, 0.255, 0.20, g);
  g.userData.parts = { shelfBook: book };
  return g;
}
/* 厨房墙架 3D：两层板 + 罐子。挂在左墙。 */
function _wallShelf3D() {
  var g = new _three.Group();
  var wood = 0xA97E55;
  _box3(0.04, 0.015, 0.58, wood, 0.02, 0.02, 0, g);
  _box3(0.04, 0.015, 0.58, wood, 0.02, 0.17, 0, g);
  var jarCols = [0x7AA87A, 0xD9B36A, 0x9B8494, 0x6A8AB0];
  var i, h;
  for (i = 0; i < 4; i++) {
    h = 0.07 + (i % 2) * 0.02;
    _box3(0.035, h, 0.035, jarCols[i], 0.02, 0.028 + h / 2, -0.20 + i * 0.11, g);
  }
  for (i = 0; i < 3; i++) {
    _box3(0.035, 0.06, 0.035, jarCols[(i + 1) % 4], 0.02, 0.208, -0.14 + i * 0.11, g);
  }
  g.userData.parts = {};
  return g;
}
/* 厨房橱柜 3D：柜体 + 台面 + 三扇门（中间一扇铰接可开）。落地件，走 _furniture3D('cabinet')。 */
function _cabinet3D() {
  var g = new _three.Group();
  _box3(0.50, 0.28, 0.16, 0x7AA87A, 0, 0.14, 0, g);
  _box3(0.52, 0.02, 0.18, 0xF7EEDC, 0, 0.29, 0, g);
  _box3(0.15, 0.22, 0.012, 0x6A9A6A, -0.16, 0.14, 0.085, g);
  _box3(0.15, 0.22, 0.012, 0x6A9A6A, 0.16, 0.14, 0.085, g);
  _box3(0.02, 0.02, 0.012, 0xE8C86A, -0.16, 0.14, 0.093, g);
  _box3(0.02, 0.02, 0.012, 0xE8C86A, 0.16, 0.14, 0.093, g);
  var doorHinge = new _three.Group();
  doorHinge.position.set(-0.075, 0.14, 0.085);
  g.add(doorHinge);
  _box3(0.15, 0.22, 0.012, 0x6A9A6A, 0.075, 0, 0, doorHinge);
  _box3(0.02, 0.02, 0.012, 0xE8C86A, 0.135, 0, 0.008, doorHinge);
  g.userData.parts = { cabDoor: doorHinge };
  return g;
}
/* 浴室洗手台 3D：柜体 + 台面 + 盆 + 水龙头 + 铰接柜门。落地件，走 _furniture3D('sinkvanity')。
   宽 0.26（居中 0.445，正好贴到房间右缘 0.575，不超出去）。 */
function _sinkVanity3D() {
  var g = new _three.Group();
  _box3(0.26, 0.26, 0.16, 0xF7EEDC, 0, 0.13, 0, g);
  _box3(0.28, 0.02, 0.18, 0xFFFDF8, 0, 0.27, 0, g);
  _box3(0.20, 0.05, 0.14, 0xE8E8E8, 0, 0.30, 0, g);
  _box3(0.02, 0.10, 0.02, 0xC0C0C0, 0, 0.33, -0.06, g);
  _box3(0.06, 0.015, 0.02, 0xC0C0C0, 0, 0.38, -0.05, g);
  var doorHinge = new _three.Group();
  doorHinge.position.set(-0.11, 0.13, 0.085);
  g.add(doorHinge);
  _box3(0.22, 0.20, 0.012, 0xEFEAE0, 0.11, 0, 0, doorHinge);
  _box3(0.02, 0.02, 0.012, 0xE8C86A, 0.20, 0, 0.008, doorHinge);
  g.userData.parts = { sinkDoor: doorHinge };
  return g;
}
/* 浴室圆镜 3D：金框圆盘 + 玻璃面。挂在后墙右，点按闪一下。 */
function _mirror3D() {
  var g = new _three.Group();
  var ring = _mesh(new _three.CylinderGeometry(0.075, 0.075, 0.015, 12), _lambert({ color: 0xE8C86A }));
  ring.rotation.x = Math.PI / 2;
  ring.castShadow = true;
  g.add(ring);
  var glassMat = _basic({ color: 0xCFE0D8 });
  var glass = _mesh(new _three.CircleGeometry(0.065, 12), glassMat);
  glass.position.set(0, 0, 0.009);
  g.add(glass);
  g.userData.parts = { mirrorGlass: glass, mirrorMat: glassMat };
  return g;
}
/* 浴室毛巾架 3D：挂杆 + 两条毛巾（点按摇一下）+ 置物架（瓶子）。挂在左墙。 */
function _towelRack3D() {
  var g = new _three.Group();
  _box3(0.015, 0.015, 0.34, 0xC0C0C0, 0.02, 0.10, 0, g);
  _box3(0.015, 0.015, 0.015, 0xC0C0C0, 0.02, 0.10, -0.17, g);
  _box3(0.015, 0.015, 0.015, 0xC0C0C0, 0.02, 0.10, 0.17, g);
  var t1 = _box3(0.012, 0.14, 0.11, 0xD9714E, 0.02, 0.03, -0.08, g);
  var t2 = _box3(0.012, 0.11, 0.09, 0x6A8AB0, 0.02, 0.045, 0.10, g);
  _box3(0.04, 0.015, 0.24, 0x8A6A4F, 0.02, 0.20, -0.30, g);
  _box3(0.03, 0.06, 0.03, 0xC96A5A, 0.02, 0.237, -0.38, g);
  _box3(0.03, 0.07, 0.03, 0x6A8AB0, 0.02, 0.242, -0.30, g);
  _box3(0.03, 0.055, 0.03, 0xE8C86A, 0.02, 0.235, -0.22, g);
  g.userData.parts = { towel: t1, towel2: t2 };
  return g;
}
function _buildRoomBedroom() {
  _roomShell('bedroom',
    _lambert({ map: _floorTex(BED.floor) }),
    _lambert({ map: _wallLeftTexBed() }),
    _lambert({ map: _wallBackLTexBed() }),
    _lambert({ map: _wallBackRTexBed() }));
  _roomShow('bedroom', _rugMesh(_rugTex(BED.rug), 0.6, 0.4, -0.10, 0.30));
  var bedC = _roomAdd('bedroom', _prop3D('bed', -0.32, -0.38, _pose.book, 1));
  _regItem('quilt', bedC.group.userData.parts.quiltHinge, 'hinge', { axis: 'x', openVal: -1.1, dur: 450 });
  var nsC = _roomAdd('bedroom', _prop3D('nightstand', -0.02, -0.40, _pose.book, 1));
  _regItem('drawer', nsC.group.userData.parts.drawer, 'slide', { axis: 'z', dist: 0.06 });
  var lampC = _roomAdd('bedroom', _prop3D('lamp', -0.02, -0.40, _pose.book, 1, undefined, 0.18));
  _regItem('lamp', lampC.group, 'lamp', {});
  var tableC = _roomAdd('bedroom', _prop3D('table', 0.32, -0.38, _pose.book, 1));
  _regItem('book', tableC.group.userData.parts.bookHinge, 'hinge', { axis: 'z', openVal: 1.9 });
  var stoolBedC = _roomAdd('bedroom', _prop3D('stool', 0.32, -0.05, _pose.book, 1));
  _regItem('stool-bed', stoolBedC.group, 'wiggle', { axis: 'z', amp: 0.06 });
  var plantBedC = _roomAdd('bedroom', _prop3D('plant', 0.48, -0.20, _pose.rightFloor, 1));
  _regItem('plant-bed', plantBedC.group, 'wiggle', { axis: 'z', amp: 0.04 });
  /* 3D 拱窗（挂在后墙右）+ 书架（挂在左墙）。 */
  var winBed = _archWindow3D(0.30, 0.50, ['#D1D5C5', '#E9E5D3']);
  winBed.position.set(0, 0.225, 0.012);
  _pose.wallBackR.add(winBed);
  _roomShow('bedroom', winBed);
  _regItem('window-bed', winBed.userData.parts.sash, 'hinge', { axis: 'y', openVal: -1.5 });
  var shelfBed = _bookshelf3D();
  shelfBed.position.set(0.015, 0.60, 0.20);
  _pose.wallL.add(shelfBed);
  _roomShow('bedroom', shelfBed);
  _regItem('shelfbook', shelfBed.userData.parts.shelfBook, 'slide', { axis: 'x', dist: 0.05 });
  var petC = _propCard(0.28, 0.34, -0.10, 0.32, _pose.book, -1);
  var petMesh = _pet3D();
  if (petMesh) petC.pivot.add(petMesh);
  var pet = petC; pet.mesh = petMesh; pet.group = petMesh;
  _roomAdd('bedroom', pet);
  _pose.petPivot = pet.pivot; _pose.petMesh = pet.mesh; _pose.petOuter = pet.outer;
  var slipMat = _lambert({ color: 0xC9A06A });
  var slips = new _three.Group();
  [[-0.30, 0.42, 0.3], [-0.18, 0.46, -0.2]].forEach(function (sp) {
    var slip = _mesh(new _three.BoxGeometry(0.08, 0.02, 0.14), slipMat);
    slip.position.set(sp[0], 0.045, sp[1]);
    slip.rotation.y = sp[2];
    slips.add(slip);
  });
  _pose.book.add(slips);
  _roomShow('bedroom', slips);
}
function _buildRoomKitchen() {
  _roomShell('kitchen',
    _lambert({ map: _checkerTex(KIT.floorA, KIT.floorB) }),
    _lambert({ map: _wallLeftTexKit() }),
    _lambert({ map: _wallBackLTexKit() }),
    _lambert({ map: _wallBackRTexKit() }));
  _roomShow('kitchen', _rugMesh(_rugTex('#8FA98A'), 0.5, 0.35, 0.05, 0.15));
  /* 冰箱：体素箱体（前脸贴内部纹理）+ 薄盒上门（铰接在箱体左缘；开 0.33s → 停 1.2s → 关 0.2s）。 */
  var fr = _propCard(0.30, 0.55, -0.42, -0.25, _pose.book, 1);
  var frSide = _lambert({ color: 0xE8DDC8 });
  var frFront = _lambert({ map: _furnitureTex('fridge'), transparent: true, alphaTest: 0.05 });
  var frBox = _mesh(new _three.BoxGeometry(0.30, 0.55, 0.24),
    [frSide, frSide, frSide, frSide, frFront, frSide]);
  frBox.position.set(0, 0.275, 0);
  frBox.castShadow = true; frBox.receiveShadow = true;
  fr.pivot.add(frBox);
  _pose.fridgeMesh = frBox; /* 点按 raycast 用 */
  _roomData['kitchen'].cards.push(fr);
  _roomData['kitchen'].show.push(fr.outer);
  _allCards.push(fr);
  var hinge = new _three.Group();
  hinge.position.set(-0.14, 0, 0.13);
  fr.pivot.add(hinge);
  var doorSide = _lambert({ color: 0xE8DDC8 });
  var doorFront = _lambert({ map: _furnitureTex('fridgeDoor'), transparent: true, alphaTest: 0.05 });
  var doorMesh = _mesh(new _three.BoxGeometry(0.28, 0.24, 0.015),
    [doorSide, doorSide, doorSide, doorSide, doorFront, doorSide]);
  doorMesh.position.set(0.14, 0.43, 0);
  doorMesh.castShadow = true; doorMesh.receiveShadow = true;
  hinge.add(doorMesh);
  _pose.fridgeHinge = hinge;
  _pose.fridgeDoorMesh = doorMesh;
  var dtC = _roomAdd('kitchen', _prop3D('dining-table', 0.05, 0.05, _pose.book, 1));
  _regItem('flower', dtC.group.userData.parts.flower, 'wiggle', { axis: 'z', amp: 0.08 });
  var stoveC = _roomAdd('kitchen', _prop3D('stove', 0.35, -0.28, _pose.book, 1));
  _regItem('potlid', stoveC.group.userData.parts.potLid, 'lift', { axis: 'y', dist: 0.07, steam: true, steamFrom: { parent: stoveC.group, x: -0.05, y: 0.20, z: 0 } });
  var stoolK1 = _roomAdd('kitchen', _prop3D('stool', -0.30, 0.30, _pose.book, 1));
  _regItem('stool-k1', stoolK1.group, 'wiggle', { axis: 'z', amp: 0.06 });
  var stoolK2 = _roomAdd('kitchen', _prop3D('stool', 0.35, 0.30, _pose.book, 1));
  _regItem('stool-k2', stoolK2.group, 'wiggle', { axis: 'z', amp: 0.06 });
  /* 3D 拱窗（挂在后墙右）+ 墙架（挂在左墙）+ 橱柜（落地，贴后墙右；灶台往前挪 0.07 避开柜体）。 */
  var winKit = _archWindow3D(0.28, 0.46, ['#D1D5C5', '#E9E5D3']);
  winKit.position.set(0, 0.295, 0.012);
  _pose.wallBackR.add(winKit);
  _roomShow('kitchen', winKit);
  _regItem('window-kit', winKit.userData.parts.sash, 'hinge', { axis: 'y', openVal: -1.5 });
  var wshelfKit = _wallShelf3D();
  wshelfKit.position.set(0, 0.30, 0.19);
  _pose.wallL.add(wshelfKit);
  _roomShow('kitchen', wshelfKit);
  var cabC = _roomAdd('kitchen', _prop3D('cabinet', 0.2875, -0.495, _pose.book, 1));
  _regItem('cabinet', cabC.group.userData.parts.cabDoor, 'hinge', { axis: 'y', openVal: -1.5 });
}
function _buildRoomBath() {
  _roomShell('bath',
    _lambert({ map: _checkerTex(BATH.floorA, BATH.floorB) }),
    _lambert({ map: _wallLeftTexBath() }),
    _lambert({ map: _wallBackLTexBath() }),
    _lambert({ map: _wallBackRTexBath() }));
  _roomShow('bath', _rugMesh(_rugTex('#D89A9E'), 0.4, 0.25, 0.15, 0.35));
  /* 浴缸：体素缸体（外壳 + 水面）+ 气泡（小方块浮在水面上，随机闪烁）+ 纸船（平放在水面上）。 */
  var tubC = _propCard(0.55, 0.35, -0.10, 0.05, _pose.book, 1);
  var tubG = new _three.Group();
  _box3(0.55, 0.12, 0.30, 0xD89A9E, 0, 0.06, 0, tubG);          /* 缸体（粉，矮到 0.12） */
  /* 缸沿：四条边框（不是整块板，否则会盖住水面） */
  _box3(0.57, 0.02, 0.03, 0xC88A8E, 0, 0.14, 0.145, tubG);      /* 前沿 */
  _box3(0.57, 0.02, 0.03, 0xC88A8E, 0, 0.14, -0.145, tubG);     /* 后沿 */
  _box3(0.03, 0.02, 0.26, 0xC88A8E, -0.27, 0.14, 0, tubG);      /* 左沿 */
  _box3(0.03, 0.02, 0.26, 0xC88A8E, 0.27, 0.14, 0, tubG);       /* 右沿 */
  var waterM = _box3(0.51, 0.01, 0.26, 0x7AB8D8, 0, 0.125, 0, tubG); /* 水面（蓝，坐在缸体顶上 0.12–0.13，低于缸沿顶 0.15） */
  _regItem('tub', waterM, 'ripple', { water: waterM });
  tubC.pivot.add(tubG);
  _roomData['bath'].cards.push(tubC);
  _roomData['bath'].show.push(tubC.outer);
  _allCards.push(tubC);
  _bubbles = [];
  [[-0.16, -0.05], [-0.06, 0.02], [0.04, -0.08], [0.14, 0.03], [-0.10, 0.08], [0.08, -0.02], [0.18, 0.06]].forEach(function (bp) {
    var bm = _basic({ color: 0xFFFFFF, transparent: true, opacity: 0.85 });
    var b = _mesh(new _three.BoxGeometry(0.016 + Math.random() * 0.012, 0.012, 0.016 + Math.random() * 0.012), bm);
    b.position.set(bp[0], 0.135, bp[1]);
    tubG.add(b);
    _bubbles.push({ mesh: b, mat: bm, next: 0, target: 0.85, bx: bp[0], bz: bp[1], ph: Math.random() * Math.PI * 2 });
  });
  var boat = new _three.Group();
  _box3(0.06, 0.012, 0.035, 0xFFFFFF, 0, 0.006, 0, boat);       /* 纸船船身（平放） */
  _box3(0.02, 0.035, 0.004, 0xFFF3E0, 0, 0.03, 0, boat);        /* 纸船船帆 */
  boat.position.set(0.05, 0.13, 0.02);
  tubG.add(boat);
  _regItem('boat', boat, 'wiggle', { axis: 'z', amp: 0.08 });
  var bucketC = _roomAdd('bath', _prop3D('bucket', -0.45, 0.35, _pose.book, 1));
  _regItem('bucket', bucketC.group, 'wiggle', { axis: 'z', amp: 0.06 });
  var plantBathC = _roomAdd('bath', _prop3D('plant', 0.35, 0.30, _pose.book, 1));
  _regItem('plant-bath', plantBathC.group, 'wiggle', { axis: 'z', amp: 0.04 });
  /* 3D 拱窗（挂在后墙右）+ 圆镜（挂在后墙右）+ 洗手台（落地）+ 毛巾架（挂在左墙）。 */
  var winBath = _archWindow3D(0.22, 0.30, ['#CFE0D8', '#E9EFE8']);
  winBath.position.set(-0.08, 0.47, 0.012);
  _pose.wallBackR.add(winBath);
  _roomShow('bath', winBath);
  _regItem('window-bath', winBath.userData.parts.sash, 'hinge', { axis: 'y', openVal: -1.5 });
  var mirrorBath = _mirror3D();
  mirrorBath.position.set(0.1575, 0.26, 0.012);
  _pose.wallBackR.add(mirrorBath);
  _roomShow('bath', mirrorBath);
  _regItem('mirror', mirrorBath.userData.parts.mirrorGlass, 'glint', { mat: mirrorBath.userData.parts.mirrorMat });
  var sinkC = _roomAdd('bath', _prop3D('sinkvanity', 0.445, -0.495, _pose.book, 1));
  _regItem('sinkdoor', sinkC.group.userData.parts.sinkDoor, 'hinge', { axis: 'y', openVal: -1.5 });
  var rackBath = _towelRack3D();
  rackBath.position.set(0, 0.47, 0.28);
  _pose.wallL.add(rackBath);
  _roomShow('bath', rackBath);
  _regItem('towel', rackBath.userData.parts.towel, 'wiggle', { axis: 'x', amp: 0.08 });
  _regItem('towel2', rackBath.userData.parts.towel2, 'wiggle', { axis: 'x', amp: 0.08 });
}
function _buildRoomBalcony() {
  _roomShell('balcony',
    _lambert({ map: _floorTex(BALC.floor) }),
    _lambert({ map: _wallLeftTexBalc() }),
    _lambert({ map: _wallBackLTexBalc() }),
    _lambert({ map: _wallBackRTexBalc() }));
  _roomShow('balcony', _rugMesh(_rugTex(BALC.rug), 0.45, 0.32, 0.0, 0.05));
  /* 玻璃门：体素门框（方块）+ 玻璃 + 暖光面（0.23s 渐灭，实测 30.60–30.83s）。 */
  var door = _propCard(0.32, 0.62, -0.50, -0.15, _pose.book, 1);
  var doorG = new _three.Group();
  _box3(0.03, 0.62, 0.03, 0x4A3A5A, -0.145, 0.31, 0, doorG);   /* 左立柱 */
  _box3(0.03, 0.62, 0.03, 0x4A3A5A, 0.145, 0.31, 0, doorG);    /* 右立柱 */
  _box3(0.32, 0.03, 0.03, 0x4A3A5A, 0, 0.605, 0, doorG);       /* 顶梁 */
  _box3(0.32, 0.03, 0.03, 0x4A3A5A, 0, 0.015, 0, doorG);       /* 底梁 */
  /* 玻璃门扇：铰接在左立柱上，可向屋里打开（中横档跟着门扇走，不挡门）。 */
  var doorHinge = new _three.Group();
  doorHinge.position.set(-0.135, 0, 0);
  door.pivot.add(doorHinge);
  var glassMat = _basic({ color: 0x2A3A5A, transparent: true, opacity: 0.55, side: _three.DoubleSide });
  var glass = _mesh(new _three.PlaneGeometry(0.26, 0.56), glassMat);
  glass.position.set(0.135, 0.31, 0);
  doorHinge.add(glass);
  _box3(0.26, 0.02, 0.015, 0x4A3A5A, 0.135, 0.31, 0, doorHinge);/* 中横档（跟门走） */
  _box3(0.26, 0.015, 0.012, 0x4A3A5A, 0.135, 0.595, 0, doorHinge);/* 扇顶 */
  _box3(0.26, 0.015, 0.012, 0x4A3A5A, 0.135, 0.025, 0, doorHinge);/* 扇底 */
  _box3(0.012, 0.56, 0.012, 0x4A3A5A, 0.26, 0.31, 0, doorHinge);/* 扇右沿 */
  door.pivot.add(doorG);
  _regItem('door', doorHinge, 'hinge', { axis: 'y', openVal: -1.5 });
  _roomData['balcony'].cards.push(door);
  _roomData['balcony'].show.push(door.outer);
  _allCards.push(door);
  var lightMat = _basic({ map: _doorLightTex(), transparent: true, opacity: 1, depthWrite: false });
  var lightMesh = _mesh(new _three.PlaneGeometry(0.24, 0.50), lightMat);
  lightMesh.position.set(0, 0.31, 0.006);
  lightMesh.raycast = function () {}; /* 门洞暖光不挡点按：射线穿过去点到门扇 */
  door.pivot.add(lightMesh);
  _pose.doorLightMat = lightMat;
  var acC = _roomAdd('balcony', _prop3D('armchair', -0.15, -0.15, _pose.book, 1));
  _regItem('armchair', acC.group, 'wiggle', { axis: 'x', amp: 0.05 });
  var rtC = _roomAdd('balcony', _prop3D('round-table', 0.05, 0.05, _pose.book, 1));
  _regItem('cup', rtC.group.userData.parts.cup, 'wiggle', { axis: 'z', amp: 0.08 });
  /* 栏杆：沿前右缘的木栏（顶栏 + 立柱 + 底栏）。 */
  var rail = _propCard(0.64, 0.26, 0.28, 0.28, _pose.book, 1, Math.PI / 4);
  var railMat = _lambert({ color: 0x6A5568 });
  var topRail = _mesh(new _three.BoxGeometry(0.64, 0.03, 0.03), railMat);
  topRail.position.set(0, 0.24, 0);
  rail.pivot.add(topRail);
  var botRail = _mesh(new _three.BoxGeometry(0.64, 0.02, 0.02), railMat);
  botRail.position.set(0, 0.02, 0);
  rail.pivot.add(botRail);
  [-0.26, -0.13, 0, 0.13, 0.26].forEach(function (sx) {
    var slat = _mesh(new _three.BoxGeometry(0.02, 0.22, 0.02), railMat);
    slat.position.set(sx, 0.13, 0);
    rail.pivot.add(slat);
  });
  _roomData['balcony'].cards.push(rail);
  _roomData['balcony'].show.push(rail.outer);
  _allCards.push(rail);
  var plB1 = _roomAdd('balcony', _prop3D('plant', -0.45, 0.30, _pose.book, 1));
  _regItem('plant-b1', plB1.group, 'wiggle', { axis: 'z', amp: 0.04 });
  var plB2 = _roomAdd('balcony', _prop3D('plant', 0.45, -0.30, _pose.rightFloor, 1));
  _regItem('plant-b2', plB2.group, 'wiggle', { axis: 'z', amp: 0.04 });
  /* 星星：贴在后墙上的小亮点（极微闪烁），按 x 分进左右两半墙，随墙折叠。 */
  _stars = [];
  [[-0.45, 0.72], [-0.20, 0.80], [-0.05, 0.65], [0.15, 0.78], [0.35, 0.68], [0.48, 0.80], [-0.32, 0.55], [0.28, 0.55]].forEach(function (sp) {
    var sm = _basic({ color: 0xFFF8EE, transparent: true, opacity: 0.9 });
    var st = _mesh(new _three.CircleGeometry(0.008, 8), sm);
    var wallG = sp[0] < 0 ? _pose.wallBackL : _pose.wallBackR;
    st.position.set(sp[0] < 0 ? sp[0] + W / 2 : sp[0] - W / 2, sp[1] - 0.032, 0.01);
    wallG.add(st);
    _stars.push({ mesh: st, mat: sm, next: 0, target: 0.9 });
    _roomData['balcony'].show.push(st);
  });
}

/* ── 场景搭建（PerspectiveCamera，fov 25° 近等距；进屋是相机沿视线推近的 dolly） ── */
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
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  stage.appendChild(renderer.domElement);
  _renderer = renderer;
  var scene = new T.Scene();
  _scene = scene;
  var aspect = vw / vh;
  var camera = new T.PerspectiveCamera(CAM_FOV, aspect, 0.1, 50);
  camera.position.set(2.0, 3.0, 2.6);
  camera.lookAt(0, -0.02, 0);
  _camera = camera;
  _applyCamera();
  var amb = new T.AmbientLight(0xfff6ea, 0.9);
  scene.add(amb);
  var sun = new T.DirectionalLight(0xffe0b8, 0.55);
  sun.position.set(2, 4, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(512, 512);
  sun.shadow.camera.left = -1; sun.shadow.camera.right = 1;
  sun.shadow.camera.top = 1; sun.shadow.camera.bottom = -1;
  sun.shadow.camera.near = 0.5; sun.shadow.camera.far = 12;
  scene.add(sun);
  var book = new T.Group();
  scene.add(book);
  _pose.book = book; _pose.amb = amb; _pose.sun = sun;
  var cream = _lambert({ color: 0xF7EEDC });
  var wine = _lambert({ color: 0x8E3B4D });

  var block = _mesh(new T.BoxGeometry(2 * W, 0.03, D), cream);
  block.position.set(0, 0.015, 0);
  book.add(block);
  _pose.pageBlock = block;
  var spine = _mesh(new T.BoxGeometry(0.07, 0.055, D), wine);
  spine.position.set(-W - 0.005, 0.028, 0);
  book.add(spine);

  /* 地板：沿中央竖中缝铰接的两半（左半静止，右半随翻页折起）。材质按房间换。接阴影。 */
  var floorL = _mesh(new T.PlaneGeometry(W, D), _lambert({ color: 0xCB9E77 }));
  floorL.rotation.x = -Math.PI / 2;
  floorL.position.set(-W / 2, 0.032, 0);
  floorL.receiveShadow = true;
  book.add(floorL);
  _pose.floorL = floorL;
  var rightFloor = new T.Group();
  book.add(rightFloor);
  _pose.rightFloor = rightFloor;
  var floorR = _mesh(new T.PlaneGeometry(W, D), _lambert({ color: 0xCB9E77 }));
  floorR.rotation.x = -Math.PI / 2;
  floorR.position.set(W / 2, 0.032, 0);
  floorR.receiveShadow = true;
  rightFloor.add(floorR);
  _pose.floorR = floorR;

  /* 墙：左墙（左页）+ 后墙两半（左半在左页，右半随右地板折）。材质按房间换。接阴影。 */
  var wallL = new T.Group();
  wallL.position.set(-W, 0.032, 0);
  book.add(wallL);
  _pose.wallL = wallL;
  var wallLMesh = _mesh(new T.PlaneGeometry(D, H), _lambert({ color: 0xC59990 }));
  wallLMesh.rotation.y = Math.PI / 2;
  wallLMesh.position.set(0, H / 2, 0);
  wallLMesh.receiveShadow = true;
  wallL.add(wallLMesh);
  _pose.wallLMesh = wallLMesh;
  var wallBackL = new T.Group();
  wallBackL.position.set(-W / 2, 0.032, -D / 2);
  book.add(wallBackL);
  _pose.wallBackL = wallBackL;
  var wallBackLMesh = _mesh(new T.PlaneGeometry(W, H), _lambert({ color: 0xCFAC98 }));
  wallBackLMesh.position.set(0, H / 2, 0);
  wallBackLMesh.receiveShadow = true;
  wallBackL.add(wallBackLMesh);
  _pose.wallBackLMesh = wallBackLMesh;
  var wallBackR = new T.Group();
  wallBackR.position.set(W / 2, 0.032, -D / 2);
  rightFloor.add(wallBackR);
  _pose.wallBackR = wallBackR;
  var wallBackRMesh = _mesh(new T.PlaneGeometry(W, H), _lambert({ color: 0xCFAC98 }));
  wallBackRMesh.position.set(0, H / 2, 0);
  wallBackRMesh.receiveShadow = true;
  wallBackR.add(wallBackRMesh);
  _pose.wallBackRMesh = wallBackRMesh;

  _buildRoomBedroom();
  _buildRoomKitchen();
  _buildRoomBath();
  _buildRoomBalcony();

  /* 页边扇子：右侧一叠彩色页边（紫、绿、黄、粉），一直留在右缘。 */
  var fan = new T.Group();
  fan.position.set(W + 0.03, 0.1, -0.25);
  book.add(fan);
  _pose.fan = fan;
  for (var i = 0; i < 4; i++) {
    var leaf = _mesh(new T.BoxGeometry(0.018, 0.38, D * 0.35),
      _lambert({ color: parseInt(FAN_COLORS[i].slice(1), 16) }));
    leaf.position.set(i * 0.05, 0.12, -0.22 + i * 0.10);
    leaf.rotation.z = (i - 1.5) * 0.22;
    fan.add(leaf);
  }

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

  /* 翻页叶子：铰接在左缘书脊上（跟封面同一个铰链），房间之间真翻页时把出去的
   * 整间房（墙+地板+家具+宠物）挂到它上面，绕书脊刚性旋转 0→180°；新房预先立在
   * 主场景下面，随叶子转走渐现。叶子自带一套壳（五片），翻页开始时换成出去那间
   * 房的材质；壳面在法线方向微偏 0.004，避免 f=0 时与主壳共面闪烁。
   * 注意：不能绕中缝铰接——房间横跨整页（x∈[-W,W]），中缝铰接会把左半间房甩到
   * 书面以下（家具倒挂在书外）；左脊铰接整间房始终在书面上方扫过，跟封面一样。 */
  var flipLeaf = new T.Group();
  flipLeaf.position.set(-W, 0.032, 0);
  book.add(flipLeaf);
  _pose.flipLeaf = flipLeaf;
  var leafShell = {};
  var leafFloorL = _mesh(new T.PlaneGeometry(W, D), cream);
  leafFloorL.rotation.x = -Math.PI / 2;
  leafFloorL.position.set(W / 2, 0.004, 0);
  leafFloorL.receiveShadow = true;
  flipLeaf.add(leafFloorL);
  leafShell.floorL = leafFloorL;
  var leafFloorR = _mesh(new T.PlaneGeometry(W, D), cream);
  leafFloorR.rotation.x = -Math.PI / 2;
  leafFloorR.position.set(3 * W / 2, 0.004, 0);
  leafFloorR.receiveShadow = true;
  flipLeaf.add(leafFloorR);
  leafShell.floorR = leafFloorR;
  var leafWallL = _mesh(new T.PlaneGeometry(D, H), cream);
  leafWallL.rotation.y = Math.PI / 2;
  leafWallL.position.set(0.004, H / 2, 0);
  leafWallL.receiveShadow = true;
  flipLeaf.add(leafWallL);
  leafShell.wallL = leafWallL;
  var leafWallBL = _mesh(new T.PlaneGeometry(W, H), cream);
  leafWallBL.position.set(W / 2, H / 2, -D / 2 + 0.004);
  leafWallBL.receiveShadow = true;
  flipLeaf.add(leafWallBL);
  leafShell.wallBL = leafWallBL;
  var leafWallBR = _mesh(new T.PlaneGeometry(W, H), cream);
  leafWallBR.position.set(3 * W / 2, H / 2, -D / 2 + 0.004);
  leafWallBR.receiveShadow = true;
  flipLeaf.add(leafWallBR);
  leafShell.wallBR = leafWallBR;
  _pose.leafShell = leafShell;
  flipLeaf.visible = false;

  _bindPointer(renderer.domElement);
  _resizeHandler = function () { _resize(); };
  window.addEventListener('resize', _resizeHandler);
  _resize();
}

/* ── 房间切换：换共享面的材质 + 显隐本房物件；环境事件只复位，不启动定时器 ── */
var _visStop = -1, _headApplied = -1, _hintApplied = '';
function _applyRoom(stopIdx) {
  var r = _roomOfStop(stopIdx);
  _roomIdx = r;
  var bed = _roomData['bedroom'];
  if (r === 0) {
    /* 封面：房间合在封面下，内容先按卧室备着（开场要升起来的是卧室）。 */
    if (bed) {
      _pose.floorL.material = bed.mats.floor;
      _pose.floorR.material = bed.mats.floor;
      _pose.wallLMesh.material = bed.mats.wallL;
      _pose.wallBackLMesh.material = bed.mats.wallBL;
      _pose.wallBackRMesh.material = bed.mats.wallBR;
    }
    Object.keys(_roomData).forEach(function (k) {
      _roomData[k].show.forEach(function (o) { o.visible = false; });
    });
    return;
  }
  var room = STOPS[r];
  var rd = _roomData[room];
  if (!rd) return;
  _pose.floorL.material = rd.mats.floor;
  _pose.floorR.material = rd.mats.floor;
  _pose.wallLMesh.material = rd.mats.wallL;
  _pose.wallBackLMesh.material = rd.mats.wallBL;
  _pose.wallBackRMesh.material = rd.mats.wallBR;
  Object.keys(_roomData).forEach(function (k) {
    var vis = (k === room);
    _roomData[k].show.forEach(function (o) { o.visible = vis; });
  });
  if (_pose.fridgeHinge) _pose.fridgeHinge.rotation.y = 0;
  _fridge = null;
  if (_pose.doorLightMat) _pose.doorLightMat.opacity = 1;
  _door = null;
  _bubbles.forEach(function (b) { b.mat.opacity = 0.4 + Math.random() * 0.6; b.next = 0; });
  _stars.forEach(function (s) { s.mat.opacity = 0.9; s.next = 0; });
}
/* 底色 + 夜色：落位时换（CSS 0.5s crossfade，实测 27.50–28.00s，照视频进阳台那一下）。 */
function _applyTint(stopIdx) {
  if (!_overlay) return;
  _overlay.style.backgroundColor = _tintOfStop(stopIdx);
  var night = _isNightStop(stopIdx);
  _overlay.classList.toggle('phb-night', night);
  if (_gridNight) _gridNight.style.opacity = night ? '1' : '0';
}
/* 姿态快照：一次翻页里的全部驱动量。真翻页（方案 A）：房间之间是整间房挂在叶子上
 * 绕左脊刚性旋转（无塌陷、无白页、无一帧弹起）；进场是封面翻开、房间同步立起、
 * 相机后段推近（dolly 在 _tick 里算 _zoomF）。
 * 注意：进场房间不能在 f=0 就全立——封面合着时盖在 y=0.06，立起的墙（0.93 高）
 * 会穿出封面；所以房间随封面同步起（封面翻到 90° 时房间正好全立、正好被露出），
 * 不是封面翻完再升的两拍。 */
function _poseState() {
  var st = { openF: 1, coverRot: Math.PI, coverY: 0.02, leafRot: 0, leafVis: false, bend: 0, flat: 0, dispStop: _pageIdx, headStop: _pageIdx };
  if (!_turn) {
    if (_pageIdx === 0) { st.openF = 0; st.coverRot = 0; st.coverY = 0.06; st.flat = Math.PI / 2; }
    return st;
  }
  var t = _turn, f = t.f;
  if (t.mode === 'open') {
    /* 封面翻开（前 70%，smoothstep 慢起）+ 房间同步立起：flat 跟封面走，
     * 封面到 90° 时房间正好全立、被露出；无超调（旧 ease-out-back 已删）。 */
    var openF = (t.from === 0) ? f : (1 - f);
    var coverU = clamp01(openF / 0.7);
    var coverE = coverU * coverU * (3 - 2 * coverU);
    st.openF = coverE;
    st.coverRot = Math.PI * coverE;
    st.coverY = lerp(0.06, 0.02, coverE); /* 翻开的封面平放在书左侧，不沉到书底下 */
    st.bend = curlBend(f);
    st.flat = (1 - coverE) * Math.PI / 2;
    st.dispStop = 1;
    st.headStop = openF >= 0.7 ? 1 : 0;
  } else {
    /* 房间之间：叶子带走出去那间房，刚性旋转 0→180°（跟主进度 f，hermite/手指驱动，
     * 不再套 ease）；新房预先立在下面（_beginTurn 摆好，f≥0.05 再现）。
     * 封面：房间之间一直开着；从封面拖进来时翻开、往封面翻时合上，房间随它同步起落。
     * 同一间房（阳台↔片尾卡）不翻叶子。 */
    var fromR = _roomOfStop(t.from), toR = _roomOfStop(t.to);
    var sameRoom = (fromR === toR);
    var involvesCover = (t.from === 0 || t.to === 0);
    var cov = 1;
    if (t.to === 0) cov = 1 - f;
    else if (t.from === 0) cov = f;
    var covU = clamp01(cov / 0.7);
    var covE = covU * covU * (3 - 2 * covU);
    st.coverRot = Math.PI * covE;
    st.coverY = lerp(0.06, 0.02, covE);
    st.bend = 0; /* 翻页时封面不卷曲；卷曲只在封面自己翻开/合上时（open 模式） */
    st.flat = involvesCover ? (1 - covE) * Math.PI / 2 : 0;
    st.openF = involvesCover ? covE : 1;
    st.leafRot = sameRoom ? 0 : Math.PI * f;
    st.leafVis = !sameRoom && fromR >= 1 && fromR <= 4 && toR >= 1 && toR <= 4;
    /* 页眉：叶子转到一半（新房露出一半）时直接换标题，不淡出。 */
    st.dispStop = f < 0.5 ? t.from : t.to;
    st.headStop = st.dispStop;
  }
  return st;
}
/* ── 姿态：翻页进度驱动一切（封面卷曲 + 家具立起/躺平 + 页眉） ── */
function _applyPose() {
  var st = _poseState();
  var F = fold();
  /* 右地板 V 折只在书合着时用（合书的折叠姿态）；翻页时地板必须平着，
   * 否则中途竖起来露白页（旧 bug：bend 中途最大，右地板立到 90°）。 */
  var alpha = 0;
  if (!_turn && _pageIdx === 0) {
    alpha = Math.PI / 2 * 0.8;
    if (F && F.floorApex) {
      try {
        var ap = F.floorApex(W, 90);
        alpha = Math.asin(Math.max(0, Math.min(1, ap.height / W)));
      } catch (e2) {}
    }
  }
  if (_pose.rightFloor) _pose.rightFloor.rotation.z = alpha;
  if (_pose.cover) {
    _pose.cover.rotation.z = st.coverRot;
    _pose.cover.position.y = st.coverY;
    var R = rf(), tilt = 0;
    if (R && R.foldTiltDeg) tilt = R.foldTiltDeg(_grabH) * Math.PI / 180 * 0.5;
    _pose.cover.rotation.x = tilt;
  }
  if (_pose.segB) _pose.segB.rotation.z = st.bend * 0.5;
  /* 翻页叶子：刚性旋转，带走出去那间房；新房在叶子转开 5%（约 9°）后再现，
   * 避免两间房在同一位置重叠闪烁。 */
  if (_pose.flipLeaf) {
    _pose.flipLeaf.visible = st.leafVis;
    _pose.flipLeaf.rotation.z = st.leafRot;
  }
  if (_turn && _turn.mode === 'turn' && _leafTo && !_leafRevealed && _turn.f >= 0.05) {
    var rdTo = _roomData[_leafTo];
    if (rdTo) rdTo.show.forEach(function (o) { if (o) o.visible = true; });
    _leafRevealed = true;
  }
  var flat = st.flat;
  if (_pose.wallL) _pose.wallL.rotation.z = -flat;
  if (_pose.wallBackL) _pose.wallBackL.rotation.x = flat;
  if (_pose.wallBackR) _pose.wallBackR.rotation.x = flat;
  _allCards.forEach(function (c) { if (c.pivot) c.pivot.rotation.x = (c.lie || 1) * flat; });
  if (_pose.fan && F && F.pageRotations) {
    try {
      var rots = F.pageRotations(STOPS.length, st.dispStop);
      _pose.fan.rotation.z = (rots[0] || 0) * 0.08;
    } catch (e3) {}
  }
  /* 翻页中途不换房（只针对房间之间的 'turn'）：房间在翻页开始时已经摆好（_beginTurn），
   * 中途只换页眉/片尾卡；落位时 _settleTurn 再 _applyRoom。旧的“55% 处换房 + 一帧弹起”已删。
   * 进场（'open'）不在此限：要在翻页开始就摆好房间，家具跟着封面一起立起来。 */
  if (st.dispStop !== _visStop && (!_turn || _turn.mode !== 'turn')) { _applyRoom(st.dispStop); _visStop = st.dispStop; }
  /* 页眉：封面与房间 crossfade；房间之间翻页时叶子转到一半直接换文案，不淡出。 */
  if (st.headStop === 0) {
    if (_headCover) _headCover.style.opacity = (1 - st.openF).toFixed(2);
    if (_headRoom) _headRoom.style.opacity = '0';
  } else {
    if (_headCover) _headCover.style.opacity = '0';
    if (_headRoom) {
      if (_headApplied !== st.headStop) { _setRoomHead(STOPS[st.headStop]); _headApplied = st.headStop; }
      _headRoom.style.opacity = st.openF.toFixed(2);
    }
  }
  if (st.headStop === 5) { if (_headRoom) _headRoom.style.opacity = '0'; }
  if (_diaryBtn) {
    var showDiary = st.headStop !== 0 && st.headStop !== 5;
    _diaryBtn.style.opacity = showDiary ? st.openF.toFixed(2) : '0';
  }
  if (_flipBtn) _flipBtn.classList.toggle('on', _open && st.openF > 0.5);
  /* 提示按当前页眉（headStop）取：stop 变或放大状态（_zoomF 跨 0.5）变都刷新。
   * 旧版在 _tick 里按 _pageIdx（落位页）取，翻页中途 zoom 一跨 0.5 就把提示写回
   * 出发页（从封面拖进来时，f=0.75 的提示会跳回“点一下封面，进屋”）。 */
  var hz = _zoomF > 0.5;
  if (_hint && (_hintApplied !== STOPS[st.headStop] || hz !== _hintZoomed)) { _setHint(STOPS[st.headStop]); _hintApplied = STOPS[st.headStop]; _hintZoomed = hz; }
  /* 片尾卡：叶子转到一半（dispStop 切到 5）开始淡入，CSS 0.9s crossfade + 元素 stagger。 */
  if (_endCard) _endCard.classList.toggle('on', st.dispStop === 5);
}
function _petPose(now) {
  var pivot = _pose.petPivot, mesh = _pose.petMesh;
  if (!pivot || !mesh) return;
  var st = _poseState();
  var o = st.openF;
  var base = -((1 - o) * Math.PI / 2 + o * (_petAsleep ? 1.35 : 0));
  var rot = base, sy = 1, sx = 1;
  if (_stretch) {
    var k = (now - _stretch.t0) / 900;
    if (k >= 1) { _stretch = null; }
    else if (k < 1 / 3) { var u = k * 3; rot = base * (1 - u); sy = 1 + 0.25 * u; }
    else { var v = (k - 1 / 3) / (2 / 3); rot = base * v; sy = 1 + 0.25 * (1 - v); }
  } else if (_roomIdx === 1 && !_reduced) {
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
  _applyCamera();
  _renderer.setSize(vw, vh);
  _renderOnce();
}

/* ── 真翻页的叶子准备/复位（方案 A） ──
 * _beginTurn(t)：翻页开始时，把出去那间房挂到叶子上（attach 保世界变换，
 * 另存一份局部变换供复位），叶子壳换成出去那间房的材质；主场景摆进来的房间
 * （只换壳材质，家具先藏着，叶子转开 5% 后 _applyPose 再现）。
 * 只在两间不同房间之间（1–4）翻页时挂叶子；涉及封面（0）或片尾卡（5，同间房）
 * 时不挂——封面翻开/合上时房间在主场景里随封面同步起落，片尾卡 3D 场景不变。
 * _restoreLeaf(commit)：翻页结束/取消时，把叶子上的物件放回原父级、恢复局部
 * 变换；提交则藏起来（已不是当前房），取消则恢复可见、主壳材质复位。 */
var _leafCarry = [];   /* [{ obj, parent, pos, rot, scl, vis }] 叶子上挂着的出去那间房的物件 */
var _leafFrom = null;  /* 出去那间房的房名（取消时主壳材质要复位回去） */
var _leafTo = null;    /* 进来的那间房的房名（f≥0.05 时 _applyPose 再现它） */
var _leafRevealed = false;
function _beginTurn(t) {
  _leafCarry = []; _leafFrom = null; _leafTo = null; _leafRevealed = false;
  if (!t || t.mode !== 'turn') return;
  var fromR = _roomOfStop(t.from), toR = _roomOfStop(t.to);
  if (fromR < 1 || fromR > 4 || toR < 1 || toR > 4) {
    /* 涉及封面：从封面拖进来时主场景直接摆进来的房间（站着），封面翻开即现。 */
    if (t.from === 0 && toR >= 1 && toR <= 4) {
      var rdIn = _roomData[STOPS[toR]];
      if (rdIn) {
        _pose.floorL.material = rdIn.mats.floor;
        _pose.floorR.material = rdIn.mats.floor;
        _pose.wallLMesh.material = rdIn.mats.wallL;
        _pose.wallBackLMesh.material = rdIn.mats.wallBL;
        _pose.wallBackRMesh.material = rdIn.mats.wallBR;
        rdIn.show.forEach(function (o) { if (o) o.visible = true; });
      }
    }
    return;
  }
  if (fromR === toR) return; /* 同一间房（阳台↔片尾卡），不翻叶子 */
  var fromName = STOPS[fromR], toName = STOPS[toR];
  var rd = _roomData[fromName], rdTo = _roomData[toName];
  var leaf = _pose.flipLeaf;
  if (!rd || !rdTo || !leaf) return;
  /* 叶子壳用出去那间房的材质。 */
  if (_pose.leafShell) {
    _pose.leafShell.floorL.material = rd.mats.floor;
    _pose.leafShell.floorR.material = rd.mats.floor;
    _pose.leafShell.wallL.material = rd.mats.wallL;
    _pose.leafShell.wallBL.material = rd.mats.wallBL;
    _pose.leafShell.wallBR.material = rd.mats.wallBR;
  }
  /* 把出去那间房的物件挂到叶子上（attach 保世界变换，另存局部变换供复位）。 */
  try { if (_scene) _scene.updateMatrixWorld(true); else if (_pose.book) _pose.book.updateMatrixWorld(true); } catch (e0) {}
  rd.show.forEach(function (o) {
    if (!o || !o.parent) return;
    _leafCarry.push({ obj: o, parent: o.parent, pos: o.position.clone(), rot: o.rotation.clone(), scl: o.scale.clone(), vis: o.visible });
    leaf.attach(o);
  });
  leaf.visible = true;
  leaf.rotation.z = 0;
  /* 主场景摆进来的房间：只换壳材质，进来的家具先藏着（叶子转开 5% 再现）。 */
  _pose.floorL.material = rdTo.mats.floor;
  _pose.floorR.material = rdTo.mats.floor;
  _pose.wallLMesh.material = rdTo.mats.wallL;
  _pose.wallBackLMesh.material = rdTo.mats.wallBL;
  _pose.wallBackRMesh.material = rdTo.mats.wallBR;
  rdTo.show.forEach(function (o) { if (o) o.visible = false; });
  _leafFrom = fromName;
  _leafTo = toName;
  /* 冰箱/门灯状态复位（照 _applyRoom 的做法，但 _roomIdx 不动——翻页中途仍是出去那间）。 */
  if (_pose.fridgeHinge) _pose.fridgeHinge.rotation.y = 0;
  _fridge = null;
  if (_pose.doorLightMat) _pose.doorLightMat.opacity = 1;
  _door = null;
}
function _restoreLeaf(commit) {
  var leaf = _pose.flipLeaf;
  _leafCarry.forEach(function (rec) {
    if (!rec.obj || !rec.parent) return;
    rec.parent.add(rec.obj);
    rec.obj.position.copy(rec.pos);
    rec.obj.rotation.copy(rec.rot);
    rec.obj.scale.copy(rec.scl);
    rec.obj.visible = commit ? false : rec.vis;
  });
  _leafCarry = [];
  if (leaf) { leaf.visible = false; leaf.rotation.z = 0; }
  if (!commit && _leafFrom) {
    /* 取消：主壳材质复位回出去那间房。 */
    var rd = _roomData[_leafFrom];
    if (rd) {
      _pose.floorL.material = rd.mats.floor;
      _pose.floorR.material = rd.mats.floor;
      _pose.wallLMesh.material = rd.mats.wallL;
      _pose.wallBackLMesh.material = rd.mats.wallBL;
      _pose.wallBackRMesh.material = rd.mats.wallBR;
    }
  }
  _leafFrom = null; _leafTo = null; _leafRevealed = false;
}

/* ── 翻页：_flipTo(to, from, { dur, mode })；mode 'open' 是封面开合，'turn' 是房间之间 ── */
function _flipTo(targetIdx, fromIdx, opts) {
  if (_turn) return false;
  targetIdx = clampIdx(targetIdx);
  fromIdx = clampIdx(fromIdx == null ? _pageIdx : fromIdx);
  if (targetIdx === fromIdx) return false;
  opts = opts || {};
  _clearAmbientTimers();
  _turn = { from: fromIdx, to: targetIdx, mode: opts.mode || 'turn', f: 0, f0: 0, target: 1, v0: 0, t0: performance.now(), dur: opts.dur || TURN_MS, dragging: false };
  _beginTurn(_turn);
  _ensureLoop();
  return true;
}
/* 落位：记页、换底色/夜色、启动本房环境事件；开场自动链继续快翻到记页。 */
function _settleTurn() {
  var t = _turn;
  if (!t) return;
  var toIdx = t.to;
  var committed = (t.target !== 0);
  _restoreLeaf(committed); /* 先把叶子上的物件放回原处（提交则藏起，取消则恢复可见）。 */
  _turn = null;
  if (!committed) { /* 拖拽取消：回到原页，不换页；主壳/显隐复位回当前房。 */
    _applyRoom(_pageIdx); _visStop = _pageIdx;
    _renderOnce();
    return;
  }
  _pageIdx = toIdx;
  _page = STOPS[toIdx];
  _applyRoom(toIdx); _visStop = toIdx;
  _applyTint(toIdx);
  if (_headApplied !== toIdx) { _setRoomHead(STOPS[toIdx]); _headApplied = toIdx; }
  _savePage(_pet.skin, STOPS[toIdx]);
  _scheduleAmbient(toIdx);
  _applyPose();
  _renderOnce();
  if (_autoChain) {
    if (_pageIdx < _autoChain.target) _flipTo(_pageIdx + 1, _pageIdx, { dur: CATCHUP_MS, mode: 'turn' });
    else _autoChain = null;
  }
}
/* 相机：透视相机（fov 25°，近等距）。进屋是相机沿视线推近（dolly），距离按屏幕
 * 宽高比算：书尺度时横向半宽 0.95，全屏时 0.72（ZOOM_HALF_W），跟原来正交的取景
 * 一致；推近有视差（前景相对后景位移），不是整图均匀放大。取景纵向偏移 CAM_OFF_Y
 * 用 lookAt 目标上移实现。 */
function _applyCamera() {
  if (!_camera || !_stage) return;
  var vw = _stage.clientWidth || window.innerWidth || 390;
  var vh = _stage.clientHeight || window.innerHeight || 844;
  var aspect = vw / vh;
  if (!_camera.isPerspectiveCamera) return;
  _camera.aspect = aspect;
  var tanH = Math.tan(CAM_FOV * Math.PI / 360);
  var dFar = 0.95 / (tanH * aspect);
  var dNear = ZOOM_HALF_W / (tanH * aspect);
  var d = lerp(dFar, dNear, _zoomF);
  var dl = Math.sqrt(2 * 2 + 3.02 * 3.02 + 2.6 * 2.6); /* 视线方向：目标 (0,-0.02,0) → 相机 (2.0,3.0,2.6)，跟原来正交相机一致 */
  var dx = 2 / dl, dy = 3.02 / dl, dz = 2.6 / dl;
  _camera.position.set(0 + dx * d, -0.02 + dy * d, 0 + dz * d);
  _camera.lookAt(0, -0.02 + CAM_OFF_Y, 0);
  _camera.updateProjectionMatrix();
}
/* 主循环：翻页进度（RealFlip.hermiteRelease，带释放速度）+ 环境事件 + 姿态 + 渲染。
 * 书开着就一直跑（呼吸、泡泡、星星都要逐帧动），关书即停。 */
function _tick(now) {
  if (!_open || _disposed) { _raf = 0; _loopOn = false; return; }
  if (_turn && !_turn.dragging) {
    var t = _turn, R = rf();
    var elapsed = now - t.t0;
    var dur = t.dur || TURN_MS;
    if (t.mode === 'open') t.f = clamp01(elapsed / dur); /* 开场主进度 linear：封面 linear、房间 ease-out 各自定义，不再被 hermite/easeIO 双重缓动 */
    else if (R && R.hermiteRelease) t.f = clamp01(R.hermiteRelease(t.f0, t.v0 || 0, t.target, dur, elapsed));
    else t.f = lerp(t.f0, t.target, easeIO(clamp01(elapsed / dur)));
    if (elapsed >= dur) { t.f = t.target; _settleTurn(); }
  }
  /* 放大跟翻页走：房间页=全屏（1），封面/结尾卡=书尺度（0）；拖拽时跟手指。
   * 进场（open）只在后段推近（f 0.4→1，房间已经露出），不要一开始就放大——
   * 旧版 zoom 跟主进度 f 线性走，封面还没翻开相机已经推了 38%。 */
  if (_turn) {
    if (_turn.mode === 'open') {
      var zp = clamp01((_turn.f - 0.4) / 0.6);
      var ze = zp * zp * (3 - 2 * zp);
      _zoomF = (_turn.from === 0) ? ze : (1 - ze);
    } else {
      var zf = _turn.f, zs = zf * zf * (3 - 2 * zf);
      var zFrom = (_turn.from >= 1 && _turn.from <= 4) ? 1 : 0;
      var zTo = (_turn.to >= 1 && _turn.to <= 4) ? 1 : 0;
      _zoomF = zFrom + (zTo - zFrom) * zs;
    }
  } else {
    _zoomF = (_pageIdx >= 1 && _pageIdx <= 4) ? 1 : 0;
  }
  _applyCamera();
  _ambientTick(now);
  _applyPose();
  _petPose(now);
  if (_renderer && _scene && _camera) _renderer.render(_scene, _camera);
  _raf = requestAnimationFrame(_tick);
}
function _ensureLoop() {
  if (_loopOn || !_open) return;
  _loopOn = true;
  _raf = requestAnimationFrame(_tick);
}
function _stopLoop() {
  _loopOn = false;
  if (_raf) { cancelAnimationFrame(_raf); _raf = 0; }
}
/* ── 拖动翻页：左滑前进、右滑后退；方向随指针实时重算；松手 p ≥ 0.35 或 fling 即提交 ── */
function _bindPointer(el) {
  if (!el) return;
  var startX = 0, startY = 0, moved = false, pid = null, lastDx = 0;
  var lastF = 0, lastT = 0, vx = 0;
  el.addEventListener('pointerdown', function (e) {
    if (_turn && !_turn.dragging) return;
    startX = e.clientX; startY = e.clientY;
    moved = false; pid = e.pointerId; lastDx = 0; lastF = 0; lastT = performance.now(); vx = 0;
    try {
      var r = el.getBoundingClientRect();
      if (r.height) _grabH = clamp01((e.clientY - r.top) / r.height);
    } catch (e2) {}
    try { el.setPointerCapture(e.pointerId); } catch (e3) {}
  });
  el.addEventListener('pointermove', function (e) {
    if (pid === null || e.pointerId !== pid) return;
    var dx = e.clientX - startX, dy = e.clientY - startY;
    lastDx = dx;
    if (!moved && Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
    moved = true;
    if (Math.abs(dx) < Math.abs(dy)) return;
    var d = (dx < 0) ? 1 : -1;
    var to = clampIdx(_pageIdx + d);
    if (to === _pageIdx) { if (_turn && _turn.dragging) { _restoreLeaf(false); _applyRoom(_pageIdx); _visStop = _pageIdx; _turn = null; _renderOnce(); } return; }
    if (!_turn || !_turn.dragging || _turn.to !== to) {
      if (_turn && _turn.dragging) { _restoreLeaf(false); _applyRoom(_pageIdx); _visStop = _pageIdx; }
      _clearAmbientTimers();
      _turn = { from: _pageIdx, to: to, mode: 'turn', f: 0, f0: 0, target: 1, v0: 0, t0: performance.now(), dur: TURN_MS, dragging: true };
      _beginTurn(_turn);
      lastF = 0; lastT = performance.now(); vx = 0;
      _ensureLoop();
    }
    var f = clamp01(Math.abs(dx) / 220);
    var now = performance.now();
    var dt = now - lastT;
    if (dt > 0) vx = (f - lastF) / (dt / 1000);
    lastF = f; lastT = now;
    _turn.f = f;
    _turn.vx = vx;
  });
  var end = function (e) {
    if (pid === null || (e && e.pointerId !== pid)) return;
    pid = null;
    var dx = e ? (e.clientX - startX) : lastDx;
    if (!moved) { if (_turn && _turn.dragging) { _restoreLeaf(false); _applyRoom(_pageIdx); _visStop = _pageIdx; _turn = null; _renderOnce(); } if (e) _onTap(e); return; }
    if (!_turn || !_turn.dragging) {
      if (_pageIdx === 0 && dx > 40) close();
      return;
    }
    var t = _turn;
    var commit = t.f >= COMMIT_P || Math.abs(t.vx || 0) > FLING_V;
    var dist = Math.abs((commit ? 1 : 0) - t.f);
    t.dragging = false;
    t.f0 = t.f;
    t.target = commit ? 1 : 0;
    t.v0 = commit ? Math.abs(t.vx || 0) : -Math.abs(t.vx || 0);
    t.t0 = performance.now();
    t.dur = Math.max(150, Math.min(700, TURN_MS * Math.max(dist, 0.15)));
    _ensureLoop();
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', function () {
    if (pid === null) return;
    pid = null;
    if (_turn && _turn.dragging) { _turn.dragging = false; _turn.f0 = _turn.f; _turn.target = 0; _turn.v0 = 0; _turn.t0 = performance.now(); _turn.dur = 350; _ensureLoop(); }
  });
}
/* 点按：宠物（卧室、醒着）→ 伸懒腰；冰箱 → 重播开门；家具 → 各自的动作；书身 → 只有封面/结尾卡翻页。 */
function _itemOf(o) {
  var n = 0;
  while (o && n < 6) { if (o.userData && o.userData.phbItem) return o.userData.phbItem; o = o.parent; n++; }
  return null;
}
/* ============ 家具互动：注册表 + 开合动画（复用冰箱铰链的思路） ============
   _regItem(id, obj, kind, opts)：给一件家具打上可点标记（userData.phbItem），
   _onTap 的射线命中它就调 _toggleItem。kind：
   hinge 铰链（rotation[axis] 0→openVal，如被子/窗扇/柜门/书盖/玻璃门）、
   slide 抽拉（position[axis] base→base+dist，如抽屉/书架的书）、
   lift 抬起（position.y base→base+dist，如锅盖，掀开时冒蒸汽）、
   lamp 台灯开关（灯罩发光 + 点光源明暗）、
   wiggle 摇一下（rotation[axis] 衰减正弦 650ms，如凳子/花/杯子/毛巾/绿植）、
   ripple 水波（水面缩放脉冲 + 气泡跳一下，如浴缸）、
   glint 镜面闪一下（玻璃面颜色亮一下）。 */
function _regItem(id, obj, kind, opts) {
  if (!obj) return;
  opts = opts || {};
  obj.userData.phbItem = id;
  var it = { kind: kind, obj: obj, open: false, axis: opts.axis || 'y', openVal: opts.openVal || 0, dist: opts.dist || 0, amp: opts.amp || 0.06, dur: opts.dur || 380, base: 0, steam: !!opts.steam, steamFrom: opts.steamFrom || null, mat: opts.mat || null, water: opts.water || null };
  if (kind === 'hinge') it.base = obj.rotation[it.axis];
  else if (kind === 'slide' || kind === 'lift') it.base = obj.position[it.axis];
  _items[id] = it;
}
function _toggleItem(id) {
  var it = _items[id];
  if (!it) return;
  var now = performance.now();
  if (it.kind === 'hinge' || it.kind === 'slide' || it.kind === 'lift') {
    it.open = !it.open;
    var cur = (it.kind === 'hinge') ? it.obj.rotation[it.axis] : it.obj.position[it.axis];
    var to = it.open ? (it.kind === 'hinge' ? it.openVal : it.base + it.dist) : (it.kind === 'hinge' ? 0 : it.base);
    _fx[id] = { kind: it.kind, obj: it.obj, axis: it.axis, from: cur, to: to, t0: now, dur: it.dur };
    if (it.steam && it.open && it.steamFrom) _spawnSteam(it.steamFrom);
  } else if (it.kind === 'lamp') {
    it.open = !it.open;
    var parts = it.obj.userData.parts || {};
    if (parts.lampMat) {
      parts.lampMat.emissiveIntensity = it.open ? 0.05 : 0.55;
      parts.lampMat.color.setHex(it.open ? 0x8A7A6A : 0xFFD98A);
    }
    if (parts.lampLight) parts.lampLight.intensity = it.open ? 0 : 0.5;
  } else if (it.kind === 'wiggle') {
    _fx[id] = { kind: 'wiggle', obj: it.obj, axis: it.axis, amp: it.amp, t0: now, dur: 650 };
  } else if (it.kind === 'ripple') {
    _fx[id] = { kind: 'ripple', water: it.water, t0: now, dur: 900 };
  } else if (it.kind === 'glint') {
    _fx[id] = { kind: 'glint', mat: it.mat, t0: now, dur: 500 };
  }
}
/* 锅盖掀开时冒三股蒸汽：小白方块上升变淡，1.2s 散掉。 */
function _spawnSteam(from) {
  var i, off;
  for (i = 0; i < 3; i++) {
    off = (i - 1) * 0.03;
    var mat = _basic({ color: 0xFFFFFF, transparent: true, opacity: 0.85 });
    var m = _mesh(new _three.BoxGeometry(0.02, 0.02, 0.02), mat);
    m.position.set(from.x + off, from.y, from.z + (i % 2 ? 0.015 : -0.015));
    from.parent.add(m);
    _steams.push({ mesh: m, mat: mat, t0: performance.now(), dur: 1200, y0: from.y });
  }
}
function _tickFx(now) {
  var id, f, k, e;
  for (id in _fx) {
    f = _fx[id];
    k = clamp01((now - f.t0) / f.dur);
    e = k * k * (3 - 2 * k); /* smoothstep */
    if (f.kind === 'hinge') {
      f.obj.rotation[f.axis] = f.from + (f.to - f.from) * e;
      if (k >= 1) delete _fx[id];
    } else if (f.kind === 'slide' || f.kind === 'lift') {
      f.obj.position[f.axis] = f.from + (f.to - f.from) * e;
      if (k >= 1) delete _fx[id];
    } else if (f.kind === 'wiggle') {
      f.obj.rotation[f.axis] = f.amp * Math.sin(k * Math.PI * 4) * (1 - k);
      if (k >= 1) { f.obj.rotation[f.axis] = 0; delete _fx[id]; }
    } else if (f.kind === 'ripple') {
      var s = 1 + 0.05 * Math.sin(Math.PI * k);
      if (f.water) f.water.scale.set(s, 1, s);
      if (_bubbles) _bubbles.forEach(function (b) { b.mesh.position.y = 0.135 + 0.02 * Math.sin(Math.PI * k + b.ph); });
      if (k >= 1) {
        if (f.water) f.water.scale.set(1, 1, 1);
        if (_bubbles) _bubbles.forEach(function (b) { b.mesh.position.y = 0.135; });
        delete _fx[id];
      }
    } else if (f.kind === 'glint') {
      var g = Math.sin(Math.PI * k);
      if (f.mat) f.mat.color.setHex(g > 0.5 ? 0xFFFFFF : 0xCFE0D8);
      if (k >= 1) { if (f.mat) f.mat.color.setHex(0xCFE0D8); delete _fx[id]; }
    }
  }
  for (var i = _steams.length - 1; i >= 0; i--) {
    var st = _steams[i];
    var sk = (now - st.t0) / st.dur;
    if (sk >= 1) {
      st.mesh.parent.remove(st.mesh);
      _steams.splice(i, 1);
    } else {
      st.mesh.position.y = st.y0 + sk * 0.22;
      st.mat.opacity = 0.85 * (1 - sk);
      var ss = 1 + sk * 0.6;
      st.mesh.scale.set(ss, ss, ss);
    }
  }
}
/* r128 的射线不认 visible：藏起来的房间也会被点到。只认当前房间里看得见的。 */
function _isShown(o) {
  var n = 0;
  while (o && n < 20) { if (o.visible === false) return false; o = o.parent; n++; }
  return true;
}
function _raycast(nx, ny) {
  var out = { pet: false, fridge: false, book: false, item: null };
  if (!_scene || !_camera || !_raycaster || !_pointer) return out;
  _pointer.set(nx, ny);
  _raycaster.setFromCamera(_pointer, _camera);
  var hits = [];
  try { hits = _raycaster.intersectObjects(_scene.children, true); } catch (e) { return out; }
  if (!hits.length) return out;
  for (var i = 0; i < hits.length; i++) {
    var o = hits[i].object;
    if (!_isShown(o)) continue;
    out.book = true;
    if (_pose.petMesh && o === _pose.petMesh) out.pet = true;
    if ((_pose.fridgeMesh && o === _pose.fridgeMesh) || (_pose.fridgeDoorMesh && o === _pose.fridgeDoorMesh)) out.fridge = true;
    if (!out.item) { var it = _itemOf(o); if (it) out.item = it; }
    if (out.pet) break;
  }
  return out;
}
function _onTap(e) {
  if (!_renderer || !_camera || !_scene || !_stage) return;
  var r = _stage.getBoundingClientRect();
  if (!r.width || !r.height) return;
  _grabH = clamp01((e.clientY - r.top) / r.height);
  var nx = ((e.clientX - r.left) / r.width) * 2 - 1;
  var ny = -((e.clientY - r.top) / r.height) * 2 + 1;
  var hits = _raycast(nx, ny);
  if (hits.pet) {
    if (_roomIdx === 1 && !_petAsleep) _stretch = { t0: performance.now() };
    return;
  }
  if (hits.fridge) { _startFridge(); return; }
  if (hits.item) { _toggleItem(hits.item); return; }
  if (!hits.book) return;
  if (_turn) return;
  /* 屋子本身不再是翻页触发器：房间里点空白处什么都不做；只有封面、结尾卡点按翻页。 */
  if (_pageIdx === 0) { _goPage(1, 'open', OPEN_MS); return; }
  if (_pageIdx === 5) { _goPage(4, 'turn', TURN_MS); return; }
}
/* 翻页（含进场）：减动画时直接跳页，否则走翻页动画。 */
function _goPage(next, mode, dur) {
  if (_reduced) { _jumpTo(next); return; }
  _flipTo(next, _pageIdx, { dur: dur, mode: mode });
}
/* 右下角小房子按钮：翻到下一间（卧室→厨房→浴室→阳台→结尾卡→阳台）；封面则翻开进屋。 */
function _flipNext() {
  if (!_open || _turn) return;
  var next = null, mode = 'turn', dur = TURN_MS;
  if (_pageIdx === 0) { next = 1; mode = 'open'; dur = OPEN_MS; }
  else if (_pageIdx === 5) { next = 4; }
  else if (_pageIdx >= 1 && _pageIdx <= 3) { next = _pageIdx + 1; }
  else if (_pageIdx === 4) { next = 5; }
  if (next === null) return;
  _goPage(next, mode, dur);
}
/* ── 环境事件：每间房每次到访各一次（冰箱开门 / 门灯渐灭）；泡泡与星星持续随机闪烁 ── */
function _scheduleAmbient(stopIdx) {
  _clearAmbientTimers();
  if (stopIdx === 2) _fridgeTimer = setTimeout(function () { _startFridge(); }, 2500);
  else if (stopIdx === 4) _doorTimer = setTimeout(function () { _startDoorFade(); }, 3000);
}
function _startFridge() {
  if (!_pose.fridgeHinge || _roomIdx !== 2) return;
  _fridge = { phase: 'open', t0: performance.now() };
}
function _startDoorFade() {
  if (!_pose.doorLightMat || _roomIdx !== 4) return;
  _door = { t0: performance.now() };
}
function _ambientTick(now) {
  _tickFx(now);
  if (_fridge && _pose.fridgeHinge) {
    var e = now - _fridge.t0;
    if (_fridge.phase === 'open') {
      var k = clamp01(e / 170); /* 实测 16.28–16.45s 约 170ms 快开（之前 330ms 太慢） */
      _pose.fridgeHinge.rotation.y = -1.9 * (1 - Math.pow(1 - k, 3)); /* ease-out */
      if (k >= 1) { _fridge.phase = 'hold'; _fridge.t0 = now; }
    } else if (_fridge.phase === 'hold') {
      _pose.fridgeHinge.rotation.y = -1.9;
      if (e >= 1400) { _fridge.phase = 'close'; _fridge.t0 = now; } /* 实测开着约 1.38s */
    } else if (_fridge.phase === 'close') {
      var k2 = clamp01(e / 250); /* 实测 17.83–18.08s 约 250ms，ease-out（先快后慢） */
      _pose.fridgeHinge.rotation.y = -1.9 * Math.pow(1 - k2, 2);
      if (k2 >= 1) { _pose.fridgeHinge.rotation.y = 0; _fridge = null; }
    }
  }
  if (_door && _pose.doorLightMat) {
    var k3 = clamp01((now - _door.t0) / 230); /* 实测 30.60–30.83s 约 230ms 渐灭（之前 500ms 太慢） */
    _pose.doorLightMat.opacity = 1 - k3;
    if (k3 >= 1) _door = null;
  }
  if (_roomIdx === 3) {
    _bubbles.forEach(function (b) {
      if (now >= b.next) { b.mat.opacity = 0.2 + Math.random() * 0.8; b.next = now + 150 + Math.random() * 600; }
      /* 气泡缓慢漂移（照视频：位置也在动，不只是透明度闪烁）。水面是水平的，漂 x/z，y 固定在水面。 */
      b.mesh.position.x = b.bx + 0.008 * Math.sin(now / 3000 + b.ph);
      b.mesh.position.z = b.bz + 0.005 * Math.sin(now / 4200 + b.ph * 1.7);
    });
  }
  if (_roomIdx === 4) {
    _stars.forEach(function (s) {
      if (now >= s.next) { s.mat.opacity = 0.7 + Math.random() * 0.3; s.next = now + 300 + Math.random() * 1200; }
    });
  }
}
/* ── 关书：停循环、清定时器、拆 overlay、释放 GL ── */
function close() {
  if (!_open) return;
  _open = false;
  _disposed = true;
  _clearAmbientTimers();
  _stopLoop();
  _autoChain = null;
  if (_resizeHandler) { try { window.removeEventListener('resize', _resizeHandler); } catch (e) {} _resizeHandler = null; }
  if (_diaryPanel) _diaryPanel.style.display = 'none';
  _teardownOverlay();
  _disposeGL();
  _turn = null; _visStop = -1; _headApplied = -1; _hintApplied = '';
  _pageIdx = 0; _page = 'cover'; _roomIdx = 0;
  _stretch = null; _fridge = null; _door = null;
  _pet = null;
}
function _disposeGL() {
  if (_scene) {
    try {
      _scene.traverse(function (o) {
        if (o.geometry) { try { o.geometry.dispose(); } catch (e) {} }
        if (o.material) {
          var ms = Array.isArray(o.material) ? o.material : [o.material];
          ms.forEach(function (m) { try { if (m.map) { try { m.map.dispose(); } catch (e2) {} } m.dispose(); } catch (e3) {} });
        }
      });
    } catch (e4) {}
  }
  _textures.forEach(function (t) { try { t.dispose(); } catch (e) {} });
  _textures = [];
  _geoms.forEach(function (g) { try { g.dispose(); } catch (e) {} });
  _geoms = [];
  _mats.forEach(function (m) { try { m.dispose(); } catch (e) {} });
  _mats = [];
  _allCards = []; _bubbles = []; _stars = [];
  _pose = {}; _roomData = {};
  if (_renderer) { try { _renderer.dispose(); } catch (e5) {} }
  _renderer = null; _scene = null; _camera = null; _raycaster = null; _pointer = null;
}
/* ── 日记：每天自动写一行（真实天气缓存 + 共享猫状态；没天气就不编，只写心情） ── */
var DIARY_KEY = 'phone_pet_diary_v1', DIARY_MAX = 30;
var ANGRY_KEY = 'phone_pet_angry_v1'; /* 今天生过气（日期串）：戳档位是瞬时的——poke() 判 'angry' 时由调用点经 markAngryToday 记下；隔天自过期，不清。 */
function _diaryAngryToday() {
  try { return localStorage.getItem(ANGRY_KEY) === _diaryTodayStr(); } catch (e) { return false; }
}
/* 今天生过气：供 PetSfx.poke() 的调用点在档位回 'angry' 时记一笔（见 window.PetHomeBook.markAngryToday）。只写日期，不碰心情数值。 */
function _diaryMarkAngryToday() {
  try { localStorage.setItem(ANGRY_KEY, _diaryTodayStr()); } catch (e) {}
  _diaryApplyAngryToday();
}
/* 今天条目已写好、之后才生气：把今天条目结尾的心情词换成“生气”重写；只换三档心情词结尾，手写条目不匹配、不动。 */
function _diaryApplyAngryToday() {
  try {
    if (!_diaryAngryToday()) return; /* 没生过气不改写：之前缺这道 guard，_diaryEnsure 每次打开都把今天条目改成“生气” */
    var list = _diaryRead(), today = _diaryTodayStr();
    if (!list.length || list[0].date !== today) return;
    var t = list[0].text || '';
    if (t.indexOf('生气') !== -1) return;
    var nt = t.replace(/(心情很好|心情不错|有点想你)。$/, '生气。');
    if (nt !== t) { list[0].text = nt; _diaryWrite(list); }
  } catch (e) {}
}
var TICKET_KEY = 'phone_pet_diary_tickets_v1'; /* 票根撕下状态（只记哪个行程的票根被撕下），日记条目本身不动 */
var _folio = { list: [], trayOrder: null, detail: -1, kind: '', flipped: false, open: false, bound: false, page: 0, flipping: false };
function _diaryRead() {
  try { var v = JSON.parse(localStorage.getItem(DIARY_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; }
}
function _diaryWrite(list) { try { localStorage.setItem(DIARY_KEY, JSON.stringify(list.slice(0, DIARY_MAX))); } catch (e) {} }
function _diaryTodayStr() {
  var d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function _diaryEnsure() {
  var list = _diaryRead();
  var today = _diaryTodayStr();
  if (list.length && list[0].date === today) { _diaryApplyAngryToday(); return _diaryRead(); }
  var prefix = '';
  try {
    var w = JSON.parse(localStorage.getItem('phone_weather_v1') || 'null');
    if (w && w.text) prefix = '今天' + w.text + '，';
    else if (w && typeof w.temp === 'number') prefix = '今天' + w.temp + '°，';
  } catch (e) {}
  var mood = '心情很好';
  if (_diaryAngryToday()) mood = '生气';
  else try {
    var home = JSON.parse(localStorage.getItem('otome_home_v1') || '{}');
    var p = home && home.pet;
    if (p && typeof p.mood === 'number') {
      if (p.mood >= 80) mood = '心情很好';
      else if (p.mood >= 50) mood = '心情不错';
      else mood = '有点想你';
    }
  } catch (e2) {}
  var name = _pet ? _pet.name : _catName();
  list.unshift({ date: today, text: prefix + name + mood + '。' });
  _diaryWrite(list);
  return list;
}
function _diaryHide() {
  if (!_diaryPanel) return;
  _diaryPanel.classList.remove('on');
  setTimeout(function () { if (_diaryPanel) _diaryPanel.style.display = 'none'; }, 300);
}
/* ── 桌上的日记本：只改呈现，数据不动 ──
 * 呈现：日记面板是桌面（冷蓝灰 + 顶部光晕）；书是一件放在桌面上的实体（四周露出
 *  桌面、柔和投影；磨砂封面绕左脊翻开 rotateY(-160deg) 0.8s cubic-bezier(.65,0,.35,1)，
 *  透过磨砂能看到里面四样东西的模糊轮廓（大简历/小便签/横票/方拍立得）；封面白名片
 *  约四分之一宽；书身是纸面 + 左书脊 + 右页边）；每篇日记是一页，‹ n/m › 翻页 0.6s
 *  （叶子绕左脊转，往后翻转走、往前翻转回来）；当前那篇是托盘顶上一张松散的纸
 *  （小宠物图 + 标题 + 正文，带倾斜），不再是占半页的主卡；托盘是书里的口袋（其他
 *  日记小卡 + 票，大小不一、重叠三分之一以上、角度 -5°~+5° 二维散开，摇一摇洗牌）；
 *  点一页进全屏详情（托盘收起来，大衬线标题 = 宠物名 + 日记 + 日期，规格表，卡片
 *  放大成主角、翻面 rotateY 180° 0.6s 看宠物图，放回去回到那页；票的详情里放的就是
 *  放大的票本身）；纸团在书外的桌面上散开摆（揉皱的纸纹理、不规则边缘，白球高兴、
 *  深蓝球难过、暖红球生气，最多 4 个），点开 0.5s ease-out 展成一张完整平纸（掉的
 *  动作 phb-sheet-drop，纸加宽、展开时面板滚到它那儿），揉回 0.4s ease-in；票根跟手
 *  拖，松手超 40% 撕下飘走 0.7s ease-in。动效逐帧实测见 ~/workspace/your_files/diary-folio-motion-spec.md。
 * 情绪依据：日记条目正文里写死的心情词（_diaryEnsure 写时按 otome_home_v1.pet.mood
 *  记：≥80 心情很好，50–79 心情不错，<50 有点想你）。很激动 = 心情很好（高兴）、
 *  有点想你（难过/想你）或生气；心情不错不算激动，不出纸团。
 *  生气不走心情数值（数值是养护值，低只代表被冷落）：唯一的生气信号是 PetSfx
 *  的戳档位（10s 内第 5 戳判 'angry'，js/74，内存-only）。poke() 调用点在档位
 *  回 'angry' 时经 markAngryToday 记下今天日期（phone_pet_angry_v1），_diaryEnsure
 *  写今天条目时优先记“生气”；条目已写好、之后才生气时也把今天条目改写成“生气”。
 * 旅行依据：AWGroup.listTravel() 里 status === 'active' 的行程（与 js/51 判 traveling
 *  同一口径）；目的地 = 行程名，出发地 = 家，座位由行程 id 稳定哈希出 1–60。
 * 票种按距离定（她定：500 公里以上机票、以下车票）：行程数据里没有距离/坐标，
 *  出发地取模拟日 city（默认 上海），目的地按名字在内置经纬度表里最长匹配，
 *  两点间 Haversine 大圆距离；查不到坐标的编造地名算不出距离，默认出车票，
 *  详情里写“距离未知 · 默认车票”，不编造距离。航班/车次/登机口/机票座位都由
 *  行程 id 稳定哈希出。托盘里不做自由拖拽（手机上难拖准），改成“摇一摇”洗牌。 */
function _folioMoodOf(e) {
  var t = (e && e.text) || '';
  if (t.indexOf('生气') !== -1) return 'angry';
  if (t.indexOf('心情很好') !== -1) return 'happy';
  if (t.indexOf('有点想你') !== -1) return 'sad';
  return 'mild';
}
function _folioBalls(list) {
  var out = [];
  for (var i = 0; i < list.length && out.length < 4; i++) {
    var k = _folioMoodOf(list[i]);
    if (k === 'happy' || k === 'sad' || k === 'angry') out.push({ date: list[i].date, text: list[i].text, kind: k });
  }
  return out;
}
function _folioParse(e) {
  var t = (e && e.text) || '', weather = '', mood = '';
  var m = t.match(/^今天(.+?)，/);
  if (m) weather = m[1];
  if (t.indexOf('生气') !== -1) mood = '生气';
  else if (t.indexOf('心情很好') !== -1) mood = '心情很好';
  else if (t.indexOf('心情不错') !== -1) mood = '心情不错';
  else if (t.indexOf('有点想你') !== -1) mood = '有点想你';
  return { weather: weather, mood: mood };
}
function _folioRot(i) { return (((i * 37) % 7) - 3) * 1.0; }
/* 托盘里一张纸的散开几何（按托盘里的位置 j 定，不是按日记序号，洗牌后 pile 样子不变）：宽 62–86%、左移 0–24%、上叠 34–42px（卡片高约 90–110px，压掉三分之一以上）、角度 -5°~+5°。 */
function _folioCardGeo(j) {
  var ws = [78, 62, 86, 70, 82, 66];
  var ml = [2, 20, 6, 14, 0, 24];
  var mt = [-38, -34, -40, -36, -38, -34];
  var rt = [-4, 3, -2, 5, -5, 2];
  var k = j % 6;
  return { w: ws[k], ml: ml[k], mt: mt[k], rot: rt[k] };
}
function _folioActiveTrip() {
  try {
    if (window.AWGroup && AWGroup.listTravel) {
      var ts = AWGroup.listTravel() || [];
      for (var i = 0; i < ts.length; i++) if (ts[i] && ts[i].status === 'active') return ts[i];
    }
  } catch (e) {}
  return null;
}
function _folioHash(id) {
  var h = 0, s = String(id || '');
  for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 997;
  return h;
}
function _folioSeat(id) { return (_folioHash(id) % 60) + 1; }
/* ── 票种按距离定：内置城市经纬度表（真实市中心坐标，[纬度, 经度]） ──
 * 出发地 = 模拟日 city（默认 上海）；目的地按名字最长匹配；两点间 Haversine
 * 大圆距离；>500 公里机票，≤500 公里车票；名字查不到坐标的，算不出距离，
 * 默认车票（不编造距离）。 */
var _FOLIO_GAZETTEER = {
  '上海': [31.23, 121.47], '北京': [39.90, 116.41], '天津': [39.08, 117.20], '重庆': [29.56, 106.55],
  '广州': [23.13, 113.26], '深圳': [22.54, 114.06], '成都': [30.57, 104.07], '杭州': [30.27, 120.15],
  '南京': [32.06, 118.80], '苏州': [31.30, 120.62], '武汉': [30.59, 114.30], '西安': [34.34, 108.94],
  '大连': [38.91, 121.61], '青岛': [36.07, 120.38], '厦门': [24.48, 118.09], '哈尔滨': [45.80, 126.53],
  '长春': [43.89, 125.32], '沈阳': [41.80, 123.43], '石家庄': [38.04, 114.51], '太原': [37.87, 112.55],
  '呼和浩特': [40.84, 111.75], '济南': [36.65, 117.00], '郑州': [34.75, 113.65], '长沙': [28.23, 112.94],
  '南昌': [28.68, 115.86], '合肥': [31.82, 117.27], '福州': [26.07, 119.30], '南宁': [22.82, 108.33],
  '海口': [20.04, 110.35], '贵阳': [26.57, 106.71], '昆明': [24.88, 102.83], '拉萨': [29.66, 91.13],
  '兰州': [36.06, 103.82], '西宁': [36.62, 101.78], '银川': [38.49, 106.27], '乌鲁木齐': [43.83, 87.62],
  '三亚': [18.25, 109.50], '大理': [25.61, 100.27], '丽江': [26.88, 100.23], '桂林': [25.27, 110.29],
  '黄山': [29.71, 118.34], '香港': [22.32, 114.17], '澳门': [22.20, 113.55], '台北': [25.03, 121.57],
  '东京': [35.68, 139.69], '大阪': [34.69, 135.50], '京都': [35.01, 135.77], '首尔': [37.57, 126.98],
  '曼谷': [13.76, 100.50], '新加坡': [1.35, 103.82], '吉隆坡': [3.14, 101.69], '巴黎': [48.85, 2.35],
  '伦敦': [51.51, -0.13], '纽约': [40.71, -74.01], '洛杉矶': [34.05, -118.24], '悉尼': [-33.87, 151.21],
  '马累': [4.18, 73.51]
};
function _folioCityCoords(name) {
  var s = String(name || '').trim();
  if (!s) return null;
  var best = null, bestLen = 0, k;
  for (k in _FOLIO_GAZETTEER) {
    if (s.indexOf(k) !== -1 && k.length > bestLen) { best = _FOLIO_GAZETTEER[k]; bestLen = k.length; }
  }
  return best;
}
function _folioHomeCity() {
  try {
    if (window.AWGroup && AWGroup.loadDay) {
      var d = AWGroup.loadDay() || {};
      if (d.city && String(d.city).trim()) return String(d.city).trim();
    }
  } catch (e) {}
  return '上海';
}
function _folioHaversineKm(a, b) {
  var R = 6371, dLa = (b[0] - a[0]) * Math.PI / 180, dLo = (b[1] - a[1]) * Math.PI / 180;
  var la1 = a[0] * Math.PI / 180, la2 = b[0] * Math.PI / 180;
  var h = Math.sin(dLa / 2) * Math.sin(dLa / 2) + Math.cos(la1) * Math.cos(la2) * Math.sin(dLo / 2) * Math.sin(dLo / 2);
  return 2 * R * Math.asin(Math.sqrt(h));
}
function _folioTicketKind(trip) {
  var home = _folioHomeCity();
  var a = _folioCityCoords(home) || _FOLIO_GAZETTEER['上海'];
  var b = _folioCityCoords(trip && trip.name);
  if (!a || !b) return { kind: 'train', km: null, home: home };
  var km = Math.round(_folioHaversineKm(a, b));
  return { kind: km > 500 ? 'plane' : 'train', km: km, home: home };
}
function _folioFlightNo(id) {
  var h = _folioHash(id), h2 = (h * 7919 + 13) % 9000;
  return ['CA', 'MU', 'CZ', 'HU', '3U', 'MF'][h % 6] + (1000 + (h2 % 8000));
}
function _folioTrainNo(id) {
  var h = _folioHash(id);
  return ['G', 'D', 'Z', 'T', 'K'][h % 5] + (100 + (h % 900));
}
function _folioGate(id) {
  var h = _folioHash(id);
  return ['A', 'B', 'C', 'D', 'E', 'F'][h % 6] + ((h % 28) + 1);
}
function _folioPlaneSeat(id) {
  var h = _folioHash(id);
  return ((h % 30) + 1) + ['A', 'B', 'C', 'D', 'E', 'F'][Math.floor(h / 30) % 6];
}
function _folioKmText(km) {
  if (km == null) return '';
  return '约 ' + String(km).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + ' 公里';
}
function _folioHash2(s) {
  var h = 0; s = String(s || '');
  for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}
/* 出发时间：按行程 id 稳定哈希出（06:00–20:55，5 分钟一档），和航班号/座位一样是
 * 模拟值、不是真实班次。 */
function _folioDepTime(id) {
  var h = _folioHash(id);
  var hh = 6 + (h % 15), mm = (h % 12) * 5;
  return (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm;
}
/* 日期 YYYY-MM-DD → 2026年11月30日 / 11月30日（真票写法，去掉前导 0）。 */
function _folioDateCN(iso) {
  var p = String(iso || '').split('-');
  if (p.length < 3) return String(iso || '');
  return (+p[0]) + '年' + (+p[1]) + '月' + (+p[2]) + '日';
}
function _folioDateShort(iso) {
  var p = String(iso || '').split('-');
  if (p.length < 3) return String(iso || '');
  return (+p[1]) + '月' + (+p[2]) + '日';
}
var _FOLIO_AIRLINES = { CA: '中国国际航空', MU: '中国东方航空', CZ: '中国南方航空', HU: '海南航空', '3U': '四川航空', MF: '厦门航空' };
function _folioAirline(id) {
  var code = _folioFlightNo(id).slice(0, 2);
  return { code: code, name: _FOLIO_AIRLINES[code] || '中国民航' };
}
/* 舱位：按行程 id 定，八成经济舱、两成公务舱（模拟值）。 */
function _folioCabin(id) {
  return (_folioHash(id) % 5 === 0) ? '公务舱 C' : '经济舱 Y';
}
/* 机场三字码：表里有机场的城市才给码（苏州、京都没有民用机场，不给）；名字最长匹配。 */
var _FOLIO_AIRPORTS = {
  '上海': 'SHA', '北京': 'PEK', '天津': 'TSN', '重庆': 'CKG',
  '广州': 'CAN', '深圳': 'SZX', '成都': 'CTU', '杭州': 'HGH',
  '南京': 'NJG', '武汉': 'WUH', '西安': 'XIY', '大连': 'DLC',
  '青岛': 'TAO', '厦门': 'XMN', '哈尔滨': 'HRB', '长春': 'CGQ',
  '沈阳': 'SHE', '石家庄': 'SJW', '太原': 'TYN', '呼和浩特': 'HET',
  '济南': 'TNA', '郑州': 'CGO', '长沙': 'CSX', '南昌': 'KHN',
  '合肥': 'HFE', '福州': 'FOC', '南宁': 'NNG', '海口': 'HAK',
  '贵阳': 'KWE', '昆明': 'KMG', '拉萨': 'LXA', '兰州': 'LHW',
  '西宁': 'XNN', '银川': 'INC', '乌鲁木齐': 'URC', '三亚': 'SYX',
  '大理': 'DLU', '丽江': 'LJG', '桂林': 'KWL', '黄山': 'TXN',
  '香港': 'HKG', '澳门': 'MFM', '台北': 'TPE', '东京': 'HND',
  '大阪': 'KIX', '首尔': 'ICN', '曼谷': 'BKK', '新加坡': 'SIN',
  '吉隆坡': 'KUL', '巴黎': 'CDG', '伦敦': 'LHR', '纽约': 'JFK',
  '洛杉矶': 'LAX', '悉尼': 'SYD', '马累': 'MLE'
};
function _folioAirportCode(name) {
  var s = String(name || '').trim();
  if (!s) return '';
  if (_FOLIO_AIRPORTS[s]) return _FOLIO_AIRPORTS[s];
  var best = '', bestLen = 0, k;
  for (k in _FOLIO_AIRPORTS) {
    if (s.indexOf(k) !== -1 && k.length > bestLen) { best = _FOLIO_AIRPORTS[k]; bestLen = k.length; }
  }
  return best;
}
function _folioAirportLabel(name) {
  var s = String(name || '').trim();
  var code = _folioAirportCode(s);
  return esc(s) + (code ? ' <small>' + code + '</small>' : '');
}
/* 检票口：A/B + 1–8（真票如 B8、4B）。 */
function _folioTrainGate(id) {
  var h = _folioHash(id);
  return (h % 2 ? 'B' : 'A') + ((h % 8) + 1);
}
/* 车厢座位：14车04A号（车厢 1–16；座位号与详情里的座位数一致，字母 A/B/C/D/F）。 */
function _folioTrainSeatCode(id) {
  var h = _folioHash(id);
  var car = (h % 16) + 1, num = _folioSeat(id);
  return car + '车' + (num < 10 ? '0' + num : num) + ['A', 'B', 'C', 'D', 'F'][h % 5] + '号';
}
function _folioTrainSeatShort(id) {
  var h = _folioHash(id), num = _folioSeat(id);
  return (num < 10 ? '0' + num : num) + ['A', 'B', 'C', 'D', 'F'][h % 5];
}
/* 票号：Z + 9 位数字（真票流水号样式，按行程 id 稳定哈希出）。 */
function _folioTicketNo(id) {
  return 'Z' + String(100000000 + (_folioHash2(id) % 900000000));
}
/* 站名：表里的城市加“站”，表外地名原样（不编站名）。 */
function _folioStationName(name) {
  var s = String(name || '').trim();
  return _folioCityCoords(s) ? s + '站' : s;
}
/* 装饰性二维码图案（21×21，三个定位方块 + 哈希随机点）：看起来像真票的二维码，
 * 不是可扫的真实编码，别当真码用。 */
function _folioQR(id, px) {
  var seed = _folioHash(id) || 1, n = 21, cell = px / n, s = '';
  var rnd = function () { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  var fin = function (x, y) { return (x < 8 && y < 8) || (x >= n - 8 && y < 8) || (x < 8 && y >= n - 8); };
  var w = cell + 0.6; /* 叠一点，避免相邻黑块之间露白发丝 */
  s = '<svg width="' + px + '" height="' + px + '" viewBox="0 0 ' + px + ' ' + px + '" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect width="' + px + '" height="' + px + '" fill="#fff"/>';
  var fd = function (fx, fy) {
    s += '<rect x="' + (fx * cell) + '" y="' + (fy * cell) + '" width="' + (7 * cell) + '" height="' + (7 * cell) + '" fill="#111"/>';
    s += '<rect x="' + ((fx + 1) * cell) + '" y="' + ((fy + 1) * cell) + '" width="' + (5 * cell) + '" height="' + (5 * cell) + '" fill="#fff"/>';
    s += '<rect x="' + ((fx + 2) * cell) + '" y="' + ((fy + 2) * cell) + '" width="' + (3 * cell) + '" height="' + (3 * cell) + '" fill="#111"/>';
  };
  fd(0, 0); fd(n - 7, 0); fd(0, n - 7);
  for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
    if (fin(x, y)) continue;
    if (rnd() < 0.45) s += '<rect x="' + (x * cell) + '" y="' + (y * cell) + '" width="' + w + '" height="' + w + '" fill="#111"/>';
  }
  return s + '</svg>';
}
function _folioTicketState() {
  try { var v = JSON.parse(localStorage.getItem(TICKET_KEY) || '{}'); return (v && typeof v === 'object') ? v : {}; } catch (e) { return {}; }
}
function _folioSetTicket(id, torn) {
  try {
    var s = _folioTicketState();
    if (torn) s[id] = { torn: true, tornAt: _diaryTodayStr() };
    else delete s[id];
    localStorage.setItem(TICKET_KEY, JSON.stringify(s));
  } catch (e) {}
}
function _folioStubHTML(trip) {
  var k = _folioTicketKind(trip);
  var dateShort = _folioDateShort(_diaryTodayStr());
  if (k.kind === 'plane') {
    return '<div class="phb-tk-stub" data-folio="stub">' +
      '<i>登机牌</i>' +
      '<b>' + _folioFlightNo(trip.id) + '</b>' +
      '<em>座位 ' + _folioPlaneSeat(trip.id) + '</em>' +
      '<span>' + esc(dateShort) + '</span>' +
      '<div class="phb-tk-qr">' + _folioQR(trip.id + '-stub', 34) + '</div></div>';
  }
  return '<div class="phb-tk-stub" data-folio="stub">' +
    '<i>座位 · 车票</i>' +
    '<b>' + _folioTrainNo(trip.id) + '</b>' +
    '<em>' + _folioTrainSeatShort(trip.id) + '</em>' +
    '<span>' + esc(dateShort) + '</span>' +
    '<div class="phb-tk-qr">' + _folioQR(trip.id + '-stub', 34) + '</div></div>';
}
function _folioTicketHTML(trip, torn) {
  var k = _folioTicketKind(trip);
  var pax = _pet ? _pet.name : _catName();
  var dateCN = _folioDateCN(_diaryTodayStr());
  var dateShort = _folioDateShort(_diaryTodayStr());
  var time = _folioDepTime(trip.id);
  var head = '', main = '';
  if (k.kind === 'plane') {
    var al = _folioAirline(trip.id);
    head = '<div class="phb-tk-head" data-folio="ticket"><span>' + esc(al.name) + ' · ' + al.code + '</span><span>登机牌 BOARDING PASS</span></div>';
    main = '<div class="phb-tk-main" data-folio="ticket">' +
      '<div class="phb-tk-cols">' +
        '<div class="phb-tk-col">' +
          '<div class="phb-tk-frow">' +
            '<div class="phb-tk-f"><i>姓名 NAME</i><b>' + esc(pax) + '</b></div>' +
            '<div class="phb-tk-f"><i>日期 DATE</i><b>' + esc(dateShort) + '</b></div>' +
          '</div>' +
          '<div class="phb-tk-frow">' +
            '<div class="phb-tk-f"><i>航班号 FLIGHT</i><b>' + _folioFlightNo(trip.id) + '</b></div>' +
            '<div class="phb-tk-f"><i>舱位 CLASS</i><b>' + _folioCabin(trip.id) + '</b></div>' +
          '</div>' +
          '<div class="phb-tk-bprow">' +
            '<div class="phb-tk-bp"><i>始发站 FROM</i><b>' + _folioAirportLabel(k.home) + '</b></div>' +
            '<span class="phb-tk-arrow">→</span>' +
            '<div class="phb-tk-bp"><i>目的地 TO</i><b>' + _folioAirportLabel(trip.name) + '</b></div>' +
          '</div>' +
        '</div>' +
        '<div class="phb-tk-side">' +
          '<div class="phb-tk-box"><i>登机口 GATE</i><b>' + _folioGate(trip.id) + '</b></div>' +
          '<div class="phb-tk-box"><i>登机时间 BOD. TIME</i><b>' + time + '</b></div>' +
          '<div class="phb-tk-box"><i>座位号 SEAT</i><b>' + _folioPlaneSeat(trip.id) + '</b></div>' +
        '</div>' +
      '</div>' +
      '<div class="phb-tk-barcode"></div>' +
      '<div class="phb-tk-note">登机口于起飞前 20 分钟关闭 · 请留意登机口变更</div>' +
    '</div>';
  } else {
    main = '<div class="phb-tk-main" data-folio="ticket">' +
      '<div class="phb-tk-top"><span class="phb-tk-no">' + _folioTicketNo(trip.id) + '</span><span class="phb-tk-gate">检票口：' + _folioTrainGate(trip.id) + '</span></div>' +
      '<div class="phb-tk-route"><span class="phb-tk-stn">' + esc(_folioStationName(k.home)) + '</span><span class="phb-tk-no2">' + _folioTrainNo(trip.id) + ' →</span><span class="phb-tk-stn">' + esc(_folioStationName(trip.name)) + '</span></div>' +
      '<div class="phb-tk-sub"><div class="phb-tk-l">' + esc(dateCN) + ' ' + time + '开<small>限乘当日当次车</small></div><div class="phb-tk-r">' + _folioTrainSeatCode(trip.id) + '<small>二等座</small></div></div>' +
      '<div class="phb-tk-foot"><div class="phb-tk-name">' + esc(pax) + '<small>买票请到12306 · 中国铁路祝您旅途愉快</small></div><div class="phb-tk-qr">' + _folioQR(trip.id, 44) + '</div></div>' +
    '</div>';
  }
  return '<div class="phb-tk-card' + (k.kind === 'plane' ? ' plane' : '') + (torn ? ' torn' : '') + '" data-trip="' + esc(trip.id) + '">' +
    head +
    '<div class="phb-tk-bodyrow">' + main +
    '<div class="phb-tk-perf"></div>' +
    (torn ? '' : _folioStubHTML(trip)) +
    '</div></div>';
}
function _folioTrayCardsHTML(list, order, skipIdx, trip, torn) {
  var html = '';
  var j = 0;
  order.forEach(function (li) {
    if (li === skipIdx) return;
    var e = list[li];
    if (!e) return;
    var g = _folioCardGeo(j);
    html += '<div class="phb-folio-card" data-folio="card" data-idx="' + li + '" style="--rot:' + g.rot + 'deg;--w:' + g.w + '%;--ml:' + g.ml + '%;--mt:' + (j === 0 ? 0 : g.mt) + 'px"><b>' + esc(e.date) + '</b><span>' + esc(e.text) + '</span></div>';
    j++;
  });
  if (trip) html += _folioTicketHTML(trip, torn);
  return html;
}
function _folioPageHTML(idx) {
  var list = _folio.list || [];
  var e = list[idx];
  var name = _pet ? _pet.name : _catName();
  var img = _pet ? (_pet.img || '') : '';
  var picHtml = img ? '<img src="' + esc(img) + '" alt="">' : '<div class="phb-folio-lead-noname">' + esc(name) + '</div>';
  if (!e) return '<div class="phb-folio-lead"><div class="phb-folio-lead-text">还没有日记。</div></div>';
  return '<div class="phb-folio-lead" data-folio="page" style="--rot:' + _folioRot(idx) + 'deg">' +
    '<div class="phb-folio-lead-pic">' + picHtml + '</div>' +
    '<div class="phb-folio-lead-tag">' + (idx === 0 ? '最新一篇 · LATEST' : '第 ' + (idx + 1) + ' 篇') + '</div>' +
    '<div class="phb-folio-lead-title">' + esc(name) + '的日记</div>' +
    '<div class="phb-folio-lead-date">' + esc(e.date) + '</div><div class="phb-folio-lead-text">' + esc(e.text) + '</div>' +
  '</div>';
}
function _folioFootHTML() {
  var n = _folio.list.length;
  var pager = '', acts = '';
  if (_folio.detail >= 0 && _folio.kind === 'entry') {
    var cur = _folio.detail + 1;
    pager = '<div class="phb-book-pager"><button type="button" data-folio="turn-prev" aria-label="上一篇"' + (cur <= 1 ? ' disabled' : '') + '>‹</button><span>' + cur + ' / ' + n + '</span><button type="button" data-folio="turn-next" aria-label="下一篇"' + (cur >= n ? ' disabled' : '') + '>›</button></div>';
    acts = '<div class="phb-book-acts"><button type="button" data-folio="detail-flip">翻面</button><button type="button" data-folio="detail-back">放回去</button></div>';
  } else if (_folio.kind === 'ticket') {
    pager = '<div class="phb-book-pager"><span>票根可以撕下来带走</span></div>';
    acts = '<div class="phb-book-acts"><button type="button" data-folio="detail-flip">翻面</button><button type="button" data-folio="detail-back">放回去</button></div>';
  } else if (_folio.kind === 'stub') {
    pager = '<div class="phb-book-pager"><span>票根已带走</span></div>';
    acts = '<div class="phb-book-acts"><button type="button" data-folio="detail-flip">翻面</button><button type="button" data-folio="detail-back">放回去</button></div>';
  } else {
    var cur2 = _folio.page + 1;
    pager = '<div class="phb-book-pager"><button type="button" data-folio="turn-prev" aria-label="上一篇"' + (cur2 <= 1 ? ' disabled' : '') + '>‹</button><span>' + cur2 + ' / ' + n + '</span><button type="button" data-folio="turn-next" aria-label="下一篇"' + (cur2 >= n ? ' disabled' : '') + '>›</button></div>';
    acts = '<div class="phb-book-acts"><button type="button" data-folio="shake">摇一摇</button><button type="button" data-folio="close-book">合上</button></div>';
  }
  return '<div class="phb-book-foot">' + pager + acts + '</div>';
}
function _folioRender() {
  if (!_diaryPanel) return;
  var list = _folio.list && _folio.list.length ? _folio.list : _diaryRead();
  _folio.list = list;
  var name = _pet ? _pet.name : _catName();
  if (_folio.page < 0) _folio.page = 0;
  if (_folio.page >= list.length) _folio.page = Math.max(0, list.length - 1);
  var trip = _folioActiveTrip();
  var torn = trip ? !!(_folioTicketState()[trip.id] || {}).torn : false;
  var balls = _folioBalls(list);
  if (!_folio.trayOrder || _folio.trayOrder.length !== list.length) {
    _folio.trayOrder = list.map(function (_, i) { return i; });
  }
  var inDetail = (_folio.detail >= 0) || (_folio.kind === 'ticket' || _folio.kind === 'stub');
  if (inDetail) {
    var df = _folioDetailFullHTML();
    if (df != null) {
      _diaryPanel.innerHTML = '<button type="button" class="phb-diary-close" data-folio="exit" aria-label="关闭">×</button>' + df;
      _folioBindStub();
      return;
    }
    _folio.detail = -1; _folio.kind = ''; _folio.flipped = false;
  }
  var curIdx = _folio.page;
  var pageHTML = _folioPageHTML(_folio.page);
  var trayHtml = _folioTrayCardsHTML(list, _folio.trayOrder, curIdx, trip, torn);
  /* 纸团散开摆在桌上不同位置（左/上/大小按序号定，最多 4 个），不要排成等距的一行。 */
  var ballGeo = [{ l: '2%', t: 4, s: 56 }, { l: '38%', t: 38, s: 48 }, { l: '66%', t: 2, s: 60 }, { l: '20%', t: 64, s: 50 }];
  var ballsHtml = balls.map(function (b, i) {
    var g = ballGeo[i % ballGeo.length];
    return '<div class="phb-ball-wrap" data-ball="' + i + '" style="left:' + g.l + ';top:' + g.t + 'px;width:' + g.s + 'px;height:' + g.s + 'px">' +
      '<div class="phb-ball ' + b.kind + '" data-folio="ball" data-idx="' + i + '" role="button" aria-label="纸团"></div>' +
      '<div class="phb-ball-sheet" data-folio="sheet" data-idx="' + i + '"><i>草稿 · 撕了又写</i><b>' + esc(b.date) + '</b><span>' + esc(b.text) + '</span></div>' +
    '</div>';
  }).join('');
  var keepHtml = trip ? '<div class="phb-tk-keep" data-folio="keep"' + (torn ? '' : ' style="display:none"') + '>票根 · ' + esc(trip.name) + ' · 点一下查看</div>' : '';
  var coverStyle = _folio.open ? ' style="transition:none;transform:rotateY(-160deg);opacity:0;pointer-events:none"' : '';
  var html = '<button type="button" class="phb-diary-close" data-folio="exit" aria-label="关闭">×</button>' +
    '<div class="phb-book' + (_folio.open ? ' open' : '') + '">' +
      '<div class="phb-book-cover" data-folio="cover"' + coverStyle + '>' +
        '<div class="phb-book-ghost"><i class="g1"></i><i class="g2"></i><i class="g3"></i><i class="g4"></i></div>' +
        '<div class="phb-book-card"><div class="phb-book-card-name">' + esc(name) + '</div>' +
        '<div class="phb-book-card-sub">的日记 · DIARY</div>' +
        '<div class="phb-book-seal">记</div></div>' +
        '<div class="phb-book-count">共 ' + list.length + ' 篇 · 每天自动写一行</div>' +
        '<div class="phb-book-hint">点一下打开</div>' +
      '</div>' +
      '<div class="phb-book-body">' +
        '<div class="phb-book-pagewrap"><div class="phb-page">' + pageHTML + '</div><div class="phb-page-leaf"></div></div>' +
        '<div class="phb-folio-tray"><div class="phb-folio-tray-h">其他的日记 · 点一张拿出来看</div>' +
          '<div class="phb-folio-tray-grid">' + (trayHtml || '<div style="font-size:12px;color:#7a828c;">还没有其他的日记。</div>') + '</div>' +
          keepHtml +
        '</div>' +
        _folioFootHTML() +
        '<div class="phb-book-note">每天自动写一行 · 只保存在本机</div>' +
      '</div>' +
    '</div>' +
    (balls.length ? '<div class="phb-desk-balls"><div class="phb-desk-balls-h">桌上的纸团 · 只留给很纠结的那几天（点开看看，点纸揉回去）</div><div class="phb-desk-balls-row">' + ballsHtml + '</div></div>' : '');
  _diaryPanel.innerHTML = html;
  _folioBindStub();
}
function _folioSetOpen(open) {
  var f = _diaryPanel && _diaryPanel.querySelector('.phb-book');
  if (!f) return;
  _folio.open = open;
  var cover = f.querySelector('.phb-book-cover');
  if (cover) { cover.style.transition = ''; cover.style.transform = ''; cover.style.opacity = ''; cover.style.pointerEvents = ''; }
  if (rm() && cover) cover.style.transition = 'none';
  f.classList.toggle('open', open);
}
function _folioDetailHTML() {
  var title = '', dateLine = '', sub = '', spec = '', front = '', back = '', faceTicket = false;
  if (_folio.kind === 'ticket') {
    var trip = _folioActiveTrip();
    if (!trip) return null;
    var tk = _folioTicketKind(trip);
    var isPlane = tk.kind === 'plane';
    var torn = !!(_folioTicketState()[trip.id] || {}).torn;
    title = isPlane ? '机票' : '车票';
    sub = esc(trip.name) + ' · 旅行进行中';
    spec = '<div><span>出发</span><span>家</span></div>' +
      '<div><span>到达</span><span>' + esc(trip.name) + '</span></div>' +
      '<div><span>日期</span><span>' + esc(_diaryTodayStr()) + '</span></div>' +
      (isPlane ?
        '<div><span>航班</span><span>' + _folioFlightNo(trip.id) + '</span></div>' +
        '<div><span>登机口</span><span>' + _folioGate(trip.id) + '</span></div>' +
        '<div><span>座位</span><span>' + _folioPlaneSeat(trip.id) + '</span></div>'
      :
        '<div><span>车次</span><span>' + _folioTrainNo(trip.id) + '</span></div>' +
        '<div><span>座位</span><span>' + _folioSeat(trip.id) + ' 号</span></div>') +
      '<div><span>距离</span><span>' + (tk.km == null ? '未知 · 默认车票' : _folioKmText(tk.km) + '（直线）') + '</span></div>';
    /* 票的详情里放的就是放大的票本身（票根可拖撕，和托盘里同一张票）。 */
    front = _folioTicketHTML(trip, torn);
    faceTicket = true;
    back = '<div class="phb-folio-face-txt">' + (trip.goal ? '目标：' + esc(trip.goal) : '这次旅行没有写目标。') + '</div>' + (trip.setting ? '<div class="phb-folio-face-note">' + esc(trip.setting) + '</div>' : '');
  } else if (_folio.kind === 'stub') {
    var trip2 = _folioActiveTrip();
    if (!trip2) return null;
    var tk2 = _folioTicketKind(trip2);
    var isPlane2 = tk2.kind === 'plane';
    title = '票根';
    sub = esc(trip2.name) + ' · 已撕下留念';
    spec = '<div><span>出发</span><span>家</span></div>' +
      '<div><span>到达</span><span>' + esc(trip2.name) + '</span></div>' +
      (isPlane2 ? '<div><span>登机口</span><span>' + _folioGate(trip2.id) + '</span></div>' : '') +
      '<div><span>座位</span><span>' + (isPlane2 ? _folioPlaneSeat(trip2.id) : _folioSeat(trip2.id) + ' 号') + '</span></div>' +
      '<div><span>状态</span><span>已撕下 · 留念</span></div>';
    front = '<div class="phb-folio-face-date">' + esc(_diaryTodayStr()) + '</div><div class="phb-folio-face-txt">' + (isPlane2 ? ('登机口 ' + _folioGate(trip2.id) + ' · 座位 ' + _folioPlaneSeat(trip2.id)) : ('座位 ' + _folioSeat(trip2.id) + ' 号')) + '<br>家 → ' + esc(trip2.name) + '</div>';
    back = '<div class="phb-folio-face-txt">这张票根是你从日记里撕下来的留念。</div><div class="phb-folio-face-note">点“放回去”可以把它贴回票上。</div>';
  } else {
    var e = _folio.list[_folio.detail];
    if (!e) return null;
    var p = _folioParse(e);
    var nameD = _pet ? _pet.name : _catName();
    /* 标题是物品的名字：日记 = 宠物名 + 日记 + 日期，不要只有一个日期。 */
    title = nameD + '的日记';
    dateLine = e.date;
    sub = '第 ' + (_folio.detail + 1) + ' 篇';
    spec = '<div><span>日期</span><span>' + esc(e.date) + '</span></div>' +
      '<div><span>天气</span><span>' + esc(p.weather || '—') + '</span></div>' +
      '<div><span>心情</span><span>' + esc(p.mood || '—') + '</span></div>';
    front = '<div class="phb-folio-face-date">' + esc(e.date) + '</div><div class="phb-folio-face-txt">' + esc(e.text) + '</div>';
    var img = _pet ? (_pet.img || '') : '';
    var name = _pet ? _pet.name : _catName();
    back = (img ? '<img src="' + esc(img) + '" alt="">' : '<div class="phb-folio-lead-noname" style="position:static;">' + esc(name) + '</div>') +
      '<div class="phb-folio-face-name">' + esc(name) + '</div><div class="phb-folio-face-note">' + esc(e.date) + ' · 的日记</div>';
  }
  return '<div><div class="phb-folio-detail-title">' + title + '</div>' +
    (dateLine ? '<div class="phb-folio-detail-date">' + esc(dateLine) + '</div>' : '') +
    '<div class="phb-folio-detail-sub">' + sub + '</div>' +
    '<div class="phb-folio-spec">' + spec + '</div>' +
    '<div class="phb-folio-detail-card"><div class="phb-folio-flip' + (_folio.flipped ? ' flipped' : '') + '">' +
      '<div class="phb-folio-face' + (faceTicket ? ' ticket' : '') + '">' + front + '</div>' +
      '<div class="phb-folio-face back">' + back + '</div>' +
    '</div></div></div>';
}
/* 全屏详情：托盘收起来，全屏只剩大标题 + 规格表 + 放大的物品 + 底右 ‹ n/m › | 翻面 | 放回去。票撕下后留念入口也在这里（托盘藏起来了）。 */
function _folioDetailFullHTML() {
  var core = _folioDetailHTML();
  if (core == null) return null;
  var keep = '';
  if (_folio.kind === 'ticket' || _folio.kind === 'stub') {
    var trip = _folioActiveTrip();
    if (trip) {
      var torn = !!(_folioTicketState()[trip.id] || {}).torn;
      if (torn) keep = '<div class="phb-tk-keep" data-folio="keep">票根 · ' + esc(trip.name) + ' · 点一下查看</div>';
    }
  }
  return '<div class="phb-detail-full">' + core + keep + _folioFootHTML() + '<div class="phb-book-note">每天自动写一行 · 只保存在本机</div></div>';
}
function _folioDetailShow() {
  if (_folioDetailHTML() == null) return;
  _folioRender();
}
function _folioDetailHide() {
  if (_folio.kind === 'entry' && _folio.detail >= 0) _folio.page = _folio.detail;
  _folio.detail = -1; _folio.kind = ''; _folio.flipped = false;
  _folioRender();
}
/* 翻页：叶子（.phb-page-leaf）绕左脊转 0.6s。往后翻：叶子是当前页、转走露出目标页；
 * 往前翻：叶子是目标页、从转开处转回来盖住当前页。减动效时直接换页不动画。 */
function _folioTurn(dir) {
  if (_folio.flipping) return;
  var isDetail = (_folio.detail >= 0 && _folio.kind === 'entry');
  var cur = isDetail ? _folio.detail : _folio.page;
  var n = _folio.list.length;
  var target = cur + dir;
  if (target < 0 || target >= n) return;
  var pagewrap = _diaryPanel && _diaryPanel.querySelector('.phb-book-pagewrap');
  var pageEl = pagewrap && pagewrap.querySelector('.phb-page');
  var leaf = pagewrap && pagewrap.querySelector('.phb-page-leaf');
  var curHTML = pageEl ? pageEl.innerHTML : '';
  if (isDetail) { _folio.detail = target; _folio.flipped = false; } else { _folio.page = target; }
  var targetHTML = isDetail ? _folioDetailHTML() : _folioPageHTML(target);
  if (targetHTML == null) { if (isDetail) _folio.detail = cur; else _folio.page = cur; return; }
  if (!pageEl || !leaf || rm()) { _folioRender(); return; }
  _folio.flipping = true;
  var finish = function () {
    _folio.flipping = false;
    leaf.style.visibility = 'hidden';
    leaf.style.transition = '';
    leaf.style.transform = '';
    leaf.style.opacity = '';
    leaf.innerHTML = '';
    _folioRender();
  };
  if (dir > 0) {
    leaf.innerHTML = curHTML;
    pageEl.innerHTML = targetHTML;
    leaf.style.visibility = 'visible';
    leaf.style.transition = 'none';
    leaf.style.transform = 'rotateY(0deg)';
    leaf.style.opacity = '1';
    void leaf.offsetWidth;
    leaf.style.transition = 'transform .6s cubic-bezier(.65,0,.35,1), opacity .6s ease';
    leaf.style.transform = 'rotateY(-160deg)';
    leaf.style.opacity = '0';
    setTimeout(finish, 640);
  } else {
    leaf.innerHTML = targetHTML;
    leaf.style.visibility = 'visible';
    leaf.style.transition = 'none';
    leaf.style.transform = 'rotateY(-160deg)';
    leaf.style.opacity = '0';
    void leaf.offsetWidth;
    leaf.style.transition = 'transform .6s cubic-bezier(.65,0,.35,1), opacity .6s ease';
    leaf.style.transform = 'rotateY(0deg)';
    leaf.style.opacity = '1';
    setTimeout(finish, 640);
  }
}
function _folioShake() {
  var grid = _diaryPanel && _diaryPanel.querySelector('.phb-folio-tray-grid');
  var tray = _diaryPanel && _diaryPanel.querySelector('.phb-folio-tray');
  if (!grid || !tray) return;
  var order = _folio.trayOrder.slice();
  for (var i = order.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = order[i]; order[i] = order[j]; order[j] = t; }
  _folio.trayOrder = order;
  var trip = _folioActiveTrip();
  var torn = trip ? !!(_folioTicketState()[trip.id] || {}).torn : false;
  var curIdx = (_folio.detail >= 0) ? _folio.detail : _folio.page;
  grid.innerHTML = _folioTrayCardsHTML(_folio.list, order, curIdx, trip, torn);
  _folioBindStub();
  tray.classList.remove('shake'); void tray.offsetWidth; tray.classList.add('shake');
}
function _folioBallToggle(idx, el) {
  var wrap = el && el.closest ? el.closest('.phb-ball-wrap') : null;
  if (!wrap) return;
  var sheet = wrap.querySelector('.phb-ball-sheet');
  var open = !wrap.classList.contains('open');
  if (sheet && open) { /* 纸在面板边缘时往里收，避免被裁掉（纸加宽到 184px，阈值跟着放宽） */
    sheet.classList.remove('l'); sheet.classList.remove('r');
    try {
      var pr = _diaryPanel.getBoundingClientRect();
      var wr = wrap.getBoundingClientRect();
      var cx = wr.left + wr.width / 2 - pr.left;
      if (cx < 100) sheet.classList.add('l');
      else if (cx > pr.width - 100) sheet.classList.add('r');
    } catch (e) {}
  }
  wrap.classList.toggle('open', open);
  if (open && sheet) { /* 展开的纸要整张看得见，面板滚到它那儿 */
    setTimeout(function () { try { sheet.scrollIntoView({ block: 'nearest' }); } catch (e) {} }, 80);
  }
}
function _folioBindStub() {
  var stub = _diaryPanel && _diaryPanel.querySelector('.phb-tk-stub');
  if (!stub) return;
  var startX = 0, dx = 0, dragging = false;
  stub.addEventListener('pointerdown', function (ev) {
    dragging = true; startX = ev.clientX; dx = 0;
    try { stub.setPointerCapture(ev.pointerId); } catch (e) {}
    stub.style.transition = 'none';
    ev.preventDefault();
  });
  stub.addEventListener('pointermove', function (ev) {
    if (!dragging) return;
    dx = Math.max(0, Math.min(90, ev.clientX - startX));
    stub.style.transform = 'translateX(' + dx + 'px) rotate(' + (dx * 0.3).toFixed(1) + 'deg)';
  });
  var done = function () {
    if (!dragging) return;
    dragging = false;
    if (dx >= 36) _folioTearStub(stub);
    else { stub.style.transition = 'transform .3s ease-out'; stub.style.transform = ''; }
  };
  stub.addEventListener('pointerup', done);
  stub.addEventListener('pointercancel', done);
}
function _folioTearStub(stub) {
  var card = stub.closest('.phb-tk-card');
  var trip = _folioActiveTrip();
  if (!trip) return;
  _folioSetTicket(trip.id, true);
  var finish = function () {
    if (card) card.classList.add('torn');
    var keep = _diaryPanel && _diaryPanel.querySelector('.phb-tk-keep');
    if (keep) keep.style.display = '';
  };
  if (rm()) { finish(); return; }
  try {
    var r = stub.getBoundingClientRect();
    stub.style.position = 'fixed';
    stub.style.left = r.left + 'px'; stub.style.top = r.top + 'px';
    stub.style.width = r.width + 'px'; stub.style.margin = '0';
    stub.style.zIndex = '9';
    document.body.appendChild(stub);
    stub.style.transition = 'transform .7s cubic-bezier(.5,0,.8,.4), opacity .7s ease-in';
    stub.style.transform = 'translate(140px, 90px) rotate(48deg)';
    stub.style.opacity = '0';
    setTimeout(function () { if (stub.parentNode) stub.parentNode.removeChild(stub); finish(); }, 720);
  } catch (e) { finish(); }
}
function _folioReattachStub() {
  var trip = _folioActiveTrip();
  if (!trip) return;
  _folioSetTicket(trip.id, false);
  var card = _diaryPanel && _diaryPanel.querySelector('.phb-tk-card');
  if (card) {
    card.classList.remove('torn');
    if (!card.querySelector('.phb-tk-stub')) {
      var perf = card.querySelector('.phb-tk-perf');
      var tmp = document.createElement('div');
      tmp.innerHTML = _folioStubHTML(trip);
      var stub = tmp.firstChild;
      var parent = (perf && perf.parentNode) || card; /* 票根插回虚线孔后面（bodyrow 里），不是卡片根 */
      if (perf && perf.nextSibling) parent.insertBefore(stub, perf.nextSibling);
      else parent.appendChild(stub);
      _folioBindStub();
    }
  }
  var keep = _diaryPanel && _diaryPanel.querySelector('.phb-tk-keep');
  if (keep) keep.style.display = 'none';
}
function _folioBind() {
  if (_folio.bound || !_diaryPanel) return;
  _folio.bound = true;
  _diaryPanel.addEventListener('click', function (ev) {
    var t = ev.target && ev.target.closest ? ev.target.closest('[data-folio]') : null;
    if (!t) return;
    var act = t.getAttribute('data-folio');
    var idx = parseInt(t.getAttribute('data-idx') || '-1', 10);
    if (act === 'exit') { _diaryHide(); return; }
    if (act === 'cover') { _folioSetOpen(true); return; }
    if (act === 'close-book') { _folioSetOpen(false); return; }
    if (act === 'shake') { _folioShake(); return; }
    if (act === 'card') { _folio.kind = 'entry'; _folio.detail = idx; _folio.flipped = false; _folioDetailShow(); return; }
    if (act === 'page') { _folio.kind = 'entry'; _folio.detail = _folio.page; _folio.flipped = false; _folioDetailShow(); return; }
    if (act === 'ticket') { _folio.kind = 'ticket'; _folio.detail = -1; _folio.flipped = false; _folioDetailShow(); return; }
    if (act === 'keep') { _folio.kind = 'stub'; _folio.detail = -1; _folio.flipped = false; _folioDetailShow(); return; }
    if (act === 'ball' || act === 'sheet') { _folioBallToggle(idx, t); return; }
    if (act === 'detail-flip') { _folio.flipped = !_folio.flipped; var f = _diaryPanel.querySelector('.phb-folio-flip'); if (f) f.classList.toggle('flipped', _folio.flipped); return; }
    if (act === 'detail-back') {
      if (_folio.kind === 'stub') _folioReattachStub();
      _folioDetailHide(); return;
    }
    if (act === 'turn-prev') { _folioTurn(-1); return; }
    if (act === 'turn-next') { _folioTurn(1); return; }
  });
}
function _diaryOpen() {
  if (!_diaryPanel) return;
  /* 进日记前收掉全局滚动反应气泡（fixed + z-index 99999，打开前正在显示的话会盖住日记标题）。 */
  var ab = document.getElementById('af-scroll-bubble');
  if (ab) ab.classList.remove('show');
  if (_diaryPanel.style.display !== 'none') { _diaryHide(); return; }
  _folio.list = _diaryEnsure();
  _folio.trayOrder = null;
  _folio.detail = -1; _folio.kind = ''; _folio.flipped = false; _folio.open = false; _folio.page = 0; _folio.flipping = false;
  _folioRender();
  _diaryPanel.style.display = '';
  void _diaryPanel.offsetWidth; /* 强制重排，让 opacity transition 跑起来 */
  _diaryPanel.classList.add('on');
  _folioBind();
}
/* 测试用：直接跳到某页（不走翻页动画）。 */
function _jumpTo(stop) {
  var idx = (typeof stop === 'number') ? clampIdx(stop) : STOPS.indexOf(stop);
  if (idx < 0) idx = 0;
  if (_turn) _restoreLeaf(false); /* 保险：直接跳页时若有未落位的翻页，先把叶子上的物件放回去。 */
  _turn = null; _autoChain = null;
  _pageIdx = idx; _page = STOPS[idx];
  _zoomF = (idx >= 1 && idx <= 4) ? 1 : 0; _applyCamera();
  _clearAmbientTimers();
  _applyRoom(idx); _visStop = idx;
  _applyTint(idx);
  if (_headApplied !== idx) { _setRoomHead(STOPS[idx]); _headApplied = idx; }
  _savePage(_pet.skin, STOPS[idx]);
  _applyPose(); _renderOnce();
  _scheduleAmbient(idx);
}
function _testState() {
  return {
    pageIdx: _pageIdx, page: STOPS[_pageIdx],
    turn: _turn ? { from: _turn.from, to: _turn.to, mode: _turn.mode, f: +_turn.f.toFixed(3), dragging: !!_turn.dragging } : null,
    room: STOPS[_roomIdx] || null, roomIdx: _roomIdx,
    fridge: _fridge ? _fridge.phase : 'closed',
    fridgeRot: _pose.fridgeHinge ? +_pose.fridgeHinge.rotation.y.toFixed(2) : null,
    door: _door ? 'fading' : (_pose.doorLightMat ? +_pose.doorLightMat.opacity.toFixed(2) : null),
    doorOp: _pose.doorLightMat ? +_pose.doorLightMat.opacity.toFixed(2) : null,
    bubbles: _bubbles.length, stars: _stars.length,
    bubbleOps: _bubbles.map(function (b) { return +b.mat.opacity.toFixed(2); }),
    starOps: _stars.map(function (s) { return +s.mat.opacity.toFixed(2); }),
    floorW: +(2 * W).toFixed(3), floorD: +D.toFixed(3),
    pet: _pet ? _pet.name : null, skinId: _pet ? _pet.skin : null,
    asleep: _petAsleep, stretch: !!_stretch,
    zoomF: +_zoomF.toFixed(3),
    petDepth: _petDepthMax, petVoxels: _petVoxelCount,
    items: Object.keys(_items), fx: Object.keys(_fx),
    itemState: (function () {
      var out = {};
      for (var k in _items) {
        var it = _items[k];
        if (it.kind === 'hinge') out[k] = { open: it.open, rot: +it.obj.rotation[it.axis].toFixed(2) };
        else if (it.kind === 'slide' || it.kind === 'lift') out[k] = { open: it.open, pos: +it.obj.position[it.axis].toFixed(3) };
        else out[k] = { open: it.open };
      }
      return out;
    })(),
    petRotX: _pose.petPivot ? +_pose.petPivot.rotation.x.toFixed(3) : null, /* 宠物纸片俯仰角：站立≈0，躺平≈-1.35 */
    leafRot: _pose.flipLeaf ? +_pose.flipLeaf.rotation.z.toFixed(3) : null, /* 翻页叶子刚性转角：0→π（真翻页）；塌陷是墙角不是叶子角 */
    leafVis: _pose.flipLeaf ? !!_pose.flipLeaf.visible : null,
    leafCarry: _leafCarry.length, /* 叶子上挂着的出去那间房的物件数 */
    leafTo: _leafTo, leafRevealed: _leafRevealed,
    furnVisible: (function () { /* 当前房 show 列表里可见的物件数：进场时家具要跟着封面一起立起来，中途就该 >0，不能落位才弹出 */
      try {
        var room = STOPS[_roomIdx] || null;
        var rd = room && _roomData[room];
        if (!rd) return 0;
        var n = 0;
        rd.show.forEach(function (o) { if (o && o.visible) n++; });
        return n;
      } catch (e) { return -1; }
    })(),
    wallFlat: _pose.wallBackL ? +_pose.wallBackL.rotation.x.toFixed(3) : null, /* 后墙俯仰角：0=立着，π/2=全塌（翻页中途必须≈0） */
    coverRot: _pose.cover ? +_pose.cover.rotation.z.toFixed(3) : null, /* 封面转角：0=合着，π=全开 */
    rightFloorRot: _pose.rightFloor ? +_pose.rightFloor.rotation.z.toFixed(3) : null, /* 右地板 V 折角：翻页时必须≈0（合书时才折） */
    camType: _camera ? _camera.type : null, camFov: _camera ? _camera.fov : null,
    camPos: _camera ? [+_camera.position.x.toFixed(2), +_camera.position.y.toFixed(2), +_camera.position.z.toFixed(2)] : null,
    petScreen: (function () { /* 宠物纸片中心在视口里的像素坐标（供 smoke 点按伸懒腰） */
      try {
        if (!_camera || !_pose.petOuter || !_three || !_stage) return null;
        var v = new _three.Vector3();
        _pose.petOuter.getWorldPosition(v);
        v.y += 0.17; /* 纸片中心高 */
        v.project(_camera);
        var r = _stage.getBoundingClientRect();
        return { x: Math.round((v.x * 0.5 + 0.5) * r.width + r.left), y: Math.round((-v.y * 0.5 + 0.5) * r.height + r.top) };
      } catch (e) { return null; }
    })(),
    open: _open, threeReady: !!_renderer
  };
}
window.PetHomeBook = {
  open: open,
  close: close,
  flipTo: function (stop) {
    var idx = (typeof stop === 'number') ? clampIdx(stop) : STOPS.indexOf(stop);
    if (idx < 0 || idx === _pageIdx || _turn || !_open) return false;
    var isOpenClose = (idx === 1 && _pageIdx === 0) || (idx === 0 && _pageIdx === 1);
    if (isOpenClose) _flipTo(idx, _pageIdx, { dur: OPEN_MS, mode: 'open' });
    else _flipTo(idx, _pageIdx, { dur: TURN_MS, mode: 'turn' });
    return true;
  },
  testState: _testState,
  /* 测试用：某件家具在视口里的像素坐标（包围盒中心，供 smoke 点按）。 */
  itemScreen: function (id) {
    try {
      var it = _items[id];
      if (!it || !_camera || !_stage || !_three) return null;
      var box = new _three.Box3().setFromObject(it.obj);
      var v = new _three.Vector3();
      box.getCenter(v);
      v.project(_camera);
      var r = _stage.getBoundingClientRect();
      return { x: Math.round((v.x * 0.5 + 0.5) * r.width + r.left), y: Math.round((-v.y * 0.5 + 0.5) * r.height + r.top) };
    } catch (e) { return null; }
  },
  /* 测试用：某屏点射线打中了什么（供 smoke 定位点按失效）。 */
  debugRay: function (x, y) {
    try {
      if (!_stage) return null;
      var r = _stage.getBoundingClientRect();
      var nx = ((x - r.left) / r.width) * 2 - 1;
      var ny = -((y - r.top) / r.height) * 2 + 1;
      return _raycast(nx, ny);
    } catch (e) { return null; }
  },
  markAngryToday: _diaryMarkAngryToday,
  _jumpTo: _jumpTo,
  /* 收藏邮票册用：票根样式随本模块注入（_ensureCss），册子渲染前先调 ensureStyles；
   * tornStubs 活取已撕票根（行程找得到就给真票根面，行程没了给一张通用票根面）；
   * reattachStub 把票根贴回票上（清撕下标记；行程还在进行就把票根插回票面）。 */
  ensureStyles: _ensureCss,
  tornStubs: function () {
    try {
      var st = _folioTicketState();
      var out = [];
      Object.keys(st).forEach(function (id) {
        if (!st[id] || !st[id].torn) return;
        var trip = null;
        try { trip = (window.AWGroup && AWGroup.findTrip) ? AWGroup.findTrip(id) : null; } catch (e) {}
        if (trip) out.push({ tripId: id, name: trip.name, kind: _folioTicketKind(trip).kind, stubHTML: _folioStubHTML(trip), tornAt: st[id].tornAt || '' });
        else out.push({ tripId: id, name: '旅行票根', kind: 'train', stubHTML: '<div class="phb-tk-stub"><i>票根</i><b>旅行</b><em>已撕下留念</em><span>' + esc(st[id].tornAt || '') + '</span></div>', tornAt: st[id].tornAt || '' });
      });
      return out;
    } catch (e) { return []; }
  },
  reattachStub: function (id) {
    try {
      _folioSetTicket(id, false);
      var trip = _folioActiveTrip();
      if (trip && trip.id === id) { _folioReattachStub(); return true; }
      if (_diaryPanel) _folioRender();
      return true;
    } catch (e) { return false; }
  }
};
})();
