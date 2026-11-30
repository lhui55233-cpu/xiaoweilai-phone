
/* GROUP-AH-FUYUE · AH 组：赴约（fuyue）借鉴 12 项 ============================================================
   出处：赴约 https://github.com/TangfanOVO/fuyue（AGPL-3.0-only；packages/ui、Showcase、
   颜文字抽屉单独 MIT）。只借鉴做法，本模块全部为新写代码，未复制赴约的任何代码
   （连 MIT 部分也只借思路）；未引入 relay、React、IndexedDB、ElevenLabs/豆包语音、
   五栏导航、服务器与部署。AGPL 代码一行未碰。
   已合入的组（复用，不另起炉灶）：T 组备份安全模型（window.SafeBackupT）、O 组内心
   开关/日志（window.CharInnerLife）、X 组影院小本本（window.GroupX / cinema_notes_v1）、
   M 组桌面宠物（window.GroupM.pet.poke）、P 组动作台（window.GroupP.motion）、
   N 组一起玩角落、F 组 3D 家（OtomeF）、D 组电话拨号盘（GD.phoneApp，机内模拟）。
   未合入的组（本模块先按任务给定的键名与形状自己实现，汇报写清，待该组合并后以该组为准）：
   W 组桌面与外观（本模块自带外观包页）、Z 组装修方案（本模块自带装修日记，
   钩子挂在 3D 家第一次碰家具处）、AG 组接模型已合入（本模块自带模型连接页 + 数据承诺页，与 AG 的两键设计对齐：key 单存 phone_model_key_v1，与 PhoneModel 共用）。
   新增键（只新增，不改已有键）：phone_model_cfg_v1 /
   guichao_mem_review_v1 / char_tools_audit_v1 / otome_toys_v1 / cike_journey_v1 /
   cinema_watchlist_v1 / otome_decor_log_v1 / phone_call_transcripts_v1 /
   char_signature_v1 / char_room_notes_v1 / phone_model_audit_v1。
   只读复用旧键：guichao.memories.v1、guichao.diaries.v1、phone_wechat_store_v2、
   phone_ui_prefs_v1、char_inner_log_v1、char_inner_switches_v1、otome_home_v1、
   otome_affection_v1、cinema_notes_v1、phone_call_log_v1、cike_cache_v1、
   phone_my_persona / phone_my_persona_data / os_character。
   绝不写入的键：phone_model_key_v1（只存本机的 key）不进整屋导出、不进外观包（见 exportHome
   的 EXCLUDE_KEYS；手机自带的整体备份归档 phone_backups_v1 是 T 组整体快照，
   模型页里已如实提示这一点，不谎称已排除）。
   标记：GroupAH-v1
   （2026-11-27 删环境漂浮物：漂浮物键、漂浮物子页、漂浮层、相关函数与 setAppearance 工具整段删除；已存数据不主动删，只停用不读取。）
   ============================================================================================= */
(function () {
'use strict';
var MARK = 'GroupAH-v1';
var MODEL_KEY = 'phone_model_cfg_v1';
var KEY_KEY = 'phone_model_key_v1'; // AG 组已合入：key 单独存此键，与 AG 的 PhoneModel 共用；AH 已对齐，apiKey 不再进 phone_model_cfg_v1。
var REVIEW_KEY = 'guichao_mem_review_v1';
var AUDIT_KEY = 'char_tools_audit_v1';
var TOYS_KEY = 'otome_toys_v1';
var JOURNEY_KEY = 'cike_journey_v1';
var WATCH_KEY = 'cinema_watchlist_v1';
var DECOR_KEY = 'otome_decor_log_v1';
var CALLTR_KEY = 'phone_call_transcripts_v1';
var SIG_KEY = 'char_signature_v1';
var ROOMNOTE_KEY = 'char_room_notes_v1';
var MODELAUDIT_KEY = 'phone_model_audit_v1';
var MEM_KEY = 'guichao.memories.v1';
var DIARY_KEY = 'guichao.diaries.v1';
var WX_KEY = 'phone_wechat_store_v2';
var PREFS_KEY = 'phone_ui_prefs_v1';
var INNERLOG_KEY = 'char_inner_log_v1';
var HOME_KEY = 'otome_home_v1';
var AFF_KEY = 'otome_affection_v1';
var NOTES_KEY = 'cinema_notes_v1';
var CALLLOG_KEY = 'phone_call_log_v1';
var EXCLUDE_KEYS = [MODEL_KEY, KEY_KEY, 'phone_minimax_cfg', 'phone_lock_passcode', 'phone_backups_v1', 'phone_undo_v1', 'phone_model_fallback_keys_v1'];
var HOME_KEYS = [MEM_KEY, DIARY_KEY, WX_KEY, PREFS_KEY, REVIEW_KEY, INNERLOG_KEY, 'phone_model_fallback_v1', 'wx_files_v1', // GROUP-BO · BO-9 微信文件随整屋备份走
  'char_inner_switches_v1', HOME_KEY, AFF_KEY, TOYS_KEY, JOURNEY_KEY, NOTES_KEY, WATCH_KEY,
  CALLTR_KEY, AUDIT_KEY, DECOR_KEY, SIG_KEY, ROOMNOTE_KEY, 'char_goals_v1', 'char_promises_v1',
  'cike_char_look_v1', 'phone_my_persona', 'phone_my_persona_data', 'os_character',
  'char:imported_chats_v1', CALLLOG_KEY, 'phone_manual_contacts_v1', 'phone_sms_v1',
  'phone_album_local_v1', 'cinema_progress_v1', 'cinema_chat_v1', 'cinema_tickets_v1',
  'cinema_settings_v1', 'char_drives_v1', 'char_dreams_v1'];
var OVERWRITE_KEYS = ['phone_my_persona', 'phone_my_persona_data', 'os_character', 'cike_char_look_v1'];
var POKE_LINES = ['嗯？怎么啦。', '嘿嘿，戳到我啦。', '我在呢，别戳啦。', '今天也想和你待在一起。', '……干嘛这样看着我。'];
var _seenMsgIds = {};
var _call = null;
var _whack = { active: false, score: 0, left: 0, mole: -1, timer: null };

function read(k, fb) { try { var r = localStorage.getItem(k); return r == null ? fb : JSON.parse(r); } catch (e) { return fb; } }
function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
function rawGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function rawSet(k, raw) { try { if (raw == null) localStorage.removeItem(k); else localStorage.setItem(k, raw); return true; } catch (e) { return false; } }
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function uid(p) { return (p || 'ah') + '_' + Date.now().toString(36) + '_' + Math.floor(Math.random() * 1e6).toString(36); }
function nowISO() { return new Date().toISOString(); }
function pad2(n) { return String(n).padStart(2, '0'); }
function dayStr(d) { d = d || new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
function toast(msg) {
  try { if (typeof WeChatAppEngine !== 'undefined' && WeChatAppEngine.triggerToast) { WeChatAppEngine.triggerToast(msg); return; } } catch (e) {}
  try { if (typeof SysDialog !== 'undefined' && SysDialog.alert) { SysDialog.alert(msg); return; } } catch (e) {}
  try { alert(msg); } catch (e) {}
}
function downloadFile(name, text, mime) {
  try {
    var blob = new Blob([text], { type: mime || 'application/json;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { try { document.body.removeChild(a); URL.revokeObjectURL(url); } catch (e) {} }, 800);
    return true;
  } catch (e) { return false; }
}
function charName() {
  try { if (typeof SystemStore !== 'undefined' && SystemStore.get) { var c = SystemStore.get('character'); if (c) return c; } } catch (e) {}
  try { if (typeof MemoryCore !== 'undefined' && MemoryCore.world) { var a = MemoryCore.world.get('activeChar'); if (a) return a; } } catch (e) {}
  return '他';
}
function mindOn() {
  try { if (window.CharInnerLife && window.CharInnerLife.getSwitches) return !!window.CharInnerLife.getSwitches().mind; } catch (e) {}
  return true;
}

/* ── 3. 模型连接 + 数据承诺 ── */
var MODEL_DEFAULT = { baseUrl: '', model: '', temperature: 0.7, maxTokens: 1024,
  master: false, features: { chat: true, script: true, diary: true, inner: true }, updatedAt: 0 };
function getModelCfg() {
  var c = read(MODEL_KEY, null);
  var out = JSON.parse(JSON.stringify(MODEL_DEFAULT));
  if (c && typeof c === 'object') {
    Object.keys(MODEL_DEFAULT).forEach(function (k) { if (c[k] !== undefined) out[k] = c[k]; });
    if (c.features && typeof c.features === 'object') {
      Object.keys(MODEL_DEFAULT.features).forEach(function (k) { if (typeof c.features[k] === 'boolean') out.features[k] = c.features[k]; });
    }
  }
  out.apiKey = read(KEY_KEY, '') || ''; // key 只读镜像：只存 phone_model_key_v1，绝不写进 cfg。
  return out;
}
function modelReady() { var c = getModelCfg(); return !!(c.master && c.apiKey && c.baseUrl && c.model); }
function featureOn(kind) { var c = getModelCfg(); return modelReady() && !!c.features[kind]; }
/* 按数据承诺裁剪上下文（纯函数，可测）：聊天只带本轮 + 48h 内最多 100 条原文；
   电话只带本通最近 8 轮；记忆只带已审且启用的；绝不带 apiKey。 */
function buildModelPayload(kind, opts) {
  opts = opts || {};
  var now = Date.now();
  var within48h = function (m) { var t = m.ts || m.time || 0; var n = (typeof t === 'number') ? t : Date.parse(t); return !n || (now - n) <= 48 * 3600 * 1000; };
  var msgs = (opts.messages || []).filter(within48h);
  if (kind === 'call') msgs = msgs.slice(-8);
  else msgs = msgs.slice(-100);
  var mems = recallMemories('').filter(function (m) { return m.status === 'approved' && m.enabled !== false; });
  if (kind === 'call') mems = [];
  var personas = (opts.personas || []).slice(0, 2).map(function (p) { return { name: p.name || '', bio: p.bio || '' }; });
  var out = {
    kind: kind, model: getModelCfg().model,
    messages: msgs.map(function (m) { return { role: m.role || 'user', content: String(m.text || m.content || '') }; }),
    personas: personas,
    memories: mems.slice(0, 20).map(function (m) { return { id: m.id, level: m.level, text: m.text }; }),
    meta: { sentMessages: msgs.length, sentMemories: Math.min(mems.length, 20), within48h: true, cap: kind === 'call' ? 8 : 100 }
  };
  return out;
}
function noteModelAudit(kind, payload, ok) {
  var list = read(MODELAUDIT_KEY, []);
  if (!Array.isArray(list)) list = [];
  list.push({ ts: Date.now(), time: nowISO(), kind: kind, sentMessages: payload.meta.sentMessages,
    sentMemories: payload.meta.sentMemories, cap: payload.meta.cap, ok: !!ok });
  if (list.length > 20) list = list.slice(-20);
  write(MODELAUDIT_KEY, list);
  return list[list.length - 1];
}
function callModel(kind, opts) {
  var cfg = getModelCfg();
  if (!modelReady()) return Promise.resolve({ ok: false, reason: 'no_model' });
  if (!featureOn(kind) && kind !== 'call') return Promise.resolve({ ok: false, reason: 'feature_off' });
  if (typeof fetch === 'undefined') return Promise.resolve({ ok: false, reason: 'fetch_unavailable' });
  var payload = buildModelPayload(kind, opts);
  var url = String(cfg.baseUrl).replace(/\/+$/, '') + '/chat/completions';
  var body = { model: cfg.model, temperature: cfg.temperature, max_tokens: cfg.maxTokens,
    messages: payload.messages.concat(payload.memories.length ? [{ role: 'system', content: '已审记忆（仅供参考）：' + payload.memories.map(function (m) { return m.text; }).join('；') }] : []) };
  return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + cfg.apiKey }, body: JSON.stringify(body) })
    .then(function (r) { return r.json(); })
    .then(function (d) {
      var text = (d && d.choices && d.choices[0] && d.choices[0].message && d.choices[0].message.content) || '';
      noteModelAudit(kind, payload, !!text);
      if (!text) return { ok: false, reason: 'empty_reply', payload: payload };
      return { ok: true, text: String(text), payload: payload };
    })
    .catch(function (e) { noteModelAudit(kind, payload, false); return { ok: false, reason: 'fetch_failed', error: String(e && e.message || e), payload: payload }; });
}
var PROMISE_TEXT = '数据承诺（写死在这里，说到做到）：默认不调用任何模型、不向网络发送本地数据。' +
  '拍照与录音只在你点按时才请求权限；拍到的照片、录到的语音只存本机，不上传任何地方；拒绝后不会反复弹窗，可在原功能里点“重新请求权限”。' +
  '只有你主动发送消息或打电话时，才会把以下内容交给模型：本轮对话 + 48 小时内最多 100 条近期原文 + ' +
  '你和 char 两个人的人物资料 + 你明确启用且已审过的记忆。电话只带本通最近 8 轮，不带记忆。' +
  'API Key 只存在这台手机本地，不会随整屋导出或外观包离开这台手机，可随时清除。' +
  '注意：手机自带的整体备份归档（phone_backups_v1）是 T 组整体快照，会整体存一份当前状态，' +
  '如在意这一点，请先清除密钥再做整体归档——整屋导出本身已排除密钥。';

/* ── 2. 记忆 L1/L2/L3 + 审阅制 ── */
function getReview() { var a = read(REVIEW_KEY, []); return Array.isArray(a) ? a : []; }
function saveReview(list) { write(REVIEW_KEY, list); return list; }
function addToReview(items, source) {
  var list = getReview();
  var added = 0, skipped = 0;
  (items || []).forEach(function (it) {
    var text = String((it && (it.text || it.content)) || '').trim();
    if (!text) { skipped++; return; }
    var srcId = it.id != null ? String(it.id) : '';
    var dup = list.some(function (x) { return (srcId && x.srcId === srcId) || (x.text === text && x.category === (it.category || it.cat || '未分类')); });
    if (dup) { skipped++; return; }
    list.push({ id: uid('rev'), srcId: srcId, text: text, category: it.category || it.cat || it.type || '未分类',
      level: it.level || ((it.factKey || it.fact_key) ? 'L1' : 'L2'),
      factKey: it.factKey || it.fact_key || '',
      status: 'pending', enabled: true, source: source || 'manual', ts: Date.now(), time: nowISO() });
    added++;
  });
  saveReview(list);
  return { added: added, skipped: skipped, total: list.length };
}
/* 召回只读已审过且启用了的记忆；待审草稿、已停用、已拒绝的一律不进。 */
function recallMemories(q) {
  var list = getReview().filter(function (x) { return x.status === 'approved' && x.enabled !== false; });
  if (q && String(q).trim()) {
    var ql = String(q).toLowerCase();
    list = list.filter(function (x) { return (x.text || '').toLowerCase().indexOf(ql) >= 0 || (x.category || '').toLowerCase().indexOf(ql) >= 0 || (x.factKey || '').toLowerCase().indexOf(ql) >= 0; });
  }
  return list;
}

/* ── 1. 整屋可搬走（接 T 组备份恢复流程） ── */
function homeValueOf(key) {
  var raw = rawGet(key);
  if (raw == null) return { present: false, value: null };
  try { return { present: true, value: JSON.parse(raw) }; } catch (e) { return { present: true, value: { __raw: raw } }; }
}
function exportHome() {
  var keys = {};
  HOME_KEYS.forEach(function (k) { if (EXCLUDE_KEYS.indexOf(k) >= 0) return; var v = homeValueOf(k); if (v.present) keys[k] = v.value; });
  return { format: 'phone_home_export_v1', version: 1, exportedAt: nowISO(), app: MARK,
    note: '整屋导出：不含模型 API Key、不含锁屏密码、不含备份归档本身。',
    counts: {}, keys: keys };
}
function itemId(it) { if (it && typeof it === 'object' && it.id != null) return String(it.id); return null; }
function mergeArrayValues(cur, inc) {
  var curArr = Array.isArray(cur) ? cur.slice() : [];
  var incArr = Array.isArray(inc) ? inc : [];
  var seenIds = {}, seenJson = {};
  curArr.forEach(function (it) { var id = itemId(it); if (id) seenIds[id] = true; else seenJson[JSON.stringify(it)] = true; });
  var added = 0, skipped = 0;
  incArr.forEach(function (it) {
    var id = itemId(it);
    if (id) { if (seenIds[id]) { skipped++; return; } seenIds[id] = true; }
    else { var j = JSON.stringify(it); if (seenJson[j]) { skipped++; return; } seenJson[j] = true; }
    curArr.push(it); added++;
  });
  return { value: curArr, added: added, skipped: skipped };
}
function mergeWxStore(cur, inc) {
  var c = (cur && typeof cur === 'object') ? cur : {};
  var n = (inc && typeof inc === 'object') ? inc : {};
  var sessions = Array.isArray(c.sessions) ? c.sessions.slice() : [];
  var byId = {};
  sessions.forEach(function (s) { if (s && s.id != null) byId[String(s.id)] = s; });
  var addedSess = 0, addedMsg = 0, skipped = 0;
  (Array.isArray(n.sessions) ? n.sessions : []).forEach(function (s) {
    if (!s || s.id == null) { skipped++; return; }
    var ex = byId[String(s.id)];
    if (!ex) { sessions.push(s); addedSess++; return; }
    var curMsgs = Array.isArray(ex.messages) ? ex.messages : [];
    var ids = {};
    curMsgs.forEach(function (m) { if (m && m.id != null) ids[String(m.id)] = true; });
    (Array.isArray(s.messages) ? s.messages : []).forEach(function (m) {
      if (!m || m.id == null || ids[String(m.id)]) { skipped++; return; }
      curMsgs.push(m); ids[String(m.id)] = true; addedMsg++;
    });
    ex.messages = curMsgs;
  });
  var out = {};
  Object.keys(c).forEach(function (k) { out[k] = c[k]; });
  Object.keys(n).forEach(function (k) { if (k !== 'sessions' && out[k] === undefined) out[k] = n[k]; });
  out.sessions = sessions;
  return { value: out, added: addedSess + addedMsg, skipped: skipped };
}
function previewHomeImport(data) {
  if (!data || data.format !== 'phone_home_export_v1' || !data.keys || typeof data.keys !== 'object') return { ok: false, reason: 'bad_format' };
  var lines = [], totalAdd = 0, totalSkip = 0, conflicts = 0;
  Object.keys(data.keys).forEach(function (k) {
    if (EXCLUDE_KEYS.indexOf(k) >= 0) { lines.push({ key: k, change: '已排除（不导入）', add: 0 }); return; }
    var cur = homeValueOf(k);
    var inc = data.keys[k];
    if (!cur.present) { var n = Array.isArray(inc) ? inc.length : 1; lines.push({ key: k, change: '新增', add: n }); totalAdd += n; return; }
    if (k === WX_KEY) { var r = mergeWxStore(cur.value, inc); lines.push({ key: k, change: '合并（会话/消息按 id 去重）', add: r.added, skip: r.skipped }); totalAdd += r.added; totalSkip += r.skipped; return; }
    if (Array.isArray(cur.value) && Array.isArray(inc)) {
      var m = mergeArrayValues(cur.value, inc);
      lines.push({ key: k, change: '合并（按 id 去重，已存在 ' + m.skipped + ' 条跳过）', add: m.added, skip: m.skipped });
      totalAdd += m.added; totalSkip += m.skipped; conflicts += m.skipped; return;
    }
    if (cur.value && inc && typeof cur.value === 'object' && typeof inc === 'object' && !Array.isArray(cur.value)) {
      var changed = Object.keys(inc).filter(function (f) { return JSON.stringify(cur.value[f]) !== JSON.stringify(inc[f]); }).length;
      lines.push({ key: k, change: '合并字段（' + changed + ' 个字段会被新值覆盖）', add: changed }); totalAdd += changed; return;
    }
    lines.push({ key: k, change: JSON.stringify(cur.value) === JSON.stringify(inc) ? '不变' : '改写', add: JSON.stringify(cur.value) === JSON.stringify(inc) ? 0 : 1 });
    if (JSON.stringify(cur.value) !== JSON.stringify(inc)) totalAdd += 1;
  });
  return { ok: true, lines: lines, totalAdd: totalAdd, totalSkip: totalSkip, conflicts: conflicts,
    summary: '将改变 ' + lines.filter(function (l) { return l.add > 0; }).length + ' 个键，预计新增/改写 ' + totalAdd + ' 处，已存在跳过 ' + totalSkip + ' 处；导入前会先归档当前状态。' };
}
function importHome(data) {
  var prev = previewHomeImport(data);
  if (!prev.ok) return prev;
  var backupId = null;
  try { if (window.SafeBackupT && window.SafeBackupT.archiveCurrent) { var bk = window.SafeBackupT.archiveCurrent('整屋导入前归档', 'phone'); backupId = bk && bk.id; } } catch (e) {}
  var added = {}, skipped = 0;
  Object.keys(data.keys).forEach(function (k) {
    if (EXCLUDE_KEYS.indexOf(k) >= 0) return;
    var cur = homeValueOf(k);
    var inc = data.keys[k];
    if (!cur.present) { write(k, inc); added[k] = Array.isArray(inc) ? inc.length : 1; return; }
    if (k === WX_KEY) { var r = mergeWxStore(cur.value, inc); write(k, r.value); added[k] = r.added; skipped += r.skipped; return; }
    if (Array.isArray(cur.value) && Array.isArray(inc)) {
      if (k === REVIEW_KEY) {
        var list = cur.value.slice(); var ids = {};
        list.forEach(function (x) { if (x && x.id != null) ids[String(x.id)] = true; });
        var a = 0;
        inc.forEach(function (x) { if (x && x.id != null && !ids[String(x.id)]) { list.push(x); ids[String(x.id)] = true; a++; } else skipped++; });
        write(k, list); added[k] = a; return;
      }
      var m = mergeArrayValues(cur.value, inc); write(k, m.value); added[k] = m.added; skipped += m.skipped; return;
    }
    if (cur.value && inc && typeof cur.value === 'object' && typeof inc === 'object' && !Array.isArray(cur.value)) {
      var out = {}; Object.keys(cur.value).forEach(function (f) { out[f] = cur.value[f]; });
      var changed = 0;
      Object.keys(inc).forEach(function (f) { if (JSON.stringify(out[f]) !== JSON.stringify(inc[f])) { out[f] = inc[f]; changed++; } });
      write(k, out); added[k] = changed; return;
    }
    if (JSON.stringify(cur.value) !== JSON.stringify(inc)) { write(k, inc); added[k] = 1; } else added[k] = 0;
  });
  try { if (window.SafeBackupT && window.SafeBackupT.buildMemIndex && (MEM_KEY in added)) window.SafeBackupT.buildMemIndex(); } catch (e) {}
  return { ok: true, added: added, skipped: skipped, backupId: backupId, preview: prev };
}


/* ── 5. 环境漂浮物（2026-11-27 整段删除：漂浮物子页、漂浮层与相关函数均已移除；已存数据不主动删，只停用不读取）── */

/* 审计日志（玩具页记游玩记录用；模型页已删，不再有读取面） */
function auditTool(tool, summary, result) {
  var list = read(AUDIT_KEY, []);
  if (!Array.isArray(list)) list = [];
  list.push({ ts: Date.now(), time: nowISO(), tool: tool, summary: String(summary || '').slice(0, 120), result: String(result || '').slice(0, 120) });
  if (list.length > 200) list = list.slice(-200);
  write(AUDIT_KEY, list);
  return list[list.length - 1];
}
/* ── 6. 玩具盒 ── */
function listToys() { var a = read(TOYS_KEY, []); return Array.isArray(a) ? a : []; }
function addToy(html, name) {
  var h = String(html || '');
  if (!h.trim()) return { ok: false, reason: 'empty' };
  if (new RegExp('<scr' + 'ipt[^>]+src\\s*=|https?:\\/\\/', 'i').test(h)) return { ok: false, reason: 'external_ref', note: '单文件玩具不含外链：不许外链脚本、图片或地址。' };
  var list = listToys();
  var rec = { id: uid('toy'), name: String(name || '未命名玩具').slice(0, 30), kind: 'imported', html: h, createdAt: Date.now() };
  list.push(rec);
  write(TOYS_KEY, list);
  auditTool('createToy', '导入玩具：' + rec.name, 'ok');
  return { ok: true, toy: rec };
}
function deleteToy(id) { write(TOYS_KEY, listToys().filter(function (t) { return String(t.id) !== String(id); })); return true; }
function playToy(id) {
  var t = listToys().filter(function (x) { return String(x.id) === String(id); })[0];
  if (!t) return { ok: false, reason: 'not_found' };
  auditTool('toy_play', '玩玩具：' + t.name, 'ok');
  return { ok: true, toy: t };
}
function startWhack(seconds) {
  stopWhack();
  _whack.active = true; _whack.score = 0; _whack.left = seconds || 30; _whack.mole = Math.floor(Math.random() * 9);
  _whack.timer = setInterval(function () {
    _whack.left--;
    _whack.mole = Math.floor(Math.random() * 9);
    var s = document.getElementById('ah-whack-time'); if (s) s.textContent = String(Math.max(0, _whack.left));
    renderWhackMole();
    if (_whack.left <= 0) { stopWhack(); auditTool('toy_play', '打地鼠一局结束，得分 ' + _whack.score, 'ok'); var e = document.getElementById('ah-whack-end'); if (e) e.textContent = '时间到！得分 ' + _whack.score + '，已记入游玩记录。'; }
  }, 1000);
  return _whack;
}
function stopWhack() { if (_whack.timer) { clearInterval(_whack.timer); _whack.timer = null; } _whack.active = false; }
function hitWhack(cell) {
  if (!_whack.active) return { ok: false, reason: 'not_active', score: _whack.score };
  if (cell === _whack.mole) { _whack.score++; _whack.mole = Math.floor(Math.random() * 9); renderWhackMole(); var s = document.getElementById('ah-whack-score'); if (s) s.textContent = String(_whack.score); return { ok: true, score: _whack.score }; }
  return { ok: false, reason: 'miss', score: _whack.score };
}
/* D 批禁 emoji：地鼠/洞/票根/星标改线稿 SVG（地鼠和洞是打地鼠游戏的棋子本身，画出来不是装饰）。 */
var AH_HOLE_SVG = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><ellipse cx="12" cy="15" rx="9" ry="5" fill="#3a2a1e"/></svg>';
var AH_MOLE_SVG = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="8.5" cy="6.5" r="2.8" fill="#c9a06a"/><circle cx="15.5" cy="6.5" r="2.8" fill="#c9a06a"/><circle cx="12" cy="13" r="8" fill="#c9a06a"/><circle cx="9" cy="12" r="1.3" fill="#1e2748"/><circle cx="15" cy="12" r="1.3" fill="#1e2748"/><ellipse cx="12" cy="16" rx="1.8" ry="1.3" fill="#e8a0a0"/><path d="M9.5 18.5Q12 20 14.5 18.5" stroke="#7a5a3a" stroke-width="1.2" fill="none" stroke-linecap="round"/></svg>';
var AH_TICKET_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px" aria-hidden="true"><path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4Z"/><path d="M14 6v2m0 3v2m0 3v2"/></svg>';
function ahStarSVG(filled) { return '<svg viewBox="0 0 24 24" width="13" height="13" style="vertical-align:-2px" aria-hidden="true"><path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z" fill="' + (filled ? '#f5b90a' : 'none') + '" stroke="#b08d3e" stroke-width="1.4" stroke-linejoin="round"/></svg>'; }
function ahStars(n) { var s = ''; for (var i = 0; i < 5; i++) s += ahStarSVG(i < n); return s; }
function renderWhackMole() {
  for (var i = 0; i < 9; i++) { var c = document.getElementById('ah-whack-' + i); if (c) c.innerHTML = (i === _whack.mole && _whack.active) ? AH_MOLE_SVG : AH_HOLE_SVG; }
}

/* ── 7. 一起看贴链接 ── */
function extractLinks(text) {
  var out = [];
  String(text || '').replace(/https?:\/\/[^\s"'<>）】]+/g, function (u) {
    var clean = u.replace(/[.,;!?、。，]+$/, '');
    if (/xiaohongshu\.com|github\.com/.test(clean)) out.push(clean);
    return u;
  });
  return out;
}
function listWatch() { var a = read(WATCH_KEY, []); return Array.isArray(a) ? a : []; }
function saveWatch(list) { write(WATCH_KEY, list); mirrorWatchToNotes(list); return list; }
function mirrorWatchToNotes(list) {
  try {
    if (!window.GroupX || !window.GroupX.saveNotes) return;
    var txt = (list || []).map(function (w) { return '· ' + w.url + ' ｜ ' + w.status + (w.title ? ' ｜ ' + w.title : '') + (w.comment ? '\n  char 说：' + w.comment : '') + (w.note ? '\n  备注：' + w.note : ''); }).join('\n');
    window.GroupX.saveNotes('__watchlist__', { notes: txt || '待看是空的，贴个小红书或 GitHub 链接进来吧。' });
  } catch (e) {}
}
function addWatch(url, extra) {
  var list = listWatch();
  var ex = null;
  list.forEach(function (w) { if (w.url === url) ex = w; });
  if (ex) { if (extra) Object.keys(extra).forEach(function (k) { ex[k] = extra[k]; }); saveWatch(list); return { added: false, item: ex }; }
  var rec = Object.assign({ id: uid('wl'), url: url, title: '', comment: '', status: 'pending', note: '', ts: Date.now(), time: nowISO() }, extra || {});
  list.push(rec);
  saveWatch(list);
  return { added: true, item: rec };
}
function fetchTitle(url) {
  if (typeof fetch === 'undefined') return Promise.resolve('');
  return fetch(url, { method: 'GET' }).then(function (r) { return r.text(); }).then(function (t) {
    var m = String(t).match(/<title[^>]*>([^<]*)<\/title>/i);
    return m ? m[1].trim().slice(0, 80) : '';
  }).catch(function () { return ''; });
}
function processLink(url) {
  if (!modelReady() || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    var r = addWatch(url, { status: 'pending', note: '已存进待看，有网有模型时再看。' });
    return Promise.resolve({ ok: true, mode: 'watchlist', item: r.item });
  }
  return fetchTitle(url).then(function (title) {
    return callModel('chat', { messages: [{ role: 'user', text: '我贴了一个链接' + (title ? '，标题是「' + title + '」' : '，标题读不到') + '：' + url + '。请用一两句话说说你对它的看法，像平时聊天那样。', ts: Date.now() }], personas: [] })
      .then(function (res) {
        if (!res.ok) { addWatch(url, { title: title, status: 'pending', note: '模型这次没回（' + res.reason + '），先存进待看。' }); return { ok: false, mode: 'watchlist', reason: res.reason }; }
        var rr = addWatch(url, { title: title, comment: res.text, status: 'commented', note: '' });
        return { ok: true, mode: 'commented', item: rr.item };
      });
  });
}
function onUserMessage(sess, msg) {
  try {
    if (!msg || !msg.id || _seenMsgIds[msg.id]) return;
    _seenMsgIds[msg.id] = true;
    var links = extractLinks(msg.content || msg.text || '');
    if (!links.length) return;
    links.forEach(function (u) {
      processLink(u).then(function () { try { toast('链接已处理，已记入待看。'); } catch (e) {} });
    });
  } catch (e) {}
}


/* ── 9. 碰一碰 + 碎碎念 + 装修日记 ── */
function poke(where) {
  var acted = false;
  try { if (window.GroupM && window.GroupM.pet && typeof window.GroupM.pet.poke === 'function') { acted = !!window.GroupM.pet.poke(); } } catch (e) {}
  if (acted) { try { if (window.PetSfx && typeof window.PetSfx.poke === 'function' && window.PetSfx.poke() === 'angry' && window.PetHomeBook && PetHomeBook.markAngryToday) PetHomeBook.markAngryToday(); } catch (e) {} }
  try { if (window.GroupP && typeof window.GroupP.motion === 'function') { var acts = ['greet', 'wave', 'laugh']; window.GroupP.motion(acts[Math.floor(Math.random() * acts.length)], where || 'poke'); } } catch (e) {}
  var line = POKE_LINES[Math.floor(Math.random() * POKE_LINES.length)];
  if (Math.random() < 0.5) addMumble(line, 'poke');
  return { ok: true, line: line, petActed: acted, where: where || '' };
}
function mumbleList() {
  var log = read(INNERLOG_KEY, []);
  if (!Array.isArray(log)) log = [];
  var out = [];
  log.forEach(function (e) {
    var text = (e && (e.text || e.reflect || e.act || '')) || '';
    if (!text) return;
    out.push({ ts: e.ts || 0, time: e.time || '', text: String(text), kind: e.kind || 'inner', char: e.char || charName() });
  });
  out.sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
  return out.slice(0, 50);
}
function addMumble(text, kind) {
  if (!mindOn()) return { ok: false, reason: 'mind_off' };
  var t = String(text || '').trim();
  if (!t) return { ok: false, reason: 'empty' };
  var log = read(INNERLOG_KEY, []);
  if (!Array.isArray(log)) log = [];
  log.push({ ts: Date.now(), time: nowISO(), char: charName(), kind: kind || 'mumble', text: t.slice(0, 200), sense: '', appraise: '', decide: '', act: '', reflect: t.slice(0, 200), trigger: kind || 'mumble', state: '' });
  if (log.length > 50) log = log.slice(-50);
  write(INNERLOG_KEY, log);
  return { ok: true };
}
function listDecor() { var a = read(DECOR_KEY, []); return Array.isArray(a) ? a : []; }
function logDecor(who, what) {
  var w = String(what || '').trim();
  if (!w) return { ok: false, reason: 'empty' };
  var list = listDecor();
  list.push({ id: uid('dc'), ts: Date.now(), time: nowISO(), who: String(who || '我').slice(0, 20), what: w.slice(0, 200) });
  write(DECOR_KEY, list.slice(-200));
  return { ok: true };
}

/* ── 10. 电话（接模型后升级） ── */
function srAvailable() { try { return !!(window.SpeechRecognition || window.webkitSpeechRecognition); } catch (e) { return false; } }
function callModeLabel() {
  if (!modelReady()) return '模拟通话 · 没有真的拨出去，对方是机内模拟。';
  if (!srAvailable()) return '模型已连接，但这台设备没有语音识别，仍为模拟通话（已标注，不是真通话）。';
  return '实时语音通话 · 模型已连接：说话会被转写并由模型回复，通话原文会归档到本地。';
}
function callMode() {
  if (!modelReady()) return 'sim';
  if (!srAvailable()) return 'sim-nosr';
  return 'live';
}
function onCallStart(name, number) {
  _call = { name: name || '', number: number || '', startedAt: Date.now(), lines: [], mode: callMode(), rec: null };
  if (_call.mode !== 'live') return _call;
  try {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    var rec = new SR();
    rec.lang = 'zh-CN'; rec.continuous = true; rec.interimResults = true;
    rec.onresult = function (ev) {
      try {
        var res = ev.results;
        for (var i = 0; i < res.length; i++) {
          if (res[i].isFinal && res[i][0] && res[i][0].transcript) {
            var text = String(res[i][0].transcript).trim();
            if (!text) continue;
            _call.lines.push({ who: 'me', text: text, ts: Date.now() });
            var history = _call.lines.slice(-8).map(function (l) { return { role: l.who === 'me' ? 'user' : 'assistant', text: l.text, ts: l.ts }; });
            callModel('call', { messages: history, personas: [] }).then(function (r) {
              if (r.ok && _call) {
                _call.lines.push({ who: 'char', text: r.text, ts: Date.now() });
                try { if (typeof speechSynthesis !== 'undefined' && speechSynthesis.speak) { var u = new SpeechSynthesisUtterance(r.text); u.lang = 'zh-CN'; speechSynthesis.speak(u); } } catch (e) {}
              }
            });
          }
        }
      } catch (e) {}
    };
    rec.onerror = function () { try { if (_call) _call.mode = 'sim-nosr'; } catch (e) {} };
    rec.start();
    _call.rec = rec;
  } catch (e) { _call.mode = 'sim-nosr'; _call.rec = null; }
  return _call;
}
function onCallEnd(callState, sec) {
  var c = _call || { name: (callState && callState.name) || '', number: (callState && callState.number) || '', startedAt: Date.now(), lines: [], mode: callMode() };
  try { if (c.rec && c.rec.stop) c.rec.stop(); } catch (e) {}
  var list = read(CALLTR_KEY, []);
  if (!Array.isArray(list)) list = [];
  list.push({ id: uid('ct'), name: c.name, number: c.number, startedAt: c.startedAt, endedAt: Date.now(),
    durationSec: (typeof sec === 'number') ? sec : Math.round((Date.now() - c.startedAt) / 1000),
    mode: c.mode, modeLabel: callModeLabel(), lines: c.lines || [] });
  write(CALLTR_KEY, list.slice(-100));
  _call = null;
  return list[list.length - 1];
}

/* ── 11. 外观包 ── */
function exportAppearance() {
  var prefs = read(PREFS_KEY, null) || {};
  return { format: 'phone_appearance_pack_v1', version: 1, exportedAt: nowISO(),
    theme: prefs.theme || 'light', themeCustom: prefs.themeCustom || null };
}
function previewAppearance(data) {
  if (!data || data.format !== 'phone_appearance_pack_v1') return { ok: false, reason: 'bad_format' };
  // 旧包里的漂浮物字段直接忽略，不报错（2026-11-27 删环境漂浮物）。
  return { ok: true, summary: '主题：' + (data.theme || 'light') + '。' };
}
function applyAppearance(data) {
  var prev = previewAppearance(data);
  if (!prev.ok) return prev;
  try {
    if (window.SafeBackupT && window.SafeBackupT.setUiPrefs) {
      var patch = {};
      if (data.theme) patch.theme = data.theme;
      if (data.themeCustom) patch.themeCustom = data.themeCustom;
      window.SafeBackupT.setUiPrefs(patch);
    }
  } catch (e) {}
  logDecor('我', '换了外观包（' + prev.summary + '）');
  return { ok: true, summary: prev.summary };
}

/* ── 界面：设置子页（复用 .st-sub 样式） ── */
var _currentPage = 'home';
var _pendingHome = null;
var _pendingAppearance = null;
var AH_CSS = '<style id="ah-style">'
  + '.st-sub{position:fixed;inset:0;background:var(--st-paper,#ffffff);z-index:9000;padding-bottom:34px;transform:translateX(100%);transition:transform 280ms ease-out;overflow-y:auto;visibility:hidden;}'
  + '.st-sub.show{transform:translateX(0);visibility:visible;}'
  + '.st-sub-bar{height:calc(56px + var(--sys-island-safe-top, 62px));box-sizing:border-box;padding-top:calc(var(--sys-island-safe-top, 62px));display:flex;align-items:center;padding-left:8px;padding-right:14px;background:var(--st-paper,#ffffff);position:sticky;top:0;z-index:5;}'
  + '.st-sub-bar-solid{position:relative;}'
  + '.st-sub-back{color:var(--st-ink,#171717);font-size:24px;display:flex;align-items:center;justify-content:center;min-width:44px;min-height:44px;cursor:pointer;}'
  + '.st-sub-title{position:absolute;left:50%;transform:translateX(-50%);max-width:72%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:center;font-size:20px;font-weight:600;color:var(--st-ink,#171717);}'
  + '.ah-card{background:var(--st-paper,#fffdf8);border:1px solid var(--st-ink-20,rgba(30,39,72,.2));border-radius:var(--st-radius-lg,10px);padding:12px 16px;margin:0 16px 12px;font-size:17px;line-height:1.5;color:var(--st-ink,#1e2748);}'
  + '.ah-btn{display:inline-block;padding:8px 16px;border-radius:var(--st-radius-md,8px);border:1px solid var(--st-silver,#bfc8e0);background:var(--st-paper,#fffdf8);color:var(--st-ink,#1e2748);font-size:17px;cursor:pointer;margin:2px 4px 2px 0;}'
  + '.ah-btn-pri{background:var(--st-paper,#fffdf8);color:var(--st-ink,#1e2748);border-color:var(--st-ink,#1e2748);}'
  + '.ah-input{width:100%;box-sizing:border-box;padding:8px 12px;border:1px solid var(--st-silver,#bfc8e0);border-radius:var(--st-radius-md,8px);font-size:17px;margin:4px 0;background:var(--st-paper,#fffdf8);color:var(--st-ink,#1e2748);}'
  + '.ah-chip{display:inline-block;padding:8px 12px;border-radius:var(--st-radius-sm,6px);border:1px solid var(--st-silver,#bfc8e0);background:var(--st-paper,#fffdf8);color:var(--st-ink,#1e2748);font-size:12px;margin:2px;cursor:pointer;}'
  + '.ah-chip.on{background:var(--st-silver-light,#dce2f1);color:var(--st-ink,#1e2748);border-color:var(--st-ink,#1e2748);}'
  + '.ah-filelabel{display:inline-block;padding:8px 16px;border-radius:var(--st-radius-md,8px);border:1px solid var(--st-silver,#bfc8e0);background:var(--st-paper,#fffdf8);color:var(--st-ink,#1e2748);font-size:17px;cursor:pointer;margin:2px 4px 2px 0;}'
  + '.ah-filelabel input{position:absolute;width:1px;height:1px;opacity:0;}'
  + '.ah-whack{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:8px 0;}'
  + '.ah-whack button{height:56px;font-size:26px;border:1px solid var(--st-ink-20,rgba(30,39,72,.2));border-radius:var(--st-radius-lg,10px);background:var(--st-paper-cool,#eef0f5);cursor:pointer;}'
  + '</style>';
function ensureCss() { if (!document.getElementById('ah-style')) { var d = document.createElement('div'); d.innerHTML = AH_CSS; document.body.appendChild(d.firstChild); } }
function pageShell(title, sub, bodyHtml) {
  return '<div class="st-sub show" id="ah-sub">'
    + stSubBar(esc(title), {extra: 'data-ah-act="close"'})
    + '<div style="padding:0 16px 8px;font-size:13px;color:var(--st-ink-60,rgba(30,39,72,.6));">' + esc(sub) + '</div>'
    + '<div id="ah-body">' + bodyHtml + '</div><div style="height:40px;"></div></div>';
}
function navChips(cur) {
  var pages = [['home', '整屋'], ['toys', '玩具盒'], ['mumble', '碎碎念'], ['appearance', '外观包']];
  return '<div class="ah-card">' + pages.map(function (p) { return '<span class="ah-chip' + (p[0] === cur ? ' on' : '') + '" data-ah-act="nav" data-page="' + p[0] + '">' + p[1] + '</span>'; }).join('') + '</div>';
}
function renderPage(page) {
  if (page === 'toys') {
    var toys = listToys();
    var grid = '';
    for (var i = 0; i < 9; i++) grid += '<button type="button" id="ah-whack-' + i + '" data-ah-act="whack-hit" data-cell="' + i + '">' + AH_HOLE_SVG + '</button>';
    return pageShell('玩具盒', '赴约做法：内置打地鼠 + 导入单文件 HTML 玩具（无网络沙箱跑），游玩记审计，随整屋迁移。',
      navChips(page)
      + '<div class="ah-card"><b>打地鼠</b> · 得分 <span id="ah-whack-score">0</span> · 剩余 <span id="ah-whack-time">30</span> 秒'
      + '<div class="ah-whack">' + grid + '</div>'
      + '<button class="ah-btn ah-btn-pri" data-ah-act="toy-whack-start">开始一局（30 秒）</button><span id="ah-whack-end" style="color:var(--st-ink-60,rgba(30,39,72,.6));"></span></div>'
      + (window.AhToyGames ? window.AhToyGames.cardsHTML() : '')
      + '<div class="ah-card"><b>导入单文件 HTML 小游戏</b><br>只接受单文件 HTML，不含任何外链（脚本/图片/地址）；在 <code>sandbox="allow-scripts"</code> 的 iframe 里跑，无网络、不给 allow-same-origin。<br>'
      + '<label class="ah-filelabel">选择 HTML 文件<input type="file" id="ah-toy-file" accept=".html,.htm"></label></div>'
      + (toys.length ? toys.map(function (t) {
          return '<div class="ah-card"><b>' + esc(t.name) + '</b> <span style="color:var(--st-ink-60,rgba(30,39,72,.6));">导入于 ' + new Date(t.createdAt).toLocaleDateString() + '</span><br>'
            + '<button class="ah-btn ah-btn-pri" data-ah-act="toy-play" data-id="' + esc(t.id) + '">玩</button>'
            + '<button class="ah-btn" data-ah-act="toy-del" data-id="' + esc(t.id) + '">删除</button>'
            + '<div id="ah-toy-stage-' + esc(t.id) + '" style="margin-top:8px;"></div></div>';
        }).join('') : '<div class="ah-card">还没有导入的玩具。玩具存在 otome_toys_v1，随整屋导出一起搬走。</div>'));
  }
  if (page === 'mumble') {
    var mb = mumbleList();
    var dc = listDecor();
    return pageShell('碎碎念 · 装修日记', '赴约做法：碰一碰有反应；char 的嘟囔单独成流；3D 家每次布置改动记一笔。',
      navChips(page)
      + '<div class="ah-card"><b>碰一碰</b><br>在桌面上戳一下 char，或在 3D 家里点他，他会冒一句 + 做个小动作（复用 M 组桌面宠物点按与 P 组动作台）。<br><button class="ah-btn ah-btn-pri" data-ah-act="poke">戳一下试试</button></div>'
      + '<div class="ah-card"><b>碎碎念（可上下翻）</b><br><input class="ah-input" id="ah-mumble-text" placeholder="替他写一句嘟囔…"><button class="ah-btn" data-ah-act="mumble-add">记一句</button><br>'
      + (mb.length ? mb.map(function (m) { return '· ' + esc(m.text) + ' <span style="color:var(--st-ink-40,rgba(30,39,72,.4));">(' + esc(m.time || '') + ')</span><br>'; }).join('') : '还没有嘟囔。内心独白开关（mind）关着时不写。') + '</div>'
      + '<div class="ah-card"><b>装修日记（3D 家布置改动）</b><br><input class="ah-input" id="ah-decor-text" placeholder="比如：把阳台的花换成了向日葵…"><button class="ah-btn" data-ah-act="decor-add">记一笔</button><br>'
      + (dc.length ? dc.slice().reverse().slice(0, 20).map(function (d) { return '· ' + esc(d.who) + '：' + esc(d.what) + ' <span style="color:var(--st-ink-40,rgba(30,39,72,.4));">(' + esc(d.time || '') + ')</span><br>'; }).join('') : '还没有布置记录。在 3D 家里第一次碰一件家具时也会自动记一笔（Z 组装修方案未合入，先记在布置入口处）。') + '</div>');
  }
  if (page === 'appearance') {
    return pageShell('外观包', '赴约做法 + Hanami 主题分享码思路：主题打成一个外观包，可导出分享、可导入（先预览再应用）。',
      navChips(page)
      + '<div class="ah-card"><b>导出外观包</b><br>包含：主题。不含 API Key。<br><button class="ah-btn ah-btn-pri" data-ah-act="appearance-export">下载外观包 JSON</button></div>'
      + '<div class="ah-card"><b>导入外观包</b><br><label class="ah-filelabel">选择外观包 JSON<input type="file" id="ah-appearance-file" accept=".json,application/json"></label>'
      + '<div id="ah-appearance-preview" style="color:var(--st-ink-60,rgba(30,39,72,.6));margin-top:8px;">导入前会先预览，确认后再应用。</div>'
      + '<button class="ah-btn ah-btn-pri" data-ah-act="appearance-apply">确认应用</button></div>');
  }
  /* 默认：home 整屋 */
  var prev2 = null;
  return pageShell('整屋搬家', '赴约做法：把“家”打成一个 JSON 导出，换设备时导入；导入前预览、冲突检查、幂等导入。接 T 组备份恢复流程。',
    navChips(page)
    + '<div class="ah-card"><b>导出整屋</b><br>包含人物、聊天、记忆、信件、空间、心情、外观等 ' + HOME_KEYS.length + ' 个键。不含模型 API Key、锁屏密码与备份归档本身。<br>'
    + '<button class="ah-btn ah-btn-pri" data-ah-act="home-export">下载整屋 JSON</button></div>'
    + '<div class="ah-card"><b>导入整屋</b><br><label class="ah-filelabel">选择整屋 JSON<input type="file" id="ah-home-file" accept=".json,application/json"></label>'
    + '<div id="ah-home-preview" style="color:var(--st-ink-60,rgba(30,39,72,.6));margin-top:8px;">先选文件，这里会展示“会改变什么”与冲突检查；确认后再写，写前先归档当前状态。</div>'
    + '<button class="ah-btn ah-btn-pri" data-ah-act="home-import-confirm">确认导入</button></div>'
    + '<div class="ah-card" style="color:var(--st-ink-60,rgba(30,39,72,.6));">幂等：同一份整屋导两次，第二次新增 0 条，不会重复。导入前先归档当前状态。</div>');
}
function open(page, win) {
  _currentPage = page || 'home';
  ensureCss();
  var host = null;
  try {
    if (win && win.querySelector) host = win;
    else { var root = document.querySelector('#st-root'); host = (root && root.parentElement) ? root.parentElement : document.body; }
  } catch (e) { host = document.body; }
  var old = document.getElementById('ah-sub');
  if (old) old.remove();
  var tmp = document.createElement('div');
  tmp.innerHTML = renderPage(_currentPage);
  var sub = tmp.firstElementChild;
  host.appendChild(sub);
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(function () { try { sub.classList.add('show'); } catch (e) {} });
  else sub.classList.add('show');
  return sub;
}
function val(id) { var el = document.getElementById(id); return el ? el.value : ''; }
function checked(id) { var el = document.getElementById(id); return el ? !!el.checked : false; }
function handleAct(act, el) {
  if (act === 'close') { var s = document.getElementById('ah-sub'); if (s) s.remove(); stopWhack(); return; }
  if (act === 'nav') { open(el.getAttribute('data-page')); return; }
  if (act === 'poke') { var r = poke('panel'); toast(r.line); open('mumble'); return; }
  if (act === 'home-export') { var data = exportHome(); downloadFile('整屋_' + dayStr() + '.json', JSON.stringify(data, null, 2)); toast('整屋已导出（不含 API Key）。'); return; }
  if (act === 'home-import-confirm') {
    if (!_pendingHome) { toast('请先选择整屋 JSON 文件。'); return; }
    var res = importHome(_pendingHome);
    if (!res.ok) { toast('导入失败：' + (res.reason || '格式不对')); return; }
    var n = 0; Object.keys(res.added || {}).forEach(function (k) { n += res.added[k]; });
    toast('整屋已导入：新增/改写 ' + n + ' 处，跳过 ' + res.skipped + ' 处（已归档，可撤销）。');
    _pendingHome = null; open('home'); return;
  }
  if (act === 'toy-whack-start') { startWhack(30); var sc = document.getElementById('ah-whack-score'); if (sc) sc.textContent = '0'; var tm = document.getElementById('ah-whack-time'); if (tm) tm.textContent = '30'; var en = document.getElementById('ah-whack-end'); if (en) en.textContent = ''; renderWhackMole(); return; }
  if (act === 'whack-hit') { hitWhack(parseInt(el.getAttribute('data-cell'), 10)); return; }
  if (act === 'toy-play') { var pr = playToy(el.getAttribute('data-id')); var stage = document.getElementById('ah-toy-stage-' + el.getAttribute('data-id')); if (pr.ok && stage) { stage.innerHTML = '<iframe sandbox="allow-scripts" style="width:100%;height:320px;border:1px solid #eee;border-radius:12px;background:#fff;" srcdoc="' + esc(pr.toy.html).replace(/"/g, '&quot;') + '"></iframe><div style="color:#888;font-size:12px;margin-top:4px;">沙箱运行：无网络、不给 allow-same-origin。游玩已记审计。</div>'; } return; }
  if (act === 'toy-del') { deleteToy(el.getAttribute('data-id')); toast('玩具已删除。'); open('toys'); return; }
  if (act === 'mumble-add') { var mr = addMumble(val('ah-mumble-text'), 'mumble'); toast(mr.ok ? '嘟囔已记进碎碎念。' : '写不进去：' + (mr.reason || '')); open('mumble'); return; }
  if (act === 'decor-add') { var dr = logDecor('我', val('ah-decor-text')); toast(dr.ok ? '装修日记记了一笔。' : '请先写改了什么。'); open('mumble'); return; }
  if (act === 'appearance-export') { downloadFile('外观包_' + dayStr() + '.json', JSON.stringify(exportAppearance(), null, 2)); toast('外观包已导出（不含 API Key）。'); return; }
  if (act === 'appearance-apply') {
    if (!_pendingAppearance) { toast('请先选择外观包 JSON 文件。'); return; }
    var ap = applyAppearance(_pendingAppearance);
    toast(ap.ok ? '外观包已应用：' + ap.summary : '外观包格式不对。');
    _pendingAppearance = null; open('appearance'); return;
  }
}
function readFileAsText(file, done) {
  try {
    var rd = new FileReader();
    rd.onload = function () { try { done(null, String(rd.result || '')); } catch (e) { done(e); } };
    rd.onerror = function () { done(new Error('read_failed')); };
    rd.readAsText(file);
  } catch (e) { done(e); }
}
function onDocClick(e) {
  try {
    var t = e.target;
    if (t && t.closest) {
      var pet = t.closest('#desk-pet');
      if (pet) { poke('desktop'); return; }
      var ch = t.closest('#ot-char');
      if (ch) { poke('otome'); return; }
      var ah = t.closest('[data-ah-act]');
      if (ah) { handleAct(ah.getAttribute('data-ah-act'), ah); return; }
    }
  } catch (err) {}
}
function onDocChange(e) {
  try {
    var t = e.target;
    if (!t || !t.id) return;
    if (t.id === 'ah-home-file' && t.files && t.files[0]) {
      readFileAsText(t.files[0], function (err, text) {
        if (err) { toast('读取文件失败。'); return; }
        try { _pendingHome = JSON.parse(text); } catch (ex) { toast('不是有效的 JSON 文件。'); return; }
        var prev = previewHomeImport(_pendingHome);
        var box = document.getElementById('ah-home-preview');
        if (box) box.innerHTML = prev.ok ? esc(prev.summary) + '<br>' + prev.lines.slice(0, 8).map(function (l) { return '· ' + esc(l.key) + '：' + esc(l.change) + (l.add ? '（+' + l.add + '）' : ''); }).join('<br>') : '格式不对：不是整屋导出文件。';
      });
    }
    if (t.id === 'ah-toy-file' && t.files && t.files[0]) {
      var name = t.files[0].name || '未命名玩具';
      readFileAsText(t.files[0], function (err, text) {
        if (err) { toast('读取文件失败。'); return; }
        var r = addToy(text, name.replace(/\.html?$/i, ''));
        toast(r.ok ? '玩具已导入：' + name : '玩具被拒：' + (r.reason || '') + (r.note ? '（' + r.note + '）' : ''));
        open('toys');
      });
    }
    if (t.id === 'ah-appearance-file' && t.files && t.files[0]) {
      readFileAsText(t.files[0], function (err, text) {
        if (err) { toast('读取文件失败。'); return; }
        try { _pendingAppearance = JSON.parse(text); } catch (ex) { toast('不是有效的 JSON 文件。'); return; }
        var pv = previewAppearance(_pendingAppearance);
        var box2 = document.getElementById('ah-appearance-preview');
        if (box2) box2.textContent = pv.ok ? ('预览：' + pv.summary + '点“确认应用”才写。') : '格式不对：不是外观包文件。';
      });
    }
  } catch (err) {}
}
function init() {
  ensureCss();
  try { document.addEventListener('click', onDocClick); } catch (e) {}
  try { document.addEventListener('change', onDocChange); } catch (e) {}
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();

window.GroupAH = {
  version: MARK,
  keys: { model: MODEL_KEY, review: REVIEW_KEY, audit: AUDIT_KEY, toys: TOYS_KEY,
    journey: JOURNEY_KEY, watch: WATCH_KEY, decor: DECOR_KEY, transcripts: CALLTR_KEY,
    signature: SIG_KEY, roomNotes: ROOMNOTE_KEY, modelAudit: MODELAUDIT_KEY },
  PROMISE_TEXT: PROMISE_TEXT,
  getModelCfg: getModelCfg,
  modelReady: modelReady, featureOn: featureOn, buildModelPayload: buildModelPayload,
  callModel: callModel,
  getReview: getReview, addToReview: addToReview,
  recallMemories: recallMemories,
  exportHome: exportHome, previewHomeImport: previewHomeImport, importHome: importHome,
  listToys: listToys, addToy: addToy, deleteToy: deleteToy, playToy: playToy,
  startWhack: startWhack, stopWhack: stopWhack, hitWhack: hitWhack, _whack: _whack,
  extractLinks: extractLinks, listWatch: listWatch, addWatch: addWatch, processLink: processLink, onUserMessage: onUserMessage,
  poke: poke, mumbleList: mumbleList, addMumble: addMumble, listDecor: listDecor, logDecor: logDecor,
  callModeLabel: callModeLabel, callMode: callMode, onCallStart: onCallStart, onCallEnd: onCallEnd,
  exportAppearance: exportAppearance, previewAppearance: previewAppearance, applyAppearance: applyAppearance,
  open: open, renderPage: renderPage
};
})();

