(() => {
  'use strict';

  const fields = {
    movie_invite: [['title', '片名', 80], ['time', '时间', 60], ['place', '影院或地点', 80], ['note', '附言', 240, true]],
    postcard: [['from', '寄件人', 60], ['place', '寄出地点', 80], ['text', '背面题字', 400]],
    gift: [['item', '礼物名', 80], ['note', '寄语', 240, true]]
  };
  const labels = { movie_invite: '电影邀约', postcard: '明信片', gift: '礼物盒' };
  const english = { movie_invite: 'CINEMA', postcard: 'POSTCARD', gift: 'GIFT' };
  const prompt = [
    '【微信实物卡】当你想亲自邀约、寄明信片或送礼时，可在普通回复之后另起一行使用以下约定。每行一张，由用户决定是否收下；无须每轮发送。',
    '[[card:movie_invite|title=片名|time=周六 19:30|place=影院|note=一句话]]',
    '[[card:postcard|from=你的名字|place=寄出地点|text=背面题字]]',
    '[[card:gift|item=礼物名|note=寄语]]',
    '字段须有内容，note 可以省略。字段值用单行文字；需要竖线时用全角「｜」，不要在值中使用方括号。直接输出卡片，不加代码围栏，不复述格式。'
  ].join('\n');
  const postcardIllustration = '<svg viewBox="0 0 300 82" preserveAspectRatio="none" aria-hidden="true"><path fill="#b2c1b5" d="M0 61 33 31l25 10L94 17l48 34 39-9 42 13 42-25 35 27v25H0Z"/><path fill="#768f81" d="m0 62 49-8 42 14 40-28 48 25 35-11 41 15 45-16v29H0z"/><path fill="none" stroke="#f7e9cd" stroke-width="1" d="m0 75 37-4 27 4 35-1 30 3 61-5 32 2 31-3 47 1"/><circle cx="238" cy="23" r="11" fill="#c8a981"/></svg>';
  const tokenPrefix = '[[card:';
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const store = () => AppRegistry.wechat?.wxStore;
  const nowChat = () => store()?.sessions.find(session => session.id === store().currentChatId);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let drag = null;
  let cardCount = 0;

  function normalize(type, values) {
    if (!Object.hasOwn(fields, type)) return null;
    const data = {};
    for (const [key, , max, optional] of fields[type]) {
      const value = typeof values[key] === 'string' ? values[key].trim() : '';
      if ((!optional && !value) || value.length > max) return null;
      data[key] = value;
    }
    return data;
  }

  function parseReply(reply) {
    const cards = [];
    const text = String(reply ?? '').replace(/\[\[card:([^\[\]\r\n]+)\]\]/g, (token, body) => {
      const [type, ...parts] = body.split('|');
      if (!Object.hasOwn(fields, type)) return token;
      const values = Object.create(null);
      for (const part of parts) {
        const divider = part.indexOf('=');
        const field = divider > 0 ? part.slice(0, divider) : '';
        if (!fields[type].some(([name]) => name === field) || Object.hasOwn(values, field)) return token;
        values[field] = part.slice(divider + 1);
      }
      const data = normalize(type, values);
      if (!data) return token;
      cards.push({ type, data });
      return '';
    }).trim();
    return { text, cards };
  }

  // The placeholder is ephemeral. Buffer the marker until the final parser can validate it.
  function streamText(text) {
    const start = text.indexOf(tokenPrefix);
    if (start >= 0) return text.slice(0, start).trimEnd();
    for (let length = tokenPrefix.length - 1; length > 0; length--) {
      if (text.endsWith(tokenPrefix.slice(0, length))) return text.slice(0, -length);
    }
    return text;
  }

  function dataFor(message) {
    if (!message || !Object.hasOwn(fields, message.type)) return null;
    if (message.physicalCard) return normalize(message.type, message.physicalCard);
    if (message.type === 'gift') {
      const text = String(message.text || message.description || '').trim();
      return { item: String(message.item || (message.title && message.title !== '礼物' ? message.title : '一份心意')).slice(0, 80), note: text.slice(0, 240) };
    }
    return null;
  }

  function titleFor(type, data) {
    return data.title || data.item || data.place;
  }

  function summary(type, data) {
    return '[' + labels[type] + '] ' + titleFor(type, data) + (type === 'movie_invite' ? ' · ' + data.time : '');
  }

  function append(session, sender, card, meta = {}) {
    const data = normalize(card.type, card.data);
    if (!data) return null;
    const id = globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + '-' + (++cardCount).toString(36) + '-' + Math.random().toString(36).slice(2);
    const content = summary(card.type, data);
    const message = { ...meta, id: 'physical_' + id, sender, type: card.type, physicalCard: data, content, ts: Date.now(), time: '刚刚' };
    session.messages.push(message);
    return message;
  }

  function button(label, action, attributes = '') {
    return '<button type="button" data-physical-action="' + action + '" ' + attributes + '>' + label + '</button>';
  }

  function render(message, data) {
    const type = message.type;
    const state = message.physicalState || {};
    const number = String(message.id).replace(/[^a-z0-9]/gi, '').slice(-7).toUpperCase();
    let artwork;
    let controls;
    let status;
    if (type === 'movie_invite') {
      artwork = '<div class="physical-film"><h3>' + escape(data.title) + '</h3><dl><div><dt>时间</dt><dd>' + escape(data.time) +
        '</dd></div><div><dt>地点</dt><dd>' + escape(data.place) + '</dd></div></dl>' + note(data.note) + '</div>' +
        '<div class="physical-ticket"><span>ADMIT ONE</span><span aria-hidden="true" class="physical-barcode"></span><span>№ ' + number + '</span></div>';
      status = state.decision === 'accepted' ? '已接受 · 已入藏' : state.decision === 'declined' ? '已婉拒' : '待确认';
      controls = state.decision ? '' : button('接受邀约', 'accept', 'class="physical-primary"') + button('婉拒', 'decline');
    } else if (type === 'postcard') {
      artwork = '<div class="physical-postcard"><div class="physical-post-front"' + (state.flipped ? ' hidden' : '') + '>' +
        postcardIllustration + '<h3>' + escape(data.place) + '</h3><p>寄件人 · ' + escape(data.from) + '</p></div>' +
        '<div class="physical-post-back"' + (!state.flipped ? ' hidden' : '') + '><div class="physical-post-mark"><span>' + escape(data.place) + '</span><i aria-hidden="true">邮</i></div>' +
        '<blockquote>' + escape(data.text) + '</blockquote><p>' + escape(data.from) + ' 寄</p></div></div>';
      status = state.thanked ? '已回谢 · 已入藏' : state.collected ? '已收下 · 已入藏' : '待收下';
      controls = button(state.flipped ? '翻回正面' : '翻面读题字', 'flip', 'aria-expanded="' + Boolean(state.flipped) + '"') +
        (state.collected ? button(state.thanked ? '已回谢' : message.sender === '我' ? '标记已回谢' : '回谢', 'thank', state.thanked ? 'disabled' : '') :
          button('收下明信片', 'collect', 'class="physical-primary"'));
    } else {
      const phase = state.phase === 'open' || state.collected ? 'open' : state.phase === 'untied' ? 'untied' : 'tied';
      artwork = '<div class="physical-gift-scene" data-phase="' + phase + '"><div class="physical-box-back"></div>' +
        '<div class="physical-object-shadow"></div><button type="button" class="physical-object" data-physical-lift data-gc-no-press aria-label="提起或放回礼物" ' +
        (phase === 'open' && !state.collected ? '' : 'disabled') + '><span aria-hidden="true">✧</span><strong>' + escape(data.item) + '</strong></button>' +
        '<div class="physical-box-front"></div><div class="physical-lid"></div><div class="physical-ribbon" aria-hidden="true"><i></i><i></i><b></b></div></div>' +
        (phase === 'open' ? note(data.note) : '<p class="physical-note">拆开后查看礼物和寄语</p>');
      status = state.collected ? '已收下 · 已入藏' : phase === 'open' ? '已开盒，可拖动礼物' : phase === 'untied' ? '丝带已松开' : '等待拆封';
      controls = phase === 'tied' ? button('解开蝴蝶结', 'untie', 'class="physical-primary"') : phase === 'untied' ?
        button('掀开盒盖', 'open', 'class="physical-primary"') : button(state.collected ? '已收下' : '收下礼物', 'collect', 'class="physical-primary"' + (state.collected ? ' disabled' : ''));
    }
    return '<article class="physical-card" data-physical-type="' + type + '" data-physical-id="' + escape(message.id) + '" aria-label="' + labels[type] + '">' +
      '<div class="physical-card-heading"><span>' + labels[type] + '</span><strong lang="en">' + english[type] + '</strong></div>' +
      artwork + '<div class="physical-card-footer"><p role="status" tabindex="-1">' + status + '</p>' +
      (controls ? '<div class="physical-card-actions">' + controls + '</div>' : '') + '</div></article>';
  }

  function note(content) {
    return content ? '<p class="physical-note">' + escape(content) + '</p>' : '';
  }

  function collect(session, message, data) {
    const id = 'physical-card:' + session.id + ':' + message.id;
    const collection = window.GroupCollection;
    if (!collection) return false;
    const detail = message.type === 'movie_invite' ? [data.time, data.place, data.note] :
      message.type === 'postcard' ? [data.from + ' · ' + data.place, data.text] : [data.item, data.note];
    return collection.addPhysicalCard({
      id, type: message.type, title: titleFor(message.type, data), content: detail.filter(Boolean).join('\n'),
      from: message.sender || session.name || '', at: Date.now(), sessionId: session.id, messageId: message.id
    });
  }

  function replaceCard(card, message, data, focusAction, highlight) {
    const template = document.createElement('template');
    template.innerHTML = render(message, data);
    const updated = template.content.firstElementChild;
    if (highlight) updated.dataset.animate = highlight;
    card.replaceWith(updated);
    (updated.querySelector('[data-physical-action="' + focusAction + '"]:not(:disabled)') || updated.querySelector('[role="status"]')).focus({ preventScroll: true });
  }

  function handleAction(card, action) {
    const session = nowChat();
    const message = session?.messages.find(row => String(row.id) === card.dataset.physicalId);
    const data = message && dataFor(message);
    if (!data) return;
    const state = { ...message.physicalState };
    const type = message.type;
    let nextFocus = action;
    let highlight;
    let reply;
    if (type === 'movie_invite' && !state.decision && (action === 'accept' || action === 'decline')) {
      if (action === 'accept' && !collect(session, message, data)) return storageError();
      state.decision = action === 'accept' ? 'accepted' : 'declined';
    } else if (type === 'postcard' && action === 'flip') {
      state.flipped = !state.flipped;
      highlight = 'postcard';
    } else if (type === 'gift' && action === 'untie' && !state.phase && !state.collected) {
      state.phase = 'untied';
      nextFocus = 'open';
      highlight = 'ribbon';
    } else if (type === 'gift' && action === 'open' && state.phase === 'untied' && !state.collected) {
      state.phase = 'open';
      nextFocus = 'collect';
      highlight = 'lid';
    } else if (action === 'collect' && !state.collected && (type === 'postcard' || (type === 'gift' && state.phase === 'open'))) {
      if (!collect(session, message, data)) return storageError();
      state.collected = true;
      nextFocus = 'thank';
    } else if (type === 'postcard' && action === 'thank' && state.collected && !state.thanked) {
      state.thanked = true;
      const id = 'physical_thanks_' + message.id;
      if (message.sender !== '我' && !session.messages.some(row => row.id === id)) {
        const content = '谢谢你寄来的明信片，我收下了。';
        reply = { id, sender: '我', type: 'text', content, time: '刚刚' };
      }
    } else return;

    const previous = message.physicalState;
    const previousPreview = session.preview;
    const previousTime = session.lastTime;
    message.physicalState = state;
    if (reply) {
      session.messages.push(reply);
      session.preview = reply.content;
      session.lastTime = '刚刚';
    }
    if (!store()?._persist()) {
      message.physicalState = previous;
      if (reply) {
        session.messages.pop();
        session.preview = previousPreview;
        session.lastTime = previousTime;
      }
      return storageError();
    }
    if (reply) {
      WeChatAppEngine.renderUpdates();
      document.getElementById('wx-msg-stream-container')?.querySelector('[data-mid="' + CSS.escape(reply.id) + '"]')?.scrollIntoView({ block: 'nearest' });
    } else replaceCard(card, message, data, nextFocus, highlight);
  }

  function storageError() {
    WeChatAppEngine.triggerToast('本机保存失败，请腾出存储空间后重试。');
  }

  function composerFields(type) {
    return fields[type].map(([key, label, max, optional]) => {
      const multiline = key === 'text' || key === 'note';
      const attrs = 'name="' + key + '" maxlength="' + max + '"' + (optional ? '' : ' required');
      return '<label>' + label + (optional ? '（选填）' : '') +
        (multiline ? '<textarea rows="2" ' + attrs + '></textarea>' : '<input type="text" ' + attrs + '>') + '</label>';
    }).join('');
  }

  function openComposer(initial = 'movie_invite') {
    const active = nowChat();
    if (!active || document.querySelector('.physical-composer')) return;
    WeChatAppEngine.hideExtPanels();
    const dialog = document.createElement('dialog');
    dialog.className = 'physical-composer';
    dialog.setAttribute('aria-labelledby', 'physical-composer-title');
    dialog.innerHTML = '<div class="physical-composer-head"><h2 id="physical-composer-title">寄一张实物卡</h2>' +
      '<button type="button" class="physical-close" aria-label="关闭">×</button></div>' +
      '<form><label>卡片类型<select name="type">' + Object.entries(labels).map(([value, label]) =>
        '<option value="' + value + '">' + label + '</option>').join('') +
      '</select></label><div class="physical-compose-fields"></div><button type="submit" class="physical-primary">发送实物卡</button></form>';
    document.getElementById('wx-app-root').append(dialog);
    const form = dialog.querySelector('form');
    const select = form.elements.type;
    if (Object.hasOwn(fields, initial)) select.value = initial;
    const show = () => { form.querySelector('.physical-compose-fields').innerHTML = composerFields(select.value); };
    select.onchange = show;
    dialog.querySelector('.physical-close').onclick = () => dialog.close();
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (nowChat() === active) document.getElementById('wx-plus-btn')?.focus({ preventScroll: true });
    }, { once: true });
    form.onsubmit = event => {
      event.preventDefault();
      if (nowChat() !== active) return dialog.close();
      const values = Object.fromEntries(new FormData(form));
      for (const [key, , , optional] of fields[select.value]) {
        if (!optional && !values[key].trim()) {
          form.elements[key].setCustomValidity('请填写内容');
          form.elements[key].addEventListener('input', () => { form.elements[key].setCustomValidity(''); }, { once: true });
          form.elements[key].reportValidity();
          return;
        }
      }
      const oldPreview = active.preview;
      const oldTime = active.lastTime;
      const card = append(active, '我', { type: select.value, data: values });
      if (!card) return;
      active.preview = card.content;
      active.lastTime = card.time;
      if (!store()?._persist()) {
        active.messages.pop();
        active.preview = oldPreview;
        active.lastTime = oldTime;
        return storageError();
      }
      dialog.close();
      WeChatAppEngine.renderUpdates();
      const stream = document.getElementById('wx-msg-stream-container');
      if (stream) stream.scrollTop = stream.scrollHeight;
    };
    show();
    dialog.showModal();
    select.focus();
  }

  function lift(scene, x, y, tilt) {
    const height = Math.min(140, Math.hypot(x * .4, Math.max(0, -y)));
    scene.style.setProperty('--lift-x', x + 'px');
    scene.style.setProperty('--lift-y', y + 'px');
    scene.style.setProperty('--lift-tilt', tilt + 'deg');
    scene.style.setProperty('--shadow-x', x * .38 + 'px');
    scene.style.setProperty('--shadow-scale', 1 + height / 120);
    scene.style.setProperty('--shadow-opacity', .44 - height / 430);
  }

  function startDrag(event) {
    const object = event.target.closest('[data-physical-lift]:not(:disabled)');
    if (!object || !event.isPrimary || event.button !== 0 || drag) return;
    event.preventDefault();
    const scene = object.closest('.physical-gift-scene');
    const stream = object.closest('#wx-msg-stream-container');
    if (!stream) return;
    const pinned = stream.scrollTop;
    const freeze = () => { if (stream.scrollTop !== pinned) stream.scrollTop = pinned; };
    const blockWheel = wheel => wheel.preventDefault();
    drag = { id: event.pointerId, object, scene, stream, originX: event.clientX, originY: event.clientY,
      lastX: event.clientX, lastY: event.clientY, freeze, blockWheel };
    object.setPointerCapture(event.pointerId);
    object.addEventListener('lostpointercapture', endDrag, { once: true });
    scene.classList.remove('is-key-lifted');
    scene.classList.add('is-dragging');
    stream.classList.add('physical-scroll-lock');
    stream.addEventListener('scroll', freeze);
    stream.addEventListener('wheel', blockWheel, { passive: false });
  }

  function moveDrag(event) {
    if (!drag || event.pointerId !== drag.id) return;
    event.preventDefault();
    const clamp = (value, minimum, maximum) => Math.min(maximum, Math.max(minimum, value));
    const dx = event.clientX - drag.originX;
    const dy = event.clientY - drag.originY;
    const horizontalSpeed = event.clientX - drag.lastX;
    const verticalSpeed = event.clientY - drag.lastY;
    const tilt = reducedMotion.matches ? 0 : clamp(dx * .13 + horizontalSpeed * .8 + verticalSpeed * .2, -20, 20);
    const frame = drag.stream.getBoundingClientRect();
    const origin = drag.scene.getBoundingClientRect();
    const left = Math.max(-120, frame.left - origin.left - 12);
    const right = Math.min(120, frame.right - origin.right + 12);
    lift(drag.scene, clamp(dx, Math.min(left, 0), Math.max(right, 0)), clamp(dy, -145, 26), tilt);
    drag.lastX = event.clientX;
    drag.lastY = event.clientY;
    drag.freeze();
  }

  function endDrag(event) {
    if (!drag || (event && event.pointerId !== drag.id)) return;
    const { scene, stream, object, id, freeze, blockWheel } = drag;
    drag = null;
    stream.classList.remove('physical-scroll-lock');
    stream.removeEventListener('scroll', freeze);
    stream.removeEventListener('wheel', blockWheel);
    scene.classList.remove('is-dragging');
    if (object.hasPointerCapture(id)) object.releasePointerCapture(id);
    lift(scene, 0, 0, 0);
  }

  document.addEventListener('pointerdown', startDrag);
  document.addEventListener('pointermove', moveDrag, { passive: false });
  document.addEventListener('pointerup', endDrag);
  document.addEventListener('pointercancel', endDrag);
  window.addEventListener('blur', () => endDrag());
  document.addEventListener('visibilitychange', () => { if (document.hidden) endDrag(); });
  document.addEventListener('click', event => {
    const action = event.target.closest('[data-physical-action]');
    if (action) handleAction(action.closest('[data-physical-type]'), action.dataset.physicalAction);
    const liftButton = event.target.closest('[data-physical-lift]:not(:disabled)');
    if (!liftButton || event.detail !== 0) return;
    const scene = liftButton.closest('.physical-gift-scene');
    const raised = scene.classList.toggle('is-key-lifted');
    lift(scene, 0, raised ? -48 : 0, raised && !reducedMotion.matches ? -7 : 0);
    liftButton.setAttribute('aria-label', raised ? '放回礼物' : '提起礼物');
  });
  window.StarlightPhysicalCards = { prompt, parseReply, streamText, append, render, dataFor, escape, openComposer, finishDrag: () => endDrag() };
})();
