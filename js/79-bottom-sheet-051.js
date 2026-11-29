/* #051 底部半页动效共享层（Motion Prompt #051，Shohei Ohtaki）。
 * 只管动效，不管半页内容：开场 0.4s easeOutCubic、遮罩 rgba(18,20,28,.36)、
 * 把手 52×6、下滑关闭 easeInOutCubic。各半页只改三行接入：半页加 bs051 类、
 * 容器加 bs051-scrim 类、打开后 BS051.attach(半页, { onClose })。 */
(function () {
  'use strict';
  var CLOSE_MS = 400;
  var EASE_OUT = 'cubic-bezier(.215,.61,.355,1)'; /* easeOutCubic */
  var EASE_IN_OUT = 'cubic-bezier(.645,.045,.355,1)'; /* easeInOutCubic */

  function reducedMotion() {
    try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
    catch (e) { return false; }
  }

  /* 下滑关闭：只从把手拖（.bs051-grab / .fb-sheet-handle / .gv-sheet-grab），不跟半页里的滚动打架。
   * 下滑超 1/4  sheet 高或速度 > 0.45px/ms 就关，否则弹回。 */
  function attach(sheet, opts) {
    if (!sheet || sheet.__bs051) return false;
    opts = opts || {};
    if (typeof opts.onClose !== 'function') return false;
    sheet.__bs051 = true;
    var grab = sheet.querySelector('.bs051-grab,.fb-sheet-handle,.gv-sheet-grab');
    if (!grab) return true; /* 无把手：只提供 closeAnimated，不绑拖动 */
    var startY = 0, startT = 0, dy = 0, dragging = false;
    grab.addEventListener('pointerdown', function (e) {
      if (e.button != null && e.button !== 0) return;
      dragging = true; dy = 0; startY = e.clientY; startT = Date.now();
      sheet.style.transition = 'none';
      try { grab.setPointerCapture(e.pointerId); } catch (err) {}
      e.preventDefault();
    });
    grab.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      dy = Math.max(0, e.clientY - startY);
      sheet.style.transform = 'translateY(' + dy + 'px)';
    });
    var end = function () {
      if (!dragging) return;
      dragging = false;
      var dt = Math.max(1, Date.now() - startT);
      var v = dy / dt;
      var h = sheet.getBoundingClientRect().height || 0;
      if (dy > h * 0.25 || v > 0.45) { closeAnimated(sheet, opts.onClose, opts.scrim); return; }
      sheet.style.transition = 'transform ' + CLOSE_MS + 'ms ' + EASE_OUT;
      sheet.style.transform = '';
      var clear = function () { sheet.style.transition = ''; sheet.removeEventListener('transitionend', clear); };
      sheet.addEventListener('transitionend', clear);
      setTimeout(clear, CLOSE_MS + 50);
    };
    grab.addEventListener('pointerup', end);
    grab.addEventListener('pointercancel', end);
    return true;
  }

  /* 带下滑动画关闭：半页 easeInOutCubic 滑出（transition 从当前位置起滑，拖动松手后不回跳），
   * 遮罩同步淡出，400ms 后调 done（一般是移除节点）。已在关时再调：done 排队，等同一趟动画结束一起调。 */
  function closeAnimated(sheet, done, scrim) {
    if (typeof done !== 'function') done = function () {};
    if (!sheet || reducedMotion()) { done(); return; }
    if (sheet.__bs051Closing) {
      (sheet.__bs051DoneQ = sheet.__bs051DoneQ || []).push(done);
      return;
    }
    sheet.__bs051Closing = true;
    sheet.__bs051DoneQ = [done];
    sheet.classList.remove('bs051');
    void sheet.offsetWidth;
    sheet.style.transition = 'transform ' + CLOSE_MS + 'ms ' + EASE_IN_OUT;
    sheet.style.transform = 'translateY(102%)';
    if (scrim) scrim.classList.add('bs051-scrim-out');
    setTimeout(function () {
      /* 先调 done：done 里若再调 closeAnimated（例如 onClose 就是该半页的关闭函数），
       * 此时仍在关，回调排进 Q，不再开第二趟动画；这趟结束立即执行。 */
      var q = sheet.__bs051DoneQ || [];
      sheet.__bs051DoneQ = [];
      q.forEach(function (fn) { try { fn(); } catch (e) {} });
      var q2 = sheet.__bs051DoneQ || [];
      sheet.__bs051DoneQ = null;
      sheet.__bs051Closing = false;
      if (scrim) scrim.classList.remove('bs051-scrim-out');
      sheet.style.transition = '';
      sheet.style.transform = '';
      q2.forEach(function (fn) { try { fn(); } catch (e) {} });
    }, CLOSE_MS);
  }

  window.BS051 = { attach: attach, closeAnimated: closeAnimated, CLOSE_MS: CLOSE_MS };
})();
