# 小未来手机现状与 GitHub 调研

## 现有功能与存档

以本轮基线 `9e629ab` 为准，核对了入口的脚本顺序、桌面和应用注册、实际 Chromium 中的注册列表、存档读写和各扩展入口。旧键的历史清单见 [AppKeyAudit](appkey-audit-notes.md)。

| 功能 | 现有实现与数据 |
| --- | --- |
| 手机系统 | 锁屏、密码、主屏分页与图标编辑、壁纸/主题、灵动岛、状态栏、通知、控制中心、最近应用及返回；`phone_settings_v3`、`phone_ui_prefs_v1`、`sys_layout_v1`、`iconsystem_v1`、`desktop_widgets_v2` 等。开场有 XWIntro 与 `phone_boot_anim_v1`。 |
| 通讯与 AI | 微信私聊/群聊、会话、语音/通话、相册与动态、助手抽屉、论坛、微博、电话、短信；微信存于 `phone_wechat_store_v2`。模型走 GlobalAPI / PhoneModel（`global_api_config_v1`），含预设、模型覆盖和已有主动消息/模板通道。已有网关与归巢推送各有独立用途。 |
| 此刻与角色 | 立体书时间线、角色卡、日程、时间地图、内心与承诺、模拟人生、消息/动态、记忆与世界书、乙游家园、书信。日程用 `cike_char_day_v1`，时间地图与通知有本机触发器，AI 功能遵循已有设置。 |
| 拓麻歌子及宠物 | `catos` 已有喂食、玩耍、抚摸、改名、领养卡带、换装、商店和宠物立体书。桌宠、家、专注与拓麻歌子共用 `otome_home_v1.pet`，经 GroupW 读写。包含名字、种类、饱食、心情、精力、亲密、等级、经验、金币、装备和统一 `lastTick`；`phone_catos_v1` 已有合并逻辑。另有每皮肤名字、自定义抠图和 VRM 桌宠。现有屏幕房间用像素 Canvas；立体书和乙游家园已使用 Three.js。 |
| 旅行 | 此刻已有角色轮次旅行、明信片、目的地与旅行记忆；微信「乌有乡」已有文字探索、坐标、天气/电台和离线回退、手记与纪念品，使用 `cike_nowhere_v1` 和 `cike_nowhere_wx_v1`。两条旅行线都已有入口和存档。 |
| 其他应用 | 设置/美化、日历、习惯、备忘录、天气、阅读/共读、音乐、塔罗、单词、影院、剧本、番茄钟、文游；立体钢琴、藏物与日记集成在既有入口。 |
| 备份与部署 | Pages 根目录静态部署、相对资源路径。整屋备份与归巢备份各有范围及密钥过滤；日历、组件、音频与 VRM 含 `xiaoweilai` IndexedDB 资源。不同浏览器源间用整屋备份迁移。README 提及的历史 build/tests 路径不在当前 Git 树。 |

## GitHub 核对

核对了公开 README、仓库列表和可用的 LICENSE。下表只记录体验或架构思路，本轮场景、图形与实现均重新创作。

| 项目 | 许可证 | 可借鉴点 | 本轮选择 |
| --- | --- | --- | --- |
| [iPhone Simulator](https://github.com/chhavi-garg/iphone-simulator) | 未发现明确许可证 | 锁屏、可用应用和统一切换让浏览器呈现完整手机体验。 | 已有这些能力，保留主屏与返回结构；不用其界面或素材。 |
| [Eparto Virtual Phone](https://github.com/emrahcom/eparto-virtual-phone) | MIT | 通话入口、来电通知和短信放在同一浏览器载体内。 | 不采用。现有通讯功能足够，本轮没有运营商网关需求。 |
| [Project AIRI](https://github.com/moeru-ai/airi) | MIT | 自托管、网页及桌面并存，角色体验与模型提供者配置分离。 | 采用架构思路：本机生活结算独立运行，Mac 承担可选同步，继续使用现有模型接口。 |
| [PixelPal](https://github.com/chrislitality-svg/PixelPal) | MIT | 区分互动、闲置行为、天气反应和派遣，宠物会在用户离开时留下可见反馈。 | 采用可回看的闲置与派遣结果；暂缓派遣树和新的道具经济。 |
| [Neo Pet Lab](https://github.com/cconsta1/tamagotchi) | MIT | 3D 行为反馈、养护面板和离线成长形成循环。 | 采用完整循环和无需联网的成长；沿用已有宠物等级体系，新增清洁、饮水和散步。 |
| [PetThePup](https://github.com/TLodosDurak/PetThePup) | GitHub 未识别许可证 | 直接点角色的轻量抚摸交互。 | 采用手势思路，程序化创作模型和动作。 |
| [a small world](https://github.com/paulrobello/small-world) | MIT | 同一渲染器表现多个生态，地形、植被和天气共同传达地点。 | 采用共用渲染层和独立地标模型；固定旅行路线更适合护照收集。 |
| [小岛一直在这里](https://github.com/carpediemzzsssww-cpu/island-for-you) | MIT | 拖动、双指缩放，点建筑进入详情，用手账让地点留下纪念。 | 采用手势与地标交互的模式，制作世界景点与护照循环。 |
| [Japanese Floating Island Diorama](https://github.com/cesartevisual/threejs-japanese-floating-diorama) | 未发现明确许可证 | 剪影、水面、光影和少量粒子体现模型尺度与气氛。 | 采用视觉原则；避免在线资产与移动端重型后处理。 |
| [乌有乡](https://github.com/yuyixuanfu/nowhere) | CC BY-NC 4.0 | 真实世界地名结合身体感受与漫步。 | 既有适配继续使用原署名；独立实现八座新岛，避免引入新的非商业依赖。 |

## 本轮实施范围

- 一段短的原创开屏，镜头推入、光晕、星尘和标题登场。保留锁屏配置，支持跳过和减弱动效。
- 拓麻歌子默认进入可交互 3D 房间。猫、狗和既有兔子存档可显示，卡带、旧宠物的家和商店从房间内继续进入。共享属性在原宠物对象上只加字段，既有饱食、等级、金币和装备复用。
- 故宫、巴黎埃菲尔铁塔、京都伏见稻荷、圣托里尼、冰岛、马尔代夫、纽约和瑞士阿尔卑斯各做独立地形及地标。使用可点地标、天气与光照切换、印章、旅行留言和已有明信片通道，延续文字旅程。
- 本机归来收件与可计时的宠物散步。页面在前台时推进，休眠时在回来后按时间补算；采用既有角色日程，限制离线补算长度与通知密度。
- 设置中配置 Mac 地址与同步状态。先同步本轮生活存档中的共享宠物与旅行护照，再根据实际需要考虑其余资料。Pages 静态方式保留。新旧应用采用同一视觉基调，3D 场景按需加载。
