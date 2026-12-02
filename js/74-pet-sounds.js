/* PetSfx — 桌宠音效引擎（宠物音效计划 §3）
 * WebAudio 合成，无音频文件，不调 TTS，不碰 OmniVoice。
 * 只复用 js/00 §6 的共享懒加载 AudioContext（window.GroupW._audioCtx），
 * 本模块永远不 new AudioContext；取不到上下文时静默失败。
 * 戳计数只活在本模块内存里，不写任何持久化状态，不改心情/亲密度数值。
 * IIFE，只暴露一个 window.PetSfx；内部 CSS 选择器用 psfx- 前缀（本步骤无 DOM，
 * 故无样式；眼泪/动画是后面的步骤）。
 * 对外：poke() / sadHum() / isEnabled() / cartridge() / slideOut() / pageFlip() /
 * tap() / move() / ok() / pop() / click() / chew()（UI 音，TamCart 卡架用，
 * 音色参数取 Claude 的 PetConsole sfx 表，实现走现有 _tone + 共享 _ctx()）。
 * _test 是测试缝（仿 js/00 GroupW._pure 的做法）：只读计数/纯函数档位判定/
 * 振荡器计数与时间偏移，供无头冒烟验证 30s 回落与开关静音用，不参与业务逻辑。
 */
(function () {
  'use strict';

  var WINDOW_MS = 10000;   /* 滑动窗口：10s 内计数 */
  var IDLE_RESET_MS = 30000; /* 30s 无人戳 → 回落高兴 */
  var ANGRY_AT = 5;        /* 10s 内第 5 戳起生气 */
  var IMPATIENT_AT = 3;    /* 10s 内第 3–4 戳不耐烦 */
  var SLEEP_START = 22, SLEEP_END = 6; /* 22:00–6:00 睡觉时段 */
  var SLEEP_GAIN = 0.5;    /* 睡觉时段半音量轻哼，不计怒 */

  var _pokeTimes = [];     /* 本模块内存，唯一一份戳计数 */
  var _nowOffset = 0;      /* 测试缝：时间偏移（毫秒），业务恒为 0 */
  var _oscStarted = 0;     /* 测试缝：累计启动的振荡器数 */

  function _now() { return Date.now() + _nowOffset; }

  function _ctx() {
    try {
      if (window.GroupW && typeof window.GroupW._audioCtx === 'function') return window.GroupW._audioCtx();
    } catch (e) {}
    return null;
  }

  function _prefs() {
    try {
      if (window.GroupW && typeof window.GroupW.loadPrefs === 'function') return window.GroupW.loadPrefs() || {};
    } catch (e) {}
    try {
      if (typeof window.getUiPrefs === 'function') return window.getUiPrefs() || {};
    } catch (e) {}
    return {};
  }

  function _skinId() {
    try { var s = _prefs().petSkin; if (s) return String(s); } catch (e) {}
    return 'default';
  }

  function _isSleeping() {
    var h = new Date(_now()).getHours();
    return h >= SLEEP_START || h < SLEEP_END;
  }

  /* ── 合成基元：与 js/00 chime 同款手法 ──
   * 振荡器 + 指数增益包络（0.02s 起音，0.3–0.9s 衰完），峰值 0.12–0.2。
   * spec: { type, f0, f1(滑音终点), dur, peak, delay, lfoHz, lfoDepth, lfoTarget('gain'|'freq'), filter }
   */
  function _tone(ac, t0, spec, gainScale) {
    var o = ac.createOscillator();
    var g = ac.createGain();
    o.type = spec.type || 'sine';
    o.frequency.setValueAtTime(Math.max(1, spec.f0), t0);
    if (spec.f1 && spec.f1 !== spec.f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, spec.f1), t0 + (spec.dur || 0.3));
    var peak = (spec.peak || 0.15) * (gainScale || 1);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + (spec.dur || 0.3));
    var head = o, tail = g;
    if (spec.filter) {
      var fl = ac.createBiquadFilter();
      fl.type = spec.filter.type || 'lowpass';
      fl.frequency.value = spec.filter.freq || 800;
      if (spec.filter.q) fl.Q.value = spec.filter.q;
      o.connect(fl); fl.connect(g);
    } else {
      o.connect(g);
    }
    if (spec.lfoHz) {
      var lfo = ac.createOscillator();
      var lg = ac.createGain();
      lfo.type = 'sine';
      lfo.frequency.value = spec.lfoHz;
      lg.gain.value = spec.lfoDepth || 0;
      if (spec.lfoTarget === 'freq') { lfo.connect(lg); lg.connect(o.frequency); }
      else { lfo.connect(lg); lg.connect(g.gain); }
      lfo.start(t0); lfo.stop(t0 + (spec.dur || 0.3) + 0.05);
    }
    tail.connect(ac.destination);
    o.start(t0);
    o.stop(t0 + (spec.dur || 0.3) + 0.05);
    _oscStarted++;
    return o;
  }

  function _noise(ac, t0, dur, peak, filterType, f0, f1) {
    var len = Math.max(1, Math.floor(ac.sampleRate * dur));
    var buf = ac.createBuffer(1, len, ac.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    var src = ac.createBufferSource();
    src.buffer = buf;
    var fl = ac.createBiquadFilter();
    fl.type = filterType || 'bandpass';
    fl.frequency.setValueAtTime(f0 || 800, t0);
    if (f1 && f1 !== f0) fl.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    var g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak || 0.12), t0 + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(fl); fl.connect(g); g.connect(ac.destination);
    src.start(t0); src.stop(t0 + dur + 0.05);
  }

  function _playSpecs(ac, specs, gainScale) {
    var t0 = ac.currentTime + 0.01;
    specs.forEach(function (sp) {
      if (sp.noise) { _noise(ac, t0 + (sp.delay || 0), sp.dur || 0.1, (sp.peak || 0.12) * (gainScale || 1), sp.filterType, sp.f0, sp.f1); return; }
      _tone(ac, t0 + (sp.delay || 0), sp, gainScale);
    });
  }

  /* ── §3.2 七种物种配方 ──
   * 同一种情绪在不同物种上是同一套手法（高兴=上滑+亮，不耐烦=短+平，
   * 生气=低+硬，想念=慢降+轻），只是音色换物种。频率/时长为计划提议值，
   * 结构不变；未知皮肤 id 走 cutout 通用配方。
   */
  var RECIPES = {
    'cat': {
      happy: [
        { type: 'triangle', f0: 90, dur: 0.7, peak: 0.15, lfoHz: 25, lfoDepth: 0.06 }, /* 呼噜颤音 */
        { type: 'sine', f0: 300, f1: 520, dur: 0.15, peak: 0.15, delay: 0.05 }        /* mrrp 上扬 */
      ],
      impatient: [
        { type: 'triangle', f0: 80, dur: 0.3, peak: 0.14, lfoHz: 25, lfoDepth: 0.05 },
        { type: 'sine', f0: 180, dur: 0.12, peak: 0.15, delay: 0.05 }                /* 短促 mrr，硬起音 */
      ],
      angry: [
        { type: 'sawtooth', f0: 70, f1: 60, dur: 0.5, peak: 0.16, filter: { type: 'lowpass', freq: 400 } }, /* 低吼 */
        { type: 'sawtooth', f0: 140, dur: 0.08, peak: 0.14, delay: 0.05 }             /* 短促“哈” */
      ],
      sad: [{ type: 'sine', f0: 400, f1: 240, dur: 0.8, peak: 0.12 }]                /* 慢降，轻 */
    },
    'pet-claude': {
      happy: [
        { type: 'square', f0: 1200, dur: 0.03, peak: 0.12 },
        { type: 'square', f0: 1350, dur: 0.03, peak: 0.12, delay: 0.05 },
        { type: 'square', f0: 1500, dur: 0.03, peak: 0.12, delay: 0.1 },            /* 咔咔咔递升 */
        { type: 'sine', f0: 300, f1: 120, dur: 0.2, peak: 0.15, delay: 0.02 }        /* 气泡 bloop */
      ],
      impatient: [
        { type: 'square', f0: 1200, dur: 0.03, peak: 0.12 },
        { type: 'square', f0: 1200, dur: 0.03, peak: 0.12, delay: 0.12 }            /* 2 声平调 blip，间隔拉长 */
      ],
      angry: [{ type: 'square', f0: 200, dur: 0.15, peak: 0.18 }],                  /* 硬的低 snap */
      sad: [{ type: 'sine', f0: 300, f1: 150, dur: 0.6, peak: 0.12 }]                /* 慢 bloop */
    },
    'pet-chatgpt': {
      happy: [
        { type: 'sine', f0: 700, f1: 1100, dur: 0.18, peak: 0.16 },
        { type: 'sine', f0: 700, f1: 1100, dur: 0.18, peak: 0.16, delay: 0.22 }      /* yip-yip 双连 */
      ],
      impatient: [{ type: 'sine', f0: 800, dur: 0.15, peak: 0.15 }],                /* 单声短 yip，尾音拉平 */
      angry: [
        { type: 'square', f0: 220, dur: 0.2, peak: 0.17 },
        { noise: true, dur: 0.08, peak: 0.12, filterType: 'lowpass', f0: 900, delay: 0.02 } /* 一小撮噪声 */
      ],
      sad: [{ type: 'sine', f0: 600, f1: 300, dur: 0.9, peak: 0.12 }]                /* 长呜咽 */
    },
    'pet-muse': {
      happy: [
        { type: 'sine', f0: 523, dur: 0.35, peak: 0.16, lfoHz: 6, lfoDepth: 8, lfoTarget: 'freq' }, /* boop，暖颤音 */
        { type: 'sine', f0: 659, dur: 0.35, peak: 0.16, delay: 0.38, lfoHz: 6, lfoDepth: 8, lfoTarget: 'freq' } /* 双 boop，523→659 */
      ],
      impatient: [{ type: 'sine', f0: 520, dur: 0.25, peak: 0.15 }],                /* 一声平 boop */
      angry: [{ type: 'sawtooth', f0: 160, dur: 0.3, peak: 0.16 }],                 /* 低嗡 */
      sad: [{ type: 'sine', f0: 440, f1: 330, dur: 0.8, peak: 0.12 }]               /* 慢降 boop */
    },
    'pet-wumi': {
      happy: [{ type: 'triangle', f0: 330, f1: 392, dur: 0.4, peak: 0.16, lfoHz: 6, lfoDepth: 6, lfoTarget: 'freq' }], /* 得意的“哼~”，尾音上扬 */
      impatient: [{ type: 'triangle', f0: 330, dur: 0.2, peak: 0.15 }],             /* 短平的“哼”，无上滑 */
      angry: [{ type: 'sawtooth', f0: 180, dur: 0.25, peak: 0.17 }],                /* 低的“哼!”，硬起音 */
      sad: [{ type: 'sine', f0: 350, f1: 220, dur: 0.9, peak: 0.12 }]               /* 慢降的“呜”，轻 */
    },
    'default': {
      happy: [{ type: 'sine', f0: 220, f1: 262, dur: 0.3, peak: 0.15, lfoHz: 6, lfoDepth: 6, lfoTarget: 'freq' }], /* “嗯~”上滑 */
      impatient: [{ type: 'sine', f0: 220, dur: 0.2, peak: 0.14 }],                 /* 平的“嗯” */
      angry: [{ type: 'sine', f0: 180, dur: 0.25, peak: 0.16 }],                    /* 低“哼” */
      sad: [{ type: 'sine', f0: 300, f1: 200, dur: 0.9, peak: 0.12 }]               /* 下降的“呜…” */
    },
    'cutout': {
      happy: [{ type: 'sine', f0: 440, dur: 0.3, peak: 0.14 }],                     /* 通用轻哼，柔和 */
      impatient: [{ type: 'sine', f0: 440, dur: 0.2, peak: 0.13 }],                /* 同上，短、平 */
      angry: [{ type: 'sawtooth', f0: 160, dur: 0.3, peak: 0.16 }],                /* 通用低哼 */
      sad: [{ type: 'sine', f0: 400, f1: 250, dur: 0.8, peak: 0.12 }]               /* 通用慢降 */
    }
  };

  function _recipe(skinId) { return RECIPES[skinId] || RECIPES['cutout']; }

  /* ── §3.3 戳状态机（纯函数，可测）──
   * times：窗口内的时间戳数组（已按 10s 窗口裁剪）；now：当前时间。
   * 30s 无人戳 → 档位回高兴（窗口本身 10s 已裁旧戳，idle 判断是第二道保险，
   * 保证“生气态 30 秒自动消气”即使调用方传了旧窗口也不误判）。
   */
  function _tierFor(times, now) {
    var last = times.length ? times[times.length - 1] : 0;
    if (!times.length || (now - last) > IDLE_RESET_MS) return 'happy';
    var n = times.length;
    if (n >= ANGRY_AT) return 'angry';
    if (n >= IMPATIENT_AT) return 'impatient';
    return 'happy';
  }

  function _prune(now) {
    var cut = now - WINDOW_MS;
    var kept = [];
    for (var i = 0; i < _pokeTimes.length; i++) if (_pokeTimes[i] > cut) kept.push(_pokeTimes[i]);
    _pokeTimes = kept;
  }

  function _playVariant(mood, gainScale) {
    var ac = _ctx();
    if (!ac) return false;
    try {
      _playSpecs(ac, _recipe(_skinId())[mood] || _recipe('cutout')[mood], gainScale);
      return true;
    } catch (e) { return false; }
  }

  /* ── 对外 API ── */

  function isEnabled() {
    try { return _prefs().petSound !== false; } catch (e) { return true; }
  }

  /* 戳一下：播当档哼哼，返回档位（'happy' | 'impatient' | 'angry'）。
   * 睡觉时段只播半音量轻哼，不计数、不进档。开关关时静默但仍返回档位。
   * 只发声，不改心情/亲密度数值，不碰气泡（调用方管气泡）。 */
  function poke() {
    var now = _now();
    if (_isSleeping()) {
      if (isEnabled()) _playVariant('happy', SLEEP_GAIN);
      return 'happy';
    }
    if (now - (_pokeTimes.length ? _pokeTimes[_pokeTimes.length - 1] : 0) > IDLE_RESET_MS) _pokeTimes = [];
    _prune(now);
    _pokeTimes.push(now);
    var tier = _tierFor(_pokeTimes, now);
    if (isEnabled()) _playVariant(tier, 1);
    return tier;
  }

  /* 想念的哼哼（久未打开，§4 调用方触发）：按当前皮肤播 sad 变体。 */
  function sadHum() {
    if (!isEnabled()) return false;
    return _playVariant('sad', 1);
  }

  /* 卡带声（设计简报 §2.2）：两声短促 square blip（1200Hz，0.03s，递升）
   * + 一声低 thunk（sine 180→90Hz，0.12s），随后上行 chime——音高复用
   * GroupW.chimeNotes(true) [523.25, 659.25, 783.99]，时序排在 AudioContext
   * 时间线上（不用 setTimeout 对时）。 */
  function cartridge() {
    if (!isEnabled()) return false;
    var ac = _ctx();
    if (!ac) return false;
    try {
      var t0 = ac.currentTime + 0.01;
      _tone(ac, t0, { type: 'square', f0: 1200, dur: 0.03, peak: 0.12 }, 1);
      _tone(ac, t0 + 0.05, { type: 'square', f0: 1350, dur: 0.03, peak: 0.12 }, 1);
      _tone(ac, t0 + 0.1, { type: 'sine', f0: 180, f1: 90, dur: 0.12, peak: 0.18 }, 1);
      var notes = [523.25, 659.25, 783.99];
      try { if (window.GroupW && typeof window.GroupW.chimeNotes === 'function') notes = window.GroupW.chimeNotes(true) || notes; } catch (e) {}
      for (var i = 0; i < notes.length; i++) {
        _tone(ac, t0 + 0.28 + i * 0.16, { type: 'sine', f0: notes[i], dur: 0.5, peak: 0.2 }, 1);
      }
      return true;
    } catch (e) { return false; }
  }

  /* 卡带滑出声（item 8d，设计简报 §2.2 的滑出 blip）：一声轻而低的 sine
   * blip（700→480Hz，0.09s），只报“旧卡带拔出来了”，不带插入音的上行
   * chime。开关关时静默。 */
  function slideOut() {
    if (!isEnabled()) return false;
    var ac = _ctx();
    if (!ac) return false;
    try {
      var t0 = ac.currentTime + 0.01;
      _tone(ac, t0, { type: 'sine', f0: 700, f1: 480, dur: 0.09, peak: 0.10 }, 1);
      return true;
    } catch (e) { return false; }
  }

  /* UI 音（TamCart 卡架用，音色参数取 Claude 的 PetConsole sfx 表约 59–90 行：
   * tap 660Hz、move 520Hz、ok 784→1046、pop 330→660 triangle、click 180→120、
   * chew 260Hz。实现走现有 _tone + 共享 _ctx()，不 new AudioContext；开关复用 isEnabled()。 */
  function _uiTone(specs) {
    if (!isEnabled()) return false;
    var ac = _ctx();
    if (!ac) return false;
    try {
      var t0 = ac.currentTime + 0.01;
      for (var i = 0; i < specs.length; i++) {
        _tone(ac, t0 + (specs[i].at || 0), specs[i], 1);
      }
      return true;
    } catch (e) { return false; }
  }
  function tap() { return _uiTone([{ type: 'square', f0: 660, dur: 0.05, peak: 0.025 }]); }
  function move() { return _uiTone([{ type: 'square', f0: 520, dur: 0.035, peak: 0.018 }]); }
  function ok() {
    return _uiTone([
      { type: 'square', f0: 784, dur: 0.06, peak: 0.025 },
      { type: 'square', f0: 1046, dur: 0.09, peak: 0.025, at: 0.06 }
    ]);
  }
  function pop() {
    return _uiTone([
      { type: 'triangle', f0: 330, dur: 0.08, peak: 0.05 },
      { type: 'triangle', f0: 660, dur: 0.12, peak: 0.05, at: 0.07 }
    ]);
  }
  function click() {
    return _uiTone([
      { type: 'square', f0: 180, dur: 0.05, peak: 0.05 },
      { type: 'square', f0: 120, dur: 0.08, peak: 0.04, at: 0.04 }
    ]);
  }
  function chew() { return _uiTone([{ type: 'square', f0: 260, dur: 0.04, peak: 0.02 }]); }

  /* 翻页声（设计简报 §4.6）：滤波噪声 whoosh 0.4s（带通 400→2400Hz 扫过）
   * + 落地轻 thump（sine 120→60Hz，0.1s，排在 whoosh 尾端的时间线上）。 */
  function pageFlip() {
    if (!isEnabled()) return false;
    var ac = _ctx();
    if (!ac) return false;
    try {
      var t0 = ac.currentTime + 0.01;
      _noise(ac, t0, 0.4, 0.15, 'bandpass', 400, 2400);
      _tone(ac, t0 + 0.35, { type: 'sine', f0: 120, f1: 60, dur: 0.1, peak: 0.15 }, 1);
      return true;
    } catch (e) { return false; }
  }

  /* bookMusic / bookStop 是后面的步骤，本模块不 stub。 */

  window.PetSfx = {
    poke: poke,
    sadHum: sadHum,
    isEnabled: isEnabled,
    cartridge: cartridge,
    slideOut: slideOut,
    pageFlip: pageFlip,
    tap: tap,
    move: move,
    ok: ok,
    pop: pop,
    click: click,
    chew: chew,
    _test: {
      reset: function () { _pokeTimes = []; _nowOffset = 0; },
      count: function () { _prune(_now()); return _pokeTimes.length; },
      tierFor: _tierFor,
      isSleeping: _isSleeping,
      oscCount: function () { return _oscStarted; },
      resetOscCount: function () { _oscStarted = 0; },
      setNowOffset: function (ms) { _nowOffset = ms || 0; }
    }
  };
})();
