/* Independent launcher. Does not touch any game state or local save. */
(() => {
  const app = document.querySelector('main');
  if (!app) return;
  function refresh() {
    const w = document.createTreeWalker(app, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      const n = w.currentNode;
      if (/Alpha (?:0\.7\.[56789]|0\.8\.[0123456])/.test(n.nodeValue))
        n.nodeValue = n.nodeValue.replace(/Alpha (?:0\.7\.[56789]|0\.8\.[0123456])/g, 'Alpha 0.8.7');
    }
    const newGame = app.querySelector('[data-a="setup"]');
    if (!newGame || app.querySelector('#online-launcher087')) return;
    const b = document.createElement('button');
    b.id = 'online-launcher087';
    b.type = 'button';
    b.textContent = 'ONLINE MULTIPLAYER';
    b.addEventListener('click', () => location.assign('./online.html'));
    newGame.after(b);
  }
  refresh();
  new MutationObserver(refresh).observe(app,{childList:true,subtree:true,characterData:true});
})();
