/* ══════════ CAT7-GAMES · 第 7 类「一起玩的游戏」════════════════════════════════════════
   做法来源（只学功能做法；许可证不允许的只学不抄）：
   - AIRI（moeru-ai/airi，MIT；作者 Moeru AI Project AIRI Team）：和角色一起玩游戏——
     原版是 Mineflayer 智能体玩真 Minecraft、Factorio 是独立概念验证（PoC），
     都要真服务器/真游戏，本单文件手机没有。本机做的是手机内可玩的简化版，
     界面诚实标注“手机内简化版，非真联机”。MIT 允许改写，署名见各游戏页脚。
   - SullyOS（qegj567/cloud-sullyos，源码可见、PolyForm 非商业）：TRPG 玩法与
     30+ 应用里“一起玩”的做法。代码一行不抄，只学“骰子 + 分支剧情 + 可玩完一局”的做法。
   - AI Virtual Phone（xiaolongbao0709/ai-virtual-phone，AGPL-3.0-only）：查手机/
     采访/地图冒险/视觉小说/像素小屋/记忆潜水等玩法。AGPL 代码一行不抄，
     只学玩法；其中查手机、地图冒险（乌有乡）、视觉小说、文游本机已有，
     本文件只补“至少一条可玩的线”里缺的那几条（TRPG / 采访 / 像素小屋 /
     记忆潜水 / 方块小屋 / 迷你工厂 + 一部内置 VN 短篇），不另起重复 app。
   - Yuzuki（gaigai315/yuzuki-phone，版权所有、禁止二次发布）：只学做法
     （游戏共用 AI 上下文与剧情时间引擎的思路），代码一行不抄。
   挂载：新游戏经既有 window.AhToyGames._register 推进微信玩具盒（js/81），
   不改 js/81、不改 js/24；内置 VN 经既有 AWGroup.parseSKSVN + saveVN 写进
   剧本 app 的 VN 列表（phone_script_vn_v1），可删。
   样式：maison-des-mots（墨蓝 #1e2748 / 银蓝 #dce2f1 / 奶油纸 #fffdf8 / 莲粉点缀），
   默认归巢白，不许黑 UI；手机 UI 禁用任何 emoji。 ══════════════════════════════════ */
(function () {
'use strict';
if (window.Cat7Games) return;
var MARK = 'CAT7-GAMES-v1';
var GC_KEY = 'guichao.memories.v1', PC_KEY = 'cike_postcards_v1', LOG_KEY = 'char_inner_log_v1';

var SOURCES = [
  { name: 'AIRI', repo: 'github.com/moeru-ai/airi', author: 'Moeru AI Project AIRI Team', license: 'MIT', use: '一起玩 Minecraft / Factorio 的做法；原版是智能体玩真游戏，本机是手机内简化版' },
  { name: 'SullyOS（手抓糯米机）', repo: 'github.com/qegj567/cloud-sullyos', author: 'NMJ', license: '源码可见，非商业（PolyForm Noncommercial 1.0.0）', use: 'TRPG 骰子冒险的做法；代码一行不抄' },
  { name: 'AI Virtual Phone', repo: 'github.com/xiaolongbao0709/ai-virtual-phone', author: 'XIAOLONGBAO0709', license: 'AGPL-3.0-only', use: '查手机/采访/地图冒险/视觉小说/像素小屋/记忆潜水的做法；代码一行不抄' },
  { name: 'Yuzuki', repo: 'github.com/gaigai315/yuzuki-phone', author: 'gaigai315', license: '版权所有，禁止二次发布', use: '只学做法，代码一行不抄' }
];

function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function rd(k, dflt) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return (v === null || v === undefined) ? dflt : v; } catch (e) { return dflt; } }
function wr(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
function pad2(n) { return (n < 10 ? '0' : '') + n; }
function dayStr(ms) { var d = new Date(ms || Date.now()); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
function uid(p) { return p + '_' + Date.now().toString(36) + '_' + Math.floor(Math.random() * 1e6).toString(36); }
function charName() {
  try { if (typeof SystemStore !== 'undefined' && SystemStore.get) { var c = SystemStore.get('character'); if (c) return c; } } catch (e) {}
  return '他';
}
function memTs(m) { var r = m && (m.createdAt || m.ts || m.date || m.updatedAt); if (typeof r === 'number') return r; if (r) { var p = Date.parse(String(r)); if (!isNaN(p)) return p; } return 0; }
function memText(m) { return String((m && (m.content || m.text || m.title || '')) || ''); }
function currentActivity(nowMs) {
  try { if (window.AWGroup && AWGroup.currentActivity) return AWGroup.currentActivity(nowMs); } catch (e) {}
  return { place: '家', activity: '休息', text: '在家里休息。', phase: 'day', isDefault: true };
}
function loadSimNeeds() { try { if (window.AWGroup && AWGroup.loadSim) return AWGroup.loadSim().needs || null; } catch (e) {} return null; }
function mainChar() {
  try { if (window.AWGroup && AWGroup.listChars) { var cs = AWGroup.listChars() || []; if (cs.length) return cs[0]; } } catch (e) {}
  return null;
}
function srcLine(s) { return '<div class="c7-src">出处：' + esc(s.name) + '（' + esc(s.repo) + ' · ' + esc(s.author) + ' · ' + esc(s.license) + '）——' + esc(s.use) + '</div>'; }

/* ── 内置 VN 短篇《河边那盏灯》：SKS 文本走既有 AWGroup.parseSKSVN 解析 ── */
var BUILTIN_VN_ID = 'cat7-builtin-heyan';
var BUILTIN_SKS = [
  'label start',
  'scene bg 河边黄昏',
  '"傍晚七点，河边的风刚凉下来。他站在旧路灯下面，手里拎着一盏没点亮的纸灯。"',
  '他 "你来了。我刚才在想，这灯要是点不亮，今晚就白跑一趟了。"',
  '你 "灯怎么了？"',
  '他 "去年这盏灯亮了一整晚。今年换了芯子，我还没试过。"',
  'menu',
  '"陪他把灯点亮" 灯',
  '"先回家，明天再来" 回家',
  'endmenu',
  'label 灯',
  'set affection 5',
  '他 "那你扶着，我点火。风大的时候，你帮我挡一下。"',
  '"火柴划了两下才着。纸灯一点点亮起来，先是一小团暖光，然后整条河边都跟着亮了。"',
  '他 "亮了。你看，河面上有两个我们。"',
  '你 "明年还来吗？"',
  '他 "来。只要你还来，这盏灯每年都亮。"',
  'jump 结尾',
  'label 回家',
  '他 "也行。灯放我这儿，明天你来了再点。"',
  '"你们往回走。路灯一盏一盏亮起来，像有人在后面替你们点灯。"',
  '你 "明天我一定来。"',
  '他 "那我把火柴收好，等你。"',
  'jump 结尾',
  'label 结尾',
  '"那天晚上，河边多了一盏亮着的灯。或者多了一个等着点灯的人。"',
  '他 "晚安。明天见。"'
].join('\n');
function seedBuiltinVN() {
  try {
    if (!window.AWGroup || !AWGroup.parseSKSVN || !AWGroup.saveVN || !AWGroup.getVN) return { ok: false, reason: 'no_vn_api' };
    if (AWGroup.getVN(BUILTIN_VN_ID)) return { ok: true, reason: 'exists' };
    var r = AWGroup.parseSKSVN(BUILTIN_SKS, '河边那盏灯.sks');
    var vn = r.vn;
    vn.id = BUILTIN_VN_ID;
    vn.title = '河边那盏灯';
    vn.source = 'builtin';
    vn.note = '内置短篇 · SKS 写法 · 原创 · 可在剧本 app 里删除';
    AWGroup.saveVN(vn);
    return { ok: true, reason: 'seeded', scenes: vn.scenes.length };
  } catch (e) { return { ok: false, reason: String(e && e.message || e) }; }
}

/* ── 注册进微信玩具盒（既有 _register，不改 js/81）── */
function registerAll() {
  try {
    if (!window.AhToyGames || !AhToyGames._register) return { ok: false, reason: 'no_toybox' };
    var n = 0;
    [G_TRPG, G_INTERVIEW, G_PIXELHOUSE, G_MEMDIVE, G_MINICRAFT, G_MINIFACTORIO].forEach(function (g) {
      try { AhToyGames._register(g); n++; } catch (e) {}
    });
    return { ok: true, registered: n };
  } catch (e) { return { ok: false, reason: String(e && e.message || e) }; }
}
function gameShell(title, sub, inner) {
  return '<div class="c7-game"><div class="c7-top"><span class="c7-title">' + esc(title) + '</span><span class="c7-sub">' + esc(sub) + '</span></div>'
    + '<div class="c7-body">' + inner + '</div></div>';
}
function choiceBtns(list, attr) {
  return '<div class="c7-choices">' + list.map(function (c, i) {
    return '<button type="button" class="c7-choice" data-' + attr + '="' + i + '">' + esc(c.t) + '</button>';
  }).join('') + '</div>';
}

/* ── 1. TRPG 骰子冒险「雾港骰子夜」：真随机骰子，可玩完一局 ── */
var TRPG_NODES = {
  start: { text: '雾港的夜里起了雾。你和他站在码头，船还没来，雾里有三条路：灯塔、夜市、小巷。', choices: [
    { t: '往灯塔走', go: 'lighthouse' }, { t: '去夜市逛逛', go: 'market' }, { t: '钻进小巷', go: 'alley' } ] },
  lighthouse: { text: '灯塔的门半开着，里面有人刚走，桌上留着半杯热茶。', choices: [
    { t: '喝一口热茶', go: 'tea' }, { t: '爬上灯塔看看', go: 'top', check: { die: 20, dc: 12, ok: 'top', fail: 'slip' } } ] },
  tea: { text: '茶还是热的。他说：“看来守塔人刚走不久。”你们在桌上发现一张纸条：今晚的雾会散。', choices: [
    { t: '收起纸条，继续上塔', go: 'top' }, { t: '回码头等船', go: 'dock' } ] },
  slip: { text: '楼梯太滑，你踩空了一级，他一把拉住你。“小心。”他手心有点汗。', hp: -2, choices: [
    { t: '缓一缓再上', go: 'top' }, { t: '先下去歇会儿', go: 'dock' } ] },
  top: { text: '塔顶的风很大。雾正在散，整条河像一条亮起来的带子。他把纸灯挂在栏杆上。', choices: [
    { t: '点亮纸灯', go: 'light', check: { die: 20, dc: 10, ok: 'light', fail: 'wind' } }, { t: '就这样看一会儿雾散', go: 'calm' } ] },
  wind: { text: '风把火柴吹灭了三次。第四次，他用手拢着火，你凑过去挡风——灯亮了。', hp: 0, choices: [ { t: '看着灯亮起来', go: 'light' } ] },
  light: { text: '灯亮了。雾港的灯一盏接一盏亮起来，像有人在雾里点了个头。你们赢了这个夜晚。', end: 'win', endText: '结局 · 灯塔之光：雾散了，灯亮了。' },
  calm: { text: '你们在塔顶坐到雾散。没有点灯，但这一晚也很好。船来了，你们慢慢走下去。', end: 'win', endText: '结局 · 雾散：没点灯也很好。' },
  market: { text: '夜市还剩最后一个摊子：卖骰子的老人。他说，掷一把，赢了送你一枚雾港币。', choices: [
    { t: '掷一把骰子', go: 'dice', check: { die: 6, dc: 4, ok: 'rich', fail: 'poor' } }, { t: '不赌，买两碗热汤', go: 'soup' } ] },
  dice: { text: '骰子在碗里转。', choices: [] },
  rich: { text: '骰子停在 5 点。老人笑着递来一枚雾港币：“今晚的运气归你们。”', gold: 1, choices: [
    { t: '拿着雾港币回码头', go: 'dock' } ] },
  poor: { text: '骰子停在 2 点。老人摆摆手：“运气留给下次。”他请你喝了碗热汤，不算白来。', choices: [
    { t: '喝完汤回码头', go: 'dock' } ] },
  soup: { text: '热汤很咸很暖。你们坐在摊边，看夜市一盏一盏收摊。', choices: [
    { t: '回码头等船', go: 'dock' } ] },
  alley: { text: '小巷里有一只猫，跟着你们走了一段，又停下来看你们。巷子尽头有扇亮着灯的门。', choices: [
    { t: '敲敲那扇门', go: 'door', check: { die: 20, dc: 14, ok: 'door', fail: 'cat' } }, { t: '跟着猫走', go: 'cat' } ] },
  door: { text: '门开了，是守塔人的家。他请你们进屋烤火，还送了你们一张雾港的旧地图。', gold: 1, choices: [
    { t: '拿着地图回码头', go: 'dock' } ] },
  cat: { text: '猫把你们带到一处屋檐下躲雨——原来雾里下起了小雨。等雨停，你们才慢慢走回码头。', hp: -1, choices: [
    { t: '雨停了，回码头', go: 'dock' } ] },
  dock: { text: '船来了。雾已经散得差不多了。他问你，今晚还想再走一条路吗？', choices: [
    { t: '再去灯塔', go: 'lighthouse' }, { t: '再去夜市', go: 'market' }, { t: '就这样回家', go: 'home' } ] },
  home: { text: '你们坐船回家。这一晚没有惊天动地的事，但骰子是真的，路是真的，他也在。', end: 'win', endText: '结局 · 平安回家：故事讲完了，骰子收好了。' }
};
function trpgNew() { return { node: 'start', hp: 20, gold: 0, steps: 0, ended: false, endText: '', log: ['雾港的夜里，骰子已经备好。'] }; }
function trpgRoll(die) { return 1 + Math.floor(Math.random() * die); }
function trpgApply(S, choice) {
  var out = [];
  if (choice.hp) { S.hp += choice.hp; out.push('体力 ' + (choice.hp > 0 ? '+' : '') + choice.hp + '（现在 ' + S.hp + '）'); }
  if (choice.gold) { S.gold += choice.gold; out.push('雾港币 +' + choice.gold + '（现在 ' + S.gold + ' 枚）'); }
  return out;
}
function trpgChoose(S, idx) {
  if (S.ended) return S;
  var node = TRPG_NODES[S.node]; if (!node) return S;
  var c = (node.choices || [])[idx]; if (!c) return S;
  S.steps++;
  S.log.push('你选了：「' + c.t + '」');
  if (c.check) {
    var r = trpgRoll(c.check.die);
    var ok = r >= c.check.dc;
    S.log.push('掷 d' + c.check.die + ' = ' + r + '（需要 ≥' + c.check.dc + '）' + (ok ? '——成功' : '——失败'));
    S.node = ok ? c.check.ok : c.check.fail;
  } else if (c.go) S.node = c.go;
  var nn = TRPG_NODES[S.node];
  if (nn) {
    if (nn.hp) { S.hp += nn.hp; S.log.push('体力 ' + nn.hp + '（现在 ' + S.hp + '）'); }
    if (nn.gold) { S.gold += nn.gold; S.log.push('雾港币 +' + nn.gold + '（现在 ' + S.gold + ' 枚）'); }
    S.log.push(nn.text);
    if (nn.end) { S.ended = true; S.endText = nn.endText || ''; S.log.push(S.endText); }
  }
  if (S.hp <= 0 && !S.ended) { S.ended = true; S.endText = '结局 · 雾中迷失：体力耗尽了，你们在雾里找了家小店歇下，明天再来。'; S.log.push(S.endText); }
  if (S.steps >= 30 && !S.ended) { S.ended = true; S.endText = '结局 · 夜深了：走了三十步，天快亮了，故事先讲到这里。'; S.log.push(S.endText); }
  return S;
}
function mountTRPG(stage, ctx) {
  var S = trpgNew();
  var rec = rd('cat7_trpg_v1', { wins: 0, losses: 0 });
  var timers = [];
  function render() {
    var node = TRPG_NODES[S.node] || TRPG_NODES.start;
    stage.innerHTML = gameShell('雾港骰子夜', 'TRPG · 真骰子 · SullyOS 做法',
      '<div class="c7-line">体力 ' + S.hp + ' · 雾港币 ' + S.gold + ' 枚 · 第 ' + S.steps + ' 步</div>'
      + '<div class="c7-story">' + esc(node.text) + '</div>'
      + (S.ended
          ? '<div class="c7-end">' + esc(S.endText) + '</div><div class="c7-btns"><button type="button" class="c7-btn" data-c7-trpg="again">再来一局</button></div>'
          : choiceBtns(node.choices || [], 'c7-trpg'))
      + '<div class="c7-log">' + S.log.slice(-6).map(function (l) { return '<div>' + esc(l) + '</div>'; }).join('') + '</div>'
      + '<div class="c7-line dim">已玩完 ' + (rec.wins + rec.losses) + ' 局（赢 ' + rec.wins + ' / 败 ' + rec.losses + '）</div>'
      + srcLine(SOURCES[1]));
    stage.querySelectorAll('[data-c7-trpg]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.getAttribute('data-c7-trpg') === 'again') { S = trpgNew(); render(); return; }
        var wasEnded = S.ended;
        trpgChoose(S, parseInt(b.getAttribute('data-c7-trpg'), 10));
        if (S.ended && !wasEnded) { if (/灯塔之光|雾散|平安回家/.test(S.endText)) rec.wins++; else rec.losses++; wr('cat7_trpg_v1', rec); }
        render();
      });
    });
  }
  render();
  return { stop: function () { timers.forEach(clearInterval); }, getState: function () { return { node: S.node, hp: S.hp, gold: S.gold, steps: S.steps, ended: S.ended, log: S.log.slice() }; } };
}
var G_TRPG = { id: 'trpg', name: '雾港骰子夜', desc: 'TRPG 骰子冒险，可玩完一局', mount: mountTRPG };

/* ── 2. 采访他：问题来自你，答案来自手机里的真实资料（没有就直说没有）── */
function interviewAnswer(qid) {
  var cur = currentActivity(Date.now());
  var needs = loadSimNeeds();
  var ch = mainChar();
  var mems = rd(GC_KEY, []);
  var newest = null; var newestTs = 0;
  (Array.isArray(mems) ? mems : []).forEach(function (m) { var ts = memTs(m); if (ts > newestTs) { newestTs = ts; newest = m; } });
  var pcs = rd(PC_KEY, []);
  var goals = []; try { if (window.AWGroup && AWGroup.readGoals) goals = AWGroup.readGoals() || []; } catch (e) {}
  var dreams = []; try { if (window.CharInnerLife && CharInnerLife.getDreamsToday) dreams = CharInnerLife.getDreamsToday() || []; } catch (e) {}
  var aff = 0, tier = '相识';
  try { if (window.AWGroup && AWGroup.affectionValue) aff = AWGroup.affectionValue(); if (window.AWGroup && AWGroup.tierOf) tier = AWGroup.tierOf(aff).label; } catch (e) {}
  switch (qid) {
    case 'today': {
      var s = '今天 ' + cur.text;
      if (needs) s += '现在他有点' + (needs.hunger < 40 ? '饿' : '不饿') + '，精神' + (needs.energy < 40 ? '不太好' : '还行') + '，心情 ' + needs.mood + ' 分。';
      return { a: s, follow: [{ t: '那现在想吃点什么？', a: needs ? (needs.hunger < 40 ? '他想吃碗热面，面馆那家就行。' : '他现在不饿，晚点再说。') : '手机里没有他现在的需求数据。' }, { t: '今天最开心的是什么？', a: newest ? '他想了想，说是这件：' + memText(newest).slice(0, 60) : '手机里最近没有记下什么难忘的事。' }] };
    }
    case 'likes': {
      var likes = ch && (ch.likes || (ch.extensions && ch.extensions.aw && ch.extensions.aw.likes));
      var a = likes ? '他喜欢：' + String(likes).slice(0, 80) + '。' : '手机里没记他的喜好（人物卡上没填）。';
      return { a: a, follow: [{ t: '有不喜欢的东西吗？', a: (ch && (ch.dislikes || '')) ? '有：' + String(ch.dislikes).slice(0, 60) + '。' : '人物卡上没写他不喜欢什么。' }] };
    }
    case 'memory': {
      var a2 = newest ? dayStr(newestTs) + '记下的一件：' + memText(newest).slice(0, 80) : (pcs.length ? '最近的一张明信片来自' + (pcs[0].place || '') + '，写的是' + String(pcs[0].event || '').slice(0, 40) + '。' : '手机里还没有他难忘的记录。');
      return { a: a2, follow: [{ t: '一共有多少条记忆？', a: '记忆库里现在有 ' + (Array.isArray(mems) ? mems.length : 0) + ' 条，明信片 ' + pcs.length + ' 张。' }] };
    }
    case 'us': return { a: '你们现在是「' + tier + '」，好感 ' + aff + ' 分。这是手机里真实的好感数值，不是现编的。', follow: [{ t: '怎么才能更亲近？', a: '多跟他说话、多一起玩，好感会慢慢涨。数值每天都在变，以手机里为准。' }] };
    case 'goal': {
      var g = goals && goals[0];
      var gt = g ? String(g.text || g.title || g.goal || g) : '';
      return { a: gt ? '他今天的小目标是：' + gt.slice(0, 80) : '他今天还没定小目标。', follow: [{ t: '完成了吗？', a: gt ? '还没看到完成记录，等他今晚整理的时候再看。' : '没有目标，也就谈不上完成。' }] };
    }
    case 'dream': {
      var d = dreams && dreams[0];
      var dt = d ? String(d.text || d.content || d) : '';
      return { a: dt ? '他说昨晚梦见：' + dt.slice(0, 80) : '他昨晚没留下梦的记录（可能是没做梦，也可能是没记）。', follow: [] };
    }
    default: return { a: '', follow: [] };
  }
}
var INTERVIEW_QS = [
  { id: 'today', t: '今天过得怎么样？' }, { id: 'likes', t: '你喜欢什么？' },
  { id: 'memory', t: '最近有什么难忘的事？' }, { id: 'us', t: '我们现在关系怎么样？' },
  { id: 'goal', t: '你有什么小目标？' }, { id: 'dream', t: '昨晚梦到什么了？' }
];
function mountInterview(stage, ctx) {
  var log = [];
  function render() {
    var inner = '<div class="c7-line">采访 ' + esc(charName()) + '：你问，他答。答案都来自手机里的真实资料——日程、好感、记忆、明信片、人物卡；没有的就直说没有。</div>'
      + '<div class="c7-log">' + (log.length ? log.map(function (l) { return '<div><b>' + esc(l.q) + '</b><br>' + esc(l.a) + '</div>'; }).join('') : '<div>还没开始问。先挑一个问题。</div>') + '</div>'
      + choiceBtns(INTERVIEW_QS, 'c7-iv')
      + '<div class="c7-btns"><button type="button" class="c7-btn ghost" data-c7-iv-act="save">把这次采访记进碎碎念</button></div>'
      + srcLine(SOURCES[2]);
    stage.innerHTML = gameShell('采访他', '问答 · 答案来自真实资料', inner);
    stage.querySelectorAll('[data-c7-iv]').forEach(function (b) {
      b.addEventListener('click', function () {
        var q = INTERVIEW_QS[parseInt(b.getAttribute('data-c7-iv'), 10)];
        if (!q) return;
        var r = interviewAnswer(q.id);
        log.push({ q: q.t, a: r.a });
        (r.follow || []).forEach(function (f) { log.push({ q: f.t, a: f.a }); });
        render();
      });
    });
    var sv = stage.querySelector('[data-c7-iv-act="save"]');
    if (sv) sv.addEventListener('click', function () {
      if (!log.length) return;
      try { if (window.AWGroup && AWGroup.addMurmur) AWGroup.addMurmur('采访：' + log.map(function (l) { return l.q + '——' + l.a; }).join('；').slice(0, 120), 'interview'); } catch (e) {}
      if (ctx && ctx.toast) ctx.toast('记进碎碎念了');
    });
  }
  render();
  return { stop: function () {}, getState: function () { return { asked: log.length, log: log.slice() }; } };
}
var G_INTERVIEW = { id: 'interview', name: '采访他', desc: '问他问题，答案来自真实资料', mount: mountInterview };

/* ── 3. 像素小屋：可进的像素房间，他在里面按真实日程待着 ── */
function mountPixelHouse(stage, ctx) {
  var cur = currentActivity(Date.now());
  var spot = 0;
  var spots = [
    { x: 52, y: 118, name: '床边' }, { x: 150, y: 118, name: '书桌前' },
    { x: 248, y: 118, name: '窗边' }, { x: 200, y: 150, name: '地毯上' }
  ];
  var bubble = '';
  var timer = null;
  function skyColor() { return cur.phase === 'day' ? '#bcd8ea' : (cur.phase === 'dusk' ? '#e8b478' : '#2b3a5e'); }
  function draw() {
    var cv = stage.querySelector('#c7-px-canvas');
    if (!cv) return;
    var g = cv.getContext('2d');
    if (!g) return;
    g.imageSmoothingEnabled = false;
    g.fillStyle = '#f3e2c7'; g.fillRect(0, 0, 320, 200); /* 墙 */
    g.fillStyle = '#d9b48f'; g.fillRect(0, 160, 320, 40); /* 地板 */
    g.fillStyle = '#8a6a52'; g.fillRect(0, 158, 320, 4);
    /* 窗 */
    g.fillStyle = '#5b3a1e'; g.fillRect(228, 28, 64, 64);
    g.fillStyle = skyColor(); g.fillRect(232, 32, 56, 56);
    g.fillStyle = '#5b3a1e'; g.fillRect(258, 32, 4, 56); g.fillRect(232, 58, 56, 4);
    if (cur.phase === 'night') { g.fillStyle = '#fffdf8'; g.fillRect(240, 40, 3, 3); g.fillRect(272, 48, 3, 3); g.fillRect(250, 70, 3, 3); }
    /* 床 */
    g.fillStyle = '#7a4a28'; g.fillRect(28, 108, 72, 52);
    g.fillStyle = '#fffdf8'; g.fillRect(32, 100, 64, 18);
    g.fillStyle = '#e8c9d0'; g.fillRect(32, 112, 64, 20);
    /* 书桌 */
    g.fillStyle = '#8a6a52'; g.fillRect(128, 116, 64, 8); g.fillRect(132, 124, 6, 36); g.fillRect(182, 124, 6, 36);
    g.fillStyle = '#dce2f1'; g.fillRect(140, 104, 20, 12);
    /* 地毯 */
    g.fillStyle = '#e8b4b8'; g.fillRect(176, 152, 72, 20);
    g.fillStyle = '#fffdf8'; g.fillRect(184, 158, 56, 8);
    /* 猫 */
    g.fillStyle = '#e8a34c'; g.fillRect(212, 142, 20, 10); g.fillRect(214, 134, 14, 10);
    g.fillStyle = '#e8a34c'; g.fillRect(214, 130, 4, 6); g.fillRect(224, 130, 4, 6);
    /* 他 */
    var s = spots[spot];
    g.fillStyle = '#1e2748'; g.fillRect(s.x - 7, s.y - 26, 14, 22); /* 身 */
    g.fillStyle = '#f3d9b8'; g.fillRect(s.x - 6, s.y - 38, 12, 12); /* 头 */
    g.fillStyle = '#3a2a1e'; g.fillRect(s.x - 6, s.y - 38, 12, 5); /* 发 */
    if (cur.phase === 'night') { g.fillStyle = 'rgba(30,39,72,0.18)'; g.fillRect(0, 0, 320, 200); }
  }
  function spotText(i) {
    var needs = loadSimNeeds();
    var goals = []; try { if (window.AWGroup && AWGroup.readGoals) goals = AWGroup.readGoals() || []; } catch (e) {}
    if (i === 0) return '他在床边坐着。' + (needs ? '现在精神 ' + needs.energy + ' 分，' + (needs.energy < 40 ? '该歇会儿了。' : '还不困。') : '');
    if (i === 1) return '书桌前。' + (goals && goals[0] ? '今天的小目标还摆在桌上：' + String(goals[0].text || goals[0].title || goals[0]).slice(0, 40) : '桌上没有今天的小目标。');
    if (i === 2) return '他在窗边看外面。' + cur.text + '（' + (cur.phase === 'day' ? '白天' : cur.phase === 'dusk' ? '黄昏' : '夜里') + '）';
    var mu = null; try { if (window.AWGroup && AWGroup.murmurNow) mu = AWGroup.murmurNow(); } catch (e) {}
    return '地毯上，猫在打盹。' + (mu ? '他刚才嘟囔了一句：「' + String(mu.text || '').slice(0, 40) + '」' : '他刚才没嘟囔什么。');
  }
  function render() {
    stage.innerHTML = gameShell('像素小屋', '点一点房间，看看他在干嘛',
      '<canvas id="c7-px-canvas" width="320" height="200" style="width:100%;border:1px solid #dce2f1;border-radius:10px;background:#fbf9f4"></canvas>'
      + '<div class="c7-line">现在：' + esc(cur.text) + '他在小屋的' + esc(spots[spot].name) + '。</div>'
      + (bubble ? '<div class="c7-story">' + esc(bubble) + '</div>' : '<div class="c7-line dim">点床、书桌、窗户、地毯，他会告诉你他在那儿干嘛。过一会儿他会自己换个地方待着。</div>')
      + '<div class="c7-btns">' + spots.map(function (s, i) { return '<button type="button" class="c7-btn ghost" data-c7-px="' + i + '">' + esc(s.name) + '</button>'; }).join('') + '</div>'
      + srcLine(SOURCES[2]));
    draw();
    stage.querySelectorAll('[data-c7-px]').forEach(function (b) {
      b.addEventListener('click', function () { spot = parseInt(b.getAttribute('data-c7-px'), 10); bubble = spotText(spot); render(); });
    });
    var cv = stage.querySelector('#c7-px-canvas');
    if (cv) cv.addEventListener('click', function (ev) {
      var r = cv.getBoundingClientRect();
      var x = (ev.clientX - r.left) * (320 / (r.width || 320));
      var y = (ev.clientY - r.top) * (200 / (r.height || 200));
      var best = 0, bd = 1e9;
      spots.forEach(function (s, i) { var d = Math.abs(s.x - x) + Math.abs(s.y - y); if (d < bd) { bd = d; best = i; } });
      spot = best; bubble = spotText(spot); render();
    });
  }
  render();
  timer = setInterval(function () { spot = (spot + 1) % spots.length; cur = currentActivity(Date.now()); render(); }, 20000);
  return { stop: function () { if (timer) clearInterval(timer); }, getState: function () { return { spot: spots[spot].name, phase: cur.phase, bubble: bubble }; } };
}
var G_PIXELHOUSE = { id: 'pixelhouse', name: '像素小屋', desc: '进他的像素房间看看', mount: mountPixelHouse };

/* ── 4. 记忆潜水：潜进一条真实记忆，看看同一天还发生了什么 ── */
function mountMemDive(stage, ctx) {
  var view = { kind: 'list' };
  function memList() {
    var ms = rd(GC_KEY, []);
    ms = (Array.isArray(ms) ? ms : []).slice().sort(function (a, b) { return memTs(b) - memTs(a); });
    return ms;
  }
  function sameDay(ts) {
    var ds = dayStr(ts);
    var out = [];
    try { (rd(PC_KEY, []) || []).forEach(function (p) { if (String(p.time || '').slice(0, 10) === ds) out.push({ source: '明信片', text: (p.place || '') + ' · ' + (p.event || '') }); }); } catch (e) {}
    try { (rd(LOG_KEY, []) || []).forEach(function (l) { if (l && l.ts && dayStr(l.ts) === ds) out.push({ source: '内心日志', text: String(l.act || l.sense || '').slice(0, 40) }); }); } catch (e) {}
    return out;
  }
  function render() {
    if (view.kind === 'dive') {
      var m = view.mem;
      var ts = memTs(m);
      var deep = sameDay(ts);
      var day = null; try { if (window.AWGroup && AWGroup.loadDay) day = AWGroup.loadDay(); } catch (e) {}
      var noon = '';
      try { if (day && window.AWGroup && AWGroup.slotForHour) { var s = AWGroup.slotForHour(day, 15); noon = s ? (s.place + ' · ' + s.activity) : ''; } } catch (e) {}
      stage.innerHTML = gameShell('记忆潜水', '正在潜水 · 别出声',
        '<div class="c7-dive"><div class="c7-dive-date">' + esc(ts ? dayStr(ts) : '没有日期') + ' · ' + esc(m.category || '记忆') + '</div>'
        + '<div class="c7-dive-text">' + esc(memText(m) || '（这条记忆没有文字）') + '</div>'
        + (view.deep ? '<div class="c7-line"><b>潜得更深——同一天：</b></div>'
          + '<div class="c7-list">' + (deep.length ? deep.map(function (e) { return '<div class="c7-row"><span class="c7-tag">' + esc(e.source) + '</span>' + esc(e.text) + '</div>'; }).join('') : '<div class="c7-empty">同一天没有别的记录。</div>') + '</div>'
          + '<div class="c7-line">那天中午前后，他在日程里是：' + esc(noon || '没有日程记录') + '。</div>' : '')
        + '<div class="c7-btns">'
        + (view.deep ? '' : '<button type="button" class="c7-btn" data-c7-md="deep">继续下潜</button>')
        + '<button type="button" class="c7-btn ghost" data-c7-md="up">浮出水面</button></div></div>'
        + srcLine(SOURCES[2]));
      stage.querySelectorAll('[data-c7-md]').forEach(function (b) {
        b.addEventListener('click', function () {
          if (b.getAttribute('data-c7-md') === 'deep') { view.deep = true; render(); }
          else { view = { kind: 'list' }; render(); }
        });
      });
      return;
    }
    var ms = memList();
    var pcs = rd(PC_KEY, []);
    stage.innerHTML = gameShell('记忆潜水', '挑一条记忆潜进去',
      '<div class="c7-line">潜水只潜真实记忆：记忆库 ' + ms.length + ' 条，明信片 ' + (Array.isArray(pcs) ? pcs.length : 0) + ' 张。没有记忆就潜不下去——先去写日记、攒记忆。</div>'
      + (ms.length ? '<div class="c7-list">' + ms.slice(0, 12).map(function (m, i) {
          return '<button type="button" class="c7-mem" data-c7-md-mem="' + i + '"><b>' + esc(dayStr(memTs(m)) || '无日期') + '</b><span>' + esc(memText(m).slice(0, 44) || '（没有文字）') + '</span></button>';
        }).join('') + '</div>' : '<div class="c7-empty">记忆库是空的，潜不下去。去世界书/日记里写点什么，再回来。</div>')
      + srcLine(SOURCES[2]));
    stage.querySelectorAll('[data-c7-md-mem]').forEach(function (b) {
      b.addEventListener('click', function () {
        var m = memList()[parseInt(b.getAttribute('data-c7-md-mem'), 10)];
        if (m) { view = { kind: 'dive', mem: m, deep: false }; render(); }
      });
    });
  }
  render();
  return { stop: function () {}, getState: function () { return { view: view.kind, count: memList().length }; } };
}
var G_MEMDIVE = { id: 'memdive', name: '记忆潜水', desc: '潜进一条真实记忆', mount: mountMemDive };

/* ── 5. 方块小屋（Minecraft 简化版）：手机内可玩，非真联机 ── */
var MC_W = 16, MC_H = 10;
function mcTerrain() {
  var g = [];
  for (var y = 0; y < MC_H; y++) {
    var row = [];
    for (var x = 0; x < MC_W; x++) {
      if (y === 2) row.push(1);
      else if (y === 3 || y === 4) row.push(2);
      else if (y >= 5) row.push(3);
      else row.push(0);
    }
    g.push(row);
  }
  g[1][2] = 4; g[0][2] = 4; g[1][5] = 4; g[0][5] = 4; g[1][10] = 4; g[0][10] = 4; g[1][13] = 4; g[0][13] = 4; /* 四棵树，共 8 块木头（任务要 6 块） */
  return g;
}
var MC_COLORS = { 0: '#fbf9f4', 1: '#7ab648', 2: '#8a6a52', 3: '#9aa0a8', 4: '#7a4a28' };
var MC_NAMES = { 1: '草方块', 2: '泥土', 3: '石头', 4: '木头' };
function mountMiniCraft(stage, ctx) {
  var grid = mcTerrain();
  var inv = { 1: 0, 2: 0, 3: 0, 4: 0 };
  var sel = 4;
  var placed = { wood: 0, stone: 0 };
  var built = false;
  var hover = null;
  var rec = rd('cat7_minicraft_v1', { built: 0 });
  function draw() {
    var cv = stage.querySelector('#c7-mc-canvas');
    if (!cv) return;
    var g = cv.getContext('2d'); if (!g) return;
    for (var y = 0; y < MC_H; y++) for (var x = 0; x < MC_W; x++) {
      g.fillStyle = MC_COLORS[grid[y][x]] || '#fbf9f4';
      g.fillRect(x * 20, y * 20, 20, 20);
      g.strokeStyle = 'rgba(30,39,72,0.12)'; g.strokeRect(x * 20 + 0.5, y * 20 + 0.5, 19, 19);
    }
    if (hover) { g.strokeStyle = '#1e2748'; g.lineWidth = 2; g.strokeRect(hover.x * 20 + 1, hover.y * 20 + 1, 18, 18); g.lineWidth = 1; }
  }
  function checkBuilt() {
    if (!built && placed.wood >= 6 && placed.stone >= 4) {
      built = true; rec.built = (rec.built || 0) + 1; wr('cat7_minicraft_v1', rec);
    }
  }
  function cellFromEvent(ev) {
    var cv = stage.querySelector('#c7-mc-canvas');
    var r = cv.getBoundingClientRect();
    var x = Math.floor((ev.clientX - r.left) * (MC_W / (r.width || 320)));
    var y = Math.floor((ev.clientY - r.top) * (MC_H / (r.height || 200)));
    if (x < 0 || x >= MC_W || y < 0 || y >= MC_H) return null;
    return { x: x, y: y };
  }
  function breakAt(x, y) {
    if (grid[y][x] === 0) return false;
    inv[grid[y][x]]++; grid[y][x] = 0; return true;
  }
  function placeAt(x, y) {
    if (grid[y][x] !== 0 || !inv[sel]) return false;
    grid[y][x] = sel; inv[sel]--;
    if (sel === 4) placed.wood++; if (sel === 3) placed.stone++;
    checkBuilt(); return true;
  }
  function render() {
    stage.innerHTML = gameShell('方块小屋', 'Minecraft 手机内简化版，非真联机',
      '<div class="c7-line dim">点方块：挖下来进背包；选一种方块再点空地：放上去。任务：用木头 ≥6 + 石头 ≥4 搭一座小屋。</div>'
      + '<canvas id="c7-mc-canvas" width="320" height="200" style="width:100%;border:1px solid #dce2f1;border-radius:10px;background:#fbf9f4"></canvas>'
      + '<div class="c7-line">背包：草 ' + inv[1] + ' · 土 ' + inv[2] + ' · 石 ' + inv[3] + ' · 木 ' + inv[4] + '　|　已放：木头 ' + placed.wood + '/6 · 石头 ' + placed.stone + '/4</div>'
      + (built ? '<div class="c7-end">小屋落成！你和他一起搭的。（累计落成 ' + rec.built + ' 次）</div>' : '')
      + '<div class="c7-btns">' + [1, 2, 3, 4].map(function (t) {
          return '<button type="button" class="c7-btn' + (sel === t ? '' : ' ghost') + '" data-c7-mc-sel="' + t + '">' + MC_NAMES[t] + ' ×' + inv[t] + '</button>';
        }).join('') + '<button type="button" class="c7-btn ghost" data-c7-mc-act="reset">推倒重来</button></div>'
      + srcLine(SOURCES[0]));
    draw();
    stage.querySelectorAll('[data-c7-mc-sel]').forEach(function (b) {
      b.addEventListener('click', function () { sel = parseInt(b.getAttribute('data-c7-mc-sel'), 10); render(); });
    });
    var rs = stage.querySelector('[data-c7-mc-act="reset"]');
    if (rs) rs.addEventListener('click', function () { grid = mcTerrain(); inv = { 1: 0, 2: 0, 3: 0, 4: 0 }; placed = { wood: 0, stone: 0 }; built = false; render(); });
    var cv = stage.querySelector('#c7-mc-canvas');
    if (cv) {
      cv.addEventListener('mousemove', function (ev) { hover = cellFromEvent(ev); draw(); });
      cv.addEventListener('click', function (ev) {
        var c = cellFromEvent(ev); if (!c) return;
        if (grid[c.y][c.x] !== 0) breakAt(c.x, c.y);
        else placeAt(c.x, c.y);
        render();
      });
    }
  }
  render();
  return { stop: function () {}, getState: function () { return { inv: inv, placed: placed, built: built, sel: sel }; }, breakAt: breakAt, placeAt: placeAt, select: function (t) { sel = t; } };
}
var G_MINICRAFT = { id: 'minicraft', name: '方块小屋', desc: '挖方块、搭小屋（简化版）', mount: mountMiniCraft };

/* ── 6. 迷你工厂（Factorio 简化版）：传送带迷你版，非真联机 ── */
var MF_W = 8, MF_H = 6;
var MF_DEFS = { miner: { name: '采矿机', max: 2 }, belt: { name: '传送带', max: 8 }, furnace: { name: '熔炉', max: 2 }, asm: { name: '组装机', max: 1 } };
function mfNewGrid() {
  var g = [];
  for (var y = 0; y < MF_H; y++) { var row = []; for (var x = 0; x < MF_W; x++) row.push({ patch: null, b: null, item: null, prog: 0, stock: 0 }); g.push(row); }
  g[0][2].patch = 'iron'; g[0][3].patch = 'iron'; g[0][5].patch = 'coal'; g[0][6].patch = 'coal';
  return g;
}
function mountMiniFactorio(stage, ctx) {
  var grid = mfNewGrid();
  var counts = { miner: 0, belt: 0, furnace: 0, asm: 0 };
  var sel = 'belt';
  var gears = 0;
  var ended = false;
  var tickId = 0;
  var timer = null;
  var rec = rd('cat7_minifactorio_v1', { wins: 0 });
  var DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  var DIR_ARROW = ['→', '↓', '←', '↑'];
  function accepts(cell, kind) {
    if (!cell) return false;
    if (!cell.b) return false;
    if (cell.b.type === 'belt') return !cell.item;
    if (cell.b.type === 'furnace') return kind === 'ore' && !cell.item;
    if (cell.b.type === 'asm') return kind === 'plate' && !cell.item;
    return false;
  }
  function pushFrom(x, y, dx, dy) {
    var c = grid[y][x]; if (!c.item) return;
    var nx = x + dx, ny = y + dy;
    if (nx < 0 || nx >= MF_W || ny < 0 || ny >= MF_H) return;
    var t = grid[ny][nx];
    if (accepts(t, c.item.kind)) { t.item = c.item; t.item.moved = tickId; c.item = null; }
  }
  function tick() {
    if (ended) return;
    tickId++;
    for (var y = 0; y < MF_H; y++) for (var x = 0; x < MF_W; x++) {
      var c = grid[y][x];
      if (!c.b) continue;
      if (c.b.type === 'asm') {
        if (c.item && c.item.kind === 'plate') { c.stock++; c.item = null; }
        if (c.stock >= 2) { c.prog++; if (c.prog >= 2) { c.stock -= 2; c.prog = 0; gears++; if (gears >= 5) { ended = true; rec.wins = (rec.wins || 0) + 1; wr('cat7_minifactorio_v1', rec); } } }
      } else if (c.b.type === 'furnace') {
        if (c.item && c.item.kind === 'ore') { c.prog++; if (c.prog >= 2) { c.item = { kind: 'plate', moved: tickId }; c.prog = 0; } }
        else if (c.item && c.item.kind === 'plate') pushFrom(x, y, 0, 1);
      }
    }
    for (var y2 = 0; y2 < MF_H; y2++) for (var x2 = 0; x2 < MF_W; x2++) {
      var b = grid[y2][x2];
      if (b.b && b.b.type === 'belt' && b.item && b.item.moved !== tickId) { var d = DIRS[b.b.dir || 0]; pushFrom(x2, y2, d[0], d[1]); }
    }
    for (var y3 = 0; y3 < MF_H; y3++) for (var x3 = 0; x3 < MF_W; x3++) {
      var m = grid[y3][x3];
      if (m.b && m.b.type === 'miner' && m.patch) {
        if (!m.item) m.item = { kind: m.patch === 'iron' ? 'ore' : 'coal', moved: tickId };
        if (m.item) pushFrom(x3, y3, 0, 1); /* 手里有货每 tick 都重试往下送（之前只在生产那一刻推一次，堵住就再也不动） */
      }
    }
    render();
  }
  function draw() {
    var cv = stage.querySelector('#c7-mf-canvas');
    if (!cv) return;
    var g = cv.getContext('2d'); if (!g) return;
    var CW = 36;
    for (var y = 0; y < MF_H; y++) for (var x = 0; x < MF_W; x++) {
      var c = grid[y][x];
      g.fillStyle = c.patch === 'iron' ? '#d9c1a3' : (c.patch === 'coal' ? '#c9c9c9' : '#fbf9f4');
      g.fillRect(x * CW, y * CW, CW, CW);
      g.strokeStyle = 'rgba(30,39,72,0.14)'; g.strokeRect(x * CW + 0.5, y * CW + 0.5, CW - 1, CW - 1);
      if (c.patch) { g.fillStyle = '#1e2748'; g.font = '11px sans-serif'; g.fillText(c.patch === 'iron' ? '铁矿' : '煤矿', x * CW + 4, y * CW + 20); }
      if (c.b) {
        g.fillStyle = c.b.type === 'miner' ? '#e8c9d0' : (c.b.type === 'belt' ? '#dce2f1' : (c.b.type === 'furnace' ? '#e8b478' : '#bfc8e0'));
        g.fillRect(x * CW + 2, y * CW + 2, CW - 4, CW - 4);
        g.fillStyle = '#1e2748'; g.font = 'bold 13px sans-serif'; g.textAlign = 'center';
        g.fillText(c.b.type === 'miner' ? '采' : (c.b.type === 'belt' ? DIR_ARROW[c.b.dir || 0] : (c.b.type === 'furnace' ? '炉' : '装')), x * CW + CW / 2, y * CW + 22);
        g.textAlign = 'left';
      }
      if (c.item) {
        g.fillStyle = c.item.kind === 'ore' ? '#8a6a52' : (c.item.kind === 'plate' ? '#9aa0a8' : '#3a3a3a');
        g.beginPath(); g.arc(x * CW + CW / 2, y * CW + CW / 2, 5, 0, 7); g.fill();
      }
    }
  }
  function cellFromEvent(ev) {
    var cv = stage.querySelector('#c7-mf-canvas');
    var r = cv.getBoundingClientRect();
    var x = Math.floor((ev.clientX - r.left) * (MF_W / (r.width || 288)));
    var y = Math.floor((ev.clientY - r.top) * (MF_H / (r.height || 216)));
    if (x < 0 || x >= MF_W || y < 0 || y >= MF_H) return null;
    return { x: x, y: y };
  }
  function render() {
    stage.innerHTML = gameShell('迷你工厂', 'Factorio 手机内简化版，非真联机',
      '<div class="c7-line dim">采矿机放矿上（铁矿出铁矿），传送带运货，熔炉把铁矿烧成铁板（已简化，不用煤矿），组装机 2 铁板 = 1 齿轮。目标：做出 5 个齿轮。</div>'
      + '<canvas id="c7-mf-canvas" width="288" height="216" style="width:100%;border:1px solid #dce2f1;border-radius:10px;background:#fbf9f4"></canvas>'
      + '<div class="c7-line">齿轮 ' + gears + ' / 5　|　已放：采矿机 ' + counts.miner + '/2 · 传送带 ' + counts.belt + '/8 · 熔炉 ' + counts.furnace + '/2 · 组装机 ' + counts.asm + '/1</div>'
      + (ended ? '<div class="c7-end">5 个齿轮做完了！小工厂开工成功。（累计通关 ' + rec.wins + ' 次）</div>' : '')
      + '<div class="c7-btns">' + Object.keys(MF_DEFS).map(function (k) {
          return '<button type="button" class="c7-btn' + (sel === k ? '' : ' ghost') + '" data-c7-mf-sel="' + k + '">' + MF_DEFS[k].name + ' ' + counts[k] + '/' + MF_DEFS[k].max + '</button>';
        }).join('') + '<button type="button" class="c7-btn ghost" data-c7-mf-act="reset">清空重建</button></div>'
      + '<div class="c7-line dim">点已放的传送带可以转方向；点已放的采矿机/熔炉/组装机可以拆掉。矿物从上往下流：采矿机 → 传送带 → 熔炉 → 传送带 → 组装机。</div>'
      + srcLine(SOURCES[0]));
    draw();
    stage.querySelectorAll('[data-c7-mf-sel]').forEach(function (b) {
      b.addEventListener('click', function () { sel = b.getAttribute('data-c7-mf-sel'); render(); });
    });
    var rs = stage.querySelector('[data-c7-mf-act="reset"]');
    if (rs) rs.addEventListener('click', function () { grid = mfNewGrid(); counts = { miner: 0, belt: 0, furnace: 0, asm: 0 }; gears = 0; ended = false; render(); });
    var cv = stage.querySelector('#c7-mf-canvas');
    if (cv) cv.addEventListener('click', function (ev) {
      var c = cellFromEvent(ev); if (!c) return;
      var cell = grid[c.y][c.x];
      if (cell.b) {
        if (cell.b.type === 'belt') { cell.b.dir = ((cell.b.dir || 0) + 1) % 4; render(); return; }
        counts[cell.b.type]--; cell.b = null; cell.item = null; cell.prog = 0; cell.stock = 0; render(); return;
      }
      if (counts[sel] >= MF_DEFS[sel].max) { if (ctx && ctx.toast) ctx.toast(MF_DEFS[sel].name + '放满了'); return; }
      if (sel === 'miner' && !cell.patch) { if (ctx && ctx.toast) ctx.toast('采矿机只能放在铁矿/煤矿上'); return; }
      if (sel !== 'miner' && cell.patch) { if (ctx && ctx.toast) ctx.toast('矿上只能放采矿机'); return; }
      cell.b = { type: sel, dir: 0 }; counts[sel]++; render();
    });
  }
  render();
  timer = setInterval(function () { try { tick(); } catch (e) {} }, 600);
  return { stop: function () { if (timer) clearInterval(timer); }, getState: function () { return { gears: gears, counts: counts, ended: ended }; }, tick: tick, grid: grid, place: function (x, y, type) { var cell = grid[y][x]; if (!cell || cell.b) return false; if (type === 'miner' && !cell.patch) return false; if (type !== 'miner' && cell.patch) return false; if (counts[type] >= MF_DEFS[type].max) return false; cell.b = { type: type, dir: 0 }; counts[type]++; return true; } };
}
var G_MINIFACTORIO = { id: 'minifactorio', name: '迷你工厂', desc: '传送带做齿轮（简化版）', mount: mountMiniFactorio };

/* ── 启动：内置 VN 播种 + 玩具盒注册 ──
   2026-12-02 P2 第 5 阶段：删掉旧的 2 秒补注册。根因是加载顺序本已保证：
   index.html 里 js/81（玩具盒，:361）在 js/84（:365）之前同步加载，
   window.AhToyGames 是 js/81 加载时的顶层赋值，boot() 跑在 DOMContentLoaded，
   第一次 registerAll() 一定能拿到它；_register 本身按 id 去重（js/81:1802），
   补注册即使跑了也不会多注册。js/81 若加载失败，2 秒后它也不会出现，
   重试帮不上任何忙。 */
function boot() {
  try { seedBuiltinVN(); } catch (e) {}
  try { registerAll(); } catch (e) {}
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

window.Cat7Games = {
  MARK: MARK, SOURCES: SOURCES,
  seedBuiltinVN: seedBuiltinVN, registerAll: registerAll, BUILTIN_VN_ID: BUILTIN_VN_ID, BUILTIN_SKS: BUILTIN_SKS,
  interviewAnswer: interviewAnswer,
  _test: { trpgNew: trpgNew, trpgChoose: trpgChoose, TRPG_NODES: TRPG_NODES, interviewAnswer: interviewAnswer, seedBuiltinVN: seedBuiltinVN }
};
})();
