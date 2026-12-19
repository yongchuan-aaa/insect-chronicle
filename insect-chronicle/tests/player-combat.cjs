const assert = require("node:assert/strict");
const Equipment = require("../dist/equipment.js");
const Game = require("../dist/game.js");
const World = require("../dist/world.js");

const tick=(game,seconds,input={})=>{
  for(let i=0;i<Math.ceil(seconds/.02);i++) Game.step(game,input,.02);
};
const fresh=Game.create({seed:22});
assert.deepEqual(fresh.equipped,Equipment.starter);
assert(fresh.arrows>0);
assert(fresh.skillReady.every(ready=>ready===0));
assert.equal(World.mushrooms.length,32);
assert(World.mushrooms.every(mushroom=>!World.districtAt(mushroom.x,mushroom.y).stage));
const shield=Equipment.starter.shield;
function tryHit(angle,block,condition) {
  const game=Game.create({seed:22,condition});
  game.enemies=[];
  const {x,y}=game.player;
  game.bolts.push({x:x-Math.cos(angle)*.6,y:y-Math.sin(angle)*.6,z:.5,slope:0,angle,speed:5,damage:50,lifetime:1});
  tick(game,.16,{block});
  return game;
}
const front=tryHit(Math.PI,true);
assert.equal(front.maxHp-front.hp,27);
assert(front.events.some(event=>event.type==="block"));
assert(Equipment.durability(Equipment.item(shield),front.condition)<100);
const rear=tryHit(0,true);
assert.equal(rear.maxHp-rear.hp,50);
assert.equal(rear.condition[shield],undefined);
assert.equal(tryHit(Math.PI,false).condition[shield],undefined);
assert.equal(tryHit(Math.PI,true,{[shield]:1}).blockPercent,0);

const legacy=Game.create({mode:"open",mapVersion:6,seed:22,hp:92,
  equipped:{armor:"relic-1",weapon:"6-0"},bag:["0-1"],defeated:["0-0","0-1","0-2","2-0"]});
assert.equal(legacy.equipped.shield,"relic-1");
assert.equal(legacy.equipped.weapon,"6-0");
assert.equal(legacy.hp,92);
assert.equal(legacy.cleared,1);
assert(legacy.enemies.some(enemy=>enemy.id==="0-0"));
assert.equal(Game.create(Game.snapshot(legacy)).equipped.shield,"relic-1");
const changed=Game.create(Game.snapshot(legacy));
Equipment.unequip(changed,"shield");
assert.equal(Game.create(Game.snapshot(changed)).equipped.shield,undefined);

function targets(game,positions) {
  const [x,y]=World.regions[0].entry;
  Object.assign(game.player,{x,y,angle:0,pitch:0});
  game.enemies=game.enemies.slice(0,positions.length);
  for(const [i,[dx,dy]] of positions.entries()) {
    Object.assign(game.enemies[i],{x:x+dx,y:y+dy,hp:150,maxHp:150,ready:10000,engaged:true,attack:null});
  }
  return game.enemies.slice();
}
for(let i=0;i<3;i++){
  const game=Game.create({seed:49});
  const [front,rear,far]=targets(game,[[2.3,.2],[-2.1,0],[7.5,0]]);
  Game.step(game,{skill:i},.02);
  assert(game.skillReady[i]>0);
  tick(game,.5);
  assert(front.hp<150,Game.playerSkills[i].name);
  assert.equal(rear.hp<150,i!==0);
  assert.equal(far.hp,150);
  assert(game.skillEffects.some(effect=>effect.index===i));
  assert(game.events.some(event=>event.type==="skill"));
  const replay=Game.create(Game.snapshot(game));
  assert(replay.skillReady[i]>0);
  const attackBefore=game.slash;
  tick(game,.12,{skill:i});
  assert.equal(game.slash,attackBefore);
}
const axe=Game.create({seed:11,equipped:{weapon:"6-0"}});
const victims=targets(axe,[[1.4,.5],[1.4,-.5],[1.51,.12]]);
assert.equal(Game.meleeForm(axe).hits,3);
Game.step(axe,{attack:1},.02);
tick(axe,.26);
assert(victims.every(enemy=>enemy.hp<150));
const spear=Game.create({equipped:{weapon:"3-0"}});
const [distant]=targets(spear,[[2.2,0]]);
assert.equal(Game.target(spear,true),distant);
assert(Game.meleeForm(spear).reach>Equipment.meleeForms.stick.reach);

const hunting=Game.create({seed:42});
const victim=hunting.enemies[0];
Object.assign(hunting.player,{x:victim.x-1,y:victim.y,angle:0});
victim.hp=1;
Game.step(hunting,{attack:1},.02);
tick(hunting,.16);
assert(hunting.respawns.has(victim.id));
assert.equal(hunting.cleared,0);
assert(!Game.completed(hunting,victim.stage));
const reloaded=Game.create(Game.snapshot(hunting));
assert(!reloaded.enemies.some(enemy=>enemy.id===victim.id));
assert(reloaded.respawns.has(victim.id));
for (const e of hunting.enemies) Object.assign(e,{ready:10000,engaged:true});
tick(hunting,33);
assert(hunting.enemies.some(e=>e.id===victim.id && e.hp===e.maxHp));
assert.equal(hunting.cleared,0);
console.log("Starter kit, directional shield, old saves, 3 skills and small enemy respawns passed.");
