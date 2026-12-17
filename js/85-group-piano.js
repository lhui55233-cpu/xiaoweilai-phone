/* GROUP-PIANO: 3D 钢琴八音盒 —— 音乐 app 的唯一播放实现（接替 GROUP-FIX11 的银灰余音）。
   模型：她电脑上的 Muse 照实物做的 Hours of Fun（潜时）复古钢琴八音盒，GLB 已用 Draco
   压到 2.65MB（vendor/piano/piano_music_box_v2_4_draco2.glb，1350 节点 / 1313 网格，
   渲染一致 0 报错）。千万别用 draco.glb（合并成 28 节点 / 18 网格，节点全毁）。
   GLB 本体不动，所有修正都是载入时变换（applyFixes，见下）：
   1）金谱号竖立穿盖：载入时把 Clef 挂到 Lid 下面，局部旋转 -90° 平贴在盖面
      上（局部位置 1.021, 0.012, -0.27，即世界坐标约 -0.28, 1.515, -0.32），
      变成盖子内侧的金色嵌纹；ClefAction 不播（它上下浮动会来回穿盖）。
      注意：只绕 Z 转 37.82° 是不够的——谱号薄片法线是 +z，盖面法线是
      (-sin37.82°, cos37.82°, 0)，两面互相垂直；只转 Z 会让谱号像刀片一样
      立在盖上，下端还埋进盖面 0.2 以上。必须先绕 X 转 -90° 把面贴平。
      盖子永远全开、不做合盖交互，所以挂在 Lid 下不需要跟随逻辑也成立。
   2）Hours of Fun 牌匾三节点（HOFPlaque / HOFPlaqueGold / HoursOfFun，
      都是 Lid 子节点，只有旋转动画）：沿 Lid 局部 z 外移 +0.02
      （局部 z 就是世界 z，1mm 缝变 2cm，盖框不再切牌匾）。
   3）SheetMusic 下移 position.y -= 0.12，贴到谱架上（原来悬空约 0.13）。
   4）DarkRedWood 补深木色：原 GLB 导出丢了 baseColorFactor（无底色无贴图），
      载入时按采样值设 linear 颜色（sRGB 63,43,21 → linear 约 0.05,0.024,0.007，
      与同文件已有的 WoodTail / WoodDark2 同一色系）；琴身、琴腿、盖框都补，
      白键（Ivory）除外。Paper / Paper2 也是无底色，但那是乐谱白纸，白色就是对的。
   5）算包围盒前先隐藏 Floor（9×9），不然取景太远；舞台上也不显示它。
   6）亚克力盖改透明（opacity 0.28）：实物与 Blender 预览里是深色透明盖，
      导出的 Acrylic 是不透明白，three.js 里直接发白；只影响 LidAcrylic
      一个 mesh，刻花与金谱号嵌纹留在盖面上，黑胶与圆环透过盖子看得到。
   播放：WebAudio 合成钢琴音（不再走网易云外链——三个链接全是 302→404 死链），
   三首曲子是手机里合成的旋律：夜曲 Op.27 No.2（开头，简化版草稿——左手先独奏一
   小节、右手第二小节从 F 进来、第 5 小节 A 自然音再解决到 Bb，这几处是核对过的；
   其余声部是按夜曲织体写的简化版，等她拿谱核对）、致爱丽丝、欢乐颂（都是公有领域）。
   曲目未定：Op.27 是暂定的，她还没点头，换曲只改 PIECES 里那一项。
   共享状态与旧 GroupFIX11 同键同形（phone_music_echo_v1，{tracks, index, loop,
   volume}），桌面音乐小组件（js/03 读 getState）、灵动岛（js/00 toggle/stop、
   DynamicIsland.showActivity）不用改代码；js/59 只剩一行别名。
   弹奏模式：点琴键出声 + 键下沉；共奏开着时桌宠才坐在琴凳上，爪子跟着点的键 /
   自动播放的音符动；停了就静下来趴着听；共奏关掉桌宠就消失。自动巡航：相机绕琴慢慢转。琴凳坐人留了口子：
   addSeatRider(id, texture, opts)——以后她想坐琴凳上弹，就调它加一个 rider。 */
(function () {
'use strict';
var MARKER = 'GROUP-PIANO';
var KEY = 'phone_music_echo_v1';
var GLB_URL = 'vendor/piano/piano_music_box_v2_4_draco2.glb';
var DECODER_PATH = 'vendor/piano/draco/';
var DISPLAY_ARTIST = '钢琴八音盒';
var DEFAULT_TRACKS = [
  { name: '夜曲 Op.27 No.2（开头）', url: '' },
  { name: '致爱丽丝', url: '' },
  { name: '欢乐颂', url: '' }
];
var OLD_DEFAULT_NAMES = ['春风秋雨', 'Loving Strangers', '七友'];

/* ── 曲谱：[midi, 起始拍, 持续拍, 力度] 由 parseMel 从 "音名:拍数" 串生成 ──
   拍 = 八分音符（夜曲 0.42s）或按各曲 BEAT；和弦用 + 连，如 "C4+E4+G4:2"。 */
var MELODY_BEAT = { nocturne: 0.42, elise: 0.30, ode: 0.42 };
/* 夜曲 Op.27 No.2 开头（简化版草稿）：左手 Db 琶音独奏一小节；右手第二小节从 F5
   进来（dolce）；第 4 小节 E 自然音→F、C→Db 半音邻音；第 5 小节 A 自然音持续
   一小节再解决到 Bb。织体按 6/8，每小节 6 拍。 */
var NOCTURNE_MEL =
  'Db4:1 Ab4:1 F4:1 Ab4:1 Db4:1 Ab4:1 ' +
  'Db4+F4+Ab4:6 F5:3 Ab5:1 G5:1 F5:1 ' +
  'Db4+F4+Ab4:6 Eb5:2 Db5:2 C5:1 Db5:1 ' +
  'Db4+F4+Ab4:6 E5:1 F5:2 C5:1 Db5:2 ' +
  'A3+C#5+E5:6 A4:6 ' +
  'Bb4:2 Ab4:2 G4:2 ' +
  'F4:2 Ab4:2 Bb4:2 ' +
  'Db5:3 C5:1 Db5:2';
/* 致爱丽丝开头（贝多芬，公有领域）：右手旋律 + 左手分解和弦。 */
var ELISE_MEL =
  'E5:1 D#5:1 E5:1 D#5:1 E5:1 B4:1 D5:1 C5:1 A4:3 ' +
  'C4:1 E4:1 A4:1 B4:2 E4:1 G#4:1 B4:1 C5:3 ' +
  'E4:1 A4:1 B4:2 E4:1 G#4:1 B4:1 A4:3';
/* 欢乐颂（贝多芬，公有领域）：第一、二乐句，C 大调。 */
var ODE_MEL =
  'E4:2 E4:2 F4:2 G4:2 G4:2 F4:2 E4:2 D4:2 C4:2 C4:2 D4:2 E4:2 E4:3 D4:1 D4:2 ' +
  'C4+E4+G4:4 E4:2 D4:2 D4:2 E4:2 C4:2 C4:2 C4:2 D4:2 E4:2 D4:2 C4:2 D4:2 ' +
  'C4+E4+G4:8';
var PIECES = [
  { mel: NOCTURNE_MEL, beat: MELODY_BEAT.nocturne },
  { mel: ELISE_MEL, beat: MELODY_BEAT.elise },
  { mel: ODE_MEL, beat: MELODY_BEAT.ode }
];

function srgbToLinear(c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
function midiFreq(m) { return 440 * Math.pow(2, (m - 69) / 12); }
var NOTE_SEMI = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
function noteToMidi(name) {
  var m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) return null;
  var semi = NOTE_SEMI[m[1] + m[2]];
  if (semi == null) return null;
  return 12 * (Number(m[3]) + 1) + semi;
}
/* "E5:1 D#5:1 C4+E4+G4:2" → [{midi, t, d, v}]；t/d 单位是拍，调用方乘 beat 得秒。 */
function parseMel(str, beat) {
  var events = [], t = 0;
  var tokens = String(str || '').split(/\s+/);
  for (var i = 0; i < tokens.length; i++) {
    var tok = tokens[i];
    if (!tok) continue;
    var parts = tok.split(':');
    if (parts.length !== 2) continue;
    var dur = Number(parts[1]);
    if (!(dur > 0)) continue;
    var names = parts[0].split('+');
    for (var j = 0; j < names.length; j++) {
      var midi = noteToMidi(names[j]);
      if (midi == null) continue;
      var vel = names.length > 1 ? 0.20 : 0.5;
      events.push({ midi: midi, t: t * beat, d: dur * beat, v: vel });
    }
    t += dur;
  }
  events.sort(function (a, b) { return a.t - b.t; });
  return { events: events, duration: t * beat + 1.2 };
}

/* ── 持久化：与旧 FIX11 同键同形；旧三首网易云名（死链）第一次读到就换成新曲名 ── */
function readState() {
  var st = { tracks: DEFAULT_TRACKS.map(function (t) { return { name: t.name, url: '' }; }), index: 0, loop: false, volume: 0.9 };
  try {
    var raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (raw && Array.isArray(raw.tracks)) {
      var names = raw.tracks.map(function (t) { return (t && t.name) || ''; });
      var isOld = names.length === 3 && names[0] === OLD_DEFAULT_NAMES[0] && names[1] === OLD_DEFAULT_NAMES[1] && names[2] === OLD_DEFAULT_NAMES[2];
      if (isOld) { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} return st; }
      var ts = [];
      for (var i = 0; i < 3; i++) {
        var t = raw.tracks[i] || {};
        ts.push({ name: (typeof t.name === 'string' && t.name.trim()) ? t.name.trim() : DEFAULT_TRACKS[i].name, url: '' });
      }
      st.tracks = ts;
    }
    if (raw && typeof raw.index === 'number' && raw.index >= 0 && raw.index < 3) st.index = raw.index;
    if (raw && typeof raw.loop === 'boolean') st.loop = raw.loop;
    if (raw && typeof raw.volume === 'number' && raw.volume >= 0 && raw.volume <= 1) st.volume = raw.volume;
  } catch (e) {}
  return st;
}
var state = readState();
function saveState() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }

var root = null;         /* 当前绑定的 .piano-shell */
var winEl = null;
var everPlayed = false;
var startedAt = 0;
var serial = 0;
var noticeTimer = null;
var customNow = null;    /* {name, artist, trackId}：播本地/一起听曲目时的临时今曲 */
var modePlay = false;    /* 弹奏模式：琴键可点，桌宠跟着手弹 */
var cruise = false;      /* 自动巡航：相机绕琴转 */
var duetOn = false;      /* 共奏：桌宠只在共奏开着时坐琴凳，默认关（页面级开关） */
var playPos = 0;         /* 暂停时记下的曲内位置（秒） */
var nowOpen = false;     /* 正在播放页是否展开：_refresh 重建 DOM 后由 renderBody 恢复 */
var resizeBound = false;

function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function fmtTime(n) {
  if (!Number.isFinite(n) || n < 0) return '00:00';
  return String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(Math.floor(n % 60)).padStart(2, '0');
}
function displayName(i) { var t = state.tracks[i]; return (t && t.name) ? t.name : ('曲目 ' + String(i + 1).padStart(2, '0')); }
function curTitle() { return customNow ? customNow.name : displayName(state.index); }
function curArtist() { return customNow ? (customNow.artist || DISPLAY_ARTIST) : DISPLAY_ARTIST; }
function curTrackId() { return customNow ? customNow.trackId : ('piano-' + state.index); }
function curPiece() { return PIECES[state.index]; }
function curDuration() { return parseMel(curPiece().mel, curPiece().beat).duration; }
function q(sel) { try { return root ? root.querySelector(sel) : null; } catch (e) { return null; } }
function qa(sel) { try { return root ? root.querySelectorAll(sel) : []; } catch (e) { return []; } }

/* ── WebAudio 合成钢琴：三角波基频 + 二次谐波正弦，指数衰减包络；总线挂 Analyser ── */
var AC = null, master = null, analyser = null, mediaAttached = false;
var activeVoices = [];
function ensureAudio() {
  if (AC) return AC;
  try {
    var Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    AC = new Ctor();
    master = AC.createGain();
    master.gain.value = state.volume;
    analyser = AC.createAnalyser();
    analyser.fftSize = 256;
    master.connect(analyser);
    analyser.connect(AC.destination);
  } catch (e) { AC = null; }
  return AC;
}
function attachBeat() {
  if (mediaAttached || !AC || !analyser) return;
  try {
    if (window.GroupP && GroupP.musicAttach) GroupP.musicAttach(AC, analyser);
    mediaAttached = true;
  } catch (e) {}
}
function playNote(midi, when, dur, vel) {
  if (!AC || !master) return null;
  var t0 = (when == null) ? AC.currentTime : when;
  var freq = midiFreq(midi);
  var g = AC.createGain();
  var v = Math.max(0.05, Math.min(1, vel == null ? 0.5 : vel));
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(v * 0.55, t0 + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(0.3, (dur || 0.4) + 1.6));
  var o1 = AC.createOscillator();
  o1.type = 'triangle';
  o1.frequency.value = freq;
  var o2 = AC.createOscillator();
  o2.type = 'sine';
  o2.frequency.value = freq * 2;
  var g2 = AC.createGain();
  g2.gain.value = 0.25;
  o1.connect(g);
  o2.connect(g2);
  g2.connect(g);
  g.connect(master);
  try { o1.start(t0); o2.start(t0); } catch (e) {}
  var stopAt = t0 + Math.max(0.3, (dur || 0.4) + 1.8);
  try { o1.stop(stopAt); o2.stop(stopAt); } catch (e) {}
  var voice = { gain: g, stopAt: stopAt };
  activeVoices.push(voice);
  setTimeout(function () { var i = activeVoices.indexOf(voice); if (i >= 0) activeVoices.splice(i, 1); }, (stopAt - AC.currentTime) * 1000 + 200);
  return voice;
}
function silenceVoices() {
  if (!AC) return;
  var now = AC.currentTime;
  activeVoices.slice().forEach(function (v) {
    try { v.gain.gain.cancelScheduledValues(now); v.gain.gain.setTargetAtTime(0.0001, now, 0.03); } catch (e) {}
  });
  activeVoices = [];
}

/* ── 音序器：30ms 轮询 + 0.15s 前瞻排程；暂停记位置，续播从位置起 ── */
var seqTimer = 0, seqEvents = null, seqNext = 0, seqStartCtx = 0, seqStartPos = 0, seqDuration = 0, lastProgressPaint = 0;
function seqPlaying() { return !!seqTimer; }
function seqPosition() {
  if (!AC || !seqTimer) return playPos;
  return Math.min(seqStartPos + (AC.currentTime - seqStartCtx), seqDuration);
}
function seqStopTimer() { if (seqTimer) { clearInterval(seqTimer); seqTimer = 0; } }
function seqSchedule() {
  if (!AC || !seqEvents) return;
  var ahead = AC.currentTime + 0.15;
  while (seqNext < seqEvents.length) {
    var ev = seqEvents[seqNext];
    var when = seqStartCtx + (ev.t - seqStartPos);
    if (when > ahead) break;
    if (when >= AC.currentTime - 0.05) {
      playNote(ev.midi, Math.max(when, AC.currentTime), ev.d, ev.v);
      pressKey(ev.midi, ev.d);
      petPulse = 1;
    }
    seqNext++;
  }
  var pos = seqPosition();
  if (Date.now() - lastProgressPaint >= 150) {
    updateProgress(pos, seqDuration);
    lastProgressPaint = Date.now();
  }
  if (pos >= seqDuration) {
    if (state.loop) { seqStartPos = 0; seqStartCtx = AC.currentTime + 0.05; seqNext = 0; }
    else { stopSeqOnly(); playPos = 0; stateUI(); }
  }
}
function startSeq(fromPos) {
  if (!ensureAudio()) { notice('这台设备播不了合成钢琴音。'); return false; }
  try { if (AC.resume) { var rp = AC.resume(); if (rp && rp.catch) rp.catch(function () {}); } } catch (e) {}
  attachBeat();
  var parsed = parseMel(curPiece().mel, curPiece().beat);
  seqEvents = parsed.events;
  seqDuration = parsed.duration;
  seqStartPos = (fromPos == null) ? 0 : fromPos;
  seqStartCtx = AC.currentTime + 0.06;
  seqNext = 0;
  while (seqNext < seqEvents.length && seqEvents[seqNext].t < seqStartPos) seqNext++;
  seqStopTimer();
  seqTimer = setInterval(seqSchedule, 30);
  seqSchedule();
  return true;
}
function stopSeqOnly() { seqStopTimer(); seqEvents = null; }
function pauseSeq() { playPos = seqPosition(); stopSeqOnly(); silenceVoices(); }
function isPlaying() { return seqPlaying(); }

/* ── 载入时修正（GLB 本体不动；_test 暴露给核验 harness 用） ── */
function applyFixes(groot) {
  var byName = {};
  groot.traverse(function (o) { if (o.name) byName[o.name] = o; });
  groot.traverse(function (o) {
    if (o.isMesh && o.material) {
      var mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach(function (m) {
        if (m && m.name === 'DarkRedWood' && m.color) {
          m.color.setRGB(srgbToLinear(63 / 255), srgbToLinear(43 / 255), srgbToLinear(21 / 255));
        }
        if (m && m.name === 'Acrylic') {
          /* 6）亚克力盖：实物与 Blender 预览里是深色透明盖，导出的 Acrylic
             是不透明白（alpha=1），three.js 里直接发白；载入时改透明
             （opacity 0.28），刻花与金谱号嵌纹留在盖面上，黑胶与圆环
             透过盖子看得到。Acrylic 只用在 LidAcrylic 一个 mesh 上。 */
          m.transparent = true;
          m.opacity = 0.28;
        }
      });
    }
  });
  if (byName.Floor) byName.Floor.visible = false;
  var lid = byName.Lid, clef = byName.Clef;
  if (lid && clef) {
    lid.add(clef);
    clef.position.set(1.021, 0.012, -0.27);
    clef.rotation.set(-Math.PI / 2, 0, 0);
  }
  ['HOFPlaque', 'HOFPlaqueGold', 'HoursOfFun'].forEach(function (n) {
    if (byName[n]) byName[n].position.z += 0.02;
  });
  if (byName.SheetMusic) byName.SheetMusic.position.y -= 0.12;
  groot.updateMatrixWorld(true);
  return byName;
}

/* ── 琴键：节点名 ↔ MIDI（白键 C4=WhiteKey0 起；黑键名是下面那枚白键的号）── */
var WHITE_SEMI = [0, 2, 4, 5, 7, 9, 11];
var BLACK_BELOW = { 1: 0, 3: 1, 6: 3, 8: 4, 10: 5 };
function midiToKeyNode(midi) {
  var s = midi - 60;
  if (s < 0 || s > 24) return null;
  var oct = Math.floor(s / 12), pc = s % 12;
  if (pc in BLACK_BELOW) return 'BlackKey' + (oct * 7 + BLACK_BELOW[pc]);
  var wi = WHITE_SEMI.indexOf(pc);
  if (wi < 0) return null;
  return 'WhiteKey' + (oct * 7 + wi);
}
function keyNodeToMidi(name) {
  var m = /^(WhiteKey|BlackKey)(\d+)$/.exec(name || '');
  if (!m) return null;
  var n = Number(m[2]);
  if (m[1] === 'WhiteKey') {
    var oct = Math.floor(n / 7), wi = n % 7;
    return 60 + oct * 12 + WHITE_SEMI[wi];
  }
  var oct2 = Math.floor(n / 7), below = n % 7;
  return 60 + oct2 * 12 + WHITE_SEMI[below] + 1;
}

/* ── 3D 舞台：懒加载，单例 renderer，canvas 随 _refresh 换挂载点 ── */
var T = null;             /* window.THREE */
var stage = null;         /* {renderer, scene, camera, mount, ...} */
var glbPromise = null;
var glbUrl = GLB_URL, decoderPath = DECODER_PATH;
var keyNodes = {};        /* midi -> {node, baseY} */
var keyMeshes = [];       /* raycast 用 */
var discNode = null, mixer = null, petSprite = null, petPulse = 0, petRest = true;
var seatRiders = {};      /* id -> sprite：琴凳坐人留口子 */
var loopRunning = false, lastSeenConnected = 0, cruiseT = 0;
var camBase = { az: 0.6, el: 0.20, dist: 1.5, center: null };

function loadGlb() {
  if (glbPromise) return glbPromise;
  glbPromise = new Promise(function (resolve) {
    if (!window.THREE || !window.THREE.GLTFLoader || !window.THREE.DRACOLoader) { resolve(null); return; }
    try {
      var loader = new window.THREE.GLTFLoader();
      var draco = new window.THREE.DRACOLoader();
      draco.setDecoderPath(decoderPath);
      loader.setDRACOLoader(draco);
      loader.load(glbUrl, function (g) { resolve(g); }, undefined, function () { resolve(null); });
    } catch (e) { resolve(null); }
  });
  return glbPromise;
}
function petSkinKey() {
  try {
    var p = JSON.parse(localStorage.getItem('phone_ui_prefs_v1') || 'null') || {};
    var skin = p.petSkin || 'default';
    if (window.GroupFIX2 && GroupFIX2.skinKeyForPetSkin) { var k = GroupFIX2.skinKeyForPetSkin(skin); if (k) return { petSkin: skin, skinKey: k }; }
    return { petSkin: skin, skinKey: skin === 'default' ? 'cat' : skin };
  } catch (e) { return { petSkin: 'default', skinKey: 'cat' }; }
}
function petTexture(done) {
  var info = petSkinKey();
  var PNGS = { 'pet-wumi': 'assets/pets/wumi.png', 'pet-jiejieli': 'assets/pets/jiejieli-pixel.png', 'pet-jinzi': 'assets/pets/jinzi.png' };
  if (PNGS[info.petSkin]) {
    try {
      var tex = new T.TextureLoader().load(PNGS[info.petSkin], function () { if (done) done(); });
      return tex;
    } catch (e) { return null; }
  }
  try {
    var SKINS = (window.GroupFIX2 && window.GroupFIX2.SKINS) || null;
    var sk = SKINS && SKINS[info.skinKey];
    if (!sk || !sk.frames || !sk.frames.idle) return null;
    var cv = document.createElement('canvas');
    cv.width = sk.w; cv.height = sk.h;
    var ctx = cv.getContext('2d');
    if (!ctx) return null;
    var rows = sk.frames.idle, pal = sk.palette || {};
    for (var y = 0; y < rows.length && y < sk.h; y++) {
      var row = rows[y];
      for (var x = 0; x < row.length && x < sk.w; x++) {
        var col = pal[row.charAt(x)];
        if (col) { ctx.fillStyle = col; ctx.fillRect(x, y, 1, 1); }
      }
    }
    var tex2 = new T.CanvasTexture(cv);
    tex2.magFilter = T.NearestFilter;
    tex2.minFilter = T.NearestFilter;
    return tex2;
  } catch (e) { return null; }
}
function addSeatRider(id, texture, opts) {
  if (!stage || !stage.scene || !texture) return null;
  try {
    removeSeatRider(id);
    var o = opts || {};
    var mat = new T.SpriteMaterial({ map: texture, transparent: true });
    var sp = new T.Sprite(mat);
    var sc = (o.scale == null) ? 0.5 : o.scale;
    sp.scale.set(sc, sc * (o.aspect || 1), 1);
    sp.position.set(o.x == null ? 0.1 : o.x, o.y == null ? 0.78 : o.y, o.z == null ? 1.6 : o.z);
    sp.userData.seatRider = id;
    stage.scene.add(sp);
    seatRiders[id] = sp;
    return sp;
  } catch (e) { return null; }
}
function removeSeatRider(id) {
  try {
    var sp = seatRiders[id];
    if (sp && stage && stage.scene) stage.scene.remove(sp);
    delete seatRiders[id];
  } catch (e) {}
}
function refreshPetSprite() {
  if (!stage || !stage.scene) return;
  try {
    if (!duetOn) { removeSeatRider('pet'); petSprite = null; return; }
    var tex = petTexture();
    if (!tex) return;
    petSprite = addSeatRider('pet', tex, { scale: 0.5, x: 0.1, y: 0.78, z: 1.6 });
  } catch (e) {}
}
/* 共奏开关：开 → 桌宠坐上琴凳；关 → 桌宠消失。页面级，不动全局桌宠开关。 */
function setDuet(on) {
  duetOn = !!on;
  try {
    if (duetOn) refreshPetSprite();
    else { removeSeatRider('pet'); petSprite = null; }
  } catch (e) {}
  stateUI();
}
function isDuet() { return !!duetOn; }
/* ── 环境贴图（根因：金色是金属 metalness 1，没有环境反射就只能照出黑；
   Blender 预览有 HDRI 才显金。程序化暖调环境给所有金属一个反射源，
   r128 没有 scene.environment，所以在载入回调里逐材质挂 envMap） ── */
var envTex = null;
function buildEnvMap(renderer) {
  if (envTex) return envTex;
  try {
    var pmrem = new T.PMREMGenerator(renderer);
    var env = new T.Scene();
    var panel = function (w, h, color, x, y, z, rx, ry) {
      var m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: color, side: T.DoubleSide }));
      m.position.set(x, y, z);
      if (rx) m.rotation.x = rx;
      if (ry) m.rotation.y = ry;
      env.add(m);
    };
    panel(8, 5, 0xfff1d6, 0, 3.5, 5);              /* 前上方暖柔光箱 */
    panel(5, 3, 0xffe0a8, -5, 2, 1, 0, Math.PI / 2);   /* 左侧暖 */
    panel(5, 3, 0xbfd4ff, 5, 2, -1, 0, -Math.PI / 2);  /* 右侧冷 */
    panel(8, 8, 0x9a7a4a, 0, -3.5, 0, -Math.PI / 2, 0); /* 地面暖反射 */
    panel(6, 4, 0xfff6e0, 0, 3, -5);              /* 背后顶光 */
    envTex = pmrem.fromScene(env, 0.04).texture;
    pmrem.dispose();
  } catch (e) { envTex = null; }
  return envTex;
}
function ensureStage(mount) {
  if (!mount) return false;
  if (!window.THREE) { mount.innerHTML = '<div class="piano-stage-err">这台手机打不开 3D 钢琴（3D 运行库未加载）。</div>'; return false; }
  T = window.THREE;
  if (stage && stage.mount === mount && stage.renderer.domElement.parentNode === mount) {
    resizeStage();
    startLoop();
    return true;
  }
  if (!stage) {
    var renderer;
    try {
      renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    } catch (e) {
      mount.innerHTML = '<div class="piano-stage-err">这台手机打不开 3D 钢琴（WebGL 不可用）。</div>';
      return false;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    var scene = new T.Scene();
    scene.add(new T.HemisphereLight(0xffffff, 0x223044, 0.9));
    var d1 = new T.DirectionalLight(0xfff2dd, 1.6); d1.position.set(4, 7, 5); scene.add(d1);
    var d2 = new T.DirectionalLight(0x88aaff, 0.5); d2.position.set(-5, 3, -4); scene.add(d2);
    var warm = new T.PointLight(0xffc98a, 0.7, 6); warm.position.set(0, 1.6, 1.8); scene.add(warm);
    var camera = new T.PerspectiveCamera(35, 1, 0.1, 200);
    stage = { renderer: renderer, scene: scene, camera: camera, mount: mount, loaded: false, box: null, discAngle: 0 };
    renderer.domElement.className = 'piano-canvas';
    mount.appendChild(renderer.domElement);
    bindStagePointer();
    loadGlb().then(function (g) {
      if (!g || !stage) return;
      var byName = applyFixes(g.scene);
      var env = buildEnvMap(stage.renderer);
      if (env) {
        g.scene.traverse(function (o) {
          if (o.isMesh && o.material) {
            var mats = Array.isArray(o.material) ? o.material : [o.material];
            mats.forEach(function (m) { if (m && m.isMeshStandardMaterial) { m.envMap = env; m.needsUpdate = true; } });
          }
        });
      }
      stage.group = g.scene;
      stage.scene.add(g.scene);
      stage.byName = byName;
      discNode = byName.VinylDisc || null;
      keyNodes = {};
      keyMeshes = [];
      Object.keys(byName).forEach(function (name) {
        var midi = keyNodeToMidi(name);
        if (midi == null) return;
        var node = byName[name];
        keyNodes[midi] = { node: node, baseY: node.position.y };
        node.traverse(function (o) { if (o.isMesh) { o.userData.pianoMidi = midi; keyMeshes.push(o); } });
      });
      mixer = new T.AnimationMixer(g.scene);
      ['NoteAction', 'Note.001Action', 'VinylRing0Action', 'VinylRing1Action', 'VinylRing2Action'].forEach(function (an) {
        var clip = (g.animations || []).filter(function (c) { return c.name === an; })[0];
        if (clip) { try { var act = mixer.clipAction(clip); act.play(); } catch (e) {} }
      });
      var box = new T.Box3().setFromObject(g.scene);
      stage.box = box;
      var c = box.getCenter(new T.Vector3());
      var s = box.getSize(new T.Vector3());
      camBase.center = c;
      camBase.dist = Math.max(s.x, s.y, s.z) * 0.66;
      stage.loaded = true;
      refreshPetSprite();
      resizeStage();
      var hint = mount.querySelector('.piano-stage-hint');
      if (hint) hint.style.display = 'none';
    });
  }
  stage.mount = mount;
  if (stage.renderer.domElement.parentNode !== mount) mount.appendChild(stage.renderer.domElement);
  resizeStage();
  startLoop();
  return true;
}
function resizeStage() {
  if (!stage) return;
  try {
    var m = stage.mount;
    var w = m.clientWidth || 320, h = m.clientHeight || 260;
    stage.renderer.setSize(w, h, false);
    stage.camera.aspect = w / h;
    stage.camera.updateProjectionMatrix();
  } catch (e) {}
}
function placeCamera(dt) {
  if (!stage || !stage.box || !camBase.center) return;
  cruiseT += dt;
  var az = camBase.az, el = camBase.el;
  if (cruise) {
    az = camBase.az + Math.sin(cruiseT * 0.15) * 0.5;
    el = camBase.el + Math.sin(cruiseT * 0.11) * 0.06;
  } else {
    var cur = stage._az == null ? camBase.az : stage._az;
    az = cur + (camBase.az - cur) * Math.min(1, dt * 3);
  }
  stage._az = az; stage._el = el;
  var R = camBase.dist;
  var c = camBase.center;
  stage.camera.position.set(
    c.x + R * Math.cos(el) * Math.sin(az),
    c.y + R * Math.sin(el),
    c.z + R * Math.cos(el) * Math.cos(az)
  );
  stage.camera.lookAt(c.x, c.y - 0.20, c.z);
}
function pressKey(midi, durSec) {
  var k = keyNodes[midi];
  if (!k) return;
  k.pressedUntil = Date.now() + Math.max(90, Math.min(400, (durSec || 0.2) * 1000));
}
function tapKey(midi) {
  if (!ensureAudio()) { notice('这台设备播不了合成钢琴音。'); return; }
  try { if (AC.resume) { var rp = AC.resume(); if (rp && rp.catch) rp.catch(function () {}); } } catch (e) {}
  attachBeat();
  playNote(midi, null, 0.5, 0.6);
  pressKey(midi, 0.25);
  petPulse = 1;
  petRest = false;
  setTimeout(function () { if (!isPlaying()) petRest = true; }, 900);
}
function bindStagePointer() {
  if (!stage || stage._pointerBound) return;
  stage._pointerBound = true;
  var el = stage.renderer.domElement;
  var ray = new T.Raycaster();
  var ptr = new T.Vector2();
  el.addEventListener('pointerdown', function (ev) {
    if (!modePlay) return;
    try {
      var r = el.getBoundingClientRect();
      ptr.x = ((ev.clientX - r.left) / r.width) * 2 - 1;
      ptr.y = -((ev.clientY - r.top) / r.height) * 2 + 1;
      ray.setFromCamera(ptr, stage.camera);
      var hits = ray.intersectObjects(keyMeshes, false);
      if (hits.length) {
        var midi = hits[0].object.userData.pianoMidi;
        if (midi != null) tapKey(midi);
      }
    } catch (e) {}
  });
}
var _lastTick = 0;
function startLoop() {
  if (loopRunning) return;
  loopRunning = true;
  _lastTick = Date.now();
  var tick = function () {
    if (!loopRunning) return;
    var now = Date.now();
    var dt = Math.min(0.1, (now - _lastTick) / 1000);
    _lastTick = now;
    var active = root?.closest('.sys-app-window')?.classList.contains('sys-active') && nowOpen;
    var fold = stage?.mount.closest('details');
    if (!active || fold?.open === false) {
      loopRunning = false;
      return;
    }
    var alive = !!(stage && stage.renderer.domElement.isConnected);
    if (alive) {
      lastSeenConnected = now;
      try {
        if (mixer) mixer.update(dt * (isPlaying() ? 1 : 0));
        if (discNode && isPlaying()) discNode.rotation.y += dt * 3.0;
        var tNow = now;
        Object.keys(keyNodes).forEach(function (mk) {
          var k = keyNodes[mk];
          var target = (k.pressedUntil && tNow < k.pressedUntil) ? -0.012 : 0;
          var cur = k.node.position.y - k.baseY;
          k.node.position.y = k.baseY + cur + (target - cur) * Math.min(1, dt * 18);
        });
        placeCamera(dt);
        if (petSprite) {
          petPulse *= Math.pow(0.02, dt);
          var targetY = petRest ? 0.74 : 0.78;
          var py = petSprite.position.y;
          petSprite.position.y = py + (targetY + petPulse * 0.05 - py) * Math.min(1, dt * 10);
          petSprite.material.opacity = petRest ? 0.92 : 1;
        }
        stage.renderer.render(stage.scene, stage.camera);
      } catch (e) {}
    } else if (now - lastSeenConnected > 5000) {
      loopRunning = false;
      return;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/* ── 共享状态同步：灵动岛 + 桌面小组件 + 节拍 char ── */
function refreshHero() { try { if (window.GroupFIX2 && GroupFIX2.renderHero) GroupFIX2.renderHero(); } catch (e) {} }
function syncIsland() {
  try {
    if (!window.DynamicIsland || !DynamicIsland.showActivity) return;
    if (!everPlayed && !isPlaying()) return;
    var playing = isPlaying();
    DynamicIsland.showActivity({
      type: 'music', title: curTitle(), artist: curArtist(), trackId: curTrackId(),
      playing: playing, paused: !playing, startedAt: startedAt || Date.now()
    });
  } catch (e) {}
}
function notice(message) {
  try {
    var el = q('.piano-status');
    if (!el) return;
    clearTimeout(noticeTimer);
    el.textContent = message || '';
    el.hidden = !message;
    if (message) noticeTimer = setTimeout(function () { try { el.hidden = true; } catch (e) {} }, 4500);
  } catch (e) {}
}
function updateProgress(pos, dur) {
  var prog = q('.piano-prog-fill');
  if (!prog) return;
  prog.style.width = (dur > 0 ? Math.max(0, Math.min(100, pos / dur * 100)) : 0) + '%';
  q('.piano-time-cur').textContent = fmtTime(Math.max(0, pos));
  q('.piano-time-dur').textContent = fmtTime(dur);
}
function stateUI() {
  try {
    if (!root) return;
    var playing = isPlaying();
    updateProgress(seqPosition(), curDuration());
    root.classList.toggle('is-playing', playing);
    qa('[data-piano-act="play"], [data-piano-mini-toggle]').forEach(function (button) { button.setAttribute('aria-label', playing ? '暂停' : '播放'); });
    root.classList.toggle('piano-mode-play', modePlay);
    root.classList.toggle('piano-cruise', cruise);
    var title = q('.piano-now-title');
    if (title) title.textContent = curTitle();
    window.StarlightEditions?.updateVinyl(root, curTitle(), curArtist(), state.index);
    var artist = q('.piano-now-artist');
    if (artist) artist.textContent = curArtist();
    var mini = q('.piano-mini-title');
    if (mini) mini.textContent = curTitle();
    var rows = qa('[data-piano-track]');
    for (var i = 0; i < rows.length; i++) {
      rows[i].setAttribute('aria-pressed', String(!customNow && Number(rows[i].getAttribute('data-piano-track')) === state.index));
    }
    var rep = q('[data-piano-act="repeat"]');
    if (rep) rep.setAttribute('aria-pressed', String(!!state.loop));
    var mp = q('[data-piano-act="mode-play"]');
    if (mp) mp.setAttribute('aria-pressed', String(modePlay));
    var cr = q('[data-piano-act="cruise"]');
    if (cr) cr.setAttribute('aria-pressed', String(cruise));
    root.classList.toggle('piano-duet', duetOn);
    var du = q('[data-piano-act="duet"]');
    if (du) du.setAttribute('aria-pressed', String(duetOn));
    var vol = q('.piano-vol-range');
    if (vol) {
      vol.value = String(Math.round(state.volume * 100));
      vol.style.setProperty('--fill', (state.volume * 100) + '%');
    }
    var vv = q('.piano-vol-val');
    if (vv) vv.textContent = Math.round(state.volume * 100) + '%';
  } catch (e) {}
  syncIsland();
  refreshHero();
}

/* ── 播放控制（与旧 GroupFIX11 同名同形） ── */
function select(next, autoplay) {
  serial++;
  customNow = null;
  pauseSeq();
  playPos = 0;
  state.index = ((next % state.tracks.length) + state.tracks.length) % state.tracks.length;
  startedAt = Date.now();
  notice('');
  saveState();
  stateUI();
  if (autoplay) start();
}
function start() {
  if (!ensureAudio()) { notice('这台设备播不了合成钢琴音。'); return Promise.resolve(false); }
  var token = serial;
  everPlayed = true;
  startedAt = Date.now();
  petRest = false;
  var ok = startSeq(playPos > 0 ? playPos : 0);
  if (!ok) { stateUI(); return Promise.resolve(false); }
  playPos = 0;
  notice('');
  stateUI();
  return Promise.resolve(token === serial);
}
function pause() { pauseSeq(); petRest = true; stateUI(); }
function toggle() {
  if (isPlaying()) pause();
  else start();
  var playing = isPlaying();
  stateUI();
  return { playing: playing, title: curTitle(), artist: curArtist(), trackId: curTrackId() };
}
function stop() { pauseSeq(); playPos = 0; petRest = true; stateUI(); }
function move(delta) { var wasPlaying = isPlaying(); select(state.index + delta, wasPlaying); }
function playCustom(t) {
  t = t || {};
  var name = String(t.name || '').trim() || '曲目';
  var found = -1;
  for (var i = 0; i < state.tracks.length; i++) {
    if (state.tracks[i].name.trim().toLowerCase() === name.toLowerCase()) { found = i; break; }
  }
  if (found < 0) {
    notice('「' + name + '」还没有琴谱，手机里弹不了。');
    return Promise.resolve(false);
  }
  serial++;
  customNow = { name: name, artist: String(t.artist || DISPLAY_ARTIST), trackId: String(t.trackId || ('custom-' + name)) };
  startedAt = Date.now();
  pauseSeq();
  playPos = 0;
  state.index = found;
  notice('');
  saveState();
  stateUI();
  return start();
}
function excerpt(index) {
  var piece = PIECES[index];
  if (!piece) return null;
  var score = parseMel(piece.mel, piece.beat);
  return { notes: score.events.filter(function (note) { return note.t < 7; }), duration: Math.min(8, score.duration) };
}
function getTracks() { return state.tracks.map(function (t) { return { name: t.name, url: '' }; }); }
function setTracks(list) {
  if (!Array.isArray(list)) return false;
  var wasPlaying = isPlaying();
  for (var i = 0; i < 3; i++) {
    var t = list[i] || {};
    state.tracks[i] = {
      name: (typeof t.name === 'string' && t.name.trim()) ? t.name.trim() : DEFAULT_TRACKS[i].name,
      url: ''
    };
  }
  saveState();
  select(state.index, wasPlaying);
  return true;
}
function resetTracks() {
  state.tracks = DEFAULT_TRACKS.map(function (t) { return { name: t.name, url: '' }; });
  saveState();
  var wasPlaying = isPlaying();
  select(state.index, wasPlaying);
  return true;
}
function getState() {
  return {
    title: curTitle(), artist: curArtist(), trackId: curTrackId(),
    duration: curDuration(), index: state.index, loop: !!state.loop, volume: state.volume,
    playing: isPlaying(),
    state: isPlaying() ? 'playing' : (everPlayed ? 'paused' : 'idle')
  };
}
function openNow() { nowOpen = true; try { if (root) root.classList.add('piano-show-now'); } catch (e) {} var m = q('.piano-stage'); if (m && m.closest('details')?.open !== false) ensureStage(m); }
function closeNow() { nowOpen = false; try { if (root) root.classList.remove('piano-show-now'); } catch (e) {} }
function isNowOpen() { return !!nowOpen; }

/* ── 绑定：音乐 app 的 renderBody 每次 _refresh 后重调 ── */
function bind(r, w) {
  if (!r || !r.classList || !r.classList.contains('piano-shell')) return false;
  root = r;
  winEl = w || null;
  var mount = r.querySelector('.piano-stage');
  if (mount) {
    var hint = mount.querySelector('.piano-stage-hint');
    if (hint && stage && stage.loaded) hint.style.display = 'none';
    var fold = mount.closest('details');
    if (fold) fold.addEventListener('toggle', function () { if (fold.open && nowOpen) ensureStage(mount); });
    else if (r.classList.contains('piano-show-now')) ensureStage(mount);
  }
  var act = function (sel, fn) {
    var els = r.querySelectorAll(sel);
    for (var i = 0; i < els.length; i++) (function (el) { el.addEventListener('click', fn); })(els[i]);
  };
  act('[data-piano-track]', function (ev) {
    var i = Number(ev.currentTarget.getAttribute('data-piano-track'));
    select(i, true);
    openNow();
  });
  act('[data-piano-act="play"]', function () { if (isPlaying()) pause(); else start(); });
  act('[data-piano-act="prev"]', function () { move(-1); });
  act('[data-piano-act="next"]', function () { move(1); });
  act('[data-piano-act="repeat"]', function (ev) {
    state.loop = !state.loop;
    saveState();
    ev.currentTarget.setAttribute('aria-pressed', String(state.loop));
  });
  act('[data-piano-act="mode-play"]', function () {
    modePlay = !modePlay;
    if (modePlay && !isPlaying()) notice('弹奏模式：点琴键就能弹。打开共奏，桌宠会一起弹。');
    stateUI();
  });
  act('[data-piano-act="cruise"]', function () {
    cruise = !cruise;
    stateUI();
  });
  act('[data-piano-act="duet"]', function () { setDuet(!duetOn); });
  act('[data-piano-act="close"]', function () { closeNow(); });
  act('[data-piano-mini-toggle]', function (ev) {
    ev.stopPropagation();
    toggle();
  });
  act('[data-piano-mini]', function () { openNow(); });
  var vol = r.querySelector('.piano-vol-range');
  if (vol) vol.addEventListener('input', function () {
    var v = Math.max(0, Math.min(100, Number(vol.value) || 0)) / 100;
    state.volume = v;
    try { if (master) master.gain.value = v; } catch (e) {}
    saveState();
    stateUI();
  });
  try {
    var rep0 = r.querySelector('[data-piano-act="repeat"]');
    if (rep0) rep0.setAttribute('aria-pressed', String(!!state.loop));
  } catch (e) {}
  try {
    if (!resizeBound) {
      window.addEventListener('resize', function () { resizeStage(); });
      resizeBound = true;
    }
  } catch (e) {}
  try {
    if (window.GroupP && GroupP.musicStop) {
      var origStop = GroupP.musicStop;
      if (!GroupP.__pianoWrapped) {
        GroupP.musicStop = function () { try { if (origStop) origStop.apply(window.GroupP, arguments); } catch (e) {} pause(); };
        GroupP.__pianoWrapped = true;
      }
    }
  } catch (e) {}
  stateUI();
  return true;
}
try {
  window.addEventListener('storage', function (e) {
    if (e && e.key === KEY) {
      state = readState();
      try { if (master) master.gain.value = state.volume; } catch (err) {}
      stateUI();
    }
  });
} catch (e) {}

window.GroupPiano = {
  MARKER: MARKER, version: 1, KEY: KEY,
  excerpt: excerpt, getState: getState, getTracks: getTracks, setTracks: setTracks, resetTracks: resetTracks,
  bind: bind, toggle: toggle, stop: stop, play: start, pause: pause,
  next: function () { move(1); }, prev: function () { move(-1); },
  select: select, playCustom: playCustom,
  openNow: openNow, closeNow: closeNow, isNowOpen: isNowOpen,
  setDuet: setDuet, isDuet: isDuet,
  addSeatRider: addSeatRider, removeSeatRider: removeSeatRider,
  _test: {
    applyFixes: applyFixes, midiToKey: midiToKeyNode, keyToMidi: keyNodeToMidi,
    setPaths: function (g, d) { if (g) glbUrl = g; if (d) decoderPath = d; glbPromise = null; },
    noteToMidi: noteToMidi, parseMel: parseMel, srgbToLinear: srgbToLinear,
    /* 仅供冒烟测试：返回载入的模型与舞台对象（键投影、圆盘角度） */
    getModel: function () { return (stage && stage.group) ? stage.group : null; },
    getStage: function () {
      if (!stage) return null;
      return { renderer: stage.renderer, scene: stage.scene, camera: stage.camera, disc: discNode, keyNodes: keyNodes, petSprite: petSprite };
    }
  }
};
})();
