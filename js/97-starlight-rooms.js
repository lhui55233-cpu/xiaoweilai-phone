(() => {
  'use strict';

  const life = StarlightLife;
  const places = StarlightDestinations;
  const screens = new WeakMap();
  const assets = new Map();
  const icons = {
    paw: '<path d="M5.2 15.9c0-2.2 2-2.6 3.2-4.3 2-2.8 5.2-2.8 7.2 0 1.2 1.7 3.2 2.1 3.2 4.3 0 3.5-3.1 3.4-5 2.4a4 4 0 0 0-3.6 0c-1.9 1-5 .9-5-2.4Z"/><ellipse cx="5" cy="8.4" rx="1.5" ry="2" transform="rotate(-23 5 8.4)"/><ellipse cx="10" cy="5.7" rx="1.45" ry="2.2"/><ellipse cx="15" cy="5.7" rx="1.45" ry="2.2"/><ellipse cx="19.4" cy="8.5" rx="1.4" ry="2" transform="rotate(23 19.4 8.5)"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="m16.5 7.5-3 6-6 3 3-6Z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/>',
    heart: '<path d="M12 20 4.6 12.8a4.5 4.5 0 0 1 6.2-6.5L12 7.5l1.2-1.2a4.5 4.5 0 0 1 6.2 6.5Z"/>',
    bowl: '<path d="M3 12h18l-2 6H5ZM7 8c2-2-1-3 1-5m4 5c2-2-1-3 1-5m4 5c2-2-1-3 1-5"/>',
    drop: '<path d="M12 3c3 4.5 6.5 8.4 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 11.4 9 7.5 12 3Z"/>',
    spark: '<path d="m11 3 2.2 6.8L20 12l-6.8 2.2L11 21l-2.2-6.8L2 12l6.8-2.2ZM19 3v5m-2.5-2.5h5"/>',
    ball: '<circle cx="12" cy="12" r="8"/><path d="M6.6 6.1a11 11 0 0 1 11.3 11.3M4.5 14.5a12 12 0 0 0 10-10"/>',
    moon: '<path d="M18.9 15.8A8.4 8.4 0 0 1 8.2 5.1a8.6 8.6 0 1 0 10.7 10.7Z"/><path d="M17 3v5m-2.5-2.5h5"/>',
    left: '<path d="m14 5-7 7 7 7"/>', right: '<path d="m10 5 7 7-7 7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
    reset: '<path d="M5 9a7 7 0 1 1-.5 4M5 4v5h5"/>',
    check: '<path d="m5 12 4 4 10-9"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M4.5 4.5l2 2m11 11 2 2m0-15-2 2m-11 11-2 2"/>'
  };
  const icon = name => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + icons[name] + '</svg>';
  const esc = text => String(text ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const date = ts => new Intl.DateTimeFormat('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(ts);
  const tools = [
    ['left', '向左旋转', 'left'], ['right', '向右旋转', 'right'], ['out', '缩小', 'minus'],
    ['in', '放大', 'plus'], ['reset', '复位视角', 'reset']
  ];
  const controls = () => '<div class="xwl-orbit" aria-label="视角控制" hidden>' + tools.map(([action, label, glyph]) =>
    '<button type="button" data-orbit="' + action + '" aria-label="' + label + '" title="' + label + '">' + icon(glyph) + '</button>').join('') + '</div>';

  function loadScript(name) {
    if (!assets.has(name)) {
      const task = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'js/' + name + '?v=1';
        script.onload = resolve;
        script.onerror = () => { script.remove(); reject(new Error('场景加载失败')); };
        document.head.append(script);
      });
      assets.set(name, task);
      task.catch(() => assets.delete(name));
    }
    return assets.get(name);
  }

  function unmount(win) {
    const previous = screens.get(win);
    previous?.abort.abort();
    previous?.scene?.dispose();
    screens.delete(win);
  }

  function screen(win) {
    unmount(win);
    const view = { abort: new AbortController(), scene: null };
    screens.set(win, view);
    return view;
  }

  function listen(target, name, callback, view) {
    target.addEventListener(name, callback, { signal: view.abort.signal });
  }

  function startScene(view, host, kind, open) {
    const message = host.parentElement.querySelector('.xwl-stage-note');
    const search = host.parentElement.querySelector('.xwl-orbit');
    const fallback = () => {
      host.dataset.view = 'fallback';
      search.hidden = true;
      message.textContent = '当前使用 2D 视图';
    };
    host.dataset.view = 'loading';
    message.textContent = '正在布置场景…';
    loadScript('94-starlight-stage.js').then(() => loadScript(kind)).then(() => {
      if (!host.isConnected || view.abort.signal.aborted || !host.offsetWidth) return;
      view.scene = open(fallback);
      if (!view.scene) { fallback(); return; }
      host.dataset.view = '3d';
      search.hidden = false;
      message.textContent = host.getAttribute('data-hint');
    }).catch(() => {
      if (!view.abort.signal.aborted) fallback();
    });
  }

  const stats = [
    ['satiety', '饱腹', 70], ['hydration', '饮水', 82], ['mood', '心情', 60],
    ['energy', '精力', 60], ['cleanliness', '清洁', 86], ['bond', '亲密', 0]
  ];
  const statRows = () => stats.map(([key, name]) => '<div class="xwl-stat" data-stat="' + key + '"><span>' + name +
    '</span><b></b><meter min="0" max="100" value="0" aria-label="' + name + '"></meter></div>').join('');

  function mountPet(win, host, legacy) {
    const view = screen(win);
    win.classList.add('xwl-catos');
    const state = life.pet();
    const header = '<div class="xwl-page-head">' + backButton() + '<div><span class="xwl-kicker">COMPANION ROOM</span><h1>拓麻歌子</h1></div><button type="button" class="xwl-quiet" data-legacy>卡带与商店 ›</button></div>';
    listen(host, 'click', event => { if (event.target.closest('[data-xwl-back]')) NavigationManager.back(); }, view);
    if (!state) {
      host.innerHTML = '<section class="xwl-page">' + header +
        '<div class="xwl-welcome"><div class="xwl-pet-portrait">' + icon('paw') +
        '</div><h2>领养一只小伙伴</h2><p>给它起个名字，把它带回家。</p></div>' +
        '<form class="xwl-adoption"><label>想和谁一起生活？<select name="kind"><option value="cat">橘猫</option><option value="dog">栗色小狗</option><option value="rabbit">垂耳兔</option></select></label>' +
        '<label>名字<input name="name" maxlength="20" placeholder="可以留空"></label><button class="xwl-primary" type="submit">领养小伙伴</button><p role="status" class="xwl-feedback"></p></form></section>';
      listen(host.querySelector('form'), 'submit', event => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        if (life.adopt(fields.get('kind'), fields.get('name'))) mountPet(win, host, legacy);
        else host.querySelector('.xwl-feedback').textContent = '无法保存存档，请检查浏览器存储。';
      }, view);
      listen(host.querySelector('[data-legacy]'), 'click', () => { win.classList.remove('xwl-catos'); legacy(); }, view);
      return;
    }

    const pose = state.kind || 'cat';
    host.innerHTML = '<section class="xwl-page">' + header + '<article class="xwl-gallery xwl-pet-gallery">' +
      '<div class="xwl-stage xwl-pet-stage" data-hint="拖动环顾 · 点宠物摸摸"><div class="xwl-2d-companion" data-kind="' + esc(pose) +
      '"><i></i><b></b><span></span></div></div>' +
      '<div class="xwl-scene-label"><i></i><span data-pet-scene-name>窗边小屋</span></div>' +
      '<span class="xwl-stage-note"></span>' + controls() + '</article>' +
      '<div class="xwl-pet-caption"><div><h2 data-pet-name></h2><p data-pet-progress></p></div><b data-pet-level></b></div>' +
      '<p class="xwl-feedback" role="status"></p>' +
      '<div class="xwl-actions">' + Object.entries(life.ACTIONS).map(([key, action]) =>
        '<button type="button" data-pet-action="' + key + '">' + icon(action.icon) + '<span>' + action.label + '</span></button>').join('') + '</div>' +
      '<div class="xwl-stats">' + statRows() + '</div>' +
      '<div class="xwl-page-footer"><button type="button" class="xwl-quiet" data-rename>给宠物改名</button><button type="button" class="xwl-quiet" data-trip>一起去旅行 ' + icon('compass') + '</button></div></section>';
    const sceneHost = host.querySelector('.xwl-stage');
    const feedback = host.querySelector('.xwl-feedback');
    let model;

    function update() {
      const current = life.pet();
      if (!current) { mountPet(win, host, legacy); return; }
      const walking = current.xwlWalkUntil > Date.now();
      host.querySelector('[data-pet-name]').textContent = current.name || '小伙伴';
      host.querySelector('[data-pet-level]').textContent = 'Lv. ' + current.level;
      host.querySelector('[data-pet-progress]').textContent =
        current.xp + ' / ' + GroupW.xpNeeded(current.level) + ' 经验 · ' + current.coins + ' 金币';
      host.querySelector('[data-pet-scene-name]').textContent = walking ? '外出中' : current.sleeping ? '小屋 · 小憩' : '窗边小屋';
      host.querySelector('[data-pet-action="sleep"] span').textContent = current.sleeping ? '叫醒' : '睡觉';
      if (walking) feedback.textContent = '预计 ' + date(current.xwlWalkUntil) + ' 散步归来。';
      if (walking) feedback.dataset.walking = 'yes';
      else if (feedback.dataset.walking) {
        feedback.textContent = '散步回来了。去生活信箱看看它捡到了什么。';
        delete feedback.dataset.walking;
      }
      for (const [key, , fallback] of stats) {
        const value = Math.round(current[key] ?? fallback);
        const row = host.querySelector('[data-stat="' + key + '"]');
        row.querySelector('b').textContent = value;
        row.querySelector('meter').value = value;
      }
      sceneHost.classList.toggle('xwl-pet-away', walking);
      sceneHost.classList.toggle('xwl-pet-sleeping', !!current.sleeping);
      model?.status(current);
    }

    function act(action) {
      life.settle();
      const result = life.activity(action);
      update();
      feedback.textContent = result.text;
      if (!result.ok) return;
      model?.action(result.waking ? 'wake' : action);
      sceneHost.dataset.reaction = action;
      clearTimeout(view.reactionTimer);
      view.reactionTimer = setTimeout(() => { delete sceneHost.dataset.reaction; }, 1200);
    }

    listen(host, 'click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.hasAttribute('data-legacy')) { win.classList.remove('xwl-catos'); legacy(); }
      if (button.hasAttribute('data-trip')) AppManager.launch('islands');
      if (button.dataset.petAction) act(button.dataset.petAction);
      if (button.dataset.orbit) view.scene?.controls(button.dataset.orbit);
      if (button.hasAttribute('data-rename')) {
        const dialog = modal('给宠物改名', '<form><label>名字<input required name="name" maxlength="20"></label><button class="xwl-primary">保存名字</button><p role="status"></p></form>');
        const input = dialog.querySelector('input');
        input.value = life.pet()?.name || '';
        dialog.querySelector('form').onsubmit = e => {
          e.preventDefault();
          if (GroupW.catRename(input.value)) {
            if ((life.pet()?.kind || 'cat') === 'cat') GroupPET.setPetCustomName(input.value.trim());
            dialog.close();
            update();
          } else dialog.querySelector('[role="status"]').textContent = '请输入名字，并检查本机存储空间。';
        };
      }
    }, view);
    listen(document, 'xwl-life-settled', update, view);
    view.abort.signal.addEventListener('abort', () => clearTimeout(view.reactionTimer), { once: true });
    if (state.xwlWalkUntil <= Date.now()) life.settle();
    update();
    if (!feedback.textContent) feedback.textContent = '今天想做点什么？';
    startScene(view, sceneHost, '95-starlight-pet-model.js', fallback => {
      const stage = StarlightStage.open(sceneHost, { label: '3D 宠物房', look: .86, distance: 9.7, minYaw: -.17, maxYaw: 1.53,
        onPick: act, onFallback: fallback });
      if (!stage) return null;
      try { model = StarlightPetModel.makeRoom(stage, life.pet()); }
      catch (error) { stage.dispose(); throw error; }
      return stage;
    });
  }

  function modal(title, body) {
    const dialog = document.createElement('dialog');
    dialog.className = 'xwl-dialog';
    dialog.setAttribute('aria-label', title);
    dialog.innerHTML = '<div class="xwl-dialog-head"><h2>' + esc(title) + '</h2><button formmethod="dialog" type="button" aria-label="关闭弹窗">×</button></div>' + body;
    document.body.append(dialog);
    dialog.querySelector('button').onclick = () => dialog.close();
    dialog.addEventListener('close', () => dialog.remove(), { once: true });
    dialog.showModal();
    return dialog;
  }

  function backButton() {
    return '<button type="button" class="xwl-back sys-app-backbtn" data-xwl-back aria-label="返回桌面">' + icon('left') + '</button>';
  }

  let selected = 0;
  const localHour = new Date().getHours();
  let night = localHour >= 19 || localHour < 6;

  function mountIslands(win, takeFocus = false) {
    const view = screen(win);
    const place = places[selected];
    const record = life.load().visits[place.id];
    const count = places.filter(entry => life.load().visits[entry.id]).length;
    win.innerHTML = '<section class="xwl-page xwl-islands"><div class="xwl-page-head">' + backButton() + '<div><span class="xwl-kicker">WORLD ATLAS</span><h1>世界小岛</h1></div>' +
      '<button type="button" class="xwl-quiet" data-passport>护照 ' + count + '/' + places.length + '</button></div>' +
      '<nav class="xwl-destination-list" aria-label="选择目的地">' + places.map((entry, i) =>
        '<button type="button" data-destination="' + i + '" aria-pressed="' + (selected === i) + '">' + esc(entry.short) +
        (life.load().visits[entry.id] ? ' <span aria-label="已集章">✓</span>' : '') + '</button>').join('') +
      '</nav><article class="xwl-gallery xwl-island-gallery">' +
      '<div class="xwl-stage xwl-island-stage" data-hint="拖动旋转 · 滚轮或双指缩放"><div class="xwl-2d-island" aria-hidden="true"><i></i><b></b><span>' +
      esc(place.mark) + '</span></div></div><span class="xwl-scene-label"><i></i><span data-weather></span></span>' +
      '<button type="button" class="xwl-hotspot" data-landmark aria-label="查看地标 ' + esc(place.landmark) + '">' + icon('compass') +
      '</button><span class="xwl-stage-note"></span>' + controls() + '</article>' +
      '<div class="xwl-island-caption"><div><span class="xwl-kicker">' + esc(place.coordinates) + '</span><h2>' + esc(place.name) +
      '</h2><p>' + esc(place.region) + '</p></div><button type="button" class="xwl-quiet" data-night aria-pressed="' + night + '"></button></div>' +
      '<div class="xwl-trip-actions"><button type="button" class="xwl-primary" data-details>探访' + esc(place.landmark) +
      '</button><button type="button" class="xwl-quiet" data-stamp>' + (record ? '旅行手记' : '收集印章') +
      '</button></div><div class="xwl-page-footer"><button type="button" class="xwl-quiet" data-old-travel>角色旅行与明信片 ›</button></div></section>';
    const sceneHost = win.querySelector('.xwl-stage');
    const spot = win.querySelector('.xwl-hotspot');
    const marker = { button: spot };
    const selectedButton = win.querySelector('[aria-pressed="true"][data-destination]');
    win.querySelector('nav').scrollLeft = selectedButton.offsetLeft - 18;
    if (takeFocus) selectedButton.focus({ preventScroll: true });
    let model;

    function weather() {
      sceneHost.style.setProperty('--island-sky', night ? place.nightBg : place.bg);
      sceneHost.style.setProperty('--island-sea', place.sea);
      sceneHost.dataset.night = String(night);
      win.querySelector('[data-weather]').textContent = night ? place.night : place.weather;
      const button = win.querySelector('button[data-night]');
      button.setAttribute('aria-pressed', String(night));
      button.innerHTML = icon(night ? 'sun' : 'moon') + (night ? '看白天' : '看夜景');
      model?.setNight(night);
    }

    function details() {
      modal(place.landmark, '<span class="xwl-kicker">' + esc(place.region) + ' · ' + esc(place.coordinates) + '</span><p>' +
        esc(place.detail) + '</p><button type="button" class="xwl-primary" data-open-journal>' +
        (life.load().visits[place.id] ? '打开旅行手记' : '盖章，留下一页手记') + '</button>')
        .querySelector('[data-open-journal]').onclick = event => { event.target.closest('dialog').close(); journal(); };
    }

    function journal() {
      const previous = life.load().visits[place.id];
      const pet = life.pet();
      const dialog = modal(place.short + ' · 旅行手记',
        '<form><label>写下今天的见闻<textarea name="note" maxlength="240" rows="3" placeholder="旅途里最想记住的一幕…"></textarea></label>' +
        (pet ? '<p>旅伴 · ' + esc(pet.name) + '</p>' : '') +
        '<button type="submit" class="xwl-primary">' + (previous ? '保存手记' : '盖章并保存手记') +
        '</button>' + (previous ? '<button type="button" class="xwl-quiet" data-postcard>把这页寄成明信片</button>' : '') +
        '<p class="xwl-feedback" role="status"></p></form>');
      dialog.querySelector('textarea').value = previous?.note || '';
      dialog.querySelector('form').onsubmit = event => {
        event.preventDefault();
        if (!life.visit(place.id, dialog.querySelector('textarea').value)) {
          dialog.querySelector('[role="status"]').textContent = '无法保存，请检查本机存储空间。';
          return;
        }
        dialog.close();
        const visits = life.load().visits;
        win.querySelector('[data-passport]').textContent = '护照 ' + Object.keys(visits).length + '/' + places.length;
        win.querySelector('[data-stamp]').textContent = '旅行手记';
        if (!selectedButton.querySelector('span')) selectedButton.insertAdjacentHTML('beforeend', ' <span aria-label="已集章">✓</span>');
      };
      const postcard = dialog.querySelector('[data-postcard]');
      if (postcard) postcard.onclick = () => {
        const saved = AWGroup.sendPostcard({ place: place.name, event: '探访' + place.landmark,
          discovery: previous.note || place.detail, caption: previous.note || (pet ? '和' + pet.name + '一起看见了' + place.landmark + '。' : ''),
          source: 'travel', ref: { type: 'island', id: place.id } });
        dialog.querySelector('[role="status"]').textContent = saved ? '明信片已寄到角色对话。' : '这次寄送未完成。';
        if (saved) postcard.disabled = true;
      };
    }

    function passport() {
      const visits = life.load().visits;
      const dialog = modal('旅行护照', '<div class="xwl-stamp-grid">' + places.map((entry, i) =>
        '<button type="button" data-stamp-place="' + i + '" ' + (visits[entry.id] ? 'class="xwl-stamped"' : '') + '><b>' +
        esc(entry.mark) + '</b><span>' + esc(entry.short) + '</span></button>').join('') + '</div><p>' +
        places.filter(entry => visits[entry.id]).length + ' / ' + places.length + ' 枚印章</p>');
      dialog.querySelector('.xwl-stamp-grid').onclick = event => {
        const button = event.target.closest('[data-stamp-place]');
        if (!button) return;
        dialog.close();
        selected = Number(button.dataset.stampPlace);
        mountIslands(win, true);
      };
    }

    listen(win, 'click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.dataset.destination !== undefined) {
        const next = Number(button.dataset.destination);
        if (next !== selected) { selected = next; mountIslands(win, true); }
      }
      if (button.dataset.orbit) view.scene?.controls(button.dataset.orbit);
      if (button.hasAttribute('data-xwl-back')) NavigationManager.back();
      if (button.hasAttribute('data-night')) { night = !night; weather(); }
      if (button.hasAttribute('data-landmark') || button.hasAttribute('data-details')) details();
      if (button.hasAttribute('data-stamp')) journal();
      if (button.hasAttribute('data-passport')) passport();
      if (button.hasAttribute('data-old-travel')) { AppManager.launch('cike'); AWGroup.openOverlay('travel'); }
    }, view);
    weather();
    startScene(view, sceneHost, '96-starlight-island-model.js', fallback => {
      const stage = StarlightStage.open(sceneHost, { label: place.name + ' 3D 小岛', look: .87, distance: 12.3, pitch: .47,
        minimumAspect: 1.19, yaw: .42, marker, onPick: details, onFallback: fallback });
      if (!stage) return null;
      try { model = StarlightIslandModel.makeIsland(stage, place, marker, night); }
      catch (error) { stage.dispose(); throw error; }
      return stage;
    });
  }

  function mailbox() {
    if (document.querySelector('.xwl-dialog[aria-label="生活信箱"]')) return;
    const events = life.load().events;
    modal('生活信箱', events.length ? '<ul class="xwl-mail-list">' + events.map(event =>
      '<li><time>' + date(event.at) + '</time><b>' + esc(event.title) + '</b><p>' + esc(event.body) + '</p></li>').join('') +
      '</ul>' : '<p>等到下一次日程或散步结束，来信会出现在这里。</p>');
    life.markRead();
  }

  const home = document.getElementById('xwl-home-feature');
  home.innerHTML = '<section class="xwl-home-panel"><div class="xwl-home-copy"><span class="xwl-kicker">STARLIGHT PHONE</span>' +
    '<h2>小未来的手机</h2><p data-home-status>去看看小屋，或挑个地方出发。</p></div>' +
    '<div class="xwl-shortcuts"><button type="button" data-launch="catos">' + icon('paw') + '<span>拓麻歌子</span></button>' +
    '<button type="button" data-launch="islands">' + icon('compass') + '<span>世界小岛</span></button>' +
    '<button type="button" data-mailbox>' + icon('mail') + '<span>生活信箱</span><b hidden></b></button></div></section>';
  home.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || document.getElementById('sys-shell').classList.contains('is-edit-mode')) return;
    if (button.dataset.launch) AppManager.launch(button.dataset.launch);
    if (button.hasAttribute('data-mailbox')) mailbox();
  });

  function updateHome() {
    const { events, readAt = 0 } = life.load();
    const unread = events.filter(event => event.at > readAt).length;
    const badge = home.querySelector('[data-mailbox] b');
    badge.textContent = String(unread);
    badge.hidden = !unread;
    const now = AWGroup.currentActivity(Date.now());
    const current = life.pet();
    home.querySelector('[data-home-status]').textContent = current?.xwlWalkUntil > Date.now() ? current.name + '正在外面散步' :
      unread ? '有 ' + unread + ' 封生活来信等你读' : now.isDefault ? '去看看小屋，或挑个地方出发。' : '角色日程 · ' + now.activity;
  }

  document.addEventListener('xwl-life-settled', updateHome);
  document.addEventListener('xwl-life-changed', updateHome);
  AppManager.register('islands', { mount: mountIslands, resume: mountIslands, pause: unmount, destroy: unmount });
  window.StarlightRooms = { mountPet, unmount, openMailbox: mailbox };
  updateHome();
})();
