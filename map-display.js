/* Display-only region labels. Numeric map IDs remain the installed engine's IDs. */
(()=>{
 'use strict';
 const regions=Object.freeze([
  ['獄門と鐘楼','不死院のデーモン','鐘のガーゴイル'],
  ['月光と大狼の森','大狼シフ','月光蝶'],
  ['法王と氷獣の聖都','法王サリヴァーン','冷たい谷のボルド'],
  ['深淵と覇王の墓所','深淵の監視者','覇王ウォルニール']
 ]);
 const region=i=>Number.isInteger(i)&&i>=0&&i<regions.length?regions[i]:null;
 const assignText=(el,value)=>{if(el&&el.textContent!==value)el.textContent=value;};
 function lobby(select,caption){
  if(!select)return;
  [...select.options].forEach(o=>{const r=region(Number(o.value)-1);if(r)assignText(o,r[0]);});
  const r=region(Number(select.value)-1);
  assignText(caption,r?r.slice(1).join(' ／ '):'');
 }
 const main=document.querySelector('main');
 globalThis.CardMapDisplay={lobby,region:i=>region(i)?.slice()||null};
 if(!main)return;
 const style=document.createElement('style');
 style.textContent='.party-maps button[data-region-label]{display:flex;flex-direction:column;gap:6px;align-items:center;justify-content:center;min-height:88px;line-height:1.4}.party-maps [data-region-label] strong{font-size:15px;color:#e2cda7}.party-maps [data-region-label] small{display:block;font-size:11px;color:#b8a78b;overflow-wrap:anywhere}.map-boss-caption{color:#c9b893;font-size:12px;line-height:1.5;margin:7px 0}.region-title{color:#d8c39e;letter-spacing:.06em}';
 document.head.append(style);
 const lobbySelect=main.querySelector('#mission-map');
 if(lobbySelect){const caption=main.querySelector('#map-bosses');lobby(lobbySelect,caption);lobbySelect.addEventListener('change',()=>lobby(lobbySelect,caption));return;}
 function refresh(){
  const select=main.querySelector('#map');
  if(select){
   const options=[...select.options];
   const buttons=[...main.querySelectorAll('.party-maps button')];
   options.forEach((o,i)=>{
    const r=region(Number(o.value));if(!r)return;
    assignText(o,r[0]+' — '+r.slice(1).join(' / '));
    const b=buttons.length===options.length?buttons[i]:null;
    if(!b||b.dataset.regionLabel===String(o.value))return;
    b.dataset.regionLabel=String(o.value);
    const title=document.createElement('strong'),sub=document.createElement('small');
    title.textContent=r[0];sub.textContent=r.slice(1).join(' ／ ');
    b.replaceChildren(title,sub);
   });
  }
  if(typeof s!=='undefined'&&s?.screen==='map'){
   const heading=[...main.querySelectorAll('h2')].find(h=>h.textContent==='EXPLORATION'||h.classList.contains('region-title'));
   const r=region(s.map);if(heading&&r){heading.classList.add('region-title');assignText(heading,r[0]);}
  }
 }
 refresh();
 new MutationObserver(refresh).observe(main,{childList:true,subtree:true,characterData:true});
})();
