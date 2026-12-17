(() => {
  'use strict';

  const { read, write } = StarlightLife;
  const key = name => 'phone_starlight_' + name + '_v1';
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const pad = value => String(value).padStart(2, '0');
  const day = (date = new Date()) => [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('-');
  const wrap = (index, length) => (index % length + length) % length;
  const fingerprint = value => {
    let hash = 2166136261;
    for (let i = 0; i < value.length; i++) hash = Math.imul(hash ^ value.charCodeAt(i), 16777619);
    return (hash >>> 0).toString(36);
  };
  const dateOf = value => {
    if (typeof value === 'number' && Number.isFinite(value)) {
      const date = new Date(value < 1e11 ? value * 1000 : value);
      return Number.isNaN(+date) ? '' : day(date);
    }
    const match = /^(\d{4})[-/年](\d{1,2})[-/月](\d{1,2})/.exec(String(value || ''));
    return match ? [match[1], pad(match[2]), pad(match[3])].join('-') : '';
  };
  const imageUrl = value => /^(https?:\/\/|data:image\/|blob:)/i.test(value || '') ? value : '';
  const audioUrl = value => /^(https?:\/\/|data:audio\/|blob:)/i.test(value || '') ? value : '';
  const button = (label, attrs = '') => '<button type="button" ' + attrs + '>' + label + '</button>';
  const heading = (title, label) => '<header class="edition-heading"><p>' + label + '</p><h1 class="edition-title" lang="en">' + title + '</h1></header>';
  const live = '<p class="edition-feedback" role="status"></p>';

  function status(page, message) {
    page.querySelector('.edition-feedback').textContent = message;
  }
  function save(page, name, value) {
    if (write(key(name), value)) return true;
    status(page, '本机存储暂不可用，改动未保存。');
    return false;
  }
  function backTo(target) {
    if (AppManager.getActiveId() !== 'apothecary') return false;
    AppManager.launch(target);
    (AppManager.getWin(target)?.querySelector('.sys-active button, .wx-active button, button') || document.getElementById('sys-home-bar'))?.focus();
    return true;
  }
  function openFavorites(opener) {
    if (AppManager.getActiveId() !== 'wechat') { AppManager.launch('apothecary'); return; }
    AppManager.launch('apothecary');
    NavigationManager.push({
      id: 'apothecary-from-wechat',
      onBack: () => {
        if (!backTo('wechat')) return false;
        const source = opener?.isConnected ? opener : AppManager.getWin('wechat')?.querySelector('[data-wx-prescriptions]');
        source?.focus({ preventScroll: true });
        return true;
      }
    });
  }
  function openEdition(id) {
    AppManager.launch(id);
    NavigationManager.push({
      id: id + '-from-apothecary',
      onBack: () => {
        if (AppManager.getActiveId() !== id) return false;
        AppManager.launch('apothecary');
        return true;
      }
    });
  }
  function register(id, label, mountPage) {
    function mount(win) {
      win.innerHTML = '<div class="edition-page" data-edition="' + id + '"><div class="edition-layout">' +
        '<nav class="edition-nav"><button type="button" class="sys-app-backbtn edition-back" aria-label="返回">‹ <span>返回</span></button>' +
        '<span>' + label + '</span></nav><main class="edition-content"></main></div></div>';
      const page = win.querySelector('.edition-page');
      const back = page.querySelector('.edition-back');
      back.onclick = () => {
        NavigationManager.back();
        if (!AppManager.getActiveId()) document.querySelector('[data-app-id="' + id + '"]')?.focus({ preventScroll: true });
      };
      win.editionCleanup = mountPage(page, page.querySelector('main'));
      back.focus({ preventScroll: true });
    }
    function cleanup(win) { win?.editionCleanup?.(); }
    AppManager.register(id, { mount, resume: mount, pause: cleanup, destroy: cleanup });
  }
  function gesture(element, finish, move, horizontal = true) {
    let start;
    let skipClick = false;
    element.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      start = { x: event.clientX, y: event.clientY, distance: 0, lastX: event.clientX, lastY: event.clientY };
      skipClick = false;
    });
    element.addEventListener('pointermove', event => {
      if (!start) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8 && start.distance === 0) return;
      if (horizontal && Math.abs(dy) > Math.abs(dx) && start.distance === 0) return;
      start.distance += Math.hypot(event.clientX - start.lastX, horizontal ? 0 : event.clientY - start.lastY);
      start.lastX = event.clientX;
      start.lastY = event.clientY;
      if (!element.hasPointerCapture(event.pointerId)) element.setPointerCapture(event.pointerId);
      move?.(dx, dy);
    });
    element.addEventListener('pointerup', event => {
      if (!start) return;
      const { x, y, distance } = start;
      start = null;
      move?.(0, 0);
      skipClick = finish(event.clientX - x, event.clientY - y, distance);
    });
    element.addEventListener('pointercancel', () => { start = null; move?.(0, 0); });
    element.addEventListener('pointerleave', () => { if (start && !start.distance) start = null; });
    element.addEventListener('click', event => {
      if (!skipClick || event.detail === 0) return;
      event.stopImmediatePropagation();
      skipClick = false;
    }, true);
  }

  const samples = [
    { title: '海岸的第一束蓝', label: '暗房样片', at: '2026-12-08', sample: 'coast' },
    { title: '山线上的留白', label: '暗房样片', at: '2026-12-08', sample: 'ridge' },
    { title: '窗外还亮着', label: '暗房样片', at: '2026-12-08', sample: 'window' },
    { title: '日落之前的盐', label: '暗房样片', at: '2026-12-12', sample: 'salt' },
    { title: '未寄出的晚霞', label: '暗房样片', at: '2026-11-25', sample: 'dusk' }
  ];
  function photoId(photo) { return photo.sample || photo.localId || fingerprint(photo.src); }
  function photoFrame(photo, decorative = false) {
    return '<span class="edition-print" data-print="' + (photo.sample || 'real') + '">' +
      (photo.src ? '<img draggable="false" src="' + esc(photo.src) + '" alt="' + (decorative ? '' : esc(photo.title)) + '">' :
        '<span role="img" aria-label="' + esc('程序化样片，' + photo.title) + '"></span>') + '</span>';
  }
  function darkroom(page, main) {
    let photos;
    let groups;
    let months;
    let month;
    let selected;
    let index = 0;
    main.innerHTML = heading('Darkroom', '暗房 · 影像日历') +
      '<div class="edition-row edition-dark-tools"><label>显影灯 <select data-dark-theme aria-label="显影灯"><option value="auto">随昼夜</option><option value="day">白昼纸面</option><option value="night">夜间红灯</option></select></label>' +
      button('添加照片', 'data-import') + button('拍照', 'data-camera') +
      '<input type="file" id="gd-album-file" accept="image/*" hidden></div>' +
      '<div data-album-rail></div><div class="edition-carousel" aria-label="相册轮播" tabindex="0"><div data-prints></div></div>' +
      '<div class="edition-row edition-album-nav">' + button('‹', 'data-album-turn="-1" aria-label="上一张"') +
      '<p data-photo-count aria-live="polite"></p>' + button('›', 'data-album-turn="1" aria-label="下一张"') + '</div>' + live +
      '<dialog class="edition-dialog" aria-label="照片详情"></dialog>';
    const rail = main.querySelector('[data-album-rail]');
    const carousel = main.querySelector('.edition-carousel');
    const prints = main.querySelector('[data-prints]');
    const dialog = main.querySelector('dialog');
    const field = main.querySelector('[data-dark-theme]');
    const file = main.querySelector('#gd-album-file');
    field.value = read(key('darkroom_theme'), 'auto');
    function applyTheme() {
      const hour = new Date().getHours();
      const systemNight = document.documentElement.dataset.themeResolved === 'dark' || Boolean(document.getElementById('sc-darkmode-layer'));
      page.dataset.night = String(field.value === 'night' || (field.value === 'auto' && (systemNight || hour >= 19 || hour < 6)));
    }
    const themeObserver = new MutationObserver(applyTheme);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme-resolved'] });
    themeObserver.observe(document.getElementById('sys-shell'), { childList: true });
    const themeClock = setInterval(applyTheme, 60000);
    applyTheme();
    field.onchange = () => {
      applyTheme();
      if (save(page, 'darkroom_theme', field.value)) status(page, '显影灯设置已保存。');
    };
    function collect(imported) {
      const real = GroupD.collectPhotos();
      photos = real.length ? real : samples;
      groups = new Map();
      for (const photo of photos) {
        const date = dateOf(photo.at) || 'undated';
        if (!groups.has(date)) groups.set(date, []);
        groups.get(date).push(photo);
      }
      const dates = [...groups.keys()].sort((a, b) => a === 'undated' ? 1 : b === 'undated' ? -1 : b.localeCompare(a));
      months = [...new Set(dates.map(date => date.slice(0, 7)))];
      selected = imported ? day() : dates[0];
      month = selected.slice(0, 7);
      index = imported ? Math.max(0, groups.get(selected).findIndex(photo => photo.src === imported)) : 0;
      draw();
    }
    function datesForMonth() { return [...groups.keys()].filter(date => date.startsWith(month)).sort(); }
    function cards() { return groups.get(selected); }
    function draw() {
      const dates = datesForMonth();
      const dateIndex = dates.indexOf(selected);
      const first = Math.max(0, Math.min(dateIndex - 2, dates.length - 5));
      rail.innerHTML = '<div class="edition-row edition-month">' + button('‹', 'data-month="-1" aria-label="上一个有照片的月份"') +
        '<select data-month-choice aria-label="选择月份">' + months.map(value => '<option value="' + value + '"' +
          (month === value ? ' selected' : '') + '>' + (value === 'undated' ? '日期未记录' : value.replace('-', ' 年 ') + ' 月') + '</option>').join('') +
        '</select>' + button('›', 'data-month="1" aria-label="下一个有照片的月份"') + '</div>' +
        '<div class="edition-arc"><svg viewBox="0 0 340 64" preserveAspectRatio="none" aria-hidden="true"><path d="M12 55 Q170 -26 328 55"/></svg>' +
        dates.slice(first, first + 5).map((date, i, visible) => {
          const offset = i - (visible.length - 1) / 2;
          return button(date === 'undated' ? '未标日期' : date.slice(-2), 'data-date="' + date + '" aria-label="' +
            (date === 'undated' ? '日期未记录' : date) + '" aria-pressed="' + (selected === date) +
            '" style="--x:' + (50 + offset * 19) + '%;--y:' + (12 + offset * offset * 8) + 'px"');
        }).join('') + '</div>' +
        '<label class="edition-date-picker"><span class="edition-sr">选择拍摄日</span><select data-date-choice aria-label="选择拍摄日">' +
        dates.map(date => '<option value="' + date + '"' + (date === selected ? ' selected' : '') + '>' +
          (date === 'undated' ? '日期未记录' : date) + '</option>').join('') + '</select></label>';
      const items = cards();
      prints.innerHTML = [-1, 0, 1].map(offset => {
        if (offset && items.length === 1) return '<span class="edition-card-edge" data-slot="' + offset + '" aria-hidden="true"></span>';
        const photo = items[wrap(index + offset, items.length)];
        const label = (offset === 0 ? '查看照片详情，' : offset < 0 ? '上一张，' : '下一张，') + photo.title;
        return button(photoFrame(photo, true) + '<span class="edition-card-cap">' + esc(photo.title) + '</span>',
          'class="edition-photo-card" data-slot="' + offset + '" aria-label="' + esc(label) + '"');
      }).join('');
      main.querySelector('[data-photo-count]').textContent = (index + 1) + ' / ' + items.length + ' · ' + items[index].label;
      main.querySelectorAll('[data-album-turn]').forEach(control => { control.disabled = items.length < 2; });
      rail.querySelectorAll('[data-month]').forEach(control => { control.disabled = months.length < 2; });
    }
    function turn(delta, focusCarousel) {
      if (cards().length < 2) return false;
      index = wrap(index + delta, cards().length);
      draw();
      if (focusCarousel) carousel.focus({ preventScroll: true });
      return true;
    }
    function chooseMonth(value) {
      month = value;
      selected = datesForMonth().at(-1);
      index = 0;
      draw();
    }
    function detail() {
      const photo = cards()[index];
      const id = photoId(photo);
      const stored = read(key('photo_notes'), {})[id] || '';
      const favorite = Boolean(photo.src && GroupD.album.favorites().includes(photo.src));
      dialog.innerHTML = '<div class="edition-dialog-head"><h2>' + esc(photo.title) + '</h2>' + button('×', 'data-detail-close aria-label="关闭照片详情" autofocus') + '</div>' +
        '<details open><summary>影像与当刻</summary>' + photoFrame(photo) + '<p>' + esc(dateOf(photo.at) || '拍摄日期未记录') + ' · ' + esc(photo.label) + '</p></details>' +
        '<details><summary>地点与人物</summary><p>' + esc(typeof photo.place === 'string' ? photo.place : photo.place?.name || '地点未记录') + ' · ' + esc(photo.person || '人物未记录') + '</p></details>' +
        '<details open><summary>题字与手记</summary><form><label>照片手记<textarea maxlength="500" rows="3">' + esc(stored) + '</textarea></label>' +
        '<button type="submit">保存手记</button></form></details>' +
        (photo.src ? button(favorite ? '取消照片收藏' : '收藏照片', 'data-photo-favorite aria-pressed="' + favorite + '"') : '') + '<p role="status"></p>';
      dialog.showModal();
      dialog.querySelector('[data-detail-close]').onclick = () => dialog.close();
      dialog.querySelector('form').onsubmit = event => {
        event.preventDefault();
        const notes = read(key('photo_notes'), {});
        notes[id] = dialog.querySelector('textarea').value.trim();
        dialog.querySelector('[role="status"]').textContent = write(key('photo_notes'), notes) ? '手记已保存。' : '本机存储暂不可用。';
      };
      const fav = dialog.querySelector('[data-photo-favorite]');
      if (fav) fav.onclick = () => {
        const active = !GroupD.album.favorites().includes(photo.src);
        if (setPhotoFavorite(photo, active)) {
          fav.textContent = active ? '取消照片收藏' : '收藏照片';
          fav.setAttribute('aria-pressed', active);
        } else dialog.querySelector('[role="status"]').textContent = '本机存储暂不可用。';
      };
    }
    rail.onchange = event => {
      if (event.target.matches('[data-month-choice]')) chooseMonth(event.target.value);
      else if (event.target.matches('[data-date-choice]')) { selected = event.target.value; index = 0; draw(); }
      rail.querySelector(event.target.matches('[data-month-choice]') ? '[data-month-choice]' : '[data-date-choice]').focus();
    };
    rail.onclick = event => {
      const target = event.target.closest('button');
      if (!target) return;
      if (target.dataset.month) {
        chooseMonth(months[wrap(months.indexOf(month) - Number(target.dataset.month), months.length)]);
        rail.querySelector('[data-month="' + target.dataset.month + '"]').focus();
      } else if (target.dataset.date) {
        selected = target.dataset.date;
        index = 0;
        draw();
        rail.querySelector('[data-date="' + selected + '"]').focus();
      }
    };
    carousel.onclick = event => {
      const target = event.target.closest('button[data-slot]');
      if (!target) return;
      const offset = Number(target.dataset.slot);
      if (offset) turn(offset, true);
      else detail();
    };
    carousel.onkeydown = event => {
      if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      turn(event.key === 'ArrowLeft' ? -1 : 1, true);
    };
    gesture(carousel, dx => Math.abs(dx) > 35 && turn(dx < 0 ? 1 : -1, false),
      dx => carousel.style.setProperty('--drag', Math.max(-45, Math.min(45, dx / 2)) + 'px'));
    main.querySelectorAll('[data-album-turn]').forEach(control => { control.onclick = () => turn(Number(control.dataset.albumTurn), false); });
    main.querySelector('[data-import]').onclick = () => file.click();
    main.querySelector('[data-camera]').onclick = () => GroupBG.fillInputFromCamera('#gd-album-file');
    file.onchange = async () => {
      const photo = file.files[0];
      if (!photo) return;
      try {
        const src = await GroupD.album.importFile(photo);
        if (page.isConnected) { collect(src); status(page, '照片已加入暗房。'); }
      } catch (error) { status(page, error.message); }
      file.value = '';
    };
    collect();
    return () => {
      themeObserver.disconnect();
      clearInterval(themeClock);
      if (dialog.open) dialog.close();
    };
  }

  function setPhotoFavorite(photo, active) {
    if (!GroupD.album.setFavorite(photo.src, active)) return false;
    const archived = read(key('archived_photos'), {});
    const id = photoId(photo);
    if (active) delete archived[id];
    else archived[id] = { title: photo.title, archivedAt: Date.now(), src: photo.src };
    if (write(key('archived_photos'), archived)) return true;
    GroupD.album.setFavorite(photo.src, !active);
    return false;
  }

  const types = { text: '文字', image: '影像', stub: '票根', oracle: '预言', audio: '声藏', movie_invite: '电影邀约', postcard: '明信片', gift: '礼物盒' };
  const formulas = { text: '回声浸剂', image: '留光显影液', stub: '远行酊', oracle: '星尘方', audio: '余音露', movie_invite: '映时方', postcard: '寄远方', gift: '藏礼方' };
  function audioFor(item) {
    const sessions = AppRegistry.wechat?.wxStore?.sessions || [];
    const msg = sessions.find(session => String(session.id) === item.sessionId)?.messages?.find(message => String(message.id) === item.messageId);
    const src = audioUrl(msg?.audioSrc || msg?.audioUrl || (msg?.type === 'music' ? msg.url : ''));
    const pianoIndex = Number.isInteger(item.pianoIndex) ? item.pianoIndex :
      GroupPiano.getTracks().findIndex(track => track.name === item.title);
    const score = item.id === 'studio:wind' || src ? null : GroupPiano.excerpt(pianoIndex);
    const demo = { duration: 3, notes: [72, 76, 79, 83, 79].map((midi, i) => ({ midi, t: i * .43, d: .65, v: .33 })) };
    return {
      src, score: score || demo, demo: !src && !score,
      label: src ? '原始音频' : score ? '本机合成钢琴片段' : '合成提示音试听',
      duration: src ? item.duration : (score || demo).duration
    };
  }
  async function renderSound({ duration, notes }) {
    const Context = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const rate = 24000;
    const length = Math.ceil(rate * duration);
    const context = new Context(1, length, rate);
    for (const note of notes) {
      const tone = context.createOscillator();
      const gain = context.createGain();
      const end = note.t + Math.max(.15, note.d) + .24;
      tone.type = 'sine';
      tone.frequency.value = 440 * 2 ** ((note.midi - 69) / 12);
      gain.gain.setValueAtTime(.0001, note.t);
      gain.gain.exponentialRampToValueAtTime(note.v * .24, note.t + .022);
      gain.gain.exponentialRampToValueAtTime(.0001, end);
      tone.connect(gain).connect(context.destination);
      tone.start(note.t);
      tone.stop(end);
    }
    const channel = (await context.startRendering()).getChannelData(0);
    const bytes = new DataView(new ArrayBuffer(44 + length * 2));
    const ascii = (offset, text) => [...text].forEach((char, i) => bytes.setUint8(offset + i, char.charCodeAt(0)));
    ascii(0, 'RIFF'); bytes.setUint32(4, bytes.byteLength - 8, true);
    ascii(8, 'WAVE'); ascii(12, 'fmt '); bytes.setUint32(16, 16, true);
    bytes.setUint16(20, 1, true); bytes.setUint16(22, 1, true);
    bytes.setUint32(24, rate, true); bytes.setUint32(28, rate * 2, true);
    bytes.setUint16(32, 2, true); bytes.setUint16(34, 16, true);
    ascii(36, 'data'); bytes.setUint32(40, length * 2, true);
    channel.forEach((sample, i) => bytes.setInt16(44 + i * 2, Math.min(1, Math.max(-1, sample)) * 32767, true));
    return { url: URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' })), peaks: soundPeaks(channel) };
  }
  const clockText = seconds => Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds / 60) + ':' + pad(Math.floor(seconds % 60)) : '时长待载入';
  function soundPeaks(channel) {
    const bins = 32;
    const block = Math.ceil(channel.length / bins);
    return Array.from({ length: bins }, (_, i) => {
      let peak = 0;
      for (let j = i * block; j < Math.min((i + 1) * block, channel.length); j += 4) peak = Math.max(peak, Math.abs(channel[j]));
      return peak;
    });
  }
  const envelope = Array.from({ length: 32 }, (_, i) => Math.abs(Math.sin(i * 1.2) * Math.sin(i * .22 + .4)));
  function bars(peaks) {
    const scale = Math.max(.001, ...peaks);
    return peaks.map(peak => '<i style="--height:' + (9 + Math.round(85 * peak / scale)) + '%"></i>').join('');
  }
  const waveform = '<span class="edition-wave" aria-hidden="true">' + bars(envelope) + '</span>';

  function apothecary(page, main) {
    const demo = { id: 'studio:wind', type: 'audio', title: '窗边风铃', content: '一小段由本机合成的轻柔提示音。' };
    const audio = new Audio();
    let playing = '';
    let loaded = '';
    let objectUrl;
    let generation = 0;
    let rows = [];
    let peaks = null;
    let fallback = false;
    main.innerHTML = heading('Apothecary', '药剂铺 · 收藏方笺') +
      '<div class="edition-search"><input type="search" placeholder="搜索药名、内容或来源" aria-label="搜索收藏"><select aria-label="按类型筛选">' +
      '<option value="">全部</option>' + Object.entries(types).map(([value, label]) => '<option value="' + value + '">' + label + '</option>').join('') +
      '<option value="archive">已取消</option></select></div><div data-prescriptions></div><section data-sound-cabinet></section>' +
      '<div class="edition-row edition-depot-link">' + button('打开微信收藏夹', 'data-depot') +
      button('糖果罐', 'data-edition-open="bonbon"') +
      button('水晶球', 'data-edition-open="oracle"') + '</div>' + live;
    const search = main.querySelector('input');
    const filter = main.querySelector('select');
    const prescriptions = main.querySelector('[data-prescriptions]');
    const cabinet = main.querySelector('[data-sound-cabinet]');
    const details = document.createElement('dialog');
    details.className = 'edition-dialog';
    details.setAttribute('aria-label', '收藏方笺详情');
    main.append(details);

    function getRows() {
      const result = GroupCollection.prescriptions();
      const originals = GroupD.collectPhotos();
      const archived = read(key('archived_photos'), {});
      const favorites = GroupD.album.favorites();
      for (const src of favorites) {
        const photo = originals.find(photo => photo.src === src) || { src, title: '收藏照片' };
        result.push(photoRow(photo, false));
      }
      for (const [id, meta] of Object.entries(archived)) {
        const photo = originals.find(photo => photoId(photo) === id) || (meta.src ? { src: meta.src } : null);
        if (photo && !favorites.includes(photo.src)) result.push(photoRow({ ...photo, ...meta, localId: id, at: meta.archivedAt }, true));
      }
      return result;

      function photoRow(photo, archived) {
        return { item: { id: 'photo:' + photoId(photo), type: 'image', title: photo.title, content: photo.src, at: photo.at },
          source: '暗房 · ' + (photo.label || '相册'), archived, photo };
      }
    }
    function card(row, index) {
      const { item, source, archived } = row;
      const date = dateOf(item.at || item.tornAt) || (item.time && item.time !== '存' ? item.time : '日期未录');
      return '<article class="edition-rx' + (item.type === 'audio' ? ' edition-rx-audio' : '') + '">' +
        '<div class="edition-rx-top"><span>№ ' + esc(fingerprint(item.id).toUpperCase().padStart(6, '0')) + '</span><time>' + esc(date) + '</time></div>' +
        '<h3>' + esc(formulas[item.type] || formulas.text) + ' <small>' + esc(item.name || item.title || item.stickerName || types[item.type]) + '</small></h3>' +
        '<p>来源 · ' + esc([source, item.from].filter(Boolean).join(' / ')) + '</p>' +
        '<p class="edition-rx-note">用法 · ' + esc(item.type === 'image' ? '留下一格光影' : item.type === 'stub' ? '收好这程路的票根' : item.content) + '</p>' +
        (item.type === 'audio' ? '<div class="edition-sound">' + button('播放', 'data-sound="' + index + '" aria-label="播放 ' + esc(item.title || '声藏') + '"') +
          '<div>' + waveform + '<small><span data-sound-label>' + esc(audioFor(item).label) + '</span> · <span data-duration>' + clockText(audioFor(item).duration) + '</span></small></div></div>' : '') +
        '<div class="edition-rx-bottom">' + button('查看方笺', 'data-rx="' + index + '" aria-label="查看方笺 ' + esc(item.title || item.name || types[item.type]) + '"') +
        '<span class="edition-stamp">' + (archived ? '退藏' : '入藏') + '</span></div></article>';
    }
    function draw() {
      rows = getRows();
      const query = search.value.trim().toLowerCase();
      const mode = filter.value;
      const matches = rows.map((row, index) => ({ row, index })).filter(({ row }) => {
        const { item, source, archived } = row;
        const date = dateOf(item.at || item.tornAt) || item.time || '';
        return archived === (mode === 'archive') && (!mode || mode === 'archive' || item.type === mode) &&
          [formulas[item.type], item.type === 'image' ? '' : item.content, item.title, item.name, source, item.from, date].join(' ').toLowerCase().includes(query);
      });
      const paper = matches.filter(({ row }) => row.item.type !== 'audio');
      const sounds = matches.filter(({ row }) => row.item.type === 'audio');
      prescriptions.innerHTML = paper.length ? '<div class="edition-rx-grid">' + paper.map(({ row, index }) => card(row, index)).join('') + '</div>' :
        (mode === 'audio' ? '' : '<p class="edition-empty">' + (mode === 'archive' ? '暂时没有可恢复的方笺。' : query ? '没有匹配的方笺。' : '方笺还空着。试试收藏暗房的照片、聊天消息或水晶球的预言。') + '</p>');
      cabinet.hidden = !!mode && mode !== 'audio' && !(mode === 'archive' && sounds.length);
      cabinet.innerHTML = '<h2>声藏</h2>' + (sounds.length ? '<div class="edition-rx-grid">' + sounds.map(({ row, index }) => card(row, index)).join('') + '</div>' :
        (query || mode === 'archive' ? '<p class="edition-empty">没有匹配的声藏。</p>' :
          '<div class="edition-sound-sample"><p>没有收藏的声音。可以先试听本机合成的风铃。</p><div class="edition-sound">' +
          button('播放', 'data-sound="-1" aria-label="播放 窗边风铃"') +
          '<div>' + waveform + '<small>窗边风铃 · 合成试听 · 0:03</small></div></div>' +
          (rows.some(row => row.item.id === demo.id) ? '' : button('收藏风铃试听', 'data-save-demo')) + '</div>'));
      syncSound();
    }
    function syncSound() {
      main.querySelectorAll('[data-sound]').forEach(control => {
        const item = rows[Number(control.dataset.sound)]?.item || demo;
        const isPlaying = item.id === playing;
        const shell = control.closest('.edition-sound');
        const duration = shell.querySelector('[data-duration]');
        const current = loaded === item.id;
        const label = shell.querySelector('[data-sound-label]');
        if (label) label.textContent = current && fallback ? '合成提示音试听' : audioFor(item).label;
        if (duration && current && Number.isFinite(audio.duration)) duration.textContent = clockText(audio.duration);
        const wave = shell.querySelector('.edition-wave');
        const usePeaks = current && peaks;
        if (wave.peaks !== usePeaks) {
          wave.peaks = usePeaks;
          wave.innerHTML = bars(usePeaks || envelope);
        }
        control.textContent = isPlaying ? '暂停' : '播放';
        control.setAttribute('aria-label', control.textContent + ' ' + (item.title || '声藏'));
        shell.classList.toggle('is-playing', isPlaying);
        const progress = item.id === loaded && Number.isFinite(audio.duration) ? audio.currentTime / audio.duration : 0;
        shell.style.setProperty('--progress', (100 * progress) + '%');
      });
    }
    function stop() {
      generation++;
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      objectUrl = null;
      peaks = null;
      fallback = false;
      playing = loaded = '';
    }
    audio.onpause = audio.onended = () => { if (audio.paused) { playing = ''; syncSound(); } };
    audio.ontimeupdate = audio.onloadedmetadata = syncSound;
    async function play(item) {
      if (playing === item.id) { audio.pause(); return; }
      const clip = audioFor(item);
      if (loaded !== item.id) {
        stop();
        const attempt = generation;
        try {
          const rendered = clip.src ? null : await renderSound(clip.score);
          if (attempt !== generation) { if (rendered) URL.revokeObjectURL(rendered.url); return; }
          if (rendered) { objectUrl = rendered.url; peaks = rendered.peaks; }
          audio.src = clip.src || rendered.url;
          loaded = item.id;
          if (window.OfflineAudioContext && /^(blob:|data:audio\/)/i.test(clip.src)) {
            const context = new OfflineAudioContext(1, 1, 24000);
            fetch(clip.src).then(response => response.arrayBuffer()).then(buffer => context.decodeAudioData(buffer)).then(buffer => {
              if (attempt !== generation || fallback) return;
              peaks = soundPeaks(buffer.getChannelData(0));
              syncSound();
            }).catch(() => {});
          }
        } catch { status(page, '这台设备暂时无法生成试听音频。'); return; }
      }
      const attempt = generation;
      try { await audio.play(); }
      catch {
        if (attempt !== generation) return;
        if (clip.src && audio.error) {
          status(page, '原始音频暂不可用，正在生成合成试听。');
          try {
            const rendered = await renderSound(clip.score);
            if (attempt !== generation) { URL.revokeObjectURL(rendered.url); return; }
            if (objectUrl) URL.revokeObjectURL(objectUrl);
            fallback = true;
            objectUrl = rendered.url;
            peaks = rendered.peaks;
            audio.src = objectUrl;
            await audio.play();
            if (attempt !== generation) return;
            playing = item.id;
            status(page, '正在播放合成试听。');
            syncSound();
            return;
          } catch { if (attempt !== generation) return; }
        }
        status(page, '音频暂时无法播放，请重试。');
        return;
      }
      if (generation !== attempt) return;
      playing = item.id;
      status(page, clip.label + ' · ' + (item.title || '声藏'));
      syncSound();
    }
    function show(row) {
      const { item, source, archived, photo } = row;
      details.innerHTML = '<div class="edition-dialog-head"><h2>' + esc(formulas[item.type]) + '</h2>' +
        button('×', 'data-rx-close aria-label="关闭方笺" autofocus') + '</div>' +
        '<p>来源 · ' + esc([source, item.from].filter(Boolean).join(' / ')) + '</p>' +
        (item.type === 'image' && imageUrl(item.content) ? photoFrame({ src: imageUrl(item.content), title: item.title || '收藏影像' }) :
          '<p class="edition-rx-full">' + esc(item.type === 'stub' ? item.name : item.content) + '</p>') +
        button(archived ? '恢复收藏' : '取消收藏', 'data-rx-toggle') + '<p role="status"></p>';
      details.showModal();
      details.querySelector('[data-rx-close]').onclick = () => details.close();
      details.querySelector('[data-rx-toggle]').onclick = () => {
        const ok = photo ? setPhotoFavorite(photo, archived) : GroupCollection.setArchived(item.id, !archived);
        if (!ok) { details.querySelector('[role="status"]').textContent = '暂时无法更新收藏。'; return; }
        if (loaded === item.id) stop();
        details.close();
        draw();
        status(page, archived ? '收藏已恢复。' : '已取消收藏，可在「已取消」里恢复。');
        filter.focus({ preventScroll: true });
      };
    }
    search.oninput = draw;
    filter.onchange = draw;
    main.onclick = event => {
      const target = event.target.closest('button');
      if (!target) return;
      if (target.hasAttribute('data-rx')) show(rows[Number(target.dataset.rx)]);
      if (target.hasAttribute('data-sound')) play(rows[Number(target.dataset.sound)]?.item || demo);
      if (target.hasAttribute('data-save-demo') && GroupCollection.addChatFav({ ...demo, at: Date.now(), from: '声音药柜' })) { draw(); status(page, '风铃试听已收藏。'); }
      if (target.dataset.editionOpen) openEdition(target.dataset.editionOpen);
      if (target.hasAttribute('data-depot')) {
        if (NavigationManager.current()?.id === 'apothecary-from-wechat') NavigationManager.back();
        else AppManager.launch('wechat');
        GroupCollection.open();
      }
    };
    document.addEventListener('visibilitychange', pauseHidden);
    function pauseHidden() { if (document.hidden) audio.pause(); }
    draw();
    return () => {
      document.removeEventListener('visibilitychange', pauseHidden);
      stop();
      if (details.open) details.close();
    };
  }

  const town = [
    { id: 'bridge', x: 23, y: 69, name: '松针桥', description: '木桥下面是结了薄冰的小溪，桥头适合留下第一双脚印。' },
    { id: 'post', x: 26, y: 34, name: '白桦邮局', description: '把想念写在明信片上，投入嵌在白桦木里的黄铜邮筒。' },
    { id: 'bakery', x: 55, y: 54, name: '暖炉面包房', description: '窗玻璃起了雾。橱窗里还有一只撒糖的小圆面包。' },
    { id: 'lake', x: 76, y: 75, name: '鸢尾冰湖', description: '雪落在岸边的芦苇上。站在这里能听见冰下缓慢流动的水。' },
    { id: 'tower', x: 76, y: 24, name: '北星观景台', description: '走到坡顶，整座小镇的灯就都落在脚下了。' }
  ];
  const house = '<svg viewBox="0 0 66 57" aria-hidden="true"><ellipse class="edition-foundation" cx="33" cy="48" rx="29" ry="7"/>' +
    '<path class="edition-drift" d="M9 47Q12 37 24 39Q31 31 42 41Q54 38 58 47Z"/>' +
    '<g class="edition-house"><path fill="#9f7358" d="M15 28L33 12l18 16v19H15Z"/><path fill="#6a5248" d="M43 24h8v23h-8z"/>' +
    '<path fill="#634e4a" d="M44 9h6v16h-6z"/><path fill="#f7f2e8" d="M9 29L32 8l25 19-4 5L33 16 13 33Z"/>' +
    '<path fill="#55413d" d="M28 34h9v13h-9z"/><path fill="#ffe3a6" d="M19 29h7v7h-7zm22 0h6v7h-6z"/><path stroke="#9d683e" d="M22.5 29v7M44 29v7"/></g></svg>';
  const pinePaths = [[7, 36, 1], [12, 41, .75], [8, 48, .85], [12, 27, .7], [52, 18, 1.05], [57, 24, .8],
    [46, 22, .73], [87, 36, 1], [93, 40, .9], [91, 50, .72], [13, 81, .95], [17, 85, .72], [41, 84, .7], [47, 88, 1]];
  function snowtown(page, main) {
    let current = town[0].id;
    const load = () => ({ visits: [], notes: {}, ...read(key('snowtown'), {}) });
    main.innerHTML = heading('Snowtown', '雪地小镇 · 恋爱地图') +
      '<section class="edition-map" aria-label="小镇地图">' +
      '<svg class="edition-terrain" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><defs>' +
      '<linearGradient id="edition-snow" x2="0" y2="1"><stop stop-color="#b4c6cf"/><stop offset="1" stop-color="#f5efe4"/></linearGradient>' +
      '<filter id="edition-trail-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation=".75"/></filter>' +
      '<g id="edition-fir"><path fill="#657b74" d="M0 -9L3 -4H1.9L4.5 0H-4.5L-1.9 -4H-3Z"/><path fill="#ecf1e9" d="M0 -9L3 -4H1.6L.4 -5l-.9 1H-3Z"/><path stroke="#797067" stroke-width=".4" d="M0 0v1.8"/></g></defs>' +
      '<rect width="100" height="100" fill="url(#edition-snow)"/><path fill="#d7e0df" d="M0 22L14 5l9 9L38 1l19 16L69 4l16 14 15-9v20H0Z"/>' +
      '<path fill="#eef1e9" d="M0 29Q22 17 43 31T100 27V57Q61 38 39 57T0 55ZM0 73Q25 57 47 75T100 68v32H0Z"/>' +
      '<path fill="#b3ced4" d="M31 100c4-11 8-14-1-22S9 69 0 70v-5c14-1 24 3 35 9s11 17 3 26Z"/>' +
      '<path fill="#c5d9dc" stroke="#a8c8cc" stroke-width=".45" d="M67 86Q59 80 70 74T97 72Q105 79 95 86T67 86Z"/>' +
      '<path fill="none" stroke="#f9f7ed" stroke-width="1.6" d="M11 88Q17 80 23 69T26 34Q39 44 55 54T76 75M55 54Q69 39 76 24"/>' +
      '<path fill="none" stroke="#859a9e" stroke-width=".65" stroke-dasharray="1 1.9" d="M11 88Q17 80 23 69T26 34Q39 44 55 54T76 75M55 54Q69 39 76 24"/>' +
      pinePaths.map(([x, y, scale]) => '<use href="#edition-fir" transform="translate(' + x + ' ' + y + ') scale(' + scale + ')"/>').join('') +
      '<path data-trail-glow fill="none" stroke="#f4bd6a" stroke-width="2.4" filter="url(#edition-trail-glow)"/>' +
      '<path data-trail fill="none" stroke="#fff0ba" stroke-width=".85" stroke-linecap="round"/>' +
      '<path data-steps fill="none" stroke="#a16b35" stroke-width=".6" stroke-linecap="round" stroke-dasharray=".25 1.35"/></svg>' +
      '<span class="edition-compass" aria-hidden="true">↑<br>N</span>' +
      town.map(place => button(house + '<span>' + place.name + '</span>', 'data-place="' + place.id + '" style="--left:' + place.x + '%;--top:' + place.y + '%"')).join('') + '</section>' +
      '<div class="edition-progress"><span data-town-progress aria-live="polite"></span><progress max="' + town.length + '" aria-label="小镇探索进度"></progress></div>' +
      '<section class="edition-town-detail"></section>' + live;
    const detail = main.querySelector('.edition-town-detail');
    const pin = id => main.querySelector('[data-place="' + id + '"]');
    function draw(growing) {
      const { visits, notes } = load();
      const visited = visits.map(id => town.find(place => place.id === id)).filter(Boolean);
      const trail = visited.map((place, i) => {
        if (!i) return 'M' + place.x + ' ' + place.y;
        const prev = visited[i - 1];
        return 'Q' + ((prev.x + place.x) / 2 - 5) + ' ' + ((prev.y + place.y) / 2 + 8) + ' ' + place.x + ' ' + place.y;
      }).join(' ');
      main.querySelectorAll('[data-trail-glow], [data-trail], [data-steps]').forEach(path => path.setAttribute('d', trail));
      town.forEach(place => {
        const control = pin(place.id);
        const active = visits.includes(place.id);
        control.classList.toggle('is-visited', active);
        control.classList.toggle('is-growing', place.id === growing);
        control.setAttribute('aria-pressed', place.id === current);
        control.setAttribute('aria-label', place.name + '，' + (active ? '已点亮' : '未访问'));
      });
      main.querySelector('[data-town-progress]').textContent = '点亮 ' + visited.length + ' / ' + town.length + ' 间小屋';
      main.querySelector('progress').value = visited.length;
      const place = town.find(entry => entry.id === current);
      const active = visits.includes(place.id);
      detail.innerHTML = '<div class="edition-row"><h2>' + place.name + '</h2>' +
        button(active ? '取消去过' : '标记去过', 'data-visit aria-pressed="' + active + '"') + '</div><p>' + place.description + '</p>' +
        '<form><label>地点手记<textarea rows="2" maxlength="160" placeholder="留下一句话">' + esc(notes[current] || '') +
        '</textarea></label><button type="submit">保存手记</button></form>';
      detail.querySelector('[data-visit]').onclick = () => {
        const fresh = load();
        const index = fresh.visits.indexOf(current);
        if (index === -1) fresh.visits.push(current);
        else fresh.visits.splice(index, 1);
        if (!save(page, 'snowtown', fresh)) return;
        draw(index === -1 ? current : null);
        detail.querySelector('[data-visit]').focus({ preventScroll: true });
        status(page, index === -1 ? place.name + '的小屋亮灯了。' : '已取消去过，手记仍保留。');
      };
      detail.querySelector('form').onsubmit = event => {
        event.preventDefault();
        const fresh = load();
        fresh.notes[current] = detail.querySelector('textarea').value.trim();
        if (save(page, 'snowtown', fresh)) status(page, '地点手记已保存。');
      };
    }
    town.forEach(place => {
      pin(place.id).onclick = () => { current = place.id; draw(); status(page, '已选中' + place.name + '，可在地图下方查看。'); };
    });
    draw();
  }

  const sweets = [
    ['杏仁太妃', '今天的温柔，可以先分给自己一半。', '#d5a46a'],
    ['玫瑰软糖', '愿你喜欢的人，记得你喝茶时的小习惯。', '#cf7894'],
    ['青柚夹心', '等车的时候，也可以偷偷期待一件小事。', '#8eaa71'],
    ['葡萄琥珀糖', '把舍不得说的话写下来，糖纸会替你留一会儿。', '#9b83bb'],
    ['海盐牛奶糖', '你带来的好天气，有人记了一整天。', '#81aebd'],
    ['莓果硬糖', '今晚留一盏小灯，给还在回家路上的心情。', '#b95774'],
    ['蜜桃汽水糖', '有空一起走慢一点，听脚下的路讲完。', '#d88b70']
  ];
  function bonbon(page, main) {
    const jarCandy = Array.from({ length: 30 }, (_, i) => {
      const row = Math.floor(i / 6);
      return '<i class="edition-candy" style="--color:' + sweets[(i * 3 + row) % sweets.length][2] + ';--left:' + (8 + (i % 6) * 14 + (row % 2) * 3) + '%;--bottom:' +
        (7 + row * 14 + i % 3 * 2) + '%;--tilt:' + ((i * 41) % 101 - 50) + 'deg;--delay:' + (i % 5 * 22) + 'ms"></i>';
    }).join('');
    main.innerHTML = heading('Bonbon', '糖果罐 · 每日一糖') +
      button('<span class="edition-jar-lid" aria-hidden="true"></span><span class="edition-jar-glass" aria-hidden="true">' + jarCandy + '</span>',
        'class="edition-jar" data-jar aria-label="取今日糖果"') +
      '<div class="edition-row edition-sweet-actions">' + button('取一颗糖', 'data-sweet') + button('摇摇糖果罐', 'data-rattle') + '</div>' +
      '<div data-sweet-note aria-live="polite"></div><details class="edition-wrappers"><summary></summary><ol></ol></details>' + live;
    const jar = main.querySelector('[data-jar]');
    const claimButton = main.querySelector('[data-sweet]');
    const wrappers = main.querySelector('.edition-wrappers');
    let timer;
    let claiming = false;
    function rattle() {
      jar.classList.remove('is-rattling');
      void jar.offsetWidth;
      jar.classList.add('is-rattling');
    }
    function show() {
      const history = read(key('wrappers'), {});
      const today = day();
      const entry = history[today];
      const sweet = sweets[entry?.sweet];
      jar.classList.toggle('has-claimed', Boolean(entry));
      jar.setAttribute('aria-label', entry ? '摇晃糖果罐，今日已取' : '打开糖果罐，取今日糖果');
      claimButton.disabled = Boolean(entry) || claiming;
      claimButton.textContent = entry ? '今日已取 · 明日再来' : '取一颗糖';
      main.querySelector('[data-sweet-note]').innerHTML = sweet ?
        '<blockquote class="edition-sweet-note"><b>' + sweet[0] + '</b><p>' + sweet[1] + '</p></blockquote>' :
        '<p class="edition-empty">一天一颗，每到本地午夜换一张新的糖纸。</p>';
      const dates = Object.keys(history).sort().reverse();
      wrappers.querySelector('summary').textContent = '糖纸册 · ' + dates.length + ' 张';
      wrappers.querySelector('ol').innerHTML = dates.length ? dates.map(date => {
        const candy = sweets[history[date].sweet];
        return candy ? '<li><time>' + esc(date) + '</time><b>' + candy[0] + '</b><p>' + candy[1] + '</p></li>' : '';
      }).join('') : '<li>还没有糖纸。</li>';
      const midnight = new Date();
      midnight.setHours(24, 0, 0, 70);
      clearTimeout(timer);
      timer = setTimeout(show, +midnight - Date.now());
    }
    async function claim() {
      rattle();
      if (claiming) return;
      claiming = true;
      claimButton.disabled = true;
      const add = () => {
        const history = read(key('wrappers'), {});
        const today = day();
        if (history[today]) return;
        const last = Object.keys(history).filter(date => date < today).sort().at(-1);
        const choices = sweets.map((_, i) => i).filter(i => i !== history[last]?.sweet);
        history[today] = { sweet: choices[Math.floor(Math.random() * choices.length)] };
        if (save(page, 'wrappers', history)) status(page, '今天的糖纸已收进糖纸册。');
      };
      try {
        if (navigator.locks) await navigator.locks.request(key('wrappers'), add);
        else add();
      } catch { status(page, '糖果罐暂时打不开，请重试。'); }
      finally { claiming = false; if (page.isConnected && AppManager.getActiveId() === 'bonbon') show(); }
    }
    jar.onclick = claim;
    claimButton.onclick = claim;
    main.querySelector('[data-rattle]').onclick = rattle;
    gesture(jar, (dx, dy, distance) => {
      if (distance < 32 && Math.max(Math.abs(dx), Math.abs(dy)) < 32) return false;
      rattle();
      return true;
    }, null, false);
    function refreshVisible() { if (!document.hidden) show(); }
    function sync(event) { if (event.key === key('wrappers') || event.key === null) show(); }
    document.addEventListener('visibilitychange', refreshVisible);
    window.addEventListener('storage', sync);
    show();
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', refreshVisible);
      window.removeEventListener('storage', sync);
    };
  }

  const answers = [
    '先把窗打开一点，答案可能带着风声。',
    '想说的话适合今天说，声音轻一点也算。',
    '把那条没走过的小路留给明天的你。',
    '等第一口茶凉下来，再决定要不要转身。',
    '你在找的线索，可能藏在一件舍不得扔的小东西里。',
    '把纸翻面。刚才的犹豫，可以从另一边开始写。',
    '今晚少问一个为什么，多留十分钟听雨。',
    '先答应自己一件小事，剩下的交给日历。',
    '好消息已经在路上。把围巾系好，出门接它。',
    '去听一听熟悉的歌，留心它快结束时的那几秒。'
  ];
  function oracle(page, main) {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let last = read(key('oracle_last'), null);
    let answer = Number.isInteger(last) && answers[last] ? last : null;
    let revealTimer;
    let armed = false;
    let closed = false;
    let lastMotion = 0;
    let previous;
    main.innerHTML = heading('Oracle', '水晶球 · 摇一摇') +
      '<div class="edition-globe-stand"><div class="edition-globe" aria-hidden="true"><span class="edition-mist"></span>' +
      Array.from({ length: 44 }, (_, i) => '<i class="edition-flake" style="--x:' + (7 + i * 37 % 88) + '%;--y:' +
        (7 + i * 29 % 87) + '%;--size:' + (1 + i % 4) + 'px;--delay:' + (i % 8 * 24) + 'ms;--sway:' + ((i * 31) % 150 - 75) + 'px"></i>').join('') +
      '</div></div><div class="edition-row edition-oracle-actions">' + button('摇一摇', 'data-shake') +
      button('启用体感', 'data-motion aria-pressed="false"') + '</div>' +
      '<blockquote class="edition-prophecy" aria-live="polite"></blockquote>' +
      '<div class="edition-row edition-oracle-save">' + button('收藏这句预言', 'data-save-oracle') + '</div>' + live;
    const stand = main.querySelector('.edition-globe-stand');
    const globe = main.querySelector('.edition-globe');
    const prophecy = main.querySelector('.edition-prophecy');
    const motionButton = main.querySelector('[data-motion]');
    const saveButton = main.querySelector('[data-save-oracle]');
    const collectionId = () => 'oracle:' + answer;
    function display() {
      prophecy.textContent = answer === null ? '拖动水晶球，或按「摇一摇」，等雾散开。' : answers[answer];
      const active = answer !== null && GroupCollection.prescriptions().some(row => row.item.id === collectionId() && !row.archived);
      saveButton.disabled = answer === null || active;
      saveButton.textContent = active ? '已收入方笺' : '收藏这句预言';
    }
    function shake() {
      if (closed || revealTimer) return;
      const choices = answers.map((_, i) => i).filter(i => i !== last);
      answer = choices[Math.floor(Math.random() * choices.length)];
      last = answer;
      save(page, 'oracle_last', last);
      globe.classList.remove('is-shaken');
      void globe.offsetWidth;
      globe.classList.add('is-shaken');
      saveButton.disabled = true;
      prophecy.textContent = '雾正在散开…';
      function reveal() {
        revealTimer = null;
        display();
        prophecy.classList.remove('is-revealed');
        void prophecy.offsetWidth;
        prophecy.classList.add('is-revealed');
      }
      if (reduced.matches) reveal();
      else revealTimer = setTimeout(reveal, 485);
    }
    function motion(event) {
      const acceleration = event.acceleration;
      const gravity = event.accelerationIncludingGravity;
      let force = 0;
      if (acceleration?.x != null) force = Math.hypot(acceleration.x, acceleration.y, acceleration.z);
      else if (gravity?.x != null) {
        if (previous) force = Math.hypot(gravity.x - previous.x, gravity.y - previous.y, gravity.z - previous.z);
        previous = { x: gravity.x, y: gravity.y, z: gravity.z };
      }
      if (force < 10 || Date.now() - lastMotion < 1450) return;
      lastMotion = Date.now();
      shake();
    }
    motionButton.hidden = !window.DeviceMotionEvent || !isSecureContext;
    motionButton.onclick = async () => {
      if (armed) {
        window.removeEventListener('devicemotion', motion);
        armed = false;
      } else {
        try {
          if (typeof DeviceMotionEvent.requestPermission === 'function' && await DeviceMotionEvent.requestPermission() !== 'granted') {
            status(page, '体感权限未开启，仍可拖动或按按钮。');
            return;
          }
          if (closed) return;
          window.addEventListener('devicemotion', motion, { passive: true });
          armed = true;
          status(page, '可轻摇手机，也可拖动水晶球或按按钮。');
        } catch { status(page, '体感暂不可用，仍可拖动或按按钮。'); return; }
      }
      motionButton.setAttribute('aria-pressed', armed);
      motionButton.textContent = armed ? '关闭体感' : '启用体感';
    };
    main.querySelector('[data-shake]').onclick = shake;
    gesture(stand, (dx, dy, distance) => {
      if (distance < 30 && Math.max(Math.abs(dx), Math.abs(dy)) < 30) return false;
      shake();
      return true;
    }, (dx, dy) => {
      if (!reduced.matches) globe.style.transform = 'rotate(' + Math.max(-16, Math.min(16, (Math.abs(dx) >= Math.abs(dy) ? dx : dy) / 4)) + 'deg)';
    }, false);
    saveButton.onclick = () => {
      const result = GroupCollection.addChatFav({ id: collectionId(), type: 'oracle', title: '水晶球的来信',
        from: '水晶球', at: Date.now(), content: answers[answer] });
      status(page, result ? '预言已收入药剂铺。' : '暂时无法保存预言。');
      display();
    };
    display();
    return () => {
      closed = true;
      clearTimeout(revealTimer);
      window.removeEventListener('devicemotion', motion);
    };
  }

  function vinyl() {
    return '<div class="edition-vinyl"><h1 class="edition-title" lang="en">Vinyl</h1><p>黑胶唱盘 · 本机合成钢琴音</p>' +
      '<div class="edition-turntable" aria-hidden="true"><div class="edition-disc"><div class="edition-disc-label"><span>VINYL</span></div></div>' +
      '<svg class="edition-disc-ring" viewBox="0 0 290 290"><defs><path id="edition-groove-type" d="M145 145m0 127a127 127 0 1 1 0-254a127 127 0 1 1 0 254"/></defs>' +
      '<text><textPath href="#edition-groove-type" startOffset="50%" text-anchor="middle" data-vinyl-ring></textPath></text></svg>' +
      '<div class="edition-needle"></div></div></div>';
  }
  function updateVinyl(root, title, artist, index) {
    const ring = root.querySelector('[data-vinyl-ring]');
    if (!ring) return;
    const words = 'VINYL  ·  ' + [...title].slice(0, 30).join('') + '  /  ' + [...artist].slice(0, 22).join('');
    const label = root.querySelector('.edition-disc-label span');
    label.textContent = 'SIDE ' + pad(index + 1);
    if (ring.textContent !== words) ring.textContent = words;
  }
  function bindVinyl(root) {
    root.querySelector('[data-vinyl-open]').onclick = () => {
      GroupPiano.openNow();
      root.querySelector('[data-piano-act="play"]').focus({ preventScroll: true });
    };
    root.querySelector('[data-piano-act="close"]').addEventListener('click', () => root.querySelector('[data-vinyl-open]').focus({ preventScroll: true }));
    root.querySelectorAll('[data-piano-track]').forEach(row => row.addEventListener('click', () => {
      root.querySelector('[data-piano-act="play"]').focus({ preventScroll: true });
    }));
    root.querySelector('[data-vinyl-save]').onclick = () => {
      const track = GroupPiano.getState();
      const id = 'piano:' + track.index + ':' + fingerprint(track.title + track.artist);
      const saved = GroupCollection.addChatFav({ id, type: 'audio', title: track.title, content: track.artist, from: '黑胶唱盘', at: Date.now(), pianoIndex: track.index });
      root.querySelector('.edition-music-feedback').textContent = saved ? '已收入药剂铺的声藏。' :
        GroupCollection.prescriptions().some(row => row.item.id === id && !row.archived) ? '这段声音已经收藏。' : '暂时无法收藏这段声音。';
    };
  }

  const pages = [
    ['album', '相册 · 暗房', '暗房', '◈', darkroom],
    ['apothecary', '收藏 · 药剂铺', '药剂铺', '✥', apothecary],
    ['snowtown', '恋爱地图 · 雪地小镇', '雪地小镇', '❋', snowtown],
    ['music', '音乐 · 黑胶唱片', '黑胶唱片', '◉'],
    ['bonbon', '糖果罐 · 每日一糖', '糖果罐', '◇', bonbon],
    ['oracle', '水晶球 · 摇一摇', '水晶球', '✧', oracle]
  ];
  for (const [id, label, , , render] of pages) if (render) register(id, label, render);
  window.StarlightEditions = { openFavorites, vinyl, updateVinyl, bindVinyl };
})();
