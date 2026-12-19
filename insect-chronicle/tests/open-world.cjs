const assert = require("node:assert/strict");
const W = require("../dist/world.js");
const G = require("../dist/game.js");
const E = require("../dist/equipment.js");
const fresh = G.create({seed:28});
const bosses = fresh.enemies.filter(e=>e.boss);
assert.equal(bosses.length,5);
assert.equal(fresh.cleared,0);
assert.equal(fresh.enemies.length,51);
for (const [i,b] of bosses.entries()) {
  assert.equal(W.districtAt(b.x,b.y), W.arenas[i]);
  assert(fresh.enemies.filter(e=>e.zone===b.zone).every(e=>e.minion || e===b));
  if (i) {
    assert(b.hp>bosses[i-1].hp);
    assert(b.atk>bosses[i-1].atk);
  }
  const g=G.create({seed:55});
  const boss=g.enemies.find(e=>e.id===b.id);
  Object.assign(g.player,{x:b.x-4,y:b.y});
  boss.engaged=true;
  G.step(g,{},.016);
  assert.equal(g.hazards[0].name,G.signatures[i][0]);
}
for(const room of W.districts) {
  const [x,y]=W.regions[0].entry;
  assert(W.path(x,y,room.x+room.w/2,room.y+room.h/2,0).length,room.name);
}
const variations=new Set();
for(let seed=0;seed<150;seed++) {
  const g=G.create({seed,hp:75});
  assert.equal(g.chests.length,8);
  const wilderness=new Set();
  for(const chest of g.chests) {
    const zone=W.districtAt(chest.x,chest.y);
    if(chest.id<4) {
      assert.equal(zone,W.arenas[chest.id]);
      assert(G.distance(chest,bosses[chest.id])<5);
    } else {
      assert.equal(zone.stage,undefined);
      wilderness.add(zone);
    }
    assert(W.free(chest.x,chest.y,.25));
    Object.assign(g.player,{x:chest.x-.7,y:chest.y});
    const drop=G.openChest(g,chest);
    assert(drop && E.item(drop.id).slot);
    assert(!G.openChest(g,chest));
  }
  assert.equal(wilderness.size,4);
  assert.equal(g.loot.length,8);
  variations.add(JSON.stringify(g.chests.slice(4)));
  for(const zone of W.districts) {
    assert(G.travel(g,zone));
    assert.equal(W.districtAt(g.player.x,g.player.y),zone);
    assert.equal(g.hp,75);
    const b=G.bossTarget(g);
    assert.equal(b.zone.biome,zone.biome);
    if(seed<3) assert(W.route(g.player,b,0).length);
  }
  const copy=G.create(G.snapshot(g));
  assert.deepEqual(copy.chests,g.chests);
  assert.deepEqual(copy.opened,g.opened);
  assert.equal(copy.loot.length,8);
  assert.equal(copy.player.x,g.player.x);
}
assert(variations.size>145);
const prior = G.create({mapVersion:5,seed:1,cleared:5,defeated:[0],bag:["treasure-1"],opened:[1]});
assert(G.completed(prior,2) && G.completed(prior,5));
assert.equal(prior.enemies.filter(e=>e.boss).length,3);
assert.equal(prior.opened.length,0);
assert.equal(prior.bag[0],"treasure-1");
const g = G.create({seed:61});
const sequence=[13,2,12,5,8,10,0,3,11,4,6,7,9,1];
for(const i of sequence) {
  const zone=W.districtFor(i);
  assert(G.travel(g,zone));
  for(const e of g.enemies.filter(e=>e.stage===i)) {
    Object.assign(g.player,{x:e.x-1.15,y:e.y,angle:0,pitch:e.flying?.1:-.13});
    for(const other of g.enemies) Object.assign(other,{ready:9999,engaged:true});
    e.hp=1;
    g.attackReady=0;
    G.step(g,{attack:true},.016);
    for(let tick=0;tick<10;tick++)G.step(g,{},.016);
    assert.equal(e.hp,0,e.name);
    assert(!g.enemies.includes(e));
    if(e.boss) {
      assert(G.completed(g,i));
      assert(g.loot.some(l=>l.id==="relic-"+zone.biome));
      assert(g.enemies.some(guard=>guard.zone===zone && guard.minion));
    }
    if(e.final) assert(g.events.some(ev=>ev.type==="victory"));
    const restored=G.create(G.snapshot(g));
    assert.equal(restored.enemies.length,g.enemies.length);
    assert.equal(restored.cleared,g.cleared);
  }
}
assert.equal(g.cleared,5);
assert.equal(g.enemies.length,0);
assert.equal(g.events.filter(e=>e.type==="victory").length,1);
assert.equal(new Set(g.loot.map(l=>l.id)).size,g.loot.length);
assert(g.loot.every(l=>E.item(l.id)));
for(let stage=1; stage<14;stage++) {
  const gear=t=>[0,1,2].map(k=>E.item(t+"-"+k)).concat(E.item("bow-"+t+"-1"));
  for(const item of gear(stage)) {
    assert(item.amount>gear(stage-1).find(old=>old.slot===item.slot).amount);
  }
}
console.log("Open world, boss progression, 8 chests, gear, saves and non-linear victory passed.");
const scout = G.create({seed:42,arrows:4,stock:{fire:4},equipped:{ranged:"bow-1-1"},activeWeapon:"ranged"});
const bee = G.bossTarget(scout);
G.travel(scout,bee.zone);
Object.assign(scout.player,{x:bee.x-5,y:bee.y,angle:0,pitch:.055});
Object.assign(bee,{engaged:true,ready:10});
for(let i=0;i<48;i++)G.step(scout,{attack:i===0},1/60);
assert.equal(scout.arrows,3);
assert.equal(scout.condition["bow-1-1"],51);
assert(bee.hp<bee.maxHp && bee.effects.fire);
G.travel(scout,W.arenas[4]);
const saved=G.create(G.snapshot(scout));
assert.equal(saved.enemies.find(e=>e.id===bee.id).hp,bee.hp);
assert.equal(saved.stock.fire,3);
const combatant=G.create({seed:29,hp:1});
G.travel(combatant,W.arenas[4]);
const final=G.bossTarget(combatant);
Object.assign(combatant.player,{x:final.x-1,y:final.y,angle:0});
for(let i=0;i<300 && !combatant.dead;i++) G.step(combatant,{},1/60);
assert(combatant.dead);
const respawn=G.create(G.snapshot(combatant));
assert.equal(respawn.hp,0);
assert.equal(respawn.player.x,W.regions[4].entry[0]);
assert(E.nearby(respawn,()=>true));
console.log("Elemental hits, ammunition, weapon wear, enemy wounds and camp respawn passed.");
