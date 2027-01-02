/* Independent launcher. Does not touch any game state or local save. */
(() => {
  const app = document.querySelector('main');
  if (!app) return;
  function refresh() {
    const w = document.createTreeWalker(app, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      const n = w.currentNode;
      if (!n.nodeValue.includes('Alpha 0.9.11') && /Alpha (?:0\.7\.[56789]|0\.8\.[0123456789](?:\.\d+)?|0\.9\.\d+(?:\.\d+)?)/.test(n.nodeValue))
        n.nodeValue = n.nodeValue.replace(/Alpha (?:0\.7\.[56789]|0\.8\.[0123456789](?:\.\d+)?|0\.9\.\d+(?:\.\d+)?)/g, 'Alpha 0.9.11');
    }
    const newGame = app.querySelector('[data-a="setup"]');
    if (!newGame || app.querySelector('#online-launcher088')) return;
    const b = document.createElement('button');
    b.id = 'online-launcher088';
    b.type = 'button';
    b.textContent = 'ONLINE MULTIPLAYER';
    b.addEventListener('click', () => location.assign('./online.html?v=09110'));
    newGame.after(b);
  }
  refresh();
  new MutationObserver(refresh).observe(app,{childList:true,subtree:true,characterData:true});
})();
