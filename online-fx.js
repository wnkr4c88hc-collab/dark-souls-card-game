/* Presentation-only transport for the installed engine's public feedback. */
const statuses=[['stagger','ふらつき'],['frost','冷気'],['poison','毒'],['bleed','出血']];
const flags=x=>Object.fromEntries(statuses.map(([k])=>[k,!!x?.[k]]));
const cards=a=>(a||[]).map(c=>({id:c.id,n:String(c.n||'CARD')}));
const integerPos=x=>Number.isInteger(x)&&x>=0&&x<6?x:null;
const short=x=>String(x??'').slice(0,80);
function normalEvent(e){
 if(!e||!['enemy','player'].includes(e.side)||!['attack','damage','dodge','block','status'].includes(e.kind))return null;
 return {side:e.side,kind:e.kind,source:short(e.source),target:short(e.target),
  sourcePos:integerPos(e.sourcePos),targetPos:integerPos(e.targetPos),
  amount:Number.isFinite(e.amount)?Math.max(0,e.amount):0,original:Number.isFinite(e.original)?e.original:null,
  weakness:!!e.weakness,ranged:!!e.ranged,area:!!e.area073,status:short(e.status)};
}
export const captureFeedback=normalEvent;
export function captureVisualState(state){
 if(!state)return null;
 return {screen:state.screen,node:state.node,round:state.round,idx:state.idx,phase:state.phase,results:{...state.results},bank:state.bank,pool:cards(state.pool),boss:state.boss?{stage:state.boss.stage,clone:!!state.boss.clone}:null,
  enemies:(state.enemies||[]).map(e=>({ref:e,name:short(e.name),hp:e.hp,pos:e.pos,role:e.role,flags:flags(e)})),
  players:(state.players||[]).map(p=>({name:short(p.name),pos:p.pos,flags:flags(p),hand:cards(p.hand),deck:cards(p.deck),discard:cards(p.discard)}))};
}
const has=(xs,c)=>xs.some(a=>a.id===c.id);
export function visualBatch(before,after,feedback,index,revision){
 const empty={revision,combat:[],deaths:[],moves:[],transitions:[],purchases:[]};
 if(!before||!after)return empty;
 if(before.screen==='bonfire'&&after.screen==='bonfire'&&Number.isFinite(before.bank)&&Number.isFinite(after.bank)&&before.bank>after.bank){
  const added=(after.pool||[]).filter(c=>!has(before.pool||[],c));
  if(added.length===1)return {...empty,purchases:[{name:short(added[0].n),cost:before.bank-after.bank}]};
 }
 if(!['battle','victory'].includes(after.screen))return empty;
 const entering=after.screen==='battle'&&before.screen!=='battle';
 const continuing=before.screen==='battle'&&['battle','victory'].includes(after.screen)&&before.node===after.node;
 if(!entering&&!continuing)return empty;
 const combat=continuing?feedback.filter(Boolean).slice(0,24).map(e=>({...e})):[];
 const deaths=[],moves=[],transitions=[];
 if(continuing){
  const sameEvent=(side,pos,kind)=>combat.some(e=>e.side===side&&e.targetPos===pos&&e.kind===kind);
  for(const p of before.enemies){
   const next=after.enemies.find(e=>e.ref===p.ref);
   const hit=combat.find(e=>e.side==='enemy'&&e.targetPos===p.pos&&e.target===p.name&&e.kind==='damage');
   if(p.hp>0&&((next&&next.hp<=0)||(!next&&hit&&hit.amount>=p.hp))){
    deaths.push({pos:p.pos,name:p.name,boss:p.role==='boss'});continue;
   }
   if(!next||next.hp<=0)continue;
   for(const [k,label] of statuses)if(next.flags[k]&&!p.flags[k])combat.push({side:'enemy',kind:'status',target:next.name,targetPos:next.pos,status:label});
  }
  const previousBoss=before.enemies.find(e=>e.role==='boss'),currentBoss=after.enemies.find(e=>e.role==='boss');
  if(previousBoss?.hp>0&&currentBoss?.hp>0&&before.boss&&after.boss){
   const kind=before.boss.stage===1&&after.boss.stage===2?'phase':before.boss.clone!==after.boss.clone?after.boss.clone?'clone-enter':'clone-return':null;
   if(kind)transitions.push({kind,pos:currentBoss.pos,oldPos:previousBoss.pos,oldName:previousBoss.name,name:currentBoss.name});
  }
  after.players.forEach((p,i)=>{
   const old=before.players[i];if(!old)return;
   const reveal=before.phase==='reveal'||before.idx!==after.idx||before.round!==after.round;
   if(after.results[i]==='DODGE'&&(reveal||before.results[i]!=='DODGE')&&!sameEvent('player',p.pos,'dodge')){
    combat.push({side:'player',kind:'dodge',source:after.enemies[after.idx]?.name||'',target:p.name,targetPos:p.pos,amount:0});
   }
   for(const [k,label] of statuses){
    if(p.flags[k]&&!old.flags[k]&&!(k==='stagger'&&sameEvent('player',p.pos,'status')))
     combat.push({side:'player',kind:'status',target:p.name,targetPos:p.pos,status:label});
   }
  });
 }
 // Only the member's own cards have names. All other members' moves are counts.
 after.players.forEach((p,i)=>{
  const old=before.players[i];if(!old)return;
  const draw=entering?p.hand:p.hand.filter(c=>!has(old.hand,c));
  const discard=entering?[]:p.discard.filter(c=>!has(old.discard,c));
  if(!draw.length&&!discard.length)return;
  moves.push({player:p.name,pos:p.pos,own:i===index,drawCount:draw.length,discardCount:discard.length,
   draw:i===index?draw.slice(0,12).map(c=>c.n):[],
   discard:i===index?discard.slice(0,12).map(c=>({name:has(old.hand,c)?c.n:'CARD',fromHand:has(old.hand,c)})):[]});
 });
 return {revision,combat:combat.slice(0,36),deaths:deaths.slice(0,12),moves,transitions,purchases:[]};
}
export const hasVisuals=b=>!!b&&(b.combat?.length||b.deaths?.length||b.moves?.length||b.transitions?.length||b.purchases?.length)>0;
export function effectSchedule(batch){
 const combat=[];let cursor=0,areaDelay=null,combatEnd=0;
 for(const e of batch.combat||[]){
  let delay=cursor;
  if(e.area){if(areaDelay===null){areaDelay=cursor;cursor+=580;}delay=areaDelay;}
  else {areaDelay=null;cursor+=e.kind==='status'?370:580;}
  const duration=e.kind==='attack'?1000:850;
  const travel=e.ranged&&e.sourcePos!==null&&e.sourcePos!==undefined?260:0;
  combat.push({e,delay,duration,travel});combatEnd=Math.max(combatEnd,delay+duration+travel);
 }
 const deaths=(batch.deaths||[]).map(d=>({d,delay:Math.max(0,combatEnd-120),duration:d.boss?1300:950}));
 const cardEnd=(batch.moves||[]).reduce((n,m)=>Math.max(n,Math.min(6,m.discardCount)*85+Math.min(6,m.drawCount)*85+470),0);
 const transitions=(batch.transitions||[]).map(t=>({t,delay:Math.max(0,combatEnd-120),duration:1750}));
 const purchaseEnd=(batch.purchases||[]).length?1350:0;
 return {combat,deaths,transitions,duration:Math.max(combatEnd,cardEnd,purchaseEnd,...deaths.map(x=>x.delay+x.duration),...transitions.map(x=>x.delay+x.duration),0)};
}
export function createOnlineEffects(main){
 let layer=null,timers=[],hidden=[],previous={};
 const reduce=()=>globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches===true;
 const root=()=>{
  if(!layer?.isConnected){layer=document.createElement('div');layer.className='net-fx-layer';layer.setAttribute('aria-hidden','true');document.body.append(layer);}
  return layer;
 };
 const get=(key)=>main.querySelector('[data-a="'+key+'"]');
 const rect=el=>{if(!el)return null;const r=el.getBoundingClientRect();return r.width&&r.height?{x:r.left+r.width/2,y:r.top+r.height/2,left:r.left,top:r.top,w:r.width,h:r.height}:null;};
 const viewport=()=>({w:window.innerWidth||360,h:window.innerHeight||640});
 const fallback=(side='enemy')=>{const {w,h}=viewport();return {x:w*.5,y:h*(side==='enemy'?.31:.53)};};
 const point=(key,side)=>rect(get(key))||previous[key]?.rect||fallback(side);
 function remember(){
  const next={};
  for(const side of ['enemy','cell'])for(let i=0;i<6;i++){
   const key=side+i,el=get(key),r=rect(el);if(r)next[key]={rect:r,card:side==='enemy'?el.cloneNode(true):null};
  }
  for(const el of main.querySelectorAll('.hand [data-a]')){const r=rect(el);if(r)next[el.dataset.a]={rect:r};}
  const hand=rect(main.querySelector('.hand')),discard=rect(get('discardview'));
  if(hand)next.hand={rect:hand};if(discard)next.discard={rect:discard};previous=next;
 }
 function clear(){
  timers.forEach(clearTimeout);timers=[];hidden.forEach(el=>el.classList.remove('net-fx-dead'));hidden=[];
  layer?.remove();layer=null;
 }
 const later=(fn,ms)=>timers.push(setTimeout(fn,ms));
 function make(cls,txt,x,y){
  const node=document.createElement('div');node.className=cls;node.textContent=txt||'';
  node.style.left=x+'px';node.style.top=y+'px';root().append(node);return node;
 }
 function animate(node,keyframes,duration,delay=0){
  if(typeof node.animate==='function'){
   const a=node.animate(keyframes,{duration,delay,fill:'both',easing:'ease-out'});
   a.finished.then(()=>node.remove(),()=>node.remove());
  }else {node.style.opacity='0';later(()=>{node.style.opacity='1';},delay);later(()=>node.remove(),duration+delay);}
 }
 function label(text,x,y,delay=0,duration=850,color='#dac7a5'){
  const {w,h}=viewport();const n=make('net-fx-label',text,Math.min(w-12,Math.max(12,x)),Math.min(h-45,Math.max(26,y)));
  n.style.color=color;animate(n,[{opacity:0,transform:'translate(-50%,7px)'},{opacity:1,transform:'translate(-50%,0)',offset:.18},{opacity:1,offset:.76},{opacity:0,transform:'translate(-50%,-12px)'}],duration,delay);
 }
 function play(batch,{victory=false}={}){
  clear();if(!hasVisuals(batch))return 0;
  const schedule=effectSchedule(batch),{w,h}=viewport(),reduced=reduce();
  const factor=reduced?.35:1,dt=n=>Math.round(n*factor);
  let areaShown=false;
  for(const {e,delay,duration,travel} of schedule.combat){
   const target=point((e.side==='enemy'?'enemy':'cell')+e.targetPos,e.side);
   const source=point((e.side==='enemy'?'cell':'enemy')+e.sourcePos,e.side==='enemy'?'player':'enemy');
   const color=e.kind==='dodge'?'#9bdbb2':e.kind==='block'?'#a6c9ed':e.kind==='status'||e.weakness?'#e8c879':e.kind==='attack'?'#dac7a5':'#f2a495';
   if(e.ranged&&travel&&!reduced){
    const bolt=make('net-fx-bolt','',source.x,source.y);
    animate(bolt,[{opacity:0,transform:'translate(-50%,-50%)'},{opacity:1,offset:.15},{opacity:0,transform:'translate('+ (target.x-source.x)+'px,'+(target.y-source.y)+'px)'}],dt(travel),dt(delay));
   }
   const title=e.kind==='attack'?'ATTACK':e.kind==='dodge'?'DODGE':e.kind==='block'?'BLOCK':e.kind==='status'?(e.status||(e.source==='STAGGER'?'ふらつき':'状態異常')):e.weakness?'WEAKNESS':'DAMAGE';
   if(!e.area||!areaShown){
    label(e.area?(e.source||'')+' · AREA ATTACK':[e.source,e.target].filter(Boolean).join(' → ')+(e.source||e.target?' · ':'')+title,w*.5,h*.18,dt(delay+travel),dt(duration),color);
    if(e.area)areaShown=true;
   }
   if(e.kind!=='attack'&&e.targetPos!==null&&e.targetPos!==undefined){
    const t=e.kind==='status'?title:e.kind==='dodge'?'DODGE':e.amount?'−'+e.amount:e.kind==='block'?'BLOCK':'0';
    const n=make('net-fx-number',t,target.x,target.y);
    n.style.color=color;animate(n,[{opacity:0,transform:'translate(-50%,6px)'},{opacity:1,offset:.2},{opacity:0,transform:'translate(-50%,-34px)'}],dt(duration),dt(delay+travel));
   }
  }
  for(const {d,delay,duration} of schedule.deaths){
   const key='enemy'+d.pos,old=previous[key],r=old?.rect||rect(get(key));if(!r)continue;
   const n=make('net-fx-ghost','',r.left,r.top);n.style.width=r.w+'px';n.style.height=r.h+'px';
   if(old?.card){const clone=old.card.cloneNode(true);clone.removeAttribute('data-a');clone.removeAttribute('id');clone.classList.remove('active','target050');clone.disabled=true;clone.style.cssText+=';width:100%;height:100%;margin:0;pointer-events:none;';n.append(clone);}else n.textContent=d.name;
   if(victory)later(()=>{const el=get(key);if(el){el.classList.add('net-fx-dead');hidden.push(el);}},dt(delay));
   animate(n,[{opacity:1,filter:'brightness(1)'},{opacity:1,filter:'brightness(3)',offset:.24},{opacity:0,filter:'brightness(4)',transform:'translateY(-15px)'}],dt(duration),dt(delay));
   if(!reduced)for(let i=0;i<36;i++){
    const particle=make('net-fx-particle','',r.left+Math.random()*r.w,r.top+Math.random()*r.h);
    const size=1+Math.random()*3;particle.style.width=particle.style.height=size+'px';
    animate(particle,[{opacity:0},{opacity:.95,offset:.18},{opacity:0,transform:'translate('+((Math.random()-.5)*90)+'px,'+(-30-Math.random()*90)+'px) scale(.2)'}],dt(duration*.85),dt(delay+Math.random()*duration*.12));
   }
  }
  for(const {t,delay,duration} of schedule.transitions){
   const key='enemy'+t.pos,old=previous['enemy'+t.oldPos],r=rect(get(key))||old?.rect;
   const title=t.kind==='phase'?'PHASE II · 覚醒':t.kind==='clone-enter'?'分身出現':'本体復帰';
   if(r){
    const n=make('net-fx-ghost transition-net097','',r.left,r.top);n.style.width=r.w+'px';n.style.height=r.h+'px';
    if(old?.card){const copy=old.card.cloneNode(true);copy.removeAttribute('data-a');copy.removeAttribute('id');copy.disabled=true;copy.style.cssText+=';width:100%;height:100%;margin:0';n.append(copy);}else n.textContent=t.oldName;
    animate(n,[{opacity:1,filter:'brightness(1)'},{opacity:1,filter:'brightness(3)',offset:.25},{opacity:1,filter:'brightness(.25)',offset:.47},{opacity:0,filter:'brightness(2)',offset:.65},{opacity:0}],dt(duration),dt(delay));
    if(!reduced){
     const current=get(key);
     if(current){
      const ghost=make('net-fx-ghost','',r.left,r.top);ghost.style.width=r.w+'px';ghost.style.height=r.h+'px';
      const copy=current.cloneNode(true);copy.removeAttribute('data-a');copy.removeAttribute('id');copy.disabled=true;copy.style.cssText+=';width:100%;height:100%;margin:0';ghost.append(copy);
      animate(ghost,[{opacity:0},{opacity:1,filter:'brightness(2)',offset:.35},{opacity:0,filter:'brightness(1)'}],dt(850),dt(delay+900));
     }
    }
   }
   label(title+' · '+t.name,w*.5,h*.25,dt(delay+770),dt(960),'#edcc8e');
  }
  for(const p of batch.purchases||[]){
   const n=make('net-fx-label purchase097','購入完了 · '+p.name+'　−'+p.cost+' ソウル',w*.5,Math.min(h*.20,125));
   animate(n,[{opacity:0,transform:'translate(-50%,-8px)'},{opacity:1,transform:'translate(-50%,0)',offset:.14},{opacity:1,offset:.8},{opacity:0,transform:'translate(-50%,8px)'}],dt(1350),0);
   if(!reduced){const card=make('net-fx-card',p.name,w*.5,h*.36);
    animate(card,[{opacity:0,transform:'translate(-50%,-50%) scale(.7)'},{opacity:1,transform:'translate(-50%,-50%) scale(1.1)',offset:.24},{opacity:1,offset:.62},{opacity:0,transform:'translate(-50%,50px) scale(.7)'}],dt(1100),dt(100));}
  }
  for(const [i,m] of (batch.moves||[]).entries()){
   const lane=Math.min(h-70,Math.max(80,h*.72+i*30));
   const hand=m.own?(rect(main.querySelector('.hand'))||previous.hand?.rect||{x:w*.5,y:lane}):point('cell'+m.pos,'player');
   const discard=rect(get('discardview'))||previous.discard?.rect||{x:w*.85,y:lane-45};
   const deck={x:w*.12,y:discard.y};
   const fly=(txt,from,to,delay)=>{
    const n=make('net-fx-card',txt,from.x,from.y);
    animate(n,[{opacity:0,transform:'translate(-50%,-50%) scale(.7)'},{opacity:1,offset:.18},{opacity:1,offset:.72},{opacity:0,transform:'translate('+(to.x-from.x-22)+'px,'+(to.y-from.y-30)+'px) scale(.7)'}],dt(460),dt(delay));
   };
   if(!reduced){
    for(let j=0;j<Math.min(6,m.discardCount);j++){const c=m.discard[j];fly(m.own?c?.name||'CARD':'CARD',c?.fromHand||!m.own?hand:deck,discard,j*85);}
    for(let j=0;j<Math.min(6,m.drawCount);j++)fly(m.own?m.draw[j]||'CARD':'CARD',deck,hand,Math.min(6,m.discardCount)*85+j*85);
   }
   label(m.player+' '+[m.drawCount?'DRAW +'+m.drawCount:'',m.discardCount?'DISCARD +'+m.discardCount:''].filter(Boolean).join('　'),w*.5,lane-55,0,dt(Math.min(1400,Math.max(650,schedule.duration))), '#e4cc9a');
  }
  const duration=Math.max(dt(schedule.duration),dt(650));
  later(()=>{if(!victory)clear();},duration+80);
  return duration+100;
 }
 return {play,remember,clear};
}
