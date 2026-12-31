/* Original room and presence client. Includes original route voting, simple co-op combat, and a standalone movement-sync test grid; no campaign data. */
const CONFIG = {
  apiKey: "AIzaSyA7CF6xLnZgezjaYTNuPVjK2GEAHD_qa_U",
  authDomain: "dark-souls-card-game-a53f9.firebaseapp.com",
  projectId: "dark-souls-card-game-a53f9",
  databaseURL: "https://dark-souls-card-game-a53f9-default-rtdb.asia-southeast1.firebasedatabase.app",
  appId: "1:30924627026:web:90fece39e533323e1e938b"
};
const SDK = "https://www.gstatic.com/firebasejs/13.5.1/";
const PATH = "lobbies086";
const TTL = 4 * 60 * 60 * 1000;
const SESSION = "card-adventure-lobby-086";
const SLOT_IDS = ["0","1","2","3"];
export const SPAWN = Object.freeze([0,3,12,15]);
const GRID = 4;
export const adjacent = (a,b) => Number.isInteger(a)&&Number.isInteger(b)&&a>=0&&b>=0&&a<16&&b<16&&Math.abs(a%GRID-b%GRID)+Math.abs(Math.floor(a/GRID)-Math.floor(b/GRID))===1;
export function legalMove(room,slot,pos){
  const me=room?.seats?.[slot];
  return room?.phase==='started' && me?.online===true && adjacent(me.pos,pos) &&
    SLOT_IDS.every(i=>i===slot||room.seats?.[i]?.pos!==pos);
}
const slotColor=['#b8c1b9','#b4a3c7','#c2a58a','#86a7bb'];
const coordinate=pos=>String.fromCharCode(65+pos%GRID)+String(1+Math.floor(pos/GRID));
export const ROLES = Object.freeze({1:'騎士',2:'暗殺者',3:'伝令',4:'魔術師'});
export const allReady = room => {
  const members=SLOT_IDS.map(i=>room?.seats?.[i]).filter(Boolean);
  return members.length>=2 && members.every(p=>p.online===true&&p.ready===true&&!!ROLES[p.role]) &&
    new Set(members.map(p=>p.role)).size===members.length;
};
export const mapUnlocked = room => room?.phase==='waiting' && SLOT_IDS.every(i=>!room.seats?.[i]?.ready);
export const ROUTES = Object.freeze({1:'森の小径',2:'古い橋',3:'石の回廊'});
// Original placeholder encounters. Only the level appears before a route is selected.
export const ENCOUNTERS = Object.freeze([
  {level:1,enemies:[{name:'灰色の番犬',hp:5}]},
  {level:1,enemies:[{name:'朽木の歩哨',hp:6}]},
  {level:1,enemies:[{name:'岩角虫',hp:4},{name:'岩角虫',hp:4}]},
  {level:2,enemies:[{name:'霧の狩人',hp:8},{name:'灰色の番犬',hp:5}]},
  {level:2,enemies:[{name:'鉄面の護り手',hp:11}]},
  {level:2,enemies:[{name:'石喰いの獣',hp:7},{name:'朽木の歩哨',hp:6}]},
  {level:3,enemies:[{name:'黒晶の巨獣',hp:16}]},
  {level:3,enemies:[{name:'鉄面の護り手',hp:11},{name:'霧の狩人',hp:8}]},
  {level:3,enemies:[{name:'石喰いの獣',hp:7},{name:'岩角虫',hp:4},{name:'霧の狩人',hp:8}]},
]);
export function validEncounterPack(pack){
  return Number.isInteger(pack)&&pack>=111&&pack<=999&&pack%100>=11&&pack%10>=1;
}
export function makeEncounterPack(random=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296){
  return [100,10,1].map(scale=>scale*(1+Math.floor(random()*9))).reduce((sum,n)=>sum+n,0);
}
export function encounterFor(room,route){
  if(!validEncounterPack(room?.encounters)||!Number.isInteger(route)||route<1||route>3)return null;
  const id=Math.floor(room.encounters/[100,10,1][route-1])%10;
  return {id,...ENCOUNTERS[id-1]};
}
// Original test deck: four quick attacks, two heavy attacks, two guards, eight stamina.
export const CARD_TYPES=Object.freeze({
  a:{name:'速撃',cost:1,damage:2,pack:10001,symbol:'⚔'},
  b:{name:'重撃',cost:2,damage:3,pack:102,symbol:'◆'},
  d:{name:'護り',cost:1,block:2,pack:1000001,symbol:'◇'},
  s:{name:'スタミナ',symbol:'✦'}
});
export const HAND_MAX=6, DECK_PACK=2040208;
export const unpack=p=>({d:Math.floor(p/1000000),a:Math.floor(p/10000)%100,b:Math.floor(p/100)%100,s:p%100});
export function countCards(p){const n=unpack(p);return n.a+n.b+n.d+n.s;}
export function cardsOf(p){const n=unpack(p);return ['a','b','d','s'].flatMap(k=>Array.from({length:n[k]},()=>k));}
export const packOf=list=>list.reduce((p,k)=>p+({a:10000,b:100,d:1000000,s:1}[k]),0);
export function refillCards(old,stage,random=Math.random){
  let hand=old?.hand??0,deck=old?.deck??DECK_PACK;
  // Guarantee a playable opening hand, then draw without replacement.
  if(!old){hand=1010002;deck-=1010002;}
  let bag=cardsOf(deck);
  while(countCards(hand)<HAND_MAX&&bag.length){
    const card=bag.splice(Math.floor(random()*bag.length),1)[0];hand+=packOf([card]);
  }
  return {hand,deck:packOf(bag),discard:old?.discard??0,stage,rev:(old?.rev??0)+1,action:0,target:'0',moveHand:0,moveDeck:0};
}
export function spendCards(old,type,energy,target){
  const c=CARD_TYPES[type],n=unpack(old?.hand??0);
  if(!['a','b'].includes(type)||!c?.cost||energy!==c.cost||n[type]<1||n.s<energy||!['1','2','3'].includes(target))return null;
  return {...old,hand:old.hand-c.pack,discard:old.discard+c.pack,rev:old.rev+1,action:type==='a'?1:2,target,moveHand:0,moveDeck:0};
}
export function spendGuard(old,energy,stage){
  const n=unpack(old?.hand??0),c=CARD_TYPES.d;
  if(!old||old.stage!==stage-1||stage%2!==0||energy!==c.cost||n.d<1||n.s<energy)return null;
  return {...old,hand:old.hand-c.pack,discard:old.discard+c.pack,stage,rev:old.rev+1,action:3,target:'0',moveHand:0,moveDeck:0};
}
export function remainingCards(state){return countCards(state.hand)+countCards(state.deck);}
function subsetPack(value,total){
  if(!Number.isInteger(value)||value<0||value>DECK_PACK)return false;
  const a=unpack(value),b=unpack(total);
  return ['a','b','d','s'].every(k=>a[k]<=b[k]);
}
function drawPack(deck,n,random=Math.random){
  const bag=cardsOf(deck),drawn=[];
  if(!Number.isInteger(n)||n<0||n>bag.length)return null;
  while(drawn.length<n)drawn.push(bag.splice(Math.floor(random()*bag.length),1)[0]);
  return packOf(drawn);
}
export function exchangeCards(old,selected,random=Math.random){
  if(!old||old.stage%2!==1||!subsetPack(selected,old.hand))return null;
  const n=countCards(selected),drawn=drawPack(old.deck,n,random);
  if(n<1||drawn===null)return null;
  return {...old,hand:old.hand-selected+drawn,deck:old.deck-drawn,discard:old.discard+selected,rev:old.rev+1,action:4,target:'0',moveHand:selected,moveDeck:drawn};
}
export function takeDamage(old,selected,deckN,stage,random=Math.random){
  if(!old||old.stage!==stage-1||stage%2!==0||!subsetPack(selected,old.hand))return null;
  const required=Math.min(ENEMY_DAMAGE,remainingCards(old)),drawn=drawPack(old.deck,deckN,random);
  if(required<1||drawn===null||countCards(selected)+deckN!==required)return null;
  return {...old,hand:old.hand-selected,deck:old.deck-drawn,discard:old.discard+selected+drawn,stage,rev:old.rev+1,action:5,target:'0',moveHand:selected,moveDeck:drawn};
}
export const publicCards=v=>({hand:countCards(v.hand),deck:countCards(v.deck),discard:countCards(v.discard),stage:v.stage,rev:v.rev});
export const PLAYER_HP=16;
export const ENEMY_DAMAGE=2;
export const ENEMY_PHASE_MS=1800;
export const DEFENSE_RESULT_MS=1000;
export function partyMask(room){
  return SLOT_IDS.reduce((mask,slot)=>mask+(room?.seats?.[slot]?2**Number(slot):0),0);
}
export function turnSummary(room){
  const round=room?.round||1,result=room?.results?.[round],record=room?.turns?.[round];
  const stage=record?.stage||0;
  const party=result?SLOT_IDS.filter(slot=>(result.party & (2**Number(slot)))!==0):[];
  const hits=Math.floor(stage/2);
  const target=party.length&&hits>0?party[(hits-1)%party.length]:null;
  const hp={};
  const health=room?.health?.[round]||{};
  const counts=room?.cardCounts?.[round]||{};
  for(const slot of party)hp[slot]=counts[slot]?counts[slot].hand+counts[slot].deck:PLAYER_HP;
  const reaction=target!==null&&health[target]?.stage===hits*2?health[target]:null;
  const resolved=target===null||!room?.seats?.[target]||!!reaction;
  const members=SLOT_IDS.filter(slot=>room?.seats?.[slot]);
  const stamp=round*100+stage;
  const ended=members.filter(slot=>stage>0&&stage%2===1&&room.seats[slot].turnEnd===stamp);
  const lost=stage>0&&party.length>0&&Object.values(hp).some(n=>n===0);
  return {stage,at:record?.at||0,turn:Math.ceil(stage/2),phase:stage%2===0?'enemy':'player',target,hp,reaction,resolved,party,members,ended,allEnded:members.length>0&&ended.length===members.length,lost};
}
export function hpTable(encounter){
  return Object.fromEntries([1,2,3].map(i=>[String(i),encounter?.enemies[i-1]?.hp||0]));
}
export function battleSummary(room){
  const round=room?.round||1,result=room?.results?.[round];
  const encounter=result?encounterFor(room,result.selected):null;
  const enemies=encounter?encounter.enemies.map((enemy,i)=>{
    const id=String(i+1),state=room.battles?.[round]?.[id];
    return {id,...enemy,max:enemy.hp,hp:state?.hp??enemy.hp,rev:state?.rev||0,by:state?.by??null};
  }):[];
  const turn=turnSummary(room);
  return {round,result,encounter,enemies,turn,lost:turn.lost,won:!turn.lost&&enemies.length>0&&enemies.every(e=>e.hp===0)};
}
export const ballotChoice = (p,round) => {
  const v=p?.ballot;
  return Number.isInteger(v)&&Math.floor(v/10)===round&&v%10>=1&&v%10<=3?v%10:0;
};
export function voteSummary(room){
  const members=SLOT_IDS.map(slot=>({slot,p:room?.seats?.[slot]})).filter(x=>x.p);
  const round=room?.round||1, counts={'1':0,'2':0,'3':0};
  let voted=0;
  for(const {p} of members){const c=ballotChoice(p,round);if(c){counts[c]++;voted++;}}
  const max=Math.max(...Object.values(counts));
  return {members,round,counts,voted,leaders:Object.keys(counts).filter(i=>max>0&&counts[i]===max).map(Number),
    allVoted:members.length>=2&&members.every(({p})=>p.online===true&&ballotChoice(p,round)>0),
    result:room?.results?.[round]||null};
}
const codeValid = s => /^[0-9]{6}$/.test(s);
const permission = error => /permission.denied/i.test(String(error?.code || error?.message || error));
const randomCode = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6,'0');
const nameValid = name => typeof name === 'string' && name.trim().length > 0 && name.length <= 20;
const memberSlot = (room,uid) => SLOT_IDS.find(i => room?.seats?.[i]?.uid === uid) ?? null;
const messageError = (message,code) => Object.assign(new Error(message),{code});

export function createLobbyApi(sdk, db, uid, generate = randomCode) {
  const roomRef = code => sdk.ref(db,PATH+'/'+code);
  const seatRef = (code,slot) => sdk.ref(db,PATH+'/'+code+'/seats/'+slot);
  const onlineRef = (code,slot) => sdk.ref(db,PATH+'/'+code+'/seats/'+slot+'/online');
  const participant = (name,slot) => ({uid,name,joinedAt:sdk.serverTimestamp(),online:false,role:0,ready:false,pos:SPAWN[Number(slot)],ballot:0,turnEnd:0});
  async function create(name) {
    if (!nameValid(name)) throw messageError('プレイヤー名は1〜20文字で入力してください。','bad-name');
    for(let i=0;i<5;i++){
      const code=generate();
      if(!codeValid(code)) throw Error('invalid code generator');
      try {
        await sdk.set(roomRef(code),{hostUid:uid,createdAt:sdk.serverTimestamp(),phase:'waiting',map:1,round:1,encounters:0,seats:{'0':participant(name,'0')}});
        return {code,slot:'0'};
      } catch(e){ if(!permission(e))throw e; }
    }
    throw messageError('ルームを作成できません。Firebaseのルール設定を確認して、再度お試しください。','denied');
  }
  async function findMembership(code) {
    if(!codeValid(code)) return null;
    try {
      const snap=await sdk.get(roomRef(code)); const room=snap.val();
      const slot=memberSlot(room,uid);
      return slot===null ? null : {code,slot,room};
    }catch(e){ if(permission(e))return null; throw e; }
  }
  async function join(code,name) {
    if(!codeValid(code)) throw messageError('6桁の数字を入力してください。','bad-code');
    if(!nameValid(name)) throw messageError('プレイヤー名は1〜20文字で入力してください。','bad-name');
    const current=await findMembership(code);
    if(current) return {code,slot:current.slot};
    // No public room reads: claim one vacant server-enforced seat at a time.
    for(const slot of SLOT_IDS.slice(1)){
      try {
        await sdk.set(seatRef(code,slot),participant(name,slot));
        return {code,slot};
      }catch(e){if(!permission(e))throw e;}
    }
    // In another tab/session with the same identity, a claim may have succeeded concurrently.
    const existing=await findMembership(code);
    if(existing)return {code,slot:existing.slot};
    throw messageError('参加できません。コードが違う、満室、期限切れ、またはルール未設定の可能性があります。','denied');
  }
  const field=(ref,key)=>sdk.child(ref,key);
  async function chooseRole(where,role){
    if(!Number.isInteger(role)||role<0||role>4)throw messageError('役職を選択してください。','bad-role');
    return sdk.set(field(seatRef(where.code,where.slot),'role'),role);
  }
  async function setReady(where,ready){return sdk.set(field(seatRef(where.code,where.slot),'ready'),!!ready);}
  async function setMap(where,map){
    if(where.slot!=='0'||!Number.isInteger(map)||map<1||map>4)throw messageError('マップはホストが選択します。','bad-map');
    return sdk.set(field(roomRef(where.code),'map'),map);
  }
  async function start(where){
    if(where.slot!=='0')throw messageError('ホストのみ開始できます。','bad-host');
    const encounters=makeEncounterPack();
    return sdk.update(roomRef(where.code),{phase:'started',encounters});
  }
  async function move(where,pos){
    if(!Number.isInteger(pos)||pos<0||pos>15)throw messageError('移動先が範囲外です。','bad-pos');
    return sdk.set(field(seatRef(where.code,where.slot),'pos'),pos);
  }
  async function vote(where,round,choice){
    if(!Number.isInteger(round)||round<1||round>50||!Number.isInteger(choice)||choice<0||choice>3)throw Error('invalid ballot');
    return sdk.set(field(seatRef(where.code,where.slot),'ballot'),round*10+choice);
  }
  async function resolve(where,round,choice,counts){
    if(where.slot!=='0'||!Number.isInteger(round)||round<1||round>50||!ROUTES[choice])throw Error('invalid result');
    const snapshot=(await sdk.get(roomRef(where.code))).val();
    const encounter=encounterFor(snapshot,choice);
    if(!encounter||snapshot.round!==round)throw messageError('探索状況が変わりました。','stale');
    const party=partyMask(snapshot),partySize=SLOT_IDS.filter(slot=>snapshot.seats?.[slot]).length;
    const result={selected:choice,counts:{'1':counts[1],'2':counts[2],'3':counts[3]},encounter:encounter.id,hp:hpTable(encounter),party,partySize};
    return sdk.update(roomRef(where.code),{['results/'+round]:result,['turns/'+round]:{stage:1,at:sdk.serverTimestamp(),by:'0',target:'x'}});
  }
  const cardPath=(where,room)=>'private086/'+where.code+'/'+room.createdAt+'/'+room.round+'/'+where.slot;
  const countPath=(where,room)=>PATH+'/'+where.code+'/cardCounts/'+room.round+'/'+where.slot;
  const getHand=async(where,room)=>(await sdk.get(sdk.ref(db,cardPath(where,room)))).val();
  async function prepareHand(where,room){
    const b=battleSummary(room),t=b.turn;
    let old=await getHand(where,room);
    if(!b.result||b.won||b.lost||t.phase!=='player'||t.ended.includes(where.slot)||old?.stage===t.stage)return old;
    const next=refillCards(old,t.stage);
    try{
      await sdk.update(sdk.ref(db),{[cardPath(where,room)]:next,[countPath(where,room)]:publicCards(next)});
      return next;
    }catch(e){if(!permission(e))throw e;const latest=await getHand(where,room);if(latest?.stage===t.stage)return latest;throw e;}
  }
  async function attack(where,round,enemyId,type,energy,expectedRev,stage){
    // A single atomic update spends private cards, publishes counts and damages the target.
    for(let attempt=0;attempt<4;attempt++){
      const room=(await sdk.get(roomRef(where.code))).val(),battle=battleSummary(room);
      if(!room||room.round!==round||battle.won||battle.lost||battle.turn.stage!==stage||battle.turn.phase!=='player'||battle.turn.ended.includes(where.slot))return {committed:false};
      const enemy=battle.enemies.find(e=>e.id===enemyId);
      if(!enemy||enemy.hp===0)return {committed:false};
      const hand=await getHand(where,room);
      if(hand?.rev!==expectedRev||hand.stage!==stage)return {committed:false};
      const next=spendCards(hand,type,energy,enemyId);
      if(!next)return {committed:false};
      const damage=Math.min(enemy.hp,CARD_TYPES[type].damage);
      const state={hp:enemy.hp-damage,rev:enemy.rev+1,by:where.slot,cardRev:next.rev,damage:CARD_TYPES[type].damage};
      try{
        await sdk.update(sdk.ref(db),{[cardPath(where,room)]:next,[countPath(where,room)]:publicCards(next),[PATH+'/'+where.code+'/battles/'+round+'/'+enemyId]:state});
        return {committed:true,state,hand:next,damage};
      }catch(e){if(!permission(e))throw e;}
    }
    return {committed:false};
  }
  async function exchange(where,round,stage,selected,expectedRev){
    const room=(await sdk.get(roomRef(where.code))).val(),b=battleSummary(room),t=b.turn;
    if(!room||room.round!==round||b.won||b.lost||t.stage!==stage||t.phase!=='player'||t.ended.includes(where.slot))return {committed:false};
    const old=await getHand(where,room);
    if(old?.rev!==expectedRev||old.stage!==stage)return {committed:false};
    const next=exchangeCards(old,selected);
    if(!next)return {committed:false};
    try{await sdk.update(sdk.ref(db),{[cardPath(where,room)]:next,[countPath(where,room)]:publicCards(next)});return {committed:true,hand:next};}
    catch(e){if(!permission(e))throw e;return {committed:false};}
  }
  async function defend(where,round,stage,guard,energy=0,expectedRev=0,selected=0,deckN=0){
    const room=(await sdk.get(roomRef(where.code))).val(),b=battleSummary(room),t=b.turn;
    if(!room||room.round!==round||b.won||b.lost||t.stage!==stage||t.phase!=='enemy'||t.target!==where.slot||t.resolved)return {committed:false};
    if((!guard&&energy!==0)||(guard&&(selected!==0||deckN!==0)))return {committed:false};
    const old=await getHand(where,room);
    if(old?.rev!==expectedRev)return {committed:false};
    const next=guard?spendGuard(old,energy,stage):takeDamage(old,selected,deckN,stage);
    if(!next)return {committed:false};
    const damage=guard?0:ENEMY_DAMAGE;
    const response={remaining:remainingCards(next),stage,block:guard?2:0,damage,handLoss:guard?0:countCards(selected),deckLoss:guard?0:deckN,cardRev:next.rev,at:sdk.serverTimestamp()};
    const changes={[PATH+'/'+where.code+'/health/'+round+'/'+where.slot]:response,[cardPath(where,room)]:next,[countPath(where,room)]:publicCards(next)};
    try{await sdk.update(sdk.ref(db),changes);return {committed:true,response,hand:next};}
    catch(e){if(!permission(e))throw e;return {committed:false};}
  }
  async function endTurn(where,round,stage){
    if(!SLOT_IDS.includes(where.slot)||!Number.isInteger(round)||round<1||round>50||!Number.isInteger(stage)||stage<1||stage>97||stage%2!==1)throw Error('invalid stage');
    return sdk.set(field(seatRef(where.code,where.slot),'turnEnd'),round*100+stage);
  }
  async function advanceTurn(where,round,stage){
    if(!SLOT_IDS.includes(where.slot)||!Number.isInteger(round)||round<1||round>50||!Number.isInteger(stage)||stage<1||stage>=98)throw Error('invalid stage');
    const snapshot=(await sdk.get(roomRef(where.code))).val(),b=battleSummary(snapshot),t=b.turn;
    if(!snapshot||snapshot.round!==round||b.won||b.lost||t.stage!==stage||(t.phase==='enemy'&&!t.resolved))return false;
    const nextTarget=(stage+1)%2===0?t.party[(Math.floor((stage+1)/2)-1)%t.party.length]:'x';
    const outcome=await sdk.runTransaction(field(roomRef(where.code),'turns/'+round),old=>{
      if(old?.stage!==stage)return undefined;
      return {stage:stage+1,at:sdk.serverTimestamp(),by:where.slot,target:nextTarget};
    },{applyLocally:false});
    return outcome.committed;
  }
  async function nextRound(where,round){
    if(where.slot!=='0'||!Number.isInteger(round)||round<1||round>=50)throw Error('invalid round');
    return sdk.set(field(roomRef(where.code),'round'),round+1);
  }
  return {create,join,findMembership,roomRef,seatRef,onlineRef,chooseRole,setReady,setMap,start,move,vote,resolve,attack,exchange,defend,prepareHand,getHand,endTurn,advanceTurn,nextRound,
    leave:where=>sdk.remove(where.slot==='0'?roomRef(where.code):seatRef(where.code,where.slot))};
}

async function boot(){
  const $=id=>document.getElementById(id);
  const els=Object.fromEntries(['connection','connection-text','menu','room','nickname','code','create','join','retry','count','room-title','room-code','copy','seats','leave','message','setup','mission-map','map-note','roles','ready','start','start-note','started','summary','field-board','field-roster','field-status','page-title','explore-tab','field-tab','explore-panel','field-panel','route-info','vote-progress','routes','vote-roster','cancel-vote','vote-note','decision','route-result','next-round','vote-panel','encounter-panel','encounter-location','encounter-level','enemy-list','encounter-roster','encounter-note','battle-victory','battle-progress','battle-caption','turn-banner','turn-title','turn-count','turn-hint','turn-end','enemy-reaction','battle-defeat','hand-panel','hand-cards','hand-summary','attack-cost','attack-execute','attack-cancel','hand-retry','defense-pass','exchange-mode','damage-picker','damage-minus','damage-plus','damage-deck','damage-required'].map(k=>[k,$(k)]));
  let connected=false,busy=false,api=null,user=null,db=null,sdk=null,current=null,room=null;
  let unsubscribe=null,disconnectHandle=null,epoch=0,presenceEpoch=0,serverOffset=0,restored=false,startInFlight=false;
  let activeTab='explore',pendingResult=null,turnTimer=null,advancing=false;
  let handState=null,handScope='',handLoadKey='',handLoading=false,handError=false;
  let pickedAttack=null,pickedEnergy=new Set(),pickedTarget=null;
  let mode='normal',pickedCards=new Set(),deckLoss=0;
  const resetSelection=()=>{pickedAttack=null;pickedEnergy.clear();pickedTarget=null;mode='normal';pickedCards.clear();deckLoss=0;};
  const ownCount=()=>room?.cardCounts?.[room.round]?.[current?.slot];
  function syncHand(){
    if(!current||!room||!api||!connected||busy||expired()||room.seats?.[current.slot]?.online!==true)return;
    const b=battleSummary(room);if(!b.result)return;
    const scope=current.code+'/'+room.createdAt+'/'+room.round+'/'+current.slot;
    if(scope!==handScope){handScope=scope;handState=null;handLoadKey='';handError=false;resetSelection();}
    const key=scope+'/'+b.turn.stage+'/'+(ownCount()?.rev||0);
    if(handLoading||key===handLoadKey)return;
    handLoading=true;handLoadKey=key;handError=false;
    const where={...current},snapshot=room,mark=epoch;
    void api.prepareHand(where,snapshot).then(next=>{
      if(epoch!==mark||handScope!==scope)return;
      if(handState?.rev!==next?.rev||handState?.stage!==next?.stage)resetSelection();
      handState=next;
    }).catch(()=>{if(epoch===mark&&handScope===scope)handError=true;}).finally(()=>{
      handLoading=false;if(current)controls();
    });
  }
 
  const say=text=>{els.message.textContent=text;};
  const status=(state,text)=>{els.connection.dataset.state=state;els['connection-text'].textContent=text;};
  const save=p=>{try{p?sessionStorage.setItem(SESSION,JSON.stringify(p)):sessionStorage.removeItem(SESSION);}catch{}};
  function saved(){try{return JSON.parse(sessionStorage.getItem(SESSION)||'null');}catch{return null;}}
  const controls=()=>{
    const disabled=!connected||busy||!api||!!current;
    els.create.disabled=disabled;els.join.disabled=disabled;els.nickname.disabled=busy;els.code.disabled=busy;
    els.leave.disabled=!connected||busy||!current;syncHand();renderSetup();scheduleTurn();
  };
  // Any connected member can commit a phase transition. Competing attempts use
  // the same stage-checked transaction; only one can advance the state.
  function scheduleTurn(){
    if(turnTimer){clearTimeout(turnTimer);turnTimer=null;}
    if(!current||!room||!api||!connected||busy||advancing||expired()||room.seats?.[current.slot]?.online!==true)return;
    const b=battleSummary(room),t=b.turn;
    if(!b.result||!t.stage||b.won||b.lost)return;
    if(t.phase==='player'&&!t.allEnded)return;
    if(t.phase==='enemy'&&!t.resolved)return;
    const delay=t.phase==='enemy'?Math.max(180,Math.max(t.at+ENEMY_PHASE_MS,(t.reaction?.at||0)+DEFENSE_RESULT_MS)-(Date.now()+serverOffset)+120):180;
    const where={...current},round=b.round,stage=t.stage;
    turnTimer=setTimeout(async()=>{
      turnTimer=null;
      if(!current||current.code!==where.code||!connected||busy||advancing||room?.round!==round||turnSummary(room).stage!==stage){scheduleTurn();return;}
      advancing=true;
      try{await api.advanceTurn(where,round,stage);}
      catch(e){if(!permission(e))console.warn('Turn sync interrupted',e?.code||e?.name);}
      finally{advancing=false;scheduleTurn();}
    },delay);
  }
  const showMenu=()=>{els.room.hidden=true;els.menu.hidden=false;controls();};
  function clearRoom(message){
    epoch++;presenceEpoch++;unsubscribe?.();unsubscribe=null;disconnectHandle=null;
    current=null;room=null;handScope='';handState=null;handLoadKey='';resetSelection();activeTab='explore';pendingResult=null;save(null);showMenu();if(message)say(message);
  }
  const expired=()=>!!room&&Number(room.createdAt)+TTL<=Date.now()+serverOffset;
  function renderSetup(){
    if(!current||!room){els.setup.hidden=true;els.started.hidden=true;els.room.dataset.phase='waiting';els['page-title'].textContent='ONLINE LOBBY';return;}
    const me=room.seats?.[current.slot];
    if(!me){els.setup.hidden=true;els.started.hidden=true;return;}
    const host=current.slot==='0';
    const locked=room.phase!=='waiting'&&!startInFlight;
    els.setup.hidden=locked;els.started.hidden=!locked;
    els.room.dataset.phase=locked?'started':'waiting';
    els['page-title'].textContent=locked?(activeTab==='explore'?(voteSummary(room).result&&pendingResult!==room.round?(battleSummary(room).won?'VICTORY':battleSummary(room).lost?'DEFEAT':'BATTLE'):'ROUTE MAP'):'FIELD SYNC'):'ONLINE LOBBY';
    els['room-title'].textContent=locked?'オンライン探索':current.slot==='0'?'ホスト待機ルーム':'待機ルーム';
    if(locked){
      els.summary.textContent='マップ '+room.map+' ／ '+(ROLES[me.role]||'未選択')+' ／ '+coordinate(me.pos);
      els['explore-tab'].textContent=voteSummary(room).result&&pendingResult!==room.round?'戦闘':'探索マップ';
      els['explore-tab'].setAttribute('aria-pressed',String(activeTab==='explore'));
      els['field-tab'].setAttribute('aria-pressed',String(activeTab==='field'));
      els['explore-panel'].hidden=activeTab!=='explore';els['field-panel'].hidden=activeTab!=='field';
      if(activeTab==='explore')renderExplore(me);else renderField(me);
      return;
    }
    const usable=connected&&!busy&&!expired()&&me.online===true;
    const map=els['mission-map'];
    map.value=String(room.map);map.disabled=!host||!usable||!mapUnlocked(room);
    els['map-note'].textContent=!host?'ホストがマップを選択します。':mapUnlocked(room)?'マップを選択してから準備完了にしてください。':'変更するには全員の準備完了を解除してください。';
    els.roles.replaceChildren();
    for(const [key,label] of Object.entries(ROLES)){
      const role=Number(key);
      const owner=SLOT_IDS.find(i=>i!==current.slot&&room.seats?.[i]?.role===role);
      const selected=me.role===role;
      const b=document.createElement('button');b.type='button';b.setAttribute('aria-pressed',String(selected));
      b.textContent=label;const hint=document.createElement('small');
      hint.textContent=selected?'✓ 選択中':owner!==undefined?'選択済み':'選択する';b.append(hint);
      b.disabled=!usable||me.ready||owner!==undefined;
      b.onclick=()=>waitAction(async()=>{
        await api.chooseRole({...current},selected?0:role);
        say(selected?'役職を解除しました。':'役職を選択しました。');
      },'役職が他の人に選ばれたか、変更が許可されていません。');
      els.roles.append(b);
    }
    els.ready.disabled=!usable||(!me.ready&&!ROLES[me.role]);els.ready.textContent=me.ready?'準備完了を解除':'準備完了';
    els.start.hidden=!host;els.start.disabled=!usable||!allReady(room);
    const n=SLOT_IDS.filter(i=>room.seats?.[i]).length;
    els['start-note'].textContent=n<2?'2人以上の参加で開始できます。':allReady(room)?(host?'全員準備完了。開始できます。':'ホストの開始操作を待っています。'):'全員が接続中・役職選択済み・準備完了になると開始できます。';
  }
  function renderExplore(me){
    const v=voteSummary(room),host=current.slot==='0',mine=ballotChoice(me,v.round);
    const result=pendingResult===v.round?null:v.result;
    const usable=connected&&!busy&&!expired()&&me.online===true;
    const open=usable&&!v.result;
    els['vote-panel'].hidden=!!result;
    els['encounter-panel'].hidden=!result;
    if(result){renderEncounter(me,v,result);return;}
    els['route-info'].textContent='マップ '+room.map+' ・ 投票 '+v.round+'回目';
    els['vote-progress'].textContent=result?'確定済み':v.voted+' / '+v.members.length+' 人投票';
    els['routes'].replaceChildren();
    for(const [key,label] of Object.entries(ROUTES)){
      const choice=Number(key),b=document.createElement('button');
      b.type='button';b.className='route-card';b.dataset.selected=String(result?result.selected===choice:mine===choice);b.setAttribute('aria-pressed',String(!result&&mine===choice));
      b.disabled=!open;
      const icon=document.createElement('span');icon.className='route-symbol';icon.textContent=['','♧','⌒','◇'][choice];icon.setAttribute('aria-hidden','true');
      const name=document.createElement('strong');name.textContent=label;
      const encounter=encounterFor(room,choice);
      const level=document.createElement('span');level.className='route-level';
      level.textContent=encounter?'Lv. '+encounter.level:'抽選待ち';
      level.dataset.level=String(encounter?.level||0);
      const count=document.createElement('span');count.className='route-count';count.textContent=(result?result.counts?.[key]||0:v.counts[key])+' 票';
      const hint=document.createElement('small');hint.textContent=result?(result.selected===choice?'探索先':''):(mine===choice?'✓ 自分の投票':'投票する');
      b.append(icon,name,level,count,hint);
      b.onclick=()=>waitAction(async()=>{
        const where={...current};await api.vote(where,v.round,choice);say(label+' に投票しました。');
      },'投票結果が確定したか、投票状況が変更されました。');
      els['routes'].append(b);
    }
    els['vote-roster'].replaceChildren();
    if(!result)for(const {slot,p} of v.members){
      const item=document.createElement('div');item.className='vote-person';item.dataset.own=String(slot===current.slot);
      const name=document.createElement('span');name.textContent=p.name+(slot===current.slot?'（自分）':'');
      const c=ballotChoice(p,v.round),state=document.createElement('small');
      state.textContent=!p.online?'切断中':c?'✓ '+ROUTES[c]:'未投票';state.dataset.voted=String(!!c&&p.online);
      item.append(name,state);els['vote-roster'].append(item);
    }
    els['cancel-vote'].hidden=!!result||mine===0;els['cancel-vote'].disabled=!open;
    els['decision'].replaceChildren();els['decision'].hidden=!!result||!host||!v.allVoted;
    els['vote-note'].textContent=result?'':!connected?'再接続を待っています。':pendingResult===v.round?'探索先を確定中…':v.members.length<2?'投票の確定には2人以上が必要です。':v.members.some(({p})=>!p.online)?'切断中の参加者の再接続を待っています。':v.allVoted?(host?(v.leaders.length>1?'同票です。最多票の候補からホストが選択してください。':'全員の投票が揃いました。探索先を確定できます。'):'全員投票済み。ホストの確定を待っています。'):'好きな行き先を1つ選択してください。確定前なら変更できます。';
    if(!result&&host&&v.allVoted)for(const choice of v.leaders){
      const b=document.createElement('button');b.type='button';b.className='primary';b.textContent=ROUTES[choice]+' に決定';b.disabled=!open;
      b.onclick=()=>waitAction(async()=>{
        pendingResult=v.round;
        try{await api.resolve({...current},v.round,choice,v.counts);say('戦闘開始！');}
        finally{pendingResult=null;}
      },'投票状況が変わりました。最新の集計を確認してください。');
      els['decision'].append(b);
    }
    els['next-round'].hidden=true;
  }
  function renderEncounter(me,v,result){
    const battle=battleSummary(room),encounter=battle.encounter,t=battle.turn;
    const host=current.slot==='0';
    const usable=connected&&!busy&&!expired()&&me.online===true;
    els['encounter-location'].textContent=ROUTES[result.selected]||'不明';
    els['encounter-level'].textContent=encounter?'Lv. '+encounter.level:'未抽選';
    els['encounter-level'].dataset.level=String(encounter?.level||0);
    els['route-result'].textContent='探索 '+v.round+'回目 ／ マップ '+room.map;
    els['battle-progress'].textContent='残り '+battle.enemies.filter(e=>e.hp>0).length+' / '+battle.enemies.length+' 体';
    const ended=t.ended.includes(current.slot),over=battle.won||battle.lost;
    const canAttack=usable&&!over&&t.phase==='player'&&!ended&&t.stage>0;
    const handReady=!!handState&&handState.stage===t.stage&&handState.rev===ownCount()?.rev;
    const canChoose=canAttack&&handReady&&!handLoading;
    const defendPending=!over&&t.phase==='enemy'&&t.target===current.slot&&!t.resolved;
    const defenseReady=!!handState&&handState.stage===t.stage-1&&handState.rev===ownCount()?.rev;
    const canDefend=usable&&defendPending&&defenseReady&&!handLoading;
    renderHand(battle,canChoose,over,canDefend,defendPending,usable);
    els['turn-banner'].dataset.phase=over?'over':t.phase;
    els['turn-title'].textContent=battle.won?'VICTORY':battle.lost?'DEFEAT':t.phase==='enemy'?'ENEMY TURN':'PLAYER TURN';
    els['turn-count'].textContent='TURN '+t.turn;
    const target=t.target!==null?room.seats?.[t.target]:null;
    els['turn-hint'].textContent=over?'戦闘終了':t.phase==='enemy'?(t.resolved?'反撃処理完了':defendPending?'あなたが攻撃対象です':(target?.name||'')+' の防御選択を待っています'):t.ended.length+' / '+t.members.length+' 人終了'+(ended?' ／ 待機中':'');
    els['turn-end'].hidden=over||t.phase==='enemy';
    els['turn-end'].disabled=!canAttack||!handReady||handLoading||mode==='exchange';
    els['turn-end'].textContent=ended?'ターン終了済み':'ターン終了';
    els['enemy-reaction'].hidden=t.target===null;
    els['enemy-reaction'].dataset.active=String(t.phase==='enemy');
    els['enemy-reaction'].dataset.self=String(defendPending);
    els['enemy-reaction'].dataset.resolved=String(t.resolved);
    const who=target?target.name+(t.target===current.slot?'（自分）':''):'退出したプレイヤー';
    els['enemy-reaction'].textContent=t.target===null?'':(t.phase==='enemy'?'敵の攻撃：':'前回の反撃：')+who+' ／ '+(t.reaction?(t.reaction.block?'防御成功・':'')+t.reaction.damage+' ダメージ'+(t.reaction.block?'':'（手札 '+t.reaction.handLoss+'／山札 '+t.reaction.deckLoss+'）'):!target?'空席のため不発':ENEMY_DAMAGE+' ダメージ予定'+(!target.online?'（再接続待ち）':''));
    els['enemy-list'].replaceChildren();
    for(const [i,enemy] of battle.enemies.entries()){
      const card=document.createElement('article');card.className='encounter-enemy battle-enemy';card.dataset.defeated=String(enemy.hp===0);
      const icon=document.createElement('span');icon.className='enemy-icon';icon.setAttribute('aria-hidden','true');icon.textContent=['◇','◈','◆'][i%3];
      const info=document.createElement('div');info.className='enemy-info';
      const name=document.createElement('strong');name.textContent=enemy.name;
      const detail=document.createElement('small');
      detail.textContent=enemy.hp===0?'撃破済み':enemy.rev>0?'最終攻撃：'+(room.seats?.[enemy.by]?.name||'退出したプレイヤー'):'敵 '+(i+1);
      const hp=document.createElement('span');hp.className='enemy-hp';hp.textContent='HP '+enemy.hp+' / '+enemy.max;
      const bar=document.createElement('div');bar.className='battle-hp-track';bar.setAttribute('role','progressbar');bar.setAttribute('aria-label',enemy.name+' のHP');bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax',String(enemy.max));bar.setAttribute('aria-valuenow',String(enemy.hp));
      const fill=document.createElement('div');fill.className='battle-hp-fill';fill.style.width=(enemy.hp/enemy.max*100)+'%';bar.append(fill);
      info.append(name,hp,bar,detail);
      const button=document.createElement('button');button.type='button';button.className='attack-button';button.textContent=enemy.hp===0?'撃破':pickedTarget===enemy.id?'✓ 対象':'対象にする';
      button.setAttribute('aria-label',enemy.name+' '+(i+1)+'番を選択');
      button.disabled=!canChoose||enemy.hp===0||mode==='exchange';
      card.dataset.target=String(pickedTarget===enemy.id&&enemy.hp>0);
      button.onclick=()=>{pickedTarget=pickedTarget===enemy.id?null:enemy.id;renderSetup();};
      card.append(icon,info,button);els['enemy-list'].append(card);
    }
    els['encounter-roster'].replaceChildren();
    for(const {slot,p} of v.members){
      const item=document.createElement('div');item.className='vote-person';item.dataset.own=String(slot===current.slot);
      const name=document.createElement('span');name.textContent=p.name+(slot===current.slot?'（自分）':'');
      const detail=document.createElement('small');detail.textContent=(ROLES[p.role]||'未選択')+' ・ '+(p.online?(t.phase==='player'&&t.ended.includes(slot)?'終了済み':'接続中'):'切断中');
      const hp=document.createElement('span');hp.className='party-hp';hp.textContent='残り '+(t.hp[slot]??PLAYER_HP)+' / '+PLAYER_HP+' 枚';
      item.dataset.hit=String(t.phase==='enemy'&&slot===t.target);item.dataset.ended=String(t.ended.includes(slot));
      const counts=room.cardCounts?.[battle.round]?.[slot];
      const hand=document.createElement('small');hand.className='party-cards';hand.textContent=counts?'手札 '+counts.hand+' 枚':'手札 準備中';
      item.append(name,hp,detail,hand);els['encounter-roster'].append(item);
    }
    els['battle-victory'].hidden=!battle.won;
    els['battle-defeat'].hidden=!battle.lost;
    els['battle-caption'].textContent=over?'戦闘終了':'戦闘中';
    els['encounter-note'].textContent=!encounter?'エンカウントを読み込めませんでした。':over?(host?'探索に戻って再度テストできます。':'ホストの操作を待っています。'):t.phase==='enemy'?(t.resolved?'反撃結果を表示後、次のターンへ進みます。':defendPending?'防御カードとスタミナを選択、または防御せず受ける。':'対象プレイヤーの処理完了を待っています。'):ended?'他の参加者のターン終了を待っています。':'カードと攻撃対象を選択してください。';
    els['next-round'].hidden=!over||!host||v.round>=50;
    els['next-round'].disabled=!usable||!over;
  }
  function renderHand(battle,canChoose,over,canDefend,defendPending,usable){
    els['hand-panel'].hidden=over;
    els['hand-retry'].hidden=!handError;
    const defending=battle.turn.phase==='enemy',state=handState,counts=ownCount();
    const ready=state&&(defending?state.stage===battle.turn.stage-1:state.stage===battle.turn.stage)&&state.rev===counts?.rev;
    const acting=defending?canDefend:canChoose;
    const exchanging=mode==='exchange'&&!defending,damaging=mode==='damage'&&defending&&defendPending;
    const multi=exchanging||damaging;
    const types=state?cardsOf(state.hand):[],deckN=state?countCards(state.deck):0,handN=types.length;
    const required=state?Math.min(ENEMY_DAMAGE,remainingCards(state)):0;
    const selectedPack=()=>packOf([...pickedCards].map(i=>types[i]).filter(Boolean));
    const selectedN=pickedCards.size;
    els['hand-summary'].textContent=state?'残り '+remainingCards(state)+' ／ '+PLAYER_HP+'　山札 '+deckN+'　捨て札 '+countCards(state.discard)+'　手札 '+handN:handError?'取得できませんでした':'手札を準備中…';
    els['hand-cards'].replaceChildren();
    if(state)for(const [i,type] of types.entries()){
      const c=CARD_TYPES[type],btn=document.createElement('button'),isGuard=type==='d';
      btn.type='button';btn.className='hand-card';btn.dataset.kind=type==='s'?'stamina':isGuard?'defense':'attack';
      const selected=multi?pickedCards.has(i):type==='s'?pickedEnergy.has(i):pickedAttack===i;
      btn.setAttribute('aria-pressed',String(selected));
      btn.disabled=!acting||(!multi&&(type!=='s'&&(defending?!isGuard:isGuard)));
      const label=document.createElement('small');label.textContent=type==='s'?'ENERGY':isGuard?'DEFENSE':'ATTACK';
      const symbol=document.createElement('span');symbol.className='hand-symbol';symbol.textContent=c.symbol;
      const name=document.createElement('strong');name.textContent=c.name;
      const info=document.createElement('small');info.textContent=type==='s'?'スタミナ +1':(isGuard?'軽減 '+c.block:'威力 '+c.damage)+' ／ 消費 '+c.cost;
      btn.append(label,symbol,name,info);
      btn.onclick=()=>{
        if(btn.disabled)return;
        if(multi){pickedCards.has(i)?pickedCards.delete(i):pickedCards.add(i);}
        else if(type==='s'){pickedEnergy.has(i)?pickedEnergy.delete(i):pickedEnergy.add(i);}
        else pickedAttack=pickedAttack===i?null:i;
        renderSetup();
      };
      els['hand-cards'].append(btn);
    }
    const type=pickedAttack===null?null:types[pickedAttack],card=CARD_TYPES[type];
    const appropriate=defending?type==='d':['a','b'].includes(type);
    const exact=appropriate&&!!card?.cost&&pickedEnergy.size===card.cost;
    const target=battle.enemies.find(e=>e.id===pickedTarget&&e.hp>0);
    const executable=acting&&(exchanging?selectedN>0&&selectedN<=deckN:damaging?required>0&&selectedN+deckLoss===required&&deckLoss<=deckN:exact&&(defending||!!target));
    const status=els['attack-cost'];
    status.dataset.ready=String(executable);
    status.textContent=exchanging?'交換 '+selectedN+' 枚 ／ 山札 '+deckN+' 枚'+(selectedN>deckN?'（山札不足）':executable?'　✓ 実行可能':''):damaging?'必要 '+required+' ／ 選択 '+(selectedN+deckLoss)+(selectedN+deckLoss>required?'　選びすぎ':executable?'　✓ 実行可能':''):defending&&!defendPending?(battle.turn.resolved?'反撃処理完了':'防御操作は対象プレイヤーのみです'):!ready?(handError?'手札の取得を再試行してください。':'手札を同期中…'):!appropriate?(defending?(unpack(state.hand).d<1||unpack(state.hand).s<1?'防御に必要なカードがありません':'防御カードを選択'):'攻撃カードを選択'):('必要 '+card.cost+' ／ 選択 '+pickedEnergy.size+'　'+(pickedEnergy.size>card.cost?'スタミナ超過':exact?(defending||target?'✓ 実行可能':'対象を選択'):'スタミナ不足'));
    els['exchange-mode'].hidden=defending||exchanging;
    els['exchange-mode'].disabled=!canChoose||deckN===0||handN===0;
    els['exchange-mode'].onclick=()=>{if(canChoose&&deckN>0&&handN>0){resetSelection();mode='exchange';renderSetup();}};
    els['damage-picker'].hidden=!damaging;
    els['damage-required'].textContent='ダメージ '+ENEMY_DAMAGE+' ／ 手札 '+selectedN+' 枚＋山札 '+deckLoss+' 枚'+(required<ENEMY_DAMAGE?'（残りカードをすべて失います）':'');
    els['damage-deck'].textContent=String(deckLoss)+' 枚';
    els['damage-minus'].disabled=!acting||deckLoss<=0;
    els['damage-plus'].disabled=!acting||deckLoss>=Math.min(required,deckN);
    els['damage-minus'].onclick=()=>{if(deckLoss>0){deckLoss--;renderSetup();}};
    els['damage-plus'].onclick=()=>{if(deckLoss<Math.min(required,deckN)){deckLoss++;renderSetup();}};
    els['attack-execute'].textContent=exchanging?'手札交換実行':damaging?'ダメージ確定':defending?'防御実行':'攻撃実行';
    els['attack-execute'].disabled=!executable;
    els['attack-execute'].hidden=defending&&!defendPending;
    els['attack-cancel'].textContent=multi?'キャンセル':'選択解除';
    els['attack-cancel'].disabled=!acting;
    els['attack-cancel'].hidden=defending&&!defendPending;
    els['defense-pass'].hidden=!defendPending||damaging;
    els['defense-pass'].disabled=!canDefend;
    async function doDefense(guard){
      const result=await api.defend({...current},battle.round,battle.turn.stage,guard,guard?pickedEnergy.size:0,state.rev,guard?0:selectedPack(),guard?0:deckLoss);
      if(!result.committed){say('防御処理が完了済みか、状況が変わりました。');handLoadKey='';return;}
      handState=result.hand;
      resetSelection();say(guard?'防御成功：ダメージ 0':'手札 '+result.response.handLoss+' 枚・山札 '+result.response.deckLoss+' 枚を失いました。');
    }
    els['defense-pass'].onclick=()=>{if(defendPending&&canDefend){resetSelection();mode='damage';renderSetup();}};
    els['attack-execute'].onclick=()=>waitAction(async()=>{
      if(!executable)return;
      if(exchanging){
        const result=await api.exchange({...current},battle.round,battle.turn.stage,selectedPack(),state.rev);
        if(!result.committed){say('交換できません。手札を確認してください。');handLoadKey='';return;}
        handState=result.hand;resetSelection();say(selectedN+' 枚を交換しました。');return;
      }
      if(defending){await doDefense(!damaging);return;}
      const result=await api.attack({...current},battle.round,target.id,type,pickedEnergy.size,state.rev,battle.turn.stage);
      if(!result.committed){say('実行できません。手札または敵の状態を確認してください。');handLoadKey='';return;}
      handState=result.hand;resetSelection();say(target.name+' に '+result.damage+' ダメージ'+(result.state.hp===0?' ／ 撃破！':''));
    },'状況が変わりました。手札を確認してください。');
  }
  els['attack-cancel'].onclick=()=>{resetSelection();renderSetup();};
  els['hand-retry'].onclick=()=>{handLoadKey='';handError=false;controls();};
  function renderField(me){
    const board=els['field-board'],roster=els['field-roster'];
    const usable=connected&&!busy&&!expired()&&me.online===true;
    els['field-status'].textContent=!connected?'再接続中':expired()?'期限切れ':busy?'反映中…':'同期中';
    board.replaceChildren();roster.replaceChildren();
    const players=SLOT_IDS.map(i=>({slot:i,p:room.seats?.[i]})).filter(x=>x.p);
    function token(slot){
      const t=document.createElement('span');t.className='field-token';t.style.setProperty('--token',slotColor[Number(slot)]);
      t.textContent=String(Number(slot)+1);return t;
    }
    for(let pos=0;pos<16;pos++){
      const occupant=players.find(x=>x.p.pos===pos);
      const own=occupant?.slot===current.slot;
      const allowed=usable&&legalMove(room,current.slot,pos);
      const cell=document.createElement('button');cell.type='button';cell.className='field-cell';
      cell.dataset.legal=String(allowed);cell.disabled=!allowed;
      cell.setAttribute('aria-label',coordinate(pos)+(occupant?' '+occupant.p.name+' '+(ROLES[occupant.p.role]||'')+(own?' 自分':''):' 空きマス'));
      const coord=document.createElement('span');coord.className='cell-coordinate';coord.textContent=coordinate(pos);cell.append(coord);
      if(occupant){
        cell.dataset.own=String(own);cell.dataset.offline=String(!connected||!occupant.p.online);cell.append(token(occupant.slot));
        const role=document.createElement('span');role.className='cell-role';role.textContent=ROLES[occupant.p.role]||'未選択';cell.append(role);
      }
      if(allowed)cell.onclick=()=>waitAction(async()=>{
        if(!current||!legalMove(room,current.slot,pos))return;
        await api.move({...current},pos);say('移動しました：'+coordinate(pos));
      },'移動先が埋まったか、現在は移動できません。');
      board.append(cell);
    }
    for(const {slot,p} of players){
      const item=document.createElement('div');item.className='field-person';item.dataset.own=String(slot===current.slot);
      const label=document.createElement('span');label.className='field-person-name';label.textContent=p.name;
      const detail=document.createElement('small');detail.textContent=(slot===current.slot?'自分 ・ ':'')+coordinate(p.pos)+' ・ '+(!connected?'確認不可':p.online?'接続中':'切断中');
      label.append(detail);item.append(token(slot),label);roster.append(item);
    }
  }
  function renderRoom(){
    if(!current)return;
    els.menu.hidden=true;els.room.hidden=false;
    els['room-code'].textContent=current.code;
    els['room-title'].textContent=current.slot==='0'?'ホスト待機ルーム':'待機ルーム';
    els.leave.textContent=current.slot==='0'?'ルームを終了':'退出する';
    els.count.textContent=SLOT_IDS.filter(i=>room?.seats?.[i]).length+' / 4';
    els.seats.replaceChildren();
    for(const i of SLOT_IDS){
      const p=room?.seats?.[i],li=document.createElement('li');li.className='seat';
      const number=document.createElement('span');number.className='number';number.textContent=String(+i+1).padStart(2,'0');
      const name=document.createElement('span');name.className='name';name.textContent=p?.name||'空席';
      if(p){const tag=document.createElement('small');tag.textContent=[i==='0'?'HOST':'',p.uid===user.uid?'自分':''].filter(Boolean).join(' ・ ');tag.textContent=[tag.textContent,ROLES[p.role]||'役職未選択'].filter(Boolean).join(' ・ ');name.append(tag);}
      const state=document.createElement('span');state.className='seat-state '+(p?(connected&&p.online?(p.ready?'ready':'connected'):'disconnected'):'');
      state.textContent=p?(!connected?(p.uid===user.uid?'切断中':'確認不可'):(p.online?(p.ready?'準備完了':'接続中'):'切断中')):'参加待ち';
      li.append(number,name,state);els.seats.append(li);
    }
    controls();
  }
  async function presence(){
    if(!connected||!current)return;
    const mark=++presenceEpoch, where={...current},myEpoch=epoch;
    const valid=()=>connected&&current&&myEpoch===epoch&&mark===presenceEpoch;
    try{
      const re=api.onlineRef(where.code,where.slot);
      const hook=sdk.onDisconnect(re);
      await hook.set(false);
      if(!valid())return;
      disconnectHandle=hook;
      await sdk.set(re,true);
    }catch(e){if(valid())say('参加状態を更新できません。再接続をお待ちください。');}
  }
  function activate(where){
    unsubscribe?.();current=where;room=null;save(where);
    const myEpoch=++epoch;
    renderRoom();
    unsubscribe=sdk.onValue(api.roomRef(where.code),snap=>{
      if(epoch!==myEpoch||!current)return;
      const data=snap.val();
      if(!data||memberSlot(data,user.uid)!==where.slot){clearRoom('ルームが終了しました。');return;}
      const wasStarted=room?.phase==='started',oldRound=room?.round,oldResult=voteSummary(room).result,wasWon=battleSummary(room).won,wasLost=battleSummary(room).lost,oldStage=turnSummary(room).stage;
      room=data;
      if(oldStage!==turnSummary(data).stage)resetSelection();
      if(data.phase==='started'&&(!wasStarted||oldRound!==data.round||(!oldResult&&voteSummary(data).result)||(!wasWon&&battleSummary(data).won)||(!wasLost&&battleSummary(data).lost)||(oldStage!==turnSummary(data).stage)))activeTab='explore';
      renderRoom();
      if(!wasStarted&&room.phase==='started'&&!startInFlight)say('探索マップに移行しました！');
      if(expired()){say('有効期限が過ぎました。退出して新しいルームを作成してください。');}
    },()=>{
      if(epoch===myEpoch)clearRoom('ルームが終了したか、参加権限が失われました。');
    });
    void presence();
  }
  async function waitAction(f,deniedMessage){
    if(busy||!connected||!api)return;
    busy=true;controls();say('通信中…');
    try{await f();}
    catch(e){if(deniedMessage&&permission(e)){say(deniedMessage);}else say(e?.code==='denied'||e?.code==='bad-name'||e?.code==='bad-code'?e.message:'通信できませんでした。接続・Firebase設定を確認してください。');}
    finally{busy=false;controls();}
  }
  els['mission-map'].onchange=()=>{const map=Number(els['mission-map'].value);return waitAction(async()=>{await api.setMap({...current},map);say('マップを変更しました。');},'準備状態が変わりました。全員の準備を解除してから変更してください。');};
  els['explore-tab'].onclick=()=>{activeTab='explore';renderSetup();};
  els['field-tab'].onclick=()=>{activeTab='field';renderSetup();};
  els['cancel-vote'].onclick=()=>waitAction(async()=>{
    if(!current||!room||voteSummary(room).result)return;
    await api.vote({...current},room.round,0);say('投票を取り消しました。');
  },'既に確定されたか、投票を取り消せません。');
  els['turn-end'].onclick=()=>waitAction(async()=>{
    if(!current||!room||mode==='exchange')return;
    const b=battleSummary(room);
    if(!b.result||b.won||b.lost||b.turn.phase!=='player'||b.turn.ended.includes(current.slot)||handState?.stage!==b.turn.stage||handState?.rev!==ownCount()?.rev)return;
    await api.endTurn({...current},room.round,b.turn.stage);say('ターン終了。全員の終了を待っています。');
  },'ターン状況が変わりました。');
  els['next-round'].onclick=()=>waitAction(async()=>{
    if(!current||!room||!(battleSummary(room).won||battleSummary(room).lost))return;
    await api.nextRound({...current},room.round);say('新しい投票を開始しました。');
  },'現在は次の投票を始められません。');
  els.ready.onclick=()=>waitAction(async()=>{const me=room?.seats?.[current?.slot];if(!me)return;await api.setReady({...current},!me.ready);say(me.ready?'準備完了を解除しました。':'準備完了！');},'準備状態を変更できませんでした。');
  els.start.onclick=()=>waitAction(async()=>{if(!current||!allReady(room))return;startInFlight=true;try{await api.start({...current});say('探索マップに移行しました！');}finally{startInFlight=false;}},'参加状況が変わりました。全員の準備完了を確認してください。');
  els.code.addEventListener('input',()=>{els.code.value=els.code.value.replace(/[^0-9]/g,'').slice(0,6);});
  const name=()=>els.nickname.value.trim();
  els.create.onclick=()=>waitAction(async()=>{const where=await api.create(name());activate(where);say('ルームコードを共有しましょう。');});
  els.join.onclick=()=>waitAction(async()=>{const where=await api.join(els.code.value,name());activate(where);say('ルームに参加しました。');});
  els.leave.onclick=()=>{
    if(!current||busy||!connected)return;
    if(current.slot==='0'&&!confirm('ルームを終了しますか？ 全員が退出します。'))return;
    void waitAction(async()=>{
      const where={...current};++presenceEpoch;
      await disconnectHandle?.cancel().catch(()=>{});
      try{await api.leave(where);}catch(e){void presence();throw e;}
      clearRoom('退出しました。');
    });
  };
  els.copy.onclick=async()=>{
    if(!current)return;
    try{await navigator.clipboard.writeText(current.code);say('ルームコードをコピーしました。');}
    catch{say('コピーできない場合は、表示された6桁を手入力してください。');}
  };
  els.retry.onclick=()=>location.reload();
  try{
    status('loading','Firebaseに接続中…');
    const [core,authSdk,databaseSdk]=await Promise.all([
      import(SDK+'firebase-app.js'),import(SDK+'firebase-auth.js'),import(SDK+'firebase-database.js')
    ]);
    sdk=databaseSdk;
    const app=core.initializeApp(CONFIG);
    const auth=authSdk.getAuth(app);
    try{await authSdk.setPersistence(auth,authSdk.browserSessionPersistence);}
    catch{await authSdk.setPersistence(auth,authSdk.inMemoryPersistence);}
    await auth.authStateReady();
    user=auth.currentUser|| (await authSdk.signInAnonymously(auth)).user;
    db=sdk.getDatabase(app);
    api=createLobbyApi(sdk,db,user.uid);
    sdk.onValue(sdk.ref(db,'.info/serverTimeOffset'),snap=>{serverOffset=Number(snap.val())||0;});
    sdk.onValue(sdk.ref(db,'.info/connected'),async snap=>{
      connected=snap.val()===true;
      status(connected?'ready':'offline',connected?'Firebase 接続済み':'未接続・再接続中');
      controls();
      if(!connected){++presenceEpoch;if(current)renderRoom();return;}
      if(current){renderRoom();void presence();return;}
      if(!restored){
        restored=true;const old=saved();
        if(old&&codeValid(old.code)&&SLOT_IDS.includes(old.slot)){
          await waitAction(async()=>{
            const exists=await api.findMembership(old.code);
            if(exists){activate({code:old.code,slot:exists.slot});say('ルームに再接続しました。');}
            else{save(null);say('以前のルームは終了しています。');}
          });
        }
      }
    });
    setInterval(()=>{if(current&&expired()){controls();say('有効期限が過ぎました。退出して新しいルームを作成してください。');}},30000);
  }catch(e){
    console.warn('Firebase lobby initialization failed',e?.code||e?.name);
    status('error','Firebaseに接続できません');
    els.retry.hidden=false;
    say('匿名認証・通信環境を確認してください。再接続で試せます。');
    controls();
  }
}
if(typeof document!=='undefined')void boot();
