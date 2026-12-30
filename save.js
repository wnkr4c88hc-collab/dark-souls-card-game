/* Alpha 0.7.1: one local campaign slot; never save debug or unfinished damage. */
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
// Read-only catalog: never changes campaign state or save slot.
(()=>{
 const old=title;title=function(...args){const r=old.apply(this,args);app.querySelector('[data-a="debug072"]')?.insertAdjacentHTML('beforebegin',btn('CARD LIST','catalog071'));return r;};
 const entries=new Map();function add(c,group,pending=false){entries.set(c.n,{...c,group,pending});}
 for(const c of gear066)add(c,'初期装備',!!c.debugOnly);
 for(const n of ['魔術','回避'])add({n,t:n==='魔術'?'atk':'dodge'},'初期装備');
 for(const [list,group] of [[catalog618,'通常戦利品'],[catalog620,'レア戦利品']])for(const d of list){let c=gear066.find(x=>x.n===d.n);add(c||{n:d.n,t:'item'},group,!c||!!c.debugOnly||!!d.pending?.length);}
 for(const c of stamina)add(c,'エナジー');add({n:'人間性の残骸',t:'remnant'},'アイテム');
 const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function draw(){const q=app.querySelector('#catalogSearch071').value.toLowerCase(),g=app.querySelector('#catalogGroup071').value,k=app.querySelector('#catalogKind071').value;const prev=s;try{s=undefined;let list=[...entries.values()].filter(c=>c.n.toLowerCase().includes(q)&&(!g||c.group===g)&&(!k||k==='atk'&&canAttack067(c)||k==='guard'&&canGuard067(c)||k==='range'&&isRanged(c)||k==='item'&&(items615[c.n]||['item','remnant'].includes(c.t))||attackColors[c.n]===k));app.querySelector('#catalogCount071').textContent=list.length+' / '+entries.size+' 種類';app.querySelector('#catalogRows071').innerHTML=list.map(c=>`<section class="catalogCard071 ${isRare620(c)?'rare621':''}"><small>${esc(c.group)}</small><h3>${esc(c.n)}</h3>${c.pending?'<small class="catalogPending071">効果未実装・要確認</small>':''}${c.t==='item'?'':cardRow058(c)+deckCosts068(c)+'<small>'+esc(cardInfo(c)||'')+'</small>'}</section>`).join('');}finally{s=prev;}}
 function open(){app.dataset.screen='catalog071';app.innerHTML=`<h2>CARD LIST</h2>${btn('タイトルへ戻る','catalogBack071')}<section class="catalogFilters071"><input id="catalogSearch071" placeholder="カード名で検索" aria-label="カード名"><select id="catalogGroup071"><option value="">全分類</option>${['初期装備','通常戦利品','レア戦利品','エナジー','アイテム'].map(g=>`<option>${g}</option>`).join('')}</select><select id="catalogKind071"><option value="">全性能</option>${[['atk','攻撃'],['guard','防御・回避'],['range','遠距離'],['item','アイテム'],['orange','重撃'],['purple','精密'],['green','技巧'],['pink','魔法']].map(([v,n])=>`<option value="${v}">${n}</option>`).join('')}</select><p id="catalogCount071"></p></section><div id="catalogRows071"></div>`;for(const e of app.querySelectorAll('input,select'))e.addEventListener('input',draw);draw();}
 app.addEventListener('click',e=>{let a=e.target.closest('[data-a]')?.dataset.a;if(a==='catalog071'||a==='catalogBack071'){e.stopImmediatePropagation();if(a==='catalog071')open();else title();}},true);title();
})();
