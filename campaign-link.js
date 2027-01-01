/* Transport adapter for the installed engine. No battle rules or card database. */
import {captureFeedback,captureVisualState,visualBatch,hasVisuals,createOnlineEffects} from "./online-fx.js?v=09100";
const SDK='https://www.gstatic.com/firebasejs/13.5.1/';
const CONFIG={
 apiKey:'AIzaSyA7CF6xLnZgezjaYTNuPVjK2GEAHD_qa_U',
 authDomain:'dark-souls-card-game-a53f9.firebaseapp.com',
 projectId:'dark-souls-card-game-a53f9',
 databaseURL:'https://dark-souls-card-game-a53f9-default-rtdb.asia-southeast1.firebasedatabase.app',
 appId:'1:30924627026:web:90fece39e533323e1e938b'
};
const slots=['0','1','2','3'];
export const roster=room=>slots.filter(slot=>room.seats?.[slot]).map(slot=>({slot,role:room.seats[slot].role}));
export function voteOutcome(votes,party){
 if(!party.length)return {status:'waiting',route:null};
 const valid=party.map(p=>votes[p.slot]).filter(v=>Number.isInteger(v)&&v>=0&&v<=7);
 if(valid.length!==party.length)return {status:'waiting',route:null};
 const counts=new Map();for(const v of valid)counts.set(v,(counts.get(v)||0)+1);
 const max=Math.max(...counts.values()),tied=[...counts].filter(([,n])=>n===max).map(([v])=>v);
 return tied.length===1?{status:'decided',route:tied[0]}:{status:'tied',route:null};
}
export const tally=(votes,party)=>voteOutcome(votes,party).route;
// The map nodes are SVG groups, not HTML buttons. Once the votes are
// finalized, call the installed engine's encounter entry point directly.
export function enterVotedRoute(chosen,engine){
 if(!Number.isInteger(chosen)||chosen<0||chosen>7)return false;
 if(engine.getScreen()!=='map')return false;
 if(chosen===0){
  if(typeof engine.rest!=='function')return false;
  engine.rest();engine.draw();return ['bonfire','over'].includes(engine.getScreen());
 }
 engine.enter(chosen);
 engine.draw();
 return engine.getScreen()==='battle';
}
// Keep native checkbox semantics and add an unmistakable visual mark.
export function decorateDialogChoice(input){
 const label=input.closest('label');if(!label)return;
 label.classList.add('net-check-choice');
 if(!label.querySelector('.net-check-mark')){
  const mark=input.ownerDocument.createElement('span');
  mark.className='net-check-mark';mark.setAttribute('aria-hidden','true');
  input.after(mark);
 }
}
const clone=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v));
const pick=(o,keys)=>Object.fromEntries(keys.filter(k=>o?.[k]!==undefined).map(k=>[k,clone(o[k])]));
const fields=['action','selected','weapon','guard','mode063','guardMode064','itemMode615','notice','campPage','shopTab','editTab','filter'];
export const emptyEditor=()=>({action:'',selected:[],weapon:null,guard:null,mode063:0,guardMode064:0,itemMode615:0,notice:'',campPage:'bonfire',shopTab:'gear',editTab:'deck',filter:'すべて'});
export const readEditor=state=>({...emptyEditor(),...pick(state,fields)});
export const sceneKey=state=>[state.screen,state.node??'-',state.round??'-',state.phase??'-',state.idx??'-',state.pending?.[0]??'-'].join('/');
export const voteScene=(state,round)=>sceneKey(state)+(state.screen==='map'?'/vote/'+round:state.screen==='victory'?'/reward/'+round:['bonfire','formation'].includes(state.screen)?'/camp/'+round+'/'+(state.rests||0):'');
const campPages=['bonfire','shop','edit'];
export const campPage=editor=>campPages.includes(editor?.campPage)?editor.campPage:'bonfire';
export const everyoneAtFire=(party,editors)=>party.every(m=>campPage(editors[m.slot])==='bonfire');
const campFilters=['すべて','武器','防具','スタミナ','残骸'];
export function campAction(state,key,host,editor,allBack=true){
 const page=state.screen==='bonfire'?campPage(editor):state.screen;
 if(!campPages.includes(page))return false;
 if(page==='bonfire'){
  if(['shop','edit','inventory'].includes(key))return true;
  if(key==='reform'||key==='resume')return host&&allBack&&(key!=='resume'||!state.choice076);
  return host&&!!state.choice076&&(/^choice076:\d+$/.test(key)||key==='choice076-confirm');
 }
 if(page==='shop')return ['backfire','shopgear','shopst','camp096-stock','inventory'].includes(key)||/^buy\d+$/.test(key)||/^buyst[0-7]$/.test(key);
 if(['backfire','editdeck','editstock','add-filler','camp096-shop','inventory'].includes(key))return true;
 if(key.startsWith('campFilter:'))return campFilters.includes(key.slice(11));
 return /^(add|remove|detail)\d+$/.test(key);
}
// The editor receives a stable, unordered composition, never the actual pile order.
export function editComposition(player){
 return [...player.hand,...player.deck,...player.discard].map(clone).sort((a,b)=>Number(a.id)-Number(b.id));
}
const buttonKey=el=>el.dataset.a||(el.dataset.uiAction==='add-filler'?'add-filler':'');
export function resolveCampButton(key,buttons,owned,pool){
 const exact=buttons.find(el=>buttonKey(el)===key);
 if(exact&&!exact.disabled)return exact;
 const match=/^(remove|detail)(\d+)$/.exec(key);
 if(!match)return null;
 const cards=match[1]==='remove'?owned:[...owned,...pool];
 const wanted=cards.find(c=>c.id===Number(match[2]));
 if(!wanted)return null;
 return buttons.find(el=>{
  const m=new RegExp('^'+match[1]+'(\\d+)$').exec(buttonKey(el));
  const card=m&&cards.find(c=>c.id===Number(m[1]));
  return !el.disabled&&card&&card.n===wanted.n&&card.t===wanted.t;
 })||null;
}
// The shared reward panel is a projection of the installed engine's state.
// Unopened rewards stay hidden in every member view, including the host's projection.
export function rewardAction(state,key,host){
 const r=state.reward;
 if(state.screen!=='victory'||!r||!Array.isArray(r.cards)||!Array.isArray(r.open)||r.claimed)return false;
 if(key==='rewardDraw622')return r.cards.length>0&&!r.dealt;
 if(key==='rewardAll621')return !!r.dealt&&r.open.length<r.cards.length;
 if(key==='return')return host&&r.open.length===r.cards.length;
 const match=/^rewardReveal621_(\d+)$/.exec(key);
 return !!match&&!!r.dealt&&Number(match[1])<r.cards.length&&!r.open.includes(Number(match[1]));
}
export function rewardVisual(previous,current,scene){
 if(!current)return {next:null,deal:false,reveal:-1};
 const next={scene,dealt:!!current.dealt,open:[...(current.open||[])]};
 if(!previous||previous.scene!==scene)return {next,deal:false,reveal:-1};
 const opened=next.open.filter(i=>!previous.open.includes(i));
 return {next,deal:!previous.dealt&&next.dealt,reveal:opened.length===1?opened[0]:-1};
}
export function resultAfter(before,state,previous){
 if(state.screen==='victory')return 'victory';
 if(state.screen==='win')return 'win';
 if(state.screen==='bonfire'||state.screen==='over'){
  return /^(battle|victory)\//.test(before)||previous==='defeat'?'defeat':null;
 }
 return null;
}
// Sale listings and owned cards are different instances. A matching name alone
// is never evidence of a duplicate: an independent reward may have that name.
const inventoryId=c=>c?.id==null?null:String(c.id);
export function warehouseCards(state,cards=state.pool){
 // Before the first rest only temporary encounter rewards can exist.
 // Purchases and deck editing are not available until that rest.
 if(cards===state.pool&&state.rests===0)return [];
 const listings=(state.shop||[]).filter(c=>c&&!c.sold);
 const ids=new Set(listings.map(inventoryId).filter(id=>id!==null));
 return (Array.isArray(cards)?cards:[]).filter(c=>{
  if(!c)return false;
  const id=inventoryId(c);
  if(id!==null&&ids.has(id))return false;
  // A copied offer may retain its sale metadata while getting a new ID.
  // The engine's acquired item instances contain neither price nor sold.
  return !listings.some(offer=>c===offer||
   (c.price!==undefined&&c.price===offer.price&&c.n===offer.n&&c.t===offer.t));
 });
}
export function sanitizeWarehouse(state){
 if(!state)return;
 state.pool=warehouseCards(state);
 state.pendingLoot=warehouseCards(state,state.pendingLoot||[]);
}
// Only these already-owned instances and newly earned rewards can cross a
// rest boundary. This protects even against copied listings with fresh IDs.
export function warehouseBeforeRest(state){
 return {rests:state.rests,owned:warehouseCards(state),pending:warehouseCards(state,state.pendingLoot||[])};
}
export function warehouseAfterRest(state,before,forced){
 if(state.rests!==before.rests+1)return;
 const allowed=[...before.owned,...(forced?[]:before.pending)];
 if(state.bonfireReward075?.stage===state.rests+1&&state.bonfireReward075.card)
  allowed.push(state.bonfireReward075.card);
 const ids=new Set(allowed.map(inventoryId).filter(id=>id!==null)),refs=new Set(allowed),seen=new Set();
 state.pool=warehouseCards(state).filter(c=>{
  const id=inventoryId(c),key=id??c;
  if(!(id!==null&&ids.has(id)||refs.has(c))||seen.has(key))return false;
  seen.add(key);return true;
 });
 sanitizeWarehouse(state);
}
export function sharedInventory(state){
 const aggregate=cards=>{
  const items=new Map();
  for(const c of cards||[]){
   if(typeof c?.n!=='string'||!c.n)continue;
   const key=c.t+'|'+c.n,entry=items.get(key)||{name:c.n,t:c.t,count:0};entry.count++;items.set(key,entry);
  }
  return [...items.values()].sort((a,b)=>a.name.localeCompare(b.name,'ja'));
 };
 return {securedSouls:state.bank||0,pendingSouls:state.temp||0,
  securedCards:aggregate(warehouseCards(state)),pendingCards:aggregate(warehouseCards(state,state.pendingLoot||[]))};
}
const counts=n=>Array.from({length:n},()=>({}));
export function publicView(state,room,party,revision,votes,formationDone,acks,layoutRev=0,voteRound=0,editors={}){
 return {epoch:room.createdAt,revision,layoutRev,screen:state.screen,map:state.map,
  scene:voteScene(state,voteRound),voteRound,votes:{...votes},formationDone:{...formationDone},acks:{...acks},
  campPages:state.screen==='bonfire'?Object.fromEntries(party.map(m=>[m.slot,campPage(editors[m.slot])])):{},
  players:party.map((m,i)=>({slot:m.slot,role:m.role,pos:state.players[i].pos,
    deckCount:state.players[i].deck.length,handCount:state.players[i].hand.length,discardCount:state.players[i].discard.length}))};
}
// Only display data crosses to a member. The deck order, future encounters,
// future boss behavior, unexposed rewards and every other hand stay host-only.
export function modelFor(state,index,editor){
 const model={...pick(state,['screen','map','levels','cleared','revealed','rests','bank','bankloot','temp','loot','node','round','idx','phase','results','pending','formReturn']),
  ...emptyEditor(),...clone(editor||{}),active:index,auto:false,preview:null,
  log:[],pool:[],shop:[],pendingLoot:[],
  players:state.players.map((p,i)=>({
    ...pick(p,['name','pos','taunt','ready','hero','used','stagger','frost','poison','bleed','toxic','buff615','heroBoost096','burn','status']),
    used:clone(p.used||{}),
    deck:counts(p.deck.length),
    hand:i===index?clone(p.hand):counts(p.hand.length),
    discard:i===index?clone(p.discard):counts(p.discard.length)
  }))};
 if(state.screen==='bonfire'){
  model.screen=campPage(editor);
  Object.assign(model,pick(state,['bonfireReward075','choice076']));
  if(model.screen==='shop')model.shop=clone(state.shop||[]);
  if(model.screen==='edit'){
   model.pool=clone(warehouseCards(state));
   const own=model.players[index];own.deck=editComposition(state.players[index]);own.hand=[];own.discard=[];
  }
 }
 if(state.screen==='battle'){
  if(state.phase==='mulligan096'){
   const pending=state.mulligan096?.pending||[];
   model.mulligan096={pending:pending.includes(index)?[index]:[],remaining:pending.length};
  }
  model.enemies=state.enemies.map(e=>({...pick(e,['name','hp','max','pos','role','def','atk','slots','area','weakness','behavior','stagger','frost','poison','bleed','toxic','burn','status','tier097','ability','revived']),slots:[...(e.slots||[])]}));
  model.boss=state.boss?pick(state.boss,['name','stage']):null;
 }
 if(['win','over'].includes(state.screen)&&state.stats097)model.stats097=clone(state.stats097);
 if(state.screen==='victory'&&state.reward){
  model.reward={...pick(state.reward,['souls','loot','dealt','open','claimed','lastReveal']),open:clone(state.reward.open||[]),
    cards:state.reward.cards.map((c,i)=>state.reward.open?.includes(i)?clone(c):{})};
 }
 return model;
}
export function validateCommand(c,revision,screen){
 if(!c||typeof c.id!=='string'||!c.id||c.id.length>80||!Number.isInteger(c.revision)||c.revision<0||c.revision>revision)return false;
 if(screen==='formation')return Number.isInteger(c.value)&&(c.type==='move'&&c.value>=0&&c.value<6||c.type==='ready'&&[0,1].includes(c.value));
 if(screen==='map')return c.type==='vote'&&Number.isInteger(c.value)&&c.value>=0&&c.value<=7;
 if(c.type==='engine'||c.type==='dialog'||c.type==='confirm')return typeof c.value==='string'&&c.value.length<=80&&c.scene?.length<=100;
 return false;
}
export function allowedAction(state,index,key,host,editor){
 if(state.screen==='victory')return rewardAction(state,key,host);
 if(state.screen!=='battle')return false;
 if(state.phase==='mulligan096')return !!state.mulligan096?.pending.includes(index)&&['mulligan096-redraw','mulligan096-keep'].includes(key);
 if(state.phase==='reveal')return host&&key==='reveal';
 if(state.phase==='resolved')return host&&key==='next';
 if(state.phase==='defend'){
  return state.pending?.[0]===index&&(/^(card\d+|guard064_\d+|block|take|cancelall)$/.test(key)||key==='hero'&&state.players[index]?.name==='騎士'&&!state.players[index]?.hero);
 }
 if(state.phase!=='player')return false;
 const p=state.players[index];
 if(key.startsWith('skill096-')){
  if(!p||p.ready||p.hero)return false;
  return p.name==='暗殺者'&&/^skill096-back[0-5]$/.test(key)&&state.enemies.some(e=>e.hp>0&&e.pos===Number(key.at(-1))&&e.pos%3===p.pos%3)||
   p.name==='魔術師'&&key==='skill096-spell'&&!p.used?.attack||
   p.name==='伝令'&&/^skill096-heal[0-3]$/.test(key)&&!!state.players[Number(key.at(-1))]?.discard.length;
 }
 return /^(card\d+|enemy[0-5]|ready|exchange|move|cancel|cancelall|mode063_\d+|itemMode615_\d+|itemUse615_\d+)$/.test(key)||
   /^cell[0-5]$/.test(key)&&editor?.action==='move';
}
async function boot(){
 const status=document.getElementById('netstatus'),partyText=document.getElementById('netparty'),actions=document.getElementById('netactions');
 const main=document.getElementById('app'),say=t=>status.textContent=t;
 const code=new URLSearchParams(location.search).get('room');
 if(!/^\d{6}$/.test(code||''))throw Error('ルームコードがありません。ロビーから入り直してください。');
 const [core,auth,dbapi]=await Promise.all([import(SDK+'firebase-app.js'),import(SDK+'firebase-auth.js'),import(SDK+'firebase-database.js')]);
 const firebase=core.initializeApp(CONFIG),a=auth.getAuth(firebase);
 await auth.setPersistence(a,auth.browserSessionPersistence);await a.authStateReady();
 if(!a.currentUser)throw Error('ロビーから入り直してください。');
 const user=a.currentUser,db=dbapi.getDatabase(firebase);
 const roomRef=dbapi.ref(db,'lobbies088/'+code),room=(await dbapi.get(roomRef)).val(),party=roster(room||{});
 const me=party.findIndex(p=>room.seats[p.slot].uid===user.uid);
 if(me<0||room?.phase!=='started'||party.length<2||new Set(party.map(p=>p.role)).size!==party.length)throw Error('開始済みルームが見つかりません。');
 const mySlot=party[me].slot,host=mySlot==='0';
 const base=dbapi.ref(db,'campaign088/'+code+'/'+String(room.createdAt)),ref=path=>dbapi.child(base,path);
 let latest=null,privateView=null,revision=0,layoutRev=0,voteRound=0,votes={},formationDone={},acks={},editors={},seatRev={},notes={},prompts={};
 let busy=false,connected=false,ended=false,bypass=false,pending=null,processing=Promise.resolve(),readyHost=false;
 let modalOwner=null,stable=null,result=null,publishedScene='',renderedReward=null,warehouseDialog=null;
 // The host sends only the effect deltas of completed authoritative actions.
 // Neither the engine's deck order nor another player's card identities are sent.
 let previousFx=null,feedback=[],displayedScreen=null,visualRevision=null,victoryHold=null,forceEngineRender=false;
 const effects=createOnlineEffects(main);
 if(host){
  const originalRest=rest;
  rest=function(...args){
   if(!s)return originalRest.apply(this,args);
   sanitizeWarehouse(s);
   const state=s,before=warehouseBeforeRest(state);
   const result=originalRest.apply(this,args);
   if(s===state)warehouseAfterRest(state,before,!!args[0]);
   return result;
  };
  window.combatFeedback048=e=>{const safe=captureFeedback(e);if(safe&&feedback.length<36)feedback.push(safe);};
  const originalRender=render;
  render=function(...args){
   if(s)sanitizeWarehouse(s);
   // Keep the last battle view until the final visual sequence ends. During
   // an input transaction the real engine can still render to find its buttons.
   if(s?.screen==='victory'&&displayedScreen==='battle'&&!forceEngineRender)return;
   return originalRender.apply(this,args);
  };
 }
 function stopVictoryHold(){
  if(victoryHold){clearTimeout(victoryHold.timer);victoryHold=null;effects.clear();}
 }
 function safePlay(batch,winning=false){
  try{return effects.play(batch,{victory:winning});}catch(e){console.warn('Visual feedback skipped',e);effects.clear();return 0;}
 }
 const modal=()=>document.querySelector('dialog[open].ui-dialog:not(.ui-discard):not(.ui-net-inventory)');
 const editor=slot=>editors[slot]||emptyEditor();
 const actOf=e=>e.target.closest?.('[data-a],[data-ui-action="add-filler"]');
 const stateScene=()=>sceneKey(s);
 function setEditor(slot){Object.assign(s,emptyEditor(),editor(slot));}
 function cleanScene(before){
  if(stateScene()!==before){editors={};prompts={};notes={};if(s.screen==='formation'){formationDone={};layoutRev=revision+1;}}
 }
 function markResult(before){
  result=resultAfter(before,s,result);
 }
 function engineClick(key,index,slot,confirmed=false){
  s.active=index;setEditor(slot);s.auto=false;
  const inCamp=s.screen==='bonfire';
  if(inCamp)s.screen=campPage(editor(slot));
  try{
   if(inCamp&&s.screen==='edit'&&key.startsWith('campFilter:')){
    const value=key.slice(11);if(!campFilters.includes(value))return false;s.filter=value;return true;
   }
   forceEngineRender=true;try{render();}finally{forceEngineRender=false;}
   const buttons=[...main.querySelectorAll('[data-a],[data-ui-action="add-filler"]')];
   const el=inCamp&&s.screen==='edit'?resolveCampButton(key,buttons,all(s.players[index]),s.pool):buttons.find(e=>buttonKey(e)===key);
   if(!el||el.disabled)return false;
   // The installed engine owns all purchases, edits, rewards, and transitions.
   const oldConfirm=window.confirm,oldAlert=window.alert;
   window.confirm=message=>{if(confirmed)return true;prompts[slot]={key,text:String(message)};return false;};
   window.alert=message=>{notes[slot]=String(message);};
   bypass=true;try{if(typeof el.click==='function')el.click();else el.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,view:window}));}finally{bypass=false;window.confirm=oldConfirm;window.alert=oldAlert;}
   return true;
  }finally{
   if(inCamp&&campPages.includes(s.screen)){s.campPage=s.screen;s.screen='bonfire';}
  }
 }
 function captureDialog(){
  const d=modal();if(!d)return null;
  return {title:d.querySelector('h2')?.textContent||'',text:[...d.querySelectorAll('p')].map(x=>x.textContent),
   checks:[...d.querySelectorAll('input[type=checkbox]')].map(x=>({label:x.closest('label')?.querySelector?.('.choice-name097')?.textContent||x.closest('label')?.textContent||'',checked:x.checked,disabled:x.disabled})),
   buttons:[...d.querySelectorAll('button')].map(b=>({label:b.textContent,disabled:b.disabled}))};
 }
 function closeWarehouse(){
  if(!warehouseDialog)return;
  const d=warehouseDialog;warehouseDialog=null;d.close();d.remove();
 }
 function warehouseContent(d,inventory){
  const top=d.scrollTop;
  d.replaceChildren();
  const add=(parent,tag,text)=>{const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;};
  add(d,'h2','倉庫');
  for(const [title,souls,cards] of [['仮インベントリー',inventory.pendingSouls,inventory.pendingCards],['共有倉庫',inventory.securedSouls,inventory.securedCards]]){
   const section=add(d,'section','');
   add(section,'h3',title);add(section,'p','ソウル '+souls);
   if(!cards.length)add(section,'p','アイテムなし');
   for(const c of cards){
    const block=add(section,'div','');block.className='inv-card096 deckrow069';
    const row=add(block,'div','');row.className='net-inventory-row';
    add(row,'span',globalThis.CardSystem096?.localize(c.name)||c.name);add(row,'b','×'+c.count);
    const detail=globalThis.CardSystem096?.details(c);
    if(detail){const body=add(block,'div','');body.innerHTML=detail;}
   }
   if(title==='共有倉庫'&&inventory.fillerName){
    const block=add(section,'div','');block.className='inv-card096 deckrow069';
    const row=add(block,'div','');row.className='net-inventory-row';add(row,'span',inventory.fillerName);add(row,'b','∞');
    const detail=globalThis.CardSystem096?.details({name:inventory.fillerName,t:'remnant'});
    if(detail){const body=add(block,'div','');body.innerHTML=detail;}
   }
  }
  const button=add(d,'button','閉じる');button.className='primary';button.onclick=closeWarehouse;
  d.scrollTop=top;
 }
 function showWarehouse(){
  if(warehouseDialog?.open||!['map','bonfire'].includes(latest?.screen)||!privateView.inventory)return;
  const d=document.createElement('dialog');
  d.className='ui-dialog ui-net-inventory';d.setAttribute('aria-label','共有倉庫');
  warehouseContent(d,privateView.inventory);
  d.addEventListener('close',()=>{if(warehouseDialog===d)warehouseDialog=null;d.remove();});
  document.body.append(d);warehouseDialog=d;d.showModal();
 }
 function renderWithReward(visual){
  if(s.screen!=='map'&&!campPages.includes(s.screen))closeWarehouse();
  if(s.screen==='victory'&&s.reward&&visual){
   s.reward.animateDeal=visual.deal;s.reward.lastReveal=visual.reveal;
  }
  render();
  if(s.screen==='victory'&&s.reward&&visual){s.reward.animateDeal=false;s.reward.lastReveal=-1;}
 }
 function prepareHostView(visual){
  s.active=me;setEditor(mySlot);
  // The actual pending dialog belongs to the engine and remains open until
  // its own callback runs. Other members cannot operate it.
  const inCamp=s.screen==='bonfire';
  if(inCamp)s.screen=campPage(editor(mySlot));
  try{renderWithReward(visual);}finally{if(inCamp)s.screen='bonfire';}
  const d=modal();if(d){
   d.querySelectorAll('input[type=checkbox]').forEach(decorateDialogChoice);
   if(modalOwner!==mySlot)d.setAttribute('data-net-wait','他のプレイヤーの応答を待っています…');
   else d.removeAttribute('data-net-wait');
  }
 }
 function draw(v,afterVictory=false){
  if(!v||v.public.epoch!==room.createdAt||v.public.revision<(latest?.revision??-1))return;
  const rev=v.public.revision;
  if(victoryHold){
   if(victoryHold.revision===rev&&!afterVictory)return;
   stopVictoryHold();
  }
  const fresh=visualRevision!==rev;
  const batch=fresh&&visualRevision!==null&&v.fx?.revision===rev?v.fx:null;
  if(fresh)visualRevision=rev;
  const left=main.querySelector('.hand')?.scrollLeft??0,top=window.scrollY;
  const oldInventory=privateView?.inventory;
  latest=v.public;privateView=v;
  if(warehouseDialog?.open&&v.inventory&&JSON.stringify(oldInventory)!==JSON.stringify(v.inventory))warehouseContent(warehouseDialog,v.inventory);
  if(pending&&latest.acks?.[mySlot]===pending)pending=null;
  // Display the final hit/dissolve before the reward panel on every member.
  // No UI wait is part of the authoritative command queue.
  if(!afterVictory&&displayedScreen==='battle'&&v.model.screen==='victory'&&hasVisuals(batch)){
   main.inert=true;say('撃破演出中…');
   const duration=safePlay(batch,true);
   if(duration>0){
    victoryHold={revision:rev,timer:setTimeout(()=>{
     if(victoryHold?.revision!==rev)return;
     stopVictoryHold();draw(v,true);
    },duration)};
    return;
   }
  }
  if(v.model.screen!=='battle'&&displayedScreen==='battle')effects.clear();
  const visual=rewardVisual(renderedReward,v.model.screen==='victory'?v.model.reward:null,v.public.scene);
  renderedReward=visual.next;
  displayedScreen=v.model.screen;
  if(!host){s=clone(v.model);renderWithReward(visual);}
  else if(!busy)prepareHostView(visual);
  const hand=main.querySelector('.hand');if(hand)hand.scrollLeft=left;
  if(Math.abs(window.scrollY-top)>2)window.scrollTo(0,top);
  if(v.model.screen!=='battle'&&hasVisuals(batch))safePlay(batch);
  if(v.model.screen==='battle'){
   if(hasVisuals(batch))safePlay(batch);
   try{effects.remember();}catch(e){console.warn('Visual position cache skipped',e);}
  }
  decorate();
 }
 function decorate(){
  if(!latest||!privateView)return;
  if(victoryHold){main.inert=true;say('撃破演出中…');return;}
  const v=latest,m=privateView.model,dialog=privateView.dialog,prompt=privateView.prompt;
  main.inert=ended||!connected||busy||!!dialog||!!prompt||privateView.waiting;
  partyText.textContent='ROOM '+code+' · '+(host?'HOST':'PLAYER')+' · '+jobs[party[me].role-1]+' ／ '+party.length+'人';
  for(const el of main.querySelectorAll('[data-a],[data-ui-action="add-filler"]')){
   const key=buttonKey(el);let enabled=false;
   if(m.screen==='formation'){
    enabled=/^formcell[0-5]$/.test(key)&&!v.formationDone?.[mySlot]||key==='formdone';
    if(key==='formdone')el.textContent=v.formationDone?.[mySlot]?'準備を解除':'配置確定';
   }else if(m.screen==='map'){
    const n=Number(key.slice(4));
    enabled=key==='inventory'||key==='node0'||(/^node[1-7]$/.test(key)&&accessible(n)&&!s.cleared.includes(n));
    if(key==='node0')el.setAttribute('aria-label',m.rests===4?'ラストチャンス：休息すると終了（投票）':'篝火で休息する（投票）');
    if(key==='node'+v.votes?.[mySlot])el.setAttribute('data-net-vote','');else el.removeAttribute('data-net-vote');
   }else if(v.screen==='bonfire'){
    enabled=campAction(m,key,host,m,everyoneAtFire(party,Object.fromEntries(party.map(q=>[q.slot,{campPage:v.campPages?.[q.slot]}]))));
   }else if(m.screen==='victory'){
    enabled=rewardAction(m,key,host);
   }else if(m.screen==='battle'){
    enabled=allowedAction(m,me,key,host,m)||key==='discardview';
   }
   // Preserve the installed engine's affordability, inventory and deck-size checks.
   if(el.tagName==='BUTTON'){if(!el.hasAttribute('data-net-engine-disabled')&&!el.hasAttribute('data-net-disabled'))el.setAttribute('data-net-engine-disabled',el.disabled?'1':'0');if(el.getAttribute('data-net-engine-disabled')==='1')enabled=false;}
   if(!enabled)el.setAttribute('data-net-disabled','');else el.removeAttribute('data-net-disabled');
   if(el.tagName==='BUTTON')el.disabled=!enabled;
  }
  // Non-target defense display must identify the real target, not the local role.
  if(m.screen==='battle'&&m.phase==='defend'&&m.pending?.[0]!==me){
   const defense=main.querySelector('[data-a="take"]')?.closest('section');
   if(defense){defense.hidden=true;}
  }
  actions.replaceChildren();
  if(privateView.result==='defeat'){
   const end=document.createElement('h2');end.textContent='YOU DIED';end.className='net-defeat';actions.append(end);
  }
  if(m.screen==='victory'){
   const r=m.reward,complete=r.open.length===r.cards.length;
   say(complete?(host?'戦利品を確認しました。獲得確定で探索へ戻れます。':'全公開済み。ホストの獲得確定を待っています。'):!r.dealt?'勝利！ 戦利品デッキをタップしてください。':'戦利品公開 '+r.open.length+'/'+r.cards.length+'（全員で共有）');
  }else if(m.screen==='win')say('GAME CLEAR — 全員のクリア結果を同期しました。');
  else if(privateView.result==='defeat')say('YOU DIED — 敗北判定を共有しました。');
  else if(m.screen==='formation')say('各自の配置を選択してください。配置確定 '+party.filter(q=>v.formationDone?.[q.slot]).length+'/'+party.length);
  else if(m.screen==='map')say((m.rests===4?'LAST CHANCE：休息すると終了 ／ ':'')+(v.votes?.[mySlot]===0?'篝火で休息に投票（報酬確保・敵復活） ／ ':'探索先に投票 ')+party.filter(q=>Number.isInteger(v.votes?.[q.slot])).length+'/'+party.length);
  else if(v.screen==='bonfire'){
   const back=party.filter(q=>!['shop','edit'].includes(v.campPages?.[q.slot])).length;
   if(m.screen==='shop')say('ショップ：ソウルと在庫は全員で共有');
   else if(m.screen==='edit')say('自分のデッキを編集（山札の並び順は非表示）');
   else say('篝火 '+Math.min(5,m.rests+1)+'/5 ／ 篝火に戻った人数 '+back+'/'+party.length+(m.choice076?' ／ 報酬選択はホストが操作':''));
  }else if(m.screen==='over')say('GAME OVER — 全員の結果を同期しました。');
  else if(m.phase==='mulligan096')say(m.mulligan096?.pending.includes(me)?'攻撃カードなし：引き直しを選択してください。':'戦闘準備：残り '+(m.mulligan096?.remaining||0)+'人の選択待ち');
  else if(m.phase==='defend'){const target=m.players[m.pending?.[0]];say(privateView.waiting?'応答待ち…':target?target.name+' が攻撃対象'+(m.pending[0]===me?' — 防御を選択':' — 防御待ち'):'ダメージ処理中');}
  else if(m.phase==='player')say('PLAYER PHASE — 自分のアクションを選択');
  else if(m.phase==='reveal'||m.phase==='resolved')say(host?'敵の行動を進めてください。':'敵の行動を待っています。');
  else say('敵の行動を処理中…');
  if(privateView.note)say(privateView.note);
  if(privateView.waiting&&!privateView.result)say('他のプレイヤーの応答を待っています…');
  if(!connected)say('再接続中…');else if(pending)say('操作を同期しています…');
  // Render mirrored controls only for the addressed player. Text is inserted
  // as textContent, never as executable markup.
  if((dialog&&!host)||prompt){
   const panel=document.createElement('section');panel.id='netdialog';actions.append(panel);
   const add=(tag,t)=>{const e=document.createElement(tag);e.textContent=t;panel.append(e);return e;};
   const b=(label,fn,disabled=false)=>{const e=add('button',label);e.disabled=disabled||!connected||!!pending;e.onclick=fn;};
   if(prompt){add('h3','確認');add('p',prompt.text);b('キャンセル',()=>submit('confirm','no'));b('確定',()=>submit('confirm','yes'));}
   else{
    add('h3',dialog.title);dialog.text.forEach(t=>add('p',t));
    dialog.checks.forEach((x,i)=>{const label=add('label','');const input=document.createElement('input');input.type='checkbox';input.checked=x.checked;input.disabled=x.disabled||!connected||!!pending;
     label.append(input,document.createTextNode(x.label));decorateDialogChoice(input);globalThis.CardJourney097?.decorateChoice(label,x.label);
     input.onchange=()=>{
      if(pending||busy||!connected||ended){input.checked=x.checked;return;}
      void submit('dialog','check:'+i+':'+(input.checked?1:0));
     };});
    dialog.buttons.forEach((x,i)=>b(x.label,()=>submit('dialog','button:'+i,x.disabled),x.disabled));
   }
  }
 }
 function buildView(slot,projection,d,fx){
  const index=party.findIndex(x=>x.slot===slot);
  const locked=!!d&&slot!==modalOwner;
  return {public:projection,model:modelFor(s,index,editor(slot)),fx,dialog:slot===modalOwner?d:null,
   waiting:locked,prompt:prompts[slot]||null,note:notes[slot]||'',result,inventory:['map','bonfire'].includes(s.screen)?{...sharedInventory(s),fillerName:typeof stamina!=='undefined'?stamina.find(c=>c.t==='remnant')?.n||'':''}:null};
 }
 async function publish(){
  sanitizeWarehouse(s);
  const projection=publicView(s,room,party,revision,votes,formationDone,acks,layoutRev,voteRound,editors);
  const d=captureDialog();
  // A pending modal is an in-memory engine continuation. Persist only the
  // last completed engine state; a refresh safely returns to that boundary.
  if((!d||result==='defeat')&&!window.saveBlocked0700?.())stable=JSON.stringify({state:s,uid,votes,formationDone,editors,seatRev,layoutRev,voteRound,result,revision});
  const nextFx=captureVisualState(s),events=feedback.splice(0);
  const views=Object.fromEntries(party.map((m,i)=>[m.slot,JSON.stringify(buildView(m.slot,projection,d,visualBatch(previousFx,nextFx,events,i,revision)))]));
  previousFx=nextFx;
  await dbapi.set(ref('state'),{revision,public:JSON.stringify(projection),checkpoint:stable,views});
  latest=projection;privateView=JSON.parse(views[mySlot]);publishedScene=stateScene();
 }
 function applyDialog(value){
  const d=modal();if(!d)return false;
  const m=/^check:(\d+):([01])$/.exec(value),b=/^button:(\d+)$/.exec(value);
  bypass=true;try{
   if(m){const el=d.querySelectorAll('input[type=checkbox]')[Number(m[1])];if(!el||el.disabled)return false;el.checked=m[2]==='1';el.dispatchEvent(new Event('change',{bubbles:true}));return true;}
   if(b){const el=d.querySelectorAll('button')[Number(b[1])];if(!el||el.disabled)return false;el.click();return true;}
   return false;
  }finally{bypass=false;}
 }
 async function process(slot,c){
  if(!readyHost||ended||!c||acks[slot]===c.id)return;
  const index=party.findIndex(m=>m.slot===slot);if(index<0)return;
  const campViewport=s.screen==='bonfire'?{page:campPage(editor(mySlot)),top:window.scrollY}:null;
  busy=true;notes[slot]='';
  if(victoryHold&&s.screen==='victory'&&c.type==='engine'&&rewardAction(s,c.value,slot==='0')){stopVictoryHold();displayedScreen='victory';}
  try{
   const before=stateScene(),d=modal();let edited=false;
   if(validateCommand(c,revision,s.screen)){
    if(c.type==='move'&&!formationDone[slot]&&s.screen==='formation'&&c.scene===voteScene(s,voteRound)){
     engineClick('formcell'+c.value,index,slot);formationDone={};layoutRev=revision+1;
    }else if(c.type==='ready'&&c.revision>=layoutRev&&s.screen==='formation'&&c.scene===voteScene(s,voteRound)){
     formationDone[slot]=Boolean(c.value);
     if(party.every(m=>formationDone[m.slot]))engineClick('formdone',0,'0');
    }else if(c.type==='vote'&&s.screen==='map'){
     if(c.scene!==voteScene(s,voteRound)){
      notes[slot]='投票ラウンドが更新されました。再投票してください。';
     }else if(c.value===0||accessible(c.value)&&!s.cleared.includes(c.value)){
      votes[slot]=c.value;
      const outcome=voteOutcome(votes,party);
      if(outcome.status==='tied'){
       votes={};voteRound++;
       for(const m of party)notes[m.slot]='同票のため再投票してください。';
      }else if(outcome.status==='decided'){
       s.active=0;setEditor('0');s.auto=false;
       const entered=enterVotedRoute(outcome.route,{getScreen:()=>s.screen,enter:n=>encounter(n),rest:()=>rest(false),draw:()=>render()});
       votes={};voteRound++;
       if(!entered)for(const m of party)notes[m.slot]='この探索先へ進めませんでした。もう一度投票してください。';
       else for(const m of party)notes[m.slot]='';
      }
     }
    }else if(c.type==='dialog'&&d&&modalOwner===slot&&c.revision===revision){
     // Preserve the original modal continuation and ownership.
     s.active=index;setEditor(slot);edited=applyDialog(c.value);
    }else if(c.type==='confirm'&&!d&&prompts[slot]&&c.scene===voteScene(s,voteRound)){
     const prompt=prompts[slot];delete prompts[slot];if(c.value==='yes'&&(s.screen==='bonfire'?campAction(s,prompt.key,slot==='0',editor(slot),everyoneAtFire(party,editors)):allowedAction(s,index,prompt.key,slot==='0',editor(slot)))){edited=engineClick(prompt.key,index,slot,true);}
    }else if(c.type==='engine'&&c.value!=='inventory'&&!d&&!prompts[slot]&&c.scene===voteScene(s,voteRound)&&c.revision>=(seatRev[slot]||0)&&(s.screen==='bonfire'?campAction(s,c.value,slot==='0',editor(slot),everyoneAtFire(party,editors)):allowedAction(s,index,c.value,slot==='0',editor(slot)))){
     edited=engineClick(c.value,index,slot);
     if(!edited&&s.screen==='bonfire')notes[slot]='操作できませんでした。ソウル・在庫・編成・報酬の状態を確認してください。';
    }
   }
   if(stateScene()!==before)cleanScene(before);
   else if(edited)editors[slot]=readEditor(s);
   markResult(before);
   if(s.screen==='bonfire'&&result==='defeat'&&!modal()&&((c.type==='dialog'&&d)||(!d&&edited)))result=null;
   // Detect modal owner before switching the screen back to the host.
   if(modal()){if(!modalOwner)modalOwner=result==='defeat'?'0':slot;}else modalOwner=null;
   acks[slot]=c.id;seatRev[slot]=revision+1;revision++;
   prepareHostView();
   if(campViewport&&s.screen==='bonfire'&&campPage(editor(mySlot))===campViewport.page&&typeof window.scrollTo==='function'&&Math.abs(window.scrollY-campViewport.top)>2)window.scrollTo(0,campViewport.top);
   await publish();
  }catch(e){ended=true;say('同期エラー：'+String(e?.message||e).slice(0,120)+'。再読み込みしてください。');console.error(e);}
  finally{busy=false;if(!ended&&privateView)draw(privateView);}
 }
 async function submit(type,value){
  if(!latest||pending||busy||!connected||ended||victoryHold)return;
  const id=crypto.randomUUID?.()||String(Date.now())+'-'+Math.random().toString(36).slice(2);
  pending=id;say('操作を同期しています…');
  actions.querySelector('#netdialog')?.querySelectorAll('button,input').forEach(el=>el.disabled=true);
  try{await dbapi.set(ref('commands/'+mySlot),{id,revision:latest.revision,scene:latest.scene,type,value});}
  catch(e){pending=null;if(privateView?.dialog||privateView?.prompt)decorate();say('送信に失敗しました。もう一度お試しください。');console.warn(e);}
 }
 document.addEventListener('change',e=>{
  if(bypass)return;
  if(e.target.id==='filter'&&latest?.screen==='bonfire'&&privateView?.model.screen==='edit'){
   e.stopImmediatePropagation();const next=e.target.value;e.target.value=privateView.model.filter||'すべて';if(campFilters.includes(next))void submit('engine','campFilter:'+next);return;
  }
  if(!host)return;
  const d=modal(),check=e.target.closest?.('input[type=checkbox]');
  if(!check||!d?.contains(check))return;
  e.stopImmediatePropagation();
  const i=Array.from(d.querySelectorAll('input[type=checkbox]')).indexOf(check);
  const desired=check.checked;
  // Keep the real engine continuation unchanged until the host command is accepted.
  // Restoring the last published value also prevents an unacknowledged selection
  // from becoming part of a later snapshot.
  const confirmed=privateView?.dialog?.checks?.[i]?.checked;
  check.checked=typeof confirmed==='boolean'?confirmed:!desired;
  if(modalOwner!==mySlot||!connected||pending||busy||ended||check.disabled)return;
  void submit('dialog','check:'+i+':'+(desired?1:0));
 },true);
 document.addEventListener('click',e=>{
  if(bypass)return;
  const d=modal();
  if(host&&d?.contains(e.target)){
   // Checkboxes must be handled on change, not by cancelling their native click.
   const button=e.target.closest('button');
   if(!button)return;
   e.preventDefault();e.stopImmediatePropagation();
   if(modalOwner!==mySlot)return;
   if(!button.disabled)void submit('dialog','button:'+Array.from(d.querySelectorAll('button')).indexOf(button));
   return;
  }
  const el=actOf(e);if(!el||!main.contains(el))return;
  const key=buttonKey(el);
  if(key==='discardview'&&!el.disabled&&!main.inert&&s?.screen==='battle')return;
  e.preventDefault();e.stopImmediatePropagation();
  if(!latest||el.hasAttribute('data-net-disabled')||el.disabled)return;
  if(/^formcell[0-5]$/.test(key))void submit('move',Number(key.slice(8)));
  else if(key==='formdone')void submit('ready',latest.formationDone?.[mySlot]?0:1);
  else if(/^node[0-7]$/.test(key))void submit('vote',Number(key.slice(4)));
  else if(key==='inventory'&&['map','bonfire'].includes(latest.screen))showWarehouse();
  else if(latest.screen==='bonfire'||s?.screen==='battle'||s?.screen==='victory')void submit('engine',key);
 },true);
 dbapi.onValue(roomRef,snap=>{
  const r=snap.val();if(!r||r.createdAt!==room.createdAt||r.phase!=='started'||party.some(m=>r.seats?.[m.slot]?.uid!==room.seats[m.slot].uid)){
   ended=true;stopVictoryHold();effects.clear();closeWarehouse();main.inert=true;say('ルームを終了しました。ロビーに戻ってください。');
  }
 },()=>{ended=true;main.inert=true;say('ルームへの接続が終了しました。');});
 const presence=dbapi.child(dbapi.child(roomRef,'seats/'+mySlot),'online');
 dbapi.onValue(dbapi.ref(db,'.info/connected'),async snap=>{
  connected=snap.val()===true;if(connected&&!ended){try{await dbapi.onDisconnect(presence).set(false);await dbapi.set(presence,true);}catch(e){console.warn(e);}}
  if(latest)decorate();else if(!host)say('ホストの本編開始を待っています…');
 });
 if(host){
  const stored=(await dbapi.get(ref('state'))).val();
  if(stored){
   const previous=JSON.parse(stored.checkpoint),previousPublic=JSON.parse(stored.public);
   s=previous.state;uid=previous.uid;votes=previous.votes||{};formationDone=previous.formationDone||{};editors=previous.editors||{};seatRev=previous.seatRev||{};acks=previousPublic.acks||{};revision=stored.revision+1;layoutRev=previous.layoutRev||0;voteRound=previous.voteRound||0;result=previous.result||null;if(s.screen==='bonfire'&&result==='defeat')result=null;
   // No asynchronous continuation survives reload; resume at last completed boundary.
   if(s.phase==='evaded')s.phase='resolved';
   if(previous.revision!==stored.revision)for(const m of party)notes[m.slot]='ホストが再接続しました。未確定の操作はやり直してください。';
   stable=stored.checkpoint;prepareHostView();await publish();
  }else{
   config.count=party.length;config.map=room.map-1;config.mode='local';setup();
   const choices=[...main.querySelectorAll('.job')];if(choices.length!==party.length)throw Error('既存ゲームの設定画面と接続できません。');
   party.forEach((m,i)=>choices[i].value=String(m.role-1));
   start();if(s?.screen!=='formation')throw Error('既存ゲームを開始できません。');
   // A fresh room starts with no acquired stock; infinite filler is virtual.
   // Never reset a resumed room or a player's starting deck.
   s.pool=[];s.pendingLoot=[];
   prepareHostView();await publish();
  }
  readyHost=true;draw(privateView);
  dbapi.onValue(ref('commands'),snap=>{const commands=snap.val()||{};for(const m of party)if(commands[m.slot])processing=processing.then(()=>process(m.slot,commands[m.slot])).catch(console.error);});
  // The original engine can finish an asynchronous reveal animation itself.
  setInterval(()=>{if(!busy&&connected&&!ended&&publishedScene!==stateScene()){
   processing=processing.then(async()=>{if(busy||ended||publishedScene===stateScene())return;busy=true;try{cleanScene(publishedScene);markResult(publishedScene);revision++;prepareHostView();await publish();}finally{busy=false;if(privateView)draw(privateView);}}).catch(e=>{ended=true;say('同期エラー：'+String(e?.message||e).slice(0,120)+'。再読み込みしてください。');console.error(e);});
  }},250);
 }else dbapi.onValue(ref('state/views/'+mySlot),snap=>{
   if(snap.exists())draw(JSON.parse(snap.val()));
 },()=>{say('同期状態を読み込めません。ロビーから再接続してください。');});
}
if(typeof document!=='undefined')boot().catch(e=>{console.error(e);document.getElementById('netstatus').textContent='接続エラー：'+e.message;});
