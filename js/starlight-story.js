(() => {
  'use strict';

  const KEY = 'wx_starlight_stories_v1';
  const life = StarlightLife;
  const esc = text => String(text ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  let loading;

  const load = () => {
    const save = life.read(KEY);
    return save?.version === 1 && save.routes && typeof save.routes === 'object' ? save : { version: 1, routes: {} };
  };

  function ensureData() {
    if (window.StarlightStories) return Promise.resolve();
    if (!loading) loading = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'js/99-starlight-story-data.js?v=1';
      script.onload = resolve;
      script.onerror = () => { script.remove(); loading = null; reject(new Error('故事暂时无法加载')); };
      document.head.append(script);
    });
    return loading;
  }

  function start() {
    return { node: 'start', line: 0, points: 0, choices: [], endings: [] };
  }

  function progress(id) {
    const data = window.StarlightStories[id];
    const saved = load().routes[id];
    if (!saved || !data.nodes[saved.node]) return start();
    return { ...start(), ...saved };
  }

  function update(id, current) {
    const save = load();
    save.routes[id] = current;
    return life.write(KEY, save);
  }

  function move(id, current, option) {
    const story = StarlightStories[id];
    const node = story.nodes[current.node];
    const next = { ...current };
    if (current.line < node.lines.length - 1) {
      next.line += 1;
    } else {
      const choice = node.options?.[option];
      if (!choice || (choice.min && current.points < choice.min)) return null;
      next.node = choice.next;
      next.line = 0;
      next.points += choice.score;
      if (choice.flag || node.options.length > 1) next.choices = [...current.choices, choice.title];
    }
    const destination = story.nodes[next.node];
    if (destination.ending && next.line === destination.lines.length - 1 && !next.endings.includes(destination.ending)) {
      next.endings = [...next.endings, destination.ending];
    }
    return next;
  }

  const controllers = new WeakMap();

  function open(host) {
    if (!host) return;
    controllers.get(host)?.abort();
    const controls = new AbortController();
    controllers.set(host, controls);
    host.innerHTML = '<p class="xwl-story-message" role="status">正在打开故事…</p>';
    ensureData().then(() => {
      if (!controls.signal.aborted && host.isConnected) mount(host, controls);
    }).catch(() => {
      if (controls.signal.aborted) return;
      host.innerHTML = '<p class="xwl-story-message" role="status">故事暂时无法加载。</p><button class="xwl-primary">重新加载</button>';
      host.querySelector('button').onclick = () => open(host);
    });
  }

  function mount(host, controls) {
    let playing = '';
    let shown;

    function library() {
      playing = '';
      const gojo = progress('gojo');
      const inProgress = gojo.node !== 'start' || gojo.line > 0;
      const nodes = StarlightStories.gojo.nodes;
      const allEndings = Object.values(nodes).filter(node => node.ending).length;
      host.innerHTML = '<section class="xwl-story-library">' +
        '<div class="xwl-story-book"><div><span class="xwl-kicker">怀玉·玉折篇 · 高专时期</span><h1>雨停之前</h1><p>五条悟</p>' +
        '<button class="xwl-primary" type="button" data-route="gojo">' +
        (inProgress ? '继续五条悟线' : '开始五条悟线') + '</button></div></div>' +
        '<p class="xwl-story-shelf-status">五条悟 · 第 ' + nodes[gojo.node].chapter + ' 章 · 已读结局 ' + gojo.endings.length + '/' + allEndings + '</p>' +
        '<div class="xwl-story-routes">' + ['toji', 'naoya', 'junpei'].map(id => {
          const route = StarlightStories[id];
          const read = progress(id).endings.length;
          return '<button type="button" data-route="' + id + '"><b>' + esc(route.name) + '</b><span>' + esc(route.title) +
            ' · ' + (read ? '序章已读' : '序章') + '</span></button>';
        }).join('') + '</div><p class="xwl-story-credit">《咒术回战》同人故事 · 原创剧本</p>' +
        '<button type="button" class="xwl-quiet" data-story-home>我们的家 ›</button></section>';
      host.closest('.wx-view-box').scrollTop = 0;
    }

    function scene(id, keepFocus = true) {
      const story = StarlightStories[id];
      const current = progress(id);
      const node = story.nodes[current.node];
      const [speaker, text] = node.lines[current.line] || node.lines[0];
      const atChoices = current.line >= node.lines.length - 1;
      playing = id;
      shown = current;
      host.innerHTML = '<article class="xwl-story-scene" data-location="' + node.look + '">' +
        '<div class="xwl-story-bar"><button class="xwl-quiet" type="button" data-shelf>‹ 故事选集</button><span>好感 <b>' + current.points + '</b></span></div>' +
        '<div class="xwl-story-visual"><span class="xwl-kicker">第 ' + node.chapter + ' / ' + story.chapters + ' 章 · ' + esc(story.name) +
        '</span><h2>' + esc(node.title) + '</h2></div>' +
        '<section class="xwl-story-copy"><span class="xwl-kicker">' + esc(speaker || '场景') + '</span><p tabindex="-1" data-story-line>' + esc(text) + '</p>' +
        (node.ending && atChoices ? '<p class="xwl-story-ending">已解锁 · ' + esc(node.ending) + '</p><div class="xwl-story-end-actions">' +
          '<button type="button" class="xwl-primary" data-shelf>回到故事选集</button><button type="button" class="xwl-quiet" data-replay>从头再读</button></div>' :
          atChoices && node.options ? '<div class="xwl-story-choices">' + node.options.map((choice, index) => {
            const locked = choice.min && current.points < choice.min;
            return '<button type="button" class="xwl-quiet" data-choice="' + index + '"' + (locked ? ' disabled' : '') +
              '>' + esc(choice.title) + (locked ? ' · 好感 ' + choice.min + ' 解锁' : ' ›') + '</button>';
          }).join('') + '</div>' :
          '<button type="button" class="xwl-primary" data-next-line>继续 ›</button>') +
        '<p class="xwl-story-save" role="status">进度自动保存 · ' + (current.line + 1) + '/' + node.lines.length + '</p>' +
        (current.choices.length ? '<details><summary>已作选择</summary><ol>' + current.choices.map(choice => '<li>' + esc(choice) + '</li>').join('') + '</ol></details>' : '') +
        '</section></article>';
      const scroller = host.closest('.wx-view-box');
      if (scroller) scroller.scrollTop = 0;
      if (keepFocus) host.querySelector('[data-story-line]').focus({ preventScroll: true });
    }

    host.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.hasAttribute('data-story-home')) {
        WeChatAppEngine.openOtomeHome();
        return;
      }
      if (button.hasAttribute('data-shelf')) { library(); return; }
      if (button.dataset.route && StarlightStories[button.dataset.route]) { scene(button.dataset.route); return; }
      if (!playing) return;
      const latest = progress(playing);
      if (latest.node !== shown.node || latest.line !== shown.line || latest.points !== shown.points) { scene(playing); return; }
      let next;
      if (button.hasAttribute('data-replay')) next = { ...start(), endings: latest.endings };
      else if (button.hasAttribute('data-next-line') || button.dataset.choice !== undefined) next = move(playing, latest, Number(button.dataset.choice));
      if (!next) return;
      if (update(playing, next)) scene(playing);
      else host.querySelector('[role="status"]').textContent = '无法保存进度，请检查本机存储空间。';
    }, { signal: controls.signal });
    library();
  }

  window.StarlightStory = { open };
})();
