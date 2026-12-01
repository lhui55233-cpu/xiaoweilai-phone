/* GROUP-FIX11 → GROUP-PIANO 别名垫片（2026-12-01 钢琴八音盒替换）。
   银灰余音 <audio> + 网易云外链播放器已整段删除：三个外链全是 302→404 死链，
   封面外链、MediaElementSource、seek 进度全部随它走。
   唯一播放实现现在是 js/85-group-piano.js 的 window.GroupPiano（WebAudio 合成
   钢琴音 + 3D 八音盒）。本文件只留一行别名，让所有旧调用方不用改代码：
   音乐 app（js/07 renderBody/bindBody）、桌面音乐小组件（js/03 musicState）、
   灵动岛开关（js/00 toggle/stop）读的都是 GroupFIX11.getState / toggle / stop /
   playCustom / bind / setTracks / resetTracks / select / next / prev / pause，
   这些在 GroupPiano 上同名同形；持久化键 phone_music_echo_v1 与形状也不变，
   已存的三首旧歌名第一次读到就换成新曲名（见 js/85 readState）。
   注意加载顺序：index.html 里 js/85 必须在 js/59 之前；js/85 未加载时这里
   什么也不做（不抛错，音乐 app 的 renderBody 会显示模块未加载）。 */
(function () {
'use strict';
if (window.GroupPiano) window.GroupFIX11 = window.GroupPiano;
})();
