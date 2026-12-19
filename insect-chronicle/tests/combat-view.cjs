const assert = require("node:assert/strict");
const G = require("../dist/game.js");
const W = require("../dist/world.js");

global.window = {InsectWorld:W, InsectGame:G};
require("../dist/monsters.js");
const noPaint = {beginPath(){},lineTo(){},moveTo(){},closePath(){},fill(){},stroke(){}};
const tick = (g,count) => {for(let i=0;i<count;i++) G.step(g,{},1/60);};
const g = G.create({seed:72,equipped:{ranged:"bow-1-1"}});
const actors=g.enemies.filter(e=>e.member===0);
for(const actor of actors) {
  g.enemies=[actor];
  const distance=actor.final?1.48:actor.boss?1.04:.65;
  for(const third of [false,true]) for(const ratio of [.4,.55,1.23]) {
    g.thirdPerson=third;
    g.framing=null;
    G.selectWeapon(g,"weapon");
    Object.assign(actor,{x:30,y:150,engaged:true,ready:1e5,attack:null,facing:Math.PI});
    Object.assign(g.player,{x:30-distance,y:150,pitch:0,angle:0,viewRatio:ratio,viewHeight:500});
    tick(g,40);
    assert.equal(G.target(g,true),actor,actor.name+" melee");
    const p=G.camera.pose(g,500,ratio);
    assert(W.free(p.x,p.y,.13));
    assert.equal(g.player.angle,0);
    assert.equal(g.player.pitch,0);
    G.selectWeapon(g,"ranged");
    assert.equal(G.target(g,true),actor,actor.name+" bow");
    const ray=G.aimRay(g);
    assert(Math.abs(ray.at.y-actor.y)<.001);
    assert(Math.abs(ray.at.z-(p.eye+p.slope*(ray.at.x-p.x)))<.001);
    if(!actor.boss) continue;
    // Check real mesh vertices throughout the attack, including fully
    // raised wings, claws and the curled tail. Coordinates are normalized.
    const points=[];
    const project=(x,y,z)=>{
      const d=x-p.x, scale=1/(2*p.fov*d);
      const sx=.5+(y-p.y)*scale,sy=p.horizon/500+(p.eye-z)*scale/ratio;
      points.push([sx,sy]);
      return {x:sx*500/ratio,y:sy*500,d};
    };
    actor.attack={burst:g.time+.57,impact:g.time+.71,end:g.time+.93,windup:.57};
    for(let i=0;i<=18;i++) {
      const time=g.time+i*.05;
      window.InsectMeshes.draw(noPaint,project,actor,{time,size:G.enemyScale(actor),
        viewAngle:0,distance:actor.x-p.x,base:0,flight:G.flightHeight(actor,time)});
    }
    assert(points.length>100);
    const outside=points.filter(([x,y])=>x<.01||x>.99||y<.01||y>.99);
    assert.equal(outside.length,0,actor.name+" outside frame "+third+" "+ratio);
  }
}
g.enemies=[actors[13]];
g.framing=null;
Object.assign(g.player,{x:1.25,y:W.arenas[4].y+10,angle:0});
Object.assign(g.enemies[0],{x:g.player.x+1.5,y:g.player.y,attack:null});
tick(g,32);
const bank=G.camera.pose(g,500,.55);
assert(bank.back<.2 && bank.fov>G.camera.fov && W.free(bank.x,bank.y,.13));
g.player.angle=Math.PI;
tick(g,55);
assert.equal(g.framing,null);
console.log("Both cameras, three aspect ratios, all boss meshes, bow convergence and riverbank fallback passed.");
