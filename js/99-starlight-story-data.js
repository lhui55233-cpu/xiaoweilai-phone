(() => {
  'use strict';
  const line = (speaker, text) => [speaker, text];
  const narration = text => line('', text);
  const gojo = text => line('五条悟', text);
  const me = text => line('你', text);
  const ch = (title, next, score = 0, flag = '') => ({ title, next, score, flag });

  const gojoRoute = {
    start: {
      chapter: 1, title: '失踪的第四声钟', look: 'rain',
      lines: [
        narration('高专旧天文台停用了一年。今晚六点，它的钟却在同一分钟里响了四次。你是最先听见多出来那一声的人，任务单却只写着「回收咒具」，连你的名字都被抄成了见习。'),
        narration('出发前，五条悟拿笔把那两个字划掉，把自己签在你旁边。到山门时，他从袋子里摸出一罐热红豆汤，塞在你握伞的手里。'),
        gojo('我买的时候它还烫。走慢点，喝完再上山。那几位要是催，让他们亲自来爬这段台阶。'),
        narration('按规定，两人进旧建筑前应先找退路。石阶上，一串湿鞋印在半途消失；女生宿舍窗边，也有人在朝你们挥手。')
      ],
      options: [ch('先确认宿舍里有没有人听见钟声', 'dorm', 2, 'witness'), ch('和悟一起检查消失的脚印', 'steps', 1, 'tracks')]
    },
    dorm: {
      chapter: 1, title: '宿舍亮着一扇窗', look: 'gold',
      lines: [
        narration('一年级的值夜生说，他借过天文台的调音叉。还回去的路上，山里忽然有人叫他的名字。负责值勤的老师皱眉要记过，五条悟把任务单推到老师面前。'),
        gojo('人是她找到的。问责等我们回来，先让他换掉湿衣服。也别在走廊站着听。'),
        narration('老师走后，他替你提着装记录本的袋子。你在证词上圈出一个细节：第四声钟之后，才有人声。')
      ],
      options: [ch('告诉悟你的推测，带上调音叉', 'entrance', 1)]
    },
    steps: {
      chapter: 1, title: '雨里留下的鞋印', look: 'rain',
      lines: [
        narration('你蹲下来，把干的粉笔按在石缝上。雨线向下走，脚印却在最后一级台阶向上洇开。有人进了结界，倒着走都没能离开。'),
        narration('五条悟把伞整个倾到你这边。雨打湿了他一侧肩线，他用湿袖口悄悄擦掉镜片边的水。'),
        gojo('你继续。我记路。等会儿我踩过哪块石头，你就知道哪块能落脚。')
      ],
      options: [ch('用粉笔记下安全的石阶', 'entrance', 1)]
    },
    entrance: {
      chapter: 2, title: '门里的第二个人', look: 'night',
      lines: [
        narration('干燥的铜门里飘出雨水的气味。门缝下，值夜生的鞋尖一动不动；更深处，有个和你一模一样的声音请悟进去。'),
        gojo('那声音叫我“五条同学”。你只有在生我气的时候才这么喊。'),
        narration('他让你站到看得见门外的位置，自己侧身挡着门。你从窗玻璃里看见，门后的影子一直在等你们谁先替另一个拿主意。')
      ],
      options: [ch('约好暗号，再一起进塔', 'code', 3, 'pair'), ch('请他守门，你去检查内圈', 'inside', 1, 'independent')]
    },
    code: {
      chapter: 2, title: '今晚的暗号', look: 'gold',
      lines: [
        me('它再学我说话，你就问我那罐红豆汤甜不甜。'),
        gojo('那你最好别答“太甜”。我特意请老板少加了糖，还被他念了三分钟。'),
        narration('他把靠近门轴的一侧留给自己，向你摊开手。等你点头，他才把你的手拢进掌心。你们并肩跨过刻着刻度的铜环；里面传来的假声，第一次停顿了。')
      ],
      options: [ch('顺着停顿找回音的源头', 'mirror', 1)]
    },
    inside: {
      chapter: 2, title: '门外有应答', look: 'night',
      lines: [
        narration('你把回撤信号约成两下敲击。他原本已经抬脚，听见你说「你守门」便收了回来，把一小段白绳系在门栓上。'),
        gojo('知道了。门归我，你怎么进去归你。敲两下，我就开门。'),
        narration('在内圈测量时，你无意踩响一块松石。远处立刻传来第二下：他在告诉你，他还在原地。')
      ],
      options: [ch('把白绳的一端留在身边', 'mirror', 1)]
    },
    mirror: {
      chapter: 2, title: '被收进镜子里的声音', look: 'night',
      lines: [
        narration('钟架下面吊着一面正反都能照人的铜镜。表面录着值夜生求救的声音；背面则印着他的姓名。桌上的维修单写明，镜片与塔顶的钟共振时，过往的呼唤会暂时有实体。'),
        narration('这次咒物任务的附件早写好了处理方案：原地击碎，回收外框。你翻到最后一页，看见「镜中记录」被归进了损耗。'),
        gojo('你先把你的办法说完。我能打碎一面镜子，也能给你挡几分钟。后面那个我更擅长。')
      ],
      options: [ch('先救被困的人，再封住铜镜', 'rescue', 3, 'rescue'), ch('先封住钟声，带原件下山核对', 'seal', 1, 'seal')]
    },
    rescue: {
      chapter: 3, title: '给你的三十秒', look: 'gold',
      lines: [
        narration('你用校舍铝栏的余音推算，铜镜每隔半分钟才换一次朝向。要把被压进镜背的声音放出来，必须让钟捶在第二十八秒停住。'),
        narration('悟一手卡住即将落下的钟捶。生锈的架子歪了，他把唯一空着的手护在你头顶，等你挪到横梁下面。他没有替你倒数。'),
        me('二十七、二十八。现在。'),
        narration('两声短响过后，值夜生的声音从镜背脱开，落成门外一阵剧烈的咳嗽。五条悟放开钟捶，先看你的手指有没有被夹伤。')
      ],
      options: [ch('把他的制服外套披给受惊的人', 'report', 2), ch('和他一起把人扶到安全的地方', 'report', 1)]
    },
    seal: {
      chapter: 3, title: '安静下来之后', look: 'rain',
      lines: [
        narration('你把观测室窗帘的坠绳绕过钟捶，将铜镜的两个面贴上封条。镜里的人声停了，你把刚听到的名字和时刻一条条写下来。'),
        narration('有人从台阶上冲上来催你交原件。五条悟把备用的封存袋先递给你，挡在那人伸过来的手前。'),
        gojo('袋子是她封的，交接顺序也听她的。你先去宿舍报平安，有人今晚被你们漏掉了。'),
        narration('回到山门，值夜生已经能说话。你请他辨认录音，留下了第一份他愿意签名的证词。')
      ],
      options: [ch('邀请悟一起署名，附上证词', 'report', 2), ch('独立提交原件和自己的报告', 'report', 1)]
    },
    report: {
      chapter: 3, title: '报告留下她的名字', look: 'dawn',
      lines: [
        narration('凌晨一点，会议室里有人想把整件事写成五条悟的例行巡查。报告翻到第一页时，他把自己的笔放到桌上。'),
        gojo('判断谁做的，原件谁封的，你们问她。想让我签，就先把她的名字写对。'),
        narration('门关上后，他把你没碰过的热茶重新兑了半杯温水，又把回宿舍的值夜钥匙挂回你手腕上。外面雨停了，教学楼尽头的自动贩卖机还亮着。'),
        gojo('我有话想跟你说，可以等你把饭吃完。要是今天不想听，我明天再来。')
      ],
      options: [
        { ...ch('留在台阶上，听他把话说完', 'confession', 2), min: 8 },
        ch('明天一起吃早餐，慢慢往前走', 'breakfast', 1),
        ch('今晚先回去，把下次任务留给彼此', 'distance', 0)
      ]
    },
    confession: {
      chapter: 4, title: '为你留的那一级台阶', look: 'dawn',
      lines: [
        narration('悟把热食的纸袋摊开，掰掉饭团外面最硬的一层海苔。他记得你上次被噎到，自己先吃了那一块。'),
        gojo('我喜欢你。要说什么时候，可能是你在训练场边挪了个位置给我，还当没看见我在等。'),
        gojo('今天我给你留的位置，以后也给你留。你忙你的，到了再坐。'),
        narration('你把手从袋子里抽出来，碰了碰他没戴眼镜的脸。他笑得险些把另一只饭团碰掉，便把纸袋挪到自己远一点的位置。')
      ],
      options: [ch('请他明早也给你带一份热的', 'endingTogether', 2)]
    },
    breakfast: {
      chapter: 4, title: '明天的早饭', look: 'dawn',
      lines: [
        narration('你说今天已经听了太多声音。他点点头，替你捡起掉在椅边的夹子，把贩卖机旁边那张长椅上的水擦干。'),
        gojo('那我把今天这页折起来。明天食堂六点半开，起不来就给我发个点，我带到你楼下。'),
        narration('他替你走了一段没有路灯的路，在宿舍门廊外停下。钥匙转动前，你回头看了一眼：他仍站在原地等你进门，手里多提着那柄漏雨的旧伞。')
      ],
      options: [ch('把明早的闹钟往后调十五分钟', 'endingTomorrow', 1)]
    },
    distance: {
      chapter: 4, title: '把灯留到你回来', look: 'night',
      lines: [
        narration('你说想独自走到宿舍。悟把外套递给你，在台阶下面收住脚。两分钟后，教学楼通往宿舍的廊灯从近到远依次亮了。'),
        gojo('钥匙挂你门边了。我答应过等你自己回来。下回如果还想和我搭档，任务单最右边空着。'),
        narration('第二天，你在归还的报告夹里发现一枚新的热饮代币。代币下面压着你亲笔写的初稿，首页的名字正正地留在那里。')
      ],
      options: [ch('把空白的签名栏留到下一次出发', 'endingAgain')]
    },
    endingTogether: {
      chapter: 4, title: '为你留的座位', look: 'gold', ending: '为你留的座位',
      lines: [narration('高专的储物柜上多了个小铁盒。里面一直有两枚代币，其中一枚贴着你的名字。后来他无论回来得多晚，都记得把用掉的那一枚补上。')]
    },
    endingTomorrow: {
      chapter: 4, title: '第二天的热豆浆', look: 'dawn', ending: '第二天的热豆浆',
      lines: [narration('早餐铺记住了五条悟这周买两杯。其中那杯不加糖的，总另装进保温袋。他把袋子递给你，自己站在门外等你慢慢穿好鞋。')]
    },
    endingAgain: {
      chapter: 4, title: '下一张任务单', look: 'rain', ending: '下一张任务单',
      lines: [narration('又一次下雨。新任务单只有一个签名，却用纸镇压住了第二栏。你知道那一栏由你决定，抬头时，悟已经把一把好伞摆在你手边。')]
    }
  };

  const intro = (name, title, setting, dialogue, close) => ({
    start: { chapter: 1, title, look: 'rain', lines: [narration(setting), line(name, dialogue)], options: [ch('留下来，把这件事看个清楚', 'prologue', 1)] },
    prologue: { chapter: 1, title: '序章已读', look: 'night', lines: [narration(close)], ending: '序章已读' }
  });

  window.StarlightStories = {
    gojo: { name: '五条悟', subtitle: '怀玉·玉折篇 · 高专时期', title: '雨停之前', nodes: gojoRoute, chapters: 4 },
    toji: { name: '伏黑甚尔', subtitle: '序章', title: '站台失物', chapters: 1,
      nodes: intro('伏黑甚尔', '末班车之后', '旧站台关了灯，只有失物柜还亮着。男人在柜台边翻一张很旧的车票，你的帆布包就放在他手边。', '找这个？拉链开着，我给你扣回去了。你检查，少了东西再喊我。', '车站时钟跳过了两分钟。你把包带绕过手腕，请他把刚才看见的事再从头说一遍。') },
    naoya: { name: '禅院直哉', subtitle: '序章', title: '席间空位', chapters: 1,
      nodes: intro('禅院直哉', '没有名牌的座位', '长席少了一张名牌。你的随身卷册仍摆在原位，直哉用指关节敲了敲旁边的木面。', '东西放了这么久，你还打算让人替你讲完？我是来听你亲口说的。', '你坐下展开卷册，他替你把纸角压牢。这回，谁也没能抢走你开口的第一句。') },
    junpei: { name: '吉野顺平', subtitle: '序章', title: '散场留灯', chapters: 1,
      nodes: intro('吉野顺平', '最后一张票根', '暴雨把电影海报淋成一团。散场后，顺平站在旧电影院门口替别人扶着玻璃门，手里捏着两张不同日期的票根。', '你说字幕以后还有一幕。我今天留下来看了……确实有。下次要不要一起等？', '风把票根吹皱了一角。他把它夹进书里，扉页上已经写好了下一场的放映时间。') }
  };
})();
