/* Alpha 0.7.0: one local campaign slot; never save debug or unfinished damage. */
(()=>{
 const key='dark-souls-campaign-v1';
 const screens=['formation','map','battle','victory','bonfire','shop','edit','inventory','win','over'];
 let error='', last='';
 function read(){try{const raw=localStorage.getItem(key);if(!raw)return null;const d=JSON.parse(raw),q=d.state;if(d.schema!==1||!q||q.debug072||!screens.includes(q.screen)||!Array.isArray(q.players)||!q.players.length||!q.players[q.active]||!q.players.every(p=>['hand','deck','discard'].every(k=>Array.isArray(p[k])))||!Number.isSafeInteger(d.uid))throw Error('invalid save');return d;}catch(e){error='セーブを読み込めません。';return null;}}
 function write(){if(!s||s.debug072||window.saveBlocked0700?.()||!screens.includes(s.screen))return;try{const state=JSON.parse(JSON.stringify(s));if(state.reward){state.reward.animateDeal=false;state.reward.lastReveal=-1;}state.preview=null;const body=JSON.stringify({schema:1,uid,config,state});if(body===last)return;localStorage.setItem(key,JSON.stringify({...JSON.parse(body),savedAt:Date.now()}));last=body;error='';}catch(e){error='保存できません。ブラウザの保存設定を確認してください。';}}
 const oldRender=render;render=function(...args){write();const r=oldRender.apply(this,args);if(s&&!s.debug072&&error&&!app.querySelector('.save-error0700')){const p=document.createElement('p');p.className='save-error0700';p.textContent=error;app.prepend(p);}return r;};
 const oldTitle=title;title=function(...args){const r=oldTitle.apply(this,args);const d=read();const newGame=app.querySelector('[data-a="setup"]');if(newGame){const b=document.createElement('button');b.dataset.a='continue0700';b.textContent='CONTINUE';b.disabled=!d;newGame.before(b);const info=document.createElement('p');info.className='muted';info.textContent=d?'保存済み：'+new Date(d.savedAt).toLocaleString('ja-JP')+' ／ 篝火 '+Math.min(5,d.state.rests+1)+'/5':error||'セーブデータなし';b.after(info);}return r;};
 app.addEventListener('click',e=>{const a=e.target.closest('[data-a]')?.dataset.a;if(a==='continue0700'){e.stopImmediatePropagation();const d=read();if(!d)return;s=d.state;uid=d.uid;config=d.config||config;last='';if(s.screen==='battle'&&s.phase==='evaded'){s.phase='resolved';if(s.auto)advance();}render();}else if(a==='start'&&read()&&!confirm('既存のセーブを上書きして新しい旅を開始しますか？')){e.stopImmediatePropagation();}},true);
 window.addEventListener('pagehide',write);
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')write();});
 title();
})();
