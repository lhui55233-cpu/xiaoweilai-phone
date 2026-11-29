/* GROUP-TAM103: 拓麻歌子屏幕的黄金时刻光效（Motion #103）+ 夜里睡觉。
   ── 根因（2026-11-30 诊断）──
   · 屏幕内层 206×206（js/07 #gd-tam-screen-inner）是写死的奶油底 #fffdf4，
     没有任何时间/光效层——黄金时刻没地方落。
   · catos 视图只在用户操作时才 app._refresh()，没有时钟 tick——渲染时算了
     时间段也没用，打开后时间走过 17:00 / 22:00 屏幕不会变。
   · 宠物没有睡觉帧：FIX2 SKINS 只有 idle/walk/held/carry（js/57）；桌宠自己
     的睡觉也只在 SVG 宠上画闭眼弧线（js/16 qqSvg/catSvg），像素宠直接画
     idle 帧。夜里窗口全应用已定：h >= 22 || h < 6（js/16:134）。
   · 画布画在 js/07 drawFace 里用 paintRows 画 idle 行；图片皮肤是 <img>，
     像素改不了——闭眼只能在画 idle 行时做行变换（像素宠），图片宠靠
     躺下 + Z + 暗屏表达。
   ── 做法（共享层 + js/07 五处钩子，不动别的）──
   · 本文件只做：#103 常量、时间段数学、闭眼行变换、图层 HTML、applyTo、
     注入 .tam103-* 样式。tick 在 js/07 bindBody 里（它手里有 drawFace）。
   · 时间段：白天 06:00–17:00 正常；黄昏 17:00–19:00 金光（17:00–17:30 升、
     17:30–18:30 满、18:30–19:00 降）；19:00–22:00 渐暗；夜里 22:00–06:00
     睡觉（与 js/16 同一窗口）。早上不做金光（#103 只说了黄昏）。 */
(function () {
'use strict';
var SKY_TOP = '#FFE8BC', SKY_BOT = '#FFCF80', SUN = '#F59A24';
var LIT = '#FFB547', SHADE = '#3E3650', CAST = '#DDAA6E';
var SHADOW_LEN = 150; /* px：投射阴影长度（#103 规范值，DOM 里量得到） */
var EASE = 'cubic-bezier(0.65,0,0.35,1)'; /* #103 缓动 */
var NIGHT_START = 22, NIGHT_END = 6; /* 与 js/16 睡眠窗口一致 */
var GOLD_START = 17, GOLD_END = 19; /* 黄昏 */

function phaseFor(now) {
  var h = now.getHours() + now.getMinutes() / 60;
  if (h >= NIGHT_START || h < NIGHT_END) return { phase: 'night', golden: 0, night: 1, sleeping: true };
  if (h >= GOLD_START && h < GOLD_END) {
    var g = h < 17.5 ? (h - GOLD_START) / 0.5 : (h <= 18.5 ? 1 : (GOLD_END - h) / 0.5);
    return { phase: 'golden', golden: g, night: 0, sleeping: false };
  }
  if (h >= GOLD_END && h < NIGHT_START) return { phase: 'dusk', golden: 0, night: (h - GOLD_END) / (NIGHT_START - GOLD_END), sleeping: false };
  return { phase: 'day', golden: 0, night: 0, sleeping: false };
}
function isNight(now) { return phaseFor(now).sleeping; }

/* 闭眼行变换：把 idle 帧的竖条/单点眼睛改成横线（闭眼）。眼位已按 js/57
   各帧逐字核实（node 查 charAt，不靠肉眼数）：cat 行 3 'N' 在 4/8（单点）；
   crab 行 4–5 'e' 在 4/9（竖条）；fox 行 4 'e' 在 5/8（单点）；
   jolly 行 4–5 'e' 在 5/7（竖条）。
   tall=1 的竖条：上一行横向加宽一格，下一行眼像素填回周围色（不留洞）。
   校验不通过（该位置不是眼键）时原样返回，不改帧。 */
var SLEEP_EYES = {
  cat:   { key: 'N', row: 3, cols: [4, 8], tall: 0, fill: 'B' },
  crab:  { key: 'e', row: 4, cols: [4, 9], tall: 1, fill: 'B' },
  fox:   { key: 'e', row: 4, cols: [5, 8], tall: 0, fill: 'B' },
  jolly: { key: 'e', row: 4, cols: [5, 7], tall: 1, fill: 'H' }
};
function sleepRows(rows, skinKey) {
  var m = SLEEP_EYES[skinKey];
  if (!m || !rows || !rows[m.row]) return rows;
  var ok = m.cols.every(function (c) { return rows[m.row].charAt(c) === m.key; });
  if (!ok) return rows;
  var out = rows.slice();
  var set = function (r, c, ch) { out[r] = out[r].substring(0, c) + ch + out[r].substring(c + 1); };
  m.cols.forEach(function (c) {
    set(m.row, c + 1, m.key); /* 横向加宽一格：单点/竖条都变成横线 */
    if (m.tall) set(m.row + 1, c, m.fill); /* 下一行眼像素填回周围色 */
  });
  return out;
}

/* 屏幕内层的五层：天空 / 太阳 / 地面（受光→阴影）/ 夜幕 / Zzz。
   天空、太阳、地面、夜幕都用 CSS 变量 --tam103-golden / --tam103-night
   驱动透明度；Zzz 只在 .tam103-sleeping 时出现。 */
function layerHTML() {
  return '<div class="tam103-sky" aria-hidden="true"></div>'
    + '<div class="tam103-sun" aria-hidden="true"></div>'
    + '<div class="tam103-floor" aria-hidden="true"></div>'
    + '<div class="tam103-night" aria-hidden="true"></div>'
    + '<div class="tam103-zzz" aria-hidden="true"><span>Z</span><span>z</span><span>z</span></div>';
}
function applyTo(el, now) {
  if (!el) return null;
  var p = phaseFor(now || new Date());
  var wasSleeping = el.getAttribute('data-tam103-sleeping') === '1';
  el.style.setProperty('--tam103-golden', String(p.golden));
  el.style.setProperty('--tam103-night', String(p.night));
  el.setAttribute('data-tam103-phase', p.phase);
  el.setAttribute('data-tam103-sleeping', p.sleeping ? '1' : '0');
  if (p.golden > 0.02) el.classList.add('tam103-golden-on'); else el.classList.remove('tam103-golden-on');
  if (p.sleeping) el.classList.add('tam103-sleeping'); else el.classList.remove('tam103-sleeping');
  p.sleepingChanged = (p.sleeping !== wasSleeping);
  return p;
}
function applyInitial(win) {
  try {
    var el = win.querySelector('#gd-tam-screen-inner');
    if (el) applyTo(el, new Date());
  } catch (e) {}
}

/* ── 样式（本层自带，只用 .tam103-* 前缀 + #gd-tam-screen-inner）── */
var CSS = ''
  + '#gd-tam-screen-inner{--tam103-golden:0;--tam103-night:0;}'
  + '.tam103-sky,.tam103-sun,.tam103-floor,.tam103-night{position:absolute;pointer-events:none;}'
  /* 天空：#FFE8BC → #FFCF80（#103 天空，上下渐变） */
  + '.tam103-sky{inset:0;z-index:0;background:linear-gradient(180deg,' + SKY_TOP + ' 0%,' + SKY_BOT + ' 100%);opacity:var(--tam103-golden,0);transition:opacity .6s ' + EASE + ';}'
  /* 太阳：#F59A24，右上 */
  + '.tam103-sun{top:10px;right:14px;width:34px;height:34px;border-radius:50%;z-index:0;background:' + SUN + ';box-shadow:0 0 18px rgba(245,154,36,.55);opacity:var(--tam103-golden,0);transition:opacity .6s ' + EASE + ';}'
  /* 地面：右受光 #FFB547 → 左阴影 #3E3650（太阳在右上，右亮左暗） */
  + '.tam103-floor{left:0;right:0;bottom:0;height:46px;z-index:0;background:linear-gradient(90deg,rgba(62,54,80,.45) 0%,rgba(255,181,71,.18) 55%,rgba(255,181,71,.55) 100%);opacity:var(--tam103-golden,0);transition:opacity .6s ' + EASE + ';}'
  /* 夜幕：#3E3650，最高 0.55（宠物还看得见，不是一片黑） */
  + '.tam103-night{inset:0;z-index:3;background:' + SHADE + ';opacity:calc(var(--tam103-night,0)*.55);transition:opacity .6s ' + EASE + ';}'
  /* Zzz：夜里才出现，在夜幕之上；三个字母依次飘起淡出（打呼是真动画） */
  + '.tam103-zzz{position:absolute;top:58px;right:30px;z-index:4;pointer-events:none;display:none;}'
  + '#gd-tam-screen-inner.tam103-sleeping .tam103-zzz{display:block;}'
  + '.tam103-zzz span{display:inline-block;font-size:15px;font-weight:700;color:#fffdf4;text-shadow:0 1px 3px rgba(30,25,45,.6);opacity:0;animation:tam103-zzz-rise 2.4s ' + EASE + ' infinite;}'
  + '.tam103-zzz span:nth-child(2){animation-delay:.45s;font-size:12px;}'
  + '.tam103-zzz span:nth-child(3){animation-delay:.9s;font-size:10px;}'
  + '@keyframes tam103-zzz-rise{0%{opacity:0;transform:translateY(6px);}25%{opacity:1;}70%{opacity:1;}100%{opacity:0;transform:translateY(-14px);}}'
  /* 宠物包：金光时右侧受光（drop-shadow #FFB547）；夜里躺下（转 90°） */
  + '.tam103-pet{position:relative;}'
  + '.tam103-pet canvas,.tam103-pet img{transition:transform .6s ' + EASE + ',filter .6s ' + EASE + ';}'
  + '#gd-tam-screen-inner.tam103-golden-on .tam103-pet canvas,#gd-tam-screen-inner.tam103-golden-on .tam103-pet img{filter:drop-shadow(4px 0 5px rgba(255,181,71,.9));}'
  + '#gd-tam-screen-inner.tam103-sleeping .tam103-pet canvas,#gd-tam-screen-inner.tam103-sleeping .tam103-pet img{transform:rotate(90deg);}'
  /* 投射阴影：#DDAA6E，长 150px（#103 规范值），从宠物脚下向左（太阳在右上）
     斜伸，远端淡出；超出屏幕的部分自然截掉（长影本来就会伸出画框） */
  + '.tam103-cast{position:absolute;left:50%;bottom:-2px;width:' + SHADOW_LEN + 'px;height:12px;margin-left:-' + SHADOW_LEN + 'px;border-radius:50%;pointer-events:none;transform:skewX(-32deg);transform-origin:right center;background:linear-gradient(90deg,rgba(221,170,110,0) 0%,rgba(221,170,110,.85) 100%);opacity:0;transition:opacity .6s ' + EASE + ';}'
  + '#gd-tam-screen-inner.tam103-golden-on .tam103-cast{opacity:var(--tam103-golden,0);}'
  + '@media (prefers-reduced-motion:reduce){.tam103-sky,.tam103-sun,.tam103-floor,.tam103-night,.tam103-cast,.tam103-pet canvas,.tam103-pet img{transition:none;}.tam103-zzz span{animation:none;opacity:1;}}';

(function injectCss() {
  try {
    if (document.getElementById('tam103-style')) return;
    var st = document.createElement('style');
    st.id = 'tam103-style';
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  } catch (e) {}
})();

window.TamGolden103 = {
  SKY_TOP: SKY_TOP, SKY_BOT: SKY_BOT, SUN: SUN, LIT: LIT, SHADE: SHADE, CAST: CAST,
  SHADOW_LEN: SHADOW_LEN, EASE: EASE,
  phaseFor: phaseFor, isNight: isNight, sleepRows: sleepRows,
  layerHTML: layerHTML, applyTo: applyTo, applyInitial: applyInitial
};
})();
