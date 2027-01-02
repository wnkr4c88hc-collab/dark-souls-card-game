/* System upgrades for the existing campaign engine. No replacement card,
 * enemy or boss definitions. State keys use the installed engine's IDs. */
(()=>{
 'use strict';
 if(typeof start!=='function'||typeof render!=='function')return;
 const isOnline=()=>typeof location!=='undefined'&&/campaign-link\.html$/.test(location.pathname);
 // UI-only translations of existing enemy IDs; state, saves, and network keys stay untouched.
 const enemyLabels09110=Object.freeze({
  "Irithyllian Beast Hound": "イルシールの獣犬",
  "Peasant Hollow": "農民の亡者",
  "Crossbow Grave Warden": "墓守（クロスボウ）",
  "Irithyllian Slave Assassin": "イルシールの奴隷（暗殺者）",
  "Irithyllian Slave Warrior": "イルシールの奴隷（戦士）",
  "Winged Corvian": "翼のあるコルビアン",
  "Ghru Leaper": "グルー（跳躍型）",
  "Crossbow Hollow": "亡者（クロスボウ）",
  "Hollow Manservant": "亡者の従僕",
  "Ghru Spearman": "グルー（槍兵）",
  "Ghru Shaman": "グルー（呪術師）",
  "Ravenous Crystal Lizard": "大結晶トカゲ",
  "Cathedral Grave Warden": "聖堂の墓守",
  "Lycanthrope Hunter": "ライカンスロープの狩人",
  "Cathedral Evangelist": "聖堂の教導師",
  "Fire Witch": "火の魔女",
  "Corpse Grub": "蛆人",
  "Irithyllian Slave Sorcerer": "イルシールの奴隷（魔術師）",
  "Giant Hound Rat": "巨大ネズミ",
  "Pontiff Knight Swordsman": "法王騎士（剣士）",
  "Cathedral Knight": "聖堂騎士",
  "Monstrosity of Sin": "罪の異形",
  "Gravewarden Skeleton": "墓守のスケルトン",
  "Black Knight Greataxeman": "黒騎士（大斧）",
  "Black Knight Ultra Greatswordsman": "黒騎士（特大剣）",
  "Darkwraith": "ダークレイス",
  "Giant Slave": "巨人の奴隷",
  "Elder Ghru": "長老グルー",
  "Sulyvahn’s Beast": "サリヴァーンの獣",
  "Pus of Man": "人の膿",
  "Demon Cleric": "デーモンの聖職者"
});
 const enemyNamePattern09110=new RegExp(Object.keys(enemyLabels09110)
   .map(name=>name.replace(/[.*+?^$(){}|\[\]\\]/g,'\\$&')).sort((a,b)=>b.length-a.length).join('|'),'g');
 const localize=x=>String(x??'').replace(/知性/g,'理力').replace(/(\d+)\s*魂/g,'$1 ソウル')
   .replace(enemyNamePattern09110,name=>enemyLabels09110[name])
   .replace(/Alpha (?:0\.7\.[56789]|0\.8\.\d+(?:\.\d+)?|0\.9\.\d+(?:\.\d+)?)/g,'Alpha 0.9.11');
 const esc=x=>String(x??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
 const rank=c=>({atk:0,block:1,dodge:1,st:2,item:3,remnant:3})[c?.t]??4;
 const order=(a,b)=>rank(a)-rank(b)||String(a?.n||'').localeCompare(String(b?.n||''),'ja');
 const isRare=c=>!!c&&(c.rare===true||isRare620(c));
 const legalShop=c=>c&&!isRare(c)&&['atk','block','dodge'].includes(c.t)&&!c.debugOnly;
 const shopNames=()=>new Set(rewardPool621(false).filter(legalShop).map(c=>c.n));
 // Existing rewards keep their tier and bag. Only the fixed shop is filtered.
 // Keep the listings (including sold entries) so a previously sold item
 // cannot re-enter normal draws as a result of shopping.
 const startBase=start;
 start=function(...args){
  const previous=s, map=config.map, original=maps[map];
  if(Array.isArray(original))maps[map]=shuffle(original);
  try{
   const r=startBase.apply(this,args);
   if(s&&s!==previous&&!s.debug072){
    s.shop=s.shop.filter(c=>legalShop(c));
    const allowed=shopNames();
    s.shop=s.shop.filter(c=>allowed.has(c.n));
    render();
   }
   return r;
  }finally{if(Array.isArray(original))maps[map]=original;}
 };
 // Reuse only the installed enemy templates, but vary encounter sizes and
 // mix by difficulty/party size. Store the results once at campaign start.
 const encounterBase=normalEncounter062;
 normalEncounter062=function(l){
  if(![1,2,3].includes(l))return encounterBase.apply(this,arguments);
  const players=Math.min(4,Math.max(1,Number(config.count)||1));
  const bounds=l===1?[1,players===1?1:2]:l===2?[players===1?1:2,players===1?2:3]:[players>=3?3:2,players>=3?4:3];
  const n=bounds[0]+Math.floor(Math.random()*(bounds[1]-bounds[0]+1));
  const weak=normalCards062.filter(r=>r[9]===1),strong=normalCards062.filter(r=>r[9]===2);
  let rows=[];
  if(l===1)rows=shuffle(weak).slice(0,n);
  else if(l===2){const first=shuffle(strong)[0];rows=[first,...shuffle([...weak,...strong].filter(r=>r!==first)).slice(0,n-1)];}
  else{const highCount=Math.min(n,n-1+Math.floor(Math.random()*2));rows=[...shuffle(strong).slice(0,highCount),...shuffle(weak).slice(0,n-highCount)];}
  const used=new Set();
  return shuffle(rows).map(([name,def,hp,atk,weakness,preferred,slots,area,ability])=>{
   const row=Math.floor(preferred/3),same=shuffle([0,1,2].map(x=>row*3+x).filter(x=>x!==preferred));
   const other=shuffle([0,1,2].map(x=>(1-row)*3+x));
   const pos=[preferred,...same,...other].find(x=>!used.has(x));used.add(pos);
   return {name,def,hp,max:hp,atk,weakness,pos,slots:[...slots],area,ability};
  });
 };
 // Only players with a six-card opening hand containing no attack action may
 // redraw, and only once per encounter. Hand cards return to the draw pile.
 const canRedraw=p=>!!p&&p.hand.length===6&&!p.hand.some(canAttack067);
 const originalEnter=encounter;
 encounter=function(i){
  const state=s,oldScreen=s?.screen,auto=s?.auto;
  if(state&&oldScreen==='map')state.auto=false;
  const r=originalEnter.apply(this,arguments);
  if(s===state&&oldScreen==='map'&&s.screen==='battle'&&s.node===i){
   s.players.forEach(p=>{p.heroBoost096=false;});
   const pending=s.players.flatMap((p,j)=>canRedraw(p)?[j]:[]);
   s.auto=!!auto;
   if(pending.length){
    s.mulligan096={pending};s.phase='mulligan096';s.active=pending[0];
   }else{delete s.mulligan096;if(auto)reveal();}
  }else if(state&&s===state)state.auto=auto;
  return r;
 };
 const baseReveal=reveal;
 reveal=function(...args){if(s?.phase==='mulligan096')return;return baseReveal.apply(this,args);};
 function chooseOpening(index,redraw){
  if(s?.screen!=='battle'||s.phase!=='mulligan096'||!s.mulligan096?.pending.includes(index))return false;
  const p=s.players[index];if(!p)return false;
  if(redraw){
   if(!canRedraw(p))return false;
   p.deck=shuffle([...p.deck,...p.hand]);p.hand=p.deck.splice(0,6);
   log(p.name+'：初手を引き直し');
  }
  s.mulligan096.pending=s.mulligan096.pending.filter(i=>i!==index);
  if(s.mulligan096.pending.length){s.active=s.mulligan096.pending[0];}
  else{delete s.mulligan096;s.phase='reveal';s.active=0;if(s.auto)reveal();}
  return true;
 }
 // Existing defense ability is retained for its defensive archetype.
 // The other three are distinct, original trial abilities.
 const roleIndex=p=>jobs.indexOf(p?.name);
 const skillInfo=[
  ['堅守','防御時、スタミナなしで3ダメージ軽減'],
  ['致命の一撃','同じ縦列の敵に防御無視の1ダメージ'],
  ['応急処置','対象1人の捨て札を最大3枚、山札の下へ戻す'],
  ['魔力解放','魔法属性攻撃のスタミナを免除']
 ];
 const baseDefend=defend;
 defend=function(k,...args){
  if(k==='hero'&&roleIndex(s?.players?.[s.pending?.[0]])!==0)return;
  return baseDefend.call(this,k,...args);
 };
 function useSkill(index,key){
  if(s?.screen!=='battle'||s.phase!=='player')return false;
  const p=s.players[index];if(!p||p.ready||p.hero)return false;
  const role=roleIndex(p);
  if(role===1&&/^skill096-back[0-5]$/.test(key)){
   const e=s.enemies.find(e=>e.hp>0&&e.pos===Number(key.at(-1))&&e.pos%3===p.pos%3);
   if(!e||(s.boss?.name==='覇王ウォルニール'&&e.role==='boss'))return false;
   p.hero=true;e.hp=Math.max(0,e.hp-1);revive071(e);bossDamage(e,1);log(p.name+'：致命の一撃 1 DMG');victory071();return true;
  }
  if(role===2&&/^skill096-heal[0-3]$/.test(key)){
   const q=s.players[Number(key.at(-1))];if(!q||!q.discard.length)return false;
   const recovered=q.discard.splice(0,3);q.deck.push(...recovered);
   p.hero=true;log(p.name+'：応急処置 '+q.name+' '+recovered.length+'枚回復');return true;
  }
  if(role===3&&key==='skill096-spell'&&!p.used.attack){p.heroBoost096=!p.heroBoost096;s.selected=[];return true;}
  return false;
 }
 const basePlayer=player;
 player=function(j,i){const p=basePlayer.apply(this,arguments);p.taunt=[10,8,4,5][j];return p;};
 const spellEligible=(p,w)=>p?.name==='魔術師'&&!p.hero&&p.heroBoost096&&w&&attackColors[w.n]==='pink';
 const baseMode=mode063;
 mode063=function(w){const m=baseMode.apply(this,arguments);return m&&s?.phase==='player'&&spellEligible(s.players[s.active],w)?[m[0],[],...m.slice(2)]:m;};
 const attackBase=attack;
 attack=function(...args){
  const p=s?.players?.[s.active],w=p?.hand.find(c=>c.id===s.weapon),boost=spellEligible(p,w),used=!!p?.used.attack;
  const r=attackBase.apply(this,args);
  if(boost&&!used&&p.used.attack){p.hero=true;p.heroBoost096=false;log(p.name+'：魔力解放');}
  return r;
 };
 const restBase=rest;
 rest=function(...args){
  const r=restBase.apply(this,args);
  if(s){delete s.mulligan096;s.players.forEach(p=>{p.heroBoost096=false;});}
  return r;
 };
 // Keep range logic and existing area-attack exceptions intact; expose it
 // with a compact, explicit label instead of silently changing attacks.
 const attrBase=cardAttr073;
 cardAttr073=function(c){
  const modes=(items615[c?.n]||[]).filter(m=>m.color&&weaknessColors[m.color]);
  if(modes.length){
   const colors=[...new Set(modes.map(m=>m.color))];
   return colors.map(k=>'<span class="attr072 attr073 gem096" style="color:'+weaknessColors[k]+'">● '+esc(weaknessNames[k])+'</span>').join('');
  }
  return attrBase.apply(this,arguments);
 };
 const chipBase=deckChip069;
 deckChip069=function(k){return localize(chipBase.apply(this,arguments)).replace(/>知</g,'>理<');};
 const textModeBase=modeText063;
 modeText063=function(...args){return localize(textModeBase.apply(this,args));};
 const textGuardBase=guardText064;
 guardText064=function(...args){return localize(textGuardBase.apply(this,args));};
 const itemTextBase=itemText615;
 itemText615=function(...args){return localize(itemTextBase.apply(this,args));};
 const infoBase=cardInfo;
 cardInfo=function(...args){return localize(infoBase.apply(this,args));};
 const costBase=deckCosts068;
 deckCosts068=function(c){return localize(costBase.apply(this,arguments)).replace(/➶ 遠距離/g,'➶ 遠距離・同じ縦列');};
 const modeButtonsBase=modeButtons063;
 modeButtons063=function(p){return localize(modeButtonsBase.apply(this,arguments)).replace(/遠距離/g,'遠距離・同列');};
 const signBase=energySign065;
 energySign065=function(p,need,defense=false){
  return '<span class="need096"><b>必要スタミナ</b> '+(need.map(deckChip069).join('')||'<small>消費なし</small>')+'</span>'+localize(signBase.apply(this,arguments));
 };
 const faceBase=cardFace058;
 cardFace058=function(c){
  let html=localize(faceBase.apply(this,arguments)).replace(/遠距離/g,'遠距離・同列');
  if(s?.phase==='defend'&&canGuard067(c)||s?.phase==='player'&&s.action!=='exchange'&&canAttack067(c)){
   const modes=s.phase==='defend'?guards064(c):modes063(c);
   html+='<span class="hand-cost096">'+modes.map(m=>'<span><b>'+(m[2]?'Q':'S')+'</b> '+(m[1].map(deckChip069).join('')||'0')+'</span>').join('')+'</span>';
  }
  if(s?.phase==='player'&&s.players[s.active]?.heroBoost096&&canAttack067(c)&&attackColors[c.n]==='pink')html+='<span class="boost096">魔力解放</span>';
  const attr=(items615[c.n]||[]).find(m=>m.color);
  if(attr)html+='<span class="gem096" style="color:'+weaknessColors[attr.color]+'">● '+weaknessNames[attr.color]+'</span>';
  return html;
 };
 const validTemplate=c=>{
  const name=c?.n||c?.name;
  if(typeof name!=='string')return null;
  return [...gear066,...stamina,...starter074.flat().map(([n,t])=>({n,t}))].find(t=>t.n===name&&(!c.t||t.t===c.t))||null;
 };
 const details=c=>{
  const t=validTemplate(c);
  return t?cardAttr073(t)+deckCosts068(t):'';
 };
 function translateTree(root){
  if(!root||typeof document.createTreeWalker!=='function'||typeof NodeFilter==='undefined')return;
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  while(walker.nextNode()){
   const node=walker.currentNode;if(!node||node.parentElement?.closest('script,style,textarea'))continue;
   const before=node.nodeValue,after=localize(before);
   if(before!==after){
    const opt=node.parentElement;
    if(opt?.tagName==='OPTION'&&!opt.hasAttribute('value'))opt.value=before;
    node.nodeValue=after;
   }
  }
  for(const node of root.querySelectorAll?.('[title],[aria-label]')||[]){
   for(const attr of ['title','aria-label'])if(node.hasAttribute(attr)){
    const old=node.getAttribute(attr),val=localize(old);if(old!==val)node.setAttribute(attr,val);
   }
  }
 }
 function campNav(){
  if(!['shop','edit'].includes(s?.screen))return;
  const bottom=app.querySelector?.('[data-a="backfire"]');if(!bottom||app.querySelector('.nav096'))return;
  const html=s.screen==='shop'?btn('共有倉庫・デッキ編集','camp096-stock')+btn('倉庫を確認','inventory'):btn('ショップへ','camp096-shop')+btn('倉庫を確認','inventory');
  const h=app.querySelector('h2');
  (h||bottom).insertAdjacentHTML?.(h?'afterend':'beforebegin','<div class="nav096">'+html+'</div>');
 }
 function deckEdit(){
  if(s?.screen!=='edit')return;
  const p=s.players[s.active],cards=[...all(p),...(s.pool||[])];
  const rows=[...app.querySelectorAll('.editrow')];
  const rowCard=row=>{
   const id=Number(row.querySelector('.detailbutton')?.dataset.a?.slice(6));return cards.find(c=>c.id===id)||{t:'remnant',n:''};
  };
  const parent=rows[0]?.parentElement;
  if(parent?.append&&rows.every(r=>r.parentElement===parent)){
   rows.sort((a,b)=>order(rowCard(a),rowCard(b))).forEach(row=>parent.append(row));
  }
  const held=all(p).filter(c=>c.t==='st');
  const halves=held.filter(c=>c.n.includes('/')),doubles=held.filter(c=>c.n.includes('＋'));
  const stats=app.querySelector('.composition')?.parentElement;
  if(stats&&!stats.querySelector('.stam096')){
   const split=Object.entries(halves.reduce((acc,c)=>(acc[c.n]=(acc[c.n]||0)+1,acc),{})).sort();
   stats.insertAdjacentHTML?.('beforeend','<div class="stam096"><b>ハーフスタミナ '+halves.length+'枚</b>　／　複合 '+doubles.length+'枚'+(split.length?'<small>'+split.map(([n,k])=>esc(localize(n))+' ×'+k).join('　')+'</small>':'')+'</div>');
  }
 }
 function skillPanel(){
  if(s?.screen!=='battle')return;
  const p=s.players[s.active],role=roleIndex(p);
  if(s.phase==='defend'){
   const b=app.querySelector?.('[data-a="hero"]');
   if(b){if(role!==0)b.remove();else{b.textContent=p.hero?'堅守・使用済み':'堅守：3ダメージ軽減';b.title=skillInfo[0][1];}}
  }else if(s.phase==='player'&&role>=0){
   const row=app.querySelector?.('[data-a="exchange"]')?.parentElement;
   if(!row)return;
   let buttons='';
   if(role===1)buttons=s.enemies.filter(e=>e.hp>0&&e.pos%3===p.pos%3&&!(s.boss?.name==='覇王ウォルニール'&&e.role==='boss')).map(e=>btn(esc(e.name)+' に1ダメージ','skill096-back'+e.pos,p.hero||p.ready)).join('');
   if(role===2)buttons=s.players.map((q,i)=>btn(esc(q.name)+' を回復','skill096-heal'+i,p.hero||p.ready||!q.discard.length)).join('');
   if(role===3)buttons=btn(p.heroBoost096?'魔力解放を解除':'魔力解放を準備','skill096-spell',p.hero||p.ready||p.used.attack);
   row.insertAdjacentHTML?.('afterend','<div class="skill096"><b>'+skillInfo[role][0]+'</b><small>'+skillInfo[role][1]+' ／ '+(p.hero?'使用済み':'休息まで1回')+'</small>'+buttons+(p.heroBoost096?'<small>魔法攻撃：スタミナ免除</small>':'')+'</div>');
  }
 }
 function openingView(){
  const p=s.players[s.active],pending=s.mulligan096?.pending||[],eligible=pending.includes(s.active);
  const waiting=s.mulligan096?.remaining??pending.length;
  app.dataset.screen='battle';
  app.innerHTML='<small>Alpha 0.9.11</small><h2>戦闘準備</h2><section class="opening096"><h3>'+esc(p.name)+' の初期手札</h3>'+
   '<p>'+(eligible?'攻撃アクションを持つカードがありません。1回だけ6枚すべてを引き直せます。':'ほかのプレイヤーの準備を待っています。')+'</p>'+
   '<div class="opening-hand096">'+p.hand.map(c=>'<div class="playing">'+cardFace058(c)+'</div>').join('')+'</div>'+
   (eligible?'<div class="nav096">'+btn('6枚を引き直す','mulligan096-redraw',false,'primary')+btn('そのまま開始','mulligan096-keep')+'</div>':'')+
   '<small>選択待ち：'+waiting+'人</small></section>';
 }
 const renderBase=render;
 render=function(...args){
  const page=s?.screen,previous=app.dataset.screen,top=typeof window.scrollY==='number'?window.scrollY:0;
  const r=renderBase.apply(this,args);
  if(s?.screen==='battle'&&s.phase==='mulligan096'){openingView();document.querySelector?.('.phase-banner')?.remove?.();}
  else if(s){
   campNav();deckEdit();skillPanel();
   if(s.rests===4&&['map','battle','bonfire'].includes(s.screen)&&!app.querySelector?.('.last096')){
    const h=app.querySelector?.('.hud');
    h?.insertAdjacentHTML?.('afterend','<p class="last096">LAST CHANCE　報酬なし・次の休息または敗北で終了</p>');
   }
   if(s.screen==='shop'){
    for(const c of s.shop||[])if(!legalShop(c)){
     const b=app.querySelector?.('[data-a="buy'+c.id+'"]');
     b?.closest?.('.shoprow070')?.remove?.();
    }
   }
  }
  translateTree(app);
  if(page===previous&&page===s?.screen&&['bonfire','shop','edit','inventory'].includes(page)&&typeof window.scrollTo==='function'&&Math.abs(window.scrollY-top)>2)window.scrollTo(0,top);
  return r;
 };
 app.addEventListener('click',e=>{
  const b=e.target.closest?.('[data-a]');if(!b||b.disabled||!s)return;
  const a=b.dataset.a;
  if(a==='mulligan096-redraw'||a==='mulligan096-keep'){
   e.preventDefault();e.stopImmediatePropagation();if(chooseOpening(s.active,a.endsWith('redraw')))render();return;
  }
  if(a.startsWith('skill096-')){
   e.preventDefault();e.stopImmediatePropagation();if(useSkill(s.active,a))render();return;
  }
  if(a==='camp096-stock'&&s.screen==='shop'||a==='camp096-shop'&&s.screen==='edit'){
   e.preventDefault();e.stopImmediatePropagation();
   s.screen=a==='camp096-stock'?'edit':'shop';
   if(s.screen==='edit'){s.editTab='stock';s.filter='すべて';}
   render();return;
  }
  if(s.screen==='shop'&&/^buy\d+$/.test(a)&&!legalShop(s.shop.find(c=>c.id===Number(a.slice(3))))){
   e.preventDefault();e.stopImmediatePropagation();return;
  }
  if(!isOnline()&&s.screen==='map'&&s.rests===4&&a==='node0'){
   e.preventDefault();e.stopImmediatePropagation();if(confirm('LAST CHANCE：ここで休息するとゲームが終了します。終了しますか？')){rest(false);render();}
  }
 },true);
 // Dialogs, animations, card catalog and locally generated UI also use the new
 // wording, without changing persisted names or the payment engine's keys.
 if(typeof MutationObserver==='function'&&document.body){
  let queued=false;
  new MutationObserver(records=>{
   if(queued)return;queued=true;
   queueMicrotask(()=>{queued=false;translateTree(document.body);});
  }).observe(document.body,{subtree:true,childList:true,characterData:true});
 }
 if(typeof document.addEventListener==='function')document.addEventListener('input',e=>{
  const input=e.target;
  if(input?.id!=='catalogSearch071'||!input.value.includes('理力'))return;
  const value=input.value,a=input.selectionStart,b=input.selectionEnd;
  input.value=value.replace(/理力/g,'知性');
  queueMicrotask(()=>{input.value=value;input.setSelectionRange?.(a,b);});
 },true);
 globalThis.CardSystem096={localize,order,details,legalShop,canRedraw,chooseOpening,useSkill};
 translateTree(app);
})();
