/* Alpha 0.5.7 — interface and local-party improvements.
   Load after the existing engine; no game content or artwork is included. */
(() => {
  "use strict";
  if (typeof app === "undefined" || typeof render !== "function") return;

  const style = document.createElement("style");
  style.textContent = `
    html, .hand { overflow-anchor: none; }
    .hand { scroll-snap-type:none!important; justify-content:flex-start!important; }
    .hand .playing { scroll-snap-align:none!important; }
    .phase-banner { position:fixed; inset:0; z-index:100; display:grid; place-items:center; pointer-events:auto; animation:phasefade 1.2s both; }
    .phase-banner div { width:100%; text-align:center; padding:24px 0; background:linear-gradient(90deg,transparent,#080807 18%,#080807 82%,transparent); font:clamp(22px,6vw,42px) Georgia,serif; letter-spacing:.12em; color:#dac7a5; }
    .phase-banner.enemy div {color:#cf7764;}
    .phase-banner small {display:block;font:13px sans-serif; margin-top:8px; color:inherit;}
    @keyframes phasefade {0%,100%{opacity:0} 18%,78%{opacity:1}}
    .phase-label {text-align:center;color:#dac7a5;font:14px Georgia,serif;letter-spacing:.1em;padding:5px;}

    .class-picker {display:grid;gap:12px;background:linear-gradient(145deg,#25231e,#151512);padding:16px;border:1px solid #62543e;}
    .class-picker h2,.class-picker h3 {text-align:center;color:#dac7a5;font-family:Georgia,serif;letter-spacing:.09em;margin:8px 0;}
    .class-picker small {color:#b8a078;}
    .party-count,.party-players {display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;}
    .party-classes,.party-maps {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;}
    .class-picker button {min-width:0;white-space:normal;background:#25231e;color:#dac7a5;border:1px solid #504638;padding:10px 5px;}
    .class-picker button.chosen {border-color:#dac7a5;background:#3b3223;box-shadow:inset 0 0 14px #b8a07833;}
    .party-classes button {display:flex;flex-direction:column;align-items:center;gap:6px;min-height:145px;}
    .class-symbol {font-size:36px;color:#dac7a5;line-height:1.2;}
    @media(min-width:760px){.party-classes{grid-template-columns:repeat(auto-fit,minmax(140px,1fr));}}
    .job option:disabled { color:#82796c; }
    .ui-hint { color:#a99c83; font-size:12px; margin:5px 0; }
    .ui-stack-extra { display:block; border-top:1px solid #75654b; padding-top:4px; margin-top:4px; }
    .ui-dialog { box-sizing:border-box; width:min(460px,calc(100% - 24px)); max-height:90dvh;
      overflow:auto; padding:20px; border:1px solid #a58b61; color:#dac7a5;
      background:#211e19; border-radius:8px; box-shadow:0 14px 60px #000b; }
    .ui-dialog::backdrop { background:#100f0de8; }
    .ui-dialog h2 { margin:0 0 12px; }
    .ui-damage-list { display:grid; gap:6px; margin:12px 0; }
    .ui-damage-list label { display:flex; align-items:center; gap:10px; padding:8px;
      border:1px solid #504638; border-radius:4px; }
    .ui-damage-list label:has(input:checked) { border-color:#b8a078; background:#393124; }
    .ui-damage-list input { accent-color:#b8a078; width:18px; height:18px; }
    .ui-defeat { text-align:center; padding:32px 20px; }
    .ui-defeat h2 { color:#cf7764; font-size:clamp(26px,8vw,44px); letter-spacing:.12em; }
    .ui-dialog button { width:100%; padding:12px; margin:12px 0 0; }
  `;
  document.head.append(style);

  const selectRows = () => [...app.querySelectorAll("select.job")];
  const readRoles = () => selectRows().map(x => x.value);
  function lockRoles() {
    const rows = selectRows();
    rows.forEach(row => {
      const taken = new Set(rows.filter(other => other !== row).map(other => other.value));
      [...row.options].forEach(option => {
        option.disabled = false;
        option.dataset.label ||= option.textContent;
        option.textContent = option.dataset.label + (taken.has(option.value) ? "（交換）" : "");
      });
    });
  }
  let lastRoles = [], activePlayer = 0;
  function classPicker() {
    const rows = selectRows();
    if (!rows.length) return;
    activePlayer = Math.min(activePlayer, rows.length - 1);
    const count = app.querySelector('#count'), map = app.querySelector('#map');
    const section = count.closest('section');
    section.style.display = "none";
    const panel = document.createElement('section'); panel.className = 'class-picker';
    const make = (tag, text, cls) => { const e = document.createElement(tag); e.textContent = text; if(cls)e.className=cls; return e; };
    const button = (parent, text, selected, action) => { const b=make('button',text,selected?'chosen':''); b.type='button'; b.setAttribute('aria-pressed',String(selected)); b.onclick=action; parent.append(b); return b; };
    function refresh() { panel.replaceChildren();
      panel.append(make('h2','SELECT YOUR PARTY'),make('small','操作人数'));
      const counts=make('div','','party-count'); panel.append(counts);
      for(let n=1;n<=4;n++) button(counts,String(n),rows.length===n,()=>{count.value=String(n); count.dispatchEvent(new Event('change',{bubbles:true}));});
      if(rows.length>1) panel.append(make('small','プレイヤーを選択'));
      const players=make('div','','party-players'); if(rows.length>1) panel.append(players);
      rows.forEach((r,i)=>button(players,'P'+(i+1)+' · '+r.selectedOptions[0].dataset.label,activePlayer===i,()=>{activePlayer=i;refresh();}));
      panel.append(make('h3','P'+(activePlayer+1)+' — SELECT CLASS'));
      const cards=make('div','','party-classes'); panel.append(cards);
      const symbols=['♜','⚔','✦','☾'], english=['KNIGHT','ASSASSIN','HERALD','SORCERER'];
      [...rows[activePlayer].options].forEach((o,k)=>{
        const owner=rows.findIndex(r=>r.value===o.value);
        const b=button(cards,'',owner===activePlayer,()=>{const r=rows[activePlayer];r.value=o.value;r.dispatchEvent(new Event('change',{bubbles:true}));refresh();});
        const glyph=make('span','','class-symbol'); glyph.innerHTML=icons[o.dataset.label]||'';
        b.append(glyph,make('strong',o.dataset.label),make('small',english[k]||''));
        if(owner>=0&&owner!==activePlayer)b.append(make('small','P'+(owner+1)+' と交換'));
      });
      panel.append(make('h3','SELECT MAP'));
      const maps=make('div','','party-maps'); panel.append(maps);
      [...map.options].forEach(o=>button(maps,o.textContent,map.value===o.value,()=>{map.value=o.value;map.dispatchEvent(new Event('change',{bubbles:true}));refresh();}));
    }
    section.after(panel); refresh();
  }
  const baseSetup = setup;
  setup = function (...args) {
    const previous = readRoles();
    if (previous.length) lastRoles = previous;
    baseSetup.apply(this, args);
    const claimed = new Set();
    const rows = selectRows();
    // Preserve retained players first, then assign unused roles to new players.
    rows.forEach((row, i) => {
      const desired = lastRoles[i];
      if (desired !== undefined && !claimed.has(desired) &&
          [...row.options].some(option => option.value === desired)) {
        row.value = desired;
        claimed.add(desired);
      } else row.selectedIndex = -1;
    });
    rows.filter(row => row.selectedIndex < 0).forEach(row => {
      const next = [...row.options].find(option => !claimed.has(option.value));
      if (next) { row.value = next.value; claimed.add(row.value); }
    });
    lockRoles();
    lastRoles = readRoles();
    classPicker();
    if (rows.length > 1) {
      const note = document.createElement("p");
      note.className = "ui-hint";
      note.textContent = "使用済みの役職を選ぶと、そのプレイヤーと役職を交換します。";
      rows.at(-1).closest("p")?.after(note);
    }
  };
  app.addEventListener("change", event => {
    if (event.target.matches("select.job")) {
      const rows = selectRows();
      const i = rows.indexOf(event.target);
      const previous = lastRoles[i];
      const other = rows.findIndex((row, j) => j !== i && row.value === event.target.value);
      if (other >= 0) rows[other].value = previous;
      lockRoles(); lastRoles = readRoles();
    }
  });

  function setVersion() {
    const walker = document.createTreeWalker(app, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const n = walker.currentNode;
      if (n.nodeValue.includes("Alpha 0.4.1")) {
        n.nodeValue = n.nodeValue.replaceAll("Alpha 0.4.1", "Alpha 0.7.5");
      }
    }
  }
  const baseTitle = title;
  title = function (...args) { lastRoles = []; baseTitle.apply(this, args); setVersion(); };

  // Separate action selection from the party summary.
  function boardActions() {
    if (s?.screen !== "battle") return;
    const playerButtons = [...app.querySelectorAll('button[data-a^="player"]')];
    for (const b of playerButtons) b.remove();
    if (s.phase === "player") {
      app.querySelectorAll('button[data-a^="cell"]').forEach(b => {
        const player = s.players.find(q => q.pos === +b.dataset.a.slice(4));
        if (player) b.title = player.name + "：行動を選択";
      });
      const h = [...app.querySelectorAll("h3")].find(x => x.textContent.includes("PLAYER PHASE"));
      if (h) {
        const note = document.createElement("p");
        note.className = "ui-hint";
        note.textContent = s.action === "move" ? "移動先を選択してください。" :
          "戦闘ラインのプレイヤーを選択すると、そのプレイヤーの行動を操作できます。";
        h.after(note);
      }
    }
    // Preserve the original coordinate model, but never hide living units sharing a slot.
    for (const b of app.querySelectorAll('button[data-a^="enemy"]')) {
      const occupants = s.enemies.filter(e => e.hp > 0 && e.pos === +b.dataset.a.slice(5));
      for (const e of occupants.slice(1)) {
        const badge = document.createElement("span");
        badge.className = "ui-stack-extra";
        badge.textContent = e.name + " · HP " + e.hp + "/" + e.max;
        b.append(badge);
      }
    }
  }

  // Infinite supply is represented by a virtual warehouse entry, not an endlessly
  // growing pool. Use the existing project-defined filler card type only.
  function fillerTemplate() { return typeof stamina !== "undefined" ? stamina.find(c => c.t === "remnant") : null; }
  function warehouse() {
    if (!s || !Array.isArray(s.pool)) return;
    const template = fillerTemplate();
    if (!template) return;
    s.pool = s.pool.filter(c => c.t !== template.t);
    if (s.screen === "shop") {
      const idx = stamina.indexOf(template);
      app.querySelector('[data-a="buyst' + idx + '"]')?.closest(".editrow")?.remove();
    }
    if (s.screen === "inventory") {
      const entry = document.createElement("p");
      entry.textContent = template.n + "：在庫 ∞";
      app.querySelector('[data-a="invback"]')?.before(entry);
    }
    if (s.screen !== "edit") return;
    const player = s.players[s.active];
    const total = all(player);
    const owned = total.filter(c => c.t === template.t);
    const visible = !s.filter || s.filter === "すべて" || s.filter === types[template.t];
    if (!visible) return;
    const existing = [...app.querySelectorAll(".editrow")].find(row =>
      row.querySelector(".detailbutton")?.textContent === template.n);
    const updateAdd = b => {
      b.disabled = false;
      delete b.dataset.a;
      b.dataset.uiAction = "add-filler";
      b.title = "共有倉庫から追加";
    };
    if (existing) {
      const description = existing.querySelector("small");
      if (description) description.textContent = types[template.t] + " · デッキ " + owned.length + " / 倉庫 ∞";
      const b = [...existing.querySelectorAll("button")].at(-1);
      if (b) updateAdd(b);
    } else if (s.editTab === "stock") {
      const section = app.querySelector('[data-a="backfire"]')?.previousElementSibling;
      if (!section) return;
      if (!section.querySelector(".editrow") && section.textContent.trim() === "カードなし") section.textContent = "";
      const row = document.createElement("div");
      row.className = "editrow";
      const text = document.createElement("span");
      text.textContent = template.n;
      const detail = document.createElement("small");
      detail.textContent = "デッキ " + owned.length + " / 倉庫 ∞";
      text.append(detail);
      const count = document.createElement("b"); count.textContent = "∞";
      const add = document.createElement("button"); add.textContent = "＋"; updateAdd(add);
      row.append(text, count, add);
      section.append(row);
    }
  }

  // Damage allocation pauses an incoming attack at the existing damage boundary.
  // Zero damage and unavoidable defeat retain the engine's original behavior.
  let pendingDamage = null, defeat = false, modal = null;
  window.saveBlocked0700 = () => !!pendingDamage;
  function openModal(className) {
    modal?.remove();
    const d = document.createElement("dialog");
    d.className = "ui-dialog " + className;
    d.setAttribute("aria-modal", "true");
    d.addEventListener("cancel", event => event.preventDefault());
    document.body.append(d);
    modal = d;
    return d;
  }
  function closeModal() {
    modal?.close(); modal?.remove(); modal = null;
  }
  const baseRest = rest;
  rest = function (forced, ...args) {
    const result = baseRest.call(this, forced, ...args);
    if (forced) { pendingDamage = null; defeat = true; }
    return result;
  };
  const baseDefend = defend;
  let confirmedTake = false;
  function takeDialog() {
    if (modal?.open || s.phase !== 'defend') return;
    const player=s.players[s.pending[0]], enemy=s.enemies[s.idx];
    if (!player || !enemy) return;
    const d=openModal('ui-take-confirm');
    const h=document.createElement('h2'); h.textContent=player.name+' · '+enemy.atk+' DAMAGE';
    const text=document.createElement('p'); text.textContent='ダメージを受けますか？ 確定前はカードを消費しません。';
    const cancel=document.createElement('button'); cancel.textContent='キャンセル'; cancel.onclick=closeModal;
    const ok=document.createElement('button'); ok.className='primary'; ok.textContent='受ける';
    ok.onclick=()=>{closeModal();confirmedTake=true;try{defend('take');}finally{confirmedTake=false;}render();};
    d.append(h,text,cancel,ok); d.showModal();
  }
  defend = function (...args) {
    if (pendingDamage || defeat) return;
    if(args[0]==='take' && !confirmedTake){const p=s.players[s.pending[0]],e=s.enemies[s.idx];if(!p||!e)return;if(e.handFirst||!p.hand.length||e.atk>=p.hand.length+p.deck.length){takeDialog();return;}}
    const rollback = args[0]==='take' && !s.enemies[s.idx]?.handFirst ? {pending:[...s.pending],results:{...s.results},guard:s.guard,selected:[...s.selected],log:[...s.log],active:s.active,player:s.players[s.pending[0]],hand:[...s.players[s.pending[0]].hand],deck:[...s.players[s.pending[0]].deck],discard:[...s.players[s.pending[0]].discard],frost:s.players[s.pending[0]].frost,stagger:s.players[s.pending[0]].stagger} : null;
    const target=s.players[s.pending[0]], wasStagger=!!target?.stagger;
    const baseDamage = damage;
    damage = function (player, amount) {
      const n = Math.max(0, Math.floor(amount));
      if (n > 0 && player.hand.length && n < player.deck.length + player.hand.length) {
        pendingDamage = { player, amount: n, rollback, newStagger: !wasStagger && !!player.stagger, push:s.enemies[s.idx]?.push };
        return false; // Engine has finished consuming defense costs; continuation is below.
      }
      return baseDamage(player, n);
    };
    try { const result=baseDefend.apply(this, args); if(!pendingDamage && !defeat && target?.stagger && !wasStagger) window.combatFeedback048?.({source:"STAGGER",target:target.name,targetPos:target.pos,side:"player",amount:0,kind:"status"}); return result; }
    finally { damage = baseDamage; }
  };
  function damageDialog() {
    if (!pendingDamage || modal?.open) return;
    const {player, amount, rollback, newStagger, push} = pendingDamage;
    const minHand = Math.max(0, amount - player.deck.length);
    const maxHand = Math.min(amount, player.hand.length);
    const chosen = new Set(player.hand.slice(0, minHand).map(c => c.id));
    const d = openModal("ui-damage");
    d.setAttribute("aria-labelledby", "ui-damage-title");
    const h = document.createElement("h2");
    h.id = "ui-damage-title"; h.textContent = player.name + " · " + amount + " ダメージ";
    const copy = document.createElement("p"); copy.textContent = "捨てる手札を選んでください。残りは山札の上から受けます。";
    const summary = document.createElement("p"); summary.setAttribute("aria-live","polite");
    const list = document.createElement("div"); list.className = "ui-damage-list";
    const ok = document.createElement("button"); ok.className = "primary"; ok.textContent = "ダメージ確定";
    const options = [];
    function refresh() {
      const remaining = amount - chosen.size;
      summary.textContent = "手札 " + chosen.size + " 枚 ／ 山札 " + remaining + " 枚";
      ok.disabled = chosen.size < minHand || chosen.size > maxHand;
      for (const input of options) input.disabled = !input.checked && chosen.size >= maxHand;
    }
    for (const c of player.hand) {
      const label = document.createElement("label");
      const input = document.createElement("input");
      input.type = "checkbox"; input.checked = chosen.has(c.id);
      input.addEventListener("change", () => {
        if (input.checked) chosen.add(c.id); else chosen.delete(c.id);
        refresh();
      });
      const name = document.createElement("span"); name.textContent = c.n;
      label.append(input, name); list.append(label); options.push(input);
    }
    ok.addEventListener("click", () => {
      if (ok.disabled || !pendingDamage) return;
      const remaining = amount - chosen.size;
      if (remaining > player.deck.length || [...chosen].some(id => !player.hand.some(c => c.id === id))) return;
      for (const id of chosen) spend(player, player.hand.find(c => c.id === id));
      player.discard.push(...player.deck.splice(0, remaining));
      pendingDamage = null;
      closeModal();
      log("ダメージ：手札 " + chosen.size + " / 山札 " + remaining);
      window.combatFeedback048?.({source:s.enemies[s.idx]?.name,target:player.name,targetPos:player.pos,side:"player",amount,original:s.enemies[s.idx]?.atk,kind:"damage"});
      if(newStagger) window.combatFeedback048?.({source:"STAGGER",target:player.name,targetPos:player.pos,side:"player",amount:0,kind:"status"});
      if(push && !pushPlayer(player,push)){render();return;}
      if (s.pending.length) s.active = s.pending[0];
      else { s.phase = "resolved"; if (s.auto) advance(); }
      render();
    });
    d.append(h, copy, summary, list);
    if(rollback){const cancel=document.createElement('button');cancel.textContent='キャンセル';cancel.onclick=()=>{const r=rollback;Object.assign(s,{pending:r.pending,results:r.results,guard:r.guard,selected:r.selected,log:r.log,active:r.active,phase:'defend'});Object.assign(r.player,{hand:r.hand,deck:r.deck,discard:r.discard,frost:r.frost,stagger:r.stagger});pendingDamage=null;closeModal();render();};d.append(cancel);}
    d.append(ok);
    refresh(); d.showModal();
  }
  function defeatDialog() {
    if (!defeat || modal?.open) return;
    const d = openModal("ui-defeat");
    d.setAttribute("aria-labelledby","ui-defeat-title");
    const h = document.createElement("h2"); h.id = "ui-defeat-title"; h.textContent = "YOU DIED";
    const desc = document.createElement("p"); desc.textContent = "仮インベントリーの報酬を失いました。";
    const go = document.createElement("button"); go.className = "primary";
    go.textContent = s.screen === "over" ? "結果画面へ" : "休息地点へ戻る";
    go.addEventListener("click", () => { defeat = false; closeModal(); render(); });
    d.append(h, desc, go); d.showModal();
  }

  let lastPhase = null, bannerTimer;
  const baseRender = render;
  render = function (...args) {
    // Eliminate accumulated filler copies before the engine builds its grouped rows.
    if (s?.pool && fillerTemplate()) s.pool = s.pool.filter(c => c.t !== fillerTemplate().t);
    const oldHand = app.querySelector('.hand');
    const left = oldHand?.scrollLeft ?? 0, top = window.scrollY;
    const battle = s?.screen === 'battle';
    baseRender.apply(this, args);
    setVersion();
    boardActions();
    warehouse();
    if (defeat) defeatDialog(); else if (pendingDamage) damageDialog();
    const hand = app.querySelector('.hand');
    if (battle && oldHand && hand) {
      hand.scrollLeft = left;
      window.scrollTo(0, top);
      requestAnimationFrame(() => { if (hand.isConnected) hand.scrollLeft = left; });
    }
    const phase = battle && !defeat ? (s.phase === 'player' ? 'PLAYER' : 'ENEMY') : null;
    if (phase) {
      const label = document.createElement('div'); label.className='phase-label'; label.textContent=phase+' TURN';
      (app.querySelector('.hud') || app).append(label);
    }
    if (phase !== lastPhase) {
      document.querySelector('.phase-banner')?.remove(); clearTimeout(bannerTimer);
      if (phase) {
        const banner=document.createElement('div'); banner.className='phase-banner '+phase.toLowerCase();
        banner.innerHTML='<div>'+phase+' TURN<small>'+(phase==='PLAYER'?'プレイヤーターン':'エネミーターン')+'</small></div>';
        document.body.append(banner); bannerTimer=setTimeout(()=>banner.remove(),1200);
      }
      lastPhase=phase;
    }
  };

  function discardDialog() {
    if (modal?.open) return;
    const p=s.players[s.active], d=openModal('ui-discard');
    const h=document.createElement('h2'); h.textContent='DISCARD PILE';
    const desc=document.createElement('p'); desc.textContent=p.name+' / 捨て札 '+p.discard.length+'枚';
    const grid=document.createElement('div'); grid.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px';
    const info=document.createElement('p'); info.textContent=p.discard.length?'カードを選択すると詳細を表示':'捨て札なし';
    for(const g of group(p.discard)) { const c=g[0], b=document.createElement('button'); b.style.cssText='margin:0;min-height:95px;white-space:normal'; b.textContent=c.n+' ×'+g.length; b.onclick=()=>{info.textContent=c.n+' — '+cardInfo(c)}; grid.append(b); }
    const close=document.createElement('button'); close.textContent='閉じる'; close.onclick=closeModal;
    d.append(h,desc,grid,info,close); d.showModal();
  }
  app.addEventListener('click',event=>{
    const b=event.target.closest('[data-a="discardview"]');
    if(b&&s?.screen==='battle'){event.stopImmediatePropagation();event.preventDefault();discardDialog();}
  },true);
  // Capture only actions owned by this extension, leaving movement, combat, and
  // existing validations to the original engine.
  app.addEventListener("click", event => {
    const custom = event.target.closest("[data-ui-action]");
    if (custom?.dataset.uiAction === "add-filler" && !custom.disabled && s?.screen === "edit") {
      event.stopImmediatePropagation(); event.preventDefault();
      const c = fillerTemplate();
      if (c) s.players[s.active].deck.push(card(c.n, c.t));
      render();
      return;
    }
    const button = event.target.closest("[data-a]");
    if (!button || button.disabled || s?.screen !== "battle" || s.phase !== "player") return;
    const action = button.dataset.a;
    if (action.startsWith("cell") && s.action !== "move") {
      const next = s.players.findIndex(p => p.pos === +action.slice(4));
      if (next >= 0) {
        event.stopImmediatePropagation(); event.preventDefault();
        s.active = next; s.action = ""; s.selected = []; s.weapon = null; s.notice = "";
        render();
      }
      return;
    }

  }, true);
  setVersion();
})();

(()=>{const css=document.createElement('style');css.textContent='.ranged050{color:#a5d6ff;font-weight:bold;display:block;font-size:11px}.target050{outline:2px solid #91bde4!important;box-shadow:0 0 12px #91bde488!important}';document.head.append(css);const old=render;render=function(...args){let result=old.apply(this,args);if(!s)return result;let p=s.players[s.active];for(const el of app.querySelectorAll('[data-a]')){let a=el.dataset.a,c;if(/^card\d+$/.test(a))c=p.hand.find(x=>x.id===+a.slice(4));else if(/^buy\d+$/.test(a))c=s.shop.find(x=>x.id===+a.slice(3));else if(/^detail\d+$/.test(a))c=[...all(p),...s.pool].find(x=>x.id===+a.slice(6));if(isRanged(c)&&!el.querySelector('.ranged050')){let mark=document.createElement('span');mark.className='ranged050';mark.textContent='➶ 遠距離';mark.title='同じ縦列の味方・敵を越えて攻撃可能';mark.addEventListener('click',ev=>{ev.stopPropagation();alert(mark.title)});el.append(mark)}if(s.screen==='battle'&&s.phase==='player'&&s.action==='attack'&&isRanged(p.hand.find(x=>x.id===s.weapon))&&/^enemy\d+$/.test(a)){let e=s.enemies.find(x=>x.hp&&x.pos===+a.slice(5));if(e&&!reason(p,e))el.classList.add('target050')}}return result};})();

app.addEventListener("click",event=>{const badge=event.target.closest("[data-status056]");if(!badge)return;event.preventDefault();event.stopImmediatePropagation();const info=statusTypes056[badge.dataset.status056];if(info)alert(info.label+"："+info.description);},true);
(()=>{const prev=render;render=function(...args){const r=prev.apply(this,args);if(s?.screen==='battle'&&s.phase==='player'&&s.action==='attack'){const p=s.players[s.active],w=p.hand.find(c=>c.id===s.weapon);if(w&&mode063(w)[3]?.row&&exact065(selected063(p),mode063(w)[1]))for(const el of app.querySelectorAll('[data-a^="enemy"]')){const e=s.enemies.find(q=>q.hp&&q.pos===+el.dataset.a.slice(5));if(e&&!reason(p,e,w))el.classList.add('area071');}}return r;};})();
