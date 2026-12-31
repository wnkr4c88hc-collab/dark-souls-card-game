/* Transport adapter. The installed local engine remains the only game engine. */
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
export const tally=(votes,party)=>{
 const valid=party.map(p=>votes[p.slot]).filter(Number.isInteger);
 if(valid.length!==party.length)return null;
 const counts=new Map();for(const v of valid)counts.set(v,(counts.get(v)||0)+1);
 const max=Math.max(...counts.values()),tied=[...counts].filter(([,n])=>n===max).map(([v])=>v);
 return tied.includes(votes['0'])?votes['0']:Math.min(...tied);
};
export function publicView(state,room,party,revision,votes,formationDone,acks,layoutRev=0){
 return {
  epoch:room.createdAt,revision,layoutRev,screen:state.screen,map:state.map,
  levels:[...state.levels],cleared:[...state.cleared],revealed:[...state.revealed],
  rests:state.rests,bank:state.bank,temp:state.temp,loot:state.loot,bankloot:state.bankloot,
  players:party.map((m,i)=>({slot:m.slot,role:m.role,pos:state.players[i].pos,
   deckCount:state.players[i].deck.length,handCount:state.players[i].hand.length,
   discardCount:state.players[i].discard.length})),
  votes:{...votes},formationDone:{...formationDone},acks:{...acks}
 };
}
export function validateCommand(c,revision,screen){
 if(!c||typeof c.id!=='string'||!c.id||c.id.length>80||!Number.isInteger(c.revision)||c.revision<0||c.revision>revision||!Number.isInteger(c.value))return false;
 return screen==='formation'?(c.type==='move'&&c.value>=0&&c.value<6||c.type==='ready'&&[0,1].includes(c.value)):
 screen==='map'&&c.type==='vote'&&c.value>=1&&c.value<=7;
}
async function boot(){
 const status=document.getElementById('netstatus'),partyText=document.getElementById('netparty'),actions=document.getElementById('netactions');
 const main=document.getElementById('app');const say=t=>status.textContent=t;
 const code=new URLSearchParams(location.search).get('room');
 if(!/^\d{6}$/.test(code||''))throw Error('ルームコードがありません。ロビーから入り直してください。');
 const [core,auth,dbapi]=await Promise.all([import(SDK+'firebase-app.js'),import(SDK+'firebase-auth.js'),import(SDK+'firebase-database.js')]);
 const firebase=core.initializeApp(CONFIG),a=auth.getAuth(firebase);
 await auth.setPersistence(a,auth.browserSessionPersistence);
 await a.authStateReady();
 if(!a.currentUser)throw Error('ロビーから入り直してください。');
 const user=a.currentUser, db=dbapi.getDatabase(firebase);
 const roomRef=dbapi.ref(db,'lobbies087/'+code),room=(await dbapi.get(roomRef)).val();
 const party=roster(room||{}), me=party.findIndex(p=>room.seats[p.slot].uid===user.uid);
 if(me<0||room?.phase!=='started'||party.length<2||new Set(party.map(p=>p.role)).size!==party.length)throw Error('開始済みルームが見つかりません。');
 const mySlot=party[me].slot, host=mySlot==='0';
 const base=dbapi.ref(db,'campaign087/'+code+'/'+String(room.createdAt));
 const ref=path=>dbapi.child(base,path);
 let latest=null,revision=0,layoutRev=0,votes={},formationDone={},acks={},busy=false,connected=false,ended=false;
 let bypass=false,pending=null,processing=Promise.resolve(),readyHost=false;
 // Same installed UI and actions. Block local-only controls until synced.
 const actionOf=e=>e.target.closest?.('[data-a]');
 function engineClick(action,index){
  s.active=index;render();
  const button=main.querySelector('[data-a="'+action+'"]');
  if(!button||button.disabled)throw Error('既存の操作ボタンが見つかりません。');
  bypass=true;try{button.click();}finally{bypass=false;}
 }
 function drawPublic(v){
  if(!v||v.epoch!==room.createdAt||v.revision<(latest?.revision??-1))return;
  latest=v;
  if(pending&&v.acks?.[mySlot]===pending)pending=null;
  if(!host){
   // Only counts, positions and visible exploration information exist in this guest model.
   const counts=n=>Array.from({length:n},()=>({}));
   s={screen:v.screen,map:v.map,levels:v.levels||[],cleared:v.cleared||[],revealed:v.revealed||[],
    rests:v.rests,bank:v.bank,temp:v.temp,loot:v.loot,bankloot:v.bankloot,active:me,
    players:party.map((m,i)=>{const p=v.players[i];return {name:jobs[m.role-1],pos:p.pos,deck:counts(p.deckCount),hand:counts(p.handCount),discard:counts(p.discardCount),used:{}};}),
    log:[],pool:[],shop:[],pendingLoot:[]};
  }else if(busy){return;}
  s.active=me;render();decorate();
 }
 function decorate(){
  if(!latest)return;
  const v=latest,selected=tally(v.votes||{},party);
  main.inert=ended||!connected||busy;
  partyText.textContent='ROOM '+code+' · '+(host?'HOST':'PLAYER')+' · '+jobs[party[me].role-1]+' ／ '+party.length+'人';
  for(const e of main.querySelectorAll('[data-a]')){
   const key=e.dataset.a;
   let enabled=false;
   if(v.screen==='formation'){
    enabled=/^formcell[0-5]$/.test(key)&&!v.formationDone?.[mySlot]||key==='formdone';
    if(key==='formdone')e.textContent=v.formationDone?.[mySlot]?'準備を解除':'配置確定';
   }else if(v.screen==='map'){
    const n=Number(key.slice(4));
    enabled=/^node[1-7]$/.test(key)&&accessible(n)&&!s.cleared.includes(n);
    if(key==='node'+v.votes?.[mySlot])e.setAttribute('data-net-vote','');else e.removeAttribute('data-net-vote');
   }
   if(!enabled)e.setAttribute('data-net-disabled','');else e.removeAttribute('data-net-disabled');
   if(e.tagName==='BUTTON')e.disabled=!enabled;
  }
  actions.replaceChildren();
  if(v.screen==='formation'){
   const ready=party.filter(m=>v.formationDone?.[m.slot]).length;
   say(!connected?'再接続中…':'各自の配置を選択してください。配置確定 '+ready+'/'+party.length);
  }else{
   const count=party.filter(m=>Number.isInteger(v.votes?.[m.slot])).length;
   const label=selected===null?'探索先に投票 '+count+'/'+party.length:'投票結果：マス '+selected+'（戦闘接続は次の更新）';
   say(!connected?'再接続中…':label);
  }
  if(pending&&connected)say('操作を同期しています…');
 }
 async function publish(){
  const projection=publicView(s,room,party,revision,votes,formationDone,acks,layoutRev);
  // Host-only persistence permits refresh without reshuffling.
  await dbapi.set(ref('state'),{revision,public:JSON.stringify(projection),checkpoint:JSON.stringify({state:s,uid,votes,formationDone,acks,layoutRev})});
  latest=projection;
 }
 async function process(slot,c){
  if(!readyHost||ended||!c||acks[slot]===c.id)return;
  const index=party.findIndex(m=>m.slot===slot);
  if(index<0)return;
  busy=true;
  try{
   if(validateCommand(c,revision,s.screen)){
    if(c.type==='move'&&!formationDone[slot]){
     // Existing formation action owns all position/swap behavior.
     engineClick('formcell'+c.value,index);
     // A moved party member must confirm again.
     formationDone={};layoutRev=revision+1;
    }else if(c.type==='ready'&&c.revision>=layoutRev){
     formationDone[slot]=Boolean(c.value);
     if(party.every(m=>formationDone[m.slot]))engineClick('formdone',0);
    }else if(c.type==='vote'&&accessible(c.value)&&!s.cleared.includes(c.value)){
     votes[slot]=c.value;
    }
   }
   acks[slot]=c.id;revision++;s.active=me;await publish();
  }catch(e){ended=true;say('同期エラー。ページを再読み込みしてください。');console.error(e);}
  finally{busy=false;if(!ended)drawPublic(latest);}
 }
 async function submit(type,value){
  if(!latest||pending||busy||!connected||ended)return;
  const id=crypto.randomUUID?.()||String(Date.now())+'-'+Math.random().toString(36).slice(2);
  pending=id;say('操作を同期しています…');
  try{await dbapi.set(ref('commands/'+mySlot),{id,revision:latest.revision,type,value});}
  catch(e){pending=null;say('送信に失敗しました。もう一度お試しください。');console.warn(e);}
 }
 // Capture before existing handlers: only the host may execute accepted engine actions.
 document.addEventListener('click',e=>{
  const el=actionOf(e);if(!el||!main.contains(el)||bypass)return;
  e.preventDefault();e.stopImmediatePropagation();
  if(!latest||el.hasAttribute('data-net-disabled')||el.disabled)return;
  const key=el.dataset.a;
  if(/^formcell[0-5]$/.test(key))void submit('move',Number(key.slice(8)));
  else if(key==='formdone')void submit('ready',latest.formationDone?.[mySlot]?0:1);
  else if(/^node[1-7]$/.test(key))void submit('vote',Number(key.slice(4)));
 },true);
 dbapi.onValue(roomRef,snap=>{
  const r=snap.val();if(!r||r.createdAt!==room.createdAt||r.phase!=='started'||party.some(m=>r.seats?.[m.slot]?.uid!==room.seats[m.slot].uid)){
   ended=true;main.inert=true;say('ルームを終了しました。ロビーに戻ってください。');
  }
 },()=>{ended=true;main.inert=true;say('ルームへの接続が終了しました。');});
 const presence=dbapi.child(dbapi.child(roomRef,'seats/'+mySlot),'online');
 dbapi.onValue(dbapi.ref(db,'.info/connected'),async snap=>{
  connected=snap.val()===true;
  if(connected&&!ended){try{await dbapi.onDisconnect(presence).set(false);await dbapi.set(presence,true);}catch(e){console.warn(e);}}
  if(latest)decorate();else if(!host)say('ホストの本編開始を待っています…');
 });
 if(host){
  const stored=(await dbapi.get(ref('state'))).val();
  if(stored){
   const previous=JSON.parse(stored.checkpoint);
   s=previous.state;uid=previous.uid;votes=previous.votes||{};formationDone=previous.formationDone||{};acks=previous.acks||{};revision=stored.revision;layoutRev=previous.layoutRev||0;
   latest=JSON.parse(stored.public);
  }else{
   config.count=party.length;config.map=room.map-1;config.mode='local';setup();
   const choices=[...main.querySelectorAll('.job')];
   if(choices.length!==party.length)throw Error('既存ゲームの設定画面と接続できません。');
   party.forEach((m,i)=>choices[i].value=String(m.role-1));
   start();if(s?.screen!=='formation')throw Error('既存ゲームを開始できません。');
   s.active=me;await publish();
  }
  readyHost=true;drawPublic(latest);
  dbapi.onValue(ref('commands'),snap=>{
   const commands=snap.val()||{};
   for(const m of party)if(commands[m.slot])processing=processing.then(()=>process(m.slot,commands[m.slot])).catch(console.error);
  });
 }else dbapi.onValue(ref('state/public'),snap=>{if(snap.exists())drawPublic(JSON.parse(snap.val()));},()=>{say('同期状態を読み込めません。ロビーから再接続してください。');});
}
if(typeof document!=='undefined')boot().catch(e=>{console.error(e);document.getElementById('netstatus').textContent='接続エラー：'+e.message;});
