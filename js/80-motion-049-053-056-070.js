/* Motion #049/#053/#056/#070 动效共享层（Shohei Ohtaki）。
 * 只管动效，不管内容：#049 弹窗关闭动画、#056 Toast 退出。#053 下拉是纯 CSS（css/42，
 * 字段/chevron/选项），#056 入场与时间条、#070 加载器在 css/16/css/18 + 各调用处。
 * 用法与 BS051（js/79）同款：弹窗关闭走 Modal049.closeAnimated(窗口, 遮罩, done)，
 * Toast 到时走 Toast056.exit(元素, done)。减弱动效时直接调 done，不播动画。 */
(function () {
  'use strict';
  var CLOSE_MS = 280; /* #049 关闭 0.28s easeInOutCubic */
  var EXIT_MS = 350; /* #056 退出 0.35s easeInOutCubic */
  var SHOW_MS = 1800; /* #056 时间条 1.8s，也是 Toast 可见时长 */

  function reducedMotion() {
    try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
    catch (e) { return false; }
  }

  /* #049 关闭：窗口 scale 1→.9 + 透明度 1→0、遮罩 .42→0，0.28s easeInOutCubic（.m049-win-out / .m049-scrim-out，css/16）。
   * 已在关时再调：done 排队，等同一趟动画结束一起调（与 BS051.closeAnimated 同款）。 */
  function closeAnimated(win, scrim, done) {
    if (typeof done !== 'function') done = function () {};
    if (!win || reducedMotion()) { done(); return; }
    if (win.__m049Closing) {
      (win.__m049DoneQ = win.__m049DoneQ || []).push(done);
      return;
    }
    win.__m049Closing = true;
    win.__m049DoneQ = [done];
    win.classList.remove('m049-win');
    win.classList.add('m049-win-out');
    if (scrim) {
      scrim.classList.remove('m049-scrim-in');
      scrim.classList.add('m049-scrim-out');
    }
    setTimeout(function () {
      var q = win.__m049DoneQ || [];
      win.__m049DoneQ = [];
      q.forEach(function (fn) { try { fn(); } catch (e) {} });
      var q2 = win.__m049DoneQ || [];
      win.__m049DoneQ = null;
      win.__m049Closing = false;
      win.classList.remove('m049-win-out');
      if (scrim) scrim.classList.remove('m049-scrim-out');
      /* 入场类加回去：常驻弹窗（如 b-widget-modal）下次打开还要播入场；done 里一般已摘 display，动画不会误播。 */
      win.classList.add('m049-win');
      if (scrim) scrim.classList.add('m049-scrim-in');
      q2.forEach(function (fn) { try { fn(); } catch (e) {} });
    }, CLOSE_MS);
  }

  /* #056 退出：0.35s easeInOutCubic（.m056-out，css/16），结束调 done（一般是移除节点/收起）。 */
  function toastExit(el, done) {
    if (typeof done !== 'function') done = function () {};
    if (!el || reducedMotion()) { done(); return; }
    el.classList.add('m056-out');
    setTimeout(function () {
      el.classList.remove('m056-out');
      done();
    }, EXIT_MS);
  }

  /* 覆盖层弹窗的关闭：在 overlay 里按选择器找窗口，播 #049 关闭动画，结束调 done。
   * 找不到窗口或减弱动效时直接调 done（不播动画）。 */
  function closeOverlay(overlay, boxSel, done) {
    if (typeof done !== 'function') done = function () {};
    var box = null;
    try { box = overlay && overlay.querySelector(boxSel || '.m049-win'); } catch (e) {}
    if (box) closeAnimated(box, overlay, done);
    else done();
  }

  window.Modal049 = { closeAnimated: closeAnimated, closeOverlay: closeOverlay, CLOSE_MS: CLOSE_MS };
  window.Toast056 = { exit: toastExit, SHOW_MS: SHOW_MS, EXIT_MS: EXIT_MS };
})();
