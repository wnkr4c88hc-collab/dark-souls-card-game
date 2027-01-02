/* Original encounter prototypes for the existing campaign.
   New names, stats, and attack layouts are independently designed.
   Use the installed deck, defense, defeat, and online command engine. */
(()=>{
 'use strict';
 if(typeof normalCards062==='undefined'||typeof render!=='function')return;
 // name, defense, health, attack, weakness, preferred cell, attack cells,
 // area flag, ability, difficulty tier. Keep encounters at <=6 units.
 const extra=[];
 const known=new Set(normalCards062.map(r=>r[0]));
 for(const row of extra)if(!known.has(row[0])){normalCards062.push(row);known.add(row[0]);}
 const displayName=name=>globalThis.CardSystem096?.localize(name)||String(name??'');
 const byName=new Map(normalCards062.map(r=>[r[0],r]));
 const effects={
  revive:{short:'再生',description:'初回撃破時にHP全回復。',spent:'再生済'},
  double:{short:'連撃',description:'1回の行動で2回攻撃。'},
  shade:{short:'隠密',description:'透明ではない敵がいる間、攻撃対象にできない。'},
  chill:{short:'冷気',description:'攻撃を受けると冷気付与。次の移動で1ダメージ。',attack:{frost:true}},
  stun:{short:'ふらつき',description:'攻撃を受けるとふらつき付与。次の攻撃で1ダメージ。',attack:{stagger:true}},
  poisonPending:{short:'毒（未実装）',description:'敵からの毒付与は未実装。'},
  bleedPending:{short:'出血（未実装）',description:'敵からの出血付与は未実装。'},
  pushUp:{short:'強制移動',description:'前方へ移動。',attack:{push:'up'}},
  pushRight:{short:'強制移動',description:'右へ移動。',attack:{push:'right'}},
  shove:{short:'押し戻し',description:'攻撃を受けると後衛方向に1マス移動。後衛なら移動なし。',attack:{push:'down'}}
 };
 const tier=e=>e?.tier097||byName.get(e?.name)?.[9]||0;
 const effect=e=>effects[e?.ability]||null;
 const shaded=(e,enemies)=>!!e&&e.ability==='shade'&&(enemies||[]).some(q=>q!==e&&q.hp>0&&q.ability!=='shade');
 const effectLabel=e=>{const f=effect(e);if(!f)return '';if(e.ability==='revive'&&e.revived)return f.spent;if(e.ability==='shade')return shaded(e,s?.enemies)?'隠密中':'隠密';return f.short;};
 const effectDescription=e=>{const f=effect(e);if(!f)return '';if(e.ability==='revive'&&e.revived)return '再生済み。次の撃破で消滅。';if(e.ability==='shade')return f.description+(shaded(e,s?.enemies)?' 現在：攻撃不可。':' 現在：攻撃可能。');return f.description;};
 // Use the same eligibility check for actual attack, card preview, and
 // locally-rendered guest board. This protection is only a lane mechanic;
 // mutual protection cannot occur and a lone unit is always targetable.
 const originalReason=reason;
 reason=function(p,e,...args){
  if(e?.hp&&!s?.boss&&shaded(e,s?.enemies))return '隠密中：透明ではない敵を先に倒してください';
  return originalReason.call(this,p,e,...args);
 };
 // Special attack flags belong to the outgoing attack, not the enemy's own
 // status effects. Temporarily provide them to the existing defense engine.
 // The original damage-selection continuation already captures push and
 // restores player frost/stagger on cancellation.
 const originalDefend=defend;
 defend=function(...args){
  const e=s?.screen==='battle'&&s.phase==='defend'&&!s.boss?s.enemies[s.idx]:null;
  const flags=effect(e)?.attack;
  if(!flags)return originalDefend.apply(this,args);
  const keys=Object.keys(flags),saved=keys.map(k=>[k,Object.hasOwn(e,k),e[k]]);
  Object.assign(e,flags);
  try{return originalDefend.apply(this,args);}
  finally{for(const [k,exists,value] of saved){if(exists)e[k]=value;else delete e[k];}}
 };
 // A defeated double-strike enemy cannot make the second attack.
 const originalAdvance=advance;
 advance=function(...args){
  const e=s?.enemies?.[s.idx];if(e&&!e.hp&&!s.boss&&e.repeat)e.repeat=0;
  return originalAdvance.apply(this,args);
 };
 const fromTemplate=(row,pos)=>{const [name,def,hp,atk,weakness,preferred,slots,area,ability,tier097]=row;return {name,def,hp,max:hp,atk,weakness,pos:pos??preferred,slots:[...slots],area,ability,tier097};};
 // Add all 50 entries to the existing debug selector, grouped by tier.
 const originalDebugMenu=debugMenu072;
 debugMenu072=function(...args){
  const r=originalDebugMenu.apply(this,args);
  const select=app.querySelector?.('#debugEnemy072');
  if(select&&typeof document.createElement==='function'){
   const current=select.value;
   const children=[];
   const option=(name,label=name)=>{const node=document.createElement('option');node.value=name;node.textContent=label;return node;};
   children.push(option('通常敵3体'));
   for(let t=1;t<=3;t++){
    const group=document.createElement('optgroup');group.label='雑魚敵 Lv.'+t+'（'+normalCards062.filter(r=>r[9]===t).length+'種）';
    for(const row of normalCards062.filter(r=>r[9]===t))group.append(option(row[0],displayName(row[0])+(effects[row[8]]?' · '+effects[row[8]].short:'')));
    children.push(group);
   }
   const bossesGroup=document.createElement('optgroup');bossesGroup.label='ボス';for(const name of Object.keys(B))bossesGroup.append(option(name));children.push(bossesGroup);
   select.replaceChildren(...children);select.value=current;
  }
  return r;
 };
 const originalDebugStart=debugStart072;
 debugStart072=function(...args){
  const r=originalDebugStart.apply(this,args);
  if(!s?.debug072||s.boss)return r;
  const row=byName.get(s.debug072.enemy);
  if(row){
   // Put the actor in an attack cell so all effects, including area attacks,
   // can be tested right away. Keep both sides in the same vertical lane.
   const p=s.players[0],pos=row[6][0];p.pos=pos;
   const col=pos%3;
   s.enemies=[fromTemplate(row,row[8]==='shade'?col:col+3)];
   if(row[8]==='shade')s.enemies.push(fromTemplate(byName.get('亡者兵士'),col+3));
  }else for(const e of s.enemies)e.tier097=tier(e);
  render();
  return r;
 };
 // Compact, one-row badges. Separate the outgoing attack property from
 // received status icons, and show the explanation on press-and-hold.
 const originalRender=render;
 render=function(...args){
  const r=originalRender.apply(this,args);
  if(s?.screen!=='battle'||s.boss)return r;
  for(const e of s.enemies||[]){
   if(!e.hp)continue;
   const cell=app.querySelector?.('[data-a="enemy'+e.pos+'"]');if(!cell)continue;
   const t=tier(e),label=effectLabel(e);
   const tag=cell.querySelector?.('.tier097')||cell.ownerDocument?.createElement?.('small');
   if(!tag)continue;
   tag.className='tier097 enemy-info098 tier-'+t+(shaded(e,s.enemies)?' concealed098':'');
   tag.textContent=(t?'Lv.'+t:'')+(label?' · '+label:'');
   if(!tag.parentElement)cell.append(tag);
   if(label)cell.title=displayName(e.name)+'：'+effectDescription(e);
  }
  const e=s.enemies?.[s.idx],desc=effectDescription(e);
  if(desc&&['defend','resolved','evaded'].includes(s.phase)){
   const controls=app.querySelector?.('.duel-controls');
   if(controls&&!controls.querySelector?.('.enemy-attack-note098')){
    const note=controls.ownerDocument.createElement('p');
    note.className='enemy-attack-note098';note.textContent=effectLabel(e)+'：'+desc;controls.prepend(note);
   }
  }
  return r;
 };
 app.addEventListener('pointerdown',event=>{
  const cell=event.target.closest?.('[data-a^="enemy"]');
  if(!cell||s?.screen!=='battle'||s.boss)return;
  const e=s.enemies.find(e=>e.hp&&e.pos===Number(cell.dataset.a.slice(5)));
  const label=app.querySelector?.('.preview-label');
  if(label&&e&&effect(e))label.textContent+=' · '+effectLabel(e)+'：'+effectDescription(e);
 });
 globalThis.CardEnemies098={extra,rows:normalCards062,effects,tier,shaded,effectLabel,effectDescription,fromTemplate};
})();
