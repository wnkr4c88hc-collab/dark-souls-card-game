/* Optional reward picker for the existing local campaign engine, v0.7.6. */
(() => {
  'use strict';
  const version = 'Alpha 0.7.6';
  const tier = stage => ({3: 2, 4: 5})[stage];
  const eligible = price => stamina.filter(entry => entry.price === price);
  const pending = () => {
    const q = s?.choice076;
    return q && q.stage === s.rests + 1 && q.price === tier(q.stage) ? q : null;
  };
  const escape = x => String(x).replace(/[&<>"']/g, ch =>
    ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);

  // Convert only a newly issued random reward, leaving previous saves untouched.
  const originalRest = rest;
  rest = function (...args) {
    if (pending()) return;
    const before = s?.rests;
    const result = originalRest.apply(this, args);
    const stage = s.rests + 1, price = tier(stage);
    if (s.rests !== before + 1 || !price || !eligible(price).length) return result;
    const previous = s.bonfireReward075;
    if (previous?.stage === stage && previous.card) {
      const i = s.pool.findIndex(c => c === previous.card);
      if (i < 0) return result; // never issue an extra reward on inconsistent state
      s.pool.splice(i, 1);
      const j = s.log.indexOf('篝火報酬：' + previous.card.n);
      if (j >= 0) s.log.splice(j, 1);
      s.bonfireReward075 = null;
    }
    s.choice076 = {stage, price, selected: null};
    return result;
  };

  const originalView = bonfireView075;
  bonfireView075 = function (...args) {
    const result = originalView.apply(this, args);
    const q = pending();
    if (!q) return result;
    const options = eligible(q.price);
    return result + '<section class="choice076"><h3>スタミナ報酬を選択</h3>' +
      '<p class="muted">' + q.price + 'ソウル相当のカードから1枚 ／ 支払い不要</p>' +
      '<div class="choice076-grid">' + options.map((c,i) =>
        '<button type="button" class="deckrow069 choice076-card" data-a="choice076:' + i +
        '" aria-pressed="' + (q.selected === i) + '"><div class="deckhead069"><b>' +
        escape(c.n) + '</b></div>' + (deckCosts068(c) || '') +
        '<small>' + (q.selected === i ? '✓ 選択中' : '選択する') + '</small></button>').join('') +
      '</div>' + btn('選択した1枚を獲得','choice076-confirm',
        !Number.isInteger(q.selected) || !options[q.selected],'primary') +
      '<p class="muted">獲得後、共有倉庫に保管されます。</p></section>';
  };

  app.addEventListener('click', e => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    const q = pending();
    if (!q || !a) return;
    if (a === 'resume' || a === 'rest') {
      e.preventDefault(); e.stopImmediatePropagation(); return;
    }
    if (!a.startsWith('choice076')) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (s.screen !== 'bonfire') return;
    const options = eligible(q.price);
    if (a === 'choice076-confirm') {
      const c = Number.isInteger(q.selected) && options[q.selected];
      if (!c) return;
      const gained = card(c.n,c.t);
      s.pool.push(gained);
      s.bonfireReward075 = {stage:q.stage,card:gained};
      s.choice076 = null;
      log('篝火報酬：' + gained.n);
    } else {
      const match = /^choice076:(\d+)$/.exec(a);
      if (!match || !options[Number(match[1])]) return;
      const i = Number(match[1]);
      q.selected = q.selected === i ? null : i;
    }
    render();
  }, true);

  const versionText = () => {
    const walker = document.createTreeWalker(app, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const n = walker.currentNode;
      if (n.nodeValue.includes('Alpha 0.7.5')) n.nodeValue = n.nodeValue.replaceAll('Alpha 0.7.5',version);
    }
  };
  const originalRender = render;
  render = function (...args) {
    const result = originalRender.apply(this,args);
    if (pending() && s.screen === 'bonfire') {
      const resume = app.querySelector('[data-a="resume"]');
      if (resume) {
        resume.disabled = true;
        resume.title = '先にスタミナ報酬を獲得してください';
      }
    }
    versionText(); return result;
  };
  const originalTitle = title;
  title = function (...args) {
    const result = originalTitle.apply(this,args);
    versionText(); return result;
  };
  const style = document.createElement('style');
  style.textContent = '.choice076{border:1px solid #a58b53;padding:14px;border-radius:8px;margin:10px 0}.choice076-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,145px),1fr));gap:8px;margin:12px 0}.choice076-card{width:100%;text-align:left;min-width:0;white-space:normal;cursor:pointer}.choice076-card[aria-pressed="true"]{outline:2px solid #e1c891;background:#393126;color:#fff}.choice076-card small{display:block;margin-top:6px}.choice076>.primary{width:100%}';
  document.head.append(style);
  versionText();
})();
