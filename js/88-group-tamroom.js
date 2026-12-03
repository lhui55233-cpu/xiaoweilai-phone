/* TamRoom — 拓麻歌子房间行为层（PetConsole 玩法，竖屏重排 190×190）
 * 只取玩法表现，不碰数值：喂食/玩耍/摸摸的数值入口仍是 js/07 的
 * tamDoFeed/tamDoPlay/tamDoPat，本模块只在它们后面挂动作；PetConsole
 * 源文件本身绝不复制进仓库、绝不加载（只按方案抽零件重写）。
 * IIFE，只暴露一个 window.TamRoom；样式自注（#tamroom-style），不新建
 * css/ 文件；不写新 localStorage 键、不新增 prefs 键。
 * 根因点（写代码前先钉死）：
 * 1. gdApp 的 refresh() 是整块 innerHTML 重写，挂在屏幕里的 DOM 每次操作
 *    后都会消失——画布由本模块持有（持久节点），每次 bindBody 由 js/07
 *    调 mount(win) 重新挂进 #gd-tam-room 占位，rAF 在画布离线时自停。
 * 2. 房间是屏幕背景层：占位 z-index:-1（不是 0——0 会盖住状态条/气泡
 *    文字，见方案 §3.2 的占位注释），DOM 文案盖在上面；js/82 的天空/
 *    太阳/地板层由 .tamroom-on 覆盖退下（js/82 文件本身一行不动）。
 * 3. 摸摸只有一条数值路：点按只调 GD.catosPat()（= tamDoPat），动画挂在
 *    tamDoPat 内部；点按处不写任何数值，怒气计数不会分裂。
 * 4. chew 只有一条时间线：调度权在房间 feed() 的 4 口里；js/07 的
 *    setTimeout 循环只在房间不在场时作回退。
 * 5. 睡觉只有一个显示口径：displaySleeping = 时钟夜里 || 共享猫 sleeping，
 *    本模块自己算（_computeSleep），js/07 的 tick 只负责 nudging；状态行
 *    文案也归本模块（syncStatus），js/07 不再直接写睡着文案。
 * 6. 气泡只有一处写手冲突：闲聊写气泡前看门禁（挂载 + 不忙 + 没睡觉 +
 *    自己的闲聊气泡没在显示），操作写气泡时重置 quietT；闲聊气泡走
 *    GD.catosSay（带“只清自己那句”的定时器，不会误清操作气泡）。
 * 7. 动作是异步的，但调用时房间可能还没挂载（菜单视图里调 tamDoFeed
 *    时画布是离线的）——feed/play/pat 未挂载时先排队，mount() 里开演；
 *    动作进行中按三圆钮（tamNav）会调 cancelAction() 取消。
 * 8. 点按命中测试挂在 #gd-tam-screen-inner 上（画布在 DOM 文案下面，
 *    事件到不了画布），坐标按 inner 矩形 - 8px 内边距换算。
 */
(function () {
'use strict';
if (window.TamRoom) return;

/* ── 小工具（PetConsole 约 16–46 行的纯函数；mix 不取——混色已按他的
 *    公式算成字面量写进 PER 表，见下面） ── */
function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function rand(a, b) { return a + Math.random() * (b - a); }
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
function reduced() { try { return window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
function wait(ms) { return new Promise(function (r) { setTimeout(r, reduced() ? 1 : ms); }); }
function R(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(x | 0, y | 0, w | 0, h | 0); }

/* ── 样式自注 ── */
var CSS_TEXT = [
'#gd-tam-room{position:absolute;inset:0;z-index:-1;}',
'#gd-tam-room canvas{position:absolute;left:0;top:0;width:190px;height:190px;display:block;}',
/* js/82 的天空/太阳/地板层退下（房间自己画窗外天空、太阳、地板）；夜幕只留
   0.25（剩下的暗由房间自己的 night 配色 + 灯光承担，避免双重压黑）；
   js/82 的 rotate 90° 躺下规则够不着房间画布（画布不在 .tam103-pet 里），
   不用覆盖。 */
'.tamroom-on .tam103-sky,.tamroom-on .tam103-sun,.tamroom-on .tam103-floor{opacity:0 !important;}',
'.tamroom-on .tam103-night{opacity:calc(var(--tam103-night,0)*.25) !important;}',
/* Zzz 仍是 js/82 的那一个（不另画一份，免得夜里两处 Z）：只把它从右上
   移到床上方——宠物睡在左边的床上（34,148），Zzz 留在右上就飘不到
   它头顶了。动画本身（rise 2.4s）还是 js/82 的，一行不动。 */
'.tamroom-on .tam103-zzz{top:76px !important;left:30px !important;right:auto !important;}'
].join('\n');
function ensureCss() {
  if (document.getElementById('tamroom-style')) return;
  var s = document.createElement('style');
  s.id = 'tamroom-style';
  s.textContent = CSS_TEXT;
  document.head.appendChild(s);
}

/* ── 尺寸与坐标（方案 §2.1 的竖屏重排表） ── */
var W = 190, H = 190;
var X0 = 28, X1 = 162, Y0 = 158, Y1 = 172; /* 宠物走动带（脚底落在地毯上） */
var BED_SLEEP_X = 34, BED_SLEEP_Y = 148; /* 床上的睡觉位（枕头旁，被窝里）；白天客厅里同一坐标正落在沙发垫上，共享猫白天睡着时躺沙发也对 */
var BOWL_X = 95, BOWL_Y = 170; /* 碗落点（地毯中央偏右） */
var BALL_MIN_X = 22, BALL_MAX_X = 168, BALL_GROUND = 168;
var PET_H = 72; /* 宠物显示高度（她已批的尺寸，不缩小） */

/* ── 时段配色（PetConsole PER 的色值原样；golden/dim 共用 dusk 色；
 *    混色已按他的 mix 公式算成字面量：wallStripe=mix(wall,#fff,.35)，
 *    wall2Rect=mix(wall2,#fff,.18)，sillLine=mix(wall2,#000,.12)，
 *    floorLine=mix(floor2,#000,.2)，curtLight=mix(curt,#fff,.35)，
 *    curtDark=mix(curt,#000,.14)） ── */
var PER = {
  day: { wall: '#fbe9d6', wall2: '#f3d2b4', rail: '#fff7ec', floor: '#e5b47c', floor2: '#d4a068', sky1: '#9fd8f6', sky2: '#d4f0fd', curt: '#f5a9bb', sofa: '#7fc8b2', sofa2: '#5ea792', sofa3: '#a6e0cd', wallStripe: '#fcf1e4', wall2Rect: '#f5dac2', sillLine: '#d6b99e', floorLine: '#aa8053', curtLight: '#f9c7d3', curtDark: '#d391a1' },
  golden: { wall: '#f6d5c6', wall2: '#e8b8a6', rail: '#ffe8da', floor: '#d9a070', floor2: '#c38a5c', sky1: '#f58f7a', sky2: '#ffc99c', curt: '#e98aa4', sofa: '#76b8a6', sofa2: '#58977f', sofa3: '#98d2c0', wallStripe: '#f9e4da', wall2Rect: '#ecc5b6', sillLine: '#cca292', floorLine: '#9c6e4a', curtLight: '#f1b3c4', curtDark: '#c8778d' },
  dim: { wall: '#f6d5c6', wall2: '#e8b8a6', rail: '#ffe8da', floor: '#d9a070', floor2: '#c38a5c', sky1: '#f58f7a', sky2: '#ffc99c', curt: '#e98aa4', sofa: '#76b8a6', sofa2: '#58977f', sofa3: '#98d2c0', wallStripe: '#f9e4da', wall2Rect: '#ecc5b6', sillLine: '#cca292', floorLine: '#9c6e4a', curtLight: '#f1b3c4', curtDark: '#c8778d' },
  night: { wall: '#aaa2c8', wall2: '#9088b0', rail: '#c8c1dc', floor: '#92726a', floor2: '#7f6159', sky1: '#1b204e', sky2: '#2d366e', curt: '#c47a9a', sofa: '#62a695', sofa2: '#4a8574', sofa3: '#82c0ae', wallStripe: '#c8c3db', wall2Rect: '#a49dbe', sillLine: '#7f789b', floorLine: '#664e47', curtLight: '#d9a9bd', curtDark: '#a96984' }
};
var LINES = {
  feed: ['好吃！', '咕噜咕噜～', '再来一碗！'],
  play: ['再来一次！', '抓到啦！', '嘿咻！'],
  pat: ['呼噜呼噜', '再摸摸嘛', '嘿嘿'],
  idle: ['今天也在家', '沙发好软', '窗外有云', '想你了'],
  hungry: ['肚子咕咕叫…', '想吃东西'],
  sad: ['有点无聊…', '来陪我玩']
};
var HEART_G = ['.rr.rr.', 'rrrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'];
/* 碗款式（选碗分支给的数据）× 食材色（选食材分支给的数据） */
var BOWL_STYLE = {
  '陶瓷碗': { kind: 'bowl', body: '#f4eefc', rim: '#7a5a8c' },
  '小鱼盘': { kind: 'plate', body: '#7fb3d9', rim: '#4a7ba6' },
  '高脚杯': { kind: 'glass', body: '#dceef7', rim: '#7a9ab0' }
};
var FOOD_COLOR = { '牛奶': '#fff8e6', '面包': '#e8b45a', '蛋糕': '#f7a8b8' };
var FOOD_TOP = { '牛奶': '#ffffff', '面包': '#f2cd85', '蛋糕': '#ffc0cc' };

/* ── 持久画布（模块持有，跨 _refresh 不重置） ── */
var _cv = document.createElement('canvas');
_cv.width = W; _cv.height = H;
var _ctx = _cv.getContext('2d');
if (_ctx) _ctx.imageSmoothingEnabled = false;
var _inner = null; /* 当前挂载的 #gd-tam-screen-inner */
var _tapBound = null; /* 绑了点按监听的 inner 元素（换 inner 后重绑） */

/* ── 房间状态 ── */
var _spr = null; /* {w,h,img, idle,blink,sleep}：img 为 Image 时三帧同图 */
var _sprKey = '';
var _imgBroken = {}; /* 图片皮肤加载失败过的 skin：不再每帧重试建 Image，直接像素回落 */
var _bgCanvas = null, _bgPer = '';
var _pet = { x: 95, y: 165, z: 0, vz: 0, dir: 1, mode: 'idle', timer: 1.5, tx: 0, ty: 0, speed: 22, resolve: null, step: 0, happy: 0, squish: 0, eat: 0, hidden: false };
var _parts = [], _tweens = [], _bowl = null, _ball = null, _hand = null;
var _T = 0, _blink = 0, _blinkT = 3, _running = false, _raf = 0, _last = 0, _acc = 0;
var _playT = 0; /* 玩耍追逐计时（3.6 秒到点球消失） */
var _quietT = rand(9, 18);
var _chatterUntil = 0; /* 自己的闲聊气泡显示到何时（ms 时间戳） */
var _actBusy = false, _actGen = 0; /* 进行中的动作（喂食/玩耍/摸摸） */
var _pending = null; /* 未挂载时排队的动作 {kind, ing, bowl} */
var _sleeping = false; /* displaySleeping（OR 规则算出来的当前值） */
var _sleepCheckT = 0; /* 睡眠状态复核计时（每秒读一次存档，不是每帧） */
var _sleepOverrideUntil = 0; /* 被摸/喂食/玩耍叫醒后，这次互动醒着的窗口 */
var _goingToSleep = false; /* 正在走回床上睡觉 */
var _phaseKey = '';

function sfx(name) { try { if (window.PetSfx && PetSfx[name]) PetSfx[name](); } catch (e) {} }
function say(t, ms) {
  try {
    if (window.GroupD && GroupD.catosSay) { GroupD.catosSay(t, ms); _chatterUntil = Date.now() + (ms || 1800); }
  } catch (e) {}
}
function petData() {
  try { if (window.GroupW && GroupW.catLoad) return GroupW.catLoad(); } catch (e) {}
  return null;
}
function phaseKey() {
  try {
    if (window.TamGolden103 && TamGolden103.phaseFor) {
      var p = TamGolden103.phaseFor(new Date());
      return p.phase === 'dusk' ? 'dim' : p.phase;
    }
  } catch (e) {}
  return 'day';
}
function clockSleeping() {
  try { if (window.TamGolden103 && TamGolden103.phaseFor) return !!TamGolden103.phaseFor(new Date()).sleeping; } catch (e) {}
  return false;
}
/* 显示层面的睡觉（方案 §1.6 的 OR 规则）：时钟夜里 || 共享猫 sleeping。
 * 叫醒窗口内（刚被摸/喂食/玩耍过）这次互动醒着，窗口过了重新按 OR 判断。 */
function computeSleeping() {
  if (Date.now() < _sleepOverrideUntil) return false;
  var c = petData();
  return clockSleeping() || !!(c && c.sleeping);
}
function setDisplaySleep() {
  /* 只重算标志，不直接发起走路——走回床上由 update() 的转场统一发起
     （一处入口，不会每帧/每次 tick 重复 walkTo）。重算后同步状态行文案。 */
  _sleeping = computeSleeping();
  _sleepCheckT = 0;
  syncStatus();
  return _sleeping;
}
/* 睡眠显示状态（js/07 渲染状态行时问它，不再自己按纯时钟判）：
 * sleeping = OR 规则的当前值；settled = 已经躺下；going = 正在走回床上。 */
function sleepState() {
  var s = computeSleeping();
  return { sleeping: s, settled: _pet.mode === 'sleep', going: _goingToSleep || (s && _pet.mode !== 'sleep') };
}
/* 状态行文案与姿态同步（睡眠显示的唯一写手）：走回床上期间写“回床睡觉…”；
 * 躺下后写“睡着了，Z z z…”；醒着写回白天文案（data-tam103-day-status）。
 * 只在文案变化时写 DOM（update() 每帧调，写操作不每帧发生）。 */
var _statusShown = ''; /* 'sleep' | 'going' | 'day'：只在状态变化时写 DOM */
function syncStatus() {
  if (!_inner || !_inner.isConnected) return;
  var st = _inner.querySelector('#gd-tam-status-line');
  if (!st) return;
  var s = (_pet.mode === 'sleep') ? 'sleep' : (_sleeping ? 'going' : 'day');
  if (s === _statusShown) return;
  _statusShown = s;
  st.textContent = s === 'sleep' ? '睡着了，Z z z…' : (s === 'going' ? '回床睡觉…' : (st.getAttribute('data-tam103-day-status') || ''));
}
function wakeForAction() { _sleepOverrideUntil = Date.now() + 9000; _sleeping = false; if (_pet.mode === 'sleep') { _pet.mode = 'idle'; _pet.timer = 1; } _goingToSleep = false; }

/* ── 背景（PetConsole drawBG 按方案 §2.1 坐标表重排，190×190） ── */
function drawBG(c, per) {
  var P = PER[per], x, y;
  R(c, 0, 0, 190, 104, P.wall);
  for (x = 0; x < 190; x += 8) R(c, x, 0, 2, 72, P.wallStripe);
  R(c, 0, 104, 190, 4, P.rail); R(c, 0, 108, 190, 10, P.wall2);
  for (x = 6; x < 190; x += 24) R(c, x, 110, 14, 6, P.wall2Rect);
  R(c, 0, 114, 190, 4, P.rail); R(c, 0, 118, 190, 1, P.floorLine);
  R(c, 0, 119, 190, 71, P.floor);
  for (y = 119; y < 190; y += 7) {
    R(c, 0, y, 190, 1, P.floor2);
    for (x = ((y / 7) % 2) * 14 + 5; x < 190; x += 28) R(c, x, y, 1, 7, P.floor2);
  }
  /* 窗 */
  R(c, 66, 12, 58, 46, '#fffaf2');
  R(c, 69, 15, 52, 20, P.sky1); R(c, 69, 35, 52, 20, P.sky2);
  if (per === 'day') {
    R(c, 75, 19, 6, 6, '#ffe27a'); R(c, 74, 20, 8, 4, '#ffe27a'); R(c, 76, 18, 4, 8, '#ffe27a');
    R(c, 89, 31, 10, 3, '#fff'); R(c, 92, 29, 6, 3, '#fff'); R(c, 73, 35, 8, 3, '#fff');
  } else if (per === 'golden' || per === 'dim') {
    R(c, 77, 35, 14, 8, '#ffe0a0'); R(c, 80, 33, 8, 2, '#ffe0a0'); R(c, 91, 25, 8, 3, '#ffd9c9');
  } else {
    R(c, 93, 19, 7, 7, '#fff2b8'); R(c, 96, 18, 5, 8, P.sky1); R(c, 95, 19, 4, 6, P.sky1);
    [[73, 21], [81, 29], [101, 33], [77, 37], [87, 19]].forEach(function (s) { R(c, s[0], s[1], 1, 1, '#fff'); });
  }
  R(c, 94, 15, 2, 40, '#fffaf2'); R(c, 69, 34, 52, 2, '#fffaf2');
  R(c, 64, 58, 60, 4, '#fff'); R(c, 64, 62, 60, 1, P.sillLine);
  R(c, 57, 11, 9, 47, P.curt); R(c, 124, 11, 9, 47, P.curt);
  for (y = 11; y < 58; y += 1) { R(c, 59 + (y % 3), y, 1, 1, P.curtLight); R(c, 126 + (y % 3), y, 1, 1, P.curtDark); }
  R(c, 57, 8, 76, 2, '#c58a5a');
  /* 挂画 */
  R(c, 138, 40, 34, 26, '#b07a52'); R(c, 140, 42, 30, 22, '#fdf2da');
  R(c, 144, 54, 8, 8, '#8fc9a8'); R(c, 147, 50, 6, 4, '#8fc9a8'); R(c, 152, 56, 13, 7, '#6fb08e'); R(c, 157, 51, 6, 4, '#6fb08e'); R(c, 159, 46, 6, 6, '#ffb36b');
  /* 夜里房间就是卧室（床 + 枕头 + 叠好的被子 + 床头柜 + 小夜灯）；
     白天/黄昏是客厅（沙发）。床和沙发占同一块左墙位置，睡觉位
     (34,148) 两边都落在垫子上；被子颜色取立体书卧室 BED.blanket，
     床木色取 BED.wood，其余仍走本房间夜景配色。 */
  if (per === 'night') {
    /* 床头板（高出被面，免得被宠物挡住看不见） */
    R(c, 6, 96, 8, 62, '#8A6A4F'); R(c, 6, 96, 8, 3, '#A97E55');
    /* 床架 + 床垫 */
    R(c, 14, 130, 76, 20, '#8A6A4F');
    R(c, 14, 130, 76, 10, '#F7EEDC');
    R(c, 14, 140, 76, 2, '#E4D5BC');
    R(c, 14, 150, 76, 4, '#6E5238');
    /* 枕头 */
    R(c, 18, 116, 24, 16, '#fffaf2'); R(c, 18, 116, 24, 2, '#EFE6D2'); R(c, 18, 130, 24, 2, '#EFE6D2');
    /* 叠在床尾的被子（宠物还没睡时的样子；睡着后盖身上的那条由 drawBedQuilt 另画） */
    R(c, 62, 128, 26, 14, '#9B8494'); R(c, 62, 128, 26, 3, '#B3A0B0');
    /* 床头柜 + 小夜灯 */
    R(c, 98, 134, 20, 20, '#8A6A4F'); R(c, 98, 134, 20, 3, '#A97E55'); R(c, 98, 144, 20, 1, '#6E5238');
    R(c, 106, 124, 2, 10, '#7a5a4a'); R(c, 102, 118, 10, 6, '#ffe9b0'); R(c, 100, 116, 14, 2, '#fff3c8');
  } else {
    /* 沙发 */
    R(c, 11, 100, 52, 24, P.sofa); R(c, 11, 100, 52, 3, P.sofa3);
    R(c, 6, 108, 9, 36, P.sofa); R(c, 6, 108, 9, 3, P.sofa3); R(c, 61, 108, 9, 36, P.sofa); R(c, 61, 108, 9, 3, P.sofa3);
    R(c, 15, 124, 40, 14, P.sofa3); R(c, 15, 138, 40, 8, P.sofa2); R(c, 6, 140, 9, 4, P.sofa2); R(c, 61, 140, 9, 4, P.sofa2);
    R(c, 9, 146, 3, 4, '#7a5a4a'); R(c, 58, 146, 3, 4, '#7a5a4a');
    R(c, 17, 110, 12, 14, '#f7a8b8'); R(c, 17, 110, 12, 2, '#ffd0da'); R(c, 17, 122, 12, 2, '#d97f98');
  }
  /* 落地灯 */
  R(c, 176, 84, 2, 66, '#a8734a'); R(c, 168, 150, 16, 4, '#7a5a4a');
  R(c, 170, 64, 14, 4, '#ffe9b0'); R(c, 168, 68, 18, 6, '#ffe9b0'); R(c, 167, 74, 20, 5, '#ffd98a');
  /* 绿植 */
  R(c, 148, 158, 24, 4, '#e9a07c'); R(c, 150, 162, 20, 14, '#d98a66');
  R(c, 154, 136, 8, 24, '#6dbb7a'); R(c, 148, 142, 9, 14, '#5aa869'); R(c, 161, 142, 9, 14, '#5aa869'); R(c, 157, 128, 4, 10, '#8dd496');
  R(c, 157, 138, 1, 20, '#4a8f59');
  /* 地毯 */
  (function ell(cx, cy, rx, ry, col) { for (var dy = -ry; dy <= ry; dy++) { var half = Math.round(rx * Math.sqrt(1 - (dy / ry) * (dy / ry))); R(c, cx - half, cy + dy, half * 2, 1, col); } })(95, 168, 52, 12, '#f2b3b0');
  (function ell2(cx, cy, rx, ry, col) { for (var dy = -ry; dy <= ry; dy++) { var half = Math.round(rx * Math.sqrt(1 - (dy / ry) * (dy / ry))); R(c, cx - half, cy + dy, half * 2, 1, col); } })(95, 168, 43, 8, '#f9d4c8');
  (function ell3(cx, cy, rx, ry, col) { for (var dy = -ry; dy <= ry; dy++) { var half = Math.round(rx * Math.sqrt(1 - (dy / ry) * (dy / ry))); R(c, cx - half, cy + dy, half * 2, 1, col); } })(95, 168, 31, 5, '#f2b3b0');
  if (per === 'golden' || per === 'dim') { c.fillStyle = 'rgba(255,130,80,.12)'; c.fillRect(0, 0, W, H); }
  if (per === 'night') {
    c.fillStyle = 'rgba(24,22,70,.3)'; c.fillRect(0, 0, W, H);
    for (var r = 26; r > 4; r -= 3) { c.fillStyle = 'rgba(255,226,150,' + (0.05 + (26 - r) * 0.004) + ')'; c.beginPath(); c.arc(176, 74, r, 0, 7); c.fill(); }
    R(c, 170, 64, 14, 4, '#fff3c8'); R(c, 168, 68, 18, 6, '#fff3c8'); R(c, 167, 74, 20, 5, '#ffe29a');
    /* 床头柜小夜灯的光晕（比落地灯小一圈） */
    for (var r2 = 14; r2 > 3; r2 -= 3) { c.fillStyle = 'rgba(255,226,150,' + (0.05 + (14 - r2) * 0.006) + ')'; c.beginPath(); c.arc(107, 121, r2, 0, 7); c.fill(); }
    R(c, 102, 118, 10, 6, '#fff3c8'); R(c, 100, 116, 14, 2, '#fff3c8');
  }
}
function ensureBG() {
  var per = phaseKey();
  if (_bgCanvas && per === _bgPer) return;
  _bgPer = per; _phaseKey = per;
  _bgCanvas = document.createElement('canvas'); _bgCanvas.width = W; _bgCanvas.height = H;
  drawBG(_bgCanvas.getContext('2d'), per);
}

/* ── 补间（WAAPI 式 Promise 补间，reduced-motion 时直接到位） ── */
function tween(o, k, to, ms, ease) {
  return new Promise(function (res) {
    if (reduced()) { o[k] = to; res(); return; }
    _tweens.push({ o: o, k: k, from: o[k], to: to, t: 0, d: ms / 1000, ease: ease || function (u) { return u * u * (3 - 2 * u); }, res: res });
  });
}
var bounceOut = function (u) { var n = 7.5625, d = 2.75; if (u < 1 / d) return n * u * u; if (u < 2 / d) { u -= 1.5 / d; return n * u * u + 0.75; } if (u < 2.5 / d) { u -= 2.25 / d; return n * u * u + 0.9375; } u -= 2.625 / d; return n * u * u + 0.984375; };
function walkTo(x, y, speed) {
  return new Promise(function (res) {
    /* 旧的等待者先放行（再 walkTo 会覆盖 _pet.resolve；不放行的话旧
       promise 永远不 resolve——比如喂食的走路盖掉了走回沙发睡觉的
       等待，_goingToSleep 会卡死。放行后旧 then 按 _goingToSleep
       自检，不会误睡）。 */
    if (_pet.resolve) { var _old = _pet.resolve; _pet.resolve = null; _old(); }
    _pet.tx = clamp(x, X0 - 6, X1 + 10); _pet.ty = clamp(y, Y0 - 12, Y1); _pet.speed = speed || 29; _pet.mode = 'walk'; _pet.resolve = res;
  });
}
function jump(v) { _pet.vz = v || 172; }
function addPart(kind, x, y) { _parts.push({ k: kind, x: x, y: y, vx: rand(-6, 6), vy: -rand(16, 26), t: 0, life: 1.1 }); }
function hearts(n) { for (var i = 0; i < n; i++) setTimeout(function () { addPart('heart', _pet.x + rand(-8, 8), _pet.y - 20 - _pet.z); }, i * 160); }
function resetChatter() { _quietT = rand(9, 18); _chatterUntil = 0; }

function nextIdle() {
  var r = Math.random();
  if (r < 0.62) {
    _pet.mode = 'walk'; _pet.tx = rand(X0, X1); _pet.ty = rand(Y0, Y1); _pet.speed = rand(18, 32); _pet.resolve = null;
  } else { _pet.mode = 'idle'; _pet.timer = rand(1.4, 3.4); if (r > 0.9) jump(92); }
}

function update(dt) {
  _T += dt; _blinkT -= dt;
  if (_blinkT <= 0) { _blink = 0.14; _blinkT = rand(2.2, 5); }
  if (_blink > 0) _blink -= dt;
  if (_pet.happy > 0) _pet.happy -= dt;
  if (_pet.squish > 0) _pet.squish -= dt;
  if (_pet.eat > 0) _pet.eat -= dt;
  for (var i = _tweens.length - 1; i >= 0; i--) {
    var tw = _tweens[i]; tw.t += dt; var u = Math.min(1, tw.t / tw.d);
    tw.o[tw.k] = tw.from + (tw.to - tw.from) * tw.ease(u);
    if (u >= 1) { _tweens.splice(i, 1); tw.res(); }
  }
  if (_pet.z > 0 || _pet.vz !== 0) { _pet.z += _pet.vz * dt; _pet.vz -= 520 * dt; if (_pet.z <= 0) { _pet.z = 0; _pet.vz = 0; } }
  /* 睡眠进出：睡眠状态每秒复核一次（不是每帧读存档）；夜里走回床上只发起
     一次，_goingToSleep 守卫。转场可打断动作：喂食/玩耍/摸摸/追逐全部让路
     （cancelAction），叫醒窗口由 computeSleeping 里的 override 守住——
     刚被叫醒的 9 秒内 _sleeping 是 false，这里根本不会进来。 */
  _sleepCheckT += dt;
  if (_sleepCheckT >= 1) { _sleepCheckT = 0; _sleeping = computeSleeping(); }
  if (_sleeping && _pet.mode !== 'sleep' && !_goingToSleep) {
    if (_actBusy || _bowl || _ball || _hand || _pet.mode === 'chase') cancelAction();
    if (_pet.mode === 'idle' || _pet.mode === 'walk') {
      _goingToSleep = true;
      walkTo(BED_SLEEP_X, BED_SLEEP_Y, 26).then(function () {
        _goingToSleep = false;
        if (computeSleeping() && !_actBusy) { _pet.mode = 'sleep'; _pet.x = BED_SLEEP_X; _pet.y = BED_SLEEP_Y; _pet.dir = 1; }
      });
    }
  } else if (!_sleeping && _pet.mode === 'sleep') {
    _pet.mode = 'idle'; _pet.timer = rand(1.2, 3);
  }
  syncStatus();
  if (_pet.mode === 'idle') {
    _pet.timer -= dt; if (_pet.timer <= 0) nextIdle();
  } else if (_pet.mode === 'walk') {
    var dx = _pet.tx - _pet.x, dy = _pet.ty - _pet.y, d = Math.sqrt(dx * dx + dy * dy), sp = _pet.speed * dt;
    _pet.step += dt;
    if (d <= sp + 0.4) {
      _pet.x = _pet.tx; _pet.y = _pet.ty;
      var _res = _pet.resolve; _pet.resolve = null;
      if (_goingToSleep) { /* 走回床上睡觉：到达后由 walkTo 的 then 接手睡姿，这里不回 idle */ }
      else { _pet.mode = 'idle'; _pet.timer = rand(1.2, 3); }
      if (_res) _res();
    } else {
      _pet.x += dx / d * sp; _pet.y += dy / d * sp; if (Math.abs(dx) > 0.8) _pet.dir = dx > 0 ? 1 : -1;
    }
  } else if (_pet.mode === 'chase' && _ball) {
    var bx = _ball.x - _pet.x; _pet.step += dt;
    if (Math.abs(bx) > 5) { _pet.x += Math.sign(bx) * 58 * dt; _pet.dir = bx > 0 ? 1 : -1; }
    _pet.y += (clamp(_ball.y - 3, Y0, Y1) - _pet.y) * Math.min(1, dt * 4);
    if (Math.abs(bx) < 9 && _ball.y > 158 && _pet.z <= 0.5) { jump(158); _ball.vx = _pet.dir * rand(48, 77); _ball.vy = -rand(119, 158); sfx('tap'); _pet.happy = 0.5; }
  }
  _pet.x = clamp(_pet.x, X0 - 8, X1 + 12);
  /* 追逐 3.6 秒到点：球消失 + 开心 + 跳 + 爱心星星（§1.4 的收尾） */
  if (_pet.mode === 'chase') {
    _playT += dt;
    if (_playT > 3.6) endPlay();
  }
  if (_ball) {
    _ball.vy += 300 * dt; _ball.x += _ball.vx * dt; _ball.y += _ball.vy * dt; _ball.rot += _ball.vx * dt * 0.2;
    if (_ball.y > BALL_GROUND) { _ball.y = BALL_GROUND; _ball.vy = -_ball.vy * 0.6; if (Math.abs(_ball.vy) < 40) _ball.vy = -55; _ball.vx *= 0.96; }
    if (_ball.x < BALL_MIN_X) { _ball.x = BALL_MIN_X; _ball.vx = Math.abs(_ball.vx); }
    if (_ball.x > BALL_MAX_X) { _ball.x = BALL_MAX_X; _ball.vx = -Math.abs(_ball.vx); }
    if (Math.abs(_ball.vx) < 16) _ball.vx = (Math.random() < 0.5 ? -1 : 1) * 32;
  }
  for (var j = _parts.length - 1; j >= 0; j--) {
    var p = _parts[j]; p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy *= 0.985;
    if (p.t > p.life) _parts.splice(j, 1);
  }
  /* 闲聊（门禁：已挂载 + 不忙 + 没睡觉 + 自己的闲聊气泡没在显示；
     操作气泡由 quietT 重置来避让，不直接读 js/07 的 bubble 变量） */
  _quietT -= dt;
  if (_quietT <= 0 && !_actBusy && !_bowl && !_ball && !_hand && !_sleeping && Date.now() >= _chatterUntil) {
    _quietT = rand(9, 18);
    var pp = petData();
    if (pp) {
      if (pp.satiety < 25) say(pick(LINES.hungry), 1800);
      else if (pp.mood < 25) say(pick(LINES.sad), 1800);
      else say(pick(LINES.idle), 1800);
    }
  }
}

/* ── 精灵（像素皮肤走 js/07 导出的 GD.catosPetSpriteCanvas；
 *    图片皮肤自己读 MARKET 的 img / GroupW.petCutoutImg，72px 直接画。
 *    blink/sleep 帧 SKINS 里没有——按方案 §1.2，从 idle 经
 *    TamGolden103.sleepRows 合成闭眼（js/07 的导出里已经合好了）；
 *    happy 没有专属帧，用跳 + 爱心表达。图片皮肤没有 blink 帧：
 *    眨眼时不换图，睡觉靠躺姿 + Zzz。 */
function currentPetSkin() {
  try { var p = JSON.parse(localStorage.getItem('phone_ui_prefs_v1') || '{}') || {}; return p.petSkin || 'cat'; } catch (e) { return 'cat'; }
}
function _buildPixel(skin) {
  var set = null;
  try { if (window.GroupD && GroupD.catosPetSpriteCanvas) set = GroupD.catosPetSpriteCanvas(skin); } catch (e) {}
  if (set) return set;
  try {
    if (window.GroupW && GroupW.drawPixelCat) {
      var mk = function () { var cv = document.createElement('canvas'); return GroupW.drawPixelCat(cv, 'idle') ? cv : null; };
      var id = mk();
      if (id) return { idle: id, walkA: id, walkB: id, blink: id, sleep: id, w: id.width, h: id.height };
    }
  } catch (e) {}
  return null;
}
function _ensureSprite(skin) {
  var sk = skin || currentPetSkin();
  /* 'default'（没领养过）就是橘猫：和 js/07 drawFace 的默认 key 一致，
     _sprKey 记解析后的 key，不记原始 petSkin（否则默认宠的 state 里
     sprite 会是 'default'，看着像没解析）。 */
  if (sk === 'default') sk = 'cat';
  if (sk === _sprKey && _spr) return _spr;
  _sprKey = sk;
  _spr = null;
  var imgSrc = '';
  try {
    if (window.GroupPET && GroupPET.MARKET) GroupPET.MARKET.forEach(function (m) { if (m.skin === sk && m.img) imgSrc = m.img; });
  } catch (e) {}
  if (!imgSrc && sk === 'cutout') {
    try { if (window.GroupW && GroupW.petCutoutImg) imgSrc = GroupW.petCutoutImg() || ''; } catch (e) {}
  }
  if (imgSrc && !_imgBroken[sk]) {
    var im = new Image();
    im.onload = function () { /* rAF 每帧重画，加载完自然出现，不用回调 */ };
    im.onerror = function () { _imgBroken[sk] = true; _spr = _buildPixel('cat'); };
    im.src = imgSrc;
    _spr = { w: 72, h: 72, img: im, idle: im, walkA: im, walkB: im, blink: im, sleep: im };
    return _spr;
  }
  _spr = _buildPixel(sk);
  if (!_spr) _sprKey = '';
  return _spr;
}
function setSprite(skin) { _ensureSprite(skin || currentPetSkin()); }
function currentSprite() {
  var s = _ensureSprite();
  if (!s) return null;
  if (s.img) {
    if (!s.img.complete || !s.img.naturalWidth) return null; /* 图还没下完：这帧不画，等下帧 */
    return { cv: s.img, w: s.img.naturalWidth, h: s.img.naturalHeight };
  }
  var cv = s.idle;
  if (_pet.mode === 'sleep') cv = s.sleep || s.idle;
  else if (_pet.mode === 'walk') cv = (Math.floor(_pet.step * 7) % 2 === 0) ? (s.walkA || s.idle) : (s.walkB || s.idle);
  else if (_pet.mode === 'idle' && _blink > 0) cv = s.blink || s.idle;
  return { cv: cv, w: s.w, h: s.h };
}

/* ── 画 ── */
function drawBowl(c) {
  var b = _bowl; if (!b) return;
  var x = b.x, y = b.y, n = Math.max(0, b.bites) / 4;
  if (b.kind === 'plate') {
    R(c, x - 22, y - 4, 44, 7, b.body); R(c, x - 22, y - 4, 44, 2, b.rim);
    if (n > 0) { /* 鱼形食物：身子 + 尾巴，按剩余量缩 */ 
      var w = 26 * n;
      R(c, x - w / 2, y - 11, w, 6, b.food);
      R(c, x + w / 2, y - 10, 7, 4, b.foodTop);
    }
  } else if (b.kind === 'glass') {
    R(c, x - 9, y - 26, 18, 22, b.body); R(c, x - 9, y - 26, 18, 2, b.rim);
    if (n > 0) R(c, x - 7, y - 26 + 20 * (1 - n), 14, 20 * n, b.food);
    R(c, x - 1, y - 4, 2, 8, b.rim); R(c, x - 7, y + 4, 14, 2, b.rim);
  } else {
    R(c, x - 18, y - 12, 36, 14, b.body); R(c, x - 18, y - 12, 36, 3, b.rim);
    if (n > 0) {
      var hw = 30 * (0.4 + 0.6 * n);
      R(c, x - hw / 2, y - 12 - 6 * n, hw, 6 * n + 2, b.food);
      R(c, x - hw / 2, y - 12 - 6 * n, hw, 2, b.foodTop);
    }
  }
}
function drawBall(c) {
  var b = _ball; if (!b) return;
  c.save();
  c.translate(Math.round(b.x), Math.round(b.y));
  c.rotate(b.rot || 0);
  c.fillStyle = '#e85a5a'; c.beginPath(); c.arc(0, 0, 9, 0, 7); c.fill();
  c.fillStyle = '#fff7f0'; c.beginPath(); c.arc(0, 0, 9, 0.15 * Math.PI, 0.85 * Math.PI); c.fill();
  c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.arc(-3, -3, 2.5, 0, 7); c.fill();
  c.restore();
}
function drawHand(c) {
  var h = _hand; if (!h) return;
  var x = h.x + Math.sin(_T * 6) * 1.5, y = h.y;
  c.save();
  c.fillStyle = '#f2c9a0';
  c.beginPath(); c.ellipse(x, y + 8, 11, 13, 0, 0, 7); c.fill(); /* 掌 */
  for (var i = -1.5; i <= 1.5; i++) { c.beginPath(); c.ellipse(x + i * 6, y - 4, 3.4, 7, 0, 0, 7); c.fill(); } /* 四指 */
  c.beginPath(); c.ellipse(x - 13, y + 8, 4, 7, 0.6, 0, 7); c.fill(); /* 拇指 */
  c.fillStyle = 'rgba(120,70,60,.18)';
  c.beginPath(); c.ellipse(x, y + 18, 9, 3, 0, 0, 7); c.fill();
  c.restore();
}
function drawParts(c) {
  for (var i = 0; i < _parts.length; i++) {
    var p = _parts[i], a = Math.max(0, 1 - p.t / p.life);
    c.save();
    c.globalAlpha = a;
    if (p.k === 'heart') {
      c.fillStyle = '#ff7f9f';
      for (var y = 0; y < HEART_G.length; y++) {
        var row = HEART_G[y];
        for (var x = 0; x < row.length; x++) if (row.charAt(x) === 'r') c.fillRect(Math.round(p.x + (x - 3) * 2), Math.round(p.y + y * 2), 2, 2);
      }
    } else if (p.k === 'spark') {
      c.strokeStyle = '#ffd666'; c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(p.x, p.y - 5); c.lineTo(p.x, p.y + 5);
      c.moveTo(p.x - 5, p.y); c.lineTo(p.x + 5, p.y);
      c.stroke();
      c.fillStyle = '#fff3c8'; c.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 1, 2, 2);
    } else if (p.k === 'z') {
      c.fillStyle = '#8a93b8'; c.font = 'bold 11px sans-serif'; c.textAlign = 'center';
      c.fillText('Z', Math.round(p.x), Math.round(p.y));
    }
    c.restore();
  }
}
function drawPet(c) {
  if (_pet.hidden) return;
  var spr = currentSprite();
  if (!spr || !spr.cv) return;
  var dw = PET_H * spr.w / spr.h, dh = PET_H;
  var x = _pet.x, y = _pet.y - _pet.z;
  if (_pet.mode === 'walk') y += Math.sin(_pet.step * 14) * 1.5; /* 走路脚步起伏 */
  if (_pet.eat > 0) y += 2; /* 低头吃 */
  c.save();
  c.translate(Math.round(x), Math.round(y));
  if (_pet.mode === 'sleep') {
    /* 躺姿：闭眼帧 + 横向压扁（不是 js/82 的整只转 90°——房间里的睡姿
       是躺在沙发垫上，js/82 的 rotate 规则够不着画布，见 §1.6） */
    c.scale(_pet.dir * 1.08, 0.55);
  } else if (_pet.squish > 0) {
    c.scale(_pet.dir * 1.14, 0.78); /* 摸摸压扁 */
  } else {
    c.scale(_pet.dir, 1);
  }
  c.drawImage(spr.cv, -dw / 2, -dh, dw, dh);
  c.restore();
}
function drawBedQuilt(c) {
  /* 被窝：只在夜里 + 睡着时盖在宠物身上（画在宠物之后，盖住身体、露出头）。
     睡姿压扁后宠物占 y≈108–148，头在 y108–126，被子从 y128 起盖到下巴；
     醒着时不画（被子还是叠在床尾的那条，见 drawBG）。 */
  if (_bgPer !== 'night' || _pet.mode !== 'sleep') return;
  R(c, 6, 128, 84, 24, '#9B8494');
  R(c, 6, 128, 84, 3, '#B3A0B0'); /* 被面折边 */
  R(c, 6, 140, 84, 1, '#8A7382'); /* 被面压线 */
  R(c, 30, 131, 1, 18, '#8A7382'); R(c, 54, 131, 1, 18, '#8A7382'); R(c, 78, 131, 1, 18, '#8A7382'); /* 被面绗线 */
}
function draw() {
  var c = _ctx; if (!c) return;
  ensureBG();
  c.clearRect(0, 0, W, H);
  if (_bgCanvas) c.drawImage(_bgCanvas, 0, 0);
  if (_bowl) drawBowl(c);
  if (_ball) drawBall(c);
  drawPet(c);
  drawBedQuilt(c);
  if (_hand) drawHand(c);
  drawParts(c);
}

/* ── 循环（24fps 门控；画布离线即停） ── */
function frame(now) {
  if (!_running) return;
  if (!_cv.isConnected) { stop(); return; }
  _raf = requestAnimationFrame(frame);
  var dt = Math.min(0.06, (now - _last) / 1000 || 0.016);
  _last = now;
  _acc += dt;
  if (_acc < 1 / 24) return;
  var step = _acc; _acc = 0;
  update(step);
  draw();
}
function start() {
  if (_running) return;
  _running = true;
  _last = performance.now();
  _acc = 0;
  _raf = requestAnimationFrame(frame);
}
function stop() {
  _running = false;
  if (_raf) { try { cancelAnimationFrame(_raf); } catch (e) {} _raf = 0; }
}

/* ── 动作 ── */
function endPlay() {
  if (_ball) {
    for (var i = 0; i < 4; i++) addPart('spark', _ball.x + rand(-10, 10), _ball.y + rand(-8, 8));
    _ball = null;
  }
  hearts(3);
  _pet.happy = 1.4;
  jump(120);
  _pet.mode = 'idle'; _pet.timer = rand(1, 2);
  _actBusy = false;
}
function feed(ing, bowlKind) {
  /* 未挂载（菜单视图里调）时先排队，mount() 里开演（§3.1 #7 的根因点）。 */
  if (!_cv.isConnected) { _pending = { kind: 'feed', ing: ing, bowl: bowlKind }; return false; }
  if (_actBusy) cancelAction();
  wakeForAction(); resetChatter();
  _actBusy = true; _actGen++;
  var gen = _actGen;
  var alive = function () { return gen === _actGen && _cv.isConnected; };
  var style = BOWL_STYLE[bowlKind] || BOWL_STYLE['陶瓷碗'];
  _bowl = { kind: style.kind, body: style.body, rim: style.rim, food: FOOD_COLOR[ing] || FOOD_COLOR['牛奶'], foodTop: FOOD_TOP[ing] || FOOD_TOP['牛奶'], bites: 4, x: BOWL_X, y: -30 };
  tween(_bowl, 'y', BOWL_Y, 520, bounceOut);
  wait(560).then(function () {
    if (!alive()) return;
    walkTo(BOWL_X - 46, BOWL_Y, 45).then(function () {
      if (!alive()) return;
      var bite = 0;
      var doBite = function () {
        if (!alive()) return;
        if (bite >= 4) {
          _pet.happy = 1.4; jump(120); hearts(3);
          if (_bowl) { var b = _bowl; tween(b, 'y', b.y + 40, 300, null).then(function () { if (_bowl === b) _bowl = null; }); }
          _actBusy = false; _pet.mode = 'idle'; _pet.timer = rand(1, 2);
          return;
        }
        bite++;
        _pet.eat = 0.5;
        sfx('chew');
        if (_bowl) _bowl.bites = 4 - bite;
        if (bite === 2) say(pick(LINES.feed), 1800);
        setTimeout(doBite, 520);
      };
      doBite();
    });
  });
  return true;
}
function play() {
  if (!_cv.isConnected) { _pending = { kind: 'play' }; return false; }
  if (_actBusy) cancelAction();
  wakeForAction(); resetChatter();
  _actBusy = true; _actGen++;
  say(pick(LINES.play), 1400);
  _ball = { x: _pet.x + _pet.dir * 24, y: _pet.y - 56, vx: 66 * _pet.dir, vy: -130, rot: 0 };
  _pet.mode = 'chase'; _playT = 0;
  sfx('tap');
  return true;
}
function pat(x, y) {
  /* 未挂载（菜单视图里调）时先排队，mount() 里开演——和 feed/play 同一个做法
     （方案 §3.1 #7：feed/play/pat 未挂载时先排队）。 */
  if (!_cv.isConnected) { _pending = { kind: 'pat', x: x, y: y }; return false; }
  if (_actBusy) return false;
  wakeForAction(); resetChatter();
  _actBusy = true; _actGen++;
  var gen = _actGen;
  var hx = (x != null) ? clamp(x, 30, 160) : _pet.x;
  _hand = { x: hx, y: -44, tx: hx, ty: _pet.y - 82 };
  tween(_hand, 'y', _hand.ty, 280, null).then(function () {
    if (gen !== _actGen || !_cv.isConnected) return;
    _pet.squish = 1.2;
    hearts(4);
    sfx('tap');
    wait(320).then(function () {
      if (gen !== _actGen || !_cv.isConnected) return;
      var h = _hand;
      if (h) tween(h, 'y', -50, 260, null).then(function () { if (_hand === h) _hand = null; });
      _actBusy = false;
    });
  });
  return true;
}
function hello(name) {
  if (!_cv.isConnected) { _pending = { kind: 'hello', name: name }; return false; }
  wakeForAction(); resetChatter();
  jump(150); hearts(4);
  return true;
}
function cancelAction() {
  _actGen++;
  _actBusy = false; _goingToSleep = false;
  _bowl = null; _ball = null; _hand = null;
  _pet.squish = 0; _pet.eat = 0;
  if (_pet.resolve) { var r = _pet.resolve; _pet.resolve = null; r(); }
  if (_pet.mode === 'chase' || _pet.mode === 'walk') { _pet.mode = 'idle'; _pet.timer = rand(0.8, 2); }
}

/* ── 挂载 / 点按 ── */
function onTap(e) {
  try {
    var inner = e.currentTarget;
    if (!inner || !inner.getBoundingClientRect) return;
    var r = inner.getBoundingClientRect();
    /* 画布在 DOM 文案下面，事件到不了画布——点按挂在 inner 上，坐标按
       inner 矩形 - 8px 内边距换算（见文件头根因点 8）。 */
    var x = e.clientX - r.left - 8, y = e.clientY - r.top - 8;
    if (!hit(x, y)) return;
    if (busy()) return; /* 动作进行中点按不改数值（没动画的数字不加） */
    if (window.GroupD && GroupD.catosPat) GroupD.catosPat();
  } catch (err) {}
}
function hit(x, y) {
  if (!_cv.isConnected) return false;
  return Math.abs(x - _pet.x) <= 44 && y >= _pet.y - 84 && y <= _pet.y + 10;
}
function mount(win) {
  ensureCss();
  var inner = null, room = null;
  try {
    inner = win && win.querySelector ? win.querySelector('#gd-tam-screen-inner') : null;
    room = inner && inner.querySelector ? inner.querySelector('#gd-tam-room') : null;
  } catch (e) {}
  if (!inner || !room) return false;
  if (_cv.parentNode !== room) room.appendChild(_cv);
  inner.classList.add('tamroom-on');
  _inner = inner;
  _ensureSprite();
  setDisplaySleep();
  resetChatter();
  if (!inner.dataset.tamroomTap) {
    inner.dataset.tamroomTap = '1';
    inner.addEventListener('pointerdown', onTap);
  }
  if (!_running) start();
  if (_pending) {
    var p = _pending; _pending = null;
    if (p.kind === 'feed') feed(p.ing, p.bowl);
    else if (p.kind === 'play') play();
    else if (p.kind === 'pat') pat(p.x, p.y);
    else if (p.kind === 'hello') hello(p.name);
  }
  return true;
}
function unmount() {
  stop();
  try { if (_cv.parentNode) _cv.parentNode.removeChild(_cv); } catch (e) {}
  try { if (_inner) _inner.classList.remove('tamroom-on'); } catch (e) {}
  _inner = null;
}
function isMounted() { return !!(_cv.isConnected && _inner && _inner.isConnected); }
function busy() { return _actBusy; }

ensureCss();

window.TamRoom = {
  mount: mount,
  unmount: unmount,
  isMounted: isMounted,
  busy: busy,
  feed: feed,
  play: play,
  pat: pat,
  hello: hello,
  setSprite: setSprite,
  setDisplaySleep: setDisplaySleep,
  sleepState: sleepState,
  syncStatus: syncStatus,
  hit: hit,
  resetChatter: resetChatter,
  cancelAction: cancelAction,
  start: start,
  stop: stop,
  _test: {
    state: function () {
      return { x: _pet.x, y: _pet.y, mode: _pet.mode, sleeping: _sleeping, busy: _actBusy, mounted: isMounted(), bowl: !!_bowl, ball: !!_ball, hand: !!_hand, sprite: _sprKey, phase: _phaseKey };
    },
    pet: function () { return _pet; },
    setPet: function (x, y) { _pet.x = x; _pet.y = y; },
    setSleeping: function (v) { _sleeping = !!v; },
    phaseKey: phaseKey,
    computeSleeping: computeSleeping,
    drawBG: drawBG,
    PER: PER,
    LINES: LINES
  }
};
})();
