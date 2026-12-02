/* ════════════════════════════════════════════════════════════════════
 * js/77-coread-room.js · 图书（coread 完整版，本地重实现）
 * 原版：github.com/meowmana/coread（MIT）——书架/阅读器/块测量分页/
 * 批注/共读状态/统计/辅助阅读/导入导出/备份恢复/关门锁/MCP 工具名。
 * coread 原版是 Node + SQLite + MCP 服务端，不能塞进单文件手机：
 * 本文件是本地重实现——数据只活在用户本机 localStorage / IndexedDB，
 * 服务端能力留干净接口 window.CoreadMCP，6 个需服务端的工具明确标
 * “需服务端/MCP，当前不可用”，绝不返回假数据。
 * 直用（原样搬入，见文件内标注）：NovelReaderCore（拆章/解码/分页）、
 * XwEpub（epub 解包，另加封面/图片扩展）、RealFlip（WebGL 卷曲页）。
 * 视觉按用户定死规则：默认归巢白（--app-bg 等，maison-des-mots 令牌
 * --mdm-ink #1e2748 / --mdm-silver #bfc8e0 / --mdm-paper #fbf9f4 /
 * --mdm-lotus #e8c9d0）；夜间用墨蓝 #1e2748 底 + 浅字，不许纯黑 UI；
 * 手机 UI 禁用任何 emoji 图标；不许假按钮。
 * localStorage 键一字不改保留：novel_store_v1 / novel_annotations_v1 /
 * novel_theme_v1 / coread_char_v1 / read_stats_v1 / read_words_v1 /
 * read_quotes_v1 / read_daily_v1 / novel_book_covers_v1 /
 * novel_api_key / novel_base_url / novel_f1b1_migrated_v1。
 * 新键：coread_comments_v1 / coread_settings_v1 / coread_door_v1 /
 * coread_seen_comments_v1 / coread_migrated_ids_v1 /
 * coread_library_generation_v1 / coread_read_seconds_v1。
 * 段落正文与图片放 IndexedDB（库 study-reader-cache-<generation>，
 * stores pagebreaks / paragraphs / images），localStorage 只存小元数据。
 * ════════════════════════════════════════════════════════════════════ */
(function () {
'use strict';

/* ── 小工具 ── */
var esc = function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); };
var uid = function (p) { return (p || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8); };
var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
var lsGet = function (k, fb) { try { var v = localStorage.getItem(k); return v == null ? fb : JSON.parse(v); } catch (e) { return fb; } };
var lsSet = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
var lsRaw = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } };
var todayKey = function (d) { d = d || new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
var svgIc = function (d, vb) { return '<svg class="xwl-ui-vector" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="' + d + '"/></svg>'; };

/* ── 键 ── */
var STORE_KEY = 'novel_store_v1';
var ANNOT_KEY = 'novel_annotations_v1';
var THEME_KEY = 'novel_theme_v1';
var CHAR_KEY = 'coread_char_v1';
var STATS_KEY = 'read_stats_v1';
var WORDS_KEY = 'read_words_v1';
var QUOTES_KEY = 'read_quotes_v1';
var DAILY_KEY = 'read_daily_v1';
var COVERS_KEY = 'novel_book_covers_v1';
var COMMENTS_KEY = 'coread_comments_v1';
var SETTINGS_KEY = 'coread_settings_v1';
var DOOR_KEY = 'coread_door_v1';
var SEEN_KEY = 'coread_seen_comments_v1';
var MIGRATED_IDS_KEY = 'coread_migrated_ids_v1';
var GENERATION_KEY = 'coread_library_generation_v1';

/* ── 设置（coread ⋯菜单 + 辅助阅读）── */
var DEFAULT_SETTINGS = {
  humanName: '我', charName: 'char',
  fontSize: 17, night: false, brightness: 1,
  lineFocus: false, seg: false, boldReal: false, enlargeReal: false,
  lineH: 1, letterSp: 1, spread: 'single', statsView: 'human', statsLayout: '青瓷', dailyGoalMin: 5
};
var settings = (function () { var s = lsGet(SETTINGS_KEY, null) || {}; var o = {}; Object.keys(DEFAULT_SETTINGS).forEach(function (k) { o[k] = (s[k] === undefined ? DEFAULT_SETTINGS[k] : s[k]); }); return o; })();
var saveSettings = function () { lsSet(SETTINGS_KEY, settings); };
var generation = (function () { var g = lsGet(GENERATION_KEY, null); if (!g) { g = 'gen_' + Date.now().toString(36); lsSet(GENERATION_KEY, g); } return g; })();

/* ── NovelReaderCore：原样搬入 js/00:20463-20597（拆章/解码/分页/进度）── */
   const NovelReaderCore = {
       PAGE_CHARS: 600,
        isChapterTitle: function(line) {
            var t = String(line || '').trim();
            if (!t || t.length > 60) return false;
            return NovelReaderCore.CHAPTER_PATTERNS[0].test(t);
        },
        // reading-nook CHAPTER_PATTERNS：多种常见章节标记，按命中数取最优
        CHAPTER_PATTERNS: [
            /^\s*((?:第\s*[0-9一二三四五六七八九十百千两〇零]+\s*[章节回卷部集])[^\n]{0,40}|(?:序章|序幕|楔子|引子|尾声|终章|后记|番外)[^\n]{0,40}|(?:Chapter|CHAPTER)\s+\d+[^\n]{0,40})\s*$/,
            /^\s*(\d{3,4}\s+[^\n]{1,40}?)\s*$/,
            /^\s*(\d{1,4}\s*[、.．·:：\s][^\n]{1,35}?)\s*$/,
            /^\s*([一二三四五六七八九十百]+\s*[、.．·:：][^\n]{1,35}?)\s*$/
        ],
        splitChapters: function(content, fallbackTitle) {
            var text = String(content || '');
            var lines = text.split(/\r?\n/);
            var best = null, bestCount = 0;
            NovelReaderCore.CHAPTER_PATTERNS.forEach(function (re) {
                var hits = [];
                lines.forEach(function (ln, i) { var m = re.exec(ln); if (m) hits.push({ line: i, title: (m[1] || ln).trim() }); });
                // 模式按精确度排序，靠后的宽松模式要多命中 15% 以上才能取代（reading-nook 原规则）
                if (hits.length >= 3 && (!best || hits.length > bestCount * 1.15)) { best = hits; bestCount = hits.length; }
            });
            var parasOf = function (ls) { return ls.map(function (x) { return String(x || '').trim(); }).filter(function (x) { return !!x; }); };
            if (best) {
                var chapters = [];
                var head = lines.slice(0, best[0].line).join('\n').trim();
                if (head.length > 200) chapters.push({ title: '开篇', paras: parasOf(head.split(/\r?\n/)) });
                best.forEach(function (h, i) {
                    var end = (i + 1 < best.length) ? best[i + 1].line : lines.length;
                    var body = lines.slice(h.line + 1, end).join('\n').trim();
                    if (body) chapters.push({ title: h.title, paras: parasOf(body.split(/\r?\n/)) });
                });
                if (chapters.length) {
                    var totalLen = chapters.reduce(function (sum, c) { return sum + c.paras.join('').length; }, 0);
                    if (totalLen / chapters.length > 500) return chapters; // 平均章节太小说明误匹配，弃用
                }
            }
            // 无可用标题：按字数兜底，每 8000 字一部分（reading-nook _size_split）
            var paras = parasOf(lines);
            var out = [], buf = [], size = 0;
            paras.forEach(function (p) { buf.push(p); size += p.length; if (size >= 8000) { out.push({ title: '第' + (out.length + 1) + '部分', paras: buf }); buf = []; size = 0; } });
            if (buf.length) out.push({ title: '第' + (out.length + 1) + '部分', paras: buf });
            if (!out.length) return [{ title: fallbackTitle || '全文', paras: [] }];
            if (out.length === 1) out[0].title = fallbackTitle || '全文';
            return out;
        },
        // reading-nook decode_text 的本地版：utf-8-sig → utf-16 → gb18030 → big5 → utf-8 容错；
        // 但上游的 utf-16 误判保护（2000 字样本里中文 <5 才跳过）对 Big5 会失灵——Big5 按
        // utf-16 解出来的乱码里约一半字符恰好落在 CJK 区，通不过那条 guard，于是 Big5 文本
        // 会被误判成 utf-16 乱码。这里改成：utf-16 只在有 BOM 时才试；无 BOM 时 gb18030 与
        // big5 各解一次，按中文占比择优（平局取 gb18030）。英文 UTF-16 无 BOM 时上游同样
        // 会跳过（中文为 0），此处行为与上游一致，不算回归。
        decodeText: function (buf) {
            var bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf || []);
            var cjk = function (str) { var n = 0; var sample = String(str || '').slice(0, 2000); for (var i = 0; i < sample.length; i++) { var c = sample.charCodeAt(i); if (c >= 0x3400 && c <= 0x9fff) n++; } return { n: n, len: sample.length }; };
            var tryDec = function (enc, fatal) { try { return new TextDecoder(enc, { fatal: !!fatal }).decode(buf); } catch (e) { return null; } };
            var t = tryDec('utf-8', true);
            if (t !== null) return t.replace(/^\uFEFF/, '');
            var bom16 = bytes.length >= 2 && ((bytes[0] === 0xFF && bytes[1] === 0xFE) || (bytes[0] === 0xFE && bytes[1] === 0xFF));
            if (bom16) {
                var u = tryDec('utf-16', false);
                if (u !== null) { var g = cjk(u); if (!(g.len > 100 && g.n < 5)) return u.replace(/^\uFEFF/, ''); }
            }
            var gb = tryDec('gb18030', false), b5 = tryDec('big5', false);
            var gs = gb === null ? -1 : cjk(gb).n, bs = b5 === null ? -1 : cjk(b5).n;
            var best = gs >= bs ? gb : b5;
            if (best !== null && (gs > 0 || bs > 0)) return best.replace(/^\uFEFF/, '');
            var fb = tryDec('utf-8', false);
            return fb === null ? '' : fb;
        },
        paginate: function(paras, maxChars) {
           const budget = maxChars || NovelReaderCore.PAGE_CHARS;
           const pages = [];
           let cur = [];
           let len = 0;
           (paras || []).forEach((p) => {
               const s = String(p);
               if (cur.length && len + s.length > budget) { pages.push(cur); cur = []; len = 0; }
               cur.push(s); len += s.length;
           });
           if (cur.length) pages.push(cur);
           return pages.length ? pages : [[]];
       },
       totalPages: function(chapters) {
           return (chapters || []).reduce((sum, ch) => sum + NovelReaderCore.paginate(ch.paras).length, 0);
       },
       posToGlobal: function(chapters, chapterIdx, pageIdx) {
           let g = 0;
           for (let i = 0; i < chapterIdx; i++) g += NovelReaderCore.paginate(((chapters || [])[i] || { paras: [] }).paras).length;
           return g + pageIdx;
       },
       globalToPos: function(chapters, g) {
           let rest = Math.max(0, g || 0);
           const list = chapters || [];
           for (let i = 0; i < list.length; i++) {
               const n = NovelReaderCore.paginate(list[i].paras).length;
               if (rest < n) return { chapterIdx: i, pageIdx: rest };
               rest -= n;
           }
           const last = Math.max(0, list.length - 1);
           const lastPages = NovelReaderCore.paginate(((list[last] || {}).paras || [])).length;
           return { chapterIdx: last, pageIdx: Math.max(0, lastPages - 1) };
       },
       parseProgress: function(progress) {
           const m = /([\d.]+)\s*%/.exec(String(progress || ''));
           return m ? parseFloat(m[1]) : 0;
       },
       progressForPos: function(total, g) {
           if (!total) return 0;
           return Math.round(((g + 1) / total) * 1000) / 10;
       },
       globalForProgress: function(total, pct) {
           if (!total) return 0;
           return Math.max(0, Math.min(total - 1, Math.round((pct / 100) * total) - 1));
       },
       formatProgress: function(pct) { return '已读 ' + (Math.round(pct * 10) / 10) + '%'; },
       THEMES: [
           { id: 'glacier', name: '奶油小狗', accent: '#1e2748', sticker: 'dots', day: { page: '#fbf9f4', ink: '#1e2748', muted: '#6a7190', spine: '#1e2748', chrome: '#fffdf8', pink: '#f6e3e8', pinkLine: '#d9a8b8', blue: '#dce2f1', blueLine: '#93a8c8', pinkInk: '#8a5a6a', blueInk: '#3a4a6e', mark: '#eef0f5' }, night: { page: '#e9ebf0', ink: '#1e2748', muted: '#6a7190', spine: '#2a3358', chrome: '#f0f1f4', pink: '#e8dde2', pinkLine: '#b08a9a', blue: '#d5dbe8', blueLine: '#7d94b8', pinkInk: '#7a4a5a', blueInk: '#2a3a5e', mark: '#dde0e8' } },
           { id: 'mist', name: '抹茶老铺', accent: '#5a72b0', sticker: 'lines', day: { page: '#fffdf8', ink: '#1e2748', muted: '#6a7190', spine: '#5a72b0', chrome: '#fbf9f4', pink: '#f2e6ea', pinkLine: '#cfa8b8', blue: '#e2eaf6', blueLine: '#8a9cc0', pinkInk: '#8a5a6a', blueInk: '#3a4a6e', mark: '#eef0f5' }, night: { page: '#e8eaef', ink: '#1e2748', muted: '#6a7190', spine: '#4a6288', chrome: '#eff0f4', pink: '#e6dbe0', pinkLine: '#ac8a9a', blue: '#d3dae8', blueLine: '#7d94b8', pinkInk: '#7a4a5a', blueInk: '#2a3a5e', mark: '#dbe0e8' } },
           { id: 'pine', name: '慕夏花神', accent: '#7d94a6', sticker: 'grid', day: { page: '#fbf9f4', ink: '#1e2748', muted: '#6a7190', spine: '#7d94a6', chrome: '#fffdf8', pink: '#f6e3e8', pinkLine: '#d9a8b8', blue: '#dce2f1', blueLine: '#93a8c8', pinkInk: '#8a5a6a', blueInk: '#3a4a6e', mark: '#eef0f5' }, night: { page: '#eaecef', ink: '#1e2748', muted: '#6a7190', spine: '#6a7d8e', chrome: '#f0f1f4', pink: '#e8dde2', pinkLine: '#b08a9a', blue: '#d5dbe8', blueLine: '#7d94b8', pinkInk: '#7a4a5a', blueInk: '#2a3a5e', mark: '#dde0e8' } },
           { id: 'moon', name: '黑白甜', accent: '#1e2748', sticker: 'dots', day: { page: '#fffdf8', ink: '#1e2748', muted: '#6a7190', spine: '#1e2748', chrome: '#fbf9f4', pink: '#f2e6ea', pinkLine: '#cfa8b8', blue: '#e2eaf6', blueLine: '#8a9cc0', pinkInk: '#5a5a6e', blueInk: '#3a4a6e', mark: '#eef0f5' }, night: { page: '#e9ebee', ink: '#1e2748', muted: '#6a7190', spine: '#2a3358', chrome: '#eff0f4', pink: '#e6dbe0', pinkLine: '#ac8a9a', blue: '#d3dae8', blueLine: '#7d94b8', pinkInk: '#5a5a6e', blueInk: '#2a3a5e', mark: '#dbe0e8' } },
           { id: 'polar', name: '法式蓝笺', accent: '#5a72b0', sticker: 'lines', day: { page: '#fbf9f4', ink: '#1e2748', muted: '#6a7190', spine: '#5a72b0', chrome: '#fffdf8', pink: '#f6e3e8', pinkLine: '#d9a8b8', blue: '#dce2f1', blueLine: '#93a8c8', pinkInk: '#8a5a6a', blueInk: '#3a4a6e', mark: '#eef0f5' }, night: { page: '#e8eaf0', ink: '#1e2748', muted: '#6a7190', spine: '#4a6288', chrome: '#f0f1f4', pink: '#e8dde2', pinkLine: '#b08a9a', blue: '#d5dbe8', blueLine: '#7d94b8', pinkInk: '#7a4a5a', blueInk: '#2a3a5e', mark: '#dde0e8' } },
           { id: 'lilac', name: '黏土', accent: '#c98a9e', sticker: 'dots', day: { page: '#fffdf8', ink: '#1e2748', muted: '#6a7190', spine: '#c98a9e', chrome: '#fbf9f4', pink: '#f6e3e8', pinkLine: '#d9a8b8', blue: '#dce2f1', blueLine: '#93a8c8', pinkInk: '#8a5a6a', blueInk: '#3a4a6e', mark: '#eef0f5' }, night: { page: '#eae9ef', ink: '#1e2748', muted: '#6a7190', spine: '#a87a8e', chrome: '#f0f1f4', pink: '#e8dde2', pinkLine: '#b08a9a', blue: '#d5dbe8', blueLine: '#7d94b8', pinkInk: '#7a4a5a', blueInk: '#2a3a5e', mark: '#dde0e8' } },
           { id: 'seaice', name: '新拟物', accent: '#8a9cc0', sticker: 'lines', day: { page: '#fbf9f4', ink: '#1e2748', muted: '#6a7190', spine: '#8a9cc0', chrome: '#fffdf8', pink: '#f2e6ea', pinkLine: '#cfa8b8', blue: '#e2eaf6', blueLine: '#93a8c8', pinkInk: '#8a5a6a', blueInk: '#3a4a6e', mark: '#eef0f5' }, night: { page: '#e9ebf0', ink: '#1e2748', muted: '#6a7190', spine: '#7d94b8', chrome: '#eff0f4', pink: '#e6dbe0', pinkLine: '#ac8a9a', blue: '#d3dae8', blueLine: '#7d94b8', pinkInk: '#7a4a5a', blueInk: '#2a3a5e', mark: '#dbe0e8' } },
           { id: 'ash', name: '拟态玻璃', accent: '#4a6a8a', sticker: 'grid', day: { page: '#fbf9f4', ink: '#1e2748', muted: '#6a7190', spine: '#4a6a8a', chrome: 'rgba(255,255,255,.5)', pink: 'rgba(232,201,208,.65)', pinkLine: 'rgba(201,138,158,.8)', blue: 'rgba(220,226,241,.6)', blueLine: 'rgba(125,148,166,.85)', pinkInk: '#8a5a6a', blueInk: '#3a4a6e', mark: 'rgba(220,226,241,.75)' }, night: { page: '#e8eaef', ink: '#1e2748', muted: '#6a7190', spine: '#3a5a7a', chrome: 'rgba(255,255,255,.4)', pink: 'rgba(232,201,208,.45)', pinkLine: 'rgba(201,138,158,.55)', blue: 'rgba(220,226,241,.45)', blueLine: 'rgba(125,148,166,.6)', pinkInk: '#7a4a5a', blueInk: '#2a3a5e', mark: 'rgba(220,226,241,.5)' } }
       ],
       STICKERS: {
           dots: 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="26" height="26"><circle cx="3" cy="3" r="1" fill="#7d94a6" fill-opacity="0.20"/></svg>') + '")',
           lines: 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18"><path d="M0 18 L18 0" stroke="#7d94a6" stroke-opacity="0.10" stroke-width="1"/></svg>') + '")',
           snow: 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="30" height="30"><path d="M15 6 v18 M6 15 h18" stroke="#7d94a6" stroke-opacity="0.12" stroke-width="1"/></svg>') + '")',
           grid: 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22"><path d="M22 0 H0 V22" fill="none" stroke="#7d94a6" stroke-opacity="0.10" stroke-width="1"/></svg>') + '")'
       }
   };

/* 补：coread 式兜底分页（28 行 × 22 字）与章节正则，供无测量环境用 */
NovelReaderCore.CHAPTER_RE = /^第[一二三四五六七八九十百千万]+[章节回]|^#|^Chapter\s+\d/i;
NovelReaderCore.fallbackPages = function (paras, charsPerLine, linesPerPage) {
  var cpl = charsPerLine || 22, lpp = linesPerPage || 28;
  var pages = [{ paragraph_idx: 0, offset: 0, items: [] }];
  var curLines = 0;
  var pushPage = function (pi, off) { pages.push({ paragraph_idx: pi, offset: off, items: [] }); };
  (paras || []).forEach(function (p, pi) {
    var text = String(p == null ? '' : (typeof p === 'string' ? p : (p.text || '')));
    if (/^\[IMG:/.test(text)) {
      if (curLines + 10 > lpp && pages[pages.length - 1].items.length) { pushPage(pi, 0); curLines = 0; }
      pages[pages.length - 1].items.push({ paraIdx: pi, start: 0, end: text.length });
      curLines += 10; return;
    }
    if (NovelReaderCore.isChapterTitle(text) && pages[pages.length - 1].items.length) { pushPage(pi, 0); curLines = 0; }
    var lines = Math.max(1, Math.ceil(text.length / cpl));
    var off = 0;
    while (lines > 0) {
      var room = lpp - curLines;
      if (room <= 0) { pushPage(pi, off); curLines = 0; room = lpp; }
      var take = Math.min(lines, room);
      /* 孤行保护：段尾只剩 <4 字，整行推下页 */
      if (lines - take > 0 && lines - take === 1) {
        var tailChars = text.length - (off + take * cpl);
        if (tailChars > 0 && tailChars < 4 && take > 1) take -= 1;
      }
      var start = off, end = Math.min(text.length, off + take * cpl);
      pages[pages.length - 1].items.push({ paraIdx: pi, start: start, end: end });
      off = end; lines -= take; curLines += take;
      if (off < text.length && lines > 0) { pushPage(pi, off); curLines = 0; }
    }
  });
  return pages;
};

/* ── epub 路径：相对路径规范化（修配图丢失其一：../ 与 %20 没解析）──
 * zip 里的键是原始路径；xhtml 里的 ../Images/x.png 要按 xhtml 所在目录解，
 * manifest 里的 href 要按 OPF 所在目录解；都要去掉 ?query/#frag、解 %XX。 */
var epubDecode = function (s) { try { return decodeURIComponent(String(s || '')); } catch (e) { return String(s || ''); } };
var epubNormPath = function (baseDir, href) {
  var h = epubDecode(href).split('#')[0].split('?')[0].replace(/\\/g, '/');
  if (!h) return '';
  var parts = (h.charAt(0) === '/' ? '' : (baseDir || '')) + h;
  var out = [];
  parts.split('/').forEach(function (seg) {
    if (!seg || seg === '.') return;
    if (seg === '..') { out.pop(); return; }
    out.push(seg);
  });
  return out.join('/');
};
var epubBaseName = function (p) { var s = epubDecode(p); var i = s.lastIndexOf('/'); return i === -1 ? s : s.slice(i + 1); };

/* ── XwEpub：原样搬入 js/00:20604-20717（DecompressionStream 解包）── */
    const XwEpub = (() => {
        const u16 = (b, o) => b[o] | (b[o + 1] << 8);
        const u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
        const dec = (b) => { try { return new TextDecoder('utf-8').decode(b); } catch (e) { return ''; } };
        const findEocd = (b) => {
            for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) {
                if (b[i] === 0x50 && b[i + 1] === 0x4b && b[i + 2] === 0x05 && b[i + 3] === 0x06) return i;
            }
            return -1;
        };
        const inflateRaw = async (data) => {
            if (typeof DecompressionStream === 'undefined') throw new Error('当前环境不支持本地解压（缺 DecompressionStream），请换个新版浏览器再试，或先把 epub 转成 .txt');
            // 纯流式：只用 DecompressionStream 自身的读写端，不依赖 Blob/Response。
            const ds = new DecompressionStream('deflate-raw');
            const writer = ds.writable.getWriter();
            const pump = (async () => {
                const chunks = [];
                const reader = ds.readable.getReader();
                for (;;) { const r = await reader.read(); if (r.done) break; chunks.push(r.value); }
                let len = 0; chunks.forEach(c => { len += c.length; });
                const out = new Uint8Array(len);
                let off = 0; chunks.forEach(c => { out.set(c, off); off += c.length; });
                return out;
            })();
            await writer.write(data);
            await writer.close();
            return pump;
        };
        const unzip = async (buf) => {
            const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf || []);
            const eocd = findEocd(bytes);
            if (eocd < 0) throw new Error('这个 epub 不是标准 zip 结构，解不开');
            const count = u16(bytes, eocd + 10);
            const cdOff = u32(bytes, eocd + 16);
            const files = {};
            let off = cdOff;
            for (let n = 0; n < count; n++) {
                if (u32(bytes, off) !== 0x02014b50) break;
                const method = u16(bytes, off + 10);
                const compSize = u32(bytes, off + 20);
                const uncompSize = u32(bytes, off + 24);
                const fnLen = u16(bytes, off + 28);
                const exLen = u16(bytes, off + 30);
                const cmLen = u16(bytes, off + 32);
                const localOff = u32(bytes, off + 42);
                const name = dec(bytes.subarray(off + 46, off + 46 + fnLen));
                off += 46 + fnLen + exLen + cmLen;
                if (!name || name.endsWith('/')) continue;
                if (compSize === 0xFFFFFFFF || uncompSize === 0xFFFFFFFF || localOff === 0xFFFFFFFF) throw new Error('这个 epub 用了 ZIP64，本地解不开，请先转成 .txt');
                if (u32(bytes, localOff) !== 0x04034b50) throw new Error('这个 epub 的文件头损坏，解不开');
                const lfn = u16(bytes, localOff + 26), lex = u16(bytes, localOff + 28);
                const start = localOff + 30 + lfn + lex;
                const comp = bytes.subarray(start, start + compSize);
                if (method === 0) files[name] = comp;
                else if (method === 8) files[name] = await inflateRaw(comp);
                else throw new Error('这个 epub 用了不支持的压缩方式（method ' + method + '），解不开');
            }
            return files;
        };
        const docText = (htmlText, baseDir) => {
            const out = { title: '', paras: [] };
            let doc = null;
            try { doc = new DOMParser().parseFromString(htmlText, 'text/html'); } catch (e) { return out; }
            if (!doc || !doc.body) return out;
            doc.querySelectorAll('script,style').forEach(el => { if (el.parentNode) el.parentNode.removeChild(el); });
            /* 配图不丢：按文档顺序同时取文字块与 <img>；<img> 变成 [IMG:规范化路径] 段，
             * 落在它原来的位置；纯图章节因此也有 paras，不会被当成“无正文”跳过。 */
            const nodes = doc.body.querySelectorAll('h1,h2,h3,h4,p,blockquote,li,img');
            if (!nodes.length) {
                String(doc.body.textContent || '').split('\n').forEach(x => { const v = x.trim(); if (v) out.paras.push(v); });
                return out;
            }
            nodes.forEach(el => {
                const tag = (el.tagName || '').toLowerCase();
                if (tag === 'img') {
                    var src = el.getAttribute('src') || '';
                    if (!src || /^data:/i.test(src)) return; /* data: 内嵌图不在 zip 里，诚实跳过 */
                    var p = epubNormPath(baseDir || '', src);
                    if (p) out.paras.push('[IMG:' + p + ']');
                    return;
                }
                const v = String(el.textContent || '').replace(/\s+/g, ' ').trim();
                if (!v) return;
                if (tag === 'h1' || tag === 'h2' || tag === 'h3') { if (!out.title) out.title = v; else out.paras.push(v); }
                else out.paras.push(v);
            });
            return out;
        };
        const parse = async (buf) => {
            const files = await unzip(buf);
            const container = files['META-INF/container.xml'];
            if (!container) throw new Error('这个 epub 里没有 META-INF/container.xml，解不开');
            let opfPath = 'OEBPS/content.opf';
            try {
                const cdoc = new DOMParser().parseFromString(dec(container), 'text/xml');
                const rf = cdoc ? cdoc.getElementsByTagName('rootfile')[0] : null;
                if (rf && rf.getAttribute('full-path')) opfPath = rf.getAttribute('full-path');
            } catch (e) {}
            const opf = files[opfPath];
            if (!opf) throw new Error('这个 epub 里找不到 ' + opfPath + '，解不开');
            const odoc = new DOMParser().parseFromString(dec(opf), 'text/xml');
            const base = opfPath.indexOf('/') !== -1 ? opfPath.slice(0, opfPath.lastIndexOf('/') + 1) : '';
            const manifest = {};
            const items = odoc ? odoc.getElementsByTagName('item') : [];
            for (let i = 0; i < items.length; i++) manifest[items[i].getAttribute('id')] = items[i].getAttribute('href');
            const spine = [];
            const refs = odoc ? odoc.getElementsByTagName('itemref') : [];
            for (let j = 0; j < refs.length; j++) { const href = manifest[refs[j].getAttribute('idref')]; if (href) spine.push(href.split('#')[0]); }
            if (!spine.length) throw new Error('这个 epub 的 spine 是空的，没有正文可读');
            const chapters = [], warnings = [];
            for (let k = 0; k < spine.length; k++) {
                const href = spine[k];
                const f = files[epubNormPath(base, href)] || files[base + href] || files[href];
                if (!f) { warnings.push({ line: 0, reason: 'spine 第 ' + (k + 1) + ' 个文件缺失，已跳过：' + href }); continue; }
                var slash = href.lastIndexOf('/');
                var fileDir = base + (slash === -1 ? '' : href.slice(0, slash + 1));
                const parsed = docText(dec(f), fileDir);
                if (!parsed.paras.length) { warnings.push({ line: 0, reason: '「' + (parsed.title || href) + '」里没有读到正文，已跳过' }); continue; }
                chapters.push({ title: parsed.title || ('第 ' + (chapters.length + 1) + ' 章'), text: parsed.paras.join('\n') });
            }
            if (!chapters.length) throw new Error('这个 epub 里没有读到任何正文');
            return { chapters, warnings };
        };
        return { parse: parse, unzip: unzip, dec: dec }; /* GROUP-COREAD: unzip/dec exported for cover+image extraction */
    })();

/* 扩展：解析 container.xml / OPF 找封面、提取图片为 dataURL；段落里以 [IMG:名] 占位。
 * 返回仍兼容旧形 { chapters:[{title,text}], warnings }，另加 cover / images。 */
var parseEpubFull = function (buf) {
  return XwEpub.parse(buf).then(function (res) {
    var out = { chapters: res.chapters, warnings: res.warnings || [], cover: '', images: {} };
    if (typeof XwEpub.unzip !== 'function') return out;
    return XwEpub.unzip(buf).then(function (files) {
      try {
        var dec = XwEpub.dec;
        var container = files['META-INF/container.xml'];
        var opfPath = 'OEBPS/content.opf';
        if (container) {
          var cdoc = new DOMParser().parseFromString(dec(container), 'text/xml');
          var rf = cdoc ? cdoc.getElementsByTagName('rootfile')[0] : null;
          if (rf && rf.getAttribute('full-path')) opfPath = rf.getAttribute('full-path');
        }
        var opf = files[opfPath] || files[epubNormPath('', opfPath)];
        if (!opf) return out;
        var odoc = new DOMParser().parseFromString(dec(opf), 'text/xml');
        var base = opfPath.indexOf('/') !== -1 ? opfPath.slice(0, opfPath.lastIndexOf('/') + 1) : '';
        var manifest = {}, coverId = null, meta = odoc ? odoc.getElementsByTagName('meta') : [];
        for (var m = 0; m < meta.length; m++) { if (meta[m].getAttribute('name') === 'cover') coverId = meta[m].getAttribute('content'); }
        var items = odoc ? odoc.getElementsByTagName('item') : [];
        var imgExt = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml' };
        for (var i = 0; i < items.length; i++) {
          var id = items[i].getAttribute('id'), href = items[i].getAttribute('href');
          if (!href) continue;
          manifest[id] = href;
          var ext = (href.split('.').pop() || '').toLowerCase().split('?')[0];
          if (imgExt[ext]) {
            /* 路径规范化后取文件；图按完整路径 + 文件名双键存：正文 [IMG:] 用完整路径，
             * 老书的 [IMG:文件名] 标记仍能命中文件名键。 */
            var norm = epubNormPath(base, href);
            var f = files[norm] || files[base + href] || files[href];
            if (f) {
              var bin = ''; var bytes = f instanceof Uint8Array ? f : new Uint8Array(f);
              var CH = 8192; for (var o = 0; o < bytes.length; o += CH) bin += String.fromCharCode.apply(null, bytes.subarray(o, o + CH));
              var dataUrl = 'data:' + imgExt[ext] + ';base64,' + btoa(bin);
              out.images[norm] = dataUrl;
              out.images[epubBaseName(norm)] = dataUrl;
              if (id === coverId) out.cover = dataUrl;
            }
          }
        }
        if (!out.cover) {
          var keys = Object.keys(out.images);
          if (keys.length) {
            for (var k = 0; k < keys.length; k++) { if (/cover/i.test(keys[k])) { out.cover = out.images[keys[k]]; break; } }
            if (!out.cover) out.cover = out.images[keys[0]];
          }
        }
      } catch (e) { /* 图片不存在时诚实跳过：正文照常可用 */ }
      return out;
    }).catch(function () { return out; });
  });
};
window.__xwParseEpubBuffer = function (buf) { return parseEpubFull(buf); };

/* ── RealFlip：原样搬入 js/00:20742-21241（WebGL 卷曲页，js/76 在用）── */
   const RealFlip = {
       MARK: 'GROUP-Q-REALFLIP',
       flipMs: 850,
       GRID_DESKTOP: { cols: 64, rows: 44, shadow: 2048 },
       GRID_MOBILE: { cols: 32, rows: 22, shadow: 1024 },
       SLOW_DT_MS: 50,
       SLOW_FRAMES_MAX: 5,
       FLING_V: 0.4,
       TAP_PX: 8,
       COMMIT_P: 0.35,
       perfFallback: false,
       onFlipStart: null,
       onCommit: null,
       onTap: null,
       onFallback: null,
       _stage: null,
       _texCache: {},
       clamp01: function(x) { return Math.max(0, Math.min(1, x)); },
       clamp: function(x, a, b) { return Math.max(a, Math.min(b, x)); },
       // 弯曲跟 sin(πp)：p=0/1 平、p=0.5 最弯（paper-flipbook 的做法）
       curlBend: function(p) { return Math.sin(Math.PI * RealFlip.clamp01(p)); },
       // 折叠轴倾斜：抓页面顶端 -45°、底端 +45°、中间 0°
       foldTiltDeg: function(grabH) { return RealFlip.clamp((RealFlip.clamp01(grabH == null ? 0.5 : grabH) - 0.5) * 90, -45, 45); },
       // 卷曲圆柱半径（页宽单位）：越弯半径越大
       curlRadius: function(p) { return 0.10 + 0.10 * RealFlip.curlBend(p); },
       // 重力下垂：离折叠轴越远、下垂越大；抓得越低垂得越多
       droop: function(u, p, grabH) { return 0.22 * RealFlip.curlBend(p) * u * u * (0.6 + 0.8 * RealFlip.clamp01(grabH == null ? 0.5 : grabH)); },
       easeSineInOut: function(t) { return 0.5 - 0.5 * Math.cos(Math.PI * RealFlip.clamp01(t)); },
       hermite: function(p0, p1, m0, m1, t) {
           const t2 = t * t, t3 = t2 * t;
           const h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
           return h00 * p0 + h10 * m0 + h01 * p1 + h11 * m1;
       },
       // 松手保留手的速度：v0 为释放瞬间进度/秒，带进 Hermite 下落
       hermiteRelease: function(p0, v0, p1, durMs, tMs) {
           const dur = Math.max(1, durMs || 850);
           const t = RealFlip.clamp01((tMs || 0) / dur);
           return RealFlip.hermite(p0, p1, (v0 || 0) * (dur / 1000), 0, t);
       },
       // 纯函数：下一页位置（只在书内走；跨书/到头返回 moved:false，交给原有逻辑）
       nextPos: function(pages, ci, pi, delta) {
           const list = pages || [];
           if (delta > 0) {
               const n = (list[ci] || []).length || 1;
               if (pi + 1 < n) return { chapterIdx: ci, pageIdx: pi + 1, moved: true, atStart: false, atEnd: false };
               if (ci + 1 < list.length) return { chapterIdx: ci + 1, pageIdx: 0, moved: true, atStart: false, atEnd: false };
               return { chapterIdx: ci, pageIdx: pi, moved: false, atStart: false, atEnd: true };
           }
           if (pi > 0) return { chapterIdx: ci, pageIdx: pi - 1, moved: true, atStart: false, atEnd: false };
           if (ci > 0) { const n = (list[ci - 1] || []).length || 1; return { chapterIdx: ci - 1, pageIdx: n - 1, moved: true, atStart: false, atEnd: false }; }
           return { chapterIdx: ci, pageIdx: pi, moved: false, atStart: true, atEnd: false };
       },
       reducedMotion: function() {
           try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; }
       },
       isMobileViewport: function() {
           try { return (window.innerWidth || 0) <= 640 || /Mobi|Android|iPhone|iPad|Mobile/i.test(window.navigator ? window.navigator.userAgent : ''); } catch (e) { return false; }
       },
       gridForTier: function(isMobile) { return isMobile ? RealFlip.GRID_MOBILE : RealFlip.GRID_DESKTOP; },
       stageReady: function(appWin) { const st = RealFlip._stage; return !!(st && st.appWin === appWin && !st.animating); },
       isAnimating: function() { return !!(RealFlip._stage && RealFlip._stage.animating); },
       // 单个网格点的形变：x∈[0,1]（0=书脊，1=外缘），y∈[0,1]（上→下），p∈[0,1] 翻页进度，
       // dir=1 向前翻、-1 向后翻，grabH∈[0,1] 抓页面高度。返回 {x, y, z, curl}。
       // 折叠线随 p 横移、随 grabH 倾斜；折叠轴外侧的叶子绕该轴旋转 φ=πp，同时按
       // sin(πp) 卷曲、按 u² 重力下垂；p=0 恒等、p=1 叶子翻到对侧。
       deformPoint: function(x, y, p, dir, grabH) {
           p = RealFlip.clamp01(p);
           const bend = RealFlip.curlBend(p);
           const gh = RealFlip.clamp01(grabH == null ? 0.5 : grabH);
           const tilt = RealFlip.foldTiltDeg(gh) * Math.PI / 180;
           let fx = (dir > 0) ? (1 - p) : p;
           fx = fx + Math.tan(tilt) * (y - 0.5) * 0.35;
           fx = Math.max(0.05, Math.min(0.95, fx));
           const side = (dir > 0) ? (x - fx) : (fx - x);
           if (side <= 0) {
               const bulge = 0.02 * (1 - x) * Math.sin(Math.PI * y);
               const wrinkle = 0.004 * Math.sin(6 * Math.PI * x) * Math.sin(3 * Math.PI * y) * (1 - bend);
               return { x: x, y: y, z: bulge + wrinkle, curl: 0 };
           }
           const span = Math.max(0.001, (dir > 0) ? (1 - fx) : fx);
           const u = RealFlip.clamp01(side / span);
           const phi = Math.PI * p;
           const nx = fx + dir * side * Math.cos(phi);
           let z = side * Math.sin(phi);
           z += bend * RealFlip.curlRadius(p) * Math.sin(Math.PI * Math.min(u * 1.2, 1));
           z -= RealFlip.droop(u, p, gh);
           return { x: nx, y: y, z: z, curl: bend * Math.sin(Math.PI * u) };
       },
       // 页面纹理源：把读书器自己的 DOM 分页内容拼成 SVG foreignObject（无外链）
       buildPageSvg: function(title, paras, pageBg, ink, w, h) {
           const esc = function(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
           const body = (paras || []).map(function(pp) { return '<p style="font-size:34px;line-height:1.9;color:' + ink + ';text-indent:2em;margin:0 0 22px 0;">' + esc(pp) + '</p>'; }).join('');
           return '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '">'
               + '<foreignObject x="0" y="0" width="' + w + '" height="' + h + '">'
               + '<div xmlns="http://www.w3.org/1999/xhtml" style="width:' + w + 'px;height:' + h + 'px;background:' + pageBg + ';padding:52px 56px 52px 84px;box-sizing:border-box;font-family:serif;">'
               + '<div style="font-size:28px;font-weight:700;letter-spacing:4px;color:' + ink + ';margin-bottom:28px;padding-bottom:16px;border-bottom:2px dashed #a9c6d8;">' + esc(title) + '</div>'
               + body + '</div></foreignObject></svg>';
       },
       // SVG foreignObject → Image → 可上纹理的图；失败/超时一律 resolve(null)，不阻塞渲染
       rasterizePage: function(title, paras, pageBg, ink) {
           return new Promise(function(resolve) {
               let done = false;
               const finish = function(v) { if (!done) { done = true; resolve(v); } };
               setTimeout(function() { finish(null); }, 1500);
               try {
                   const svg = RealFlip.buildPageSvg(title, paras, pageBg, ink, 720, 1040);
                   const url = (window.URL && window.URL.createObjectURL) ? window.URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })) : null;
                   if (!url) { finish(null); return; }
                   const img = new Image();
                   img.onload = function() { try { if (window.URL.revokeObjectURL) window.URL.revokeObjectURL(url); } catch (e) {} finish(img); };
                   img.onerror = function() { finish(null); };
                   img.src = url;
               } catch (e) { finish(null); }
           });
       },
       VERT_SRC: 'attribute vec3 a_pos; attribute vec2 a_uv; attribute float a_curl; varying vec2 v_uv; varying float v_curl; void main(){ v_uv = a_uv; v_curl = a_curl; vec2 clip = vec2(a_pos.x * 2.0 - 1.0, 1.0 - a_pos.y * 2.0); gl_Position = vec4(clip.x, clip.y + a_pos.z * 0.10, 0.0, 1.0); }',
       FRAG_SRC: 'precision mediump float; varying vec2 v_uv; varying float v_curl; uniform sampler2D u_tex; uniform float u_bend; uniform float u_foldX; uniform vec3 u_paper; void main(){ vec4 tex = texture2D(u_tex, v_uv); float hemi = 0.78 + 0.22 * (1.0 - v_curl); float spec = 0.06 * v_curl; float foldDist = abs(v_uv.x - u_foldX); float shadow = 0.30 * u_bend * exp(-foldDist * 9.0); vec3 col = tex.rgb * hemi + vec3(spec); col *= (1.0 - shadow); col = mix(col, u_paper * 0.96, 0.04); gl_FragColor = vec4(col, tex.a); }',
       compileShader: function(gl, type, src) {
           try {
               const sh = gl.createShader(type);
               gl.shaderSource(sh, src);
               gl.compileShader(sh);
               if (gl.getShaderParameter && !gl.getShaderParameter(sh, gl.COMPILE_STATUS)) return null;
               return sh;
           } catch (e) { return null; }
       },
       makeTexture: function(gl, img) {
           const tex = gl.createTexture();
           gl.bindTexture(gl.TEXTURE_2D, tex);
           gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
           gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
           gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
           gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
           try {
               if (img) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
               else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([246, 248, 246, 255]));
           } catch (e) {}
           return tex;
       },
       initGL: function(canvas, tier) {
           let gl = null;
           try { gl = canvas.getContext('webgl2', { antialias: true, alpha: true }); } catch (e) { return null; }
           if (!gl) return null;
           try {
               const vs = RealFlip.compileShader(gl, gl.VERTEX_SHADER, RealFlip.VERT_SRC);
               const fs = RealFlip.compileShader(gl, gl.FRAGMENT_SHADER, RealFlip.FRAG_SRC);
               if (!vs || !fs) return null;
               const prog = gl.createProgram();
               gl.attachShader(prog, vs);
               gl.attachShader(prog, fs);
               gl.linkProgram(prog);
               if (gl.getProgramParameter && !gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
               gl.useProgram(prog);
               const cols = tier.cols, rows = tier.rows;
               const n = (cols + 1) * (rows + 1);
               const pos = new Float32Array(n * 3), curl = new Float32Array(n), uv = new Float32Array(n * 2);
               let k = 0;
               for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) { uv[k * 2] = i / cols; uv[k * 2 + 1] = j / rows; k++; }
               const idx = [];
               for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
                   const a = j * (cols + 1) + i, b = a + 1, c = a + cols + 1, d = c + 1;
                   idx.push(a, c, b, b, c, d);
               }
               const bufPos = gl.createBuffer(), bufUv = gl.createBuffer(), bufCurl = gl.createBuffer(), bufIdx = gl.createBuffer();
               gl.bindBuffer(gl.ARRAY_BUFFER, bufUv);
               gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);
               gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bufIdx);
               gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
               const ctx = {
                   gl: gl, prog: prog, tier: tier,
                   mesh: { pos: pos, curl: curl, uv: uv, idx: new Uint16Array(idx) },
                   bufPos: bufPos, bufCurl: bufCurl,
                   locPos: gl.getAttribLocation(prog, 'a_pos'),
                   locUv: gl.getAttribLocation(prog, 'a_uv'),
                   locCurl: gl.getAttribLocation(prog, 'a_curl'),
                   uTex: gl.getUniformLocation(prog, 'u_tex'),
                   uBend: gl.getUniformLocation(prog, 'u_bend'),
                   uFoldX: gl.getUniformLocation(prog, 'u_foldX'),
                   uPaper: gl.getUniformLocation(prog, 'u_paper'),
                   texCur: null, texNext: null
               };
               gl.bindBuffer(gl.ARRAY_BUFFER, bufUv);
               gl.enableVertexAttribArray(ctx.locUv);
               gl.vertexAttribPointer(ctx.locUv, 2, gl.FLOAT, false, 0, 0);
               RealFlip.uploadTextures(ctx);
               return ctx;
           } catch (e) { return null; }
       },
       uploadTextures: function(ctx) {
           const st = RealFlip._stage;
           const key = st && st.data ? st.data.key : '';
           const gl = ctx.gl;
           try {
               const curImg = RealFlip._texCache[key + ':cur'] || null;
               const nextImg = RealFlip._texCache[key + ':next'] || null;
               if (!ctx.texCur) ctx.texCur = RealFlip.makeTexture(gl, curImg);
               else if (curImg) { gl.bindTexture(gl.TEXTURE_2D, ctx.texCur); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, curImg); }
               if (!ctx.texNext) ctx.texNext = RealFlip.makeTexture(gl, nextImg);
               else if (nextImg) { gl.bindTexture(gl.TEXTURE_2D, ctx.texNext); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, nextImg); }
           } catch (e) {}
       },
       deformMesh: function(p, dir, grabH) {
           const st = RealFlip._stage;
           if (!st || !st.glCtx) return;
           const cols = st.tier.cols, rows = st.tier.rows;
           const pos = st.glCtx.mesh.pos, curl = st.glCtx.mesh.curl;
           let k = 0, c = 0;
           for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
               const d = RealFlip.deformPoint(i / cols, j / rows, p, dir, grabH);
               pos[k++] = d.x; pos[k++] = d.y; pos[k++] = d.z; curl[c++] = d.curl;
           }
       },
       uploadMesh: function(ctx) {
           const gl = ctx.gl;
           gl.bindBuffer(gl.ARRAY_BUFFER, ctx.bufPos);
           gl.bufferData(gl.ARRAY_BUFFER, ctx.mesh.pos, gl.DYNAMIC_DRAW);
           gl.enableVertexAttribArray(ctx.locPos);
           gl.vertexAttribPointer(ctx.locPos, 3, gl.FLOAT, false, 0, 0);
           gl.bindBuffer(gl.ARRAY_BUFFER, ctx.bufCurl);
           gl.bufferData(gl.ARRAY_BUFFER, ctx.mesh.curl, gl.DYNAMIC_DRAW);
           gl.enableVertexAttribArray(ctx.locCurl);
           gl.vertexAttribPointer(ctx.locCurl, 1, gl.FLOAT, false, 0, 0);
       },
       drawMesh: function(ctx, tex, p, foldX) {
           const gl = ctx.gl;
           gl.useProgram(ctx.prog);
           gl.activeTexture(gl.TEXTURE0);
           gl.bindTexture(gl.TEXTURE_2D, tex);
           gl.uniform1i(ctx.uTex, 0);
           gl.uniform1f(ctx.uBend, RealFlip.curlBend(p));
           gl.uniform1f(ctx.uFoldX, foldX);
           gl.uniform3f(ctx.uPaper, 0.965, 0.973, 0.965);
           gl.drawElements(gl.TRIANGLES, ctx.mesh.idx.length, gl.UNSIGNED_SHORT, 0);
       },
       // 帧率检测：只在动画循环里记（拖动/悬停的零星绘制不记，避免误判）。
       // 连续 5 帧 >50ms → 切 DOM 兜底并记住（perfFallback），返回 true 表示已切换。
       noteFrame: function(now) {
           const st = RealFlip._stage;
           if (!st || st.mode !== 'gl') return false;
           if (st.lastFrameT) {
               const dt = now - st.lastFrameT;
               if (dt > RealFlip.SLOW_DT_MS) st.slowFrames++; else st.slowFrames = 0;
               if (st.slowFrames >= RealFlip.SLOW_FRAMES_MAX) { RealFlip.switchToDom(); return true; }
           }
           st.lastFrameT = now;
           return false;
       },
       switchToDom: function() {
           const st = RealFlip._stage;
           if (!st || st.mode !== 'gl') return;
           RealFlip.perfFallback = true;
           st.mode = 'dom';
           if (st.canvas) st.canvas.style.display = 'none';
           if (st.stageEl) {
               st.stageEl.dataset.realMode = 'dom';
               const note = st.stageEl.querySelector('.ipb-real-note');
               if (note) note.classList.add('ipb-real-show');
           }
           if (RealFlip.onFallback) { const cb = RealFlip.onFallback; try { cb(); } catch (e) {} }
       },
       ensureTextures: function(data) {
           if (!data) return;
           const jobs = [[data.key + ':cur', data.title, data.paras], [data.key + ':next', data.nextTitle, data.nextParas]];
           jobs.forEach(function(job) {
               if (RealFlip._texCache[job[0]]) return;
               RealFlip.rasterizePage(job[1], job[2], data.pageBg || '#f6f8f6', data.ink || '#26313a').then(function(img) {
                   if (img) RealFlip._texCache[job[0]] = img;
                   const st = RealFlip._stage;
                   if (st && st.mode === 'gl' && st.data && st.data.key === data.key && st.glCtx) {
                       RealFlip.uploadTextures(st.glCtx);
                       RealFlip.drawFrame(st.p || 0, 1, 0.5);
                   }
               }).catch(function() {});
           });
       },
       mountStage: function(appWin, data) {
           const bodyDom = appWin.querySelector('#novel-reader-body');
           if (!bodyDom) return null;
           const stageEl = bodyDom.querySelector('.ipb-real-stage');
           if (!stageEl) return null;
           const canvas = stageEl.querySelector('.ipb-real-gl');
           const mobile = RealFlip.isMobileViewport();
           const tier = mobile ? RealFlip.GRID_MOBILE : RealFlip.GRID_DESKTOP;
           const reduced = RealFlip.reducedMotion();
           let glAvailable = false, glCtx = null;
           try { if (canvas && canvas.getContext) glAvailable = !!canvas.getContext('webgl2'); } catch (e) { glAvailable = false; }
           let mode = 'dom';
           if (glAvailable && !reduced && !RealFlip.perfFallback) {
               if (canvas) { canvas.width = 720; canvas.height = 1040; }
               glCtx = RealFlip.initGL(canvas, tier);
               if (glCtx) mode = 'gl';
           }
           if (mode === 'dom' && canvas) canvas.style.display = 'none';
           if (mode === 'gl' && canvas) canvas.style.display = 'block';
           stageEl.dataset.realMode = mode;
           stageEl.dataset.realTier = mobile ? 'mobile' : 'desktop';
           const note = stageEl.querySelector('.ipb-real-note');
           if (note) note.classList.toggle('ipb-real-show', mode === 'dom' && !glAvailable);
           RealFlip._stage = { appWin: appWin, stageEl: stageEl, canvas: canvas, mode: mode, tier: tier, glCtx: glCtx, data: data || {}, drag: null, animating: false, p: 0, grabH: 0.5, peek: false, slowFrames: 0, lastFrameT: 0 };
           if (mode === 'gl') {
               RealFlip.ensureTextures(data);
               RealFlip.drawFrame(0, 1, 0.5);
           }
           return RealFlip._stage;
       },
       // 画一帧：GL 路径画静态叶 + 卷曲叶；DOM 路径摆 rotateY 的叶子
       drawFrame: function(p, dir, grabH) {
           const st = RealFlip._stage;
           if (!st) return false;
           if (st.mode !== 'gl' || !st.glCtx) { RealFlip.applyDomPose(p, dir, grabH); return false; }
           const gl = st.glCtx.gl;
           try {
               const w = st.canvas.width || 720, h = st.canvas.height || 1040;
               gl.viewport(0, 0, w, h);
               gl.clearColor(0, 0, 0, 0);
               gl.clear(gl.COLOR_BUFFER_BIT);
               RealFlip.deformMesh(0, 1, 0.5);
               RealFlip.uploadMesh(st.glCtx);
               RealFlip.drawMesh(st.glCtx, st.glCtx.texCur, 0, 0.5);
               if (p > 0.001) {
                   RealFlip.deformMesh(p, dir, grabH);
                   RealFlip.uploadMesh(st.glCtx);
                   RealFlip.drawMesh(st.glCtx, st.glCtx.texNext, p, (dir > 0) ? (1 - p) : p);
               }
               return true;
           } catch (e) { RealFlip.switchToDom(); return false; }
       },
       applyDomPose: function(p, dir, grabH) {
           const st = RealFlip._stage;
           if (!st || !st.stageEl) return;
           const leaf = st.stageEl.querySelector('.ipb-real-leaf');
           const sh = st.stageEl.querySelector('.ipb-real-shadow');
           if (!leaf) return;
           if (p <= 0.001 && !st.peek) {
               leaf.classList.remove('ipb-real-show');
               leaf.style.transform = '';
               if (sh) sh.style.opacity = '0';
               return;
           }
           leaf.classList.add('ipb-real-show');
           leaf.style.transition = 'none';
           const angle = dir > 0 ? -170 * p : -180 + 180 * p;
           leaf.style.transform = 'perspective(1200px) rotateY(' + angle.toFixed(1) + 'deg)';
           leaf.style.transformOrigin = 'left center';
           if (sh) sh.style.opacity = (0.35 * RealFlip.curlBend(p)).toFixed(2);
       },
       setPeek: function(on) {
           const st = RealFlip._stage;
           if (!st || st.drag || st.animating) return;
           st.peek = !!on;
           if (st.mode === 'gl' && st.glCtx) { RealFlip.drawFrame(on ? 0.06 : 0, 1, 0.5); return; }
           const leaf = st.stageEl && st.stageEl.querySelector('.ipb-real-leaf');
           if (!leaf) return;
           if (on) {
               leaf.classList.add('ipb-real-show');
               leaf.style.transition = 'transform 0.18s ease';
               leaf.style.transform = 'perspective(1200px) rotateY(-12deg)';
           } else {
               leaf.classList.remove('ipb-real-show');
               leaf.style.transform = '';
           }
       },
       _raf: function(fn) {
           if (typeof requestAnimationFrame !== 'undefined') requestAnimationFrame(fn);
           else setTimeout(fn, 16);
       },
       // 通用动画：从当前 p 到 target，Hermite 把释放速度 v0（进度/秒）带进下落
       animateTo: function(target, dir, grabH, v0, onDone) {
           const st = RealFlip._stage;
           if (!st) { if (onDone) onDone(); return; }
           if (RealFlip.reducedMotion() || RealFlip.flipMs <= 0) {
               st.p = 0;
               RealFlip.drawFrame(0, dir, grabH);
               if (onDone) onDone();
               return;
           }
           if (st.animating) return;
           st.animating = true;
           const fromP = st.p || 0;
           const dist = Math.abs(target - fromP);
           if (dist < 0.005) { st.animating = false; st.p = 0; if (onDone) onDone(); return; }
           const dur = Math.max(120, Math.min(RealFlip.flipMs, RealFlip.flipMs * dist));
           const start = Date.now();
           const stepFn = function() {
               const s2 = RealFlip._stage;
               if (!s2 || RealFlip._stage !== st) return;
               if (RealFlip.noteFrame(Date.now())) { s2.animating = false; return; }
               const el = Date.now() - start;
               const p = RealFlip.hermiteRelease(fromP, v0 || 0, target, dur, el);
               const pc = RealFlip.clamp01(p);
               s2.p = pc;
               RealFlip.drawFrame(pc, dir, grabH);
               if (el >= dur) {
                   s2.animating = false;
                   s2.p = 0;
                   RealFlip.drawFrame(0, dir, grabH);
                   const cb = onDone;
                   if (cb) cb();
               } else RealFlip._raf(stepFn);
           };
           RealFlip._raf(stepFn);
       },
       animateFlip: function(dir, grabH, v0, onDone) { RealFlip.animateTo(1, dir, grabH, v0 || 0, onDone); },
       animateToZero: function(dir, grabH, v0, onDone) { RealFlip.animateTo(0, dir, grabH, -Math.abs(v0 || 0), onDone); },
       // 输入：拖页角 / 点左右半边 / 手机滑动 / 键盘方向键 / 桌面悬停页角
       attachInput: function(appWin, isRealMode) {
           const readerDom = appWin.querySelector('#novel-reader-view');
           const bodyDom = appWin.querySelector('#novel-reader-body');
           if (!readerDom || !bodyDom || readerDom.dataset.realBound) return;
           readerDom.dataset.realBound = '1';
           const doc = bodyDom.ownerDocument;
           const win = doc.defaultView || window;
           bodyDom.addEventListener('pointerdown', function(e) {
               const st = RealFlip._stage;
               if (!st || st.animating) return;
               if (!isRealMode()) return;
               if (e.target && e.target.closest && e.target.closest('button, a, input, textarea, select, .ipb-drawer, .ipb-composer')) return;
               try { const sel = win.getSelection(); if (sel && !sel.isCollapsed) return; } catch (err) {}
               const rect = bodyDom.getBoundingClientRect();
               const gh = rect.height ? RealFlip.clamp01((e.clientY - rect.top) / rect.height) : 0.5;
               st.drag = { x0: e.clientX, y0: e.clientY, t0: Date.now(), lastX: e.clientX, lastT: Date.now(), v: 0, dir: 0, p: 0, atEdge: false, grabH: gh };
               try { if (bodyDom.setPointerCapture && e.pointerId !== undefined) bodyDom.setPointerCapture(e.pointerId); } catch (err) {}
           });
           doc.addEventListener('pointermove', function(e) {
               const st = RealFlip._stage;
               if (!st || !st.drag || st.animating) return;
               if (!isRealMode()) { st.drag = null; return; }
               const d = st.drag;
               const now = Date.now();
               const dx = e.clientX - d.x0;
               if (d.dir === 0 && Math.abs(dx) > 6) {
                   d.dir = dx < 0 ? 1 : -1;
                   if (RealFlip.onFlipStart && !RealFlip.onFlipStart(d.dir)) d.atEdge = true;
               }
               if (d.dir !== 0) {
                   const w = bodyDom.clientWidth || 360;
                   let p = RealFlip.clamp01(Math.abs(dx) / w);
                   if (d.atEdge) p = Math.min(p, 0.12);
                   const dt = Math.max(1, now - d.lastT);
                   d.v = (e.clientX - d.lastX) / dt;
                   d.lastX = e.clientX;
                   d.lastT = now;
                   d.p = p;
                   st.p = p;
                   st.grabH = d.grabH;
                   RealFlip.drawFrame(p, d.dir, d.grabH);
               }
           });
           doc.addEventListener('pointerup', function(e) {
               const st = RealFlip._stage;
               if (!st || !st.drag) return;
               const d = st.drag;
               st.drag = null;
               if (!isRealMode() || st.animating) return;
               const dx = e.clientX - d.x0, dy = e.clientY - d.y0, dt = Date.now() - d.t0;
               if (Math.abs(dx) < RealFlip.TAP_PX && Math.abs(dy) < RealFlip.TAP_PX && dt < 500) {
                   const rect = bodyDom.getBoundingClientRect();
                   const w = bodyDom.clientWidth || 360;
                   const x = e.clientX - rect.left;
                   if (RealFlip.onTap) {
                       if (x < w * 0.14) RealFlip.onTap(-1);
                       else if (x > w * 0.86) RealFlip.onTap(1);
                   }
                   return;
               }
               if (d.dir === 0) return;
               const wpx = bodyDom.clientWidth || 360;
               const vProg = Math.min(6, Math.abs(d.v) / wpx * 1000);
               if (!d.atEdge && (d.p > RealFlip.COMMIT_P || Math.abs(d.v) > RealFlip.FLING_V)) {
                   RealFlip.animateFlip(d.dir, d.grabH, vProg, function() { if (RealFlip.onCommit) RealFlip.onCommit(d.dir); });
               } else {
                   RealFlip.animateToZero(d.dir, d.grabH, vProg);
               }
           });
           appWin.addEventListener('keydown', function(e) {
               if (!isRealMode()) return;
               if (e.target && e.target.closest && e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
               const k = e.key;
               if (k === 'ArrowRight' || k === 'ArrowDown' || k === 'PageDown') {
                   if (e.preventDefault) e.preventDefault();
                   if (RealFlip.onTap) RealFlip.onTap(1);
               } else if (k === 'ArrowLeft' || k === 'ArrowUp' || k === 'PageUp') {
                   if (e.preventDefault) e.preventDefault();
                   if (RealFlip.onTap) RealFlip.onTap(-1);
               }
           });
           bodyDom.addEventListener('mousemove', function(e) {
               const st = RealFlip._stage;
               if (!st || st.drag || st.animating) return;
               if (!isRealMode()) return;
               try { if (win.matchMedia && !win.matchMedia('(hover: hover)').matches) return; } catch (err) {}
               const rect = bodyDom.getBoundingClientRect();
               const w = bodyDom.clientWidth || 360, h = bodyDom.clientHeight || 520;
               const x = e.clientX - rect.left, y = e.clientY - rect.top;
               RealFlip.setPeek(x > w - 70 && (y < 90 || y > h - 90));
           });
           bodyDom.addEventListener('mouseleave', function() { RealFlip.setPeek(false); });
       }
   };
   window.RealFlip = RealFlip;

/* ── IndexedDB：段落正文与图片、分页缓存（localStorage 只存小元数据）── */
var idb = (function () {
  var dbp = null;
  var name = 'study-reader-cache-' + generation;
  function open() {
    if (dbp) return dbp;
    dbp = new Promise(function (resolve) {
      try {
        if (typeof indexedDB === 'undefined') { resolve(null); return; }
        var req = indexedDB.open(name, 1);
        req.onupgradeneeded = function () {
          try { req.result.createObjectStore('pagebreaks', { keyPath: 'key' }); } catch (e) {}
          try { req.result.createObjectStore('paragraphs', { keyPath: 'key' }); } catch (e) {}
          try { req.result.createObjectStore('images', { keyPath: 'key' }); } catch (e) {}
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { resolve(null); };
      } catch (e) { resolve(null); }
    });
    return dbp;
  }
  function put(store, key, value) {
    return open().then(function (db) {
      if (!db) return false;
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(store, 'readwrite');
          tx.objectStore(store).put({ key: key, value: value });
          tx.oncomplete = function () { resolve(true); }; tx.onerror = function () { resolve(false); };
        } catch (e) { resolve(false); }
      });
    });
  }
  function get(store, key) {
    return open().then(function (db) {
      if (!db) return null;
      return new Promise(function (resolve) {
        try {
          var req = db.transaction(store, 'readonly').objectStore(store).get(key);
          req.onsuccess = function () { resolve(req.result ? req.result.value : null); };
          req.onerror = function () { resolve(null); };
        } catch (e) { resolve(null); }
      });
    });
  }
  function clearAll() {
    return open().then(function (db) {
      if (!db) return;
      ['pagebreaks', 'paragraphs', 'images'].forEach(function (s) {
        try { db.transaction(s, 'readwrite').objectStore(s).clear(); } catch (e) {}
      });
    });
  }
  function clearPages() {
    /* 只清分页缓存；图片库不动——恢复备份也不应把已导入的配图清掉 */
    return open().then(function (db) {
      if (!db) return;
      ['pagebreaks', 'paragraphs'].forEach(function (s) {
        try { db.transaction(s, 'readwrite').objectStore(s).clear(); } catch (e) {}
      });
    });
  }
  return { put: put, get: get, clearAll: clearAll, clearPages: clearPages, name: name };
})();

/* 配图持久化：图片 dataURL 只活在 IndexedDB（images 库），不进 localStorage——
 * 大图塞进 novel_store_v1 会超配额，整次保存静默失败，书和图一起丢。
 * imagesPersisted 记哪些书的图已落库，Store.save 只对未落库的补写一次。 */
var imagesPersisted = {};
var persistImages = function (book) {
  if (!book || !book._images || !Object.keys(book._images).length) return;
  if (imagesPersisted[book.id]) return;
  imagesPersisted[book.id] = 1;
  idb.put('images', book.id, book._images).catch(function () { imagesPersisted[book.id] = 0; });
};
/* 按 [IMG:名] 取图：先全路径，再文件名，再扫一遍文件名匹配（兼容老书标记） */
var imgSrcFor = function (book, name) {
  var imgs = (book && book._images) || {};
  if (imgs[name]) return imgs[name];
  var base = epubBaseName(name);
  if (imgs[base]) return imgs[base];
  var keys = Object.keys(imgs);
  for (var i = 0; i < keys.length; i++) { if (epubBaseName(keys[i]) === base) return imgs[keys[i]]; }
  return '';
};

/* ── 书架 Store：novel_store_v1 一字不改 ── */
var BOOK_COLORS = ['#1e2748', '#7d94a6', '#5b7fa6', '#c98a9e', '#a8b8d0', '#4a6a8a', '#d0a0ae', '#5a72b0'];
var colorForBook = function (book) { var t = String((book && (book.title || book.id)) || ''), h = 0; for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0; return BOOK_COLORS[h % BOOK_COLORS.length]; };
var Store = {
  books: [], folders: [],
  load: function () {
    try {
      var raw = lsRaw(STORE_KEY); if (!raw) return;
      var data = JSON.parse(raw) || {};
      if (Array.isArray(data.books)) {
        Store.books = data.books.filter(function (b) { return b && b.id !== 'book_default_1'; });
        Store.books.forEach(function (b) {
          if (!b.color) b.color = colorForBook(b);
          if (!b.goal || typeof b.goal !== 'object') b.goal = { percent: 100, pages: null };
        });
      }
      if (Array.isArray(data.folders)) Store.folders = data.folders;
    } catch (e) {}
  },
  save: function () {
    /* _images 不进 localStorage（见 persistImages 说明）；先把图补写进 IndexedDB 再存元数据 */
    Store.books.forEach(function (b) { persistImages(b); });
    var books = Store.books.map(function (b) {
      var c = {}; Object.keys(b).forEach(function (k) { if (k !== '_images') c[k] = b[k]; }); return c;
    });
    return lsSet(STORE_KEY, { books: books, folders: Store.folders });
  },
  /* 重进后从 IndexedDB 把图读回内存；返回恢复了几本书的图（没有 IndexedDB 时返回 0） */
  restoreImages: function () {
    var jobs = Store.books.filter(function (b) { return !b._images || !Object.keys(b._images).length; }).map(function (b) {
      return idb.get('images', b.id).then(function (imgs) {
        if (imgs && Object.keys(imgs).length) { b._images = imgs; imagesPersisted[b.id] = 1; return 1; }
        return 0;
      }).catch(function () { return 0; });
    });
    if (!jobs.length) return Promise.resolve(0);
    return Promise.all(jobs).then(function (rs) { return rs.reduce(function (s, n) { return s + n; }, 0); });
  },
  get: function (id) { for (var i = 0; i < Store.books.length; i++) if (Store.books[i].id === id) return Store.books[i]; return null; },
  add: function (book) { Store.books.unshift(book); Store.save(); return book; },
  remove: function (id) {
    Store.books = Store.books.filter(function (b) { return b.id !== id; });
    Store.save();
    var c = Comments.load(); delete c[id]; Comments.save(c);
  }
};
Store.load();
var coversMap = function () { return lsGet(COVERS_KEY, {}) || {}; };
var coverFor = function (book) { var m = coversMap(); return (book && m[book.id]) || (book && book.cover) || ''; };

/* ── 批注：新模型 coread_comments_v1 ──
 * {id, book_id, paragraph_idx, sel_start_idx, sel_end_idx, sel_end_para_idx,
 *  selected_text, from_who, content, created_at, reply_to}；
 * 回复是 reply_to 指向上级 id 的同表批注。 */
var Comments = {
  load: function () { return lsGet(COMMENTS_KEY, {}) || {}; },
  save: function (all) { return lsSet(COMMENTS_KEY, all); },
  forBook: function (bookId) { var all = Comments.load(); return (all[bookId] || []).slice().sort(function (a, b) { return (a.created_at || 0) - (b.created_at || 0); }); },
  add: function (c) {
    var all = Comments.load();
    if (!all[c.book_id]) all[c.book_id] = [];
    all[c.book_id].push(c); Comments.save(all); return c;
  },
  del: function (bookId, id) {
    var all = Comments.load();
    all[bookId] = (all[bookId] || []).filter(function (c) { return c.id !== id && c.reply_to !== id; });
    Comments.save(all);
  },
  countForBook: function (bookId) { return Comments.forBook(bookId).length; }
};
/* 迁移：novel_annotations_v1 旧批注 → 新模型；旧键原样保留作备份，不删除。
 * 旧键 "<bookId>::<chapterIdx>"，值 [{id, quote, anchor, note, who, ts, replies, aiReply}]。
 * anchor 是旧章内段序，换算成全书段序 = 该章起始段 + anchor。 */
var chapterStartParas = function (book) {
  var chs = NovelReaderCore.splitChapters(book.content || '', book.title);
  var starts = [], n = 0;
  chs.forEach(function (ch) { starts.push(n); n += (ch.paras || []).length; });
  return { chapters: chs, starts: starts };
};
var migrateAnnotations = function () {
  var seen = lsGet(MIGRATED_IDS_KEY, {}) || {};
  var old = lsGet(ANNOT_KEY, {}) || {};
  var all = Comments.load();
  var added = 0;
  Object.keys(old).forEach(function (key) {
    var m = /^(.*)::(\d+)$/.exec(key); if (!m) return;
    var bookId = m[1], chIdx = parseInt(m[2], 10);
    var book = Store.get(bookId); if (!book) return;
    var starts = chapterStartParas(book).starts;
    var base = starts[chIdx] || 0;
    (old[key] || []).forEach(function (a) {
      if (!a || !a.id || seen[a.id]) return;
      seen[a.id] = 1;
      var fromWho = a.who === 'char' ? settings.charName : settings.humanName;
      var paraIdx = base + (typeof a.anchor === 'number' ? a.anchor : 0);
      var c = {
        id: a.id, book_id: bookId, paragraph_idx: paraIdx,
        sel_start_idx: 0, sel_end_idx: (a.quote || '').length, sel_end_para_idx: paraIdx,
        selected_text: a.quote || '', from_who: fromWho,
        content: a.note || '', created_at: a.ts || Date.now(), reply_to: null
      };
      if (!all[bookId]) all[bookId] = [];
      all[bookId].push(c); added++;
      (a.replies || []).forEach(function (r) {
        var rc = {
          id: uid('c'), book_id: bookId, paragraph_idx: paraIdx,
          sel_start_idx: 0, sel_end_idx: (a.quote || '').length, sel_end_para_idx: paraIdx,
          selected_text: a.quote || '', from_who: (r.who === 'char' ? settings.charName : settings.humanName),
          content: r.text || '', created_at: r.ts || Date.now(), reply_to: a.id
        };
        all[bookId].push(rc); added++;
      });
      if (a.aiReply) {
        all[bookId].push({
          id: uid('c'), book_id: bookId, paragraph_idx: paraIdx,
          sel_start_idx: 0, sel_end_idx: (a.quote || '').length, sel_end_para_idx: paraIdx,
          selected_text: a.quote || '', from_who: settings.charName,
          content: String(a.aiReply), created_at: (a.ts || Date.now()) + 1, reply_to: a.id
        });
        added++;
      }
    });
  });
  if (added) Comments.save(all);
  lsSet(MIGRATED_IDS_KEY, seen);
  return added;
};
migrateAnnotations();

/* ── 段落：全文仍在 novel_store_v1，按需解析；[IMG:名] 为图片占位段 ── */
var parasCache = {};
var getParas = function (book) {
  if (!book) return [];
  var ck = book.id + ':' + String(book.content || '').length;
  if (parasCache[ck]) return parasCache[ck];
  var info = chapterStartParas(book);
  var paras = [];
  info.chapters.forEach(function (ch, ci) {
    (ch.paras || []).forEach(function (text) {
      paras.push({ text: String(text), chapterIdx: ci, chapterTitle: ch.title, globalIdx: paras.length });
    });
  });
  parasCache[ck] = paras;
  idb.put('paragraphs', book.id, paras.map(function (p) { return p.text; })).catch(function () {});
  return paras;
};
var tocFor = function (book) {
  var info = chapterStartParas(book);
  return info.chapters.map(function (ch, i) { return { title: ch.title, chapterIdx: i, paragraph_idx: info.starts[i] || 0 }; });
};

/* ── 分页：隐藏测量容器按真实样式量段落（Range 二分行尾切点）── */
var pageCache = {}; /* key -> pages */
var pageCacheKey = function (bookId) { return 'pagebreaks-v3-' + bookId + '-fs' + settings.fontSize; };
var measureCharsPerLine = function (fontSize, width) {
  try {
    var host = document.createElement('div');
    host.style.cssText = 'position:absolute;left:-99999px;top:0;width:' + width + 'px;visibility:hidden;pointer-events:none;';
    host.style.fontSize = fontSize + 'px';
    host.style.fontFamily = '"Noto Serif SC", serif';
    host.style.lineHeight = (fontSize * (1.6 + (settings.lineH - 1) * 0.3)) + 'px';
    host.style.letterSpacing = ((settings.letterSp - 1) * 2) + 'px';
    document.body.appendChild(host);
    var probe = document.createElement('span');
    probe.textContent = '测';
    host.appendChild(probe);
    var r0 = probe.getBoundingClientRect();
    if (!r0 || !r0.height) { document.body.removeChild(host); return null; }
    var lineH = r0.height;
    var full = document.createElement('div');
    full.textContent = new Array(201).join('测');
    host.appendChild(full);
    var range = document.createRange();
    var lo = 1, hi = 200, best = 22;
    range.setStart(full.firstChild, 0);
    var firstTop = null;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      range.setEnd(full.firstChild, mid);
      var rects = range.getClientRects();
      var h = 0, top = 0;
      if (rects.length) { h = rects[rects.length - 1].bottom - rects[0].top; top = rects[0].top; }
      if (firstTop === null) firstTop = top;
      if (h <= lineH * 1.1) { best = mid; lo = mid + 1; } else hi = mid - 1;
    }
    document.body.removeChild(host);
    return { charsPerLine: Math.max(8, best), lineHeight: lineH };
  } catch (e) { return null; }
};
var computePages = function (book, width, height) {
  var paras = getParas(book);
  var key = pageCacheKey(book.id);
  var cached = pageCache[key];
  if (cached && cached.paraCount === paras.length && Math.abs(cached.width - width) <= 2 && Math.abs(cached.height - height) <= 80) return cached.pages;
  var measured = measureCharsPerLine(settings.fontSize, Math.max(200, width - 32));
  var cpl, lpp;
  if (measured) {
    cpl = measured.charsPerLine;
    var lineH = measured.lineHeight;
    var availH = Math.max(200, height - 120);
    lpp = Math.max(8, Math.floor(availH / lineH));
  } else { cpl = 22; lpp = 28; } /* 兜底 28 行 × 22 字 */
  var texts = paras.map(function (p) { return p.text; });
  var pages = NovelReaderCore.fallbackPages(texts, cpl, lpp);
  pageCache[key] = { pages: pages, paraCount: paras.length, width: width, height: height, fontSize: settings.fontSize };
  idb.put('pagebreaks', key, { pages: pages, paraCount: paras.length, width: width, height: height, fontSize: settings.fontSize }).catch(function () {});
  return pages;
};
var anchorToPage = function (pages, paraIdx, offset) {
  var best = 0;
  for (var i = 0; i < pages.length; i++) {
    var pg = pages[i];
    if (pg.paragraph_idx < paraIdx || (pg.paragraph_idx === paraIdx && pg.offset <= (offset || 0))) best = i; else break;
  }
  return best;
};
var pageToAnchor = function (pages, pageIdx) {
  var pg = pages[clamp(pageIdx, 0, pages.length - 1)] || { paragraph_idx: 0, offset: 0 };
  return { paragraph_idx: pg.paragraph_idx, offset: pg.offset || 0 };
};
var pctForPage = function (pages, pageIdx) {
  if (!pages.length) return 0;
  return Math.round(((pageIdx + 1) / pages.length) * 1000) / 10;
};

/* ── 阅读钟：仅可见 + 聚焦时计；>5s 间隔丢弃；单标签页租约；跨午夜按日切分 ── */
var Clock = {
  bookId: null, accSec: 0, lastTick: 0, timer: null, lease: null,
  start: function (bookId) {
    Clock.stop(true);
    Clock.bookId = bookId; Clock.accSec = 0; Clock.lastTick = Date.now();
    try {
      Clock.lease = 'tab_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      var cur = null;
      try { cur = JSON.parse(sessionStorage.getItem('coread_clock_lease') || 'null'); } catch (e) {}
      if (!cur || (Date.now() - cur.ts > 10000)) { try { sessionStorage.setItem('coread_clock_lease', JSON.stringify({ tab: Clock.lease, ts: Date.now() })); } catch (e) {} }
    } catch (e) {}
    Clock.timer = setInterval(Clock.tick, 1000);
  },
  tick: function () {
    if (!Clock.bookId) return;
    try {
      var lease = JSON.parse(sessionStorage.getItem('coread_clock_lease') || 'null');
      if (lease && lease.tab && lease.tab !== Clock.lease) return; /* 租约在别的标签页 */
      if (lease) { lease.ts = Date.now(); sessionStorage.setItem('coread_clock_lease', JSON.stringify(lease)); }
    } catch (e) {}
    if (typeof document !== 'undefined' && document.hidden) { Clock.lastTick = Date.now(); return; }
    if (typeof document !== 'undefined' && document.hasFocus && !document.hasFocus()) { Clock.lastTick = Date.now(); return; }
    var now = Date.now();
    if (now - Clock.lastTick > 5000) { Clock.lastTick = now; return; } /* 间隔丢弃 */
    Clock.accSec += (now - Clock.lastTick) / 1000;
    Clock.lastTick = now;
    if (Clock.accSec >= 30) Clock.flush();
  },
  flush: function () {
    if (!Clock.bookId || Clock.accSec < 1) return;
    var mins = Clock.accSec / 60;
    Clock.accSec = 0;
    var stats = lsGet(STATS_KEY, {}) || {};
    stats[Clock.bookId] = Math.round(((stats[Clock.bookId] || 0) + mins) * 10) / 10;
    lsSet(STATS_KEY, stats);
    var daily = lsGet(DAILY_KEY, {}) || {};
    if (!daily.days) daily.days = {};
    daily.days[todayKey()] = Math.round(((daily.days[todayKey()] || 0) + mins) * 10) / 10;
    lsSet(DAILY_KEY, daily);
  },
  stop: function (keepBook) {
    if (Clock.timer) { clearInterval(Clock.timer); Clock.timer = null; }
    Clock.flush();
    if (!keepBook) Clock.bookId = null;
  }
};

/* ── 统计：今日 / 累计 / 连续天数（≥60 秒才算阅读日）；每本书第一次读完日期 MIN 保留 ── */
var Stats = {
  human: function () {
    var daily = lsGet(DAILY_KEY, {}) || {};
    var days = daily.days || {};
    var today = Math.round(((days[todayKey()] || 0)) * 10) / 10;
    var total = 0; Object.keys(days).forEach(function (k) { total += (days[k] || 0); });
    total = Math.round(total * 10) / 10;
    var streak = 0; var d = new Date();
    for (var i = 0; i < 365; i++) {
      var k = todayKey(d);
      if ((days[k] || 0) >= 1) { streak++; d.setDate(d.getDate() - 1); }
      else if (i === 0) { d.setDate(d.getDate() - 1); }
      else break;
    }
    var perBook = lsGet(STATS_KEY, {}) || {};
    return { todayMin: today, totalMin: Math.round(total * 10) / 10, streakDays: streak, perBook: perBook };
  },
  ai: function () {
    /* AI 统计只显示真实来源：char 批注 / 置物架读完记录；没有就诚实空态 */
    var charComments = 0, charBooks = {};
    Object.keys(Comments.load()).forEach(function (bid) {
      (Comments.load()[bid] || []).forEach(function (c) { if (c.from_who === settings.charName) { charComments++; charBooks[bid] = 1; } });
    });
    var shelf = lsGet('groupp_shelf_v1', null) || {};
    var shelfDone = (shelf.status === 'done' && shelf.bookId) ? 1 : 0;
    var firstFinish = {};
    Store.books.forEach(function (b) { if (b.finishedAt) firstFinish[b.id] = b.finishedAt; });
    return { charComments: charComments, charBooks: Object.keys(charBooks).length, shelfDone: shelfDone, firstFinish: firstFinish };
  },
  markFinished: function (book) {
    if (!book.finishedAt) { book.finishedAt = todayKey(); Store.save(); }
  }
};

/* ── 关门锁：本地约定锁（无服务端，无强制力）──
 * 只拦 char 的读书 / 批注 / AI 回复，不拦人类。 */
var Door = {
  isClosed: function () { var d = lsGet(DOOR_KEY, null) || {}; return !!d.closed; },
  set: function (closed) { lsSet(DOOR_KEY, { closed: !!closed, at: Date.now() }); }
};

/* ── char 共读：只认 coread_char_v1 真实记录 + groupp_shelf_v1 真实状态 ── */
var CharRead = {
  forBook: function (bookId) {
    var m = lsGet(CHAR_KEY, {}) || {};
    var rec = m[bookId] || null;
    var shelf = lsGet('groupp_shelf_v1', null) || {};
    if (!rec && shelf.bookId === bookId) {
      rec = { pct: 0, chapterIdx: 0, pageIdx: 0, fromShelf: true, shelfStatus: shelf.status || '' };
      var paras = null;
      try { var b = Store.get(bookId); if (b) paras = getParas(b); } catch (e) {}
      if (paras && paras.length) rec.pct = Math.round(((shelf.paraIdx || 0) + 1) / paras.length * 1000) / 10;
    }
    return rec;
  }
};

/* ── 阅读器状态 ── */
var Reader = {
  bookId: null, pages: [], pageIdx: 0, returnPoint: null,
  view: 'now', /* now | shelf | store | settings | reader */
  fromTab: 'now', /* 从哪个 tab 进的阅读器，退出时回哪 */
  prevView: 'now', /* 进设置页之前在哪页，设置返回用 */
  shelfFilter: 'all', /* 书库筛选：all | want | done | books | audio | pdf | sample | col:<id> */
  focusLine: 0, sel: null, unread: 0,
  open: function (bookId) {
    var book = Store.get(bookId); if (!book) return false;
    migrateAnnotations();
    Reader.bookId = bookId; Reader.view = 'reader'; Reader.returnPoint = null;
    var win = document.querySelector('.sys-app-window[data-app-sandbox="novel"]');
    var w = (win && win.clientWidth) || 360, h = (win && win.clientHeight) || 640;
    Reader.pages = computePages(book, w, h);
    var pos = book.readPos || { paragraph_idx: 0, offset: 0 };
    Reader.pageIdx = anchorToPage(Reader.pages, pos.paragraph_idx, pos.offset);
    Clock.start(bookId);
    return true;
  },
  close: function () { Clock.stop(); Reader.bookId = null; Reader.view = Reader.fromTab || 'now'; Reader.sel = null; },
  savePos: function () {
    var book = Store.get(Reader.bookId); if (!book || !Reader.pages.length) return;
    var anchor = pageToAnchor(Reader.pages, Reader.pageIdx);
    book.readPos = anchor;
    var pct = pctForPage(Reader.pages, Reader.pageIdx);
    book.progress = NovelReaderCore.formatProgress(pct);
    if (pct >= 100) Stats.markFinished(book);
    Store.save();
  },
  goPage: function (d) {
    if (!Reader.pages.length) return;
    Reader.pageIdx = clamp(Reader.pageIdx + d, 0, Reader.pages.length - 1);
    Reader.savePos();
  },
  jumpToAnchor: function (paraIdx, offset) {
    if (!Reader.pages.length) return;
    Reader.pageIdx = anchorToPage(Reader.pages, paraIdx, offset || 0);
    Reader.savePos();
  }
};

/* 新批注通知：轮询本地批注，from_who != 人类名的才算新批注 */
var seenComments = function () { return lsGet(SEEN_KEY, {}) || {}; };
var pollNewComments = function (win) {
  if (!win || Reader.view !== 'reader' || !Reader.bookId) return;
  var seen = seenComments();
  var fresh = 0;
  Comments.forBook(Reader.bookId).forEach(function (c) {
    if (c.from_who !== settings.humanName && !seen[c.id]) fresh++;
  });
  Reader.unread = fresh;
  var pill = win.querySelector('#coread-new-pill');
  if (pill) { pill.style.display = fresh ? '' : 'none'; pill.textContent = '有 ' + fresh + ' 条新批注'; }
};
var markCommentsRead = function () {
  var seen = seenComments();
  Comments.forBook(Reader.bookId || '').forEach(function (c) { seen[c.id] = 1; });
  lsSet(SEEN_KEY, seen);
  Reader.unread = 0;
};

/* ── 渲染 ── */
var FUNCTION_WORDS = { '的': 1, '了': 1, '在': 1, '是': 1, '和': 1, '与': 1, '或': 1, '但': 1, '而': 1, '就': 1, '都': 1, '也': 1, '还': 1, '把': 1, '被': 1, '给': 1, '对': 1, '从': 1, '向': 1, '往': 1, '当': 1, '以': 1, '及': 1, '呢': 1, '吗': 1, '吧': 1, '啊': 1, '着': 1, '过': 1, '这': 1, '那': 1, '我': 1, '你': 1, '他': 1, '她': 1, '它': 1, '们': 1, '个': 1, '只': 1, '很': 1, '更': 1, '最': 1, '不': 1, '没': 1, '有': 1, '会': 1, '能': 1, '要': 1, '去': 1, '来': 1 };
var segmentText = function (text) {
  if (!settings.seg) return [{ t: text, word: false }];
  try {
    if (typeof Intl !== 'undefined' && Intl.Segmenter) {
      var seg = new Intl.Segmenter('zh', { granularity: 'word' });
      var out = [];
      seg.segment(text).forEach(function (s) { out.push({ t: s.segment, word: !!s.isWordLike }); });
      return out;
    }
  } catch (e) {}
  return String(text).split('').map(function (ch) { return { t: ch, word: /[\u3400-\u9fff]/.test(ch) }; });
};
var styleBlock = '<style>'
  + '.sys-app-window[data-app-sandbox="novel"] *{box-sizing:border-box}'
  + '.sys-app-window[data-app-sandbox="novel"] .novel-wrapper{position:absolute;top:0;left:0;width:100%;height:100%;background:var(--app-bg,#ffffff);color:var(--app-text,#25262a);font-family:"Noto Serif SC",serif;display:flex;flex-direction:column;overflow:hidden;--mdm-ink:#1e2748;--mdm-silver:#bfc8e0;--mdm-paper:#fbf9f4;--mdm-lotus:#e8c9d0}'
  + '.cr-top{display:flex;align-items:center;gap:8px;padding:calc(var(--sys-island-safe-top,52px) + 6px) 16px 10px 56px;border-bottom:1px solid var(--app-line,#e5e5e5)}'
  + '.cr-title{font-family:"Cormorant Garamond","Noto Serif SC",serif;font-size:22px;font-weight:700;color:var(--mdm-ink,#1e2748);flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
  + '.cr-avatar{width:36px;height:36px;border-radius:50%;border:1px solid var(--app-line,#e5e5e5);background:var(--mdm-paper,#fbf9f4);color:var(--mdm-ink,#1e2748);cursor:pointer;flex:none;padding:0;overflow:hidden;display:flex;align-items:center;justify-content:center;font-size:16px;font-weight:700}'
  + '.cr-avatar img{width:100%;height:100%;object-fit:cover;display:block}'
  + '.cr-top-back{flex:none}'
  + '.cr-top-back,.cr-rhead [data-action="reader-exit"]{min-height:44px;min-width:44px;font-size:16px}'
  + '.cr-reading .cr-tabbar{display:none}'
  + '.cr-jumpbar{display:flex;justify-content:center;padding:8px 12px;border-bottom:1px solid rgba(128,128,128,.18)}'
  + '.cr-now-card{display:flex;gap:14px;background:var(--mdm-paper,#fbf9f4);border:1px solid var(--app-line,#e5e5e5);border-radius:14px;padding:14px;margin-bottom:12px}'
  + '.cr-now-cover{width:76px;flex:none;aspect-ratio:2/3;border-radius:8px;background:var(--mdm-ink,#1e2748);color:#fff;display:flex;align-items:center;justify-content:center;text-align:center;padding:6px;font-size:12px;background-size:cover;background-position:center}'
  + '.cr-now-info{flex:1;min-width:0;display:flex;flex-direction:column}'
  + '.cr-now-title{font-size:17px;font-weight:700;color:var(--mdm-ink,#1e2748);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
  + '.cr-now-sub{font-size:13px;color:var(--app-muted,#6e6e6e);margin-top:4px}'
  + '.cr-goal{background:#fff;border:1px solid var(--app-line,#e5e5e5);border-radius:14px;padding:18px 16px;margin-bottom:12px;text-align:center}'
  + '.cr-goal-title{font-size:24px;font-weight:700;color:var(--mdm-ink,#1e2748)}'
  + '.cr-goal-sub{font-size:13px;color:var(--app-muted,#6e6e6e);line-height:1.7;margin:6px 0 14px}'
  + '.cr-goal-ring{position:relative;width:132px;height:132px;margin:0 auto}'
  + '.cr-goal-num{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center}'
  + '.cr-goal-num b{font-size:30px;color:var(--mdm-ink,#1e2748);line-height:1}'
  + '.cr-goal-num span{font-size:12px;color:var(--app-muted,#6e6e6e);margin-top:4px}'
  + '.cr-goal-target{display:flex;align-items:center;justify-content:center;gap:10px;font-size:14px;margin-top:12px}'
  + '.cr-goal-step{width:30px;height:30px;border-radius:50%;border:1px solid var(--app-line,#e5e5e5);background:#fff;font-size:16px;cursor:pointer;color:var(--mdm-ink,#1e2748)}'
  + '.cr-goal .cr-goal-store{display:block;width:100%;margin-top:16px;background:var(--mdm-ink,#1e2748);color:#fff;border:none;border-radius:999px;padding:12px 0;font-size:15px;font-weight:700;cursor:pointer}'
  + '.cr-week{display:flex;justify-content:space-between;margin-top:18px;padding:0 6px}'
  + '.cr-week-day{display:flex;flex-direction:column;align-items:center;gap:6px;font-size:11px;color:var(--app-muted,#6e6e6e)}'
  + '.cr-week-dot{width:26px;height:26px;border-radius:50%;border:1.5px solid var(--mdm-silver,#bfc8e0);background:#fff}'
  + '.cr-week-dot.done{background:var(--mdm-ink,#1e2748);border-color:var(--mdm-ink,#1e2748)}'
  + '.cr-week-dot.future{opacity:.35}'
  + '.cr-week-note{font-size:12px;color:var(--app-muted,#6e6e6e);margin-top:12px;line-height:1.7}'
  + '.cr-chips{display:flex;gap:8px;overflow-x:auto;padding:2px 0 12px;-webkit-overflow-scrolling:touch}'
  + '.cr-chip{flex:none;border:1px solid var(--app-line,#e5e5e5);background:#fff;color:var(--app-text,#25262a);border-radius:999px;padding:6px 12px;font-size:13px;cursor:pointer;white-space:nowrap}'
  + '.cr-chip.on{background:var(--mdm-ink,#1e2748);color:#fff;border-color:var(--mdm-ink,#1e2748)}'
  + '.cr-toolbar{display:flex;gap:8px;align-items:center;margin-bottom:12px}'
  + '.cr-toolbar .cr-btn{flex:none}'
  + '.cr-col-head{font-size:13px;font-weight:700;color:var(--mdm-ink,#1e2748);margin:6px 0 8px}'
  + '.cr-btn{border:1px solid var(--app-line,#e5e5e5);background:var(--app-card,#fff);color:var(--app-text,#25262a);border-radius:999px;padding:6px 12px;font-size:13px;cursor:pointer}'
  + '.cr-btn:disabled{opacity:.45;cursor:not-allowed}'
  + '.cr-btn.primary{background:var(--mdm-ink,#1e2748);color:#fff;border-color:var(--mdm-ink,#1e2748)}'
  + '.cr-body{flex:1;overflow-y:auto;padding:14px 16px 90px}'
  + '.cr-shelf{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}'
  + '@media (min-width:600px){.sys-app-window[data-app-sandbox="novel"] .cr-shelf{grid-template-columns:repeat(4,1fr)}}'
  + '@media (min-width:900px){.sys-app-window[data-app-sandbox="novel"] .cr-shelf{grid-template-columns:repeat(5,1fr)}}'
  + '.cr-book{cursor:pointer}'
  + '.cr-cover{width:100%;aspect-ratio:2/3;border-radius:8px;background:var(--mdm-paper,#fbf9f4);border:1px solid var(--app-line,#e5e5e5);display:flex;align-items:center;justify-content:center;text-align:center;padding:8px;font-size:13px;color:var(--mdm-ink,#1e2748);position:relative;overflow:hidden;background-size:cover;background-position:center}'
  + '.cr-badge{position:absolute;top:4px;right:4px;background:var(--mdm-lotus,#e8c9d0);color:var(--mdm-ink,#1e2748);border-radius:999px;font-size:10px;padding:1px 6px}'
  + '.cr-book-t{font-size:12px;margin-top:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
  + '.cr-book-p{font-size:11px;color:var(--app-muted,#6e6e6e)}'
  + '.bs3d-frame{position:relative;overflow:hidden;touch-action:pan-y;user-select:none;-webkit-user-select:none;margin:6px 0 4px}'
  + '.bs3d-stage{position:absolute;left:50%;top:50%;width:0;height:var(--h);transform:translate(-50%,-50%) scale(1)}'
  + '.bs3d-frame.bs3d-overflow{mask-image:linear-gradient(90deg,transparent,#000 28px,#000 calc(100% - 28px),transparent);-webkit-mask-image:linear-gradient(90deg,transparent,#000 28px,#000 calc(100% - 28px),transparent)}'
  + '.bs3d-row{position:absolute;top:0;left:0;width:0;height:var(--h);margin:0;padding:0;list-style:none;perspective:1600px;perspective-origin:0 50%}'
  + '.bs3d-book{position:absolute;top:0;left:0;width:var(--th);height:var(--h);transform-style:preserve-3d;transition:transform .5s ease;will-change:transform}'
  + '.bs3d-frame.bs3d-has-open .bs3d-book{transition-delay:.08s}'
  + '.bs3d-frame.bs3d-drag .bs3d-book{transition:none}'
  + '.bs3d-book.bs3d-open{z-index:3}'
  + '.bs3d-book.bs3d-closing{z-index:2}'
  + '.bs3d-pic{position:absolute;inset:0;pointer-events:none;transform-style:preserve-3d}'
  + '.bs3d-pull{position:absolute;top:0;left:0;width:var(--th);height:var(--h);transform-style:preserve-3d;transform-origin:50% 100% 0;transition:transform .42s ease}'
  + '.bs3d-book.bs3d-open .bs3d-pull{transform:translateZ(40px)}'
  + '@media (hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference){.bs3d-book:not(.bs3d-open):hover .bs3d-pull{transform:translateY(-8px) translateZ(10px) rotateX(-5deg)}}'
  + '.bs3d-shadow{position:absolute;top:calc(var(--h) - 12px);left:0;width:var(--cv);height:28px;z-index:-1;background:radial-gradient(closest-side,rgba(0,0,0,.42),rgba(0,0,0,0));opacity:0;transform:scaleX(.6);transition:opacity .42s ease,transform .42s ease;pointer-events:none}'
  + '.bs3d-book.bs3d-open .bs3d-shadow{opacity:1;transform:scaleX(1)}'
  + '.bs3d-tilt{position:absolute;top:0;left:0;width:var(--th);height:var(--h);transform-style:preserve-3d;transform-origin:calc(var(--cv)/2) 50% 0;transform:rotateX(var(--tx,0deg)) rotateY(var(--ty,0deg));transition:transform .12s ease-out}'
  + '.bs3d-turn{position:absolute;top:0;left:0;width:var(--th);height:var(--h);transform-style:preserve-3d;transform-origin:calc(var(--th)/2) 50% calc(var(--cv)/-2);transition:transform .5s ease}'
  + '.bs3d-frame.bs3d-has-open .bs3d-turn{transition-delay:.08s}'
  + '.bs3d-book.bs3d-open .bs3d-turn{transform:translate3d(var(--turn),0,var(--turn)) rotateY(-90deg)}'
  + '.bs3d-spine{position:absolute;top:0;left:0;width:var(--th);height:var(--h);display:flex;flex-direction:column;align-items:center;overflow:hidden;border-radius:2px;padding:12px 0;backface-visibility:hidden;background-image:linear-gradient(90deg,rgba(0,0,0,.28),rgba(255,255,255,.14) 28%,rgba(255,255,255,0) 55%,rgba(0,0,0,.22))}'
  + '.bs3d-spine-rule{position:absolute;left:4px;right:4px;height:1px;background:currentColor;opacity:.3}'
  + '.bs3d-spine-author{position:relative;max-height:30%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-size:11px;text-transform:uppercase;letter-spacing:.14em;opacity:.75;writing-mode:vertical-rl}'
  + '.bs3d-spine-title{position:relative;margin-top:12px;flex:1;min-height:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-size:14px;line-height:1;writing-mode:vertical-rl}'
  + '.bs3d-shade{position:absolute;inset:0;background:#000;pointer-events:none;transition:opacity .5s ease}'
  + '.bs3d-spine .bs3d-shade{opacity:0}'
  + '.bs3d-book.bs3d-open .bs3d-spine .bs3d-shade{opacity:.5}'
  + '.bs3d-cover{position:absolute;top:0;left:0;width:var(--cv);height:var(--h);display:flex;flex-direction:column;justify-content:space-between;overflow:hidden;border-radius:2px 3px 3px 2px;padding:20px;text-align:left;backface-visibility:hidden;transform:translateX(var(--th)) rotateY(90deg);transform-origin:0 50%;background-size:cover;background-position:center}'
  + '.bs3d-cover .bs3d-shade{opacity:.5}'
  + '.bs3d-book.bs3d-open .bs3d-cover .bs3d-shade{opacity:0}'
  + '.bs3d-cover-hinge{position:absolute;inset:0;pointer-events:none;background:linear-gradient(90deg,rgba(0,0,0,.35),rgba(255,255,255,.1) 3%,rgba(0,0,0,.12) 5%,rgba(0,0,0,0) 9%)}'
  + '.bs3d-cover-title{position:relative;font-size:20px;line-height:1.3;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}'
  + '.bs3d-cover-author{position:relative;font-size:11px;text-transform:uppercase;letter-spacing:.14em;opacity:.75}'
  + '.bs3d-info{position:relative;margin:auto -8px -8px;background:rgba(251,249,244,.94);color:#1e2748;border-radius:8px;padding:8px 10px;pointer-events:none;font-size:12px;line-height:1.5}'
  + '.bs3d-info-t{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:700}'
  + '.bs3d-info-s{display:block;color:#6e6e6e;font-size:11px}'
  + '.bs3d-info .bs3d-manage{pointer-events:auto;margin-top:6px;padding:2px 10px;font-size:11px}'
  + '.bs3d-book:not(.bs3d-open) .bs3d-manage{pointer-events:none}'
  + '.bs3d-cover-top{position:relative;display:block}'
  + '.bs3d-hit{position:absolute;top:0;left:0;width:var(--th);height:var(--h);border:0;background:transparent;padding:0;cursor:pointer;outline:none}'
  + '.bs3d-book.bs3d-open .bs3d-hit{width:var(--cv)}'
  + '.bs3d-book:focus-within .bs3d-spine,.bs3d-book:focus-within .bs3d-cover{outline:2px solid var(--mdm-ink,#1e2748);outline-offset:2px}'
  + '.bs3d-hint{position:absolute;left:0;right:0;bottom:0;text-align:center;font-size:12px;color:var(--app-muted,#6e6e6e);padding:6px 0 2px}'
  + '.bs3d-reduced .bs3d-book,.bs3d-reduced .bs3d-turn,.bs3d-reduced .bs3d-pull{transition:none}'
  + '.bs3d-reduced .bs3d-book.bs3d-open .bs3d-turn{transform:none}'
  + '.bs3d-reduced .bs3d-cover{transform:none;opacity:0;transition:opacity .2s ease}'
  + '.bs3d-reduced .bs3d-book.bs3d-open .bs3d-cover{opacity:1}'
  + '.bs3d-reduced .bs3d-book.bs3d-open .bs3d-spine{opacity:0;transition:opacity .2s ease}'
  + '.bs3d-reduced .bs3d-shade{display:none}'
  + '.bs3d-reduced .bs3d-book.bs3d-open .bs3d-pull{transform:none}'
  + '.cr-empty{text-align:center;color:var(--app-muted,#6e6e6e);padding:48px 20px;line-height:1.9;font-size:14px}'
  + '.cr-banner{background:var(--mdm-paper,#fbf9f4);border:1px solid var(--mdm-lotus,#e8c9d0);border-radius:10px;padding:10px 12px;font-size:13px;margin-bottom:12px;line-height:1.7}'
  + '.cr-tabbar{position:absolute;left:0;right:0;bottom:0;display:flex;border-top:1px solid var(--app-line,#e5e5e5);background:var(--app-bg,#fff);padding:8px 8px calc(10px + env(safe-area-inset-bottom,0px))}'
  + '.cr-tab{flex:1;text-align:center;font-size:12px;padding:8px 0;cursor:pointer;color:var(--app-muted,#6e6e6e);border-radius:10px}'
  + '.cr-tab.on{color:var(--mdm-ink,#1e2748);font-weight:700;background:var(--mdm-paper,#fbf9f4)}'
  + '.cr-reader{position:absolute;inset:0;background:var(--app-bg,#fff);display:flex;flex-direction:column;z-index:5}'
  + '.cr-reader.night{background:#1e2748;color:#ece9e0}'
  + '.cr-reader.night .cr-rbody,.cr-reader.night .cr-rhead{background:#1e2748;color:#ece9e0}'
  + '.cr-rhead{display:flex;align-items:center;gap:8px;padding:calc(var(--sys-island-safe-top,52px) + 4px) 12px 8px;border-bottom:1px solid rgba(128,128,128,.18)}'
  + '.cr-rbody{flex:1;overflow-y:auto;padding:18px 20px 12px;font-size:17px;line-height:1.9;position:relative}'
  + '.cr-rbody p{margin:0 0 1em;text-indent:2em;position:relative;word-break:break-word}'
  + '.cr-rbody p.cr-chapter{text-indent:0;font-weight:700;text-align:center;margin:1em 0}'
  + '.cr-rbody img.cr-img{max-width:100%;max-height:62vh;object-fit:contain;display:block;margin:0 auto 1em}'
  + '.cr-hl-user{background:hsla(340,50%,82%,0.5);background:linear-gradient(transparent 38%,hsla(340,50%,82%,0.55) 38%,hsla(340,50%,82%,0.55) 100%);position:relative}'
  + '.cr-hl-ai{background:linear-gradient(transparent 38%,hsla(245,35%,82%,0.55) 38%,hsla(245,35%,82%,0.55) 100%);position:relative}'
  + '.cr-dot{position:absolute;left:-14px;top:2px;width:7px;height:7px;border-radius:50%}'
  + '.cr-dot.user{background:hsl(35,45%,55%)}.cr-dot.ai{background:hsl(245,30%,60%)}'
  + '.cr-para-dot{position:absolute;left:-4px;top:8px;width:8px;height:8px;border-radius:50%}'
  + '.cr-rfoot{display:flex;align-items:center;gap:10px;padding:10px 14px calc(12px + env(safe-area-inset-bottom,0px));border-top:1px solid rgba(128,128,128,.18)}'
  + '.cr-nav{width:36px;height:36px;border-radius:50%;border:1px solid rgba(128,128,128,.3);background:transparent;font-size:18px;cursor:pointer;color:inherit}'
  + '.cr-progress{flex:1;height:3px;background:rgba(128,128,128,.25);border-radius:2px;overflow:hidden}.cr-progress i{display:block;height:100%;background:var(--mdm-ink,#1e2748)}'
  + '.cr-drawer{position:absolute;left:0;right:0;bottom:0;max-height:72%;background:rgba(255,255,255,.82);backdrop-filter:blur(40px);-webkit-backdrop-filter:blur(40px);border-top:1px solid var(--app-line,#e5e5e5);border-radius:18px 18px 0 0;padding:14px 16px calc(16px + env(safe-area-inset-bottom,0px));overflow-y:auto;display:none;z-index:8;color:#25262a}'
  + '.cr-drawer.open{display:block}'
  + '.cr-cmt{padding:10px 0;border-bottom:1px solid var(--app-line,#e5e5e5);line-height:1.7;font-size:14px}'
  + '.cr-cmt .who{font-size:12px;color:var(--app-muted,#6e6e6e);display:flex;align-items:center;gap:6px}'
  + '.cr-cmt .wdot{width:7px;height:7px;border-radius:50%;display:inline-block}'
  + '.cr-cmt.reply{margin-left:28px}'
  + '.cr-cmt .q{color:var(--app-muted,#6e6e6e);font-size:12px}'
  + '.cr-cmt .row-user{background:rgba(232,201,208,.28);border-radius:8px;padding:2px 6px}'
  + '.cr-cmt .row-ai{background:rgba(191,200,224,.30);border-radius:8px;padding:2px 6px}'
  + '.cr-pill{position:absolute;right:14px;bottom:76px;background:var(--mdm-ink,#1e2748);color:#fff;border-radius:999px;padding:8px 14px;font-size:13px;cursor:pointer;z-index:9;box-shadow:0 4px 16px rgba(0,0,0,.18)}'
  + '.cr-modal{position:absolute;inset:0;background:rgba(18,20,28,.36);display:none;align-items:flex-end;z-index:10}'
  + '.cr-modal.open{display:flex}'
  + '.cr-modal.open{animation:bs051-scrim-in .4s cubic-bezier(.215,.61,.355,1) both}'
  + '.cr-modal.open .cr-sheet{animation:bs051-in .4s cubic-bezier(.215,.61,.355,1) backwards}'
  + '.cr-sheet{background:#fff;color:#25262a;border-radius:18px 18px 0 0;width:100%;padding:16px;max-height:80%;overflow-y:auto}'
  + '.cr-sheet textarea,.cr-sheet input[type=text]{width:100%;border:1px solid var(--app-line,#e5e5e5);border-radius:10px;padding:10px;font-size:14px;font-family:inherit}'
  + '.cr-row{display:flex;gap:8px;align-items:center;margin:10px 0;font-size:14px}'
  + '.cr-row label{flex:1}'
  + '.cr-toast{position:absolute;left:50%;bottom:90px;transform:translateX(-50%);background:rgba(30,39,72,.92);color:#fff;padding:8px 14px;border-radius:999px;font-size:13px;display:none;z-index:12;white-space:nowrap}'
  + '.cr-ruler{position:absolute;left:0;right:0;pointer-events:none;z-index:6}'
  + '.cr-ruler .bar{position:absolute;left:8px;right:8px;border:1.5px solid var(--mdm-ink,#1e2748);border-radius:6px}'
  + '.cr-dim{position:absolute;inset:0;background:#000;pointer-events:none;z-index:7}'
  + '.cr-stat-card{background:var(--mdm-paper,#fbf9f4);border:1px solid var(--app-line,#e5e5e5);border-radius:12px;padding:14px;margin-bottom:10px}'
  + '.cr-stat-num{font-size:26px;font-weight:700;color:var(--mdm-ink,#1e2748)}'
  + '</style>';

var renderView = function () {
  return styleBlock
    + '<div class="novel-wrapper">'
    + '<div class="cr-top"><button type="button" class="cr-btn cr-top-back" id="coread-top-back" data-action="settings-back" style="display:none">‹ 返回</button><span class="cr-title" id="coread-top-title">图书</span>'
    + '<button type="button" class="cr-avatar" id="coread-avatar" data-action="open-settings" aria-label="设置"></button></div>'
    + '<div class="cr-body" id="coread-body"></div>'
    + '<div class="cr-tabbar">'
    + '<div class="cr-tab" data-action="tab" data-tab="now">正在阅读</div>'
    + '<div class="cr-tab" data-action="tab" data-tab="shelf">书库</div>'
    + '<div class="cr-tab" data-action="tab" data-tab="store">图书商店</div>'
    + '</div>'
    + '<div class="novel-reader-view cr-reader" id="novel-reader-view" style="display:none"></div>'
    + '<div class="cr-modal" id="coread-modal"><div class="cr-sheet" id="coread-sheet"></div></div>'
    + '<div class="cr-toast" id="coread-toast"></div>'
    + '<input type="file" id="coread-file-input" accept=".txt,.md,.markdown,.epub,text/plain,text/markdown,application/epub+zip" multiple style="display:none">'
    + '<input type="file" id="coread-restore-input" accept=".json,application/json" style="display:none">'
    + '</div>';
};

/* 头像圆标：沿用手机现有的头像（phone_token_stats_v1 里存的头像），没有就用你的名字首字，不画新头像 */
var avatarHtml = function () {
  var url = '';
  try { url = JSON.parse(localStorage.getItem('phone_token_stats_v1') || '{}').avatar || ''; } catch (e) {}
  if (url) return '<img src="' + esc(url) + '" alt="">';
  return esc(String(settings.humanName || '我').slice(0, 1));
};
var VIEW_TITLES = { now: '正在阅读', shelf: '书库', store: '图书商店', settings: '设置', reader: '图书' };
var syncTop = function (win) {
  var title = win.querySelector('#coread-top-title');
  if (title) title.textContent = VIEW_TITLES[Reader.view] || '图书';
  var back = win.querySelector('#coread-top-back');
  if (back) back.style.display = Reader.view === 'settings' ? '' : 'none';
  /* 设置页自带 ‹ 返回 时，窗口加标记让 css/00 的去重规则藏掉注入的全局返回钮（一页只留一个返回入口） */
  win.classList.toggle('cr-in-settings', Reader.view === 'settings');
  var av = win.querySelector('#coread-avatar');
  if (av) { av.style.display = Reader.view === 'settings' ? 'none' : ''; av.innerHTML = avatarHtml(); }
  win.querySelectorAll('.cr-tab').forEach(function (t) { t.classList.toggle('on', t.getAttribute('data-tab') === Reader.view); });
};
var hideReader = function (win) {
  var rv = win.querySelector('#novel-reader-view'); if (rv) rv.style.display = 'none';
  var w = win.querySelector('.novel-wrapper'); if (w) w.classList.remove('cr-reading');
};
var refreshView = function (win) {
  if (Reader.view === 'reader') { renderReader(win); return; }
  if (Reader.view === 'settings') { renderSettings(win); return; }
  switchTab(win, Reader.view || 'now');
};
var fmtMin = function (m) { var v = Math.round((m || 0) * 10) / 10; return (v % 1 === 0) ? String(v) : v.toFixed(1); };

var toast = function (win, msg) {
  var t = win && win.querySelector('#coread-toast');
  if (!t) { try { alert(msg); } catch (e) {} return; }
  t.textContent = msg; t.style.display = 'block';
  setTimeout(function () { t.style.display = 'none'; }, 2200);
};
var openSheet = function (win, html) {
  var m = win.querySelector('#coread-modal'), s = win.querySelector('#coread-sheet');
  if (!m || !s) return;
  s.innerHTML = '<div class="bs051-grab"></div>' + html; m.classList.add('open');
  if (window.BS051) window.BS051.attach(s, { onClose: function () { closeSheet(win); }, scrim: m });
};
var closeSheet = function (win) {
  var m = win && win.querySelector('#coread-modal'); if (!m) return;
  var s = win.querySelector('#coread-sheet');
  if (window.BS051 && s && m.classList.contains('open')) window.BS051.closeAnimated(s, function () { m.classList.remove('open'); }, m);
  else m.classList.remove('open');
};

/* ── 正在阅读页：当前在读书 + 阅读目标卡（Apple Books Mac 版式）+ 最近批注 + 统计 ── */
var currentBook = function () {
  if (!Store.books.length) return null;
  /* 正在读 = 未读完里进度最大的；全读完了就取最新导入的那本（按钮会变“再读一遍”） */
  var best = null, bestPct = -1;
  Store.books.forEach(function (b) {
    if (b.finishedAt) return;
    var p = NovelReaderCore.parseProgress(b.progress || '已读 0%');
    if (p > bestPct) { bestPct = p; best = b; }
  });
  if (best) return best;
  return Store.books[0];
};
/* 本周日～六每天的阅读分钟（真实 read_daily_v1，没有就 0） */
var weekDays = function () {
  var daily = lsGet(DAILY_KEY, {}) || {};
  var days = daily.days || {};
  var today = new Date(); today.setHours(0, 0, 0, 0);
  var sunday = new Date(today); sunday.setDate(today.getDate() - today.getDay());
  var out = [];
  for (var i = 0; i < 7; i++) {
    var d = new Date(sunday); d.setDate(sunday.getDate() + i);
    var k = todayKey(d);
    out.push({ label: ['日', '一', '二', '三', '四', '五', '六'][i], key: k, mins: days[k] || 0, done: (days[k] || 0) >= 1, future: d.getTime() > today.getTime() });
  }
  return out;
};
/* 统计卡（原 coread 统计页的全部内容，改放正在阅读页底部）：每日/累计/连续天数、
 * 每本书第一次读完日期、人类/AI 切换、AI 阅读日志；数字全是真实记录，没有就诚实 0。 */
var statsCardHtml = function () {
  var h = Stats.human(), ai = Stats.ai();
  var view = settings.statsView;
  var html = '<div class="cr-stat-card"><div style="display:flex;gap:8px;align-items:center"><b style="flex:1">阅读统计</b>'
    + '<button type="button" class="cr-btn' + (view === 'human' ? ' primary' : '') + '" data-action="stats-view" data-v="human" style="padding:4px 10px;font-size:12px">人类</button>'
    + '<button type="button" class="cr-btn' + (view === 'ai' ? ' primary' : '') + '" data-action="stats-view" data-v="ai" style="padding:4px 10px;font-size:12px">AI</button>'
    + '<button type="button" class="cr-btn" data-action="stats-layout" style="padding:4px 10px;font-size:12px">版式：' + esc(settings.statsLayout) + '</button></div>';
  if (view === 'human') {
    html += '<div style="display:flex;gap:12px;margin-top:12px">'
      + '<div style="flex:1"><div style="font-size:12px;color:var(--app-muted,#6e6e6e)">今日阅读</div><div class="cr-stat-num">' + fmtMin(h.todayMin) + ' 分钟</div></div>'
      + '<div style="flex:1"><div style="font-size:12px;color:var(--app-muted,#6e6e6e)">累计阅读</div><div class="cr-stat-num">' + fmtMin(h.totalMin) + ' 分钟</div></div>'
      + '<div style="flex:1"><div style="font-size:12px;color:var(--app-muted,#6e6e6e)">连续天数</div><div class="cr-stat-num">' + h.streakDays + ' 天</div></div></div>';
    var rows = Store.books.map(function (b) {
      return '<div style="padding:8px 0;border-top:1px solid var(--app-line,#e5e5e5);font-size:13px;line-height:1.8"><b>' + esc(b.title || '未命名') + '</b><br>累计 ' + fmtMin(h.perBook[b.id] || 0) + ' 分钟 · ' + esc(b.progress || '已读 0%') + (b.finishedAt ? '<br>第一次读完：' + esc(b.finishedAt) : '<br>尚未读完') + '</div>';
    }).join('');
    html += rows || '<div style="font-size:13px;color:var(--app-muted,#6e6e6e);margin-top:10px">还没有书，也就没有按书统计。</div>';
  } else {
    html += '<div style="font-size:13px;font-weight:700;margin-top:12px">AI 阅读日志</div>';
    if (!ai.charComments && !ai.shelfDone) {
      html += '<div style="font-size:13px;color:var(--app-muted,#6e6e6e);margin-top:8px;line-height:1.8">暂无 AI 阅读记录。<br>AI 统计只显示真实来源：char 的批注、置物架读完记录。没有就不编数字。</div>';
    } else {
      html += '<div style="display:flex;gap:12px;margin-top:8px"><div style="flex:1"><div style="font-size:12px;color:var(--app-muted,#6e6e6e)">char 批注</div><div class="cr-stat-num">' + ai.charComments + ' 条</div><div style="font-size:12px">涉及 ' + ai.charBooks + ' 本书</div></div>'
        + '<div style="flex:1"><div style="font-size:12px;color:var(--app-muted,#6e6e6e)">置物架读完</div><div class="cr-stat-num">' + ai.shelfDone + ' 本</div></div></div>';
    }
    var fin = Object.keys(ai.firstFinish).map(function (bid) {
      var b = Store.get(bid); return '<div style="padding:8px 0;border-top:1px solid var(--app-line,#e5e5e5);font-size:13px"><b>' + esc(b ? b.title : bid) + '</b><br>第一次读完：' + esc(ai.firstFinish[bid]) + '</div>';
    }).join('');
    html += fin;
  }
  html += '</div>';
  return html;
};
var renderNow = function (win) {
  var body = win.querySelector('#coread-body'); if (!body) return;
  var closed = Door.isClosed();
  var html = '';
  if (closed) html += '<div class="cr-banner">已关门（本地约定锁，只拦 char 的读书 / 批注，不拦人类）。char 进度、char 批注与 AI 回复已停用；点右上头像进设置可开门。</div>';
  var cur = currentBook();
  if (!cur) {
    html += '<div class="cr-empty">还没有在读的书<br>书架是空的，先去书库导入一本吧。</div>'
      + '<div style="text-align:center"><button type="button" class="cr-btn primary" data-action="tab" data-tab="shelf">去书库选书</button></div>';
  } else {
    var pct = NovelReaderCore.parseProgress(cur.progress || '已读 0%');
    var cov = coverFor(cur);
    var coverHtml = cov
      ? '<div class="cr-now-cover" style="background-image:url(' + esc(cov) + ')"></div>'
      : '<div class="cr-now-cover">' + esc(String(cur.title || '未命名').slice(0, 8)) + '</div>';
    html += '<div class="cr-now-card">' + coverHtml
      + '<div class="cr-now-info"><div class="cr-now-title">' + esc(cur.title || '未命名') + '</div>'
      + '<div class="cr-now-sub">图书 · ' + pct + '%</div>'
      + '<div class="cr-progress" style="margin-top:8px"><i style="width:' + pct + '%"></i></div>'
      + '<div style="margin-top:10px"><button type="button" class="cr-btn primary" data-action="open-book" data-book="' + esc(cur.id) + '">' + (pct >= 100 ? '再读一遍' : (pct > 0 ? '继续阅读' : '开始阅读')) + '</button></div>'
      + '</div></div>';
  }
  /* 阅读目标卡：Apple Books Mac「阅读目标」版式——大字标题 + 今日圆环 + 探索书店 + 本周圆圈 */
  var h = Stats.human();
  var goal = settings.dailyGoalMin || 5;
  var todayMin = h.todayMin || 0;
  var prog = goal > 0 ? Math.min(1, todayMin / goal) : 0;
  var C = 2 * Math.PI * 52;
  var week = weekDays();
  var weekRead = week.filter(function (d) { return d.done; }).length;
  var weekNote = (h.totalMin <= 0 && weekRead === 0)
    ? '还没有阅读记录，连续 0 天。读满 1 分钟就算一天。'
    : ('本周已读 ' + weekRead + ' 天 · 已连续阅读 ' + h.streakDays + ' 天。');
  html += '<div class="cr-goal"><div class="cr-goal-title">阅读目标</div>'
    + '<div class="cr-goal-sub">找一本好书，设定一个目标，养成每天阅读的习惯。</div>'
    + '<div class="cr-goal-ring"><svg width="132" height="132" viewBox="0 0 132 132"><circle cx="66" cy="66" r="52" fill="none" stroke="#eef0f5" stroke-width="10"/><circle cx="66" cy="66" r="52" fill="none" stroke="#1e2748" stroke-width="10" stroke-linecap="round" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + (C * (1 - prog)).toFixed(1) + '" transform="rotate(-90 66 66)"/></svg>'
    + '<div class="cr-goal-num"><b>' + fmtMin(todayMin) + '</b><span>分钟</span></div></div>'
    + '<div class="cr-goal-target"><span>今日目标 ' + goal + ' 分钟</span>'
    + '<button type="button" class="cr-goal-step" data-action="goal-dec" aria-label="目标减 5 分钟">−</button>'
    + '<button type="button" class="cr-goal-step" data-action="goal-inc" aria-label="目标加 5 分钟">＋</button></div>'
    + '<button type="button" class="cr-goal-store" data-action="tab" data-tab="store">探索书店</button>'
    + '<div class="cr-week">' + week.map(function (d) {
      return '<div class="cr-week-day"><span class="cr-week-dot' + (d.done ? ' done' : '') + (d.future ? ' future' : '') + '"></span>' + d.label + '</div>';
    }).join('') + '</div>'
    + '<div class="cr-week-note">' + weekNote + '</div></div>';
  /* 最近批注（真批注，没有就诚实空态） */
  var allMap = Comments.load();
  var all = [];
  Object.keys(allMap).forEach(function (bid) { (allMap[bid] || []).forEach(function (c) { all.push(c); }); });
  all.sort(function (a, b) { return (b.created_at || 0) - (a.created_at || 0); });
  var recent = all.slice(0, 3);
  html += '<div class="cr-stat-card"><b>最近批注</b>';
  if (!recent.length) html += '<div style="font-size:13px;color:var(--app-muted,#6e6e6e);margin-top:8px;line-height:1.8">还没有批注。打开一本书，选中一段文字就可以写批注。</div>';
  else recent.forEach(function (c) {
    var b = Store.get(c.book_id);
    html += '<div style="padding:8px 0;border-top:1px solid var(--app-line,#e5e5e5);font-size:13px;line-height:1.7">'
      + '<div style="font-size:12px;color:var(--app-muted,#6e6e6e)">' + esc(b ? (b.title || '未命名') : '') + ' · ' + esc(c.from_who) + '</div>'
      + (c.selected_text ? '<div style="color:var(--app-muted,#6e6e6e)">“' + esc(String(c.selected_text).slice(0, 60)) + '”</div>' : '')
      + '<div>' + esc(c.content || '') + '</div></div>';
  });
  html += '</div>';
  html += statsCardHtml();
  body.innerHTML = html;
  syncTop(win);
};

/* ── 书库页：Mac 版左侧边栏的收藏分类，手机上改成顶部筛选 chips ── */
var SHELF_FILTERS = [
  { id: 'all', name: '全部' },
  { id: 'want', name: '欲读清单' },
  { id: 'done', name: '已读完' },
  { id: 'books', name: '图书' },
  { id: 'audio', name: '有声书' },
  { id: 'pdf', name: 'PDF' },
  { id: 'sample', name: '我的试读版' }
];
var shelfFilteredBooks = function () {
  var f = Reader.shelfFilter || 'all';
  if (f === 'all' || f === 'books') return Store.books.slice();
  if (f === 'want') return Store.books.filter(function (b) { return NovelReaderCore.parseProgress(b.progress || '已读 0%') <= 0 && !b.finishedAt; });
  if (f === 'done') return Store.books.filter(function (b) { return !!b.finishedAt || NovelReaderCore.parseProgress(b.progress || '已读 0%') >= 100; });
  if (f === 'audio' || f === 'pdf' || f === 'sample') return [];
  if (f.indexOf('col:') === 0) {
    var col = null;
    Store.folders.forEach(function (fd) { if (fd.id === f.slice(4)) col = fd; });
    if (!col) return [];
    return Store.books.filter(function (b) { return (col.bookIds || []).indexOf(b.id) !== -1; });
  }
  return Store.books.slice();
};
var shelfEmptyText = function () {
  var f = Reader.shelfFilter || 'all';
  if (!Store.books.length) return '书架还是空的<br>还没有导入任何书。<br><br>点「+ 导入图书」导入 .txt / .md / .epub，<br>或粘贴一段文字新建一本书。<br>书只存在你的本机，不会凭空出现。';
  if (f === 'want') return '欲读清单是空的<br>还没有没开始读的书。';
  if (f === 'done') return '还没有读完的书<br>读完一本，这里的清单就会多一本。';
  if (f === 'audio') return '还没有有声书<br>导入只支持 .txt / .md / .epub，没有音频书可读。';
  if (f === 'pdf') return '还没有 PDF<br>导入只支持 .txt / .md / .epub，PDF 读不了。';
  if (f === 'sample') return '还没有试读版<br>这里还没有任何试读版。';
  if (f.indexOf('col:') === 0) return '这个藏书还是空的<br>在书的「管理」里可以把书加进来。';
  return '书架还是空的';
};
/* ── 书库 3D 书脊架：beUI Bookshelf 的原生翻译 ────────────────────────────
   书脊在前一排；点书脊把它抽出、90° 转成封面，邻书让位；再点封面打开。
   不用 React/motion：几何与时序照 beUI 的 layoutShelf / PULL / TURN / LAG
   （抽出先、转后 0.08s；合上反过来），用 CSS 3D + transition 实现。
   声音默认关（beUI 默认）。进度 / 批注数 / 管理留在抽出的封面卡片上。 */
var BS3D = { h: 280, th: 36, gap: 3, ogap: 16, pull: 40 };
BS3D.cover = Math.round(BS3D.h * 0.68);
BS3D.turn = (BS3D.cover - BS3D.th) / 2;
var bs3dReadable = function (color) {
  var m = String(color || '').trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!m) return '#ffffff';
  var hex = m[1].length === 3 ? m[1].split('').map(function (c) { return c + c; }).join('') : m[1];
  var r = parseInt(hex.slice(0, 2), 16) / 255, g = parseInt(hex.slice(2, 4), 16) / 255, b = parseInt(hex.slice(4, 6), 16) / 255;
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) > 0.55 ? '#1c1917' : '#fafaf9';
};
var bs3dLayout = function (n, openIdx) {
  var slots = [], x = 0;
  for (var i = 0; i < n; i++) {
    var open = i === openIdx;
    if (i > 0) x += (open || i - 1 === openIdx) ? BS3D.ogap : BS3D.gap;
    slots.push(x);
    x += open ? BS3D.cover : BS3D.th;
  }
  return { slots: slots, width: x };
};
var bs3dClamp = function (v, lo, hi) { return Math.min(hi, Math.max(lo, v)); };
var bs3dObserver = null;
var mountSpineShelf = function (win, books) {
  var frame = win.querySelector('#coread-spine-shelf');
  if (!frame || !books.length) return;
  if (bs3dObserver) { try { bs3dObserver.disconnect(); } catch (e) {} bs3dObserver = null; }
  var reduce = false;
  try { reduce = !!(win.matchMedia && win.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}
  if (reduce) frame.classList.add('bs3d-reduced');
  var stage = frame.querySelector('.bs3d-stage');
  var items = Array.prototype.slice.call(frame.querySelectorAll('.bs3d-book'));
  var buttons = items.map(function (li) { return li.querySelector('.bs3d-hit'); });
  var openIdx = -1, closingIdx = -1, pan = 0, frameW = 0, fit = 1, visible = 0, rowX = 0;
  var closed = bs3dLayout(books.length, -1);
  var measure = function () {
    frameW = frame.clientWidth || 320;
    fit = Math.min(1, frameW / closed.width);
    visible = frameW / fit;
    frame.style.height = ((BS3D.h + 64) * fit) + 'px';
    frame.classList.toggle('bs3d-overflow', closed.width + BS3D.cover + 2 * BS3D.ogap > visible);
  };
  var shelfOf = function () { return bs3dLayout(books.length, openIdx); };
  var panBounds = function () {
    var shelf = shelfOf();
    if (!(openIdx >= 0 && shelf.width > visible)) return { min: 0, max: 0, over: false };
    return { min: visible / 2 - shelf.width - rowX, max: -visible / 2 - rowX, over: true };
  };
  var paint = function (clampPan) {
    var shelf = shelfOf();
    if (clampPan) { var b = panBounds(); pan = bs3dClamp(pan, b.min, b.max); }
    stage.style.transform = 'translate(-50%,-50%) scale(' + fit + ')';
    items.forEach(function (li, i) {
      li.style.transform = 'translateX(' + (rowX + shelf.slots[i] + pan) + 'px)';
      li.classList.toggle('bs3d-open', i === openIdx);
      li.classList.toggle('bs3d-closing', i === closingIdx);
      if (buttons[i]) buttons[i].setAttribute('aria-pressed', i === openIdx ? 'true' : 'false');
    });
    frame.classList.toggle('bs3d-has-open', openIdx >= 0);
  };
  var layout = function () {
    var shelf = shelfOf();
    rowX = -shelf.width / 2;
    if (openIdx >= 0 && shelf.width > visible) {
      var center = shelf.slots[openIdx] + BS3D.cover / 2;
      rowX = bs3dClamp(-center, visible / 2 - shelf.width, -visible / 2);
    }
  };
  var apply = function () { layout(); paint(true); };
  var setOpen = function (idx) {
    if (idx === openIdx) return;
    closingIdx = openIdx;
    openIdx = idx;
    pan = 0;
    apply();
    if (closingIdx >= 0) {
      var c = closingIdx;
      setTimeout(function () { if (closingIdx === c) { closingIdx = -1; paint(false); } }, 650);
    }
  };
  buttons.forEach(function (btn, i) {
    if (!btn) return;
    btn.addEventListener('click', function () {
      if (i === openIdx) {
        if (Reader.view !== 'reader') Reader.fromTab = Reader.view || 'now';
        if (Reader.open(books[i].id)) renderReader(win);
      } else setOpen(i);
    });
    btn.addEventListener('pointermove', function (e) {
      if (reduce || e.pointerType !== 'mouse' || i !== openIdx) return;
      var r = btn.getBoundingClientRect();
      if (!r.width) return;
      var px = bs3dClamp((e.clientX - r.left) / r.width, 0, 1);
      var py = bs3dClamp((e.clientY - r.top) / r.height, 0, 1);
      var tilt = items[i].querySelector('.bs3d-tilt');
      if (tilt) { tilt.style.setProperty('--tx', ((0.5 - py) * 12).toFixed(1) + 'deg'); tilt.style.setProperty('--ty', ((px - 0.5) * 12).toFixed(1) + 'deg'); }
    });
    btn.addEventListener('pointerleave', function () {
      var tilt = items[i].querySelector('.bs3d-tilt');
      if (tilt) { tilt.style.setProperty('--tx', '0deg'); tilt.style.setProperty('--ty', '0deg'); }
    });
  });
  frame.addEventListener('keydown', function (e) {
    var idx = buttons.indexOf(e.target);
    if (idx < 0) return;
    var next = idx;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = idx + 1;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = idx - 1;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = books.length - 1;
    else if (e.key === 'Escape' && openIdx >= 0) { e.preventDefault(); setOpen(-1); return; }
    else return;
    e.preventDefault();
    next = bs3dClamp(next, 0, books.length - 1);
    if (buttons[next]) buttons[next].focus();
    if (openIdx >= 0) setOpen(next);
  });
  var drag = null, swallowed = false;
  frame.addEventListener('pointerdown', function (e) {
    swallowed = false;
    if (openIdx < 0) return;
    if (!panBounds().over) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, pan: pan, dragging: false, lastX: e.clientX, lastT: performance.now(), vx: 0 };
  });
  frame.addEventListener('pointermove', function (e) {
    if (!drag || drag.id !== e.pointerId) return;
    var dx = e.clientX - drag.x;
    if (!drag.dragging) {
      if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(e.clientY - drag.y)) return;
      drag.dragging = true;
      frame.classList.add('bs3d-drag');
      try { frame.setPointerCapture(e.pointerId); } catch (err) {}
    }
    var b = panBounds();
    var raw = drag.pan + dx / fit;
    var over = raw > b.max ? raw - b.max : raw < b.min ? raw - b.min : 0;
    pan = raw - over + over * 0.3;
    paint(false);
    var now = performance.now(), dt = now - drag.lastT;
    if (dt > 0) drag.vx = ((e.clientX - drag.lastX) / dt) * 1000;
    drag.lastX = e.clientX; drag.lastT = now;
  });
  var endDrag = function (e) {
    if (!drag || drag.id !== e.pointerId) return;
    var d = drag; drag = null;
    frame.classList.remove('bs3d-drag');
    if (!d.dragging) return;
    try { frame.releasePointerCapture(e.pointerId); } catch (err) {}
    swallowed = true;
    var b = panBounds();
    pan = bs3dClamp(pan + (d.vx * 0.22) / fit, b.min, b.max);
    paint(true);
  };
  frame.addEventListener('pointerup', endDrag);
  frame.addEventListener('pointercancel', endDrag);
  frame.addEventListener('click', function (e) {
    if (!swallowed) return;
    swallowed = false;
    e.preventDefault(); e.stopPropagation();
  }, true);
  frame.addEventListener('wheel', function (e) {
    var b = panBounds();
    if (!b.over || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    pan = bs3dClamp(pan - e.deltaX / fit, b.min, b.max);
    apply();
  }, { passive: true });
  measure();
  apply();
  try {
    if (typeof ResizeObserver !== 'undefined') {
      bs3dObserver = new ResizeObserver(function () { measure(); apply(); });
      bs3dObserver.observe(frame);
    }
  } catch (err) {}
};

var renderShelf = function (win) {
  var body = win.querySelector('#coread-body'); if (!body) return;
  var closed = Door.isClosed();
  var html = '';
  if (closed) html += '<div class="cr-banner">已关门（本地约定锁，只拦 char 的读书 / 批注，不拦人类）。char 进度、char 批注与 AI 回复已停用；点右上头像进设置可开门。</div>';
  html += '<div class="cr-toolbar"><button type="button" class="cr-btn primary" data-action="upload-panel">+ 导入图书</button><span style="flex:1"></span><span style="font-size:12px;color:var(--app-muted,#6e6e6e)">' + Store.books.length + ' 本</span></div>';
  var chips = SHELF_FILTERS.map(function (f) {
    return '<button type="button" class="cr-chip' + (Reader.shelfFilter === f.id ? ' on' : '') + '" data-action="shelf-filter" data-f="' + f.id + '">' + f.name + '</button>';
  }).join('');
  Store.folders.forEach(function (fd) {
    var fid = 'col:' + fd.id;
    chips += '<button type="button" class="cr-chip' + (Reader.shelfFilter === fid ? ' on' : '') + '" data-action="shelf-filter" data-f="' + esc(fid) + '">' + esc(fd.name || '未命名藏书') + '</button>';
  });
  chips += '<button type="button" class="cr-chip" data-action="new-collection">+ 新建藏书</button>';
  html += '<div class="cr-chips">' + chips + '</div>';
  var books = shelfFilteredBooks();
  if (!books.length) {
    html += '<div class="cr-empty">' + shelfEmptyText() + '</div>';
  } else {
    html += '<div class="bs3d-frame" id="coread-spine-shelf" style="--h:' + BS3D.h + 'px;--th:' + BS3D.th + 'px;--cv:' + BS3D.cover + 'px;--turn:' + BS3D.turn + 'px"><div class="bs3d-stage"><ul class="bs3d-row" aria-label="书架">';
    books.forEach(function (b) {
      var n = Comments.countForBook(b.id);
      var pct = NovelReaderCore.parseProgress(b.progress || '已读 0%');
      var cov = coverFor(b);
      var color = b.color || '#1e2748';
      var text = bs3dReadable(color);
      var title = String(b.title || '未命名');
      var spine = '<span class="bs3d-spine" style="background-color:' + esc(color) + ';color:' + esc(text) + '">'
        + '<span class="bs3d-spine-rule" style="top:8px"></span><span class="bs3d-spine-rule" style="bottom:8px"></span>'
        + (b.author ? '<span class="bs3d-spine-author">' + esc(b.author) + '</span>' : '')
        + '<span class="bs3d-spine-title">' + esc(title) + '</span><span class="bs3d-shade"></span></span>';
      var cover = '<span class="bs3d-cover" style="background-color:' + esc(color) + ';color:' + esc(text) + (cov ? ';background-image:url(' + esc(cov) + ')' : '') + '">'
        + (cov ? '' : '<span class="bs3d-cover-top"><span class="bs3d-cover-title">' + esc(title) + '</span>' + (b.author ? '<span class="bs3d-cover-author">' + esc(b.author) + '</span>' : '') + '</span>')
        + '<span class="bs3d-cover-hinge"></span><span class="bs3d-shade"></span>'
        + '<span class="bs3d-info"><span class="bs3d-info-t">' + esc(title) + '</span><span class="bs3d-info-s">已读 ' + pct + '% · ' + n + ' 条批注</span><button type="button" class="cr-btn bs3d-manage" data-action="manage-book" data-book="' + esc(b.id) + '">管理</button></span></span>';
      html += '<li class="bs3d-book"><button type="button" class="bs3d-hit" aria-label="' + esc(title) + '" aria-pressed="false"></button>'
        + '<span class="bs3d-pic"><span class="bs3d-pull"><span class="bs3d-shadow"></span><span class="bs3d-tilt"><span class="bs3d-turn">'
        + spine + cover
        + '</span></span></span></span></li>';
    });
    html += '</ul></div><div class="bs3d-hint">点一本书脊把它抽出来 · 再点封面开始读 · 左右滑动看更多</div></div>';
  }
  if (Store.folders.length) {
    html += '<div class="cr-col-head">我的藏书</div>' + Store.folders.map(function (fd) {
      var n = (fd.bookIds || []).filter(function (id) { return !!Store.get(id); }).length;
      return '<div class="cr-row"><label style="flex:1">' + esc(fd.name || '未命名藏书') + ' · ' + n + ' 本</label><button type="button" class="cr-btn" data-action="shelf-filter" data-f="col:' + esc(fd.id) + '">查看</button></div>';
    }).join('');
  }
  body.innerHTML = html;
  if (books.length) mountSpineShelf(win, books);
  syncTop(win);
};

/* ── 图书商店页：先空着，诚实写以后会内置书，不放假书、不放价格、不放购买按钮 ── */
var renderStore = function (win) {
  var body = win.querySelector('#coread-body'); if (!body) return;
  body.innerHTML = '<div class="cr-empty">图书商店以后会内置书<br>现在这里还没有书可买，也没有排行榜和推荐。<br>想读的书可以先去书库导入。</div>'
    + '<div style="text-align:center"><button type="button" class="cr-btn primary" data-action="tab" data-tab="now">回正在阅读</button></div>';
  syncTop(win);
};

/* ── 阅读页 ── */
var paraHtml = function (book, item, commentsByPara) {
  var paras = getParas(book);
  var p = paras[item.paraIdx];
  if (!p) return '';
  var text = p.text;
  if (/^\[IMG:/.test(text)) {
    var name = text.replace(/^\[IMG:/, '').replace(/\]$/, '');
    var src = imgSrcFor(book, name);
    if (!src) return ''; /* 图片不存在时诚实跳过 */
    return '<img class="cr-img" src="' + esc(src) + '" alt="' + esc(name) + '">';
  }
  var slice = text.slice(item.start, item.end);
  var isTitle = NovelReaderCore.isChapterTitle(text) || (item.start === 0 && item.end === text.length && p.globalIdx === 0);
  /* 批注高亮：只盖下半部 62% 荧光笔效果；左上角 7px 圆点 */
  var marks = (commentsByPara[item.paraIdx] || []).filter(function (c) { return c.selected_text && c.sel_end_idx > c.sel_start_idx; });
  var segs = [];
  if (marks.length) {
    var ranges = marks.map(function (c) {
      return { s: clamp(c.sel_start_idx - item.start, 0, slice.length), e: clamp(c.sel_end_idx - item.start, 0, slice.length), who: c.from_who };
    }).filter(function (r) { return r.e > r.s; }).sort(function (a, b) { return a.s - b.s; });
    var cur = 0;
    ranges.forEach(function (r) {
      if (r.s > cur) segs.push({ t: slice.slice(cur, r.s), hl: null });
      segs.push({ t: slice.slice(r.s, r.e), hl: r.who });
      cur = r.e;
    });
    if (cur < slice.length) segs.push({ t: slice.slice(cur), hl: null });
  } else segs = [{ t: slice, hl: null }];
  var inner = '';
  segs.forEach(function (sg) {
    var parts = segmentText(sg.t).map(function (w) {
      var cls = '';
      if (settings.seg && w.word) {
        var isFunc = FUNCTION_WORDS[w.t] === 1;
        if (settings.boldReal && !isFunc) cls += ' font-weight:700;';
        if (settings.enlargeReal) cls += isFunc ? 'opacity:.45;' : 'font-size:1.12em;';
      }
      return cls ? '<span style="' + cls + '">' + esc(w.t) + '</span>' : esc(w.t);
    }).join('');
    if (sg.hl) {
      var isUser = sg.hl === settings.humanName;
      inner += '<mark class="' + (isUser ? 'cr-hl-user' : 'cr-hl-ai') + '"><span class="cr-dot ' + (isUser ? 'user' : 'ai') + '"></span>' + parts + '</mark>';
    } else inner += parts;
  });
  var noSel = (commentsByPara[item.paraIdx] || []).filter(function (c) { return !c.selected_text; });
  var dot = '';
  if (noSel.length) {
    var isUser2 = noSel[0].from_who === settings.humanName;
    dot = '<span class="cr-para-dot" style="background:' + (isUser2 ? 'hsl(35,45%,55%)' : 'hsl(245,30%,60%)') + '"></span>';
  }
  return '<p data-para-idx="' + item.paraIdx + '" class="' + (isTitle ? 'cr-chapter' : '') + '">' + dot + inner + '</p>';
};
var renderReader = function (win) {
  var view = win.querySelector('#novel-reader-view'); if (!view) return;
  var book = Store.get(Reader.bookId); if (!book) { view.style.display = 'none'; return; }
  var pages = Reader.pages;
  var page = pages[Reader.pageIdx] || { items: [] };
  var commentsByPara = {};
  Comments.forBook(book.id).forEach(function (c) {
    if (!commentsByPara[c.paragraph_idx]) commentsByPara[c.paragraph_idx] = [];
    commentsByPara[c.paragraph_idx].push(c);
  });
  var bodyHtml = page.items.map(function (it) { return paraHtml(book, it, commentsByPara); }).join('') || '<p style="color:var(--app-muted,#6e6e6e)">这一页没有内容。</p>';
  var pct = pctForPage(pages, Reader.pageIdx);
  var charRec = CharRead.forBook(book.id);
  var closed = Door.isClosed();
  var charLine = closed ? '已关门：char 共读已停用（本地约定锁）'
    : (charRec ? 'char 读到 ' + (charRec.pct || 0) + '%'
    : 'char 还没有共读进度');
  var fs = settings.fontSize;
  var lh = (1.6 + (settings.lineH - 1) * 0.3).toFixed(2);
  var ls = ((settings.letterSp - 1) * 2).toFixed(1);
  view.className = 'novel-reader-view cr-reader' + (settings.night ? ' night' : '');
  view.style.display = 'flex'; /* 必须是 flex：css/00 的 :has(#novel-reader-view[style*="flex"]) 靠它藏系统返回钮；之前是 ''，规则永不命中，两个返回叠在一起 */
  var wrap = win.querySelector('.novel-wrapper'); if (wrap) wrap.classList.add('cr-reading'); /* 阅读器打开时 tabbar 藏起 */
  view.innerHTML = '<div class="cr-rhead">'
    + '<button type="button" class="cr-btn" data-action="reader-exit" aria-label="返回">‹ 返回</button>'
    + '<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:700">' + esc(book.title || '未命名') + '</span>'
    + '<span style="font-size:12px;opacity:.75">' + Math.round(Clock.accSec) + 's</span>'
    + '<button type="button" class="cr-btn" data-action="reader-menu">≡</button>'
    + '</div>'
    + (Reader.returnPoint ? '<div class="cr-jumpbar"><button type="button" class="cr-btn" data-action="jump-back">← 回到批注处</button></div>' : '')
    + '<div class="cr-rbody" id="coread-rbody" style="font-size:' + fs + 'px;line-height:' + lh + ';letter-spacing:' + ls + 'px">' + bodyHtml + '</div>'
    + (settings.lineFocus ? '<div class="cr-ruler" id="coread-ruler"><div class="bar" style="top:80px;height:' + Math.round(fs * 1.9) + 'px"></div></div>' : '')
    + (settings.brightness < 1 ? '<div class="cr-dim" style="opacity:' + (1 - settings.brightness).toFixed(2) + '"></div>' : '')
    + '<div class="cr-rfoot">'
    + '<button type="button" class="cr-nav" data-action="page-prev">‹</button>'
    + '<div class="cr-progress"><i style="width:' + pct + '%"></i></div>'
    + '<span style="font-size:12px;white-space:nowrap">' + (Reader.pageIdx + 1) + ' / ' + pages.length + ' · ' + pct + '%</span>'
    + '<button type="button" class="cr-nav" data-action="page-next">›</button>'
    + '</div>'
    + '<div style="padding:0 14px 8px;font-size:12px;opacity:.75;display:flex;gap:8px;align-items:center"><span style="flex:1">' + esc(charLine) + '</span>'
    + '<button type="button" class="cr-btn" data-action="catch-up" ' + ((!charRec || closed) ? 'disabled' : '') + '>赶上 char</button>'
    + '<button type="button" class="cr-btn" data-action="all-comments">全部批注</button>'
    + '<button type="button" class="cr-btn" data-action="toc">目录</button></div>'
    + '<button type="button" class="cr-pill" id="coread-new-pill" data-action="open-new-comments" style="display:' + (Reader.unread ? '' : 'none') + '">有 ' + Reader.unread + ' 条新批注</button>'
    + '<button type="button" class="cr-btn" id="novel-reader-selbtn" data-action="compose-comment" style="display:none;position:absolute;left:50%;bottom:120px;transform:translateX(-50%);z-index:9">划线批注</button>'
    + '<div class="cr-drawer" id="coread-drawer"></div>';
};
var renderDrawer = function (win, kind) {
  var d = win.querySelector('#coread-drawer'); if (!d) return;
  var book = Store.get(Reader.bookId); if (!book) return;
  if (kind === 'toc') {
    var toc = tocFor(book);
    d.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center"><b>目录</b><button type="button" class="cr-btn" data-action="close-drawer">关闭</button></div>'
      + toc.map(function (t) { return '<div class="cr-cmt" data-action="toc-jump" data-para="' + t.paragraph_idx + '" style="cursor:pointer">' + esc(t.title) + '</div>'; }).join('') || '<div class="cr-empty">暂无目录。</div>';
  } else if (kind === 'comments' || kind === 'new') {
    var list = Comments.forBook(book.id);
    if (kind === 'new') list = list.filter(function (c) { return c.from_who !== settings.humanName; });
    var byId = {}; list.forEach(function (c) { byId[c.id] = c; });
    var tops = list.filter(function (c) { return !c.reply_to; });
    var html = '<div style="display:flex;justify-content:space-between;align-items:center"><b>' + (kind === 'new' ? '新批注' : '全部批注') + '</b><span><button type="button" class="cr-btn" data-action="mark-read">已读</button> <button type="button" class="cr-btn" data-action="close-drawer">关闭</button></span></div>';
    if (!tops.length) html += '<div class="cr-empty">还没有批注。选中一段文字可以写批注。</div>';
    tops.forEach(function (c) { html += commentHtml(c, 0, book); list.filter(function (r) { return r.reply_to === c.id; }).forEach(function (r) { html += commentHtml(r, 1, book); }); });
    d.innerHTML = html;
  } else if (kind === 'menu') {
    d.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center"><b>阅读设置</b><button type="button" class="cr-btn" data-action="close-drawer">关闭</button></div>'
      + '<div class="cr-row"><label>夜间（墨蓝底）</label><button type="button" class="cr-btn" data-action="toggle-night">' + (settings.night ? '开' : '关') + '</button></div>'
      + '<div class="cr-row"><label>亮度</label><input type="range" min="40" max="100" value="' + Math.round(settings.brightness * 100) + '" data-change="brightness" style="width:140px"></div>'
      + '<div class="cr-row"><label>字号 ' + settings.fontSize + '（12–22）</label><input type="range" min="12" max="22" value="' + settings.fontSize + '" data-change="fontsize" style="width:140px"></div>'
      + '<div class="cr-row"><label>单页 / 双页</label><button type="button" class="cr-btn" data-action="toggle-spread">' + (settings.spread === 'double' ? '双页' : '单页') + '</button></div>'
      + '<div class="cr-row"><label>阅读尺（逐行聚焦）</label><button type="button" class="cr-btn" data-action="toggle-ruler">' + (settings.lineFocus ? '开' : '关') + '</button></div>'
      + '<div class="cr-row"><label>切词</label><button type="button" class="cr-btn" data-action="toggle-seg">' + (settings.seg ? '开' : '关') + '</button></div>'
      + '<div class="cr-row"><label>实词加粗</label><button type="button" class="cr-btn" data-action="toggle-bold">' + (settings.boldReal ? '开' : '关') + '</button></div>'
      + '<div class="cr-row"><label>实词放大 / 虚词变浅</label><button type="button" class="cr-btn" data-action="toggle-enlarge">' + (settings.enlargeReal ? '开' : '关') + '</button></div>'
      + '<div class="cr-row"><label>行距</label><button type="button" class="cr-btn" data-action="cycle-lineh">第 ' + settings.lineH + ' 档 / 共 3 档</button></div>'
      + '<div class="cr-row"><label>字距</label><button type="button" class="cr-btn" data-action="cycle-lettersp">第 ' + settings.letterSp + ' 档 / 共 3 档</button></div>'
      + '<div class="cr-row"><button type="button" class="cr-btn" data-action="export-md">导出 Markdown</button><button type="button" class="cr-btn" data-action="export-epub">导出 EPUB（含批注）</button></div>'
      + '<div style="font-size:12px;color:var(--app-muted,#6e6e6e);line-height:1.7">改开关后自动重排。双页在窄屏上仍按单页显示，不做假双页。</div>';
  }
  d.classList.add('open');
};
/* 批注面板是无底色纯文本块（不要做成聊天气泡）；粉 / 蓝只体现在高亮和圆点上，
 * 评论行可用淡粉 / 淡蓝底区分作者。 */
var commentHtml = function (c, depth, book) {
  var isUser = c.from_who === settings.humanName;
  var dotColor = isUser ? 'hsl(35,45%,55%)' : 'hsl(245,30%,60%)';
  var paras = book ? getParas(book) : [];
  var paraText = (paras[c.paragraph_idx] || {}).text || '';
  var delBtn = (!isUser && c.from_who !== settings.charName) || isUser
    ? '<button type="button" class="cr-btn" data-action="del-comment" data-id="' + esc(c.id) + '" style="padding:2px 8px;font-size:11px">删除</button>' : '';
  /* 删除钮只对非 AI 批注显示：char（AI 侧）的批注不给删，人类的给删 */
  if (c.from_who === settings.charName) delBtn = '';
  return '<div class="cr-cmt' + (depth ? ' reply' : '') + '">'
    + '<div class="who"><span class="wdot" style="background:' + dotColor + '"></span><span class="' + (isUser ? 'row-user' : 'row-ai') + '">' + esc(c.from_who) + '</span><span>' + new Date(c.created_at || Date.now()).toLocaleString() + '</span></div>'
    + (c.selected_text ? '<div class="q">“' + esc(String(c.selected_text).slice(0, 80)) + '”</div>' : '')
    + '<div>' + esc(c.content || '') + '</div>'
    + '<div style="margin-top:4px;display:flex;gap:6px"><button type="button" class="cr-btn" data-action="goto-comment" data-para="' + c.paragraph_idx + '" data-off="' + (c.sel_start_idx || 0) + '" style="padding:2px 8px;font-size:11px">定位</button>'
    + '<button type="button" class="cr-btn" data-action="reply-comment" data-id="' + esc(c.id) + '" data-para="' + c.paragraph_idx + '" style="padding:2px 8px;font-size:11px">回复</button>' + delBtn + '</div>'
    + '</div>';
};

/* 统计页已删：原 renderStats 的全部内容改由 statsCardHtml() 放在正在阅读页底部，不再单开 tab。 */
/* ── 设置页：头像点进来的地方，不是个人资料页；含 coread 全部设置 ── */
var renderSettings = function (win) {
  var body = win.querySelector('#coread-body'); if (!body) return;
  var closed = Door.isClosed();
  body.innerHTML = '<div class="cr-stat-card"><b>人名设置</b>'
    + '<div class="cr-row"><label>你的名字</label><input type="text" id="coread-human-name" value="' + esc(settings.humanName) + '" style="width:120px"></div>'
    + '<div class="cr-row"><label>共读伙伴名</label><input type="text" id="coread-char-name" value="' + esc(settings.charName) + '" style="width:120px"></div>'
    + '<div class="cr-row"><button type="button" class="cr-btn primary" data-action="save-names">保存人名</button></div>'
    + '<div style="font-size:12px;color:var(--app-muted,#6e6e6e);line-height:1.7">批注按人名分作者：是你写的就是你的颜色，是 char 写的就是 AI 的颜色。</div></div>'
    + '<div class="cr-stat-card"><b>AI 回应（DeepSeek）</b>'
    + '<div class="cr-row"><label>API Key</label><input type="text" id="coread-api-key" value="' + esc(lsRaw('novel_api_key') || '') + '" placeholder="未配置" style="width:150px"></div>'
    + '<div class="cr-row"><label>Base URL</label><input type="text" id="coread-base-url" value="' + esc(lsRaw('novel_base_url') || 'https://api.deepseek.com/v1') + '" style="width:150px"></div>'
    + '<div class="cr-row"><button type="button" class="cr-btn primary" data-action="save-api">保存</button></div>'
    + '<div style="font-size:12px;color:var(--app-muted,#6e6e6e);line-height:1.7">未配置 API 时批注会如实显示“未配置 API，AI 回应暂不可用”，绝不伪造 AI 回复。</div></div>'
    + '<div class="cr-stat-card"><b>阅读</b>'
    + '<div class="cr-row"><label>夜间（墨蓝底）</label><button type="button" class="cr-btn" data-action="toggle-night">' + (settings.night ? '开' : '关') + '</button></div>'
    + '<div class="cr-row"><label>亮度</label><input type="range" min="40" max="100" value="' + Math.round(settings.brightness * 100) + '" data-change="brightness" style="width:140px"></div>'
    + '<div class="cr-row"><label>默认字号</label><input type="range" min="12" max="22" value="' + settings.fontSize + '" data-change="fontsize" style="width:140px"><span>' + settings.fontSize + '</span></div>'
    + '<div class="cr-row"><label>阅读尺（逐行聚焦）</label><button type="button" class="cr-btn" data-action="toggle-ruler">' + (settings.lineFocus ? '开' : '关') + '</button></div>'
    + '<div class="cr-row"><label>切词</label><button type="button" class="cr-btn" data-action="toggle-seg">' + (settings.seg ? '开' : '关') + '</button></div>'
    + '<div class="cr-row"><label>实词加粗</label><button type="button" class="cr-btn" data-action="toggle-bold">' + (settings.boldReal ? '开' : '关') + '</button></div>'
    + '<div class="cr-row"><label>实词放大 / 虚词变浅</label><button type="button" class="cr-btn" data-action="toggle-enlarge">' + (settings.enlargeReal ? '开' : '关') + '</button></div>'
    + '<div class="cr-row"><label>行距</label><button type="button" class="cr-btn" data-action="cycle-lineh">第 ' + settings.lineH + ' 档 / 共 3 档</button></div>'
    + '<div class="cr-row"><label>字距</label><button type="button" class="cr-btn" data-action="cycle-lettersp">第 ' + settings.letterSp + ' 档 / 共 3 档</button></div>'
    + '<div class="cr-row"><label>单页 / 双页</label><button type="button" class="cr-btn" data-action="toggle-spread">' + (settings.spread === 'double' ? '双页' : '单页') + '</button></div>'
    + '<div class="cr-row"><label>统计版式</label><button type="button" class="cr-btn" data-action="stats-layout">版式：' + esc(settings.statsLayout) + '</button></div></div>'
    + '<div class="cr-stat-card"><b>备份与恢复</b>'
    + '<div class="cr-row"><button type="button" class="cr-btn" data-action="backup-export">导出备份 JSON</button><button type="button" class="cr-btn" data-action="backup-restore">恢复备份…</button></div>'
    + '<div style="font-size:12px;color:var(--app-muted,#6e6e6e);line-height:1.7">恢复前会先预览计数（N 本书 · M 条批注 · K 分钟），确认后才覆盖；恢复后清分页缓存、生成新 library_generation。</div></div>'
    + '<div class="cr-stat-card"><b>关门锁</b>'
    + '<div class="cr-row"><label>' + (closed ? '已关门：char 共读已停用' : '开着门：char 共读正常') + '</label><button type="button" class="cr-btn" data-action="menu-door">' + (closed ? '开门' : '关门') + '</button></div>'
    + '<div style="font-size:12px;color:var(--app-muted,#6e6e6e);line-height:1.7">关门锁是本地约定锁，只拦 char 的读书 / 批注，不拦人类。</div></div>'
    + '<div class="cr-stat-card"><b>MCP 说明</b><div style="font-size:12px;line-height:1.8;color:var(--app-muted,#6e6e6e)">本机可用：list_books、list_comments、get_toc、delete_comment。<br>需服务端 / MCP（本机版没有 coread 服务端，不返回假数据）：read_book、add_comment、import_book、update_progress、get_reading_stats、add_reading_note。</div></div>'
    + '<div class="cr-stat-card"><b>关于</b><div style="font-size:12px;line-height:1.8;color:var(--app-muted,#6e6e6e)">图书 · coread（MIT，github.com/meowmana/coread）本地重实现。服务端版 coread 用 Node + SQLite + MCP，本机版数据只存在你的设备上。</div></div>';
  syncTop(win);
};
var switchTab = function (win, tab) {
  if (tab === 'stats') tab = 'now'; /* 旧入口兼容：统计已并入正在阅读页 */
  if (tab === 'settings') {
    if (Reader.view !== 'settings' && Reader.view !== 'reader') Reader.prevView = Reader.view || 'now';
    Reader.view = 'settings'; Clock.stop(); renderSettings(win);
  }
  else if (tab === 'now') { Reader.view = 'now'; Clock.stop(); Reader.bookId = null; hideReader(win); renderNow(win); }
  else if (tab === 'store') { Reader.view = 'store'; Clock.stop(); Reader.bookId = null; hideReader(win); renderStore(win); }
  else { Reader.view = 'shelf'; Clock.stop(); Reader.bookId = null; hideReader(win); renderShelf(win); }
};

/* ── 导入 ── */
var importTextBook = function (title, text, images, cover) {
  title = (title || '未命名').replace(/\.[^.]+$/, '');
  var book = {
    id: 'book_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    title: title, author: '本地导入', cover: cover || '', content: String(text || ''),
    progress: '已读 0%', color: '', goal: { percent: 100, pages: null }
  };
  book.color = colorForBook(book);
  book._images = images || {};
  if (images && Object.keys(images).length) {
    persistImages(book);
    /* 只补正文里没有的图：已按原文位置插好的内文图不再重复追加；封面不进正文 */
    var seenBase = {};
    var mm = /\[IMG:([^\]]+)\]/g, m2;
    while ((m2 = mm.exec(book.content)) !== null) seenBase[epubBaseName(m2[1])] = 1;
    Object.keys(images).forEach(function (n) {
      if (cover && images[n] === cover) return;
      if (seenBase[epubBaseName(n)]) return;
      book.content += '\n[IMG:' + n + ']\n';
    });
  }
  Store.add(book);
  try { if (window.GroupP && window.GroupP.shelfOffer) window.GroupP.shelfOffer(); } catch (e) {}
  return book;
};
var importFile = function (file) {
  if (!file) return Promise.resolve(null);
  var name = file.name || '未命名';
  if (/\.epub$/i.test(name)) {
    if (!file.arrayBuffer) return Promise.reject(new Error('当前浏览器不支持读取 epub，请换个新版浏览器再试，或先把 epub 转成 .txt 再导入'));
    return file.arrayBuffer().then(function (buf) {
      return parseEpubFull(buf).then(function (res) {
        var text = res.chapters.map(function (c) { return (c.title ? c.title + '\n' : '') + c.text; }).join('\n\n');
        var book = importTextBook(name, text, res.images, res.cover);
        if (res.warnings && res.warnings.length) book._importWarnings = res.warnings;
        return book;
      });
    });
  }
  if (file.arrayBuffer) {
    return file.arrayBuffer().then(function (buf) { return importTextBook(name, NovelReaderCore.decodeText(buf)); });
  }
  return new Promise(function (resolve, reject) {
    var fr = new FileReader();
    fr.onerror = function () { reject(new Error('读取文件失败')); };
    fr.onload = function (ev) { resolve(importTextBook(name, ev.target.result || '')); };
    fr.readAsText(file);
  });
};

/* ── 导出：带批注的 epub（mimetype 首项不压缩、OPF 2.0、NCX、批注 div.ann）+ markdown ── */
var crc32 = (function () {
  var table = [];
  for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); table[n] = c >>> 0; }
  return function (bytes) { var crc = 0xFFFFFFFF; for (var i = 0; i < bytes.length; i++) crc = table[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8); return (crc ^ 0xFFFFFFFF) >>> 0; };
})();
var zipStore = function (entries) {
  /* 最小 ZIP 写出：全部 stored（method 0），mimetype 必须首项 */
  var enc = new TextEncoder();
  var parts = [], central = [], offset = 0;
  entries.forEach(function (e) {
    var nameB = enc.encode(e.name), dataB = typeof e.data === 'string' ? enc.encode(e.data) : e.data;
    var crc = crc32(dataB);
    var lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0, true);
    lh.setUint16(8, 0, true); lh.setUint16(10, 0, true); lh.setUint16(12, 0, true);
    lh.setUint32(14, crc, true); lh.setUint32(18, dataB.length, true); lh.setUint32(22, dataB.length, true);
    lh.setUint16(26, nameB.length, true); lh.setUint16(28, 0, true);
    parts.push(new Uint8Array(lh.buffer), nameB, dataB);
    var ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true);
    ch.setUint16(8, 0, true); ch.setUint16(10, 0, true); ch.setUint16(12, 0, true); ch.setUint16(14, 0, true);
    ch.setUint32(16, crc, true); ch.setUint32(20, dataB.length, true); ch.setUint32(24, dataB.length, true);
    ch.setUint16(28, nameB.length, true);
    ch.setUint32(42, offset, true);
    central.push(new Uint8Array(ch.buffer), nameB);
    offset += 30 + nameB.length + dataB.length;
  });
  var cdLen = 0; central.forEach(function (p) { cdLen += p.length; });
  var end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, entries.length, true); end.setUint16(10, entries.length, true);
  end.setUint32(12, cdLen, true); end.setUint32(16, offset, true);
  var all = parts.concat(central, [new Uint8Array(end.buffer)]);
  var total = 0; all.forEach(function (p) { total += p.length; });
  var out = new Uint8Array(total), o = 0;
  all.forEach(function (p) { out.set(p, o); o += p.length; });
  return out;
};
var exportMarkdown = function (bookId) {
  var book = Store.get(bookId); if (!book) return '';
  var chs = NovelReaderCore.splitChapters(book.content || '', book.title);
  var md = '# ' + (book.title || '未命名') + '\n\n';
  chs.forEach(function (ch) { md += '## ' + ch.title + '\n\n' + (ch.paras || []).join('\n\n') + '\n\n'; });
  var list = Comments.forBook(bookId);
  if (list.length) {
    md += '## 批注\n\n';
    list.forEach(function (c) {
      md += '> ' + c.from_who + '：' + (c.content || '') + '\n';
      if (c.selected_text) md += '> 摘自：“' + c.selected_text + '”\n';
      md += '\n';
    });
  }
  return md;
};
var exportEpub = function (bookId) {
  var book = Store.get(bookId); if (!book) return null;
  var chs = NovelReaderCore.splitChapters(book.content || '', book.title);
  var list = Comments.forBook(bookId);
  var paras = getParas(book);
  var annByPara = {};
  list.forEach(function (c) { if (!annByPara[c.paragraph_idx]) annByPara[c.paragraph_idx] = []; annByPara[c.paragraph_idx].push(c); });
  var files = [{ name: 'mimetype', data: 'application/epub+zip' }];
  var manifest = '', spine = '', ncxNav = '';
  chs.forEach(function (ch, i) {
    var id = 'ch' + (i + 1);
    var body = '<h1>' + esc(ch.title) + '</h1>\n';
    var startIdx = 0;
    /* 找到该章起始段序 */
    var acc = 0; for (var k = 0; k < i; k++) acc += (chs[k].paras || []).length;
    (ch.paras || []).forEach(function (para, j) {
      var gi = acc + j;
      body += '<p>' + esc(para) + '</p>\n';
      (annByPara[gi] || []).forEach(function (c) {
        body += '<div class="ann"><p><b>' + esc(c.from_who) + '：</b>' + esc(c.content || '') + '</p>'
          + (c.selected_text ? '<p>摘自：“' + esc(c.selected_text) + '”</p>' : '') + '</div>\n';
      });
    });
    var xhtml = '<?xml version="1.0" encoding="utf-8"?>\n<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.1//EN" "http://www.w3.org/TR/xhtml11/DTD/xhtml11.dtd">\n<html xmlns="http://www.w3.org/1999/xhtml"><head><title>' + esc(ch.title) + '</title><style>.ann{border-left:3px solid #bfc8e0;background:#fbf9f4;padding:6px 10px;margin:8px 0}</style></head><body>\n' + body + '</body></html>';
    files.push({ name: 'OEBPS/' + id + '.xhtml', data: xhtml });
    manifest += '<item id="' + id + '" href="' + id + '.xhtml" media-type="application/xhtml+xml"/>\n';
    spine += '<itemref idref="' + id + '"/>\n';
    ncxNav += '<navPoint id="np' + (i + 1) + '" playOrder="' + (i + 1) + '"><navLabel><text>' + esc(ch.title) + '</text></navLabel><content src="' + id + '.xhtml"/></navPoint>\n';
  });
  var opf = '<?xml version="1.0" encoding="utf-8"?>\n<package xmlns="http://www.idpf.org/2007/opf" version="2.0" unique-identifier="bookid"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:opf="http://www.idpf.org/2007/opf"><dc:title>' + esc(book.title || '未命名') + '</dc:title><dc:creator>' + esc(book.author || '本地导入') + '</dc:creator><dc:language>zh-CN</dc:language><dc:identifier id="bookid">' + esc(book.id) + '</dc:identifier></metadata><manifest>\n<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>\n' + manifest + '</manifest><spine toc="ncx">\n' + spine + '</spine></package>';
  var ncx = '<?xml version="1.0" encoding="utf-8"?>\n<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><head><meta name="dtb:uid" content="' + esc(book.id) + '"/></head><docTitle><text>' + esc(book.title || '未命名') + '</text></docTitle><navMap>\n' + ncxNav + '</navMap></ncx>';
  files.push({ name: 'META-INF/container.xml', data: '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>' });
  files.push({ name: 'OEBPS/content.opf', data: opf });
  files.push({ name: 'OEBPS/toc.ncx', data: ncx });
  return zipStore(files);
};
var downloadBlob = function (blob, filename) {
  try {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click();
    setTimeout(function () { try { document.body.removeChild(a); URL.revokeObjectURL(url); } catch (e) {} }, 500);
    return true;
  } catch (e) { return false; }
};

/* ── 备份与恢复 ── */
var backupData = function () {
  return {
    kind: 'coread-backup-v1', exportedAt: new Date().toISOString(),
    store: lsGet(STORE_KEY, null), comments: lsGet(COMMENTS_KEY, {}),
    annotationsLegacy: lsGet(ANNOT_KEY, {}), stats: lsGet(STATS_KEY, {}),
    daily: lsGet(DAILY_KEY, {}), words: lsGet(WORDS_KEY, {}), quotes: lsGet(QUOTES_KEY, {}),
    charProgress: lsGet(CHAR_KEY, {}), settings: settings, generation: generation
  };
};
var backupCounts = function (data) {
  var books = (data && data.store && Array.isArray(data.store.books)) ? data.store.books.length : 0;
  var comments = 0;
  if (data && data.comments) Object.keys(data.comments).forEach(function (k) { comments += (data.comments[k] || []).length; });
  var mins = 0;
  if (data && data.daily && data.daily.days) Object.keys(data.daily.days).forEach(function (k) { mins += (data.daily.days[k] || 0); });
  return { books: books, comments: comments, minutes: Math.round(mins * 10) / 10 };
};
var restoreBackup = function (data) {
  if (!data || data.kind !== 'coread-backup-v1') throw new Error('不是图书备份文件');
  if (data.store) lsSet(STORE_KEY, data.store);
  if (data.comments) lsSet(COMMENTS_KEY, data.comments);
  if (data.annotationsLegacy) lsSet(ANNOT_KEY, data.annotationsLegacy);
  if (data.stats) lsSet(STATS_KEY, data.stats);
  if (data.daily) lsSet(DAILY_KEY, data.daily);
  if (data.words) lsSet(WORDS_KEY, data.words);
  if (data.quotes) lsSet(QUOTES_KEY, data.quotes);
  if (data.charProgress) lsSet(CHAR_KEY, data.charProgress);
  if (data.settings) { Object.keys(data.settings).forEach(function (k) { settings[k] = data.settings[k]; }); saveSettings(); }
  pageCache = {};
  idb.clearPages().catch(function () {});
  var ng = 'gen_' + Date.now().toString(36);
  lsSet(GENERATION_KEY, ng); generation = ng;
  Store.load(); parasCache = {};
  migrateAnnotations();
  return backupCounts(data);
};

/* ── 写批注（划线 / 无选区）+ AI 回复 ── */
var selFromSelection = function (win) {
  try {
    var sel = win.getSelection ? win.getSelection() : window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) return null;
    var range = sel.getRangeAt(0);
    var p = range.startContainer;
    while (p && !(p.nodeType === 1 && p.getAttribute && p.getAttribute('data-para-idx') !== null)) p = p.parentNode;
    if (!p) return null;
    var paraIdx = parseInt(p.getAttribute('data-para-idx'), 10);
    var paras = getParas(Store.get(Reader.bookId));
    var full = (paras[paraIdx] || {}).text || '';
    var pre = range.cloneRange(); pre.selectNodeContents(p); pre.setEnd(range.startContainer, range.startOffset);
    var start = pre.toString().length;
    var text = range.toString();
    if (!text || !text.trim()) return null;
    return { paraIdx: paraIdx, start: start, end: start + text.length, text: text };
  } catch (e) { return null; }
};
var openComposer = function (win, preset) {
  preset = preset || {};
  var book = Store.get(Reader.bookId); if (!book) return;
  var quote = preset.text ? '“' + String(preset.text).slice(0, 120) + '”' : '（无选区批注：挂在段首）';
  openSheet(win,
    '<b>写批注</b><div style="font-size:13px;color:var(--app-muted,#6e6e6e);margin:8px 0">' + esc(quote) + '</div>'
    + '<textarea id="coread-cmt-text" rows="3" placeholder="写下你的想法…"></textarea>'
    + '<div style="display:flex;gap:8px;margin-top:10px"><button type="button" class="cr-btn" data-action="composer-cancel">取消</button>'
    + '<button type="button" class="cr-btn" data-action="composer-save-word">收藏生词</button>'
    + '<button type="button" class="cr-btn" data-action="composer-save-quote">存摘抄</button>'
    + '<button type="button" class="cr-btn primary" data-action="composer-save">保存批注</button></div>'
    + '<div style="font-size:12px;color:var(--app-muted,#6e6e6e);margin-top:8px;line-height:1.7">' + (Door.isClosed() ? '已关门：AI 回复已停用，批注只记你自己的。' : (lsRaw('novel_api_key') ? '保存后 AI 共读伙伴会用设置页的 API 回应一句。' : '未配置 API，AI 回应暂不可用。')) + '</div>');
  Reader._composerPreset = preset;
};
var aiReplyFor = function (win, comment) {
  var key = lsRaw('novel_api_key') || '';
  var base = lsRaw('novel_base_url') || 'https://api.deepseek.com/v1';
  if (!key) { toast(win, '已保存批注。未配置 API，AI 回应暂不可用。'); return; }
  if (Door.isClosed()) { toast(win, '已保存批注。已关门，AI 回复已停用。'); return; }
  if (typeof fetch === 'undefined') { toast(win, '已保存批注。当前环境发不出 AI 请求。'); return; }
  var book = Store.get(comment.book_id);
  fetch(String(base).replace(/\/$/, '') + '/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key },
    body: JSON.stringify({
      model: 'deepseek-chat',
      messages: [
        { role: 'system', content: '你是共读伙伴 char，和用户一起读《' + (book ? book.title : '') + '》。对用户的批注回一句简短、真诚的回应，不超过 60 字，不编造书中没有的内容。' },
        { role: 'user', content: '批注针对：“' + (comment.selected_text || '') + '”。用户写道：' + comment.content }
      ]
    })
  }).then(function (r) { return r.json(); }).then(function (j) {
    var txt = j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
    if (!txt) { toast(win, 'AI 回复失败：网关没有返回可用内容，批注本身已保存。'); return; }
    Comments.add({
      id: uid('c'), book_id: comment.book_id, paragraph_idx: comment.paragraph_idx,
      sel_start_idx: comment.sel_start_idx, sel_end_idx: comment.sel_end_idx, sel_end_para_idx: comment.sel_end_para_idx,
      selected_text: comment.selected_text, from_who: settings.charName,
      content: String(txt).trim(), created_at: Date.now(), reply_to: comment.id
    });
    toast(win, 'char 回复了你的批注。');
    if (Reader.view === 'reader') renderReader(win);
  }).catch(function () { toast(win, 'AI 回复失败：请求未成功，批注本身已保存。'); });
};
var saveComment = function (win) {
  var ta = win.querySelector('#coread-cmt-text');
  var text = ta ? ta.value.trim() : '';
  if (!text) { toast(win, '先写点什么再保存。'); return; }
  var preset = Reader._composerPreset || {};
  var book = Store.get(Reader.bookId); if (!book) return;
  var c = {
    id: uid('c'), book_id: book.id,
    paragraph_idx: (preset.paraIdx != null ? preset.paraIdx : 0),
    sel_start_idx: preset.start || 0, sel_end_idx: preset.end || 0,
    sel_end_para_idx: (preset.paraIdx != null ? preset.paraIdx : 0),
    selected_text: preset.text || '', from_who: settings.humanName,
    content: text, created_at: Date.now(), reply_to: preset.replyTo || null
  };
  Comments.add(c);
  closeSheet(win);
  Reader._composerPreset = null;
  try { if (win.getSelection) win.getSelection().removeAllRanges(); } catch (e) {}
  renderReader(win);
  aiReplyFor(win, c);
};

/* ── 事件委托 ── */
var currentWin = null;
var reflowPages = function (win) {
  var book = Store.get(Reader.bookId); if (!book) return;
  delete pageCache[pageCacheKey(book.id)];
  var w = (win && win.clientWidth) || 360, h = (win && win.clientHeight) || 640;
  var anchor = pageToAnchor(Reader.pages, Reader.pageIdx);
  Reader.pages = computePages(book, w, h);
  Reader.pageIdx = anchorToPage(Reader.pages, anchor.paragraph_idx, anchor.offset);
};
var handleAction = function (win, el) {
  var act = el.getAttribute('data-action');
  var bookId = el.getAttribute('data-book');
  switch (act) {
    case 'tab': switchTab(win, el.getAttribute('data-tab')); return;
    case 'open-settings': switchTab(win, 'settings'); return;
    case 'settings-back': switchTab(win, Reader.prevView || 'now'); return;
    case 'goal-dec': settings.dailyGoalMin = clamp((settings.dailyGoalMin || 5) - 5, 5, 120); saveSettings(); renderNow(win); return;
    case 'goal-inc': settings.dailyGoalMin = clamp((settings.dailyGoalMin || 5) + 5, 5, 120); saveSettings(); renderNow(win); return;
    case 'shelf-filter': Reader.shelfFilter = el.getAttribute('data-f') || 'all'; renderShelf(win); return;
    case 'new-collection': {
      openSheet(win, '<b>新建藏书</b>'
        + '<div style="margin:10px 0"><input type="text" id="coread-collection-name" placeholder="藏书名字，比如：想读的科幻" maxlength="20"></div>'
        + '<div class="cr-row"><button type="button" class="cr-btn primary" data-action="create-collection">新建</button><button type="button" class="cr-btn" data-action="composer-cancel">取消</button></div>');
      return;
    }
    case 'create-collection': {
      var cn = win.querySelector('#coread-collection-name');
      var cname = cn ? cn.value.trim() : '';
      if (!cname) { toast(win, '先给藏书起个名字。'); return; }
      Store.folders.push({ id: uid('col'), name: cname, bookIds: [] });
      Store.save(); closeSheet(win); renderShelf(win); toast(win, '已新建藏书「' + cname + '」。'); return;
    }
    case 'add-to-collection': {
      var abk = Store.get(bookId); if (!abk) return;
      var colId = el.getAttribute('data-col');
      var col = null;
      Store.folders.forEach(function (fd) { if (fd.id === colId) col = fd; });
      if (!col) return;
      if (!col.bookIds) col.bookIds = [];
      if (col.bookIds.indexOf(bookId) === -1) col.bookIds.push(bookId);
      Store.save(); closeSheet(win); renderShelf(win); toast(win, '已加入藏书「' + (col.name || '') + '」。'); return;
    }
    case 'upload-panel': {
      var inp0 = win.querySelector('#coread-file-input');
      openSheet(win, '<b>上传书籍</b>'
        + '<div class="cr-row"><button type="button" class="cr-btn primary" data-action="pick-files">上传文件（.txt / .md / .epub，可多选）</button></div>'
        + '<div class="cr-row"><label>或粘贴文本新建一本书</label></div>'
        + '<input type="text" id="coread-paste-title" placeholder="书名" style="margin-bottom:8px"><textarea id="coread-paste-text" rows="5" placeholder="粘贴正文…"></textarea>'
        + '<div class="cr-row"><button type="button" class="cr-btn primary" data-action="paste-import">导入粘贴的文本</button><button type="button" class="cr-btn" data-action="composer-cancel">取消</button></div>'
        + '<div style="font-size:12px;color:var(--app-muted,#6e6e6e);line-height:1.7">epub 自动识别章节、提取封面和图片；txt / md 按章节正则拆章（第 X 章 / # / Chapter N），缩进行超过 20% 时走逐行模式。</div>');
      return;
    }
    case 'pick-files': { var fi = win.querySelector('#coread-file-input'); if (fi) fi.click(); return; }
    case 'paste-import': {
      var t = win.querySelector('#coread-paste-text'), ti = win.querySelector('#coread-paste-title');
      var txt = t ? t.value : '';
      if (!txt.trim()) { toast(win, '先粘贴正文。'); return; }
      var b = importTextBook(ti && ti.value ? ti.value : '粘贴的书', txt);
      closeSheet(win); refreshView(win); toast(win, '已导入《' + b.title + '》。'); return;
    }
    case 'menu': {
      var closed = Door.isClosed();
      openSheet(win, '<b>··· 菜单</b>'
        + '<div class="cr-row"><button type="button" class="cr-btn" data-action="menu-names" style="flex:1">设置人名</button></div>'
        + '<div class="cr-row"><button type="button" class="cr-btn" data-action="menu-stats" style="flex:1">阅读统计</button></div>'
        + '<div class="cr-row"><button type="button" class="cr-btn" data-action="menu-manage" style="flex:1">管理书籍</button></div>'
        + '<div class="cr-row"><button type="button" class="cr-btn" data-action="menu-backup" style="flex:1">备份与恢复</button></div>'
        + '<div class="cr-row"><button type="button" class="cr-btn" data-action="menu-layout" style="flex:1">统计版式切换：' + esc(settings.statsLayout) + '</button></div>'
        + '<div class="cr-row"><button type="button" class="cr-btn" data-action="menu-door" style="flex:1">' + (closed ? '开门' : '关门') + '（本地约定锁）</button></div>'
        + '<div style="font-size:12px;color:var(--app-muted,#6e6e6e);line-height:1.7">关门锁是本地约定锁，只拦 char 的读书 / 批注，不拦人类；' + (closed ? '当前已关门。' : '当前开着门。') + '</div>');
      return;
    }
    case 'menu-names': closeSheet(win); switchTab(win, 'settings'); return;
    case 'menu-stats': closeSheet(win); switchTab(win, 'now'); return;
    case 'menu-manage': {
      var items = Store.books.map(function (bk) {
        return '<div class="cr-row"><label style="flex:1">' + esc(bk.title || '未命名') + ' · ' + esc(bk.progress || '已读 0%') + '</label>'
          + '<button type="button" class="cr-btn" data-action="export-md" data-book="' + esc(bk.id) + '">导出 MD</button>'
          + '<button type="button" class="cr-btn" data-action="del-book" data-book="' + esc(bk.id) + '">删除</button></div>';
      }).join('');
      openSheet(win, '<b>管理书籍</b>' + (items || '<div class="cr-empty">书架是空的。</div>') + '<div class="cr-row"><button type="button" class="cr-btn" data-action="composer-cancel">关闭</button></div>');
      return;
    }
    case 'menu-backup': closeSheet(win); switchTab(win, 'settings'); return;
    case 'menu-layout': settings.statsLayout = settings.statsLayout === '青瓷' ? '水無月' : '青瓷'; saveSettings(); closeSheet(win); refreshView(win); toast(win, '统计版式已切到' + settings.statsLayout + '。'); return;
    case 'menu-door': Door.set(!Door.isClosed()); closeSheet(win); refreshView(win); toast(win, Door.isClosed() ? '已关门：char 共读已停用。' : '已开门。'); return;
    case 'open-book': if (Reader.view !== 'reader') Reader.fromTab = Reader.view || 'now'; if (Reader.open(bookId)) renderReader(win); return;
    case 'manage-book': {
      var bk = Store.get(bookId); if (!bk) return;
      openSheet(win, '<b>' + esc(bk.title || '未命名') + '</b>'
        + '<div style="font-size:13px;color:var(--app-muted,#6e6e6e);margin:8px 0;line-height:1.7">作者：' + esc(bk.author || '本地导入') + '<br>进度：' + esc(bk.progress || '已读 0%') + ' · 批注 ' + Comments.countForBook(bk.id) + ' 条</div>'
        + '<div class="cr-row"><button type="button" class="cr-btn primary" data-action="open-book" data-book="' + esc(bk.id) + '">开始阅读</button></div>'
        + '<div class="cr-row"><button type="button" class="cr-btn" data-action="export-md" data-book="' + esc(bk.id) + '">导出 Markdown</button><button type="button" class="cr-btn" data-action="export-epub" data-book="' + esc(bk.id) + '">导出 EPUB</button></div>'
        + '<div class="cr-row"><button type="button" class="cr-btn" data-action="change-cover" data-book="' + esc(bk.id) + '">换封面</button><button type="button" class="cr-btn" data-action="del-book" data-book="' + esc(bk.id) + '">删除这本书</button></div>'
        + (Store.folders.length ? '<div style="font-size:12px;color:var(--app-muted,#6e6e6e);margin-top:6px">加入藏书：</div><div class="cr-row" style="flex-wrap:wrap">' + Store.folders.map(function (fd) { return '<button type="button" class="cr-btn" data-action="add-to-collection" data-book="' + esc(bk.id) + '" data-col="' + esc(fd.id) + '">' + esc(fd.name || '未命名藏书') + '</button>'; }).join('') + '</div>' : '')
        + '<div class="cr-row"><button type="button" class="cr-btn" data-action="composer-cancel">关闭</button></div>');
      return;
    }
    case 'del-book': {
      var bk2 = Store.get(bookId);
      if (!bk2) return;
      var ok = true;
      try { ok = confirm('确定删除《' + bk2.title + '》吗？它的批注会一起删除，本地备份里没有它就找不回来了。'); } catch (e) {}
      if (!ok) return;
      Store.remove(bookId); closeSheet(win); refreshView(win); toast(win, '已删除。'); return;
    }
    case 'change-cover': {
      if (window.BuCovers && window.BuCovers.open) { try { window.BuCovers.open(bookId); closeSheet(win); return; } catch (e) {} }
      var ci = document.createElement('input');
      ci.type = 'file'; ci.accept = 'image/*';
      ci.onchange = function () {
        var f = ci.files && ci.files[0]; if (!f) return;
        var fr = new FileReader();
        fr.onload = function (ev) { var m = coversMap(); m[bookId] = ev.target.result; lsSet(COVERS_KEY, m); closeSheet(win); refreshView(win); toast(win, '封面已换。'); };
        fr.readAsDataURL(f);
      };
      ci.click(); return;
    }
    case 'reader-exit': Reader.savePos(); Reader.close(); hideReader(win); switchTab(win, Reader.fromTab || 'now'); return;
    case 'page-prev': Reader.goPage(-1); renderReader(win); return;
    case 'page-next': Reader.goPage(1); renderReader(win); return;
    case 'reader-menu': renderDrawer(win, 'menu'); return;
    case 'toc': renderDrawer(win, 'toc'); return;
    case 'all-comments': renderDrawer(win, 'comments'); return;
    case 'close-drawer': { var dr = win.querySelector('#coread-drawer'); if (dr) dr.classList.remove('open'); return; }
    case 'toc-jump': { var para = parseInt(el.getAttribute('data-para'), 10) || 0; Reader.jumpToAnchor(para, 0); var dr2 = win.querySelector('#coread-drawer'); if (dr2) dr2.classList.remove('open'); renderReader(win); return; }
    case 'goto-comment': {
      Reader.returnPoint = { pageIdx: Reader.pageIdx };
      Reader.jumpToAnchor(parseInt(el.getAttribute('data-para'), 10) || 0, parseInt(el.getAttribute('data-off'), 10) || 0);
      var dr3 = win.querySelector('#coread-drawer'); if (dr3) dr3.classList.remove('open');
      renderReader(win); return;
    }
    case 'jump-back': if (Reader.returnPoint) { Reader.pageIdx = Reader.returnPoint.pageIdx; Reader.returnPoint = null; Reader.savePos(); renderReader(win); } return;
    case 'open-new-comments': renderDrawer(win, 'new'); return;
    case 'mark-read': markCommentsRead(); renderDrawer(win, 'comments'); { var pill = win.querySelector('#coread-new-pill'); if (pill) pill.style.display = 'none'; } toast(win, '新批注已标为已读。'); return;
    case 'reply-comment': {
      var rid = el.getAttribute('data-id'), rp = parseInt(el.getAttribute('data-para'), 10) || 0;
      var dr4 = win.querySelector('#coread-drawer'); if (dr4) dr4.classList.remove('open');
      openComposer(win, { paraIdx: rp, replyTo: rid }); return;
    }
    case 'del-comment': {
      var cid = el.getAttribute('data-id');
      var target = Comments.forBook(Reader.bookId).filter(function (c) { return c.id === cid; })[0];
      if (target && target.from_who === settings.charName) { toast(win, 'char 的批注不能在这里删。'); return; }
      Comments.del(Reader.bookId, cid); renderDrawer(win, 'comments'); renderReader(win); return;
    }
    case 'compose-comment': openComposer(win, Reader.sel || {}); return;
    case 'composer-cancel': closeSheet(win); return;
    case 'composer-save': saveComment(win); return;
    case 'composer-save-word': {
      var wta = win.querySelector('#coread-cmt-text');
      var wsel = Reader.sel && Reader.sel.text ? Reader.sel.text : (wta ? wta.value.trim() : '');
      if (!wsel) { toast(win, '没有可收藏的文字：先划线选中，或在框里写。'); return; }
      var words = lsGet(WORDS_KEY, {}) || {}; if (!words[Reader.bookId]) words[Reader.bookId] = [];
      words[Reader.bookId].push({ id: uid('w'), text: String(wsel).slice(0, 60), ts: Date.now() });
      lsSet(WORDS_KEY, words); toast(win, '已收藏进生词本。'); return;
    }
    case 'composer-save-quote': {
      var qta = win.querySelector('#coread-cmt-text');
      var qsel = Reader.sel && Reader.sel.text ? Reader.sel.text : (qta ? qta.value.trim() : '');
      if (!qsel) { toast(win, '没有可存的文字：先划线选中，或在框里写。'); return; }
      var quotes = lsGet(QUOTES_KEY, {}) || {}; if (!quotes[Reader.bookId]) quotes[Reader.bookId] = [];
      quotes[Reader.bookId].push({ id: uid('q'), text: String(qsel).slice(0, 200), ts: Date.now() });
      lsSet(QUOTES_KEY, quotes); toast(win, '已存进摘抄。'); return;
    }
    case 'catch-up': {
      var rec = CharRead.forBook(Reader.bookId);
      if (!rec || Door.isClosed()) return;
      var pages = Reader.pages;
      Reader.pageIdx = clamp(Math.round((rec.pct || 0) / 100 * pages.length) - 1, 0, pages.length - 1);
      Reader.savePos(); renderReader(win); toast(win, '已赶到 char 的进度。'); return;
    }
    case 'toggle-night': settings.night = !settings.night; saveSettings(); if (Reader.view === 'settings') renderSettings(win); else renderReader(win); return;
    case 'toggle-spread': settings.spread = settings.spread === 'double' ? 'single' : 'double'; saveSettings(); if (Reader.view === 'settings') renderSettings(win); else renderDrawer(win, 'menu'); toast(win, settings.spread === 'double' ? '已切双页（窄屏仍按单页显示）。' : '已切单页。'); return;
    case 'toggle-ruler': settings.lineFocus = !settings.lineFocus; saveSettings(); if (Reader.view === 'settings') renderSettings(win); else renderReader(win); return;
    case 'toggle-seg': settings.seg = !settings.seg; saveSettings(); if (Reader.view === 'settings') renderSettings(win); else { reflowPages(win); renderReader(win); } return;
    case 'toggle-bold': settings.boldReal = !settings.boldReal; saveSettings(); if (Reader.view === 'settings') renderSettings(win); else renderReader(win); return;
    case 'toggle-enlarge': settings.enlargeReal = !settings.enlargeReal; saveSettings(); if (Reader.view === 'settings') renderSettings(win); else renderReader(win); return;
    case 'cycle-lineh': settings.lineH = settings.lineH % 3 + 1; saveSettings(); if (Reader.view === 'settings') renderSettings(win); else { reflowPages(win); renderDrawer(win, 'menu'); renderReader(win); } return;
    case 'cycle-lettersp': settings.letterSp = settings.letterSp % 3 + 1; saveSettings(); if (Reader.view === 'settings') renderSettings(win); else { reflowPages(win); renderDrawer(win, 'menu'); renderReader(win); } return;
    case 'export-md': {
      var mb = Store.get(bookId || Reader.bookId); if (!mb) return;
      var md = exportMarkdown(mb.id);
      var ok = false;
      try { ok = downloadBlob(new Blob([md], { type: 'text/markdown;charset=utf-8' }), mb.title + '.md'); } catch (e) {}
      toast(win, ok ? 'Markdown 已导出。' : '导出失败：当前环境不支持下载。'); return;
    }
    case 'export-epub': {
      var eb = Store.get(bookId || Reader.bookId); if (!eb) return;
      var bytes = exportEpub(eb.id);
      var ok2 = false;
      try { ok2 = downloadBlob(new Blob([bytes], { type: 'application/epub+zip' }), eb.title + '.epub'); } catch (e) {}
      toast(win, ok2 ? 'EPUB（含批注）已导出。' : '导出失败：当前环境不支持下载。'); return;
    }
    case 'stats-view': settings.statsView = el.getAttribute('data-v') || 'human'; saveSettings(); refreshView(win); return;
    case 'stats-layout': settings.statsLayout = settings.statsLayout === '青瓷' ? '水無月' : '青瓷'; saveSettings(); refreshView(win); return;
    case 'save-names': {
      var hn = win.querySelector('#coread-human-name'), cn = win.querySelector('#coread-char-name');
      if (hn && hn.value.trim()) settings.humanName = hn.value.trim();
      if (cn && cn.value.trim()) settings.charName = cn.value.trim();
      saveSettings(); toast(win, '人名已保存。'); return;
    }
    case 'save-api': {
      var k = win.querySelector('#coread-api-key'), u = win.querySelector('#coread-base-url');
      try {
        if (k) localStorage.setItem('novel_api_key', k.value.trim());
        if (u && u.value.trim()) localStorage.setItem('novel_base_url', u.value.trim());
      } catch (e) {}
      toast(win, '网关已保存。'); return;
    }
    case 'backup-export': {
      var data = backupData();
      var ok3 = false;
      try { ok3 = downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), 'coread-backup-' + todayKey() + '.json'); } catch (e) {}
      toast(win, ok3 ? '备份 JSON 已导出。' : '导出失败：当前环境不支持下载。'); return;
    }
    case 'backup-restore': { var ri = win.querySelector('#coread-restore-input'); if (ri) ri.click(); return; }
  }
};

/* ── 装载 ── */
var mount = function (appWin) {
  currentWin = appWin;
  if (appWin.dataset.coreadMounted) { switchTab(appWin, Reader.view === 'reader' ? (Reader.fromTab || 'now') : (Reader.view || 'now')); return; }
  appWin.dataset.coreadMounted = '1';
  migrateAnnotations();
  appWin.addEventListener('click', function (e) {
    var t = e.target.closest('[data-action]');
    if (t) { handleAction(appWin, t); return; }
    if (e.target.closest('#coread-modal') && !e.target.closest('#coread-sheet')) closeSheet(appWin);
  });
  appWin.addEventListener('change', function (e) {
    var t = e.target;
    if (t.id === 'coread-file-input' && t.files) {
      var files = Array.prototype.slice.call(t.files);
      if (!files.length) return;
      var done = 0;
      files.forEach(function (f) {
        importFile(f).then(function (b) {
          done++;
          if (done === files.length) { refreshView(appWin); toast(appWin, '已导入 ' + done + ' 本书。'); }
        }).catch(function (err) { toast(appWin, '导入失败：' + (err && err.message ? err.message : '无法读取这个文件')); });
      });
      t.value = '';
      return;
    }
    if (t.id === 'coread-restore-input' && t.files && t.files[0]) {
      var rf = t.files[0];
      var rd = new FileReader();
      rd.onload = function (ev) {
        var data = null;
        try { data = JSON.parse(ev.target.result); } catch (err) { toast(appWin, '恢复失败：这不是有效的备份 JSON。'); return; }
        var cnt = backupCounts(data);
        openSheet(appWin, '<b>恢复备份预览</b><div style="line-height:2;margin:10px 0">'
          + cnt.books + ' 本书 · ' + cnt.comments + ' 条批注 · ' + cnt.minutes + ' 分钟阅读记录<br>'
          + '确认后会覆盖当前书架、批注与统计，恢复后清分页缓存、生成新 library_generation。</div>'
          + '<div class="cr-row"><button type="button" class="cr-btn primary" data-action="restore-confirm">确认恢复</button><button type="button" class="cr-btn" data-action="composer-cancel">取消</button></div>');
        Reader._pendingRestore = data;
      };
      rd.readAsText(rf);
      t.value = '';
      return;
    }
    var ch = t.getAttribute && t.getAttribute('data-change');
    if (ch === 'brightness') { settings.brightness = clamp(parseInt(t.value, 10) || 100, 40, 100) / 100; saveSettings(); if (Reader.view === 'reader') renderReader(appWin); }
    if (ch === 'fontsize') { settings.fontSize = clamp(parseInt(t.value, 10) || 17, 12, 22); saveSettings(); if (Reader.view === 'reader') { reflowPages(appWin); renderReader(appWin); } else if (Reader.view === 'settings') renderSettings(appWin); }
  });
  appWin.addEventListener('mouseup', function () {
    if (Reader.view !== 'reader') return;
    setTimeout(function () {
      var sel = selFromSelection(appWin);
      Reader.sel = sel;
      var btn = appWin.querySelector('#novel-reader-selbtn');
      if (btn) btn.style.display = sel ? '' : 'none';
    }, 30);
  });
  appWin.addEventListener('keydown', function (e) {
    if (Reader.view !== 'reader' || !settings.lineFocus) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      Reader.focusLine = Math.max(0, Reader.focusLine + (e.key === 'ArrowDown' ? 1 : -1));
      var ruler = appWin.querySelector('#coread-ruler .bar');
      if (ruler) ruler.style.top = (80 + Reader.focusLine * Math.round(settings.fontSize * 1.9)) + 'px';
      e.preventDefault();
    }
  });
  appWin.addEventListener('click', function (e) {
    if (e.target && e.target.id === 'coread-modal') closeSheet(appWin);
    var rc = e.target.closest && e.target.closest('[data-action="restore-confirm"]');
    if (rc) {
      try {
        var cnt2 = restoreBackup(Reader._pendingRestore);
        Reader._pendingRestore = null;
        closeSheet(appWin); refreshView(appWin);
        toast(appWin, '已恢复：' + cnt2.books + ' 本书 · ' + cnt2.comments + ' 条批注。');
      } catch (err) { toast(appWin, '恢复失败：' + (err && err.message ? err.message : '备份文件不对')); }
    }
  });
  if (!mount._poll) {
    mount._poll = setInterval(function () { if (currentWin) pollNewComments(currentWin); }, 5000);
  }
  switchTab(appWin, 'now');
  /* 重进后从 IndexedDB 把配图读回内存，到了就重绘当前页 */
  Store.restoreImages().then(function (n) {
    if (n > 0 && currentWin) refreshView(currentWin);
  }).catch(function () {});
};

/* ── MCP 接口对象：10 个同名工具；本地能做的真实做，需服务端的明确标不可用 ── */
var MCP_UNAVAILABLE = function (tool) { return { ok: false, tool: tool, error: '需服务端/MCP，当前不可用：本机版没有 coread 服务端（Node + SQLite），不返回假数据。' }; };
window.CoreadMCP = {
  list_books: function () {
    return Promise.resolve({ ok: true, books: Store.books.map(function (b) { return { id: b.id, title: b.title, author: b.author, progress: b.progress || '已读 0%', commentCount: Comments.countForBook(b.id) }; }) });
  },
  read_book: function () { return Promise.resolve(MCP_UNAVAILABLE('read_book')); },
  add_comment: function () { return Promise.resolve(MCP_UNAVAILABLE('add_comment')); },
  list_comments: function (args) {
    var bookId = args && (args.book_id || args.bookId);
    if (!bookId) return Promise.resolve({ ok: false, error: '缺少 book_id' });
    return Promise.resolve({ ok: true, comments: Comments.forBook(bookId) });
  },
  get_toc: function (args) {
    var bookId = args && (args.book_id || args.bookId);
    var book = Store.get(bookId);
    if (!book) return Promise.resolve({ ok: false, error: '找不到这本书' });
    return Promise.resolve({ ok: true, toc: tocFor(book) });
  },
  import_book: function () { return Promise.resolve(MCP_UNAVAILABLE('import_book')); },
  delete_comment: function (args) {
    var bookId = args && (args.book_id || args.bookId), id = args && (args.comment_id || args.id);
    if (!bookId || !id) return Promise.resolve({ ok: false, error: '缺少 book_id 或 comment_id' });
    var target = Comments.forBook(bookId).filter(function (c) { return c.id === id; })[0];
    if (!target) return Promise.resolve({ ok: false, error: '找不到这条批注' });
    if (target.from_who === settings.charName) return Promise.resolve({ ok: false, error: 'char 的批注不能删除' });
    Comments.del(bookId, id);
    return Promise.resolve({ ok: true, deleted: id });
  },
  update_progress: function () { return Promise.resolve(MCP_UNAVAILABLE('update_progress')); },
  get_reading_stats: function () { return Promise.resolve(MCP_UNAVAILABLE('get_reading_stats')); },
  add_reading_note: function () { return Promise.resolve(MCP_UNAVAILABLE('add_reading_note')); }
};

/* ── 对外出口（与旧版同签名）── */
window.NovelReaderCore = NovelReaderCore;
window.NovelCoread = {
  keys: { char: CHAR_KEY, stats: STATS_KEY, words: WORDS_KEY, quotes: QUOTES_KEY, annots: ANNOT_KEY },
  open: function (bookId) { if (!Reader.open(bookId)) return false; if (currentWin) renderReader(currentWin); return true; },
  close: function () { Reader.savePos(); Reader.close(); if (currentWin) { hideReader(currentWin); switchTab(currentWin, Reader.fromTab || 'now'); } },
  charFor: function (bookId) { return CharRead.forBook(bookId); },
  charAnnots: function (bookId, chapterIdx) {
    var starts = chapterStartParas(Store.get(bookId) || { content: '' }).starts;
    var base = starts[chapterIdx || 0] || 0;
    var next = starts[(chapterIdx || 0) + 1];
    return Comments.forBook(bookId).filter(function (c) {
      return c.from_who === settings.charName && c.paragraph_idx >= base && (next == null || c.paragraph_idx < next);
    });
  },
  statsFor: function (bookId) { return (lsGet(STATS_KEY, {}) || {})[bookId] || 0; },
  recordMinutes: function (bookId, mins) {
    var stats = lsGet(STATS_KEY, {}) || {};
    stats[bookId] = Math.round(((stats[bookId] || 0) + (mins || 0)) * 10) / 10;
    lsSet(STATS_KEY, stats);
    var daily = lsGet(DAILY_KEY, {}) || {}; if (!daily.days) daily.days = {};
    daily.days[todayKey()] = Math.round(((daily.days[todayKey()] || 0) + (mins || 0)) * 10) / 10;
    lsSet(DAILY_KEY, daily);
  },
  wordsFor: function (bookId) { return (lsGet(WORDS_KEY, {}) || {})[bookId] || []; },
  quotesFor: function (bookId) { return (lsGet(QUOTES_KEY, {}) || {})[bookId] || []; },
  addWord: function (bookId, text) {
    var w = lsGet(WORDS_KEY, {}) || {}; if (!w[bookId]) w[bookId] = [];
    var item = { id: uid('w'), text: String(text || ''), ts: Date.now() };
    w[bookId].push(item); lsSet(WORDS_KEY, w); return item;
  },
  addQuote: function (bookId, text) {
    var q = lsGet(QUOTES_KEY, {}) || {}; if (!q[bookId]) q[bookId] = [];
    var item = { id: uid('q'), text: String(text || ''), ts: Date.now() };
    q[bookId].push(item); lsSet(QUOTES_KEY, q); return item;
  },
  delWord: function (bookId, id) { var w = lsGet(WORDS_KEY, {}) || {}; w[bookId] = (w[bookId] || []).filter(function (x) { return x.id !== id; }); lsSet(WORDS_KEY, w); },
  delQuote: function (bookId, id) { var q = lsGet(QUOTES_KEY, {}) || {}; q[bookId] = (q[bookId] || []).filter(function (x) { return x.id !== id; }); lsSet(QUOTES_KEY, q); },
  catchUp: function () {
    if (!currentWin || !Reader.bookId) return;
    var rec = CharRead.forBook(Reader.bookId);
    if (!rec || Door.isClosed()) return;
    Reader.pageIdx = clamp(Math.round((rec.pct || 0) / 100 * Reader.pages.length) - 1, 0, Reader.pages.length - 1);
    Reader.savePos(); renderReader(currentWin);
  },
  readerPos: function () {
    if (!Reader.bookId) return null;
    var chs = NovelReaderCore.splitChapters((Store.get(Reader.bookId) || {}).content || '', '');
    var anchor = pageToAnchor(Reader.pages, Reader.pageIdx);
    var ci = 0;
    for (var i = 0; i < chs.length; i++) {
      var acc = 0; for (var k = 0; k < i; k++) acc += (chs[k].paras || []).length;
      if (anchor.paragraph_idx >= acc) ci = i;
    }
    return { bookId: Reader.bookId, chapterIdx: ci, pageIdx: Reader.pageIdx };
  },
  renderCoread: function () { if (currentWin && Reader.view === 'reader') renderReader(currentWin); }
};
window.NovelEngine = {
  closeReader: function () { if (window.NovelCoread) window.NovelCoread.close(); }
};
/* 探针 / 调试出口（只读 + 纯函数为主，不写假数据） */
window.CoreadRoom = {
  Store: Store, Comments: Comments, Reader: Reader, Stats: Stats, Door: Door, CharRead: CharRead,
  settings: settings,
  get generation() { return generation; },
  migrateAnnotations: migrateAnnotations, getParas: getParas, tocFor: tocFor, restoreImages: Store.restoreImages,
  computePages: computePages, importTextBook: importTextBook, importFile: importFile,
  exportMarkdown: exportMarkdown, exportEpub: exportEpub,
  backupData: backupData, backupCounts: backupCounts, restoreBackup: restoreBackup,
  markCommentsRead: markCommentsRead, Clock: Clock
};

/* ── 注册：覆盖 js/00 的旧 novel 注册（AppManager.register 后写者胜）── */
var appDef = {
  init: function () {},
  render: function () { return renderView(); },
  mount: mount,
  resume: function (appWin) { if (appWin) { currentWin = appWin; if (Reader.view === 'reader' && Reader.bookId) renderReader(appWin); else switchTab(appWin, (Reader.view === 'now' || Reader.view === 'shelf' || Reader.view === 'store' || Reader.view === 'settings') ? Reader.view : 'now'); } },
  pause: function () { Clock.stop(); }
};
try {
  if (typeof AppManager !== 'undefined' && AppManager && AppManager.register) AppManager.register('novel', appDef);
  else if (typeof window !== 'undefined') {
    window.addEventListener('load', function () {
      try { if (typeof AppManager !== 'undefined' && AppManager && AppManager.register) AppManager.register('novel', appDef); } catch (e) {}
    });
  }
} catch (e) {}
})();
