/* Eligibility correction for the installed card engine.
 * No new card data, actions, costs, or game rules are defined here.
 * Only capabilities already present in the existing engine are unlocked.
 */
(() => {
 'use strict';
 if (typeof rewardPool621 !== 'function' || typeof start !== 'function') return;
 const sourcePool = rewardPool621;
 const sourceStart = start;
 let rollingShop = false;
 const isEquipment = c => ['atk','block','dodge'].includes(c.t);
 const validCost = cost => Array.isArray(cost) && cost.every(x => typeof x === 'string' && x.length > 0);
 function implementedTargetItem(c,definition) {
  if (c.t !== 'item' || definition.special !== 'choose character') return false;
  const modes = items615[c.n];
  return Array.isArray(modes) && modes.length > 0 && modes.every(m =>
   validCost(m.cost) &&
   (Number.isInteger(m.draw) && m.draw > 0 ||
    Object.hasOwn(weaknessColors,m.color) && Number.isFinite(m.bonus) && m.bonus > 0)
  );
 }
 function implementedGuard(c,definition) {
  const flag = {'full block ignores pushes':'anchor','full block prevents conditions':'conditions'}[definition.special];
  if (!flag || !canGuard067(c)) return false;
  const modes=guards064(c);
  return Array.isArray(modes) && modes.length > 0 && modes.every(m =>
   Number.isFinite(m[0]) && m[0] > 0 && validCost(m[1]) && m[3]?.[flag] === true
  );
 }
 function additionalNormal() {
  const templates = new Map(gear066.map(c=>[c.n,c]));
  return catalog618.flatMap(d=>{
   const c=templates.get(d.n);
   // Retain the existing safety barrier for incomplete, debug-only, or rare cards.
   if (!c || c.debugOnly || c.rare || !d.existing || !Array.isArray(d.pending) || d.pending.length) return [];
   return implementedTargetItem(c,d) || implementedGuard(c,d) ? [c] : [];
  });
 }
 rewardPool621 = function(rare=false) {
  const original = sourcePool.apply(this,arguments);
  if (rare) return original;
  const distinct = new Map([...original,...additionalNormal()].map(c=>[c.n,c]));
  const pool = [...distinct.values()];
  // Rewards can include utility items; the fixed shop's gear tab remains
  // weapon/defense-only, as before. Existing rooms never re-roll stock.
  return rollingShop ? pool.filter(isEquipment) : pool;
 };
 start = function(...args) {
  const previous=rollingShop;
  rollingShop=true;
  try { return sourceStart.apply(this,args); }
  finally { rollingShop=previous; }
 };
})();

/* Campaign draw scheduling only: retain both original reward eligibility
 * and acquisition conditions. Keep the bag in the private campaign save. */
(() => {
 'use strict';
 if (typeof loot066 !== 'function') return;
 const sourceLoot=loot066;
 loot066=function(n,rare=false) {
  if (!s || s.debug072) return sourceLoot.apply(this,arguments);
  if (!Number.isInteger(n) || n<=0) return [];
  // Fixed equipment stock and normal reward draws are mutually exclusive.
  // Purchased entries remain in shop stock, so buying cannot change the bag.
  const reserved=new Set(rare?[]:(s.shop||[]).map(c=>c.n));
  const pool=new Map(rewardPool621(rare)
   .filter(c=>c&&typeof c.n==='string'&&!reserved.has(c.n))
   .map(c=>[c.n,c]));
  if (!pool.size) return [];
  const names=[...pool.keys()];
  const signature=JSON.stringify([...names].sort());
  if (!s.rewardFair095 || typeof s.rewardFair095!=='object' || Array.isArray(s.rewardFair095)) s.rewardFair095={};
  const tier=rare?'rare':'normal';
  let bag=s.rewardFair095[tier];
  if (!bag || bag.signature!==signature || !Array.isArray(bag.remaining)) {
   bag=s.rewardFair095[tier]={signature,remaining:[],last:null};
  }
  bag.remaining=[...new Set(bag.remaining.filter(name=>pool.has(name)))];
  if (!pool.has(bag.last)) bag.last=null;
  const result=[],batch=new Set();
  for (let i=0;i<n;i++) {
   if (!bag.remaining.length) bag.remaining=shuffle(names);
   // Prefer a new card in this batch, and avoid repeating the last
   // draw at the boundary of consecutive cycles. Never discard a candidate.
   let index=bag.remaining.findIndex(name=>!batch.has(name)&&name!==bag.last);
   if (index<0) index=bag.remaining.findIndex(name=>!batch.has(name));
   if (index<0) index=bag.remaining.findIndex(name=>name!==bag.last);
   if (index<0) index=0;
   const [name]=bag.remaining.splice(index,1);
   const template=pool.get(name);
   bag.last=name;
   batch.add(name);
   result.push(card(template.n,template.t));
  }
  return result;
 };
})();
