/* Campaign enhancement for the existing project. Original test formations. */
(()=>{
 'use strict';
 if(typeof start!=='function'||typeof render!=='function')return;
 const esc=x=>String(x??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
 const localize=x=>globalThis.CardSystem096?.localize(x)||String(x??'');
 const online=()=>typeof location!=='undefined'&&/campaign-link\.html$/.test(location.pathname);
 // Distinct, newly tuned formations, indexed by party size. Each triple
 // describes tier I / II / III counts. All formations fit the six-cell board.
 const patterns={"1": [[[1, 0, 0], [2, 0, 0], [1, 1, 0], [0, 2, 0]], [[1, 0, 0], [2, 0, 0], [1, 1, 0], [2, 1, 0]], [[2, 0, 0], [3, 0, 0], [4, 0, 0], [3, 1, 0]], [[2, 0, 0], [1, 1, 0], [2, 1, 0], [1, 2, 0]], [[2, 0, 0], [2, 0, 0], [2, 1, 0], [1, 2, 0]], [[2, 0, 0], [2, 0, 0], [2, 1, 0], [4, 0, 0]], [[1, 0, 0], [2, 0, 0], [3, 0, 0], [4, 0, 0]], [[1, 0, 0], [0, 1, 0], [1, 1, 0], [2, 1, 0]], [[1, 0, 0], [3, 0, 0], [2, 1, 0], [5, 0, 0]], [[2, 0, 0], [1, 1, 0], [2, 1, 0], [1, 2, 0]]], "2": [[[0, 1, 0], [2, 1, 0], [1, 2, 0], [3, 2, 0]], [[0, 1, 0], [2, 1, 0], [2, 2, 0], [2, 3, 0]], [[2, 0, 0], [3, 1, 0], [0, 1, 1], [3, 1, 1]], [[2, 0, 0], [4, 0, 0], [4, 1, 0], [4, 2, 0]], [[0, 1, 0], [0, 2, 0], [2, 0, 1], [0, 2, 1]], [[2, 0, 0], [2, 1, 0], [6, 0, 0], [2, 3, 0]], [[0, 1, 0], [0, 2, 0], [3, 2, 0], [3, 3, 0]], [[2, 0, 0], [1, 1, 0], [1, 2, 0], [3, 0, 1]], [[0, 1, 0], [0, 2, 0], [2, 2, 0], [4, 0, 1]], [[2, 0, 0], [0, 2, 0], [1, 0, 1], [1, 1, 1]], [[2, 0, 0], [0, 2, 0], [0, 3, 0], [0, 4, 0]], [[0, 1, 0], [0, 0, 1], [2, 2, 0], [0, 4, 0]]], "3": [[[3, 0, 0], [1, 0, 1], [0, 0, 2], [2, 0, 2]], [[1, 1, 0], [2, 0, 1], [0, 2, 1], [1, 1, 2]], [[3, 0, 0], [3, 0, 1], [0, 2, 1], [0, 1, 2]], [[1, 1, 0], [1, 2, 0], [1, 3, 0], [1, 2, 1]], [[1, 1, 0], [0, 1, 1], [3, 1, 1], [2, 3, 1]], [[1, 1, 0], [0, 3, 0], [0, 4, 0], [0, 5, 0]], [[3, 0, 0], [4, 1, 0], [0, 2, 1], [0, 4, 1]], [[3, 0, 0], [4, 1, 0], [4, 2, 0], [4, 1, 1]]]};
 // The additional prototypes are installed by enemies098.js before any game starts.
 const verifiedBoss={"不死院のデーモン": {"hp": [6, 8, 11, 14], "hp2": [6, 8, 11, 14], "defense": [1, 1], "reward": 2}, "鐘のガーゴイル": {"hp": [6, 8, 10, 12], "hp2": [5, 8, 10, 12], "defense": [2, 2]}, "月光蝶": {"hp": [4, 6, 9, 12], "hp2": [4, 6, 9, 12], "defense": [1, 1], "reward": 3}, "大狼シフ": {"hp": [6, 10, 13, 16], "hp2": [3, 5, 6, 8], "defense": [2, 1]}, "深淵の監視者": {"hp2": [5, 5, 5, 6]}};
 for(const [name,data] of Object.entries(verifiedBoss))if(B[name])Object.assign(B[name],data);
 const tiers=()=>[1,2,3].map(t=>normalCards062.filter(row=>row[9]===t));
 const rewardCount=(l,p)=>l===1?(p>=3?2:1):l===2?2:l===3?3:0;
 let drawing=null;
 const priorEncounter=normalEncounter062;
 normalEncounter062=function(l){
  if(!patterns[l])return priorEncounter.apply(this,arguments);
  const p=Math.max(1,Math.min(4,Number(config.count)||1));
  const all=patterns[l];const i=drawing?drawing.bags[l].pop():Math.floor(Math.random()*all.length);
  const counts=all[i][p-1],rows=[],pools=tiers();
  counts.forEach((n,j)=>{let bag=shuffle(pools[j]);for(let k=0;k<n;k++){if(!bag.length)bag=shuffle(pools[j]);rows.push(bag.pop());}});
  const occupied=new Set();
  const enemies=shuffle(rows).map(([name,def,hp,atk,weakness,preferred,slots,area,ability,tier097])=>{
   const row=Math.floor(preferred/3);
   const pos=[preferred,...shuffle([0,1,2].map(x=>row*3+x).filter(x=>x!==preferred)),...shuffle([0,1,2].map(x=>(1-row)*3+x))].find(k=>!occupied.has(k));
   occupied.add(pos);
   return {name,def,hp,max:hp,atk,weakness,pos,slots:[...slots],area,ability,tier097};
  });
  drawing?.plans.push({id:'E'+l+'-'+(i+1),level:l,counts:[...counts]});
  return enemies;
 };
 const stats=(state,full=false)=>state.stats097??=( {
  full,encounters:0,victories:0,defeats:0,earnedSouls:0,earnedLoot:0,lostSouls:0,lostLoot:0,reason:null
 });
 const baseStart=start;
 start=function(...args){
  const before=s,old=drawing;
  drawing={bags:Object.fromEntries(Object.entries(patterns).map(([l,a])=>[l,shuffle(a.map((_,i)=>i))])),plans:[]};
  try{
   const r=baseStart.apply(this,args);
   if(s&&s!==before&&!s.debug072){s.encounterPlan097=drawing.plans;stats(s,true);render();}
   return r;
  }finally{drawing=old;}
 };
 const baseEncounter=encounter;
 encounter=function(i){
  const state=s,was=state?.screen;
  const r=baseEncounter.apply(this,arguments);
  if(s===state&&was==='map'&&s.screen==='battle'&&s.node===i&&!s.debug072)stats(s).encounters++;
  return r;
 };
 const baseVictory=victory071;
 victory071=function(...args){
  if(s?.screen!=='battle'||!s.enemies.every(e=>!e.hp)||s.debug072)return baseVictory.apply(this,args);
  // Let the existing victory/rare/last-chance engine and fair bag do all
  // acquisition. Override only the count passed to the normal reward draw.
  const before=s.screen,baseLoot=loot066,normal=!s.boss&&s.rests!==4;
  const amount=normal?rewardCount(s.levels[s.node-1],s.players.length):null;
  loot066=function(n,rare){return baseLoot.call(this,normal&&!rare&&amount>0?amount:n,rare);};
  try{
   const r=baseVictory.apply(this,args);
   if(before==='battle'&&s.screen==='victory')stats(s).victories++;
   return r;
  }finally{loot066=baseLoot;}
 };
 const baseClaim=claim621;
 claim621=function(...args){
  const state=s,r=state?.reward,ok=baseClaim.apply(this,args);
  if(ok&&r&&!state.debug072){
   const a=stats(state);a.earnedSouls+=r.souls||0;a.earnedLoot+=r.cards.length;
  }
  return ok;
 };
 const baseRest=rest;
 rest=function(forced,...args){
  const state=s,before=state?.rests,loss=[state?.temp||0,state?.loot||0];
  const r=baseRest.call(this,forced,...args);
  if(s===state&&s.rests===before+1&&!s.debug072){
   const a=stats(s);
   if(forced){a.defeats++;a.lostSouls+=loss[0];a.lostLoot+=loss[1];}
   if(s.screen==='over')a.reason=forced?'defeat':'last-rest';
  }
  return r;
 };
 // Detail HTML is generated only from the installed, trusted catalog. A
 // name received from a dialog is never inserted directly as HTML.
 const originalName=n=>String(n??'').replace(/理力/g,'知性');
 const details=n=>globalThis.CardSystem096?.details({name:originalName(n)})||'';
 function decorateChoice(label,name){
  if(!label||label.querySelector?.('.choice-info097'))return;
  let title=label.querySelector?.('span:not(.net-check-mark)');
  const n=name??title?.textContent??label.textContent;
  const html=details(n);if(!html)return;
  const d=label.ownerDocument||document;
  const info=d.createElement('span');info.className='choice-info097';
  const header=d.createElement('b');header.className='choice-name097';header.textContent=localize(n);
  const body=d.createElement('span');body.className='choice-cost097';body.innerHTML=html;
  info.append(header,body);
  if(title)title.remove();
  else for(const node of [...(label.childNodes||[])])if(node.nodeType===3)node.remove();
  label.append(info);
 }
 const baseFace=cardFace058;
 cardFace058=function(c){
  let html=baseFace.apply(this,arguments);
  if(s?.screen==='battle'&&s.phase==='player'&&s.action==='exchange'){
   html+='<span class="exchange-info097">'+details(c.n)+'</span>';
  }
  return html;
 };
 const resultHtml=state=>{
  const a=state.stats097,won=state.screen==='win',bosses=(state.cleared||[]).filter(i=>i>=6).length;
  const reason=won?'すべてのボスを撃破しました。':a?.reason==='last-rest'?'最後の篝火で休息し、旅を終えました。':'探索を続けることができなくなりました。';
  const metric=(n,v)=>'<div><small>'+n+'</small><b>'+esc(v)+'</b></div>';
  return '<section class="result097 '+(won?'success097':'failure097')+'"><div class="result-head097"><small>JOURNEY RESULT</small><h2>'+(won?'GAME CLEAR':a?.reason==='last-rest'?'JOURNEY END':'GAME OVER')+'</h2><p>'+reason+'</p></div><div class="result-grid097">'+
   metric('ボス撃破',bosses+' / 2')+metric('篝火',Math.min(5,state.rests+1)+' / 5')+
   metric('確保ソウル',state.bank||0)+metric('確保戦利品',state.bankloot||0)+(won?metric('仮ソウル',state.temp||0)+metric('仮戦利品',state.loot||0):'')+
   (a?metric('戦闘回数',a.encounters)+metric('勝利',a.victories)+metric('敗北',a.defeats)+metric('獲得ソウル累計',a.earnedSouls)+metric('獲得戦利品累計',a.earnedLoot)+metric('ロストしたソウル',a.lostSouls)+metric('ロストした戦利品',a.lostLoot):'')+
   '</div><p class="result-party097">'+state.players.map(p=>esc(p.name)).join('　／　')+'</p>'+
   (!a?.full?'<small class="result-note097">旧セーブの累計は記録開始後の数値のみ表示。</small>':'')+'</section>';
 };
 // Local-only transition overlay. Online transitions use the same visual
 // snapshot diff on each connected screen, not a second game operation.
 let prior=null,overlayTimer=null,overlay=null;
 function removeOverlay(){if(overlayTimer!==null)clearTimeout(overlayTimer);overlayTimer=null;overlay?.remove?.();overlay=null;}
 const snapshot=state=>state?{state,screen:state.screen,node:state.node,stage:state.boss?.stage,clone:!!state.boss?.clone,
  boss:(state.enemies||[]).filter(e=>e.role==='boss').map(e=>({ref:e,name:e.name,pos:e.pos,hp:e.hp,card:app.querySelector?.('[data-a="enemy'+e.pos+'"]')?.cloneNode?.(true)||null}))}:null;
 function localTransition(before,after){
  if(!before||!after||before.state!==after.state||before.screen!=='battle'||after.screen!=='battle'||before.node!==after.node)return;
  const old=before.boss[0],next=after.boss[0];
  if(!old||!next||next.hp<=0)return;
  let kind=before.stage===1&&after.stage===2?'phase':before.clone!==after.clone?after.clone?'clone-enter':'clone-return':null;
  if(!kind)return;
  const cell=app.querySelector('[data-a="enemy'+next.pos+'"]');if(!cell?.getBoundingClientRect||!document.body)return;
  const rect=cell.getBoundingClientRect();if(!rect.width||!rect.height)return;
  removeOverlay();
  const box=document.createElement('div');box.className='transition-overlay097';box.setAttribute('aria-hidden','true');
  box.style.cssText='left:'+rect.left+'px;top:'+rect.top+'px;width:'+rect.width+'px;height:'+rect.height+'px;';
  const text=document.createElement('div');text.className='transition-old097';
  if(old.card){const copy=old.card.cloneNode(true);copy.removeAttribute('data-a');copy.removeAttribute('id');copy.disabled=true;copy.style.cssText+=';width:100%;height:100%;margin:0;';text.append(copy);}else text.textContent=old.name;
  const banner=document.createElement('strong');banner.className='transition-banner097';banner.textContent=kind==='phase'?'PHASE II · 覚醒':kind==='clone-enter'?'分身出現':'本体復帰';
  box.append(text,banner);document.body.append(box);overlay=box;overlayTimer=setTimeout(removeOverlay,2000);
 }
 const baseRender=render;
 render=function(...args){
  const before=prior;
  const r=baseRender.apply(this,args);
  const d=document.querySelector?.('dialog[open].ui-damage');
  if(d)for(const label of d.querySelectorAll('.ui-damage-list label'))decorateChoice(label);
  if(s?.screen==='battle'){
   const hand=app.querySelector?.('.hand');
   if(s.action==='exchange')hand?.classList?.add('exchange097');
   for(const e of s.enemies||[])if(e.hp>0&&e.tier097){
    const cell=app.querySelector?.('[data-a="enemy'+e.pos+'"]');
    if(cell&&!cell.querySelector?.('.tier097'))cell.insertAdjacentHTML?.('beforeend','<small class="tier097 tier-'+e.tier097+'">敵 Lv.'+e.tier097+'</small>');
   }
  }
  if((s?.screen==='win'||s?.screen==='over')&&app.dataset.screen===s.screen&&!app.querySelector?.('.result097')){
   const title=app.querySelector?.('h2');
   if(title){const next=title.nextElementSibling;if(s.screen==='win'&&next?.tagName==='P')next.remove();title.insertAdjacentHTML('afterend',resultHtml(s));title.remove();}
  }
  if(!online()){
   prior=snapshot(s);if(!prior||prior.screen!=='battle')removeOverlay();else localTransition(before,prior);
  }
  return r;
 };
 globalThis.CardJourney097={patterns,rewardCount,details,decorateChoice,resultHtml};
})();
