const assert = require("node:assert/strict");
const W = require("../dist/world.js");
const G = require("../dist/game.js");

const reference = G.create({seed:92});
const reader = G.create(G.snapshot(reference));
assert.deepEqual(reader.chests,reference.chests);
assert(W.rises.length>5);
assert(W.mushrooms.every(({x,y})=>W.free(x,y,.2)));
assert.equal(W.bridges.length,12);

const {width,height} = W;
const walkable = W.surfaces.reduce((count,kind)=>count+Number(kind!==W.surface.water),0);
const camp = W.regions[0].entry;
const queue = [Math.floor(camp[1])*width+Math.floor(camp[0])];
const visited = new Set(queue);
for (let i=0;i<queue.length;i++) {
  const index=queue[i];
  const x=index%width,y=Math.floor(index/width);
  for (const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]]) {
    const col=x+dx,row=y+dy,next=row*width+col;
    if (visited.has(next) || W.tile(col,row)) continue;
    visited.add(next);
    queue.push(next);
  }
}
assert(visited.size>width*height*.92);
assert.equal(visited.size,walkable,"isolated spots on the map");
assert(W.rises.every(hill=>W.elevation(hill.x,hill.y)>1.5));

const walker = G.create({seed:92});
walker.enemies=[];
for (const bridge of W.bridges) {
  const {alongX,start,end,crossing} = bridge;
  const xy = u=>alongX ? {x:u,y:crossing} : {x:crossing,y:u};
  Object.assign(walker.player,xy(start-1.2),{angle:alongX?0:Math.PI/2});
  assert.notEqual(W.surfaceAt(walker.player.x,walker.player.y),W.surface.water);
  for (let i=0;i<18;i++) G.step(walker,{forward:1},.035);
  assert.equal(W.surfaceAt(walker.player.x,walker.player.y),W.surface.bridge);
  for(let i=0;i<116;i++) G.step(walker,{forward:1},.035);
  assert(G.distance(walker.player,xy(start-1.2))>end-start+2);
  assert.notEqual(W.surfaceAt(walker.player.x,walker.player.y),W.surface.water);
}

const hill=W.rises.at(-1);
Object.assign(walker.player,{x:hill.x-hill.radius,y:hill.y,angle:0,pitch:0});
let climbed=false;
for(let i=0;i<92;i++) {
  G.step(walker,{forward:1},.035);
  climbed ||= walker.climbing;
}
assert(climbed);
assert(W.elevation(walker.player.x,walker.player.y)>hill.peak*.8);

function follow(from,to){
  const route=W.route(from,to,0);
  assert(route.length);
  assert(G.distance(route.at(-1),to)<.01);
  let last=from;
  for (const p of route) {
    assert(W.sight(last.x,last.y,p.x,p.y,0,.2));
    last=p;
  }
}
for(const boss of reference.enemies.filter(e=>e.boss)) {
  for (const region of W.regions) {
    const [x,y]=region.entry;
    follow({x,y},boss);
  }
}
follow({x:121,y:89},{x:143,y:89}); // Drive navigation through a bridge, away from the direct line.
assert(!W.sight(121,89,143,89,0,.2));
assert(W.sight(121,89,143,89,0)); // Water is transparent to arrows and line of sight.
Object.assign(walker.player,{x:122,y:89,angle:0,pitch:0});
for(let i=0;i<100;i++) G.step(walker,{forward:1},.03);
assert(walker.player.x<133 && W.free(walker.player.x,walker.player.y,.2));

const migrated = G.create({mapVersion:5,mode:"open",pose:{x:129,y:89,angle:0,pitch:0},
  seed:15,opened:[2],loot:[{id:"potion-0-0",x:129,y:89}],harvested:[W.mushrooms[0].mushroom]});
assert(W.free(migrated.player.x,migrated.player.y,.2));
assert.equal(migrated.loot.length,1);
assert.equal(migrated.opened[0],2);
assert(migrated.harvested.has(W.mushrooms[0].mushroom));
console.log("Open terrain, every bridge, hill elevations, routes and save migration passed.");
