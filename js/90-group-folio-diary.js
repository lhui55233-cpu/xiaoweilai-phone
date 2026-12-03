/* GROUP-FOLIO-DIARY · 册子式日记本（移植自册子式日记本演示 ce-zi-shi-ri-ji-ben-yan-shi）
   样子借演示（frost 封面 / 透明袋口袋 / paper-flipbook 翻书 / 白雾 / 点页翻页），
   代码全部按移植重写；演示里的示例内容（人名、会议票、拍立得地名等）
   全是虚构，一条都不迁移——这里只读真数据（collectEntries 给什么就显示什么）。
   数据层一字不动：cike_cache_v1、ck_diary_meta_v1、ck_diary_shelf_v1、ck_diary_settings、
   phone_wechat_store_v2，以及 diaryShelfCollect / diaryEntries / paginate 都在 js/00，
   本文件只负责表现，通过 mount(opts) 的适配器回调拿数据、写手写条目、触发生成。
   新要求（2026-12-03 未来亲口）：不预设任何日记；只留一篇说明，看完就消失
   （标记 ck_diary_folio_intro_v1）；API 接入前口袋无纸片、书里除说明外是空的。
   根因说明：演示把 GLT 引擎以顶层 `const GLT` 内联，window.GLT 恒为 undefined，
   演示自己的 window.GLT 守卫永远为假，引擎从未初始化、一直走 CSS 兜底。
   本移植不叠补丁：vendor/paper-flipbook-glturn.js 末尾加一行 window.GLT = GLT 导出，
   引擎本体原样；这里按 window.GLT 是否可用决定走 GLT 还是 CSS strip 兜底。 */
(function () {
  'use strict';
  var VERSION = '20261203-folio-diary';
  var INTRO_KEY = 'ck_diary_folio_intro_v1';
  var VENDOR_SRC = 'vendor/paper-flipbook-glturn.js?v=' + VERSION;
  var EMPTY_COPY = '书架还是空的，去此刻 app 写一篇日记，再回来这里读吧。';
  var CHARS_PER_PAGE = 120; // 与 js/00 的 paginate(text,120) 同规则

  var reducedMotion = false;
  var finePointer = false;
  try {
    reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    finePointer = !!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches);
  } catch (e) { /* matchMedia 不可用时按默认动效 */ }

  /* ---------- 小工具 ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function sineEase(t) { return 0.5 * (1 - Math.cos(Math.PI * t)); }
  function $(root, sel) { return root.querySelector(sel); }
  function $all(root, sel) { return Array.prototype.slice.call(root.querySelectorAll(sel)); }
  /* 分页：与 js/00 paginate(text,120) 同规则——120 字后遇句号分页，无句号的长句 180 字硬切 */
  function chunkText(text) {
    var pages = [''], pg = 0, cnt = 0;
    String(text || '').split('').forEach(function (c) {
      if (cnt >= CHARS_PER_PAGE && (c === '。' || cnt >= CHARS_PER_PAGE + 60)) { pg++; pages[pg] = ''; cnt = 0; }
      pages[pg] = (pages[pg] || '') + c; cnt++;
    });
    return pages.filter(function (p) { return p.length > 0; });
  }
  function firstLine(text, n) {
    var t = String(text || '').replace(/\s+/g, ' ').trim();
    if (t.length <= n) return t;
    return t.slice(0, n) + '…';
  }
  function introDismissed() {
    try { return window.localStorage.getItem(INTRO_KEY) === '1'; } catch (e) { return false; }
  }
  function markIntroDismissed() {
    try { window.localStorage.setItem(INTRO_KEY, '1'); } catch (e) { /* 标记写不进也不阻塞阅读 */ }
  }

  /* ---------- 音效：WebAudio 合成，无音频文件；开关走 diaryFolioSound（默认开） ---------- */
  var soundOn = true, audioCtx = null, noiseBuf = null;
  function readSoundPref() {
    try {
      if (window.getUiPrefs) { var p = window.getUiPrefs(); soundOn = !p || p.diaryFolioSound !== false; }
    } catch (e) { soundOn = true; }
    return soundOn;
  }
  function writeSoundPref(on) {
    soundOn = !!on;
    try { if (window.setUiPrefs) window.setUiPrefs({ diaryFolioSound: soundOn }); } catch (e) { /* 偏好写不进也不阻塞 */ }
  }
  function audio() {
    if (!soundOn) return null;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      if (!noiseBuf) {
        noiseBuf = audioCtx.createBuffer(1, audioCtx.sampleRate * 0.5, audioCtx.sampleRate);
        var d = noiseBuf.getChannelData(0);
        for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      return audioCtx;
    } catch (e) { return null; }
  }
  function sfx(kind) {
    var ctx = audio(); if (!ctx) return;
    var t = ctx.currentTime;
    function noise(dur, fFrom, fTo, gain, type) {
      var src = ctx.createBufferSource(); src.buffer = noiseBuf;
      src.playbackRate.value = 0.9 + Math.random() * 0.2;
      var flt = ctx.createBiquadFilter(); flt.type = type || 'bandpass'; flt.Q.value = 0.9;
      flt.frequency.setValueAtTime(fFrom, t); flt.frequency.exponentialRampToValueAtTime(Math.max(60, fTo), t + dur);
      var g = ctx.createGain();
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      src.connect(flt); flt.connect(g); g.connect(ctx.destination);
      src.start(t); src.stop(t + dur + 0.05);
    }
    function blip(freq, dur, gain) {
      var o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = freq;
      var g = ctx.createGain();
      g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
    }
    if (kind === 'turn') { noise(0.34, 2600, 700, 0.05); }
    else if (kind === 'pick') { noise(0.09, 3400, 1800, 0.035); blip(1250, 0.06, 0.012); }
    else if (kind === 'back') { noise(0.12, 900, 300, 0.045, 'lowpass'); blip(320, 0.09, 0.02); }
    else if (kind === 'flip') { noise(0.2, 2000, 900, 0.04); }
    else { noise(0.06, 3000, 2000, 0.025); }
  }

  /* ---------- GLT 懒加载：首次打开日记时才拉 vendor；无 WebGL2 就不拉，直接走 CSS 兜底 ---------- */
  var gltState = 'idle'; // idle | loading | ready | failed | unsupported
  var gltWaiters = [];
  function webgl2Available() {
    try {
      var c = document.createElement('canvas');
      return !!(c.getContext && c.getContext('webgl2'));
    } catch (e) { return false; }
  }
  function ensureGLT(cb) {
    if (window.GLT) { gltState = 'ready'; if (cb) cb(true); return; }
    if (gltState === 'ready') { if (cb) cb(true); return; }
    if (gltState === 'failed' || gltState === 'unsupported') { if (cb) cb(false); return; }
    if (cb) gltWaiters.push(cb);
    if (gltState === 'loading') return;
    if (!webgl2Available()) {
      gltState = 'unsupported';
      flushGLT(false);
      return;
    }
    gltState = 'loading';
    var sc = document.createElement('script');
    sc.src = VENDOR_SRC;
    sc.async = true;
    var done = false;
    var timer = setTimeout(function () { if (!done) { done = true; gltState = 'failed'; flushGLT(false); } }, 5000);
    sc.onload = function () {
      if (done) return; done = true; clearTimeout(timer);
      gltState = window.GLT ? 'ready' : 'failed';
      flushGLT(!!window.GLT);
    };
    sc.onerror = function () {
      if (done) return; done = true; clearTimeout(timer);
      gltState = 'failed'; flushGLT(false);
    };
    document.head.appendChild(sc);
  }
  function flushGLT(ok) {
    var ws = gltWaiters; gltWaiters = [];
    ws.forEach(function (cb) { try { cb(ok); } catch (e) { /* 回调异常不阻塞 */ } });
  }

  /* ---------- 视图骨架 ---------- */
  function rootHTML(opts) {
    var writeRow = '';
    if (!opts.readOnly) writeRow += '<button type="button" class="folio-btn" data-folio-action="write">写一篇</button>';
    if (opts.canGenerate) writeRow += '<button type="button" class="folio-btn" data-folio-action="generate">' + esc(opts.generateLabel || '生成今日日记') + '</button>';
    if (opts.showCollage) writeRow += '<button type="button" class="folio-btn" data-folio-action="collage">拼贴日记</button>';
    return ''
      + (opts.statusLineHTML ? '<div class="folio-status">' + opts.statusLineHTML + '</div>' : '')
      + '<section class="folio-view folio-view-cover folio-active" data-folio-view="cover">'
      +   '<div class="folio-cover-stack">'
      +     '<div class="folio-page folio-frontispiece folio-cover-under" aria-hidden="true">'
      +       '<div class="folio-nameplate"><div class="folio-np-title">纸 间 日 记</div><div class="folio-np-sub">DIARY FOLIO</div></div>'
      +       '<div class="folio-seal">日记</div>'
      +     '</div>'
      +     '<div class="folio-book-cover" data-folio-cover-bg role="button" tabindex="0" aria-label="进入册子">'
      +       '<div class="folio-cover-top">DIARY · FOLIO</div>'
      +       '<div class="folio-cover-bottom"><div class="folio-cover-frost-title"><span class="folio-cft-rule"></span>纸间日记 — Folio</div></div>'
      +     '</div>'
      +   '</div>'
      + '</section>'
      + '<section class="folio-view folio-view-book" data-folio-view="book">'
      +   '<div class="folio-case"><div class="folio-spread">'
      +     '<div class="folio-page folio-frontispiece"><div class="folio-fp-vname">日记帖</div>'
      +       '<div class="folio-nameplate"><div class="folio-np-title">纸 间 日 记</div><div class="folio-np-sub">DIARY FOLIO</div></div>'
      +       '<div class="folio-seal">日记</div></div>'
      +     '<div class="folio-page folio-pocket-page">'
      +       '<div class="folio-pocket-head"><h2>透明袋</h2><span data-folio-pocket-count></span></div>'
      +       '<div class="folio-pocket" data-folio-pocket></div>'
      +       '<p class="folio-pocket-hint">点任意一张，把它抽出来看 · 拖动可换位置</p>'
      +       (writeRow ? '<div class="folio-write-row">' + writeRow + '</div>' : '')
      +     '</div>'
      +   '</div></div>'
      +   '<div class="folio-bar"><div class="folio-bar-right">'
      +     '<button type="button" class="folio-bar-btn" data-folio-action="close">合上</button>'
      +     '<button type="button" class="folio-bar-btn" data-folio-action="contents">目录</button>'
      +     '<button type="button" class="folio-bar-btn" data-folio-action="open-diary">打开日记</button>'
      +     '<button type="button" class="folio-bar-btn" data-folio-action="text">纯文字版</button>'
      +     '<button type="button" class="folio-bar-btn" data-folio-action="sound"></button>'
      +   '</div></div>'
      + '</section>'
      + '<section class="folio-view folio-view-diary" data-folio-view="diary">'
      +   '<div class="folio-diary-wrap"><div class="folio-paper-stage">'
      +     '<div class="folio-dbook" data-folio-book>'
      +       '<div class="folio-dblock" data-folio-block></div>'
      +       '<div class="folio-dstk folio-dstk-l" data-folio-stkl></div>'
      +       '<div class="folio-dstk folio-dstk-r" data-folio-stkr></div>'
      +       '<div class="folio-dcast" data-folio-cast></div>'
      +     '</div></div>'
      +     '<div class="folio-diary-controls"><div class="folio-controls">'
      +       '<button type="button" class="folio-btn" data-folio-action="flip-leaf">翻 面</button>'
      +       (opts.saveToLetterbox && !opts.readOnly ? '<button type="button" class="folio-btn" data-folio-action="save-letter">存入信件箱</button>' : '')
      +       '<button type="button" class="folio-btn" data-folio-action="back-to-book">放回袋中</button>'
      +     '</div><div class="folio-pager"><span class="folio-count" data-folio-count></span></div>'
      +     '<p class="folio-turn-hint">轻点页面翻页 · 左侧回翻，右侧前翻</p>'
      +     '<button type="button" class="folio-btn folio-dismiss" data-folio-action="dismiss-intro" hidden>我知道了</button>'
      +   '</div></div>'
      +   '<div class="folio-diary-empty" data-folio-diary-empty hidden><p>' + EMPTY_COPY + '</p>'
      +     '<button type="button" class="folio-btn" data-folio-action="back-to-book">放回袋中</button></div>'
      + '</section>'
      + '<section class="folio-view folio-view-item" data-folio-view="item">'
      +   '<div class="folio-item-wrap"><div class="folio-item-info">'
      +     '<div class="folio-item-idx" data-folio-item-idx></div>'
      +     '<h2 data-folio-item-title></h2><div class="folio-item-cn" data-folio-item-cn></div>'
      +     '<p class="folio-item-lede" data-folio-item-lede></p>'
      +     '<dl class="folio-meta" data-folio-item-meta></dl></div>'
      +     '<div class="folio-item-stage" data-folio-item-stage></div>'
      +     '<div class="folio-item-controls"><div class="folio-item-pager">'
      +       '<span class="folio-count" data-folio-item-count></span>'
      +       '<span class="folio-turn-hint">点小物本身，翻到背面看</span></div>'
      +       '<button type="button" class="folio-btn" data-folio-action="flip-item">翻 面</button>'
      +       '<button type="button" class="folio-btn" data-folio-action="open-entry">打开日记</button>'
      +       '<button type="button" class="folio-btn" data-folio-action="back-to-book">放回袋中</button>'
      +     '</div></div>'
      + '</section>'
      + '<section class="folio-view folio-view-text" data-folio-view="text">'
      +   '<div class="folio-textview" data-folio-textview></div>'
      + '</section>'
      + '<div class="folio-contents" data-folio-contents hidden><div class="folio-contents-head"><span>目 录 · 点条目直达</span>'
      +   '<button type="button" class="folio-btn" data-folio-action="contents-close">✕</button></div>'
      +   '<div data-folio-contents-list></div></div>'
      + '<div class="folio-editor" data-folio-editor hidden>'
      +   '<div class="folio-editor-title">写一篇日记</div>'
      +   '<label class="folio-editor-row">日期 <input type="text" data-folio-field="date"></label>'
      +   '<label class="folio-editor-row">天气 <input type="text" data-folio-field="weather" placeholder="晴 / 雨 / 阴"></label>'
      +   '<label class="folio-editor-row">心情词 <input type="text" data-folio-field="mood" maxlength="10" placeholder="≤10 字，可空"></label>'
      +   '<textarea data-folio-field="text" placeholder="写下来，合上就放回书架了…"></textarea>'
      +   '<div class="folio-editor-err" data-folio-err hidden></div>'
      +   '<div class="folio-editor-btns"><button type="button" class="folio-btn" data-folio-action="save-hand">放回书架</button>'
      +   '<button type="button" class="folio-btn" data-folio-action="cancel-hand">不写了</button></div></div>'
      + '<div class="folio-gen" data-folio-gen hidden><div class="folio-gen-card">'
      +   '<div class="folio-gen-loading"><span class="folio-spin"></span>正在书写今日日记…</div>'
      +   '<div class="folio-gen-error" data-folio-gen-err hidden></div>'
      +   '<div class="folio-gen-btns" data-folio-gen-btns hidden><button type="button" class="folio-btn" data-folio-action="generate-retry">重试</button>'
      +   '<button type="button" class="folio-btn" data-folio-action="generate-cancel">先不写了</button></div>'
      + '</div></div>'
      + '<div class="folio-fog" data-folio-fog aria-hidden="true"></div>'
      + '<div class="folio-pocket-tip" data-folio-tip aria-hidden="true"></div>';
  }

  /* ---------- 叶面 HTML（说明叶 / 日记叶） ---------- */
  function introFrontHTML() {
    return '<div class="folio-dsheet-intro">'
      + '<div class="folio-intro-label">说 明 · 只出现一次</div>'
      + '<h3 class="folio-intro-title">这本日记是干什么的</h3><div class="folio-intro-rule"></div>'
      + '<p>这里以后会放阿悟写的日记。</p>'
      + '<p>接上 API 之后，阿悟会把写好的日记一篇一篇放进这本册子，口袋里的纸片就是它们。</p>'
      + '<p>现在还没有接上，所以这里是空的——等接上了，第一篇就会出现在这里。</p>'
      + '<p>点页面可以翻页；口袋里的纸片可以抽出来看，也可以拖动换位置。</p>'
      + '<p class="folio-intro-note">读完这页，点下面的「我知道了」，它就收起来了。</p>'
      + '<button type="button" class="folio-btn folio-intro-btn" data-folio-action="dismiss-intro">我知道了</button>'
      + '</div>';
  }
  function introBackHTML() {
    return '<div class="folio-back-note"><div class="folio-back-label">写 给 自 己 的 话</div>'
      + '<div class="folio-hand">这页说明只出现一次。</div>'
      + '<div class="folio-hand-date">看完点「我知道了」，它就收起来了，以后再打开也不会再出现。</div></div>';
  }
  function entryFrontHTML(e, chunk, k, n) {
    var dateLine = '<span>' + esc(e.date || '未标注日期') + '</span><span>' + esc(e.weather || '') + '</span>';
    var paras = String(chunk || '').split('\n').filter(function (p) { return p.trim().length > 0; });
    if (!paras.length) paras = [chunk || ''];
    var body = paras.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('');
    return '<div class="folio-f-date">' + dateLine + '</div>'
      + '<div class="folio-f-rule"></div>'
      + '<div class="folio-f-body">' + body + '</div>'
      + '<div class="folio-f-foot"><span>纸间日记</span><span>' + (k + 1) + ' / ' + n + '</span><span class="folio-f-seal">日记</span></div>';
  }
  function entryBackHTML(e) {
    if (e.kind === 'hand' && e.mood) {
      return '<div class="folio-back-note"><div class="folio-back-label">心 情</div>'
        + '<div class="folio-hand">' + esc(e.mood) + '</div>'
        + '<div class="folio-hand-date">' + esc(e.date || '') + ' · 写于页背</div></div>';
    }
    var stamp = (e.date && e.date !== '未标注日期' ? e.date : '未标注日期') + (e.weather ? ' · ' + e.weather : '');
    return '<div class="folio-back-note"><div class="folio-back-label">写 于 页 背</div>'
      + '<div class="folio-hand">' + esc(stamp) + '</div>'
      + '<div class="folio-hand-date">' + esc(e.date || '') + ' · 写于页背</div></div>';
  }

  /* ---------- 白雾过渡（只用于口袋小物详情；日记详情不用） ---------- */
  function fogSwap(inst, mid, total) {
    if (inst.fogBusy) return;
    if (reducedMotion) { mid(); return; }
    inst.fogBusy = true;
    var fog = inst.fog, half = Math.round(total / 2);
    fog.style.transition = 'opacity ' + half + 'ms ease';
    fog.style.opacity = '0.96';
    setTimeout(function () {
      mid();
      fog.style.opacity = '0';
      setTimeout(function () { inst.fogBusy = false; }, half);
    }, half);
  }

  /* ---------- 光标跟随倾斜 + 柔光（仅细指针，reduced-motion 下禁用） ---------- */
  function attachTilt(el, base) {
    if (!el || el.dataset.folioTiltOn || !finePointer || reducedMotion) return;
    el.dataset.folioTiltOn = '1';
    var glare = document.createElement('span');
    glare.className = 'folio-glare'; glare.setAttribute('aria-hidden', 'true');
    el.appendChild(glare);
    var varMode = el.classList.contains('folio-slip');
    el.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse' || e.buttons !== 0) return;
      if (el.classList.contains('folio-dragging')) return;
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      var rx = ((0.5 - py) * 18).toFixed(2), ry = ((px - 0.5) * 18).toFixed(2);
      el.style.setProperty('--folio-gx', (px * 100) + '%');
      el.style.setProperty('--folio-gy', (py * 100) + '%');
      glare.style.opacity = '0.26';
      if (varMode) {
        el.style.setProperty('--folio-trx', rx + 'deg');
        el.style.setProperty('--folio-try', ry + 'deg');
      } else {
        el.style.transition = 'transform .12s ease-out';
        el.style.transform = (base || '') + ' perspective(820px) rotateX(' + rx + 'deg) rotateY(' + ry + 'deg)';
      }
    });
    el.addEventListener('pointerleave', function () {
      glare.style.opacity = '0';
      if (varMode) {
        el.style.setProperty('--folio-trx', '0deg');
        el.style.setProperty('--folio-try', '0deg');
      } else {
        el.style.transition = 'transform .4s cubic-bezier(.2,.8,.25,1)';
        el.style.transform = base || '';
        setTimeout(function () { el.style.transition = ''; el.style.transform = ''; }, 420);
      }
    });
  }

  /* ================= 单次挂载实例 ================= */
  function createFolio(container, opts) {
    var root = document.createElement('div');
    root.className = 'folio-root';
    root.innerHTML = rootHTML(opts);
    container.innerHTML = '';
    container.appendChild(root);

    var inst = {
      root: root, opts: opts, container: container,
      view: 'cover', entries: [], leaves: [], cur: 0,
      busy: false, queue: 0, flipped: false, fogBusy: false,
      itemIdx: -1, itemFlipped: false, coverBusy: false, genBusy: false,
      gltInited: false, gltReady: false,
      DS: { spread: false, pw: 408, k: 408 / 594, cur: 0, leaves: [], busy: false, queue: 0 },
      dSheets: [], dPool: document.createElement('div'),
      fog: $(root, '[data-folio-fog]'), tip: $(root, '[data-folio-tip]'),
      book: $(root, '[data-folio-book]'),
    };
    var DS = inst.DS;

    /* ----- 数据：重读真条目，重建叶与纸片 ----- */
    function collect() {
      var list = [];
      try { list = (opts.collectEntries ? opts.collectEntries() : []) || []; } catch (e) { list = []; }
      inst.entries = list.filter(function (e) { return e && typeof e.text === 'string'; });
      return inst.entries;
    }
    function readableEntries() {
      return inst.entries.filter(function (e) { return String(e.text || '').trim().length > 0; });
    }
    function buildLeaves() {
      var leaves = [];
      if (!introDismissed()) {
        leaves.push({ kind: 'intro', front: introFrontHTML(), back: introBackHTML() });
      }
      readableEntries().forEach(function (e) {
        var chunks = chunkText(e.text);
        chunks.forEach(function (ch, i) {
          leaves.push({ kind: 'entry', entry: e, chunkIndex: i, totalChunks: chunks.length, text: ch, front: entryFrontHTML(e, ch, i, chunks.length), back: entryBackHTML(e) });
        });
      });
      inst.leaves = leaves;
      inst.cur = clamp(inst.cur, 0, Math.max(0, leaves.length - 1));
      DS.cur = inst.cur;
      return leaves;
    }
    function leafIndexOfEntry(e) {
      for (var i = 0; i < inst.leaves.length; i++) {
        if (inst.leaves[i].kind === 'entry' && inst.leaves[i].entry === e) return i;
      }
      return -1;
    }

    /* ----- 视图切换 ----- */
    function show(view) {
      inst.view = view;
      $all(root, '.folio-view').forEach(function (v) { v.classList.toggle('folio-active', v.getAttribute('data-folio-view') === view); });
      var active = $(root, '.folio-view-' + view);
      if (active) active.scrollTop = 0;
    }

    /* ----- 封面 ----- */
    function applyCoverBg() {
      var cover = $(root, '[data-folio-cover-bg]');
      if (!cover) return;
      var st = {};
      try { st = (opts.getSettings ? opts.getSettings() : {}) || {}; } catch (e) { st = {}; }
      if (st.coverImg) {
        cover.style.backgroundImage = 'url(' + JSON.stringify(st.coverImg) + ')';
        cover.style.backgroundSize = 'cover';
        cover.style.backgroundPosition = 'center';
        cover.classList.add('folio-has-img');
      } else if (st.coverColor) {
        cover.style.backgroundImage = '';
        cover.style.background = st.coverColor;
        cover.classList.remove('folio-has-img');
      } else {
        cover.style.backgroundImage = '';
        cover.style.background = '';
        cover.classList.remove('folio-has-img');
      }
    }
    function openFolio() {
      if (inst.coverBusy) return;
      sfx('turn');
      if (reducedMotion) { show('book'); return; }
      inst.coverBusy = true;
      var c = $(root, '.folio-book-cover');
      c.classList.add('folio-opening');
      setTimeout(function () { show('book'); c.classList.remove('folio-opening'); inst.coverBusy = false; }, 690);
    }
    function closeFolio() {
      if (inst.coverBusy) return;
      sfx('back');
      show('cover');
      if (reducedMotion) return;
      var c = $(root, '.folio-book-cover');
      c.classList.add('folio-pre-close');
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        c.classList.remove('folio-pre-close');
        setTimeout(function () { c.classList.remove('folio-pre-close'); }, 720);
      }); });
    }

    /* ----- 口袋纸片 ----- */
    var SLIP_ROTS = [-1.4, 3.1, -2.6, 0.8, 5];
    function buildPocket() {
      var pocket = $(root, '[data-folio-pocket]');
      pocket.innerHTML = '';
      var slips = readableEntries().slice(0, 5);
      var countEl = $(root, '[data-folio-pocket-count]');
      if (countEl) countEl.textContent = slips.length ? slips.length + ' 件小物 · 叠着放' : '口袋还是空的';
      if (!slips.length) {
        var empty = document.createElement('div');
        empty.className = 'folio-pocket-empty';
        empty.textContent = EMPTY_COPY;
        pocket.appendChild(empty);
        return;
      }
      slips.forEach(function (e, si) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'folio-slip folio-slip-pos-' + si;
        b.style.setProperty('--folio-rot', SLIP_ROTS[si % SLIP_ROTS.length] + 'deg');
        var moodTag = (e.kind === 'hand' && e.mood) ? '<span class="folio-slip-tag">' + esc(e.mood) + '</span>' : '';
        b.innerHTML = '<span class="folio-slip-date">' + esc(e.date || '未标注日期') + (e.weather ? ' · ' + esc(e.weather) : '') + '</span>'
          + '<span class="folio-slip-title">' + esc(firstLine(e.text, 14)) + '</span>'
          + '<span class="folio-slip-line">' + esc(firstLine(e.text, 40)) + '</span>' + moodTag;
        b.setAttribute('aria-label', '抽出：' + (e.date || '日记'));
        var entryIdx = inst.entries.indexOf(e);
        var drag = null, lpTimer = null, justDragged = false;
        function startDrag(ev) {
          drag = { x0: ev.clientX, y0: ev.clientY, l0: b.offsetLeft, t0: b.offsetTop, moved: true };
          b.classList.add('folio-dragging'); b.classList.remove('folio-lpress');
          inst.tip.classList.remove('folio-on');
          sfx('pick');
        }
        b.addEventListener('pointerdown', function (e2) {
          drag = { x0: e2.clientX, y0: e2.clientY, l0: b.offsetLeft, t0: b.offsetTop, moved: false };
          try { b.setPointerCapture(e2.pointerId); } catch (err) { /* nicety */ }
          if (e2.pointerType !== 'mouse') {
            lpTimer = setTimeout(function () { b.classList.add('folio-lpress'); startDrag(e2); }, 360);
          }
        });
        b.addEventListener('pointermove', function (e2) {
          if (!drag) return;
          var dx = e2.clientX - drag.x0, dy = e2.clientY - drag.y0;
          if (!drag.moved) {
            if (Math.abs(dx) + Math.abs(dy) < 8) return;
            if (e2.pointerType !== 'mouse' && !b.classList.contains('folio-dragging')) return;
            clearTimeout(lpTimer);
            if (e2.pointerType === 'mouse') startDrag(e2); else drag.moved = true;
          }
          if (!b.classList.contains('folio-dragging')) return;
          var pw = pocket.clientWidth, ph = pocket.clientHeight;
          var nl = Math.max(-b.offsetWidth * 0.35, Math.min(pw - b.offsetWidth * 0.65, drag.l0 + dx));
          var nt = Math.max(-b.offsetHeight * 0.3, Math.min(ph - b.offsetHeight * 0.6, drag.t0 + dy));
          b.style.left = nl + 'px'; b.style.top = nt + 'px';
          if (e2.cancelable) e2.preventDefault();
        });
        function endDrag() {
          clearTimeout(lpTimer);
          if (drag && b.classList.contains('folio-dragging')) {
            justDragged = true;
            setTimeout(function () { justDragged = false; }, 60);
            sfx('back');
          }
          b.classList.remove('folio-dragging'); b.classList.remove('folio-lpress');
          drag = null;
        }
        b.addEventListener('pointerup', endDrag);
        b.addEventListener('pointercancel', endDrag);
        b.addEventListener('click', function () {
          if (justDragged) return;
          inst.tip.classList.remove('folio-on');
          openItem(entryIdx);
        });
        b.addEventListener('pointerenter', function (e2) {
          if (e2.pointerType !== 'mouse') return;
          var rr = root.getBoundingClientRect();
          inst.tip.textContent = e.date || '日记';
          inst.tip.classList.add('folio-on');
          inst.tip.style.left = (e2.clientX - rr.left + 14) + 'px'; inst.tip.style.top = (e2.clientY - rr.top + 18) + 'px';
        });
        b.addEventListener('pointermove', function (e2) {
          if (e2.pointerType !== 'mouse') return;
          var rr2 = root.getBoundingClientRect();
          inst.tip.style.left = (e2.clientX - rr2.left + 14) + 'px'; inst.tip.style.top = (e2.clientY - rr2.top + 18) + 'px';
        });
        b.addEventListener('pointerleave', function () { inst.tip.classList.remove('folio-on'); });
        pocket.appendChild(b);
        attachTilt(b, '');
      });
    }

    /* ----- 日记书：叶面构建 / 布局 / 翻页（GLT 优先，CSS strip 兜底） ----- */
    function buildDiarySheets() {
      inst.dSheets = inst.leaves.map(function (lf) {
        var f = document.createElement('div');
        f.className = 'folio-dsheet';
        f.innerHTML = lf.front;
        var b = document.createElement('div');
        b.className = 'folio-dsheet';
        b.innerHTML = lf.back;
        return { front: f, back: b, leaf: lf };
      });
    }
    function dMakeFace(sheet, cls) {
      var f = document.createElement('div');
      f.className = 'folio-dface ' + cls;
      if (sheet) f.appendChild(sheet);
      return f;
    }
    function dLayout() {
      if (DS.busy) { inst.needRelayout = true; return; } // 翻页进行中不重建叶面（翻完 dSettle 会收尾），否则会打断正在转的叶
      var book = inst.book;
      var stageW = book.parentElement ? book.parentElement.clientWidth : 0;
      if (stageW <= 40) stageW = root.clientWidth || 0;
      if (stageW <= 40) stageW = Math.min(408, (window.innerWidth || 400) - 32);
      var pw = clamp(Math.floor(stageW), 230, 408);
      DS.pw = pw; DS.k = pw / 594;
      book.style.setProperty('--folio-dpw', pw + 'px');
      book.style.setProperty('--folio-dph', Math.round(pw * 846 / 594) + 'px');
      book.style.setProperty('--folio-dk', DS.k);
      inst.dSheets.forEach(function (s) { inst.dPool.appendChild(s.front); inst.dPool.appendChild(s.back); });
      if (window.GLT && window.GLT.ok) window.GLT.endHover(true);
      $all(book, '.folio-dleaf').forEach(function (el) { el.remove(); });
      DS.leaves = [];
      inst.dSheets.forEach(function (s) {
        var lf = document.createElement('div');
        lf.className = 'folio-dleaf';
        lf.appendChild(dMakeFace(s.front, 'front'));
        lf.appendChild(dMakeFace(s.back, 'back'));
        lf._front = s.front; lf._back = s.back;
        book.appendChild(lf);
        DS.leaves.push(lf);
      });
      DS.cur = clamp(inst.cur, 0, Math.max(0, DS.leaves.length - 1));
      inst.cur = DS.cur;
      inst.needRelayout = false;
      if (window.GLT && window.GLT.ok) window.GLT.resize();
      dSettle();
    }
    function dSettle() {
      var n = DS.leaves.length;
      DS.leaves.forEach(function (lf, i) {
        var flipped = i < DS.cur;
        lf.style.transform = 'rotateY(' + (flipped ? -180 : 0) + 'deg)';
        lf.children[0].style.visibility = flipped ? 'hidden' : '';
        lf.children[1].style.visibility = flipped ? '' : 'hidden';
        lf.style.zIndex = flipped ? i + 1 : n - i + 1;
        var near = i >= DS.cur && i <= DS.cur + 1;
        lf.style.visibility = near ? 'visible' : 'hidden';
      });
      var per = Math.max(2.2, DS.pw * 0.0016 * 2);
      var stkL = $(root, '[data-folio-stkl]'), stkR = $(root, '[data-folio-stkr]'), block = $(root, '[data-folio-block]');
      if (stkL) { stkL.style.width = (DS.cur * per) + 'px'; stkL.style.display = DS.cur ? '' : 'none'; }
      if (stkR) { stkR.style.width = ((n - 1 - DS.cur) * per) + 'px'; stkR.style.display = DS.cur < n - 1 ? '' : 'none'; }
      if (block) block.style.width = DS.pw + 'px';
      inst.cur = DS.cur;
      updateDiaryUI();
      if (window.GLT && window.GLT.ok) {
        window.GLT.prefetch([DS.cur, DS.cur - 1, DS.cur + 1, DS.cur + 2]);
        window.GLT.idle();
      }
    }
    function updateDiaryUI() {
      var count = $(root, '[data-folio-count]');
      var n = inst.leaves.length;
      if (count) count.textContent = n ? (DS.cur + 1) + ' / ' + n : '';
      var dismissBtn = $(root, '[data-folio-action="dismiss-intro"]');
      // 说明叶的「我知道了」同时放在叶面里与控制区：叶面里的按钮在 GLT 画布下
      // 仍可点（画布 pointer-events:none），控制区这枚是同一动作的兜底，双保险
      if (dismissBtn) {
        var onIntro = n > 0 && inst.leaves[DS.cur] && inst.leaves[DS.cur].kind === 'intro';
        dismissBtn.hidden = !onIntro;
      }
      var flipBtn = $(root, '[data-folio-action="flip-leaf"]');
      if (flipBtn) flipBtn.textContent = inst.flipped ? '翻回正面' : '翻 面';
      var empty = $(root, '[data-folio-diary-empty]');
      var wrap = $(root, '.folio-diary-wrap');
      if (empty && wrap) {
        empty.hidden = n > 0;
        wrap.style.display = n > 0 ? '' : 'none';
      }
    }
    /* ----- CSS strip turner（无 WebGL2 或 GLT 未就绪时的兜底） ----- */
    var DK = 12;
    function dBuildTurner(lf) {
      var sw = DS.pw / DK;
      var tRoot = document.createElement('div');
      tRoot.className = 'folio-turner';
      tRoot.style.left = '0px'; tRoot.style.zIndex = 1000;
      var parent = tRoot, strips = [];
      for (var k = 0; k < DK; k++) {
        var st = k === 0 ? tRoot : document.createElement('div');
        if (k > 0) { st.className = 'folio-strip'; st.style.left = sw + 'px'; parent.appendChild(st); }
        st.style.width = sw + 'px';
        var ff = document.createElement('div'); ff.className = 'folio-sface front'; ff.style.width = (sw + 0.75) + 'px';
        var fc = document.createElement('div'); fc.className = 'folio-sclip'; fc.style.left = (-k * sw) + 'px';
        fc.appendChild(lf._front.cloneNode(true)); ff.appendChild(fc);
        var fsh = document.createElement('div'); fsh.className = 'folio-sshade'; ff.appendChild(fsh);
        var bf = document.createElement('div'); bf.className = 'folio-sface back'; bf.style.width = (sw + 0.75) + 'px'; bf.style.left = '-0.75px';
        var bc = document.createElement('div'); bc.className = 'folio-sclip'; bc.style.left = (-(DS.pw - (k + 1) * sw)) + 'px';
        bc.appendChild(lf._back.cloneNode(true)); bf.appendChild(bc);
        var bsh = document.createElement('div'); bsh.className = 'folio-sshade'; bf.appendChild(bsh);
        st.appendChild(ff); st.appendChild(bf);
        strips.push({ el: st, fsh: fsh, bsh: bsh, ff: ff, bf: bf });
        parent = st;
      }
      inst.book.appendChild(tRoot);
      return { root: tRoot, strips: strips };
    }
    function dPoseTurner(T, theta) {
      if (T.gl) { window.GLT.pose(T, theta); return; }
      var bend = 30 * Math.sin(Math.PI * theta / 180);
      var prev = 0, ang = [];
      for (var k = 0; k < DK; k++) {
        var t = k / (DK - 1);
        ang.push(Math.max(0, Math.min(180, theta + T.dir * bend * t * t)));
      }
      ang.forEach(function (a, k) {
        var rel = a - prev; prev = a;
        var s = T.strips[k];
        s.el.style.transform = 'rotateY(' + (-rel) + 'deg)';
        s.ff.style.visibility = a < 90 ? '' : 'hidden';
        s.bf.style.visibility = a < 90 ? 'hidden' : '';
      });
      var shadeF = function (a) { return 0.30 * (1 - Math.cos(a * Math.PI / 180)) / 2; };
      var shadeB = function (a) { return 0.24 * (1 + Math.cos(a * Math.PI / 180)) / 2; };
      ang.forEach(function (a, k) {
        var a0 = ang[k - 1] != null ? ang[k - 1] : a + (a - (ang[k + 1] != null ? ang[k + 1] : a));
        var a1 = ang[k + 1] != null ? ang[k + 1] : a;
        var s0 = (a0 + a) / 2, s1 = (a + a1) / 2;
        var spec = Math.max(0, Math.sin((a1 - a0) * Math.PI / 90)) * 0.10;
        var s = T.strips[k];
        s.fsh.style.background = 'linear-gradient(90deg, rgba(20,18,12,' + shadeF(s0).toFixed(3) + '), rgba(20,18,12,' + shadeF(s1).toFixed(3) + ')), linear-gradient(90deg, transparent 40%, rgba(255,255,255,' + spec.toFixed(3) + '))';
        s.bsh.style.background = 'linear-gradient(270deg, rgba(20,18,12,' + shadeB(s0).toFixed(3) + '), rgba(20,18,12,' + shadeB(s1).toFixed(3) + '))';
      });
      var cast = $(root, '[data-folio-cast]');
      var edge = ang.reduce(function (acc, a) { return acc + (DS.pw / DK) * Math.cos(a * Math.PI / 180); }, 0);
      var strength = (0.28 * Math.sin(theta * Math.PI / 180)).toFixed(3);
      if (cast) {
        if (edge >= 0) {
          cast.style.display = 'block';
          cast.style.left = edge + 'px';
          cast.style.width = Math.max(0, DS.pw - edge) + 'px';
          cast.style.background = 'linear-gradient(90deg, rgba(20,18,12,' + strength + '), rgba(20,18,12,0) ' + Math.min(90, DS.pw * 0.18) + 'px)';
        } else cast.style.display = 'none';
      }
      if (T.root) T.root.style.opacity = theta > 100 ? Math.max(0, 1 - (theta - 100) / 70) : 1;
    }
    /* ----- 翻页控制 ----- */
    function dBeginTurn(dir, vg) {
      if (dir > 0 && DS.cur >= DS.leaves.length - 1) return null;
      if (dir < 0 && DS.cur <= 0) return null;
      var idx = dir > 0 ? DS.cur : DS.cur - 1;
      var lf = DS.leaves[idx];
      var under = dir > 0 ? DS.leaves[idx + 1] : DS.leaves[idx - 1];
      if (under) under.style.visibility = 'visible';
      if (dir < 0) lf.style.visibility = 'hidden';
      var T = null;
      if (!reducedMotion && window.GLT && window.GLT.ok) T = window.GLT.begin(lf, idx, dir, vg);
      if (!T) {
        if (window.GLT && window.GLT.ok) window.GLT.suspend(true, 'css');
        T = dBuildTurner(lf); T.css = true;
      }
      lf.style.visibility = 'hidden';
      T.lf = lf; T.idx = idx; T.dir = dir;
      return T;
    }
    function dAnimateTurn(T, from, to, ms) {
      return new Promise(function (res) {
        var t0 = performance.now();
        function step(now) {
          var t = Math.max(0, Math.min(1, (now - t0) / ms));
          dPoseTurner(T, from + (to - from) * sineEase(t));
          if (t < 1) requestAnimationFrame(step); else res();
        }
        requestAnimationFrame(step);
      });
    }
    function dEndTurn(T, completed) {
      if (T.gl) window.GLT.end(T);
      else { T.root.remove(); var cast = $(root, '[data-folio-cast]'); if (cast) cast.style.display = 'none'; }
      T.lf.style.visibility = 'visible';
      if (completed) DS.cur += T.dir;
      if (T.css && window.GLT && window.GLT.ok) window.GLT.suspend(false, 'css');
      dSettle();
      if (inst.needRelayout) { inst.needRelayout = false; dLayout(); }
      if (inst.pendingGoto != null) { var g = inst.pendingGoto; inst.pendingGoto = null; gotoDiary(g); }
    }
    function dTurn(dir, vg, timeScale) {
      if (DS.busy) return Promise.resolve(false);
      // 从说明叶前翻 = 读完说明：只写标记，叶本身本次会话内还在，下次打开才消失
      if (dir > 0 && inst.leaves[DS.cur] && inst.leaves[DS.cur].kind === 'intro') markIntroDismissed();
      sfx('turn');
      var T = dBeginTurn(dir, vg);
      if (!T) return Promise.resolve(false);
      DS.busy = true; updateDiaryUI();
      var from = dir > 0 ? 0 : 180, to = dir > 0 ? 180 : 0;
      var ts = timeScale || 1;
      function done() { dEndTurn(T, true); DS.busy = false; updateDiaryUI(); return true; }
      if (T.gl) return window.GLT.playClick(T, ts).then(done);
      return dAnimateTurn(T, from, to, reducedMotion ? 1 : 650 * ts).then(done);
    }
    function dStep(dir, vg) {
      if (inst.flipped) return;
      if (DS.busy) {
        DS.queue = Math.sign(DS.queue) === -dir ? 0 : Math.max(-2, Math.min(2, DS.queue + dir));
        return;
      }
      dTurn(dir, vg).then(dDrainQueue);
    }
    function dDrainQueue() {
      if (!DS.queue || DS.busy) return;
      var d = Math.sign(DS.queue); DS.queue -= d;
      dTurn(d).then(function (ok) { if (ok) dDrainQueue(); else DS.queue = 0; });
    }
    function gotoDiary(i) {
      i = clamp(i, 0, Math.max(0, DS.leaves.length - 1));
      if (DS.busy || i === DS.cur) { if (!DS.busy) dSettle(); return; }
      var dir = i > DS.cur ? 1 : -1;
      if (Math.abs(i - DS.cur) > 3) { DS.cur = i - dir * 3; dSettle(); }
      (function chain() {
        if (DS.cur === i || DS.busy) return;
        dTurn(dir, null, 0.46).then(function (ok) { if (ok) chain(); });
      })();
    }
    /* ----- 当前叶原地翻面（看背面：心情词 / 日期天气戳） ----- */
    function flipDiaryInPlace() {
      if (DS.busy) return;
      var lf = DS.leaves[DS.cur];
      if (!lf) return;
      inst.flipped = !inst.flipped;
      sfx('flip');
      if (window.GLT && window.GLT.ok) window.GLT.suspend(inst.flipped, 'showback');
      lf.style.transition = 'transform .8s cubic-bezier(.3,.7,.3,1)';
      lf.style.transformOrigin = '50% 50%';
      lf.style.zIndex = 60;
      if (inst.flipped) {
        lf.children[0].style.visibility = ''; lf.children[1].style.visibility = '';
        lf.style.transform = 'rotateY(-180deg)';
      } else {
        lf.style.transform = 'rotateY(0deg)';
      }
      updateDiaryUI();
      setTimeout(function () {
        lf.style.transition = ''; lf.style.transformOrigin = '';
        if (inst.flipped) { lf.children[0].style.visibility = 'hidden'; lf.children[1].style.visibility = ''; }
        else dSettle();
      }, reducedMotion ? 1 : 830);
    }
    function unflipDiary() {
      if (!inst.flipped) return;
      inst.flipped = false;
      if (window.GLT && window.GLT.ok) window.GLT.suspend(false, 'showback');
      dSettle();
    }
    /* ----- 日记页指针：页本身固定不动，只认轻点翻页 ----- */
    (function diaryPointer() {
      var book = inst.book;
      var press = null;
      book.addEventListener('pointerdown', function (e) {
        if (DS.busy || inst.flipped || e.button > 0) return;
        var r = book.getBoundingClientRect();
        press = {
          x0: e.clientX, y0: e.clientY, t0: performance.now(),
          vg: clamp((e.clientY - r.top) / r.height, 0, 1),
          inBook: e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom,
        };
        try { book.setPointerCapture(e.pointerId); } catch (err) { /* capture is a nicety */ }
      });
      book.addEventListener('pointermove', function (e) {
        if (press) return; /* 按住拖动：页固定不动，绝不跟手 */
        if (e.pointerType === 'mouse' && !DS.busy && !inst.flipped && !reducedMotion && window.GLT && window.GLT.ok) {
          var r = book.getBoundingClientRect();
          var zone = DS.pw * 0.16;
          var y = clamp((e.clientY - r.top) / r.height, 0, 1);
          var inY = e.clientY > r.top - 10 && e.clientY < r.bottom + 10;
          var d = r.right - e.clientX;
          if (inY && e.clientX <= r.right + 6 && DS.cur < DS.leaves.length - 1 && d < zone && d >= -6) {
            window.GLT.hover(DS.leaves[DS.cur], DS.cur, 1, Math.pow(1 - Math.max(0, d) / zone, 1.4), y);
          } else if (window.GLT.hovering) window.GLT.endHover(false);
        }
      });
      book.addEventListener('pointerleave', function () {
        if (window.GLT && window.GLT.ok) window.GLT.endHover(false);
      });
      function release(e) {
        if (!press) return;
        var p = press; press = null;
        if (e.type === 'pointercancel') return;
        /* 轻点才翻页：快、没挪地方；点到按钮/输入框上的是按钮自己的事，不翻页 */
        if (e.target && e.target.closest && e.target.closest('button, a, input, select, textarea, [role="button"]')) return;
        if (performance.now() - p.t0 < 600 && Math.abs(e.clientX - p.x0) < 8 && Math.abs(e.clientY - p.y0) < 8 && p.inBook && !inst.flipped) {
          var r = book.getBoundingClientRect();
          dStep(e.clientX - r.left < DS.pw * 0.33 ? -1 : 1, p.vg);
        }
      }
      book.addEventListener('pointerup', release);
      book.addEventListener('pointercancel', release);
    })();

    /* ----- 打开日记视图 ----- */
    function openDiary(i) {
      unflipDiary();
      show('diary');
      dLayout();
      ensureGLTReady();
      if (DS.busy) { inst.pendingGoto = (typeof i === 'number' ? i : 0); updateDiaryUI(); return; }
      gotoDiary(typeof i === 'number' ? i : 0);
      updateDiaryUI();
    }
    function ensureGLTReady() {
      if (inst.gltInited) return;
      ensureGLT(function (ok) {
        if (!ok || !window.GLT || inst.gltInited) return;
        try {
          if (window.GLT.init(inst.book, function () { return inst.DS; })) {
            inst.gltInited = true;
            inst.gltReady = true;
            try { root.style.setProperty('--folio-grain', 'url(' + window.GLT.grain().toDataURL() + ')'); } catch (e) { /* 纸纹是装饰 */ }
            window.GLT.resize();
            dSettle();
          }
        } catch (e) { /* 引擎初始化失败就留在 CSS 兜底 */ }
      });
    }

    /* ----- 口袋小物详情（白雾过渡） ----- */
    function openItem(entryIdx) {
      var e = inst.entries[entryIdx];
      if (!e) return;
      sfx('pick');
      fogSwap(inst, function () { inst.itemIdx = entryIdx; renderItem(); show('item'); }, 500);
    }
    function renderItem() {
      var e = inst.entries[inst.itemIdx];
      if (!e) return;
      inst.itemFlipped = false;
      var n = readableEntries().length;
      var pos = readableEntries().indexOf(e) + 1;
      var idxEl = $(root, '[data-folio-item-idx]');
      if (idxEl) idxEl.textContent = pos + ' / ' + Math.max(n, 1);
      var titleEl = $(root, '[data-folio-item-title]');
      if (titleEl) titleEl.textContent = e.date || '未标注日期';
      var cnEl = $(root, '[data-folio-item-cn]');
      if (cnEl) cnEl.textContent = e.kind === 'hand' ? '手 写' : (e.kind === 'trip' ? '手 记' : '日 记');
      var ledeEl = $(root, '[data-folio-item-lede]');
      if (ledeEl) ledeEl.textContent = firstLine(e.text, 60);
      var metaEl = $(root, '[data-folio-item-meta]');
      if (metaEl) {
        var rows = [['日期', e.date || '未标注日期']];
        if (e.weather) rows.push(['天气', e.weather]);
        if (e.kind === 'hand' && e.mood) rows.push(['心情', e.mood]);
        rows.push(['第几篇', '第 ' + pos + ' 篇 / 共 ' + n + ' 篇']);
        metaEl.innerHTML = rows.map(function (r) { return '<div class="folio-meta-row"><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('');
      }
      var stage = $(root, '[data-folio-item-stage]');
      if (stage) {
        stage.innerHTML = '<div class="folio-flip" data-folio-item-flip role="button" tabindex="0" aria-label="翻到背面"><div class="folio-flip-inner">'
          + '<article class="folio-face front">' + entryFrontHTML(e, firstLine(e.text, 120), 0, 1) + '</article>'
          + '<article class="folio-face back">' + entryBackHTML(e) + '</article>'
          + '</div></div>';
        var flipEl = $(stage, '[data-folio-item-flip]');
        if (flipEl) {
          flipEl.addEventListener('click', flipItemAction);
          attachTilt(flipEl, '');
        }
      }
      var countEl = $(root, '[data-folio-item-count]');
      if (countEl) countEl.textContent = '第 ' + pos + ' 篇 / 共 ' + n + ' 篇';
      var flipBtn = $(root, '[data-folio-action="flip-item"]');
      if (flipBtn) flipBtn.textContent = '翻 面';
    }
    function flipItemAction() {
      var flipEl = $(root, '[data-folio-item-flip]');
      if (!flipEl) return;
      sfx('flip');
      inst.itemFlipped = !inst.itemFlipped;
      flipEl.classList.toggle('folio-flipped', inst.itemFlipped);
      var flipBtn = $(root, '[data-folio-action="flip-item"]');
      if (flipBtn) flipBtn.textContent = inst.itemFlipped ? '翻回正面' : '翻 面';
    }
    function putBackItem() {
      sfx('back');
      fogSwap(inst, function () { show('book'); }, 400);
    }
    function openEntryInBook() {
      var e = inst.entries[inst.itemIdx];
      if (!e) return;
      sfx('pick');
      fogSwap(inst, function () {
        var li = leafIndexOfEntry(e);
        openDiary(li >= 0 ? li : 0);
      }, 400);
    }

    /* ----- 目录 / 纯文字版 ----- */
    function buildContents() {
      var list = $(root, '[data-folio-contents-list]');
      if (!list) return;
      var html = '';
      var leafNo = 0;
      if (!introDismissed()) {
        html += '<button type="button" class="folio-toc-item" data-folio-goto="' + leafNo + '"><span class="folio-toc-date">说明</span><span>这本日记是干什么的</span></button>';
        leafNo++;
      }
      readableEntries().forEach(function (e) {
        var chunks = chunkText(e.text);
        html += '<button type="button" class="folio-toc-item" data-folio-goto="' + leafNo + '"><span class="folio-toc-date">' + esc(e.date || '') + '</span><span>' + esc(firstLine(e.text, 12)) + '</span></button>';
        leafNo += Math.max(1, chunks.length);
      });
      list.innerHTML = html || '<p class="folio-toc-empty">' + EMPTY_COPY + '</p>';
      $all(list, '[data-folio-goto]').forEach(function (b) {
        b.addEventListener('click', function () {
          closeContents();
          openDiary(parseInt(b.getAttribute('data-folio-goto'), 10) || 0);
        });
      });
    }
    function openContents() { buildContents(); var c = $(root, '[data-folio-contents]'); if (c) { c.hidden = false; c.classList.add('folio-open'); } }
    function closeContents() { var c = $(root, '[data-folio-contents]'); if (c) { c.hidden = true; c.classList.remove('folio-open'); } }
    function buildTextView() {
      var body = $(root, '[data-folio-textview]');
      if (!body) return;
      var h = '<button class="folio-btn" type="button" data-folio-action="text-back">← 返回册子</button>';
      h += '<h2>纸间日记 — 纯文字版</h2>';
      h += '<p>目录与各册内容清单，纯文字，无装饰。</p>';
      h += '<h3>透明袋（日记册）</h3><ul>';
      var slips = readableEntries().slice(0, 5);
      if (!slips.length) h += '<li>' + EMPTY_COPY + '</li>';
      slips.forEach(function (e) { h += '<li>' + esc(e.date || '未标注日期') + ' · ' + esc(firstLine(e.text, 24)) + '</li>'; });
      h += '</ul><h3>日记</h3><ul>';
      var all = readableEntries();
      if (!all.length) h += '<li>' + EMPTY_COPY + '</li>';
      all.forEach(function (e) { h += '<li>' + esc(e.date || '未标注日期') + ' · ' + esc(firstLine(e.text, 40)) + '</li>'; });
      h += '</ul>';
      var digs = opts.digests || [];
      if (digs.length) {
        h += '<h3>摘要</h3><ul>';
        digs.forEach(function (d) { h += '<li>' + esc(d.title || '') + (d.line ? ' — ' + esc(d.line) : '') + '</li>'; });
        h += '</ul>';
      }
      body.innerHTML = h;
      var back = $(body, '[data-folio-action="text-back"]');
      if (back) back.addEventListener('click', function () { sfx('back'); show('book'); });
    }

    /* ----- 写一篇 ----- */
    function openEditor() {
      var ed = $(root, '[data-folio-editor]');
      if (!ed) return;
      var now = new Date();
      var dateF = $(ed, '[data-folio-field="date"]');
      var weatherF = $(ed, '[data-folio-field="weather"]');
      var moodF = $(ed, '[data-folio-field="mood"]');
      var textF = $(ed, '[data-folio-field="text"]');
      var err = $(ed, '[data-folio-err]');
      if (dateF) dateF.value = (now.getMonth() + 1) + '月' + now.getDate() + '日';
      if (weatherF) weatherF.value = '';
      if (moodF) moodF.value = '';
      if (textF) textF.value = '';
      if (err) { err.hidden = true; err.textContent = ''; }
      ed.hidden = false;
      ed.classList.add('folio-open');
      if (textF) textF.focus();
    }
    function closeEditor() {
      var ed = $(root, '[data-folio-editor]');
      if (ed) { ed.hidden = true; ed.classList.remove('folio-open'); }
    }
    function saveHand() {
      var ed = $(root, '[data-folio-editor]');
      if (!ed) return;
      var q = function (k) { var el = $(ed, '[data-folio-field="' + k + '"]'); return el ? el.value.trim() : ''; };
      var text = q('text');
      var err = $(ed, '[data-folio-err]');
      if (!text) {
        if (err) { err.hidden = false; err.textContent = '先写点什么，再放回书架吧。'; }
        return;
      }
      var entry = { id: 'h' + Date.now().toString(36), role: opts.role || '', date: q('date'), weather: q('weather'), mood: q('mood').slice(0, 10), text: text, createdAt: Date.now(), source: 'hand' };
      var r = { ok: false, reason: 'no_push' };
      try { r = opts.pushHand ? opts.pushHand(entry) : r; } catch (e) { r = { ok: false, reason: 'push_threw' }; }
      if (!r.ok) {
        if (err) { err.hidden = false; err.textContent = '保存失败：浏览器存储不可用（' + (r.reason || '未知') + '），没有存下来。'; }
        return;
      }
      closeEditor();
      collect(); buildLeaves(); buildDiarySheets(); buildPocket();
      try { if (typeof opts.onAfterWrite === 'function') opts.onAfterWrite(); } catch (e) { /* 通知异常不阻塞 */ }
      show('book');
    }

    /* ----- 生成今日日记 ----- */
    function runGenerate() {
      if (inst.genBusy) return;
      if (!opts.genDiary) return;
      inst.genBusy = true;
      var gen = $(root, '[data-folio-gen]');
      var errEl = $(root, '[data-folio-gen-err]');
      var btns = $(root, '[data-folio-gen-btns]');
      var loading = $(gen, '.folio-gen-loading');
      if (gen) { gen.hidden = false; }
      if (loading) loading.hidden = false;
      if (errEl) { errEl.hidden = true; errEl.textContent = ''; }
      if (btns) btns.hidden = true;
      var done = function (ok, err) {
        inst.genBusy = false;
        if (!ok) {
          if (loading) loading.hidden = true;
          if (errEl) { errEl.hidden = false; errEl.textContent = '生成失败：' + (err && err.message ? err.message : '未知错误'); }
          if (btns) btns.hidden = false;
          return;
        }
        if (gen) gen.hidden = true;
        collect(); buildLeaves(); buildDiarySheets(); buildPocket();
        var target = null;
        for (var i = 0; i < inst.entries.length; i++) {
          if (inst.entries[i].role === opts.role && inst.entries[i].kind === 'diary') { target = inst.entries[i]; break; }
        }
        var li = target ? leafIndexOfEntry(target) : 0;
        openDiary(li >= 0 ? li : 0);
      };
      try {
        var p = opts.genDiary();
        if (p && typeof p.then === 'function') p.then(function () { done(true); }, function (e) { done(false, e); });
        else done(true);
      } catch (e) { done(false, e); }
    }
    function closeGen() {
      var gen = $(root, '[data-folio-gen]');
      if (gen) gen.hidden = true;
      inst.genBusy = false;
    }

    /* ----- 说明叶：看完就消失 ----- */
    function dismissIntroNow() {
      markIntroDismissed();
      collect(); buildLeaves(); buildDiarySheets();
      dLayout();
      updateDiaryUI();
      if (!inst.leaves.length) { show('book'); }
    }

    /* ----- 事件绑定 ----- */
    function bind() {
      var cover = $(root, '.folio-book-cover');
      if (cover) {
        cover.addEventListener('click', openFolio);
        cover.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openFolio(); }
        });
      }
      root.addEventListener('click', function (e) {
        var t = e.target.closest ? e.target.closest('[data-folio-action]') : null;
        if (!t) return;
        var action = t.getAttribute('data-folio-action');
        if (action === 'close') closeFolio();
        else if (action === 'contents') { sfx('pick'); openContents(); }
        else if (action === 'contents-close') closeContents();
        else if (action === 'open-diary') { sfx('pick'); openDiary(0); }
        else if (action === 'text') { sfx('pick'); buildTextView(); show('text'); }
        else if (action === 'sound') {
          var on = !readSoundPref();
          writeSoundPref(on);
          updateSoundBtn();
          if (on) sfx('pick');
        }
        else if (action === 'write') { sfx('pick'); openEditor(); }
        else if (action === 'save-hand') saveHand();
        else if (action === 'cancel-hand') closeEditor();
        else if (action === 'generate') { sfx('pick'); runGenerate(); }
        else if (action === 'generate-retry') runGenerate();
        else if (action === 'generate-cancel') closeGen();
        else if (action === 'collage') { try { if (typeof opts.onOpenCollage === 'function') opts.onOpenCollage(); } catch (err) { /* 拼贴打开失败不阻塞 */ } }
        else if (action === 'flip-leaf') flipDiaryInPlace();
        else if (action === 'save-letter') {
          var lf = inst.leaves[DS.cur];
          if (lf && lf.kind === 'entry' && opts.saveToLetterbox) {
            try { opts.saveToLetterbox(lf.entry.text); } catch (err) { /* 存入失败不阻塞 */ }
          }
        }
        else if (action === 'back-to-book') { sfx('back'); unflipDiary(); show('book'); }
        else if (action === 'flip-item') flipItemAction();
        else if (action === 'open-entry') openEntryInBook();
        else if (action === 'dismiss-intro') { sfx('back'); dismissIntroNow(); }
      });
      // 叶面里的「我知道了」按钮：点它只关说明，不翻页——
      // 翻页由 diaryPointer 的 pointerup 守卫拦住（点到 button 上不翻页），
      // 这里不需要 stopPropagation（会挡住上面统一的 click 委托）。
    }
    function updateSoundBtn() {
      var btn = $(root, '[data-folio-action="sound"]');
      if (btn) btn.textContent = readSoundPref() ? '音效开' : '音效关';
    }

    /* ----- 键盘：方向键翻页（仅当本册子是当前实例且在日记视图） ----- */
    inst.onKey = function (e) {
      if (inst.view !== 'diary') return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); dStep(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); dStep(1); }
    };
    inst.onResize = function () {
      if (inst.view === 'diary' && !DS.busy && !inst.flipped) dLayout();
    };

    /* ----- 初始化 ----- */
    readSoundPref();
    collect();
    buildLeaves();
    buildDiarySheets();
    buildPocket();
    applyCoverBg();
    updateSoundBtn();
    bind();
    show('cover');
    dLayout(); // 先按回退尺寸布一遍；打开日记视图时再按实测宽度重布
    ensureGLT(function () { /* 引擎就绪后，下次打开日记视图时 init */ });
    return inst;
  }

  /* ---------- 当前实例（键盘/尺寸变化只派给它） ---------- */
  var activeInstance = null;
  var keyBound = false;
  function bindGlobal() {
    if (keyBound) return;
    keyBound = true;
    document.addEventListener('keydown', function (e) {
      if (activeInstance && activeInstance.onKey) activeInstance.onKey(e);
    });
    var resizeT = null;
    window.addEventListener('resize', function () {
      clearTimeout(resizeT);
      resizeT = setTimeout(function () {
        if (activeInstance && activeInstance.onResize) activeInstance.onResize();
      }, 140);
    });
  }

  /* ---------- 对外接口 ---------- */
  function mount(container, opts) {
    if (!container) return null;
    bindGlobal();
    var inst = createFolio(container, opts || {});
    activeInstance = inst;
    container._folioOpts = opts || {};
    container._folioInstance = inst;
    return inst;
  }
  function refresh(container) {
    if (!container || !container._folioOpts) return null;
    return mount(container, container._folioOpts);
  }
  function applySettings(container) {
    if (!container || !container._folioInstance) return false;
    var inst = container._folioInstance;
    var cover = $(inst.root, '[data-folio-cover-bg]');
    if (!cover) return false;
    var st = {};
    try { st = (inst.opts.getSettings ? inst.opts.getSettings() : {}) || {}; } catch (e) { st = {}; }
    if (st.coverImg) {
      cover.style.backgroundImage = 'url(' + JSON.stringify(st.coverImg) + ')';
      cover.style.backgroundSize = 'cover';
      cover.style.backgroundPosition = 'center';
      cover.classList.add('folio-has-img');
    } else if (st.coverColor) {
      cover.style.backgroundImage = '';
      cover.style.background = st.coverColor;
      cover.classList.remove('folio-has-img');
    } else {
      cover.style.backgroundImage = '';
      cover.style.background = '';
      cover.classList.remove('folio-has-img');
    }
    return true;
  }

  window.__wxFolioDiary = { mount: mount, refresh: refresh, applySettings: applySettings, version: VERSION };
})();
