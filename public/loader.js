/* Rising Tide chat loader (about 2 KB). Put this one tag on the site instead of widget.js:
 *   <script src="https://risingtide-widget.ryoung-f9b.workers.dev/loader.js" defer></script>
 * It draws a stand-in chat bubble right away and downloads the full chat (about 1 MB) only
 * after the page has finished loading and the guest scrolls, touches or moves the mouse, or
 * when they tap the bubble (then the chat opens as soon as it arrives). So the chat never
 * slows the first view of the page or its Book Now buttons. */
(function () {
  if (window.RTE_CHAT_LAZY) return;
  window.RTE_CHAT_LAZY = true;
  var me = document.currentScript;
  var base = (me && me.src ? me.src : location.href).replace(/[^/]*(\?.*)?$/, '');
  var ver = me && me.src && me.src.indexOf('?') > 0 ? me.src.slice(me.src.indexOf('?')) : '';
  var phone = window.matchMedia && window.matchMedia('(max-width: 767px)').matches;
  var state = 'idle', wantOpen = false, btn;

  function bubble() {
    btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('aria-label', 'Chat with us');
    btn.title = 'Chat with us';
    btn.style.cssText = 'position:fixed;right:20px;bottom:' + (phone ? 90 : 20) + 'px;width:60px;height:60px;border:0;border-radius:50%;' +
      'background:#0A6E76;box-shadow:0 4px 14px rgba(0,0,0,.25);cursor:pointer;z-index:9999999;padding:0;display:flex;align-items:center;justify-content:center';
    btn.innerHTML = '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';
    btn.addEventListener('click', function () {
      wantOpen = true;
      btn.style.opacity = '0.7';
      load();
    });
    document.body.appendChild(btn);
  }

  function load() {
    if (state !== 'idle') return;
    state = 'loading';
    stopWatching();
    window.process = window.process || { env: { NODE_ENV: 'production' } };
    window.global = window.global || window;
    var s = document.createElement('script');
    s.src = base + 'widget.js' + ver;
    s.async = true;
    s.onload = function () {
      state = 'ready';
      if (window.RisingTideChat) window.RisingTideChat.mount(wantOpen);
      // The real bubble draws in its own frame a moment later; then drop the stand-in.
      setTimeout(function () { if (btn) btn.remove(); }, wantOpen ? 400 : 900);
    };
    s.onerror = function () { state = 'idle'; if (btn) btn.style.opacity = '1'; };
    document.head.appendChild(s);
  }

  var evs = ['scroll', 'pointerdown', 'pointermove', 'keydown', 'touchstart'];
  function onFirst() { load(); }
  function watch() { evs.forEach(function (e) { window.addEventListener(e, onFirst, { passive: true, once: true }); }); }
  function stopWatching() { evs.forEach(function (e) { window.removeEventListener(e, onFirst); }); }

  function start() {
    bubble();
    // Wait a beat after load so the page's own scripts (FareHarbor, analytics) go first.
    setTimeout(watch, 1500);
  }
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
})();
