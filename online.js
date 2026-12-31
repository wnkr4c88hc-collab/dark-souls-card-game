/* Original room and presence client. No game, card or campaign data is stored. */
const CONFIG = {
  apiKey: "AIzaSyA7CF6xLnZgezjaYTNuPVjK2GEAHD_qa_U",
  authDomain: "dark-souls-card-game-a53f9.firebaseapp.com",
  projectId: "dark-souls-card-game-a53f9",
  databaseURL: "https://dark-souls-card-game-a53f9-default-rtdb.asia-southeast1.firebasedatabase.app",
  appId: "1:30924627026:web:90fece39e533323e1e938b"
};
const SDK = "https://www.gstatic.com/firebasejs/13.5.1/";
const PATH = "lobbies077";
const TTL = 4 * 60 * 60 * 1000;
const SESSION = "card-adventure-lobby-077";
const SLOT_IDS = ["0","1","2","3"];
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
  const participant = name => ({uid,name,joinedAt:sdk.serverTimestamp(),online:false});
  async function create(name) {
    if (!nameValid(name)) throw messageError('プレイヤー名は1〜20文字で入力してください。','bad-name');
    for(let i=0;i<5;i++){
      const code=generate();
      if(!codeValid(code)) throw Error('invalid code generator');
      try {
        await sdk.set(roomRef(code),{hostUid:uid,createdAt:sdk.serverTimestamp(),seats:{'0':participant(name)}});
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
  return {create,join,findMembership,roomRef,seatRef,onlineRef,
    leave:where=>sdk.remove(where.slot==='0'?roomRef(where.code):seatRef(where.code,where.slot))};
}

async function boot(){
  const $=id=>document.getElementById(id);
  const els=Object.fromEntries(['connection','connection-text','menu','room','nickname','code','create','join','retry','count','room-title','room-code','copy','seats','leave','message'].map(k=>[k,$(k)]));
  let connected=false,busy=false,api=null,user=null,db=null,sdk=null,current=null,room=null;
  let unsubscribe=null,disconnectHandle=null,epoch=0,presenceEpoch=0,serverOffset=0,restored=false;
  const say=text=>{els.message.textContent=text;};
  const status=(state,text)=>{els.connection.dataset.state=state;els['connection-text'].textContent=text;};
  const save=p=>{try{p?sessionStorage.setItem(SESSION,JSON.stringify(p)):sessionStorage.removeItem(SESSION);}catch{}};
  function saved(){try{return JSON.parse(sessionStorage.getItem(SESSION)||'null');}catch{return null;}}
  const controls=()=>{
    const disabled=!connected||busy||!api||!!current;
    els.create.disabled=disabled;els.join.disabled=disabled;els.nickname.disabled=busy;els.code.disabled=busy;
    els.leave.disabled=!connected||busy||!current;
  };
  const showMenu=()=>{els.room.hidden=true;els.menu.hidden=false;controls();};
  function clearRoom(message){
    epoch++;presenceEpoch++;unsubscribe?.();unsubscribe=null;disconnectHandle=null;
    current=null;room=null;save(null);showMenu();if(message)say(message);
  }
  const expired=()=>!!room&&Number(room.createdAt)+TTL<=Date.now()+serverOffset;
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
      if(p){const tag=document.createElement('small');tag.textContent=[i==='0'?'HOST':'',p.uid===user.uid?'自分':''].filter(Boolean).join(' ・ ');if(tag.textContent)name.append(tag);}
      const state=document.createElement('span');state.className='seat-state '+(p?(connected&&p.online?'connected':'disconnected'):'');
      state.textContent=p?(!connected?(p.uid===user.uid?'切断中':'確認不可'):(p.online?'接続中':'切断中')):'参加待ち';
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
      room=data;renderRoom();
      if(expired()){say('有効期限が過ぎました。退出して新しいルームを作成してください。');}
    },()=>{
      if(epoch===myEpoch)clearRoom('ルームが終了したか、参加権限が失われました。');
    });
    void presence();
  }
  async function waitAction(f){
    if(busy||!connected||!api)return;
    busy=true;controls();say('通信中…');
    try{await f();}
    catch(e){say(e?.code==='denied'||e?.code==='bad-name'||e?.code==='bad-code'?e.message:'通信できませんでした。接続・Firebase設定を確認してください。');}
    finally{busy=false;controls();}
  }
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
    setInterval(()=>{if(current&&expired())say('有効期限が過ぎました。退出して新しいルームを作成してください。');},30000);
  }catch(e){
    console.warn('Firebase lobby initialization failed',e?.code||e?.name);
    status('error','Firebaseに接続できません');
    els.retry.hidden=false;
    say('匿名認証・通信環境を確認してください。再接続で試せます。');
    controls();
  }
}
if(typeof document!=='undefined')void boot();
