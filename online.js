/* Original room and presence client. No game, card or campaign data is stored. */
const CONFIG = {
  apiKey: "AIzaSyA7CF6xLnZgezjaYTNuPVjK2GEAHD_qa_U",
  authDomain: "dark-souls-card-game-a53f9.firebaseapp.com",
  projectId: "dark-souls-card-game-a53f9",
  databaseURL: "https://dark-souls-card-game-a53f9-default-rtdb.asia-southeast1.firebasedatabase.app",
  appId: "1:30924627026:web:90fece39e533323e1e938b"
};
const SDK = "https://www.gstatic.com/firebasejs/13.5.1/";
const PATH = "lobbies088";
const TTL = 4 * 60 * 60 * 1000;
const SESSION = "card-adventure-lobby-088";
const SLOT_IDS = ["0","1","2","3"];
export const ROLES = Object.freeze({1:'騎士',2:'暗殺者',3:'伝令',4:'魔術師'});
export const allReady = room => {
  const members=SLOT_IDS.map(i=>room?.seats?.[i]).filter(Boolean);
  return members.length>=2 && members.every(p=>p.online===true&&p.ready===true&&!!ROLES[p.role]) &&
    new Set(members.map(p=>p.role)).size===members.length;
};
export const mapUnlocked = room => room?.phase==='waiting' && SLOT_IDS.every(i=>!room.seats?.[i]?.ready);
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
  const participant = name => ({uid,name,joinedAt:sdk.serverTimestamp(),online:false,role:0,ready:false});
  async function create(name) {
    if (!nameValid(name)) throw messageError('プレイヤー名は1〜20文字で入力してください。','bad-name');
    for(let i=0;i<5;i++){
      const code=generate();
      if(!codeValid(code)) throw Error('invalid code generator');
      try {
        await sdk.set(roomRef(code),{hostUid:uid,createdAt:sdk.serverTimestamp(),phase:'waiting',map:1,seats:{'0':participant(name)}});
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
        await sdk.set(seatRef(code,slot),participant(name));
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
    return sdk.set(field(roomRef(where.code),'phase'),'started');
  }
  return {create,join,findMembership,roomRef,seatRef,onlineRef,chooseRole,setReady,setMap,start,
    leave:where=>sdk.remove(where.slot==='0'?roomRef(where.code):seatRef(where.code,where.slot))};
}

export function shouldEnterJourney(room,connected,startInFlight,returning,manual=false){
 return room?.phase==='started'&&connected&&!startInFlight&&(!returning||manual);
}
async function boot(){
  const $=id=>document.getElementById(id);
  const els=Object.fromEntries(['connection','connection-text','menu','room','nickname','code','create','join','retry','count','room-title','room-code','copy','seats','leave','message','setup','mission-map','map-bosses','map-note','roles','ready','start','start-note','journey'].map(k=>[k,$(k)]));
  // Remove the legacy ready panel even if a previous HTML response was cached.
  const legacy=$('started');
  if(legacy){
    if(els.journey&&legacy.contains(els.journey))legacy.before(els.journey);
    legacy.remove();
  }
  els.journey.hidden=true;
  let connected=false,busy=false,api=null,user=null,db=null,sdk=null,current=null,room=null;
  let unsubscribe=null,disconnectHandle=null,epoch=0,presenceEpoch=0,serverOffset=0,restored=false,startInFlight=false,entering=false;
  let returning=new URLSearchParams(location.search).get("from")==="campaign";
  function clearReturning(){
    returning=false;
    const url=new URL(location.href);
    if(url.searchParams.has('from')){
      url.searchParams.delete('from');
      history.replaceState(null,'',url.href);
    }
  }
  const say=text=>{els.message.textContent=text;};
  const status=(state,text)=>{els.connection.dataset.state=state;els['connection-text'].textContent=text;};
  const save=p=>{try{p?sessionStorage.setItem(SESSION,JSON.stringify(p)):sessionStorage.removeItem(SESSION);}catch{}};
  function saved(){try{return JSON.parse(sessionStorage.getItem(SESSION)||'null');}catch{return null;}}
  const controls=()=>{
    const disabled=!connected||busy||!api||!!current;
    els.create.disabled=disabled;els.join.disabled=disabled;els.nickname.disabled=busy;els.code.disabled=busy;
    els.leave.disabled=!connected||busy||!current||entering;renderSetup();
  };
  const showMenu=()=>{els.room.hidden=true;els.menu.hidden=false;controls();};
  function clearRoom(message){
    epoch++;presenceEpoch++;unsubscribe?.();unsubscribe=null;disconnectHandle=null;
    current=null;room=null;entering=false;clearReturning();save(null);showMenu();if(message)say(message);
  }
  const expired=()=>!!room&&Number(room.createdAt)+TTL<=Date.now()+serverOffset;
  function renderSetup(){
    if(!current||!room){els.setup.hidden=true;els.journey.hidden=true;return;}
    const me=room.seats?.[current.slot];
    if(!me){els.setup.hidden=true;els.journey.hidden=true;return;}
    const host=current.slot==='0';
    const locked=room.phase==='started';
    if(!locked&&returning)clearReturning();
    els.setup.hidden=locked||entering;
    els.journey.hidden=!locked||!returning||entering;
    if(locked){
      if(entering){els.room.hidden=true;return;}
      if(!returning)say('ゲーム画面へ移動中…');
      if(shouldEnterJourney(room,connected,startInFlight,returning)&&!expired())void openJourney();
      return;
    }
    const usable=connected&&!busy&&!expired()&&me.online===true;
    const map=els['mission-map'];
    map.value=String(room.map);map.disabled=!host||!usable||!mapUnlocked(room);
    globalThis.CardMapDisplay?.lobby(map,els['map-bosses']);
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
    if(!connected||!current||entering)return;
    const mark=++presenceEpoch, where={...current},myEpoch=epoch;
    const valid=()=>connected&&current&&!entering&&myEpoch===epoch&&mark===presenceEpoch;
    try{
      const re=api.onlineRef(where.code,where.slot);
      const hook=sdk.onDisconnect(re);
      await hook.set(false);
      if(!valid()){await hook.cancel().catch(()=>{});return;}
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
      const wasStarted=room?.phase==='started';room=data;renderRoom();
      if(!wasStarted&&room.phase==='started'&&!startInFlight&&!entering)say('ゲーム開始設定が同期されました！');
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
  els.ready.onclick=()=>waitAction(async()=>{const me=room?.seats?.[current?.slot];if(!me)return;await api.setReady({...current},!me.ready);say(me.ready?'準備完了を解除しました。':'準備完了！');},'準備状態を変更できませんでした。');
  els.start.onclick=()=>waitAction(async()=>{
    if(!current||current.slot!=='0'||!allReady(room)||room.phase!=='waiting')return;
    const where={...current},mark=epoch;
    startInFlight=true;
    try{await api.start(where);}
    finally{startInFlight=false;}
    // A successful Firebase write is the host's authoritative start signal.
    // Do not depend on the phase listener arriving before the write resolves.
    if(epoch!==mark||current?.code!==where.code||!room)return;
    clearReturning();
    room={...room,phase:'started'};
    void openJourney();
  },'参加状況が変わりました。全員の準備完了を確認してください。');
  els.code.addEventListener('input',()=>{els.code.value=els.code.value.replace(/[^0-9]/g,'').slice(0,6);});
  const name=()=>els.nickname.value.trim();
  els.create.onclick=()=>waitAction(async()=>{const where=await api.create(name());clearReturning();activate(where);say('ルームコードを共有しましょう。');});
  els.join.onclick=()=>waitAction(async()=>{const where=await api.join(els.code.value,name());clearReturning();activate(where);say('ルームに参加しました。');});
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
  async function openJourney(manual=false){
    if(entering||!current||expired()||!shouldEnterJourney(room,connected,startInFlight,returning,manual))return;
    entering=true;const code=current.code,mark=epoch;
    ++presenceEpoch;els.setup.hidden=true;els.journey.hidden=true;els.room.hidden=true;els.leave.disabled=true;
    say('ゲーム画面へ移動中…');
    try{
      // A slow/disconnected network cannot hold navigation indefinitely.
      await Promise.race([disconnectHandle?.cancel()||Promise.resolve(),new Promise(resolve=>setTimeout(resolve,1500))]);
    }catch{}
    if(current?.code===code&&epoch===mark)location.replace('./campaign-link.html?room='+code+'&v=09110');
  }
  els.journey.onclick=()=>void openJourney(true);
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
