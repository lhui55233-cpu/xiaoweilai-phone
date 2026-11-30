/* ══════════ GROUP-NOWHERE · 乌有乡 Nowhere 接入（适配层） ══════════
   原作：yuyixuanfu/nowhere（CC BY-NC 4.0，署名—非商业性使用）
   适配：TINA（lhui55233-cpu）
   做法：赴约适配层。只把上游状态映射到手机里，不塞 Python 服务进
   单文件手机；上游代码一行不抄，本文件全部是本地重写。工具名与原版一致，
   见 window.NowhereMCP。入口在微信聊天里：用户跟 char 说“开门”“往北走”
   这类话，指令解析（parseWxCommand / tryWxCommand）接进 char 的微信会话，
   回复进微信；模拟人生旅行页不再放操作面板，只读同一份旅程，显示成
   char 的第一人称手记（feelingsHTML）。天气走 Open-Meteo（免费无 key），电台走
   Radio-Browser（免费无 key），地名走 Nominatim（免费无 key），问地方走
   维基百科摘要；没网或失败时走离线兜底并明确标注，不编假数据。
   写作风格按原版：短句，每句不超 20 字；第二人称现在时；体感优先；
   时间在流；不替 AI 感受。手机 UI 零 emoji。
   键：只用新键 cike_nowhere_v1 / cike_nowhere_wx_v1；旧键 cike_travel_v1、
   cike_postcards_v1、cike_journey_v1 一字不改。乌有乡明信片另存一份进
   旧明信片册（经 window.AWGroup.sendPostcard），只增不改。 */
(function () {
'use strict';
if (window.NowhereTravel) return;
var MARK = 'GROUP-NOWHERE';
var NW_KEY = 'cike_nowhere_v1';
var NW_WX_KEY = 'cike_nowhere_wx_v1';
var ORIGIN = '原作：yuyixuanfu/nowhere（CC BY-NC 4.0）';
var ADAPT = '适配：TINA（lhui55233-cpu）';

/* ── 小工具（自带，不依赖别的组） ── */
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function rd(k, dflt) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return (v === null || v === undefined) ? dflt : v; } catch (e) { return dflt; } }
function wr(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
function uid(p) { return p + '_' + Date.now().toString(36) + '_' + Math.floor(Math.random() * 1e6).toString(36); }
function pad2(n) { return (n < 10 ? '0' : '') + n; }
function clamp(n, lo, hi) { return n < lo ? lo : (n > hi ? hi : n); }
function toast(m) { try { if (typeof window.toast === 'function') { window.toast(m); return; } } catch (e) {} try { if (window.WeChatAppEngine && WeChatAppEngine.triggerToast) { WeChatAppEngine.triggerToast(m); return; } } catch (e) {} }
function openOverlay(page, arg) { try { if (window.AWGroup && typeof window.AWGroup.openOverlay === 'function') { window.AWGroup.openOverlay(page, arg); return true; } } catch (e) {} return false; }
function hashStr(s) { var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function shortSentences(text) {
  /* 风格自检：每句不超 20 字；不用程度词。只检查本文件生成的散文。 */
  var bad = [];
  var parts = String(text || '').split(/[。！？\n]/);
  for (var i = 0; i < parts.length; i++) {
    var s = parts[i].replace(/[,，；：、\s]/g, '');
    if (s.length > 20) bad.push('超长句：' + parts[i]);
  }
  if (/很|非常|十分/.test(String(text || ''))) bad.push('含程度词');
  return bad;
}
function styleOK(text) { return shortSentences(text).length === 0; }

/* ── 落点池（公开地理事实：地名、国家、经纬度、海拔约数、地表） ──
   海拔为约数，界面统一标“离线估算”。海岸方向为约数，标“离线估算”。 */
var PLACES = [
  { id: 'beijing', name: '北京', country: '中国', cc: 'CN', lat: 39.90, lon: 116.40, elev: 44, surface: '水泥', biome: '城市', coast: 135, hist: '紫禁城立在这里。', food: '豆汁在胡同口冒热气。' },
  { id: 'shanghai', name: '上海', country: '中国', cc: 'CN', lat: 31.23, lon: 121.47, elev: 4, surface: '水泥', biome: '城市', coast: 90, hist: '外滩的楼望着黄浦江。', food: '生煎在铁板上滋滋响。' },
  { id: 'xian', name: '西安', country: '中国', cc: 'CN', lat: 34.34, lon: 108.94, elev: 405, surface: '石板', biome: '城市', coast: null, hist: '兵马俑在地下站了两千年。', food: '肉夹馍的馍烤得发烫。' },
  { id: 'chengdu', name: '成都', country: '中国', cc: 'CN', lat: 30.57, lon: 104.07, elev: 500, surface: '石板', biome: '城市', coast: null, hist: '杜甫草堂的竹子还在长。', food: '火锅的红油在锅里翻滚。' },
  { id: 'lhasa', name: '拉萨', country: '中国', cc: 'CN', lat: 29.65, lon: 91.10, elev: 3650, surface: '石板', biome: '山地', coast: null, hist: '布达拉宫立在红山上。', food: '酥油茶的香味飘过街角。' },
  { id: 'kashi', name: '喀什', country: '中国', cc: 'CN', lat: 39.47, lon: 75.99, elev: 1290, surface: '沙土', biome: '沙漠', coast: null, hist: '老城的土墙晒了一千年太阳。', food: '烤包子刚出炉，皮脆。' },
  { id: 'harbin', name: '哈尔滨', country: '中国', cc: 'CN', lat: 45.75, lon: 126.63, elev: 150, surface: '水泥', biome: '城市', coast: null, hist: '索菲亚教堂的洋葱顶落着雪。', food: '冻梨在摊上冒着白气。' },
  { id: 'hangzhou', name: '杭州', country: '中国', cc: 'CN', lat: 30.27, lon: 120.15, elev: 19, surface: '石板', biome: '城市', coast: 90, hist: '断桥的雪化在西湖里。', food: '龙井茶的香气贴着杯口。' },
  { id: 'guangzhou', name: '广州', country: '中国', cc: 'CN', lat: 23.13, lon: 113.26, elev: 11, surface: '水泥', biome: '城市', coast: 180, hist: '十三行的旧码头还在江边。', food: '肠粉的蒸气糊住玻璃。' },
  { id: 'taipei', name: '台北', country: '中国台湾', cc: 'TW', lat: 25.03, lon: 121.57, elev: 8, surface: '水泥', biome: '城市', coast: 0, hist: '台北 101 的影子落在信义路。', food: '蚵仔煎在夜市铁板上响。' },
  { id: 'hongkong', name: '香港', country: '中国', cc: 'CN', lat: 22.32, lon: 114.17, elev: 32, surface: '水泥', biome: '城市', coast: 180, hist: '天星小轮还在维港上摆渡。', food: '菠萝包的酥皮掉着渣。' },
  { id: 'tokyo', name: '东京', country: '日本', cc: 'JP', lat: 35.68, lon: 139.69, elev: 40, surface: '水泥', biome: '城市', coast: 90, hist: '浅草寺的灯笼垂在雷门下。', food: '拉面的蒸气糊住眼镜。' },
  { id: 'kyoto', name: '京都', country: '日本', cc: 'JP', lat: 35.01, lon: 135.77, elev: 58, surface: '石板', biome: '城市', coast: null, hist: '清水寺的木舞台悬在山坡上。', food: '抹茶在碗里转出泡沫。' },
  { id: 'seoul', name: '首尔', country: '韩国', cc: 'KR', lat: 37.57, lon: 126.98, elev: 38, surface: '水泥', biome: '城市', coast: null, hist: '景福宫的丹青在阳光下发亮。', food: '石锅饭在桌上滋滋响。' },
  { id: 'singapore', name: '新加坡', country: '新加坡', cc: 'SG', lat: 1.35, lon: 103.82, elev: 15, surface: '水泥', biome: '城市', coast: 180, hist: '鱼尾狮望着海峡的船。', food: '海南鸡饭的姜蓉摆在碟边。' },
  { id: 'bangkok', name: '曼谷', country: '泰国', cc: 'TH', lat: 13.76, lon: 100.50, elev: 2, surface: '水泥', biome: '城市', coast: 180, hist: '大皇宫的金顶贴着蓝天。', food: '冬阴功的酸辣味冲进鼻子。' },
  { id: 'paris', name: '巴黎', country: '法国', cc: 'FR', lat: 48.85, lon: 2.35, elev: 35, surface: '石板', biome: '城市', coast: null, hist: '铁塔的铁架在塞纳河边生锈。', food: '可颂的黄油香飘出面包房。' },
  { id: 'london', name: '伦敦', country: '英国', cc: 'GB', lat: 51.51, lon: -0.13, elev: 11, surface: '石板', biome: '城市', coast: 90, hist: '大本钟的指针走过泰晤士河。', food: '炸鱼的热气裹着醋味。' },
  { id: 'rome', name: '罗马', country: '意大利', cc: 'IT', lat: 41.90, lon: 12.50, elev: 21, surface: '石板', biome: '城市', coast: 270, hist: '斗兽场的石缝里长着草。', food: '意面的番茄酱沾在盘边。' },
  { id: 'barcelona', name: '巴塞罗那', country: '西班牙', cc: 'ES', lat: 41.39, lon: 2.17, elev: 12, surface: '石板', biome: '城市', coast: 135, hist: '圣家堂的尖顶还没封顶。', food: '海鲜饭的锅巴贴着锅底。' },
  { id: 'berlin', name: '柏林', country: '德国', cc: 'DE', lat: 52.52, lon: 13.40, elev: 34, surface: '石板', biome: '城市', coast: null, hist: '勃兰登堡门的柱子立在冷风里。', food: '咖喱香肠的酱滴在纸盘上。' },
  { id: 'amsterdam', name: '阿姆斯特丹', country: '荷兰', cc: 'NL', lat: 52.37, lon: 4.90, elev: 2, surface: '石板', biome: '城市', coast: 270, hist: '运河的水拍着老房子的墙。', food: '生鲱鱼配着洋葱丁上桌。' },
  { id: 'moscow', name: '莫斯科', country: '俄罗斯', cc: 'RU', lat: 55.76, lon: 37.62, elev: 156, surface: '石板', biome: '城市', coast: null, hist: '圣瓦西里教堂的彩顶像糖果。', food: '红菜汤的酸奶油化在碗里。' },
  { id: 'cairo', name: '开罗', country: '埃及', cc: 'EG', lat: 30.04, lon: 31.24, elev: 23, surface: '沙土', biome: '沙漠', coast: 0, hist: '金字塔的影子压在沙地上。', food: '烤饼的芝麻香贴着炉口。' },
  { id: 'dubai', name: '迪拜', country: '阿联酋', cc: 'AE', lat: 25.20, lon: 55.27, elev: 5, surface: '沙土', biome: '沙漠', coast: 0, hist: '哈利法塔的尖顶插进云里。', food: '阿拉伯咖啡的豆蔻味很淡。' },
  { id: 'mumbai', name: '孟买', country: '印度', cc: 'IN', lat: 19.08, lon: 72.88, elev: 14, surface: '水泥', biome: '城市', coast: 270, hist: '印度门的拱门望着阿拉伯海。', food: '玛莎拉的香料味钻进鼻子。' },
  { id: 'sydney', name: '悉尼', country: '澳大利亚', cc: 'AU', lat: -33.87, lon: 151.21, elev: 3, surface: '水泥', biome: '海岸', coast: 90, hist: '歌剧院的白帆贴着海港。', food: '鱼薯的醋味混着海风。' },
  { id: 'newyork', name: '纽约', country: '美国', cc: 'US', lat: 40.71, lon: -74.01, elev: 10, surface: '水泥', biome: '城市', coast: 90, hist: '自由女神举着火炬望海。', food: '热狗摊的芥末味飘过街角。' },
  { id: 'sanfrancisco', name: '旧金山', country: '美国', cc: 'US', lat: 37.77, lon: -122.42, elev: 16, surface: '水泥', biome: '海岸', coast: 270, hist: '金门大桥的红漆贴着雾。', food: '酸面包的硬壳咯吱响。' },
  { id: 'reykjavik', name: '雷克雅未克', country: '冰岛', cc: 'IS', lat: 64.15, lon: -21.94, elev: 8, surface: '石板', biome: '极地', coast: 270, hist: '哈尔格林姆教堂的尖顶像玄武岩。', food: '羊肉汤的热气糊住窗。' },
  { id: 'capetown', name: '开普敦', country: '南非', cc: 'ZA', lat: -33.92, lon: 18.42, elev: 6, surface: '沙土', biome: '海岸', coast: 270, hist: '桌山的平顶压着云。', food: '烤肉的烟味飘过后院。' },
  { id: 'nairobi', name: '内罗毕', country: '肯尼亚', cc: 'KE', lat: -1.29, lon: 36.82, elev: 1661, surface: '沙土', biome: '草原', coast: null, hist: '长颈鹿在国家公园边吃树叶。', food: '乌咖喱的玉米香贴着盘子。' }
];
function placeById(id) { for (var i = 0; i < PLACES.length; i++) if (PLACES[i].id === id) return PLACES[i]; return null; }
function placeByName(name) {
  var n = String(name || '').replace(/\s+/g, '');
  if (!n) return null;
  for (var i = 0; i < PLACES.length; i++) if (PLACES[i].name === n) return PLACES[i];
  for (var j = 0; j < PLACES.length; j++) if (PLACES[j].name.indexOf(n) !== -1 || n.indexOf(PLACES[j].name) !== -1) return PLACES[j];
  return null;
}

/* ── 离线电台清单（公开电台名与频率；仅作没网时的清单，不播假音频） ── */
var RADIO_OFFLINE = [
  { cc: 'CN', name: '中央人民广播电台 中国之声', freq: 'FM 106.1', lang: '中文' },
  { cc: 'CN', name: '北京音乐广播', freq: 'FM 97.4', lang: '中文' },
  { cc: 'JP', name: 'NHK FM', freq: 'FM 82.5', lang: '日语' },
  { cc: 'JP', name: 'J-WAVE', freq: 'FM 81.3', lang: '日语' },
  { cc: 'KR', name: 'KBS Cool FM', freq: 'FM 89.1', lang: '韩语' },
  { cc: 'FR', name: 'France Inter', freq: 'FM 87.8', lang: '法语' },
  { cc: 'GB', name: 'BBC Radio 2', freq: 'FM 88-91', lang: '英语' },
  { cc: 'US', name: 'WNYC', freq: 'FM 93.9', lang: '英语' },
  { cc: 'DE', name: 'Deutschlandfunk', freq: 'FM 89.1', lang: '德语' },
  { cc: 'IT', name: 'Rai Radio 1', freq: 'FM 89.7', lang: '意大利语' },
  { cc: 'ES', name: 'RNE Radio Nacional', freq: 'FM 88.2', lang: '西班牙语' },
  { cc: 'NL', name: 'NPO Radio 2', freq: 'FM 92.0', lang: '荷兰语' },
  { cc: 'RU', name: 'Radio Rossii', freq: 'FM 92.0', lang: '俄语' },
  { cc: 'EG', name: 'Nile FM', freq: 'FM 104.2', lang: '阿拉伯语' },
  { cc: 'IN', name: 'AIR FM Gold', freq: 'FM 100.7', lang: '印地语' },
  { cc: 'AU', name: 'ABC Classic', freq: 'FM 92.9', lang: '英语' },
  { cc: 'IS', name: 'RUV Ras 1', freq: 'FM 92.4', lang: '冰岛语' },
  { cc: 'ZA', name: 'SAfm', freq: 'FM 104-107', lang: '英语' },
  { cc: 'KE', name: 'Capital FM', freq: 'FM 98.4', lang: '英语' },
  { cc: 'SG', name: 'YES 933', freq: 'FM 93.3', lang: '中文' },
  { cc: 'TH', name: 'Cool Fahrenheit 93', freq: 'FM 93.0', lang: '泰语' },
  { cc: 'TW', name: '中广流行网', freq: 'FM 103.3', lang: '中文' },
  { cc: 'AE', name: 'Dubai 92', freq: 'FM 92.0', lang: '英语' }
];
function offlineRadio(cc) {
  var list = [];
  for (var i = 0; i < RADIO_OFFLINE.length; i++) if (RADIO_OFFLINE[i].cc === cc) list.push(RADIO_OFFLINE[i]);
  if (!list.length) list = RADIO_OFFLINE.slice(0, 3);
  return list[hashStr(cc || 'XX') % list.length];
}

/* ── 遇见池（本地模拟遇见，界面标“模拟遇见”） ── */
var ENCOUNTERS = {
  '城市': {
    animals: ['一只麻雀落在电线杆上。', '一只橘猫从墙头跳下来。', '一只鸽子在广场上啄食。'],
    plants: ['行道树的叶子贴着墙。', '墙缝里钻出一株小草。', '花坛里的花开了一半。'],
    people: [{ name: '卖花的阿婆', line: '买一枝花吧，刚剪的。' }, { name: '遛狗的大爷', line: '这狗不咬人，摸摸吧。' }, { name: '送外卖的小哥', line: '这条路我一天跑八趟。' }]
  },
  '海岸': {
    animals: ['一只海鸥贴着浪尖飞。', '一只螃蟹横着爬过沙滩。', '一条小鱼在浅水里闪了一下。'],
    plants: ['海草缠在礁石上。', '沙滩边的灌木结着小果子。', '椰子树影落在沙地上。'],
    people: [{ name: '收网的渔民', line: '今早的浪不大，鱼不多。' }, { name: '卖贝壳的姑娘', line: '这个贝壳是今早捡的。' }]
  },
  '山地': {
    animals: ['一只鹰在头顶转圈。', '一只岩羊站在石块上。', '一只松鼠抱着松果跑开。'],
    plants: ['高山草甸的花贴着地面。', '一株松树从岩缝里长出来。', '苔藓盖住半块石头。'],
    people: [{ name: '背柴的牧民', line: '山上的路我闭着眼都认得。' }, { name: '守庙的老僧', line: '香才点上，风就来了。' }]
  },
  '沙漠': {
    animals: ['一只沙狐的脚印伸向远处。', '一只蜥蜴贴在热石头上。', '一队骆驼走过沙丘。'],
    plants: ['一株骆驼刺立在沙里。', '胡杨的影子斜在沙地上。', '沙棘的红果子挂在枝头。'],
    people: [{ name: '赶骆驼的汉子', line: '沙漠里走路，要跟着星星。' }]
  },
  '草原': {
    animals: ['一群马在远处吃草。', '一只旱獭站在土丘上张望。', '一只百灵鸟飞上天空。'],
    plants: ['草浪贴着风的方向倒。', '野花在草丛里开了一片。', '蒲公英的种子飞过头顶。'],
    people: [{ name: '放羊的姑娘', line: '羊群走得慢，我也慢。' }]
  },
  '极地': {
    animals: ['一只北极狐的白影闪过雪地。', '一只海鹦站在崖边。', '一群驯鹿走过苔原。'],
    plants: ['苔原上的地衣贴着石头。', '一株极地罂粟开在雪边。', '矮桦的枝条贴着地面长。'],
    people: [{ name: '修船的渔夫', line: '北边的风一来，船就得靠岸。' }]
  },
  '森林': {
    animals: ['一只鹿从林子里探出头。', '一只啄木鸟敲着树干。', '一只狐狸的尾巴扫过落叶。'],
    plants: ['蕨类铺满林下地面。', '苔藓爬上树干一半高。', '一朵蘑菇顶开落叶。'],
    people: [{ name: '采蘑菇的老人', line: '这片林子我走了四十年。' }]
  },
  '雨林': {
    animals: ['一只鹦鹉在树冠上叫。', '一只树懒挂在枝头不动。', '一只蓝闪蝶飞过眼前。'],
    plants: ['藤蔓缠住整棵大树。', '雨林的叶子大得能挡雨。', '兰花开在树干上。'],
    people: [{ name: '带路的向导', line: '雨林里走路要轻，蛇在听。' }]
  }
};
var SOUVENIRS = ['一枚旧车票', '一颗光滑的石头', '一片干掉的树叶', '一枚生锈的纽扣', '一张褪色的明信片', '一根红绳', '一颗贝壳', '一片雪花形状的纸片'];
var DRIFT_CARDS = ['往太阳落下的方向走。', '跟着水声走。', '往人少的那条路走。', '往香味飘来的方向走。', '往最高的屋顶走。', '往钟声传来的方向走。'];

/* ── 状态 ── */
function blankState() {
  return { journeys: [], activeId: null, marks: [], buried: [], souvenirsGiven: [],
    notebook: { plants: [], animals: [], radio: [], water: [], people: [] },
    atlas: {}, wxCache: null };
}
function load() { var s = rd(NW_KEY, null); if (s && Array.isArray(s.journeys)) return s; return blankState(); }
function save(s) { return wr(NW_KEY, s); }
function activeJourney(s) {
  if (!s.activeId) return null;
  for (var i = 0; i < s.journeys.length; i++) if (s.journeys[i].id === s.activeId) return s.journeys[i];
  return null;
}
function seasonOf(month, lat) {
  var m = month;
  var north = lat >= 0;
  if (m === 12 || m === 1 || m === 2) return north ? '冬天' : '夏天';
  if (m >= 3 && m <= 5) return north ? '春天' : '秋天';
  if (m >= 6 && m <= 8) return north ? '夏天' : '冬天';
  return north ? '秋天' : '春天';
}
function simClock(j) {
  var base = new Date(j.landedAt);
  var t = new Date(base.getTime() + (j.simMin || 0) * 60000);
  return { date: t, day: Math.floor((j.simMin || 0) / 1440) + 1,
    hh: pad2(t.getHours()), mm: pad2(t.getMinutes()),
    label: '第' + (Math.floor((j.simMin || 0) / 1440) + 1) + '天 ' + pad2(t.getHours()) + ':' + pad2(t.getMinutes()) };
}
function fmtCoord(lat, lon) {
  return Math.abs(lat).toFixed(2) + '°' + (lat >= 0 ? 'N' : 'S') + '，' + Math.abs(lon).toFixed(2) + '°' + (lon >= 0 ? 'E' : 'W');
}
function moveLL(lat, lon, bearingDeg, km) {
  var R = 6371, d = km / R, br = bearingDeg * Math.PI / 180;
  var la1 = lat * Math.PI / 180, lo1 = lon * Math.PI / 180;
  var la2 = Math.asin(Math.sin(la1) * Math.cos(d) + Math.cos(la1) * Math.sin(d) * Math.cos(br));
  var lo2 = lo1 + Math.atan2(Math.sin(br) * Math.sin(d) * Math.cos(la1), Math.cos(d) - Math.sin(la1) * Math.sin(la2));
  return { lat: la2 * 180 / Math.PI, lon: ((lo2 * 180 / Math.PI + 540) % 360) - 180 };
}
function distKm(aLat, aLon, bLat, bLon) {
  var R = 6371, dLa = (bLat - aLat) * Math.PI / 180, dLo = (bLon - aLon) * Math.PI / 180;
  var s = Math.sin(dLa / 2) * Math.sin(dLa / 2) + Math.cos(aLat * Math.PI / 180) * Math.cos(bLat * Math.PI / 180) * Math.sin(dLo / 2) * Math.sin(dLo / 2);
  return 2 * R * Math.asin(Math.sqrt(s));
}
function bearingTo(aLat, aLon, bLat, bLon) {
  var dLo = (bLon - aLon) * Math.PI / 180;
  var y = Math.sin(dLo) * Math.cos(bLat * Math.PI / 180);
  var x = Math.cos(aLat * Math.PI / 180) * Math.sin(bLat * Math.PI / 180) - Math.sin(aLat * Math.PI / 180) * Math.cos(bLat * Math.PI / 180) * Math.cos(dLo);
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}
function dirName(b) {
  if (b < 22.5 || b >= 337.5) return '北';
  if (b < 67.5) return '东北';
  if (b < 112.5) return '东';
  if (b < 157.5) return '东南';
  if (b < 202.5) return '南';
  if (b < 247.5) return '西南';
  if (b < 292.5) return '西';
  return '西北';
}
function slopeOf(j) { return ((hashStr(j.placeId || 'x') % 13) - 6); }
function elevEst(j) {
  var d = j.path && j.path.length ? distKm(j.landLat, j.landLon, j.pos.lat, j.pos.lon) : 0;
  var e = Math.round(j.baseElev + slopeOf(j) * d);
  return e < 0 ? 0 : e;
}
function atlasKey(lat, lon) { return Math.round(lat * 2) / 2 + ',' + Math.round(lon * 2) / 2; }
function logLine(j, kind, text) {
  j.log = j.log || [];
  j.log.push({ simMin: j.simMin || 0, clock: simClock(j).label, kind: kind, text: text });
  if (j.log.length > 300) j.log = j.log.slice(-300);
}
function addAtlas(s, j, label) { var lab = (j.blind && j.blindPlace) ? '一个没有名字的地方' : (label || j.place); s.atlas[atlasKey(j.pos.lat, j.pos.lon)] = lab; }
function notebookAdd(s, book, text, place) {
  var arr = s.notebook[book];
  if (!arr) return;
  var item = { text: text, place: place || '', at: new Date().toISOString() };
  for (var i = 0; i < arr.length; i++) if (arr[i].text === text && arr[i].place === item.place) return;
  arr.unshift(item);
  if (arr.length > 200) arr.length = 200;
}

/* ── 网络（真实免费源；失败即离线兜底，绝不编） ── */
function fetchJSON(url, timeoutMs) {
  var f = null;
  try { f = (typeof window !== 'undefined' && typeof window.fetch === 'function') ? window.fetch : (typeof fetch === 'function' ? fetch : null); } catch (e) {}
  if (!f) return Promise.resolve(null);
  var done = false;
  return new Promise(function (resolve) {
    var timer = setTimeout(function () { if (!done) { done = true; resolve(null); } }, timeoutMs || 6000);
    var p = null;
    try { p = f(url, { headers: { 'Accept': 'application/json' } }); } catch (e) { clearTimeout(timer); resolve(null); return; }
    if (!p || typeof p.then !== 'function') { clearTimeout(timer); resolve(null); return; }
    p.then(function (r) {
      if (!r || typeof r.json !== 'function') { if (!done) { done = true; clearTimeout(timer); resolve(null); } return; }
      return r.json();
    }).then(function (d) { if (!done) { done = true; clearTimeout(timer); resolve(d); } })
    .catch(function () { if (!done) { done = true; clearTimeout(timer); resolve(null); } });
  });
}
var WMO_TEXT = { 0: '晴', 1: '少云', 2: '多云', 3: '阴天', 45: '有雾', 48: '雾凇', 51: '毛毛雨', 53: '毛毛雨', 55: '毛毛雨', 61: '小雨', 63: '中雨', 65: '大雨', 71: '小雪', 73: '中雪', 75: '大雪', 80: '阵雨', 81: '阵雨', 82: '暴雨', 95: '雷雨', 96: '雷雨伴冰雹', 99: '雷雨伴冰雹' };
function climateFallback(lat, lon, month) {
  /* 气候区估算：按纬度带与季节给区间中值，只标估算。 */
  var a = Math.abs(lat);
  var summer = (lat >= 0) ? (month >= 6 && month <= 8) : (month === 12 || month <= 2);
  var base;
  if (a < 10) base = 27;
  else if (a < 23.5) base = summer ? 29 : 22;
  else if (a < 35) base = summer ? 27 : 8;
  else if (a < 50) base = summer ? 22 : -2;
  else if (a < 66.5) base = summer ? 15 : -12;
  else base = summer ? 5 : -25;
  var day = 3;
  return { temp_c: base, feels_c: base - 1, wind_ms: 3, humidity: 55, precip: 'none', cloud: 40, text: summer ? '按气候区估算：暖季' : '按气候区估算：冷季', source: '离线兜底：气候区估算', dayShift: day };
}
function getWeather(j) {
  var now = Date.now();
  var s = load();
  var c = s.wxCache;
  if (c && c.lat === Math.round(j.pos.lat * 100) / 100 && c.lon === Math.round(j.pos.lon * 100) / 100 && (now - c.at) < 600000) {
    return Promise.resolve(c.data);
  }
  var url = 'https://api.open-meteo.com/v1/forecast?latitude=' + j.pos.lat.toFixed(4) + '&longitude=' + j.pos.lon.toFixed(4)
    + '&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,cloud_cover&wind_speed_unit=ms';
  return fetchJSON(url, 6000).then(function (d) {
    var cur = d && d.current;
    if (cur && typeof cur.temperature_2m === 'number') {
      var code = parseInt(cur.weather_code, 10);
      var out = { temp_c: cur.temperature_2m, feels_c: cur.apparent_temperature, wind_ms: cur.wind_speed_10m,
        humidity: cur.relative_humidity_2m, precip: (cur.precipitation || 0) > 0 ? 'rain' : 'none',
        cloud: cur.cloud_cover, text: WMO_TEXT[code] || '天气未知', source: 'Open-Meteo', at: new Date().toISOString() };
      var s2 = load();
      s2.wxCache = { lat: Math.round(j.pos.lat * 100) / 100, lon: Math.round(j.pos.lon * 100) / 100, at: now, data: out };
      save(s2);
      return out;
    }
    var m = new Date().getMonth() + 1;
    var fb = climateFallback(j.pos.lat, j.pos.lon, m);
    fb.at = new Date().toISOString();
    return fb;
  });
}
function getRadio(j) {
  var cc = j.cc || 'CN';
  var url = 'https://de1.api.radio-browser.info/json/stations/bycountrycodeexact/' + cc + '?order=votes&reverse=true&limit=5&hidebroken=true';
  return fetchJSON(url, 6000).then(function (d) {
    if (Array.isArray(d) && d.length) {
      for (var i = 0; i < d.length; i++) {
        var st = d[i];
        if (st && st.name) {
          return { name: st.name, freq: st.frequency ? ('FM ' + (st.frequency / 1000000).toFixed(1)) : (st.tags ? String(st.tags).split(',')[0] : ''),
            url: st.url_resolved || st.url || '', source: 'Radio-Browser', at: new Date().toISOString() };
        }
      }
    }
    var off = offlineRadio(cc);
    return { name: off.name, freq: off.freq, url: '', source: '离线兜底：离线电台清单', at: new Date().toISOString() };
  });
}
function geocode(name) {
  var pool = placeByName(name);
  if (pool) return Promise.resolve({ lat: pool.lat, lon: pool.lon, name: pool.name, cc: pool.cc, place: pool, from: '本地落点池' });
  var url = 'https://nominatim.openstreetmap.org/search?format=json&limit=1&q=' + encodeURIComponent(name);
  return fetchJSON(url, 6000).then(function (d) {
    if (Array.isArray(d) && d.length && d[0].lat) {
      return { lat: parseFloat(d[0].lat), lon: parseFloat(d[0].lon), name: d[0].display_name.split(',')[0], cc: '', place: null, from: 'Nominatim' };
    }
    return null;
  });
}
function askWiki(topic) {
  var url = 'https://zh.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(topic);
  return fetchJSON(url, 6000).then(function (d) {
    if (d && d.extract) return { title: d.title || topic, extract: d.extract, source: '维基百科', at: new Date().toISOString() };
    return null;
  });
}

/* ── 核心动作（全部真实可用；返回 {text, data}，text 守写作风格） ── */
function newJourney(place, lat, lon, opts) {
opts = opts || {};
var now = new Date();
return { id: uid('nw'), placeId: place? place.id: null, place: place? place.name: (opts.name || '未知之地'),
country: place? place.country: '', cc: place? place.cc: (opts.cc || ''),
pos: { lat: lat, lon: lon}, landLat: lat, landLon: lon,
baseElev: place? place.elev: 0, surface: place? place.surface: '水泥', biome: place? place.biome: '城市',
coast: place? place.coast: null, hist: place? place.hist: '', food: place? place.food: '',
landedAt: now.toISOString(), simMin: 0, steps: 0, mode: 'land', alone: false,
path: [{ lat: lat, lon: lon, at: now.toISOString()}],
log: [], quotes: [], postcards: [], weather: null, radio: null, person: null,
souvenir: null, blind:!!opts.blind, blindPlace: opts.blind? (place? place.name: ''): '',
errand: null, body: { hunger: 0, cold: 0, wet: false, fatigue: 0}};
}
function refreshEnv(j) {
return getWeather(j).then(function (w) {
j.weather = w;
return getRadio(j);
}).then(function (r) {
j.radio = r;
return j;
});
}
function reportText(j, extra) {
var lines = [];
var c = simClock(j);
var season = seasonOf(parseInt(c.date.getMonth(), 10) + 1, j.pos.lat);
var placeName = (j.blind && j.blindPlace)? '一个没有名字的地方': j.place;
var countryName = (j.blind && j.blindPlace)? '某地': j.country;
lines.push('【' + countryName + '，' + placeName + '，' + c.label + '，' + season + '。】');
lines.push('你站在' + j.surface + '地上。');
if (j.weather) {
lines.push('空气' + Math.round(j.weather.temp_c) + '度，体感' + Math.round(j.weather.feels_c) + '度。');
lines.push('风' + (j.weather.wind_ms!= null? j.weather.wind_ms: '—') + '米每秒。');
lines.push('天' + (j.weather.text || '') + '。');
} else {
lines.push('天气还没问到。');
}
var e = elevEst(j);
lines.push('海拔约' + e + '米（离线估算）。');
if (j.hist &&!(j.blind && j.blindPlace)) lines.push(j.hist);
if (j.food) lines.push(j.food);
if (j.radio) {
var rn = String(j.radio.name || '');
if (rn.length > 20) rn = rn.slice(0, 19) + '…';
lines.push('收音机里有声音。');
lines.push(rn);
lines.push('正放着节目。');
}
if (extra) lines.push(extra);
return lines.join('\n');
}
function openDoor(to, opts) {
opts = opts || {};
var s = load();
var pick = null;
if (opts.key) {
var idx = hashStr(String(opts.key).toLowerCase()) % PLACES.length;
pick = PLACES[idx];
} else if (to) {
pick = placeByName(to);
}
if (to &&!pick &&!opts.key) {
/* 不在本地池里：在线地名解析；失败就诚实说找不到。 */
return geocode(to).then(function (g) {
if (!g) return { text: '没找到这个地方。\n离线只能去已知的落点。', data: { error: 'not_found'}};
var place = g.place;
var j = newJourney(place, g.lat, g.lon, { name: g.name, cc: g.cc});
j.place = g.name;
s.journeys.unshift(j); s.activeId = j.id;
addAtlas(s, j, j.place);
logLine(j, 'open', '开门，落在' + j.place + '。');
save(s);
return refreshEnv(j).then(function () {
var s2 = load(); var jj = activeJourney(s2);
if (jj && jj.id === j.id) { jj.weather = j.weather; jj.radio = j.radio; save(s2);}
var txt = reportText(j, '门在身后合上了。');
return { text: txt, data: { journey: j.id, place: j.place, lat: j.pos.lat, lon: j.pos.lon}};
});
});
}
if (!pick) pick = PLACES[Math.floor(Math.random() * PLACES.length)];
var j2 = newJourney(pick, pick.lat, pick.lon, { blind:!!opts.blind});
s.journeys.unshift(j2); s.activeId = j2.id;
addAtlas(s, j2, j2.place);
logLine(j2, 'open', opts.blind? '开门，落在盲门里。': '开门，落在' + j2.place + '。');
save(s);
return refreshEnv(j2).then(function () {
var s2 = load(); var jj = activeJourney(s2);
if (jj && jj.id === j2.id) { jj.weather = j2.weather; jj.radio = j2.radio; save(s2);}
var txt = reportText(j2, opts.blind? '你不知道这里是哪。': '门在身后合上了。');
return { text: txt, data: { journey: j2.id, place: j2.place, lat: j2.pos.lat, lon: j2.pos.lon, blind:!!opts.blind}};
});
}
function needJourney() {
var s = load();
var j = activeJourney(s);
if (!j) return { s: s, j: null};
return { s: s, j: j};
}
function encounterOnStep(s, j) {
var pool = ENCOUNTERS[j.biome] || ENCOUNTERS['城市'];
var kind = j.steps % 3;
var line = '';
if (kind === 1 && pool.animals.length) {
line = pool.animals[hashStr(j.id + ':' + j.steps) % pool.animals.length];
notebookAdd(s, 'animals', line, j.place);
} else if (kind === 2 && pool.plants.length) {
line = pool.plants[hashStr(j.id + ':' + j.steps) % pool.plants.length];
notebookAdd(s, 'plants', line, j.place);
} else if (!j.alone && pool.people.length) {
var p = pool.people[hashStr(j.id + ':' + j.steps) % pool.people.length];
j.person = { name: p.name, line: p.line, place: j.place};
notebookAdd(s, 'people', p.name + '：' + p.line, j.place);
line = p.name + '站在路边。';
}
return line;
}
function souvenirDrop(s, j) {
if (j.souvenir) return '';
var name = SOUVENIRS[(j.steps * 7 + hashStr(j.id)) % SOUVENIRS.length];
j.souvenir = { name: name, from: j.place, at: simClock(j).label};
return '地上有一件东西。' + name + '，你捡起来了。';
}
function walk(direction, distanceKm) {
var ctx = needJourney();
if (!ctx.j) return Promise.resolve({ text: '还没开门。先开一扇门。', data: { error: 'no_journey'}});
var s = ctx.s, j = ctx.j;
var km = distanceKm || 2;
var bearing;
var label = direction;
if (direction === 'N') bearing = 0;
else if (direction === 'E') bearing = 90;
else if (direction === 'S') bearing = 180;
else if (direction === 'W') bearing = 270;
else if (direction === 'up') {
var best = -1, bestB = 0;
for (var b = 0; b < 360; b += 45) {
var p = moveLL(j.pos.lat, j.pos.lon, b, km);
var probe = { landLat: j.landLat, landLon: j.landLon, baseElev: j.baseElev, placeId: j.placeId, pos: p, path: [{ lat: 0, lon: 0}]};
var e = elevEst(probe);
if (e > best) { best = e; bestB = b;}
}
bearing = bestB; label = '往山上';
} else if (direction === 'sea') {
if (j.coast!= null) bearing = j.coast;
else {
var low = 9999, lowB = 180;
for (var b2 = 0; b2 < 360; b2 += 45) {
var p2 = moveLL(j.pos.lat, j.pos.lon, b2, km);
var probe2 = { landLat: j.landLat, landLon: j.landLon, baseElev: j.baseElev, placeId: j.placeId, pos: p2, path: [{ lat: 0, lon: 0}]};
var e2 = elevEst(probe2);
if (e2 < low) { low = e2; lowB = b2;}
}
bearing = lowB;
}
label = '往海边';
} else bearing = 0;
var next = moveLL(j.pos.lat, j.pos.lon, bearing, km);
var elevBefore = elevEst(j);
var probeJ = { landLat: j.landLat, landLon: j.landLon, baseElev: j.baseElev, placeId: j.placeId, pos: next, path: [{ lat: 0, lon: 0}]};
var elevAfter = elevEst(probeJ);
j.pos = next;
j.steps = (j.steps || 0) + 1;
j.simMin = (j.simMin || 0) + Math.round(km * 12);
j.body.fatigue = clamp((j.body.fatigue || 0) + km * 0.3, 0, 10);
j.body.hunger = clamp((j.body.hunger || 0) + km * 0.2, 0, 10);
if (j.weather && j.weather.precip === 'rain') j.body.wet = true;
j.path.push({ lat: next.lat, lon: next.lon, at: new Date().toISOString()});
if (j.path.length > 200) j.path = j.path.slice(-200);
addAtlas(s, j);
var lines = [];
lines.push('你往' + ((direction === 'up' || direction === 'sea') ? label : dirName(bearing)) + '走。');
lines.push('走了' + km + '公里。');
lines.push('脚下是' + j.surface + '地。');
if (elevAfter < elevBefore && elevAfter <= 2) lines.push('脚下变软了。');
if (direction === 'sea' && elevAfter < elevBefore) lines.push('空气里有咸味。');
var enc = encounterOnStep(s, j);
if (enc) lines.push(enc);
if (j.steps % 5 === 0) { var sv = souvenirDrop(s, j); if (sv) lines.push(sv);}
var err = checkErrand(s, j);
if (err) lines.push(err);
var txt = lines.join('\n');
logLine(j, 'walk', txt.replace(/\n/g, ' '));
save(s);
return Promise.resolve({ text: txt, data: { lat: next.lat, lon: next.lon, steps: j.steps, simMin: j.simMin}});
}
function walkTo(placeName) {
var ctx = needJourney();
if (!ctx.j) return Promise.resolve({ text: '还没开门。先开一扇门。', data: { error: 'no_journey'}});
var s = ctx.s, j = ctx.j;
return geocode(placeName).then(function (g) {
if (!g) return { text: '没找到' + placeName + '。\n离线只能去已知的落点。', data: { error: 'not_found'}};
var d = distKm(j.pos.lat, j.pos.lon, g.lat, g.lon);
if (d < 2) {
j.pos = { lat: g.lat, lon: g.lon };
if (g.place) {
j.place = g.place.name; j.placeId = g.place.id; j.country = g.place.country; j.cc = g.place.cc;
j.biome = g.place.biome; j.surface = g.place.surface; j.baseElev = g.place.elev;
j.coast = g.place.coast; j.hist = g.place.hist; j.food = g.place.food;
j.landLat = g.lat; j.landLon = g.lon;
} else {
j.place = g.name;
}
j.path.push({ lat: g.lat, lon: g.lon, at: new Date().toISOString() });
addAtlas(s, j);
var done = '你走进' + g.name + '。\n空气里的味道变了。\n你知道到了。';
logLine(j, 'arrive', '走到' + g.name + '。');
var err = checkErrand(s, j, g);
if (err) done += '\n' + err;
save(s);
return { text: done, data: { arrived: true, place: g.name}};
}
var step = Math.min(10, d);
var b = bearingTo(j.pos.lat, j.pos.lon, g.lat, g.lon);
var next = moveLL(j.pos.lat, j.pos.lon, b, step);
j.pos = next;
j.steps = (j.steps || 0) + 1;
j.simMin = (j.simMin || 0) + Math.round(step * 12);
j.path.push({ lat: next.lat, lon: next.lon, at: new Date().toISOString()});
addAtlas(s, j);
var left = distKm(next.lat, next.lon, g.lat, g.lon);
var txt = '你往' + dirName(b) + '走，去' + g.name + '。\n走了' + Math.round(step) + '公里。\n还剩约' + Math.round(left) + '公里。';
if (left < 2) txt += '\n前面就是' + g.name + '了。';
logLine(j, 'walk_to', txt.replace(/\n/g, ' '));
save(s);
return { text: txt, data: { arrived: false, leftKm: Math.round(left), place: g.name}};
});
}
function drift() {
var ctx = needJourney();
if (!ctx.j) return Promise.resolve({ text: '还没开门。先开一扇门。', data: { error: 'no_journey'}});
var card = DRIFT_CARDS[Math.floor(Math.random() * DRIFT_CARDS.length)];
logLine(ctx.j, 'drift', '漂流卡：' + card);
save(ctx.s);
return Promise.resolve({ text: '你抽了一张漂流卡。\n' + card, data: { card: card}});
}
function whereAmI() {
var ctx = needJourney();
if (!ctx.j) return Promise.resolve({ text: '还没开门。先开一扇门。', data: { error: 'no_journey'}});
var j = ctx.j;
var c = simClock(j);
var placeName = (j.blind && j.blindPlace)? '一个没有名字的地方': j.place;
var lines = [];
lines.push('你在' + placeName + '。');
lines.push('坐标' + fmtCoord(j.pos.lat, j.pos.lon) + '。');
lines.push('当地时间' + c.label + '。');
lines.push('海拔约' + elevEst(j) + '米（离线估算）。');
lines.push('走了' + (j.steps || 0) + '步，' + (j.path.length - 1) + '段路。');
lines.push('身体：饿' + Math.round(j.body.hunger) + '，累' + Math.round(j.body.fatigue) + '，冷' + Math.round(j.body.cold) + (j.body.wet? '，衣服湿了': '，衣服干着') + '。');
return Promise.resolve({ text: lines.join('\n'), data: { lat: j.pos.lat, lon: j.pos.lon, place: j.place, simMin: j.simMin}});
}
function continueJourney() {
var s = load();
var j = activeJourney(s);
if (!j) return Promise.resolve({ text: '没有可以继续的旅程。先开一扇门。', data: { error: 'no_journey'}});
j.body.fatigue = 0; j.body.wet = false;
var c = simClock(j);
logLine(j, 'continue', '继续旅程。');
save(s);
var placeName = (j.blind && j.blindPlace)? '一个没有名字的地方': j.place;
return Promise.resolve({ text: '你回到' + placeName + '。\n' + c.label + '。\n路还在这里。', data: { journey: j.id, place: j.place}});
}
function look(direction) {
var ctx = needJourney();
if (!ctx.j) return Promise.resolve({ text: '还没开门。先开一扇门。', data: { error: 'no_journey'}});
var j = ctx.j;
var pool = ENCOUNTERS[j.biome] || ENCOUNTERS['城市'];
var see = pool.animals[hashStr(j.id + ':look:' + direction + ':' + j.steps) % pool.animals.length];
var txt = '你朝' + direction + '看。\n' + see + '\n风从那个方向吹过来。';
logLine(j, 'look', '朝' + direction + '看。');
save(ctx.s);
return Promise.resolve({ text: txt, data: { direction: direction}});
}
function lookAround() {
var ctx = needJourney();
if (!ctx.j) return Promise.resolve({ text: '还没开门。先开一扇门。', data: { error: 'no_journey'}});
var j = ctx.j;
var pool = ENCOUNTERS[j.biome] || ENCOUNTERS['城市'];
var a = pool.animals[hashStr(j.id + ':ar:a:' + j.steps) % pool.animals.length];
var p = pool.plants[hashStr(j.id + ':ar:p:' + j.steps) % pool.plants.length];
var txt = '你慢慢转了一圈。\n' + a + '\n' + p + '\n脚下是' + j.surface + '地。';
notebookAdd(ctx.s, 'animals', a, j.place);
notebookAdd(ctx.s, 'plants', p, j.place);
logLine(j, 'look_around', '环顾四周。');
save(ctx.s);
return Promise.resolve({ text: txt, data: {}});
}
function listen() {
var ctx = needJourney();
if (!ctx.j) return Promise.resolve({ text: '还没开门。先开一扇门。', data: { error: 'no_journey'}});
var s = ctx.s, j = ctx.j;
return getRadio(j).then(function (r) {
j.radio = r;
notebookAdd(s, 'radio', r.name + '（' + (r.freq || '') + '）', j.place);
logLine(j, 'listen', '听电台：' + r.name + '。');
save(s);
var rn2 = String(r.name || '');
if (rn2.length > 20) rn2 = rn2.slice(0, 19) + '…';
var txt = '你打开收音机。\n' + rn2 + '\n频率' + (r.freq || '未知') + '。\n来源：' + r.source + '。\n声音从喇叭里流出来。';
return { text: txt, data: { station: r}};
});
}
function ask(topic) {
var ctx = needJourney();
if (!ctx.j) return Promise.resolve({ text: '还没开门。先开一扇门。', data: { error: 'no_journey'}});
var t = String(topic || '').replace(/\s+/g, '');
if (!t) return Promise.resolve({ text: '想问什么，写下来。', data: { error: 'empty'}});
var j = ctx.j;
return askWiki(t).then(function (a) {
if (!a) {
logLine(j, 'ask', '问' + t + '，离线没有这条知识。');
save(ctx.s);
return { text: '离线没有这条知识。\n联网后再问一次。', data: { error: 'offline', topic: t}};
}
logLine(j, 'ask', '问' + t + '。');
save(ctx.s);
return { text: '你问起' + t + '。\n以下为维基百科摘要原文：\n' + a.extract + '\n来源：维基百科。', data: { topic: t, source: '维基百科'}};
});
}
function waitHours(hours) {
var ctx = needJourney();
if (!ctx.j) return Promise.resolve({ text: '还没开门。先开一扇门。', data: { error: 'no_journey'}});
var j = ctx.j;
var h = parseFloat(hours) || 1;
j.simMin = (j.simMin || 0) + Math.round(h * 60);
j.body.hunger = clamp((j.body.hunger || 0) + h * 0.5, 0, 10);
j.body.fatigue = clamp((j.body.fatigue || 0) - h * 2, 0, 10);
if (j.weather && j.weather.temp_c < 5) j.body.cold = clamp((j.body.cold || 0) + h, 0, 10);
if (j.weather && j.weather.temp_c > 15) j.body.cold = clamp((j.body.cold || 0) - h * 2, 0, 10);
var c = simClock(j);
var sky = '天还是亮的。';
var hh = parseInt(c.hh, 10);
if (hh >= 19 || hh < 6) sky = '天暗下来了。';
else if (hh >= 17) sky = '太阳矮了一截。';
else if (hh < 8) sky = '天刚亮。';
var txt = '你等了' + h + '小时。\n' + sky + '\n现在' + c.label + '。';
logLine(j, 'wait', '等了' + h + '小时。');
save(ctx.s);
return Promise.resolve({ text: txt, data: { simMin: j.simMin}});
}
function say(text) {
var ctx = needJourney();
if (!ctx.j) return Promise.resolve({ text: '还没开门。先开一扇门。', data: { error: 'no_journey'}});
var t = String(text || '').replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
if (!t) return Promise.resolve({ text: '想说什么，写下来。', data: { error: 'empty'}});
var j = ctx.j;
j.quotes = j.quotes || [];
j.quotes.push({ text: t, place: j.place, at: simClock(j).label});
if (j.quotes.length > 50) j.quotes = j.quotes.slice(-50);
logLine(j, 'say', '说了一句话。');
save(ctx.s);
return Promise.resolve({ text: '你说了一句话。\n世界记住了。', data: { text: t}});
}
function talk(question) {
var ctx = needJourney();
if (!ctx.j) return Promise.resolve({ text: '还没开门。先开一扇门。', data: { error: 'no_journey'}});
var j = ctx.j;
if (!j.person) return Promise.resolve({ text: '附近没有人可以搭话。\n先走走看。', data: { error: 'no_person'}});
var q = String(question || '').replace(/\s+/g, '');
var pool = ENCOUNTERS[j.biome] || ENCOUNTERS['城市'];
var reply = q? pool.people[hashStr(j.id + ':talk:' + q) % pool.people.length].line: j.person.line;
var txt = j.person.name + '说：\n「' + reply + '」';
logLine(j, 'talk', '和' + j.person.name + '搭话。');
save(ctx.s);
return Promise.resolve({ text: txt, data: { person: j.person.name, reply: reply}});
}
function mark(name, note) {
var ctx = needJourney();
if (!ctx.j) return Promise.resolve({ text: '还没开门。先开一扇门。', data: { error: 'no_journey'}});
var n = String(name || '').replace(/\s+/g, '');
if (!n) return Promise.resolve({ text: '给标记起个名字。', data: { error: 'empty'}});
var j = ctx.j, s = ctx.s;
var m = { id: uid('nwm'), name: n, note: String(note || ''), lat: j.pos.lat, lon: j.pos.lon, place: j.place, at: simClock(j).label};
s.marks.unshift(m);
if (s.marks.length > 100) s.marks.length = 100;
logLine(j, 'mark', '标记这里叫' + n + '。');
save(s);
return Promise.resolve({ text: '你标记了这里。\n它叫' + n + '。', data: { mark: m}});
}
function goMark(id) {
var s = load();
var j = activeJourney(s);
if (!j) return Promise.resolve({ text: '还没开门。先开一扇门。', data: { error: 'no_journey'}});
var m = null;
for (var i = 0; i < s.marks.length; i++) if (s.marks[i].id === id) m = s.marks[i];
if (!m) return Promise.resolve({ text: '找不到这个标记。', data: { error: 'not_found'}});
j.pos = { lat: m.lat, lon: m.lon};
j.path.push({ lat: m.lat, lon: m.lon, at: new Date().toISOString()});
logLine(j, 'mark_go', '回到标记' + m.name + '。');
save(s);
return Promise.resolve({ text: '你回到' + m.name + '。\n' + m.place + '。', data: { mark: m}});
}
function sendPostcard(text) {
var ctx = needJourney();
if (!ctx.j) return Promise.resolve({ text: '还没开门。先开一扇门。', data: { error: 'no_journey'}});
var t = String(text || '').replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
if (!t) return Promise.resolve({ text: '明信片上写点什么。', data: { error: 'empty'}});
var j = ctx.j, s = ctx.s;
var pc = { id: uid('nwpc'), text: t, place: j.place, lat: j.pos.lat, lon: j.pos.lon, at: simClock(j).label, stamp: j.country + ' · ' + j.place, blind: !!(j.blind && j.blindPlace)};
j.postcards = j.postcards || [];
j.postcards.unshift(pc);
if (j.postcards.length > 100) j.postcards.length = 100;
logLine(j, 'postcard', '寄了一张明信片。');
save(s);
/* 同步一份进旧明信片册（只增不改旧数据；失败也不影响本张）。 */
try {
if (window.AWGroup && typeof window.AWGroup.sendPostcard === 'function') {
window.AWGroup.sendPostcard({ place: j.place, event: '乌有乡明信片', discovery: t.slice(0, 40), caption: t, source: 'travel', ref: { type: 'nowhere', id: pc.id}});
}
} catch (e) {}
return Promise.resolve({ text: '你写好明信片，投进邮筒。\n邮戳盖上了。\n' + pc.stamp + '。', data: { postcard: pc}});
}
function giveSouvenir() {
var ctx = needJourney();
if (!ctx.j) return Promise.resolve({ text: '还没开门。先开一扇门。', data: { error: 'no_journey'}});
var j = ctx.j, s = ctx.s;
if (!j.souvenir) return Promise.resolve({ text: '身上没有纪念品。\n走走看，地上会有东西。', data: { error: 'none'}});
var sv = j.souvenir;
s.souvenirsGiven.push({ name: sv.name, from: sv.from, at: simClock(j).label, place: j.place});
j.souvenir = null;
logLine(j, 'souvenir_give', '放下' + sv.name + '。');
save(s);
return Promise.resolve({ text: '你把' + sv.name + '放在路边。\n留给下一个人。', data: { given: sv}});
}
function bury(text) {
var ctx = needJourney();
if (!ctx.j) return Promise.resolve({ text: '还没开门。先开一扇门。', data: { error: 'no_journey'}});
var t = String(text || '').replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
if (!t) return Promise.resolve({ text: '想埋点什么，写下来。', data: { error: 'empty'}});
var j = ctx.j, s = ctx.s;
var b = { id: uid('nwb'), text: t, lat: j.pos.lat, lon: j.pos.lon, place: j.place, at: simClock(j).label};
s.buried.unshift(b);
if (s.buried.length > 100) s.buried.length = 100;
logLine(j, 'bury', '埋了一件东西。');
save(s);
return Promise.resolve({ text: '你挖了个小坑。\n把东西放进去。\n土盖上了。', data: { buried: b}});
}
function guess(name) {
var s = load();
var j = activeJourney(s);
if (!j) return Promise.resolve({ text: '还没开门。先开一扇门。', data: { error: 'no_journey'}});
if (!j.blind) return Promise.resolve({ text: '这不是盲门。\n地名一直写在报告里。', data: { error: 'not_blind'}});
var g = String(name || '').replace(/\s+/g, '');
if (!g) return Promise.resolve({ text: '猜一个地名。', data: { error: 'empty'}});
if (g === j.blindPlace || (placeByName(g) && placeByName(g).name === j.blindPlace)) {
j.blind = false;
logLine(j, 'guess', '猜中了' + j.blindPlace + '。');
save(s);
return Promise.resolve({ text: '猜中了。\n这里是' + j.blindPlace + '。', data: { correct: true, place: j.blindPlace}});
}
save(s);
return Promise.resolve({ text: '不是' + g + '。\n再走走看。', data: { correct: false}});
}
function reveal() {
var s = load();
var j = activeJourney(s);
if (!j) return Promise.resolve({ text: '还没开门。先开一扇门。', data: { error: 'no_journey'}});
if (!j.blind) return Promise.resolve({ text: '这不是盲门。\n地名一直写在报告里。', data: { error: 'not_blind'}});
var p = j.blindPlace;
j.blind = false;
logLine(j, 'reveal', '揭晓' + p + '。');
save(s);
return Promise.resolve({ text: '你认输了。\n这里是' + p + '。', data: { place: p}});
}
function takeErrand() {
var ctx = needJourney();
if (!ctx.j) return Promise.resolve({ text: '还没开门。先开一扇门。', data: { error: 'no_journey'}});
var j = ctx.j, s = ctx.s;
if (j.errand) return Promise.resolve({ text: '手里已经有一封信。\n先把它送到。', data: { error: 'busy'}});
var best = null, bestD = 1e9;
for (var i = 0; i < PLACES.length; i++) {
if (PLACES[i].id === j.placeId) continue;
var d = distKm(j.pos.lat, j.pos.lon, PLACES[i].lat, PLACES[i].lon);
if (d > 5 && d < bestD) { bestD = d; best = PLACES[i];}
}
if (!best) return Promise.resolve({ text: '附近没有可以送信的地方。', data: { error: 'none'}});
j.errand = { kind: 'letter', to: best.name, toLat: best.lat, toLon: best.lon, from: j.place, at: simClock(j).label, done: false};
logLine(j, 'errand', '接了一封信，去' + best.name + '。');
save(s);
return Promise.resolve({ text: '你接了一封信。\n收信地：' + best.name + '。\n约' + Math.round(bestD) + '公里。', data: { errand: j.errand}});
}
function checkErrand(s, j, arrivedPlace) {
if (!j.errand || j.errand.done) return '';
var d = distKm(j.pos.lat, j.pos.lon, j.errand.toLat, j.errand.toLon);
if (d < 5 || (arrivedPlace && arrivedPlace.name === j.errand.to)) {
j.errand.done = true;
var to = j.errand.to;
logLine(j, 'deliver', '信送到了' + to + '。');
var done = '信送到了。\n' + to + '的人收下了。';
j.errand = null;
return done;
}
return '';
}
function deliver() {
var ctx = needJourney();
if (!ctx.j) return Promise.resolve({ text: '还没开门。先开一扇门。', data: { error: 'no_journey'}});
var j = ctx.j;
if (!j.errand) return Promise.resolve({ text: '没有进行中的差事。\n先接一封信。', data: { error: 'none'}});
var d = distKm(j.pos.lat, j.pos.lon, j.errand.toLat, j.errand.toLon);
if (d < 5) {
var msg = checkErrand(ctx.s, j);
save(ctx.s);
return Promise.resolve({ text: msg || '信送到了。', data: { delivered: true}});
}
return Promise.resolve({ text: '信还没送到。\n收信地' + j.errand.to + '，还剩约' + Math.round(d) + '公里。', data: { leftKm: Math.round(d)}});
}
function switchJourney(id) {
var s = load();
var j = null;
for (var i = 0; i < s.journeys.length; i++) if (s.journeys[i].id === id) j = s.journeys[i];
if (!j) return Promise.resolve({ text: '找不到这段旅程。', data: { error: 'not_found'}});
s.activeId = id;
save(s);
return Promise.resolve({ text: '你切回' + j.place + '的旅程。\n路还在这里。', data: { journey: id}});
}
function exportJSONL() {
var s = load();
var lines = [];
s.journeys.forEach(function (j) {
(j.log || []).forEach(function (e) {
lines.push(JSON.stringify({ journey: j.id, place: j.place, kind: e.kind, clock: e.clock, text: e.text}));
});
});
return lines.join('\n');
}

/* ── 界面（复用此刻 .aw-* 样式；maison-des-mots 令牌；默认归巢白；零 emoji） ── */
var lastReport = '';
function ensureNwStyle() {
  if (document.getElementById('nw-style')) return;
  var st = document.createElement('style'); st.id = 'nw-style';
  st.textContent = [
    '.nw-report{white-space:pre-wrap;font-size:13px;line-height:1.9;color:#1e2748;}',
    '.nw-meta{font-size:12px;color:#5b6b8a;line-height:1.7;}',
    '.nw-grid{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0;}',
    '.nw-grid .aw-btn{margin:0;}',
    '.nw-sec{font-size:12px;font-weight:700;color:#5b6b8a;margin:10px 0 4px;}',
    '.nw-line{padding:7px 0;border-top:1px solid #dce2f1;font-size:13px;line-height:1.7;color:#1e2748;}',
    '.nw-about{font-size:12px;color:#5b6b8a;line-height:1.8;}'
  ].join('\n');
  document.head.appendChild(st);
}
function val(id) { var el = document.getElementById(id); return el ? el.value : ''; }
function statusHTML(j) {
  if (!j) return '<div class="aw-empty">还没开门。开一扇门，落到地球上某个真实坐标。</div>';
  var c = simClock(j);
  var w = j.weather;
  var placeName = (j.blind && j.blindPlace) ? '一个没有名字的地方' : j.place;
  var countryName = (j.blind && j.blindPlace) ? '某地' : j.country;
  var wLine = w ? ('天气：' + w.text + '，' + Math.round(w.temp_c) + '度，体感' + Math.round(w.feels_c) + '度，风' + w.wind_ms + '米每秒。来源：' + w.source + (w.at ? '（' + w.at.slice(0, 16).replace('T', ' ') + '）' : '') + '。') : '天气还没问到。';
  var rLine = j.radio ? ('电台：' + j.radio.name + '（' + (j.radio.freq || '') + '）。来源：' + j.radio.source + '。') : '电台还没打开。';
  return '<div class="aw-card"><b>' + esc(placeName) + '</b> · ' + esc(countryName) + '<br>'
    + '<span class="nw-meta">' + esc(c.label) + ' · 坐标' + esc(fmtCoord(j.pos.lat, j.pos.lon)) + '<br>'
    + '海拔约' + elevEst(j) + '米（离线估算） · 脚下' + esc(j.surface) + '地<br>'
    + esc(wLine) + '<br>' + esc(rLine) + '<br>'
    + '身体：饿' + Math.round(j.body.hunger) + '，累' + Math.round(j.body.fatigue) + '，冷' + Math.round(j.body.cold) + (j.body.wet ? '，衣服湿了' : '，衣服干着')
    + (j.souvenir ? ' · 身上带着' + esc(j.souvenir.name) : '')
    + (j.errand ? ' · 手里有一封信，去' + esc(j.errand.to) : '')
    + (j.person ? ' · 刚才遇见' + esc(j.person.name) : '')
    + '</span></div>';
}
function navHTML() {
  return '<div class="nw-grid">'
    + '<button class="aw-btn ghost" type="button" data-aw-act="nw-home">乌有乡</button>'
    + '<button class="aw-btn ghost" type="button" data-aw-act="nw-where">我在哪</button>'
    + '<button class="aw-btn ghost" type="button" data-aw-act="nw-journal">时间线</button>'
    + '<button class="aw-btn ghost" type="button" data-aw-act="nw-notebook">手账</button>'
    + '<button class="aw-btn ghost" type="button" data-aw-act="nw-marks">标记</button>'
    + '<button class="aw-btn ghost" type="button" data-aw-act="nw-postcards">明信片</button>'
    + '<button class="aw-btn ghost" type="button" data-aw-act="nw-journeys">旅程</button>'
    + '<button class="aw-btn ghost" type="button" data-aw-act="nw-atlas">世界迷雾</button>'
    + '<button class="aw-btn ghost" type="button" data-aw-act="nw-about">关于 / 来源</button>'
    + '</div>';
}
function pageHTML(arg) {
  ensureNwStyle();
  var view = (typeof arg === 'string' && arg) ? arg : 'home';
  var parts = view.split(':');
  var name = parts[0], sub = parts[1] || '';
  var s = load();
  var j = activeJourney(s);
  var back = (name === 'home')
    ? '<button class="aw-ov-back" type="button" data-aw-act="nw-back-travel" aria-label="返回">‹</button>'
    : '<button class="aw-ov-back" type="button" data-aw-act="nw-home" aria-label="返回">‹</button>';
  var h = back + '<div class="aw-ov-title">乌有乡 Nowhere</div>' + navHTML();
  if (name === 'home') {
    h += statusHTML(j);
    h += '<div class="aw-card"><label>开门</label>'
      + '<input id="nw-place" type="text" placeholder="地名（留空=随机，如：北京）">'
      + '<div class="nw-grid"><button class="aw-btn" type="button" data-aw-act="nw-door-random">随机开门</button>'
      + '<button class="aw-btn ghost" type="button" data-aw-act="nw-door-named">去这个地方</button>'
      + '<button class="aw-btn ghost" type="button" data-aw-act="nw-door-blind">盲开（不告诉你是哪）</button></div>'
      + '<label>门牌号（同一门牌号总落在同一地方）</label>'
      + '<input id="nw-key" type="text" placeholder="如：home-042">'
      + '<button class="aw-btn ghost" type="button" data-aw-act="nw-door-key">用门牌号开门</button></div>';
    if (j) {
      h += '<div class="aw-card"><label>走路（一步 2 公里，约 24 分钟）</label><div class="nw-grid">'
        + '<button class="aw-btn" type="button" data-aw-act="nw-walk" data-id="N">往北走</button>'
        + '<button class="aw-btn" type="button" data-aw-act="nw-walk" data-id="S">往南走</button>'
        + '<button class="aw-btn" type="button" data-aw-act="nw-walk" data-id="E">往东走</button>'
        + '<button class="aw-btn" type="button" data-aw-act="nw-walk" data-id="W">往西走</button>'
        + '<button class="aw-btn ghost" type="button" data-aw-act="nw-walk" data-id="up">往山上走</button>'
        + '<button class="aw-btn ghost" type="button" data-aw-act="nw-walk" data-id="sea">往海边走</button>'
        + '<button class="aw-btn ghost" type="button" data-aw-act="nw-walk-alone">独行（本次旅程不见人）</button>'
        + '<button class="aw-btn ghost" type="button" data-aw-act="nw-drift">漂流（抽一张方向卡）</button></div>'
        + '<label>走到某地</label><input id="nw-walkto" type="text" placeholder="如：故宫">'
        + '<button class="aw-btn ghost" type="button" data-aw-act="nw-walkto">出发（每点一次走一段）</button></div>';
      h += '<div class="aw-card"><label>环顾 / 听 / 问</label><div class="nw-grid">'
        + '<button class="aw-btn ghost" type="button" data-aw-act="nw-look" data-id="前">向前看</button>'
        + '<button class="aw-btn ghost" type="button" data-aw-act="nw-look" data-id="左">向左看</button>'
        + '<button class="aw-btn ghost" type="button" data-aw-act="nw-look" data-id="右">向右看</button>'
        + '<button class="aw-btn ghost" type="button" data-aw-act="nw-look" data-id="后">向后看</button>'
        + '<button class="aw-btn ghost" type="button" data-aw-act="nw-lookaround">环顾四周</button>'
        + '<button class="aw-btn ghost" type="button" data-aw-act="nw-listen">听电台</button>'
        + '<button class="aw-btn ghost" type="button" data-aw-act="nw-continue">继续旅程</button></div>'
        + '<input id="nw-ask" type="text" placeholder="问这个地方的事，如：故宫">'
        + '<button class="aw-btn ghost" type="button" data-aw-act="nw-ask">问一问</button></div>';
      h += '<div class="aw-card"><label>等待</label><div class="nw-grid">'
        + '<button class="aw-btn ghost" type="button" data-aw-act="nw-wait" data-id="0.5">等半小时</button>'
        + '<button class="aw-btn ghost" type="button" data-aw-act="nw-wait" data-id="1">等 1 小时</button>'
        + '<button class="aw-btn ghost" type="button" data-aw-act="nw-wait" data-id="2">等 2 小时</button>'
        + '<button class="aw-btn ghost" type="button" data-aw-act="nw-wait" data-id="4">等 4 小时</button></div></div>';
      if (j.blind && j.blindPlace) {
        h += '<div class="aw-card"><label>盲门：猜猜你在哪</label>'
          + '<input id="nw-guess" type="text" placeholder="猜一个地名">'
          + '<div class="nw-grid"><button class="aw-btn" type="button" data-aw-act="nw-guess">猜</button>'
          + '<button class="aw-btn ghost" type="button" data-aw-act="nw-reveal">认输，揭晓</button></div></div>';
      }
      h += '<div class="aw-card"><label>说一句话 / 和人搭话</label>'
        + '<input id="nw-say" type="text" placeholder="说一句话，世界会记住">'
        + '<button class="aw-btn ghost" type="button" data-aw-act="nw-say">说</button> '
        + '<button class="aw-btn ghost" type="button" data-aw-act="nw-quotes">看原话</button>'
        + '<input id="nw-talk" type="text" placeholder="和身边的人说什么（留空=听他说）">'
        + '<button class="aw-btn ghost" type="button" data-aw-act="nw-talk">搭话</button>'
        + '<div class="nw-meta">' + (j.person ? '身边：' + esc(j.person.name) + '。' : '身边暂时没人。走走看。') + '</div></div>';
      h += '<div class="aw-card"><label>标记这里</label>'
        + '<input id="nw-mark-name" type="text" placeholder="标记名，如：家">'
        + '<input id="nw-mark-note" type="text" placeholder="备注（可空）">'
        + '<button class="aw-btn ghost" type="button" data-aw-act="nw-mark">标记</button></div>';
      h += '<div class="aw-card"><label>寄明信片</label>'
        + '<textarea id="nw-pc-text" rows="2" placeholder="写一句话，从这里寄出去"></textarea>'
        + '<button class="aw-btn ghost" type="button" data-aw-act="nw-postcard-send">寄出</button>'
        + '<div class="nw-meta">寄出的明信片也会进此刻明信片册。</div></div>';
      h += '<div class="aw-card"><label>埋东西 / 差事 / 纪念品</label>'
        + '<input id="nw-bury-text" type="text" placeholder="埋一句话或一件东西">'
        + '<button class="aw-btn ghost" type="button" data-aw-act="nw-bury">埋下</button> '
        + '<button class="aw-btn ghost" type="button" data-aw-act="nw-buried">看埋下的东西</button>'
        + '<div class="nw-grid" style="margin-top:8px"><button class="aw-btn ghost" type="button" data-aw-act="nw-errand-take">接一封信</button>'
        + '<button class="aw-btn ghost" type="button" data-aw-act="nw-deliver">送信</button>'
        + '<button class="aw-btn ghost" type="button" data-aw-act="nw-souvenir">看纪念品</button></div></div>';
      h += '<div class="aw-card"><button class="aw-btn ghost" type="button" data-aw-act="nw-export">导出乌有乡行程 JSONL</button><span id="nw-export-out" class="nw-meta"></span></div>';
    }
    h += '<div class="nw-about">' + esc(ORIGIN) + ' · ' + esc(ADAPT) + '<br>没有账号，没有血条，没有任务。只有一个身体，在一颗星球上。</div>';
    return h;
  }
  if (name === 'report') {
    var txt = lastReport || (j ? reportText(j) : '还没开门。');
    h += '<div class="aw-card"><div class="nw-report">' + esc(txt) + '</div></div>' + statusHTML(j);
    return h;
  }
  if (name === 'journal') {
    if (!j || !(j.log || []).length) return h + '<div class="aw-empty">这段旅程还没有时间线。走一步，就记一步。</div>';
    h += '<div class="aw-card">' + j.log.slice().reverse().map(function (e) {
      return '<div class="nw-line"><b>' + esc(e.clock || '') + '</b> · ' + esc(e.kind) + '<br>' + esc(e.text) + '</div>';
    }).join('') + '</div>';
    return h;
  }
  if (name === 'notebook') {
    var books = [['plants', '植物'], ['animals', '动物'], ['radio', '电台'], ['water', '水文'], ['people', '人物']];
    if (!sub) {
      h += books.map(function (b) {
        var n = (s.notebook[b[0]] || []).length;
        return '<div class="aw-card"><b>' + b[1] + '</b> · ' + n + ' 条<br><button class="aw-btn ghost" type="button" data-aw-act="nw-notebook-book" data-id="' + b[0] + '">打开' + b[1] + '册</button></div>';
      }).join('');
      return h;
    }
    var bookName = '';
    books.forEach(function (b) { if (b[0] === sub) bookName = b[1]; });
    var items = s.notebook[sub] || [];
    h += '<div class="aw-card"><b>' + esc(bookName) + '册</b> · ' + items.length + ' 条'
      + '<input id="nw-note-text" type="text" placeholder="记一笔（可空地点，默认当前位置）">'
      + '<button class="aw-btn ghost" type="button" data-aw-act="nw-note-add" data-id="' + esc(sub) + '">记下来</button>'
      + (items.length ? items.map(function (it) { return '<div class="nw-line">' + esc(it.text) + (it.place ? '<br><span class="nw-meta">' + esc(it.place) + '</span>' : '') + '</div>'; }).join('') : '<div class="aw-empty">这一册还是空的。走路、听电台、遇见人，会自动记进来。</div>')
      + '</div>';
    return h;
  }
  if (name === 'marks') {
    if (!s.marks.length) return h + '<div class="aw-empty">还没有标记。走到喜欢的地方，标记它。</div>';
    h += '<div class="aw-card">' + s.marks.map(function (m) {
      return '<div class="nw-line"><b>' + esc(m.name) + '</b> · ' + esc(m.place) + ' · ' + esc(m.at) + '<br>' + esc(m.note || '') + '<br>坐标' + esc(fmtCoord(m.lat, m.lon)) + '<br><button class="aw-btn ghost" type="button" data-aw-act="nw-mark-go" data-id="' + m.id + '">回到这个标记</button></div>';
    }).join('') + '</div>';
    return h;
  }
  if (name === 'postcards') {
    var pcs = [];
    s.journeys.forEach(function (jj) { (jj.postcards || []).forEach(function (p) { pcs.push(p); }); });
    if (!pcs.length) return h + '<div class="aw-empty">还没有乌有乡明信片。写一句话，从现在的地方寄出去。</div>';
    h += '<div class="aw-card">' + pcs.map(function (p) {
      return '<div class="nw-line">「' + esc(p.text) + '」<br><span class="nw-meta">' + esc(p.blind ? '盲门寄出 · 地名未揭晓' : p.stamp) + ' · ' + esc(p.at) + (p.blind ? '' : ' · 坐标' + esc(fmtCoord(p.lat, p.lon))) + '</span></div>';
    }).join('') + '</div>';
    return h;
  }
  if (name === 'journeys') {
    if (!s.journeys.length) return h + '<div class="aw-empty">还没有旅程。开一扇门，就有一段旅程。</div>';
    h += '<div class="aw-card">' + s.journeys.map(function (jj) {
      var jp = (jj.blind && jj.blindPlace) ? '一个没有名字的地方（盲门）' : jj.place;
      var jc = (jj.blind && jj.blindPlace) ? '某地' : jj.country;
      return '<div class="nw-line"><b>' + esc(jp) + '</b> · ' + esc(jc) + ' · ' + (jj.steps || 0) + ' 步' + (jj.id === s.activeId ? ' · 当前' : '') + '<br><span class="nw-meta">' + esc(jj.landedAt.slice(0, 16).replace('T', ' ')) + '开门</span><br><button class="aw-btn ghost" type="button" data-aw-act="nw-switch" data-id="' + jj.id + '">切到这段旅程</button></div>';
    }).join('') + '</div>';
    return h;
  }
  if (name === 'atlas') {
    var keys = Object.keys(s.atlas);
    if (!keys.length) return h + '<div class="aw-empty">世界还是雾。开一扇门，点亮一块地方。</div>';
    h += '<div class="aw-card">去过 ' + keys.length + ' 个 0.5° 网格。<br>'
      + keys.map(function (k) { return '<div class="nw-line">' + esc(s.atlas[k]) + ' · 网格 ' + esc(k) + '</div>'; }).join('') + '</div>';
    return h;
  }
  if (name === 'quotes') {
    if (!j || !(j.quotes || []).length) return h + '<div class="aw-empty">这段旅程还没说过话。</div>';
    h += '<div class="aw-card">' + j.quotes.map(function (q) {
      return '<div class="nw-line">「' + esc(q.text) + '」<br><span class="nw-meta">' + esc(q.place) + ' · ' + esc(q.at) + '</span></div>';
    }).join('') + '</div>';
    return h;
  }
  if (name === 'souvenir') {
    var sv = j ? j.souvenir : null;
    h += '<div class="aw-card">' + (sv
      ? ('身上带着：<b>' + esc(sv.name) + '</b><br><span class="nw-meta">在' + esc(sv.from) + '捡到 · ' + esc(sv.at) + '</span><br><button class="aw-btn ghost" type="button" data-aw-act="nw-souvenir-give">放下它，留给下一个人</button>')
      : '身上没有纪念品。<br><span class="nw-meta">每走 5 步，地上会有一件东西。</span>')
      + '</div>';
    if (s.souvenirsGiven.length) {
      h += '<div class="aw-card"><div class="nw-sec">已经放下的纪念品</div>' + s.souvenirsGiven.map(function (g) {
        return '<div class="nw-line">' + esc(g.name) + ' · 在' + esc(g.place) + '放下 · ' + esc(g.at) + '</div>';
      }).join('') + '</div>';
    }
    return h;
  }
  if (name === 'buried') {
    if (!s.buried.length) return h + '<div class="aw-empty">还没埋过东西。</div>';
    h += '<div class="aw-card">' + s.buried.map(function (b) {
      return '<div class="nw-line">「' + esc(b.text) + '」<br><span class="nw-meta">' + esc(b.place) + ' · ' + esc(b.at) + ' · 坐标' + esc(fmtCoord(b.lat, b.lon)) + '</span></div>';
    }).join('') + '</div>';
    return h;
  }
  if (name === 'about') {
    h += '<div class="aw-card"><b>关于 / 来源</b><br><span class="nw-about">'
      + esc(ORIGIN) + '<br>' + esc(ADAPT) + '<br>'
      + '许可证：CC BY-NC 4.0（署名，非商业性使用）。<br>'
      + '本页是本地适配层重写：开门、走路、在场报告、手账、标记、明信片、纪念品、世界迷雾，全部在手机本地跑。<br>'
      + '天气：Open-Meteo（免费，无 key）。电台：Radio-Browser（免费，无 key）。地名：Nominatim（免费，无 key）。问地方：维基百科摘要。<br>'
      + '没网或接口失败时，走离线兜底并明确标注：气候区估算、离线电台清单、本地落点池。不编假天气、假电台、假地点。<br>'
      + '离线无海岸线数据，走路不会被水挡住；贴近水边只写体感。海拔为离线估算。<br>'
      + 'MCP / Python 服务：未接。window.NowhereMCP 里标了哪些是本地实现，哪些需服务端。<br>'
      + '写作风格：短句，第二人称现在时，体感优先，时间在流。</span></div>';
    return h;
  }
  return h + '<div class="aw-empty">找不到这一页。</div>';
}
function rerender(view) { openOverlay('nowhere', view || 'home'); }
function showResult(res, view) {
  lastReport = res && res.text ? res.text : '';
  if (res && res.data && res.data.error === 'no_journey') { toast('还没开门'); rerender('home'); return; }
  rerender(view || 'report');
}
function handleAct(act, id, btn, ov) {
  ensureNwStyle();
  var done = function (res, view) { showResult(res, view); };
  if (act === 'nw-open' || act === 'nw-home') { lastReport = ''; rerender('home'); return; }
  if (act === 'nw-back-travel') { openOverlay('travel'); return; }
  if (act === 'nw-where') { whereAmI().then(function (r) { done(r, 'report'); }); return; }
  if (act === 'nw-journal') { rerender('journal'); return; }
  if (act === 'nw-notebook') { rerender('notebook'); return; }
  if (act === 'nw-notebook-book') { rerender('notebook:' + id); return; }
  if (act === 'nw-marks') { rerender('marks'); return; }
  if (act === 'nw-postcards') { rerender('postcards'); return; }
  if (act === 'nw-journeys') { rerender('journeys'); return; }
  if (act === 'nw-atlas') { rerender('atlas'); return; }
  if (act === 'nw-quotes') { rerender('quotes'); return; }
  if (act === 'nw-souvenir') { rerender('souvenir'); return; }
  if (act === 'nw-buried') { rerender('buried'); return; }
  if (act === 'nw-about') { rerender('about'); return; }
  if (act === 'nw-door-random') { openDoor(null, {}).then(function (r) { done(r, 'report'); }); return; }
  if (act === 'nw-door-named') { var nm = val('nw-place'); if (!nm.replace(/\s+/g, '')) { toast('先写一个地名，或点随机开门'); return; } openDoor(nm, {}).then(function (r) { done(r, 'report'); }); return; }
  if (act === 'nw-door-blind') { openDoor(null, { blind: true }).then(function (r) { done(r, 'report'); }); return; }
  if (act === 'nw-door-key') { var k = val('nw-key'); if (!k.replace(/\s+/g, '')) { toast('先写一个门牌号'); return; } openDoor(null, { key: k }).then(function (r) { done(r, 'report'); }); return; }
  if (act === 'nw-walk') { walk(id || 'N').then(function (r) { done(r, 'report'); }); return; }
  if (act === 'nw-walk-alone') {
    var ctx = needJourney();
    if (!ctx.j) { toast('还没开门'); return; }
    ctx.j.alone = true; ctx.j.person = null; save(ctx.s);
    lastReport = '你决定一个人走。\n这段路不见人。';
    rerender('report'); return;
  }
  if (act === 'nw-drift') { drift().then(function (r) { done(r, 'report'); }); return; }
  if (act === 'nw-walkto') { var w = val('nw-walkto'); if (!w.replace(/\s+/g, '')) { toast('先写一个地方'); return; } walkTo(w).then(function (r) { done(r, 'report'); }); return; }
  if (act === 'nw-look') { look(id || '前').then(function (r) { done(r, 'report'); }); return; }
  if (act === 'nw-lookaround') { lookAround().then(function (r) { done(r, 'report'); }); return; }
  if (act === 'nw-listen') { listen().then(function (r) { done(r, 'report'); }); return; }
  if (act === 'nw-continue') { continueJourney().then(function (r) { done(r, 'report'); }); return; }
  if (act === 'nw-ask') { var q = val('nw-ask'); ask(q).then(function (r) { done(r, 'report'); }); return; }
  if (act === 'nw-wait') { waitHours(id || '1').then(function (r) { done(r, 'report'); }); return; }
  if (act === 'nw-say') { say(val('nw-say')).then(function (r) { done(r, 'quotes'); }); return; }
  if (act === 'nw-talk') { talk(val('nw-talk')).then(function (r) { done(r, 'report'); }); return; }
  if (act === 'nw-mark') { mark(val('nw-mark-name'), val('nw-mark-note')).then(function (r) { done(r, 'marks'); }); return; }
  if (act === 'nw-mark-go') { goMark(id).then(function (r) { done(r, 'report'); }); return; }
  if (act === 'nw-postcard-send') { sendPostcard(val('nw-pc-text')).then(function (r) { done(r, 'postcards'); }); return; }
  if (act === 'nw-souvenir-give') { giveSouvenir().then(function (r) { done(r, 'souvenir'); }); return; }
  if (act === 'nw-bury') { bury(val('nw-bury-text')).then(function (r) { done(r, 'buried'); }); return; }
  if (act === 'nw-guess') { guess(val('nw-guess')).then(function (r) { done(r, 'report'); }); return; }
  if (act === 'nw-reveal') { reveal().then(function (r) { done(r, 'report'); }); return; }
  if (act === 'nw-errand-take') { takeErrand().then(function (r) { done(r, 'report'); }); return; }
  if (act === 'nw-deliver') { deliver().then(function (r) { done(r, 'report'); }); return; }
  if (act === 'nw-switch') { switchJourney(id).then(function (r) { done(r, 'home'); }); return; }
  if (act === 'nw-note-add') {
    var s = load(); var j = activeJourney(s);
    var t = val('nw-note-text').replace(/^\s+|\s+$/g, '');
    if (!t) { toast('先写一句'); return; }
    notebookAdd(s, id, t, j ? j.place : '');
    save(s); rerender('notebook:' + id); return;
  }
  if (act === 'nw-export') {
    var out = document.getElementById('nw-export-out');
    var jl = exportJSONL();
    if (!jl) { if (out) out.textContent = '暂无行程可导出'; toast('暂无行程可导出'); return; }
    try {
      var blob = new Blob([jl], { type: 'application/x-ndjson;charset=utf-8' });
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob);
      var d0 = new Date(); a.download = '乌有乡行程-' + d0.getFullYear() + '-' + pad2(d0.getMonth() + 1) + '-' + pad2(d0.getDate()) + '.jsonl';
      document.body.appendChild(a); a.click();
      setTimeout(function () { try { URL.revokeObjectURL(a.href); } catch (e) {} if (a.parentNode) a.parentNode.removeChild(a); }, 800);
      if (out) out.textContent = '已导出 ' + jl.split('\n').length + ' 行，文件已下载';
      toast('已导出，文件已下载');
    } catch (e) {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(jl); if (out) out.textContent = '下载失败，已复制到剪贴板'; toast('下载失败，已复制到剪贴板'); }
        else { if (out) out.textContent = '导出失败：浏览器不支持下载'; toast('导出失败'); }
      } catch (e2) { if (out) out.textContent = '导出失败'; toast('导出失败'); }
    }
    return;
  }
}

/* ── 微信入口（js/00 sendMsg 接管 + 号面板入口；只读写 cike_nowhere_v1，
   不另起键；回复进微信会话，写回同一份旅程；模拟人生只读同一份数据） ──
   约定：tryWxCommand(text, sess) 在不是乌有乡指令时同步返回 false，
   js/00 照旧走模型/模板；在是时返回 Promise，解析成回复数组
   [{kind:'text', text, plain, html} | {kind:'location', title, address, lat, lng, note}]，
   js/00 按数组顺序推进会话消息。微信气泡不保留换行，文本先 esc 再把
   换行转 <br>。容易撞日常聊天的问句（你在哪 / 问地方 / 猜地名）只在
   旅程进行中才接，没开门时一律让给正常聊天。 */
function wxHtml(text) { return esc(text).replace(/\n/g, '<br>'); }
function wxHasJourney() { var s = load(); return !!activeJourney(s); }
function helpText() {
  var s = load(); var j = activeJourney(s);
  if (!j) {
    return '还没开门。\n跟我说：开门。\n或者：开门去北京。\n或者：盲开。\n开门后，跟我说：往北走。\n也可以说：听听收音机。\n想寄明信片，跟我说：寄明信片：写一句话。\n模拟人生里有我的手记。';
  }
  var c = simClock(j);
  var placeName = (j.blind && j.blindPlace) ? '一个没有名字的地方' : j.place;
  return '你在' + placeName + '，' + c.label + '。\n跟我说：往北走。\n或者：往南走、往东走、往西走。\n也可以说：听听收音机。\n想寄明信片，跟我说：寄明信片：写一句话。\n问一句：我在哪。\n模拟人生里有我的手记。';
}
function parseWxCommand(raw) {
  var t = String(raw || '').replace(/^\s+|\s+$/g, '').replace(/\s+/g, ' ');
  if (!t) return null;
  var m;
  var DIRS = { '北': 'N', '南': 'S', '东': 'E', '西': 'W' };
  if (/^(乌有乡|乌有乡怎么玩|怎么玩乌有乡|玩法|乌有乡玩法)$/.test(t)) return { kind: 'help' };
  if (/^开门$/.test(t)) return { kind: 'open' };
  if ((m = /^开门去(.+)$/.exec(t))) return { kind: 'open', to: m[1] };
  if (/^盲开$/.test(t)) return { kind: 'open', blind: true };
  if ((m = /^门牌(.+)开门$/.exec(t))) return { kind: 'open', key: m[1] };
  if ((m = /^往([北南东西])走(\d+)公里$/.exec(t))) return { kind: 'walk', dir: DIRS[m[1]], km: parseInt(m[2], 10) };
  if ((m = /^往([北南东西])走$/.exec(t))) return { kind: 'walk', dir: DIRS[m[1]] };
  if (/^往山上走$/.test(t)) return { kind: 'walk', dir: 'up' };
  if (/^往海边走$/.test(t)) return { kind: 'walk', dir: 'sea' };
  if (/^一个人走$/.test(t)) return { kind: 'alone' };
  if ((m = /^走到(.+)$/.exec(t))) return { kind: 'walkTo', place: m[1] };
  if (/^漂流$/.test(t)) return { kind: 'drift' };
  if (/^继续旅程$/.test(t) || /^继续走$/.test(t)) return { kind: 'continue' };
  if (/^向前看$/.test(t)) return { kind: 'look', dir: '前' };
  if (/^向左看$/.test(t)) return { kind: 'look', dir: '左' };
  if (/^向右看$/.test(t)) return { kind: 'look', dir: '右' };
  if (/^向后看$/.test(t)) return { kind: 'look', dir: '后' };
  if (/^(环顾四周|环顾|看看周围)$/.test(t)) return { kind: 'lookAround' };
  if (/^(听听收音机|听电台|打开收音机)$/.test(t)) return { kind: 'listen' };
  if (/^(等半小时|等半个小时)$/.test(t)) return { kind: 'wait', hours: 0.5 };
  if ((m = /^等(\d+(?:\.\d+)?)小时$/.exec(t))) return { kind: 'wait', hours: parseFloat(m[1]) };
  if ((m = /^说[:：](.+)$/.exec(t))) return { kind: 'say', text: m[1] };
  if (/^搭话$/.test(t)) return { kind: 'talk', question: '' };
  if ((m = /^搭话[:：](.+)$/.exec(t))) return { kind: 'talk', question: m[1] };
  if ((m = /^标记这里叫(.+)$/.exec(t))) return { kind: 'mark', name: m[1] };
  if ((m = /^标记[:：](.+)$/.exec(t))) return { kind: 'mark', name: m[1] };
  if ((m = /^寄明信片[:：](.+)$/.exec(t))) return { kind: 'postcard', text: m[1] };
  if ((m = /^寄一张明信片[:：](.+)$/.exec(t))) return { kind: 'postcard', text: m[1] };
  if ((m = /^埋[:：](.+)$/.exec(t))) return { kind: 'bury', text: m[1] };
  if (/^接一封信$/.test(t) || /^接信$/.test(t)) return { kind: 'errand' };
  if (/^送信$/.test(t)) return { kind: 'deliver' };
  if (/^(看手账|手账)$/.test(t)) return { kind: 'notebook' };
  if (/^(看明信片|明信片)$/.test(t)) return { kind: 'postcards' };
  if (/^(看时间线|时间线)$/.test(t)) return { kind: 'journal' };
  if (/^世界迷雾$/.test(t)) return { kind: 'atlas' };
  if (/^(看纪念品|纪念品)$/.test(t)) return { kind: 'souvenir' };
  if (/^(看原话|原话)$/.test(t)) return { kind: 'quotes' };
  if (/^揭晓$/.test(t) || /^认输$/.test(t)) { var _jb = wxHasJourney() ? activeJourney(load()) : null; if (!_jb || !_jb.blind) return null; return { kind: 'reveal' }; }
  if ((m = /^猜(.+)$/.exec(t))) { var _jg = wxHasJourney() ? activeJourney(load()) : null; if (!_jg || !_jg.blind) return null; return { kind: 'guess', name: m[1] }; }
  /* 容易撞日常聊天的问句：只在旅程进行中接，且排除问人/问事的口头禅。 */
  if ((m = /^问([^你我问一下].+)$/.exec(t))) { if (!wxHasJourney()) return null; return { kind: 'ask', topic: m[1] }; }
  if (/^(我在哪|你在哪|你现在在哪)$/.test(t)) { if (!wxHasJourney()) return null; return { kind: 'where' }; }
  return null;
}
function wxSummary(kind) {
  var s = load(); var j = activeJourney(s);
  if (!j) return '还没开门。先开一扇门。';
  if (kind === 'notebook') {
    var nb = s.notebook;
    var lines = ['手账：植物' + nb.plants.length + '条，动物' + nb.animals.length + '条。',
      '电台' + nb.radio.length + '条，人物' + nb.people.length + '条，水文' + nb.water.length + '条。'];
    var last = null;
    ['plants', 'animals', 'radio', 'people'].forEach(function (b) { if (!last && nb[b].length) last = nb[b][0]; });
    if (last) { var lt = String(last.text || '').slice(0, 12); lines.push('最近一笔：' + lt + (String(last.text || '').length > 12 ? '…' : '')); }
    return lines.join('\n');
  }
  if (kind === 'postcards') {
    var pcs = [];
    s.journeys.forEach(function (jj) { (jj.postcards || []).forEach(function (p) { pcs.push(p); }); });
    if (!pcs.length) return '还没有明信片。\n写一句话，从这里寄出去。';
    var p0 = pcs[0];
    var pt = String(p0.text || '').slice(0, 12);
    return '明信片共' + pcs.length + '张。\n最近一张：「' + pt + (String(p0.text || '').length > 12 ? '…' : '') + '」';
  }
  if (kind === 'journal') {
    var log = (j.log || []).slice(-3);
    if (!log.length) return '这段旅程还没有时间线。\n走一步，就记一步。';
    var out = ['时间线最近三条。'];
    log.forEach(function (e) {
      var first = String(e.text || '').split(/[。！？]/)[0];
      if (first.length > 10) first = first.slice(0, 10) + '…';
      out.push((e.clock || '') + ' ' + first + '。');
    });
    return out.join('\n');
  }
  if (kind === 'atlas') {
    var keys = Object.keys(s.atlas);
    if (!keys.length) return '世界还是雾。\n开一扇门，点亮一块地方。';
    return '世界迷雾：去过' + keys.length + '个网格。\n最近点亮：' + s.atlas[keys[keys.length - 1]] + '。';
  }
  if (kind === 'souvenir') {
    if (j.souvenir) return '身上带着' + j.souvenir.name + '。\n在' + j.souvenir.from + '捡到。';
    return '身上没有纪念品。\n走走看，地上会有东西。';
  }
  if (kind === 'quotes') {
    var qs = j.quotes || [];
    if (!qs.length) return '这段旅程还没说过话。';
    var q0 = qs[qs.length - 1];
    var qt = String(q0.text || '').slice(0, 12);
    return '原话共' + qs.length + '句。\n最近一句：「' + qt + (String(q0.text || '').length > 12 ? '…' : '') + '」';
  }
  return '还没开门。先开一扇门。';
}
function runWxCommand(cmd) {
  var toReply = function (res) {
    var t = (res && res.text) ? res.text : '';
    return { kind: 'text', text: t, plain: t, html: wxHtml(t) };
  };
  if (cmd.kind === 'help') return Promise.resolve([toReply({ text: helpText() })]);
  if (cmd.kind === 'open') return openDoor(cmd.to || null, { blind: !!cmd.blind, key: cmd.key }).then(function (res) { return [toReply(res)]; });
  if (cmd.kind === 'walk') return walk(cmd.dir, cmd.km || 2).then(function (res) { return [toReply(res)]; });
  if (cmd.kind === 'alone') {
    var c = needJourney();
    if (!c.j) return Promise.resolve([toReply({ text: '还没开门。先开一扇门。' })]);
    c.j.alone = true; c.j.person = null; save(c.s);
    return Promise.resolve([toReply({ text: '你决定一个人走。\n这段路不见人。' })]);
  }
  if (cmd.kind === 'walkTo') return walkTo(cmd.place).then(function (res) { return [toReply(res)]; });
  if (cmd.kind === 'drift') return drift().then(function (res) { return [toReply(res)]; });
  if (cmd.kind === 'where') return whereAmI().then(function (res) { return [toReply(res)]; });
  if (cmd.kind === 'continue') return continueJourney().then(function (res) { return [toReply(res)]; });
  if (cmd.kind === 'look') return look(cmd.dir || '前').then(function (res) { return [toReply(res)]; });
  if (cmd.kind === 'lookAround') return lookAround().then(function (res) { return [toReply(res)]; });
  if (cmd.kind === 'listen') return listen().then(function (res) { return [toReply(res)]; });
  if (cmd.kind === 'ask') return ask(cmd.topic).then(function (res) { return [toReply(res)]; });
  if (cmd.kind === 'wait') return waitHours(cmd.hours || 1).then(function (res) { return [toReply(res)]; });
  if (cmd.kind === 'say') return say(cmd.text).then(function (res) { return [toReply(res)]; });
  if (cmd.kind === 'talk') return talk(cmd.question || '').then(function (res) { return [toReply(res)]; });
  if (cmd.kind === 'mark') return mark(cmd.name, '').then(function (res) { return [toReply(res)]; });
  if (cmd.kind === 'postcard') return sendPostcard(cmd.text).then(function (res) {
    var out = [toReply(res)];
    var pc = res.data && res.data.postcard;
    if (pc && pc.lat != null && pc.lon != null && !pc.blind) {
      out.push({ kind: 'location', title: pc.place, address: pc.stamp, lat: pc.lat, lng: pc.lon, note: pc.text });
    }
    return out;
  });
  if (cmd.kind === 'bury') return bury(cmd.text).then(function (res) { return [toReply(res)]; });
  if (cmd.kind === 'errand') return takeErrand().then(function (res) { return [toReply(res)]; });
  if (cmd.kind === 'deliver') return deliver().then(function (res) { return [toReply(res)]; });
  if (cmd.kind === 'guess') return guess(cmd.name).then(function (res) { return [toReply(res)]; });
  if (cmd.kind === 'reveal') return reveal().then(function (res) { return [toReply(res)]; });
  if (cmd.kind === 'notebook' || cmd.kind === 'postcards' || cmd.kind === 'journal' || cmd.kind === 'atlas' || cmd.kind === 'souvenir' || cmd.kind === 'quotes') {
    return Promise.resolve([toReply({ text: wxSummary(cmd.kind) })]);
  }
  return Promise.resolve([toReply({ text: helpText() })]);
}
function tryWxCommand(text, sess) {
  try {
    if (!sess || sess.isGroup) return false;
    if (sess.name === '小助手') return false;
  } catch (e) { return false; }
  var cmd = null;
  try { cmd = parseWxCommand(text); } catch (e) { cmd = null; }
  if (!cmd) return false;
  return runWxCommand(cmd);
}
/* 号面板“乌有乡”入口：用户点一下，char 在当前单聊里发一条玩法说明
   （按当前旅程现算，不是写死的假消息；群聊里不发，只 toast 一句）。 */
function wxEntry() {
  try {
    var store = null;
    try { store = (typeof AppRegistry !== 'undefined' && AppRegistry['wechat']) ? AppRegistry['wechat'].wxStore : null; } catch (e) {}
    if (!store) return false;
    var sess = null;
    try { sess = (store.sessions || []).find(function (s) { return s.id === store.currentChatId; }); } catch (e) {}
    if (!sess) return false;
    if (sess.isGroup) { toast('群聊里玩不了乌有乡，跟他单独聊。'); return false; }
    if (sess.name === '小助手') { toast('乌有乡在主角的聊天里玩。'); return false; }
    var text = helpText();
    sess.messages.push({ id: 'm_nw_entry_' + Date.now(), sender: sess.name, type: 'text', content: wxHtml(text), time: '刚刚' });
    sess.preview = text.split('\n')[0];
    sess.lastTime = '刚刚';
    if (!sess.memory) sess.memory = [];
    sess.memory.push({ role: sess.name, text: text, time: Date.now() });
    if (sess.memory.length > 24) sess.memory.shift();
    try { if (typeof MemoryCore !== 'undefined') MemoryCore.onCharReply(sess.name, text); } catch (e) {}
    try { if (window.WeChatAppEngine && WeChatAppEngine.renderUpdates) WeChatAppEngine.renderUpdates(); } catch (e) {}
    setTimeout(function () { try { var b = document.getElementById('wx-msg-stream-container'); if (b) b.scrollTop = b.scrollHeight; } catch (e) {} }, 20);
    return true;
  } catch (e) { return false; }
}

/* ── 模拟人生手记（只读）：同一份 cike_nowhere_v1，写成 char 的第一人称
   感受。日志原文是第二人称（“你往北走”），这里只转叙述句的主语，
   「」里的原话不动；盲门地名一律不写。没有操作按钮。 ── */
function firstPersonLine(seg, kind) {
  var s = String(seg || '');
  s = s.replace(/^开门，落在/, '我推开一扇门，落在');
  s = s.replace(/^继续旅程。?/, '我回到路上。');
  s = s.replace(/^说了一句话。?/, '我说了一句话。');
  s = s.replace(/^问([^，。]+)，离线没有这条知识/, '我问起$1，离线没有这条知识');
  s = s.replace(/^问([^，。]+)。?/, '我问起$1。');
  s = s.replace(/^标记这里叫(.+?)。?$/, '我把这里记下来，叫它$1。');
  s = s.replace(/^回到标记/, '我回到标记');
  s = s.replace(/^走到/, '我走到');
  s = s.replace(/^听电台：/, '我听电台：');
  s = s.replace(/^等了/, '我等了');
  s = s.replace(/^寄了一张明信片/, '我寄了一张明信片');
  s = s.replace(/^埋了一件东西/, '我埋了一件东西');
  s = s.replace(/^放下/, '我放下');
  s = s.replace(/^朝/, '我朝');
  s = s.replace(/^环顾/, '我环顾');
  s = s.replace(/^漂流卡：/, '我抽了一张漂流卡。');
  s = s.replace(/^和(.+?)搭话。?$/, '我和$1搭了话。');
  s = s.replace(/(^|[。！？；，\n])你/g, '$1我');
  return s;
}
function toFirstPerson(text, kind) {
  var t = String(text || '');
  if (kind === 'ask') {
    /* 问地方的日志只有第一句是感受，维基百科摘要原文不在日志里，也不展开。 */
    return firstPersonLine(t.split('\n')[0] || '', kind);
  }
  var parts = t.split(/(「[^」]*」)/g);
  for (var i = 0; i < parts.length; i++) {
    if (parts[i].charAt(0) === '「') continue;
    parts[i] = firstPersonLine(parts[i], kind);
  }
  return parts.join('');
}
function bodyFeelings(j) {
  var lines = [];
  var c = simClock(j);
  var placeName = (j.blind && j.blindPlace) ? '一个没有名字的地方' : j.place;
  lines.push('我在' + placeName + '，' + c.label + '。');
  lines.push('脚下是' + j.surface + '地。');
  if (j.weather) {
    lines.push('空气' + Math.round(j.weather.temp_c) + '度，体感' + Math.round(j.weather.feels_c) + '度。');
    lines.push('风' + (j.weather.wind_ms != null ? j.weather.wind_ms : '—') + '米每秒。');
    lines.push('天' + (j.weather.text || '') + '。');
  } else lines.push('天气还没问到。');
  var cold = j.body.cold || 0, hunger = j.body.hunger || 0, fatigue = j.body.fatigue || 0;
  if (cold >= 6) lines.push('有点冷。');
  else if (cold >= 3) lines.push('风吹过来，有点凉。');
  else lines.push('不冷。');
  if (hunger >= 6) lines.push('肚子饿了。');
  else if (hunger >= 3) lines.push('有点饿。');
  else lines.push('还不饿。');
  if (fatigue >= 6) lines.push('腿酸了。');
  else if (fatigue >= 3) lines.push('脚步有点沉。');
  else lines.push('腿脚还轻。');
  if (j.body.wet) lines.push('衣服湿了，贴在身上。');
  if (j.radio) { var rn = String(j.radio.name || ''); if (rn.length > 20) rn = rn.slice(0, 19) + '…'; lines.push('收音机里有声音。'); lines.push(rn); }
  if (j.souvenir) lines.push('身上带着' + j.souvenir.name + '。');
  if (j.errand) lines.push('手里有一封信，去' + j.errand.to + '。');
  if (j.person) lines.push('刚才遇见' + j.person.name + '。');
  return lines.join('\n');
}
function trimDiaryLine(x) {
  /* 手记只做展示层截句：单句去标点后超 20 字就截到 19 字 + …，日志原文不动。 */
  var parts = String(x || '').split(/([。！？])/);
  var out = '';
  for (var i = 0; i < parts.length; i += 2) {
    var sent = parts[i] || '';
    var punct = parts[i + 1] || '';
    var stripped = sent.replace(/[,，；：、\s]/g, '');
    if (stripped.length > 20) sent = sent.slice(0, 19).replace(/[（\(\[【、，：；\s]+$/, '') + '…';
    out += sent + punct;
  }
  return out;
}
function feelingsHTML() {
  ensureNwStyle();
  var s = load();
  var j = activeJourney(s);
  var back = '<button class="aw-ov-back" type="button" data-aw-act="back" aria-label="返回">‹</button>';
  var h = back + '<div class="aw-ov-title">乌有乡 · 他的手记</div>';
  h += '<div class="nw-about">只读手记。想带他继续走，去微信里跟他说。' + esc(ORIGIN) + ' · ' + esc(ADAPT) + '</div>';
  if (!j) {
    h += '<div class="aw-card"><div class="nw-report">他还没开过乌有乡的门。\n去微信里跟他说一声：开门。</div></div>';
    return h;
  }
  var maskBlind = function (x) {
    if (j.blind && j.blindPlace) return String(x || '').split(j.blindPlace).join('那个地方');
    return String(x || '');
  };
  h += '<div class="aw-card"><div class="nw-sec">现在</div><div class="nw-report">' + esc(bodyFeelings(j)) + '</div></div>';
  var logs = (j.log || []).slice().reverse();
  h += '<div class="aw-card"><div class="nw-sec">手记</div>' + (logs.length ? logs.map(function (e) {
    return '<div class="nw-line"><b>' + esc(e.clock || '') + '</b><br>' + esc(trimDiaryLine(maskBlind(toFirstPerson(e.text, e.kind)))) + '</div>';
  }).join('') : '<div class="aw-empty">这段旅程还没有手记。走一步，就记一步。</div>') + '</div>';
  var pcs = j.postcards || [];
  h += '<div class="aw-card"><div class="nw-sec">他寄出的明信片 · ' + pcs.length + ' 张</div>' + (pcs.length ? pcs.map(function (p) {
    return '<div class="nw-line">「' + esc(p.text) + '」<br><span class="nw-meta">' + esc(p.blind ? '盲门寄出 · 地名未揭晓' : p.stamp) + ' · ' + esc(p.at) + '</span></div>';
  }).join('') : '<div class="aw-empty">他还没寄过明信片。</div>') + '</div>';
  var qs = j.quotes || [];
  h += '<div class="aw-card"><div class="nw-sec">他说过的话 · ' + qs.length + ' 句</div>' + (qs.length ? qs.map(function (q) {
    return '<div class="nw-line">「' + esc(q.text) + '」<br><span class="nw-meta">' + esc(j.blind && j.blindPlace ? '一个没有名字的地方' : q.place) + ' · ' + esc(q.at) + '</span></div>';
  }).join('') : '<div class="aw-empty">这段旅程他还没说过话。</div>') + '</div>';
  h += '<div class="aw-card"><div class="nw-sec">纪念品</div><div class="nw-line">' + (j.souvenir ? ('身上带着：<b>' + esc(j.souvenir.name) + '</b> · 在' + esc(maskBlind(j.souvenir.from)) + '捡到') : '身上没有纪念品。') + '</div>'
    + ((s.souvenirsGiven || []).length ? '<div class="nw-sec">已经放下的纪念品</div>' + s.souvenirsGiven.map(function (g) {
      return '<div class="nw-line">' + esc(g.name) + ' · 在' + esc(maskBlind(g.place)) + '放下 · ' + esc(g.at) + '</div>';
    }).join('') : '') + '</div>';
  return h;
}

/* ── MCP 接口（干净接口，不假装已接 Python 服务） ── */
var MCP_TOOLS = {
  open_door: { status: '本地实现', run: function (a) { return openDoor(a && a.to, { blind: !!(a && a.blind), key: a && a.key }); } },
  walk: { status: '本地实现', run: function (a) { return walk((a && a.direction) || 'N', a && a.distance_km); } },
  walk_to: { status: '本地实现', run: function (a) { return walkTo(a && a.place); } },
  walk_alone: { status: '本地实现', run: function () { var c = needJourney(); if (!c.j) return Promise.resolve({ text: '还没开门。', data: { error: 'no_journey' } }); c.j.alone = true; c.j.person = null; save(c.s); return Promise.resolve({ text: '你决定一个人走。', data: {} }); } },
  drift: { status: '本地实现', run: drift },
  where_am_i: { status: '本地实现', run: whereAmI },
  continue_journey: { status: '本地实现', run: continueJourney },
  look: { status: '本地实现', run: function (a) { return look((a && a.direction) || '前'); } },
  look_around: { status: '本地实现', run: lookAround },
  listen: { status: '本地实现', run: listen },
  ask: { status: '本地实现', run: function (a) { return ask(a && a.topic); } },
  journeys_list: { status: '本地实现', run: function () { var s = load(); return Promise.resolve({ text: '旅程共' + s.journeys.length + '段。', data: { journeys: s.journeys.map(function (x) { return { id: x.id, place: x.place, steps: x.steps || 0 }; }) } }); } },
  switch_journey: { status: '本地实现', run: function (a) { return switchJourney(a && a.id); } },
  atlas: { status: '本地实现', run: function () { var s = load(); return Promise.resolve({ text: '去过' + Object.keys(s.atlas).length + '个网格。', data: { atlas: s.atlas } }); } },
  say: { status: '本地实现', run: function (a) { return say(a && a.text); } },
  quotes: { status: '本地实现', run: function () { var c = needJourney(); var q = c.j ? (c.j.quotes || []) : []; return Promise.resolve({ text: '原话共' + q.length + '句。', data: { quotes: q } }); } },
  talk: { status: '本地实现', run: function (a) { return talk(a && a.question); } },
  journal: { status: '本地实现', run: function () { var c = needJourney(); var l = c.j ? (c.j.log || []) : []; return Promise.resolve({ text: '时间线共' + l.length + '条。', data: { log: l } }); } },
  notebook: { status: '本地实现', run: function () { var s = load(); return Promise.resolve({ text: '手账五册。', data: { notebook: s.notebook } }); } },
  mark: { status: '本地实现', run: function (a) { return mark(a && a.name, a && a.note); } },
  marks: { status: '本地实现', run: function () { var s = load(); return Promise.resolve({ text: '标记共' + s.marks.length + '个。', data: { marks: s.marks } }); } },
  send_postcard: { status: '本地实现', run: function (a) { return sendPostcard(a && a.text); } },
  postcards: { status: '本地实现', run: function () { var s = load(); var pcs = []; s.journeys.forEach(function (jj) { (jj.postcards || []).forEach(function (p) { pcs.push(p); }); }); return Promise.resolve({ text: '明信片共' + pcs.length + '张。', data: { postcards: pcs } }); } },
  souvenir: { status: '本地实现', run: function () { var c = needJourney(); return Promise.resolve({ text: c.j && c.j.souvenir ? ('身上带着' + c.j.souvenir.name + '。') : '身上没有纪念品。', data: { souvenir: c.j ? c.j.souvenir : null } }); } },
  give_souvenir: { status: '本地实现', run: giveSouvenir },
  bury: { status: '本地实现', run: function (a) { return bury(a && a.note); } },
  deliver: { status: '本地实现', run: deliver },
  wait: { status: '本地实现', run: function (a) { return waitHours(a && a.hours); } },
  guess: { status: '本地实现', run: function (a) { return guess(a && a.name); } },
  reveal: { status: '本地实现', run: reveal }
};
window.NowhereMCP = {
  server: { connected: false, note: '需 Python 服务 nowhere.server（MCP），当前不可用；以下工具为本地重实现，不假装已接。' },
  tools: MCP_TOOLS,
  origin: ORIGIN,
  adapt: ADAPT
};
window.NowhereTravel = {
  MARK: MARK, NW_KEY: NW_KEY, ORIGIN: ORIGIN, ADAPT: ADAPT,
  PLACES: PLACES, RADIO_OFFLINE: RADIO_OFFLINE,
  load: load, save: save, activeJourney: activeJourney,
  openDoor: openDoor, walk: walk, walkTo: walkTo, drift: drift, whereAmI: whereAmI,
  continueJourney: continueJourney, look: look, lookAround: lookAround, listen: listen,
  ask: ask, waitHours: waitHours, say: say, talk: talk, mark: mark, goMark: goMark,
  sendPostcard: sendPostcard, giveSouvenir: giveSouvenir, bury: bury,
  guess: guess, reveal: reveal, takeErrand: takeErrand, deliver: deliver,
  switchJourney: switchJourney, exportJSONL: exportJSONL,
  getWeather: getWeather, getRadio: getRadio, geocode: geocode, askWiki: askWiki,
  reportText: reportText, styleOK: styleOK, shortSentences: shortSentences,
  notebookAdd: notebookAdd, pageHTML: pageHTML, handleAct: handleAct,
  parseWxCommand: parseWxCommand, tryWxCommand: tryWxCommand, wxEntry: wxEntry,
  helpText: helpText, wxSummary: wxSummary, wxHtml: wxHtml,
  toFirstPerson: toFirstPerson, bodyFeelings: bodyFeelings, feelingsHTML: feelingsHTML
};
})();
