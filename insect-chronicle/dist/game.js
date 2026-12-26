(() => {
  const stages = [
    { name: "蚕", sprite: 0, region: "蜜露林", hp: 38, atk: 8, x: 10, y: 73, copy: "潜伏在嫩叶间的小家伙。靠近它练习挥剑，留意地上的红色预警。" },
    { name: "甲虫", sprite: 1, region: "蜜露林", hp: 64, atk: 12, x: 16, y: 58, copy: "厚实的蓝甲抵住冲击，头顶的双钳却藏不住它蓄势的动作。" },
    { name: "蜂王", sprite: 9, region: "蜜露林", hp: 155, atk: 24, x: 25, y: 45, copy: "蜜露林的守卫。振翅飞起时，留意它紧随而来的俯冲。", boss: "俯冲连刺" },
    { name: "瓢虫", sprite: 2, region: "根须地堡", hp: 108, atk: 19, x: 30, y: 62, copy: "鲜红的背甲在苔藓间格外显眼。看准它收起翅膀的时机。" },
    { name: "蟑螂", sprite: 3, region: "根须地堡", hp: 129, atk: 23, x: 37, y: 73, copy: "它在树根间横冲直撞，看见地上的红色长条时，赶快侧身闪开。" },
    { name: "蚁王", sprite: 10, region: "根须地堡", hp: 300, atk: 39, x: 45, y: 61, copy: "地堡深处的蚁群领主。它的巨颚会在一阵短暂蓄势后夹下。", boss: "巨颚夹击" },
    { name: "鼻涕虫", sprite: 4, region: "芦叶泽", hp: 181, atk: 29, x: 50, y: 46, copy: "拖着一道紫色黏液穿过溪岸。它会突然伸长身体猛扑。" },
    { name: "蜗牛", sprite: 5, region: "芦叶泽", hp: 211, atk: 32, x: 55, y: 61, copy: "背着坚硬的螺旋壳。小心它缩进壳里之后的翻滚。" },
    { name: "螳螂王", sprite: 11, region: "芦叶泽", hp: 490, atk: 56, x: 62, y: 72, copy: "静立在泽地的猎手。抬起两把叶刃时，准备迎接连续斩击。", boss: "双镰连斩" },
    { name: "蚊子", sprite: 6, region: "蛛网幽谷", hp: 275, atk: 40, x: 66, y: 54, copy: "暗处的嗡鸣暴露了它的位置。它会用口器发动突刺。" },
    { name: "蜈蚣", sprite: 7, region: "蛛网幽谷", hp: 304, atk: 44, x: 71, y: 39, copy: "翻过潮湿石墙的多足猎手，蜷起身体正是冲刺的前兆。" },
    { name: "蚂蝗", sprite: 8, region: "蛛网幽谷", hp: 334, atk: 48, x: 77, y: 53, copy: "藏在沼水下等待猎物。强攻命中时会吸取生命。" },
    { name: "蜘蛛王", sprite: 12, region: "蛛网幽谷", hp: 740, atk: 76, x: 83, y: 69, copy: "从巨网中央俯视谷地。蛛丝突然绷紧时，下一击格外凶猛。", boss: "蛛网伏击" },
    { name: "蝎子王", sprite: 13, region: "蝎王巢穴", hp: 1100, atk: 102, x: 92, y: 46, copy: "幽林的最终首领。生命降到一半后，它的毒尾会更频繁地落下。", boss: "毒尾穿刺", final: true },
  ];

  const world = typeof module !== "undefined" ? require("./world.js") : window.InsectWorld;
  const equipment = typeof module !== "undefined" ? require("./equipment.js") : window.InsectEquipment;
  const camera = {
    eye: .69,
    fov: .73,
    horizon(game, height) {
      const bob = Math.sin(game.stride) * game.walking * 3.1;
      const dodge = Math.max(0, game.dodge - game.time) * 20;
      return Math.round(height * ((game.thirdPerson ? .35 : .46) + game.player.pitch) + bob - dodge + game.recoil * 3.5);
    },
    pose(game, height, ratio) {
      const {player} = game;
      const dx = Math.cos(player.angle), dy = Math.sin(player.angle);
      if (game.frontView && game.thirdPerson) {
        let front = 0;
        for (let step=1; step<=20; step++) {
          const d = step * .1;
          if (!world.free(player.x+dx*d,player.y+dy*d,.13,game.cleared)) break;
          front = d;
        }
        const x = player.x + dx*front, y = player.y + dy*front;
        const base = world.elevation(player.x,player.y);
        const eye = Math.max(world.elevation(x,y)+.22, base + .78);
        const horizon = Math.round(height * .47);
        const slope = (horizon/height-.5)*ratio*2*this.fov;
        return {x,y,angle:angleDelta(player.angle+Math.PI,0),eye,back:front,slope,horizon,
          fov:this.fov*.82,aimHeight:eye+slope*front,combat:0};
      }
      const frame = game.framing;
      const mix = frame?.blend || 0;
      const natural = game.thirdPerson ? Math.min(7,Math.max(2.8,2.35/ratio)) : 0;
      const needed = mix ? frame.depth*Math.max(1,Math.min(1.6,.53/ratio)) - frame.range : 0;
      const boom = natural + Math.max(0,needed-natural)*mix;
      let back = 0;
      // Stop before the camera would cross a corner. Use a wider lens
      // for any portion of the pullback blocked by the wall.
      for (let step=1; step<=Math.ceil(boom*10); step++) {
        const d = Math.min(boom,step*.1);
        if (!world.free(player.x-dx*d,player.y-dy*d,.13,game.cleared)) break;
        back = d;
      }
      const x = player.x-dx*back, y = player.y-dy*back;
      const base = world.elevation(player.x,player.y);
      const minEye = world.elevation(x,y)+.18;
      const horizon = this.horizon(game,height);
      const slope = (horizon/height-.5)*ratio*2*this.fov;
      const lift = game.thirdPerson ? .53*Math.min(1,back/2) : 0;
      const idleEye = Math.max(minEye,base+this.eye+lift-slope*back);
      if (!mix) return {x,y,angle:player.angle,eye:idleEye,back,slope,horizon,
        fov:this.fov,aimHeight:idleEye+slope*back,combat:0};

      const reach = Math.max(.35,back+frame.range);
      const fov = this.fov * (1 + Math.min(.88,Math.max(0,needed-back)/reach)*mix);
      const combatEye = Math.max(minEye,base+this.eye+Math.min(1,back/2)*(game.thirdPerson?1.24:.37));
      const eye = idleEye+(combatEye-idleEye)*mix;
      const level = (frame.level-eye)/(reach*ratio*2*fov);
      const aim = .5 + level + player.pitch*(isBow(game)?1:.72);
      const framed = horizon + (aim*height-horizon)*mix;
      const tilt = (framed/height-.5)*ratio*2*fov;
      return {x,y,angle:player.angle,eye,back,slope:tilt,horizon:framed,
        aimHeight:eye+tilt*back,fov,combat:mix};
    },
  };

  // Frame only visible opponents in front, without changing yaw, pitch or
  // attack range. Hold the composition briefly to show the fall on a kill.
  function frameCombat(game,dt) {
    const {player,time} = game;
    const dx=Math.cos(player.angle),dy=Math.sin(player.angle);
    let subject,range,depth,score=Infinity;
    for (const e of game.enemies) {
      const x=e.x-player.x,y=e.y-player.y;
      const ahead=x*dx+y*dy, side=Math.abs(y*dx-x*dy);
      const size=e.final?4.75:e.boss?(e.flying?3.94:3.35):e.flying?2.68:2.15;
      if (ahead<.08 || ahead>size+1.1 || side>ahead*.77+.06) continue;
      const priority=side*2+ahead*.35-(e.boss ? .72 : 0)-(game.framing?.id===e.id ? .35 : 0);
      if (priority>=score || !world.sight(player.x,player.y,e.x,e.y,game.cleared)) continue;
      subject=e;
      score=priority;
      range=ahead;
      depth=size;
    }
    const frame=game.framing;
    if (!subject) {
      if (!frame) return;
      const fallen=game.corpses.find(body=>body.id===frame.id);
      if (fallen && time-fallen.fall<.64) {
        frame.level+=(world.elevation(fallen.x,fallen.y)+.23-frame.level)*(1-Math.exp(-dt*5));
        return;
      }
      frame.blend*=Math.exp(-dt*7);
      if (frame.blend<.01) game.framing=null;
      return;
    }
    const level=world.elevation(subject.x,subject.y)+(subject.flying ? .53 : 0)+
      bodyHeights[subject.sprite]*enemyScale(subject)*.54;
    const blend=ease((depth+1.1-range)/1.35);
    const next = game.framing ??= {blend:0,depth,range,level};
    next.id=subject.id;
    const smooth=1-Math.exp(-dt*13);
    next.level+=(level-next.level)*smooth;
    next.depth+=(depth-next.depth)*smooth;
    next.range+=(range-next.range)*(1-Math.exp(-dt*26));
    next.blend+=(blend-next.blend)*smooth;
  }

  const enemyMoveRate = 1.12;
  const turnMultiplier = 3;
  const bodyHeights = [.41,.37,.55,.34,.47,.68,.42,.25,.27,.46,.58,.78,.52,.92];
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const angleTo = (from, to) => Math.atan2(to.y - from.y, to.x - from.x);
  const angleDelta = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  const countFor = index => !stages[index] ? 0 : stages[index].boss ? (stages[index].final ? 4 : 3) : index < 6 ? 3 : index < 9 ? 4 : 5;
  const guardNames = ["蜂卫","蚁卫","幼螳卫","蛛卫","毒尾蝎卫"];
  const bossSight = e => e.final ? 23 : 21;
  const bossRange = e => e.final ? 20.5 : 18.5;
  const moves = [
    { lane: true, reach: 3.6, width: .64, windup: .70 },
    { lane: false, reach: 2.55, windup: .74 },
    { lane: true, reach: 3.6, width: .84, windup: .59 },
    { lane: false, reach: 3.1, windup: .71 },
    { lane: false, reach: 3.35, windup: .67 },
  ];

  const skills = [
    ["丝线弹","#f2ebba",4.0,1,.63,true], ["弹射甲片","#99c0ec",5.1,1,.68], ["红斑散射","#f89163",4.7,3,.68],
    ["酸液喷溅","#c3e878",4.4,1,.71], ["黏液泡","#b58ce5",3.9,2,.74,true],
    ["壳碎冲击","#ecd095",4.7,2,.76], ["飞针","#e9aca3",6.1,1,.59],
    ["毒牙飞刺","#e99e66",5.6,3,.64], ["吸血弹","#f190a4",4.7,2,.72],
    ["蜂刺齐射","#ffcf77",5.7,3,.63], ["巨颚震波","#f28b63",4.9,3,.79],
    ["双刃风切","#cbe986",5.8,2,.62], ["蛛网飞弹","#c7a3f5",4.8,3,.71,true],
    ["尾针毒雨","#ffa576",6.1,4,.61,true],
  ].map(([name,color,speed,count,windup,slow]) => ({name,color,speed,count,windup,slow:Boolean(slow)}));

  const playerSkills = [
    {name:"裂风斩", color:"#8ee9ff", cooldown:6, range:5.2, arc:.53, multiplier:1.95, windup:.16,
      detail:"向前扫出一道剑气，可命中多个敌人"},
    {name:"震地波", color:"#e0ff91", cooldown:11, range:3.7, arc:Math.PI, multiplier:1.45, windup:.25,
      detail:"震退周围敌人，打断小怪出招"},
    {name:"星落", color:"#ffbe72", cooldown:30, range:6.2, arc:Math.PI, multiplier:3.55, windup:.44,
      detail:"以自身为中心召下落星，对附近敌人造成高额伤害"},
  ];
  const respawnDelay=32;
  const startingCoins = 100000;
  const raidTarget = 100000;
  const raidDuration = 480;
  const fogStep = 2;
  const fogWidth = Math.ceil(world.width / fogStep);
  const fogHeight = Math.ceil(world.height / fogStep);

  function isInLobby(game) {
    return distance(game.player, world.lobby) <= world.lobby.radius;
  }

  function revealFog(game, x, y, radius = 13) {
    const cx = x / fogStep, cy = y / fogStep, r = radius / fogStep;
    const r2 = r * r;
    const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(fogWidth - 1, Math.ceil(cx + r));
    const y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(fogHeight - 1, Math.ceil(cy + r));
    let changed = false;
    for (let fy = y0; fy <= y1; fy++) {
      const dy = fy - cy;
      for (let fx = x0; fx <= x1; fx++) {
        const dx = fx - cx;
        if (dx * dx + dy * dy <= r2) {
          const idx = fy * fogWidth + fx;
          if (!game.fog[idx]) {
            game.fog[idx] = 1;
            changed = true;
          }
        }
      }
    }
    if (changed) game.fogVersion = (game.fogVersion || 0) + 1;
    return changed;
  }

  function isExplored(game, x, y) {
    const fx = Math.max(0, Math.min(fogWidth - 1, Math.floor(x / fogStep)));
    const fy = Math.max(0, Math.min(fogHeight - 1, Math.floor(y / fogStep)));
    return Boolean(game.fog?.[fy * fogWidth + fx]);
  }

  function encodeFog(fog) {
    let hex = "";
    for (let i = 0; i < fog.length; i += 4) {
      const nib = (fog[i] ? 1 : 0) | (fog[i+1] ? 2 : 0) | (fog[i+2] ? 4 : 0) | (fog[i+3] ? 8 : 0);
      hex += nib.toString(16);
    }
    return hex;
  }

  function decodeFog(hex) {
    const fog = new Uint8Array(fogWidth * fogHeight);
    if (typeof hex !== "string") return fog;
    for (let i = 0; i < hex.length && i * 4 < fog.length; i++) {
      const nib = parseInt(hex[i], 16) || 0;
      for (let b = 0; b < 4 && i * 4 + b < fog.length; b++) {
        if (nib & (1 << b)) fog[i * 4 + b] = 1;
      }
    }
    return fog;
  }

  function totalTreasureValue(game) {
    return equipment.heldTreasureValue(game) + (game.soldValue || 0);
  }

  function checkRaidGoal(game) {
    if (game.raidWon || game.raidFailed || game.dead) return false;
    const total = totalTreasureValue(game);
    if (total >= game.raidTarget && game.raidRemaining > 0) {
      game.raidWon = true;
      game.events.push({ type: "raidVictory", total });
      return true;
    }
    return false;
  }

  function canBuy(game) {
    return isInLobby(game) && !game.dead && !game.raidFailed;
  }

  function canSell(game) {
    return isInLobby(game) && !game.dead && !game.raidFailed;
  }

  function buyShopItem(game, shopId) {
    if (!isInLobby(game)) return { ok: false, reason: "not_in_lobby" };
    if (game.dead || game.raidFailed) return { ok: false, reason: "ended" };
    const entry = equipment.shopById[shopId];
    if (!entry) return { ok: false, reason: "missing" };
    if (game.coins < entry.price) return { ok: false, reason: "no_coins" };
    if (entry.kind === "ammo") {
      const space = equipment.quiver - game.arrows;
      if (space <= 0) return { ok: false, reason: "quiver_full" };
      const added = Math.min(space, entry.amount);
      game.coins -= entry.price;
      game.arrows += added;
      if (entry.element) {
        game.stock ??= equipment.restoreAmmo(game.arrows);
        game.stock[entry.element] = (game.stock[entry.element] || 0) + added;
      }
      equipment.selectArrow(game);
      return { ok: true, id: shopId, item: equipment.item(shopId), added };
    }
    const instanceId = entry.consumable ? `${shopId}#${++game.buySeq}` : shopId;
    if (!entry.consumable && (game.bag.includes(instanceId) || Object.values(game.equipped).includes(instanceId))) {
      return { ok: false, reason: "owned" };
    }
    const data = equipment.item(instanceId);
    if (!equipment.hasRoom(game, data)) return { ok: false, reason: "bag_full", section: equipment.section(data).label };
    game.coins -= entry.price;
    game.bag.push(instanceId);
    if (data.slot) {
      equipment.equip(game, instanceId);
      if (data.slot === "weapon" || data.slot === "ranged") selectWeapon(game, data.slot);
      stats(game);
    }
    return { ok: true, id: instanceId, item: data };
  }

  function sellTreasure(game, id) {
    if (!canSell(game)) return { ok: false, reason: "not_in_lobby" };
    const index = game.bag.indexOf(id);
    if (index < 0) return { ok: false, reason: "missing" };
    const data = equipment.item(id);
    if (!equipment.isTreasure(data)) return { ok: false, reason: "not_treasure" };
    game.bag.splice(index, 1);
    game.coins += data.value;
    game.soldValue += data.value;
    checkRaidGoal(game);
    return { ok: true, item: data, earned: data.value };
  }

  function sellAllTreasures(game) {
    if (!canSell(game)) return { ok: false, reason: "not_in_lobby", count: 0, earned: 0 };
    let count = 0, earned = 0;
    const kept = [];
    for (const id of game.bag) {
      const data = equipment.item(id);
      if (equipment.isTreasure(data)) {
        count++;
        earned += data.value;
      } else {
        kept.push(id);
      }
    }
    if (!count) return { ok: false, reason: "none", count: 0, earned: 0 };
    game.bag = kept;
    game.coins += earned;
    game.soldValue += earned;
    checkRaidGoal(game);
    return { ok: true, count, earned };
  }

  function returnToLobby(game) {
    if (game.dead || !game.hp) return false;
    const [x, y, angle] = world.regions[0].entry;
    Object.assign(game.player, { x, y, angle, pitch: 0, turnRate: 0, tiltRate: 0 });
    Object.assign(game, { walking: 0, climbing: false, dodge: 0, slash: null, recoil: 0, shake: 0, framing: null, guarding: false, shieldRaise: 0, frontView: false });
    game.projectiles.length = game.bolts.length = game.hazards.length = game.skillEffects.length = 0;
    for (const enemy of game.enemies) {
      enemy.attack = null;
      enemy.engaged = false;
      enemy.nav = null;
      enemy.navUntil = 0;
    }
    revealFog(game, x, y, 13);
    return true;
  }

  function stats(game, recover = false) {
    const bonus = key => effectiveGear(game,key)?.amount ?? 0;
    if (game.activeWeapon === "ranged" && !effectiveGear(game,"ranged")) game.activeWeapon = "weapon";
    game.maxHp = 132 + game.cleared * 34 + bonus("charm");
    game.power = 19 + game.cleared * 12 + bonus(game.activeWeapon);
    game.blockPercent = bonus("shield");
    game.hp = recover ? game.maxHp : Math.max(0, Math.min(game.maxHp, game.hp));
  }

  function effectiveGear(game, slot) {
    const item = equipment.item(game.equipped[slot]);
    return equipment.usable(item,game.condition) ? item : null;
  }

  function wearGear(game, slot, cost) {
    const id = game.equipped[slot];
    if (!equipment.wear(game,id,cost)) return false;
    game.events.push({type:"break",name:equipment.item(id).name});
    return true;
  }

  function repairGear(game) {
    if (!world.regions.some(room => distance(game.player,{x:room.entry[0],y:room.entry[1]}) < 3)) return null;
    let count = 0;
    for (const id of [...game.bag,...Object.values(game.equipped)]) {
      if (game.condition[id] === undefined) continue;
      delete game.condition[id];
      count++;
    }
    stats(game);
    if (count && game.slash?.skill===undefined) game.slash = null;
    return count;
  }

  function spawnGroup(game,index,homes) {
    const stage = stages[index];
    const [x, y] = world.spots[index];
    const zone = world.districtFor(index);
    const spots = stage.boss ? [{x,y},...Array.from({length:countFor(index)-1},(_,i)=>{
      const angle = i * Math.PI*2/(countFor(index)-1) + .63;
      return {x:x+Math.cos(angle)*5,y:y+Math.sin(angle)*5};
    })] : world.spread(index,countFor(index),game.seed,homes.get(zone));
    // Reserve the homes of defeated enemies too, so reloading never
    // reshuffles neighbouring groups in a shared district.
    homes.set(zone,[...(homes.get(zone) ?? []),...spots]);
    for (let i = 0; i < countFor(index); i++) {

      const point = spots[i] || {x,y};
      const minion = Boolean(stage.boss && i > 0);
      const hp = minion ? Math.max(22,Math.round(stage.hp*.24)) : stage.boss ? stage.hp :
        Math.max(22,Math.round(stage.hp*(i === 0 ? .8 : .59+(i%2)*.11)));
      const template = {
        ...stage, ...point, stage:index, id:`${index}-${i}`,member:i,zone,minion,
        ...(minion ? {name:guardNames[zone.biome],boss:null,final:false} : {}),
        size:minion ? .60 : stage.boss ? 1 : i === 0 ? .92 : .78+i%3*.072,
        hp,maxHp:hp,atk:stage.boss && !minion ? stage.atk : Math.max(5,Math.round(stage.atk*(minion ? .31 : .64))),
        homeX: point.x, homeY: point.y, engaged: false, attack: null, ready: 0, cycle: 0,
        hurtUntil: 0, stride: i * 1.6, facing: i * 2.4, nav: null, navUntil: 0,
        nextShot:0,nextSpecial:0,patrol:null,patrolAt:0,roamStep:0,
        flying: [6,9].includes(stage.sprite), skill: skills[stage.sprite],
      };
      game.spawns.set(template.id,template);
      if (!game.defeated.has(template.id) && !game.respawns.has(template.id)) game.enemies.push({...template});
    }
  }

  function completed(game,index) {
    return !!stages[index]?.boss && game.defeated.has(index+"-0");
  }

  function updateRespawns(game) {
    for (const [id,time] of game.respawns) {
      if (game.time<time) continue;
      const enemy=game.spawns.get(id);
      let arrival=enemy;
      // Use another point in the same territory when the player is near home.
      if (distance(game.player,enemy)<8) {
        arrival=null;
        for(let i=0;i<12;i++){
          const angle=game.player.angle+Math.PI+i*Math.PI/6;
          const x=enemy.homeX+Math.cos(angle)*11, y=enemy.homeY+Math.sin(angle)*11;
          if (distance(game.player,{x,y})<8 || !world.inside(enemy.zone,x,y,.5) ||
              !world.free(x,y,.5) || game.enemies.some(other=>distance(other,{x,y})<2.2)) continue;
          arrival={x,y};
          break;
        }
      }
      if (!arrival) continue;
      game.respawns.delete(id);
      game.enemies.push({...enemy,x:arrival.x,y:arrival.y,homeX:arrival.x,homeY:arrival.y,ready:game.time+.7});
      game.events.push({type:"respawn"});
    }
  }

  function create(source = 0) {
    const snapshot = Number.isInteger(source) ? { cleared: source } : source || {};
    const legacy = snapshot.mode !== "open" && snapshot.mode !== "raid";
    const prior = Number.isInteger(snapshot.cleared) ? Math.min(stages.length, Math.max(0, snapshot.cleared)) : 0;
    const saved = new Set(Array.isArray(snapshot.defeated) ? snapshot.defeated : []);
    const defeated = new Set();
    for (let i=0;i<stages.length;i++) {
      if (!stages[i].boss) continue;
      for (let j=0;j<countFor(i);j++) {
        const id = i+"-"+j;
        if (legacy ? i<prior || i===prior && saved.has(j) : saved.has(id)) defeated.add(id);
      }
    }
    for (const room of world.arenas) {
      if (defeated.has(room.stage+"-0")) continue;
      for (let member=1;member<countFor(room.stage);member++) defeated.delete(room.stage+"-"+member);
    }
    const cleared = stages.filter((_,i)=>completed({defeated},i)).length;
    const camp = !legacy && Number.isInteger(snapshot.camp) && world.regions[snapshot.camp] ? snapshot.camp : world.groupFor(prior);
    const [x, y, angle] = world.regions[camp].entry;
    const savedItems = snapshot.mapVersion === world.mapVersion ? snapshot : {
      ...snapshot, loot: Array.isArray(snapshot.loot) ? snapshot.loot.filter(entry =>
        Number.isFinite(entry?.x) && Number.isFinite(entry?.y)).map(entry => {
        const [gx, gy] = world.relocate(entry.x, entry.y, cleared, snapshot.mapVersion);
        return {...entry, x: gx, y: gy};
      }) : [],
    };
    const items = equipment.restore(savedItems, (gx, gy) => world.free(gx, gy, 0, cleared));
    const wasUsingBow = snapshot.activeWeapon === "ranged" ||
      snapshot.activeWeapon === undefined && equipment.item(snapshot.equipped?.weapon)?.kind === "bow";
    const respawns = new Map();
    for (const [id,remaining] of Object.entries(snapshot.respawns ?? {})) {
      const match=/^(\d{1,2})-([0-4])$/.exec(id);
      if (!match || !Number.isFinite(remaining)) continue;
      const index=Number(match[1]), member=Number(match[2]);
      if (member>=countFor(index) || stages[index].boss && (!member || defeated.has(index+"-0"))) continue;
      respawns.set(id,Math.max(0,Math.min(respawnDelay,remaining)));
    }
    const game = {
      cleared, defeated, spawns:new Map(), respawns, enemies:[], ...items, thirdPerson: snapshot.thirdPerson === true,
      activeWeapon: wasUsingBow && items.equipped.ranged ? "ranged" : "weapon",
      seed: Number.isInteger(snapshot.seed) ? snapshot.seed >>> 0 : Math.floor(Math.random() * 4294967296),
      arrows: Number.isInteger(snapshot.arrows) ? Math.min(equipment.quiver, Math.max(0, snapshot.arrows)) : 12,
      opened: !legacy && Array.isArray(snapshot.opened) ? [...new Set(snapshot.opened.filter(id => Number.isInteger(id) && id >= 0 && id < 9))] : [],
      arrowType:snapshot.arrowType,
      harvested: new Set(Array.isArray(snapshot.harvested) ? snapshot.harvested.filter(id => equipment.item(id)?.kind === "food") : []),
      condition: equipment.restoreCondition(snapshot.condition),
      coins: Number.isFinite(snapshot.coins) ? Math.max(0, Math.floor(snapshot.coins)) : startingCoins,
      soldValue: Number.isFinite(snapshot.soldValue) ? Math.max(0, Math.floor(snapshot.soldValue)) : 0,
      leftLobby: Boolean(snapshot.leftLobby),
      raidDuration,
      raidTarget,
      raidRemaining: Number.isFinite(snapshot.raidRemaining) ? Math.max(0, Math.min(raidDuration, snapshot.raidRemaining)) : raidDuration,
      raidWon: Boolean(snapshot.raidWon),
      raidFailed: Boolean(snapshot.raidFailed),
      buySeq: Number.isInteger(snapshot.buySeq) ? snapshot.buySeq : 0,
      fog: decodeFog(snapshot.fog),
      fogVersion: 1,
      player: { x, y, angle, pitch: 0, turnRate: 0, tiltRate: 0, viewRatio: .55, viewHeight: 340 },
      time: 0, hp: Number.isFinite(snapshot.hp) ? Math.floor(snapshot.hp) : 0,
      slash: null, attackReady: 0, dodge: 0, dodgeReady: 0, direction: angle,
      hurtUntil: 0, stride: 0, walking: 0, recoil: 0, shake: 0, corpses: [], impacts: [], projectiles: [], bolts: [], hazards: [], slowUntil: 0, immuneUntil: 0,
      climbing: false, boostUntil: Number.isFinite(snapshot.boostRemaining) ? Math.max(0, Math.min(equipment.stimulant.duration, snapshot.boostRemaining)) : 0,
      dead: false, events: [], guarding:false, shieldRaise:0, blockUntil:0,
      skillReady:playerSkills.map((skill,i)=>{
        const remaining=snapshot.skillRemaining?.[i];
        return Number.isFinite(remaining) ? Math.max(0,Math.min(remaining,skill.cooldown)) : 0;
      }),
      skillEffects:[],
    };
    game.stock = equipment.restoreAmmo(game.arrows,snapshot.stock);
    equipment.selectArrow(game);
    // Older saves can have multiple pieces of loot on exactly the same spot.
    if (game.loot.length > 1) {
      const restored = game.loot;
      game.loot = [];
      for (const entry of restored) game.loot.push({...entry, ...lootPosition(game, entry)});
    }
    stats(game, !Number.isFinite(snapshot.hp));
    game.chests = world.placeChests(game.seed);
    const homes = new Map();
    stages.forEach((_,i)=>spawnGroup(game,i,homes));
    if (!legacy && game.hp > 0) {
      const pose = snapshot.pose;
      if (pose && [pose.x,pose.y,pose.angle,pose.pitch].every(Number.isFinite)) {
        const ground = world.nearbyLand(pose.x,pose.y,.2);
        if (ground) Object.assign(game.player,{x:ground[0],y:ground[1],angle:pose.angle,pitch:Math.max(-.27,Math.min(.27,pose.pitch))});
      }
      for (const enemy of game.enemies) {
        const hp = snapshot.wounds?.[enemy.id];
        if (Number.isInteger(hp) && hp > 0 && hp < enemy.hp) enemy.hp = hp;
      }
    }
    if (game.hp === 0 && !game.bag.some(id => equipment.healing(equipment.item(id)))) {
      const id = `aid-${cleared}-0`;
      const existing = game.loot.find(entry => entry.id === id);
      if (existing) Object.assign(existing, lootPosition(game, {x, y}, existing));
      else addLoot(game, id, {x, y});
    }
    revealFog(game, game.player.x, game.player.y, 13);
    return game;
  }

  function snapshot(game) {
    const {x,y,angle,pitch} = game.player;
    return { mode:"raid",rules:2,pose:{x,y,angle,pitch},camp:world.districtAt(x,y).biome,
      wounds:Object.fromEntries(game.enemies.filter(e=>e.hp<e.maxHp).map(e=>[e.id,e.hp])),
      mapVersion:world.mapVersion,thirdPerson:game.thirdPerson,hp:game.hp,cleared:game.cleared,seed:game.seed,arrows:game.arrows,
      coins:game.coins,soldValue:game.soldValue,leftLobby:game.leftLobby,raidRemaining:game.raidRemaining,
      raidWon:game.raidWon,raidFailed:game.raidFailed,buySeq:game.buySeq,fog:encodeFog(game.fog),
      boostRemaining: game.hp > 0 ? Math.max(0, game.boostUntil - game.time) : 0,
      respawns:Object.fromEntries([...game.respawns].map(([id,time])=>[id,Math.max(0,time-game.time)])),
      skillRemaining:game.skillReady.map(ready=>Math.max(0,ready-game.time)),
      opened:game.opened.slice(),defeated:[...game.defeated],bag:game.bag.slice(),activeWeapon:game.activeWeapon,
      harvested:[...game.harvested],condition:{...game.condition},arrowType:game.arrowType,stock:{...game.stock},
      equipped: { ...game.equipped }, loot: game.loot.map(({id,x,y,amount}) => ({id,x,y,...(amount ? {amount} : {})})) };
  }

  function nearbyChest(game) {
    return game.chests.find(chest =>
      !game.opened.includes(chest.id) && distance(game.player, chest) < 1.6 &&
      world.sight(game.player.x, game.player.y, chest.x, chest.y, game.cleared));
  }

  function nearbyMushroom(game) {
    const {player,cleared,harvested} = game;
    return world.mushrooms.find(entry => !harvested.has(entry.mushroom) && distance(player,entry) < 1.55 &&
      world.sight(player.x,player.y,entry.x,entry.y,cleared));
  }

  function harvest(game, mushroom) {
    if (!mushroom || mushroom !== nearbyMushroom(game)) return null;
    const id = mushroom.mushroom;
    const entry = {id,x:mushroom.x,y:mushroom.y};
    game.loot.push(entry);
    const result = equipment.pickup(game,entry);
    if (result !== "picked") {
      game.loot.pop();
      return result;
    }
    game.harvested.add(id);
    return id;
  }

  function lootPosition(game, origin, ignored) {
    const {x, y} = origin;
    const fits = (gx, gy) => world.free(gx, gy, .2, game.cleared) &&
      world.sight(x, y, gx, gy, game.cleared) &&
      !game.loot.some(entry => entry !== ignored && Math.hypot(entry.x - gx, entry.y - gy) < .66);
    if (fits(x, y)) return {x, y};
    for (const radius of [.72, 1.22, 1.48]) {
      for (let i = 0; i < 8; i++) {
        const angle = game.player.angle + i * Math.PI / 4;
        const gx = x + Math.cos(angle) * radius, gy = y + Math.sin(angle) * radius;
        if (fits(gx, gy)) return {x:gx, y:gy};
      }
    }
    return {x, y};
  }

  function addLoot(game, id, origin, appearAt = 0) {
    const entry = {id, ...lootPosition(game, origin), ...(appearAt ? {appearAt} : {})};
    game.loot.push(entry);
    return entry;
  }

  function dropLoot(game, id) {
    return equipment.drop(game, id, lootPosition(game, game.player));
  }

  function openChest(game, chest) {
    if (!chest || chest !== nearbyChest(game)) return false;
    game.opened.push(chest.id);
    const angle = angleTo(chest, game.player);
    const x = chest.x + .66 * Math.cos(angle), y = chest.y + .66 * Math.sin(angle);
    const origin = world.free(x, y, .2, game.cleared) ? {x, y} : chest;
    return addLoot(game, equipment.chestTreasureId(chest, game.seed), origin);
  }

  function isBow(game) {
    return game.activeWeapon === "ranged" && Boolean(effectiveGear(game,"ranged"));
  }

  function currentWeapon(game) {
    return effectiveGear(game,game.activeWeapon);
  }

  function selectWeapon(game, slot) {
    if (slot !== "weapon" && (slot !== "ranged" || !effectiveGear(game,"ranged"))) return false;
    if (game.activeWeapon !== slot) {
      game.activeWeapon = slot;
      if (game.slash?.skill===undefined) game.slash = null;
      stats(game);
    }
    return true;
  }

  function bossTarget(game) {
    const biome = world.districtAt(game.player.x,game.player.y).biome;
    const bosses = game.enemies.filter(e=>e.boss);
    return bosses.find(e=>e.zone.biome===biome) ?? bosses[0] ?? null;
  }

  function travel(game, zone) {
    if (!world.districts.includes(zone) || game.dead || !game.hp) return false;
    const cx = zone.x+zone.w/2, cy = zone.y+zone.h/2;
    // Face the arena from outside aggro range. Try alternate approaches
    // when an enemy has moved over the preferred landing spot.
    const options = [];
    if (zone.entry) options.push(zone.entry);
    for (let i=0;i<16;i++) {
      const angle = i*Math.PI/8;
      const d = zone.stage === undefined ? 15 : 12;
      options.push([cx-d*Math.cos(angle),cy-d*Math.sin(angle),angle]);
    }
    const arrival = options.find(([x,y])=>world.free(x,y,.35) &&
      !game.enemies.some(e=>distance({x,y},e)<(e.boss ? 9.8 : 7)));
    if (!arrival) return false;
    const [x,y,angle] = arrival;
    Object.assign(game.player,{x,y,angle,pitch:0,turnRate:0,tiltRate:0});
    Object.assign(game,{walking:0,climbing:false,dodge:0,slash:null,recoil:0,shake:0,framing:null,guarding:false,shieldRaise:0});
    game.projectiles.length = game.bolts.length = game.hazards.length = game.skillEffects.length = 0;
    for (const enemy of game.enemies) {
      enemy.attack = null;
      enemy.engaged = false;
      enemy.nav = null;
      enemy.navUntil = 0;
    }
    return true;
  }

  function aimRay(game, pose = camera.pose(game, game.player.viewHeight, game.player.viewRatio), ranged = isBow(game)) {
    const { player } = game;
    const z = world.elevation(player.x, player.y) + camera.eye;
    if (!ranged && !pose.back && !pose.combat) return {x:player.x,y:player.y,angle:player.angle,slope:pose.slope,z};
    const dx = Math.cos(player.angle), dy = Math.sin(player.angle);
    let reach = 13.5;
    for (const enemy of game.enemies) {
      const x = enemy.x - player.x, y = enemy.y - player.y;
      const along = x * dx + y * dy;
      if (along <= 0 || along >= reach || Math.abs(y * dx - x * dy) > (enemy.boss ? .4 : .29)) continue;
      if (inHeight(enemy, game.time, pose.aimHeight + pose.slope * along, .13) &&
          world.sight(player.x, player.y, enemy.x, enemy.y, game.cleared)) reach = along;
    }
    for (let d = .1; d < reach; d += .1) {
      const x = player.x + dx * d, y = player.y + dy * d;
      if (pose.aimHeight + pose.slope * d < world.elevation(x, y) ||
          world.rockTile(Math.floor(x),Math.floor(y))) {
        reach = d;
        break;
      }
    }
    const at = {x:player.x + dx * reach, y:player.y + dy * reach, z:pose.aimHeight + pose.slope * reach};
    // The held bow is to the right of the eye. Converge on the point under the reticle.
    const side = ranged && reach > .4 ? .17 : 0;
    const canOffset = world.free(player.x - dy * side, player.y + dx * side,.03,game.cleared);
    const x = canOffset ? player.x - dy * side : player.x;
    const y = canOffset ? player.y + dx * side : player.y;
    const run = Math.hypot(at.x - x, at.y - y);
    return {x,y,z,at,angle:Math.atan2(at.y-y,at.x-x),slope:(at.z-z)/Math.max(.1,run)};
  }

  const ease = value => {
    const t = Math.max(0, Math.min(1, value));
    return t * t * (3 - 2 * t);
  };

  function attackMotion(game, time = game.time) {
    const attack = game.slash;
    if (!attack || time < attack.start || time >= attack.end) {
      return { windup:0, sweep:0, recovery:0, draw:0, release:0, alternate:false };
    }
    const before = time - attack.impact;
    const windup = ease((time - attack.start) / (attack.impact - attack.start));
    const recovery = ease(before / (attack.end - attack.impact));
    if (attack.ranged) {
      const draw = before <= 0 ? windup : 1 - ease(before / .085);
      return {windup:0,sweep:0,recovery,draw,release:before < 0 ? 0 : 1 - ease(before / .21),alternate:attack.alternate};
    }
    const sweep = ease((before + .045) / .124) * (1 - recovery);
    return {windup:windup * (1 - ease((before + .046) / .103)),sweep,recovery,draw:0,release:0,alternate:attack.alternate};
  }

  function enemyScale(enemy) {
    return (enemy.final ? 1.54 : enemy.boss ? 1.28 : .93) * enemy.size;
  }

  function flightHeight(enemy, time) {
    return enemy.flying ? .49 + Math.sin(time * 5.3 + enemy.member) * .076 : 0;
  }

  function enemyHeight(enemy, time) {
    return bodyHeights[enemy.sprite] * enemyScale(enemy) + flightHeight(enemy, time);
  }

  function inHeight(enemy, time, height, tolerance) {
    const localHeight = height - world.elevation(enemy.x, enemy.y);
    return localHeight >= flightHeight(enemy, time) - tolerance && localHeight <= enemyHeight(enemy, time) + tolerance;
  }

  function aboveTerrain(player, ray, distance) {
    const dx = Math.cos(ray.angle), dy = Math.sin(ray.angle);
    for (let d = .16; d < distance; d += .16) {
      if (ray.z + ray.slope * d < world.elevation(player.x + dx * d, player.y + dy * d) + .02) return false;
    }
    return true;
  }

  const meleeForm = game => equipment.meleeForms[effectiveGear(game,"weapon")?.form ?? "unarmed"];

  function inMelee(game,enemy,ray,form) {
    const {player,cleared}=game;
    const d=distance(player,enemy);
    return d<=form.reach && Math.abs(angleDelta(ray.angle,angleTo(player,enemy)))<=form.arc &&
      inHeight(enemy,game.time,ray.z+ray.slope*d,.49) &&
      world.sight(player.x,player.y,enemy.x,enemy.y,cleared);
  }

  function target(game, requireAim = false) {
    const { player, cleared } = game;
    const ranged = requireAim && isBow(game);
    const ray = requireAim ? aimRay(game) : null;
    const form = meleeForm(game);
    let best = null;
    let score = Infinity;
    for (const enemy of game.enemies) {
      const origin = ranged ? ray : player;
      const d = distance(origin, enemy);
      const delta = angleDelta(ray?.angle ?? player.angle, angleTo(origin, enemy));
      const angle = Math.abs(delta);
      const range = ranged ? d * Math.cos(delta) : d;
      const cone = ranged ? Math.atan2(enemy.boss ? .4 : .29, d) : .64;
      if (requireAim && !ranged && !inMelee(game,enemy,ray,form)) continue;
      if (ranged && (range>13.5 || angle>cone || !inHeight(enemy,game.time,ray.z+ray.slope*range,.13) ||
          !world.sight(origin.x,origin.y,enemy.x,enemy.y,cleared) || !aboveTerrain(origin,ray,range))) continue;
      const candidate = d + (requireAim ? angle * .65 : 0);
      if (candidate < score) {
        best = enemy;
        score = candidate;
      }
    }
    return best;
  }

  function impact(game, enemy, attack) {
    const {player, cleared, time} = game;
    const dx = player.x - attack.x;
    const dy = player.y - attack.y;
    const line = dx * Math.cos(attack.angle) + dy * Math.sin(attack.angle);
    const side = Math.abs(dy * Math.cos(attack.angle) - dx * Math.sin(attack.angle));
    const hit = attack.lane ? line > -.12 && line <= attack.travel + .2 && side <= attack.width :
      Math.hypot(player.x - enemy.x, player.y - enemy.y) <= attack.reach;
    if (!hit || time < game.dodge || Math.abs(world.elevation(enemy.x, enemy.y) - world.elevation(player.x, player.y)) > .75 ||
        !world.sight(enemy.x, enemy.y, player.x, player.y, cleared)) return;
    hurtPlayer(game, enemy.atk * (attack.special ? 1.35 : 1), attack.angle);
    if (attack.name === "吸血扑咬") enemy.hp = Math.min(enemy.maxHp, enemy.hp + Math.ceil(enemy.atk / 2));
  }

  function hurtPlayer(game, strength, angle, slow = false, airborne = false) {
    const {time, player, cleared} = game;
    if (game.dead || time < game.dodge || airborne && time < game.immuneUntil) return false;
    const blocked = game.guarding && game.blockPercent>0 && Math.abs(angleDelta(angle+Math.PI,player.angle))<=1.13;
    const amount = Math.max(1,Math.round(strength*(blocked ? 1-game.blockPercent/100 : 1)));
    game.hp = Math.max(0,game.hp-amount);
    const shieldBroke = blocked && wearGear(game,"shield",Math.max(3,Math.ceil(strength/11)));
    const charmBroke = wearGear(game,"charm",1);
    if (shieldBroke) game.guarding=false;
    if (shieldBroke || charmBroke) stats(game);
    if (blocked) game.blockUntil=time+.28;
    game.hurtUntil = time + (blocked ? .13 : .36);
    game.hitFrom = angle + Math.PI;
    if (slow && !blocked) game.slowUntil = time + 1.45;
    if (airborne) game.immuneUntil = time + .27;
    game.recoil = blocked ? .38 : 1;
    game.shake = Math.max(game.shake || 0, blocked ? .24 : Math.min(.72, .32 + strength / 120));
    const knockback=blocked ? .04 : .12;
    world.move(player,Math.cos(angle)*knockback,Math.sin(angle)*knockback,cleared);
    game.events.push({type:blocked ? "block" : "hit",amount});
    if (game.hp === 0) {
      game.dead = true;
      game.events.push({ type: "defeat" });
    }
    return true;
  }

  function patrol(game, enemy, dt) {
    const {time, cleared} = game;
    if (time >= enemy.patrolAt) {
      const phase = enemy.roamStep++ * 2.399 + enemy.member * 1.65 + game.seed % 389;
      const radius = enemy.boss ? .9 : 1.8;
      const x = enemy.homeX + Math.cos(phase) * radius, y = enemy.homeY + Math.sin(phase) * radius;
      enemy.patrol = world.free(x,y,.25,cleared) && world.sight(enemy.x,enemy.y,x,y,cleared,.23) ? {x,y} :
        {x:enemy.homeX,y:enemy.homeY};
      enemy.patrolAt = time + 2.8 + enemy.member * .36;
    }
    if (!enemy.patrol || distance(enemy, enemy.patrol) < .17) return;
    const angle = angleTo(enemy, enemy.patrol);
    const speed = dt * enemyMoveRate * (enemy.flying ? .78 : .54);
    world.move(enemy, Math.cos(angle)*speed, Math.sin(angle)*speed, cleared, .23);
    enemy.facing = angle;
    enemy.stride += speed * 12;
  }

  function shootEnemy(game, enemy, attack) {
    const {skill} = enemy;
    const z = world.elevation(enemy.x, enemy.y) + (enemy.flying ? .86 : .5);
    const slope = (world.elevation(game.player.x, game.player.y) + .51 - z) / Math.max(1, distance(enemy, game.player));
    for (let i = 0; i < skill.count; i++) {
      const angle = attack.angle + (i-(skill.count-1)/2) * .138 + (enemy.final && skill.count % 2 === 0 ? .069 : 0);
      game.bolts.push({x:enemy.x,y:enemy.y,z,slope, angle, speed:enemy.boss ? skill.speed * 1.18 : skill.speed,
        color:skill.color, slow:skill.slow, boss:Boolean(enemy.boss), lifetime:enemy.boss ? 3.8 : 2.05, damage:Math.max(4,enemy.atk * (enemy.boss ? .83 : .69))});
    }
    game.shake = Math.max(game.shake || 0, .28);
    game.events.push({type:"cast"});
  }

  function prepare(game, enemy, shape, angle, name, special) {
    const available = shape.lane ? shape.reach : Math.min(.44, shape.reach * .32);
    let travel = 0;
    while (travel + .075 <= available && world.free(enemy.x + Math.cos(angle) * (travel + .075),
      enemy.y + Math.sin(angle) * (travel + .075), .23, game.cleared)) travel += .075;
    const burst = game.time + shape.windup;
    enemy.attack = {
      ...shape, special, angle, name, x: enemy.x, y: enemy.y, travel, burst,
      impact: burst + (shape.lane ? .23 : .14), end: burst + (shape.lane ? .45 : .34),
      moved: 0, resolved: false,
    };
    enemy.cycle++;
  }

  const signatures = [
    ["蜂针点杀","#ffd477"],["裂地震环","#ffa46e"],["十字镰斩","#d0ec86"],
    ["缚足蛛网","#d2afff"],["毒尾陨雨","#ff875e"],
  ];

  function bossSignature(game, enemy, angle) {
    const {player,time,cleared} = game;
    const region = enemy.zone.biome;
    const [name,color] = signatures[region];
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const mark = (x,y,delay,shape) => {
      if (!world.free(x,y,0,cleared)) return;
      const impact = time+delay;
      game.hazards.push({x,y,name,color,source:enemy.id,zone:enemy.zone,impact,burst:impact,
        end:impact+(shape.linger ?? .34),damage:enemy.atk*.72,heading:angle,...shape});
    };
    if (region === 0) {
      for (let i=0;i<3;i++) {
        const offset = (i-1)*1.38;
        mark(player.x+dx*offset,player.y+dy*offset,.68+i*.28,{reach:.86});
      }
    } else if (region === 1) {
      for (let i=0;i<3;i++) mark(enemy.x,enemy.y,.77+i*.32,{inner:i*2.4,reach:(i+1)*2.55});
    } else if (region === 2) {
      mark(enemy.x,enemy.y,.66,{lane:true,angle,travel:9.2,width:.78});
      mark(player.x+dy*3.1,player.y-dx*3.1,1.08,{lane:true,angle:angle+Math.PI/2,travel:8.0,width:.86});
    } else if (region === 3) {
      for (const offset of [0,-1.7,1.7]) {
        mark(player.x-dy*offset,player.y+dx*offset,.73+Math.abs(offset)*.15,{reach:1.10,linger:2.6,slow:true});
      }
    } else {
      mark(player.x,player.y,.77,{reach:1.25,slow:true});
      for (let i=0;i<4;i++) {
        const direction = angle+i*Math.PI/2;
        mark(player.x+Math.cos(direction)*2.1,player.y+Math.sin(direction)*2.1,.95+i*.17,{reach:1.0,slow:true});
      }
    }
    const windup = .57, burst = time+windup;
    enemy.attack = {name,color,signature:true,ranged:true,x:enemy.x,y:enemy.y,angle,windup,burst,impact:burst,end:burst+.26};
    enemy.facing = angle;
    enemy.nextSpecial = time+(enemy.final && enemy.hp <= enemy.maxHp/2 ? 2.65 : 5.1-region*.42);
    game.shake = Math.max(game.shake || 0, .28);
    game.events.push({type:"cast"});
  }

  function updateHazards(game) {
    for (const hazard of game.hazards) {
      if (game.time < hazard.impact || game.time >= hazard.end || hazard.hit) continue;
      const dx = game.player.x-hazard.x, dy = game.player.y-hazard.y;
      const radius = Math.hypot(dx,dy);
      const along = dx*Math.cos(hazard.angle)+dy*Math.sin(hazard.angle);
      const across = dy*Math.cos(hazard.angle)-dx*Math.sin(hazard.angle);
      const within = hazard.lane ? along >= 0 && along <= hazard.travel && Math.abs(across) <= hazard.width :
        radius <= hazard.reach && radius >= (hazard.inner ?? 0);
      if (within && world.sight(hazard.x,hazard.y,game.player.x,game.player.y,game.cleared)) {
        hazard.hit = hurtPlayer(game,hazard.damage,radius>.1 ? Math.atan2(dy,dx) : hazard.heading,hazard.slow,true);
        if (game.dead) break;
      }
    }
    game.hazards = game.hazards.filter(hazard=>game.time < hazard.end);
  }

  const contactDistance = e => e.final ? 1.48 : e.boss ? 1.04 : .62;

  function updateEnemy(game, enemy, dt) {
    const {player, time, cleared} = game;
    const d = distance(player, enemy);
    const inTerritory = world.inside(enemy.zone,player.x,player.y) || (enemy.boss && d <= bossSight(enemy));
    if (!inTerritory && enemy.attack) enemy.attack = null;
    if (!enemy.engaged) {
      if (!inTerritory || d > (enemy.boss ? bossSight(enemy) : 6.8) || !world.sight(enemy.x, enemy.y, player.x, player.y, cleared)) {
        patrol(game,enemy,dt);
        return;
      }
      enemy.engaged = true;
      enemy.ready = time + (enemy.boss ? .42 : .30) + enemy.member * .16;
      enemy.nextShot = time + (enemy.boss ? .82 : .45) + enemy.member * .28;
      enemy.nextSpecial = time + 1.55;
    }
    const active = enemy.attack;
    if (active) {
      if (time >= active.burst && !active.ranged) {
        const phase = Math.min(1, (time - active.burst) / (active.impact - active.burst));
        const advance = active.travel * (1 - (1 - phase) ** 2);
        // Keep the full strike lane while the attacker stops at contact.
        const stepLength = Math.min(advance-active.moved,Math.max(0,d-contactDistance(enemy)));
        world.move(enemy, Math.cos(active.angle) * stepLength, Math.sin(active.angle) * stepLength, cleared, .23);
        active.moved = advance;
      }
      if (!active.resolved && time >= active.impact) {
        active.resolved = true;
        if (active.ranged) {
          if (!active.signature) shootEnemy(game,enemy,active);
        }
        else impact(game, enemy, active);
      }
      if (time >= active.end) {
        enemy.attack = null;
        enemy.ready = time + (enemy.final && enemy.hp < enemy.maxHp / 2 ? .33 : .67 + enemy.member * .075);
      }
      return;
    }
    if (time < enemy.ready || time < enemy.hurtUntil) return;
    const home = { x: enemy.homeX, y: enemy.homeY };
    const retreat = !inTerritory || d > (enemy.boss ? 26 : 9.1) ||
      distance(enemy, home) > (enemy.boss ? 22 : enemy.minion ? 9 : 5.8);
    const seen = d < (enemy.boss ? bossSight(enemy) : 8.4) && world.sight(enemy.x, enemy.y, player.x, player.y, cleared);
    if (!retreat && seen && enemy.boss && d <= bossRange(enemy) && time >= enemy.nextSpecial) {
      bossSignature(game,enemy,angleTo(enemy,player));
      return;
    }
    if (!retreat && seen && d > 1.5 && d < (enemy.boss ? bossRange(enemy) : 7.6) && time >= enemy.nextShot &&
        !game.enemies.some(other => other !== enemy && other.attack?.ranged && !other.attack.resolved && Math.abs(other.attack.impact-time-enemy.skill.windup) < .24)) {
      const angle = angleTo(enemy, player);
      const burst = time + enemy.skill.windup;
      enemy.attack = {name:enemy.skill.name,color:enemy.skill.color,ranged:true,windup:enemy.skill.windup,
        x:enemy.x,y:enemy.y,angle,burst,impact:burst+.035,end:burst+.29,resolved:false};
      enemy.nextShot = burst + (enemy.boss ? 2.5 : 3.5) + enemy.member * .13;
      enemy.facing = angle;
      return;
    }
    const rage = enemy.final && enemy.hp <= enemy.maxHp / 2;
    const special = enemy.cycle % (rage ? 2 : 3) === 1;
    const stageMove = enemy.boss && special ? moves[enemy.zone.biome] : null;
    const dash = special && [3,6,7,8].includes(enemy.sprite) || rage && !special;
    const shape = stageMove || (dash ? { lane: true, reach: 2.4, width: rage ? .68 : .41, windup: rage ? .48 : .69 } : { lane: false, reach: enemy.final ? 2.45 : enemy.boss ? 1.92 : .98, windup: .44 + enemy.member * .028 });
    const angle = angleTo(enemy, player);
    if (!retreat && seen && d <= (shape.lane ? (enemy.boss ? 3.25 : 2.15) : stageMove ? (enemy.final ? 2.85 : 2.35) : enemy.boss ? contactDistance(enemy)+.68 : .86)) {
      if (game.enemies.some(other => other !== enemy && other.attack && Math.abs(other.attack.burst - (time + shape.windup)) < .25)) {
        enemy.ready = time + .17;
        return;
      }
      prepare(game, enemy, shape, angle, stageMove ? enemy.boss : rage && dash ? "狂暴冲刺" : dash ?
        enemy.sprite === 8 ? "吸血扑咬" : "直线冲刺" : "猛扑", Boolean(stageMove || dash));
      enemy.facing = angle;
      return;
    }

    const destination = retreat ? home : player;
    if (retreat && distance(enemy, destination) < .3) {
      enemy.engaged = false;
      return;
    }
    if (time >= enemy.navUntil) {
      enemy.navUntil = time + .26 + enemy.member * .017;
      enemy.nav = world.sight(enemy.x, enemy.y, destination.x, destination.y, cleared, .24) ? null :
        world.path(enemy.x, enemy.y, destination.x, destination.y, cleared).slice(0, 3);
    }
    if (enemy.nav?.length && Math.hypot(enemy.nav[0][0] - enemy.x, enemy.nav[0][1] - enemy.y) < .14) enemy.nav.shift();
    const next = enemy.nav?.[0];
    let direction = next ? angleTo(enemy, {x: next[0], y: next[1]}) : angleTo(enemy, destination);
    if (d < 1.7 && seen && !retreat) direction += (enemy.member % 2 ? 1 : -1) * Math.min(.58, enemy.member * .17);
    const speed = (1.05 + enemy.stage * .044 + (rage ? .54 : 0)) * dt * enemyMoveRate;
    const oldX = enemy.x, oldY = enemy.y;
    world.move(enemy, Math.cos(direction) * speed, Math.sin(direction) * speed, cleared, .23);
    enemy.facing = direction;
    enemy.stride += Math.hypot(enemy.x - oldX, enemy.y - oldY) * 12;
  }

  function hitEnemy(game, enemy, amount, angle, ranged, element, skill) {
    const {time} = game;
    enemy.hp = Math.max(0, enemy.hp - amount);
    enemy.hurtUntil = time + (ranged ? .16 : .23);
    enemy.hitAngle = angle;
    enemy.hitStrength = ranged ? .58 : 1;
    enemy.engaged = true;
    if (!ranged) game.recoil = .46;
    game.shake = Math.max(game.shake || 0, enemy.hp === 0 ? (enemy.boss ? .95 : .42) : skill !== undefined ? .52 : ranged ? .14 : .28);
    game.impacts.push({x:enemy.x,y:enemy.y,z:(enemyHeight(enemy,time)+flightHeight(enemy,time))*.5,
      start:time,amount,element,angle,ranged,skill,alternate:game.slash?.alternate,lethal:enemy.hp===0});
    world.move(enemy, Math.cos(angle) * .14, Math.sin(angle) * .14, game.cleared, .23);
    game.events.push({ type: "strike", amount });
    if (enemy.hp <= 0) {
      defeatEnemy(game, enemy, angle, !ranged);
    } else if (element) {
      const spec = equipment.elements[element];
      enemy.effects ??= {};
      const previous = enemy.effects[element];
      enemy.effects[element] = {
        ticks: spec.ticks,
        next: previous?.next ?? time + spec.interval,
        damage: Math.max(previous?.damage ?? 0, 1, Math.round(amount * spec.power)),
      };
    }
  }

  function updateEffects(game, enemy) {
    for (const [element, effect] of Object.entries(enemy.effects)) {
      if (game.time < effect.next) continue;
      effect.next += equipment.elements[element].interval;
      if (--effect.ticks === 0) delete enemy.effects[element];
      enemy.hp = Math.max(0, enemy.hp - effect.damage);
      game.impacts.push({x:enemy.x,y:enemy.y,start:game.time,amount:effect.damage,element});
      if (enemy.hp === 0) {
        defeatEnemy(game, enemy);
        break;
      }
    }
  }

  const corpseLifetime = 2.6;

  function corpseMotion(corpse, time) {
    const age = Math.max(0,time-corpse.fall);
    const duration = corpse.meleeFall ? .48 : .41;
    const turn = ease((age-.055)/(duration-.055));
    const sinceLanding = age - duration;
    const settle = sinceLanding > 0 ? Math.sin(sinceLanding*25)*Math.exp(-sinceLanding*12) : 0;
    const rotation = turn*(corpse.meleeFall ? 2.57 : 1.76) + .18*settle;
    return {
      age, rotation, sinceLanding,
      travel:ease(age/duration),
      altitude:Math.max(0,1-(age/duration)**1.4),
      opacity:1-ease((age-1.7)/(corpseLifetime-1.7)),
      twitch:sinceLanding > 0 ? Math.max(0,1-sinceLanding/.57) : 1,
    };
  }

  function defeatEnemy(game, enemy, angle = enemy.facing + Math.PI, meleeFall = false) {
    const {time} = game;
    const x = enemy.x, y = enemy.y;
    const push = meleeFall ? (enemy.boss ? .34 : .61) : .15;
    const dx = Math.cos(angle), dy = Math.sin(angle);
    for (let d = .06; d <= push; d += .06) {
      if (!world.inside(enemy.zone,x+dx*d,y+dy*d,.23) || !world.free(x+dx*d,y+dy*d,.23,game.cleared)) break;
      enemy.x = x+dx*d;
      enemy.y = y+dy*d;
    }
    const localAngle = angle - enemy.facing;
    const side = Math.sin(localAngle) + (game.slash?.alternate ? .82 : -.82);
    const forward = Math.cos(localAngle)*.64;
    const norm = Math.hypot(side,forward) || 1;
    game.corpses.push({...enemy,x,y,fall:time,attack:null,effects:null,meleeFall,
      fallSide:side/norm,fallForward:forward/norm,fromX:x,fromY:y,endX:enemy.x,endY:enemy.y});
    const lootId = enemy.id;
    const arrowId = `ammo-${enemy.stage%2 ? "fire" : "poison"}-${lootId}`;
    const sideX = enemy.x - dy*.76, sideY = enemy.y + dx*.76;
    const beside = world.free(sideX,sideY,.2,game.cleared) &&
      world.sight(enemy.x,enemy.y,sideX,sideY,game.cleared);
    const drop = beside ? {x:sideX,y:sideY} : enemy;
    const appearAt = time + (meleeFall ? .76 : .50);
    // Regular mobs NEVER drop treasures — only combat supplies! Bosses ALWAYS drop high-tier Gold/Red treasure + relic gear!
    const drops = [];
    if (enemy.boss) {
      const treasureId = `${equipment.bossTreasures[enemy.zone.biome]}#b${enemy.zone.biome}`;
      drops.push(treasureId, `relic-${enemy.zone.biome}`);
    } else {
      if (enemy.minion || enemy.member % 2 === 1) drops.push(arrowId);
      if (enemy.member % 2 === 0) drops.push("potion-" + lootId);
      if (enemy.member === 2) drops.push("speed-" + lootId);
    }
    let dropped;
    for (const id of drops) {
      if (!game.bag.includes(id) && !Object.values(game.equipped).includes(id) &&
          !game.loot.some(entry=>entry.id===id)) {
        addLoot(game,id,drop,appearAt);
        dropped ??= id;
      }
    }
    game.enemies = game.enemies.filter(entry=>entry!==enemy);
    game.events.push({type:"loot",id:dropped,name:enemy.name,relic:Boolean(enemy.boss)});
    if (!enemy.boss) {
      if (enemy.minion && completed(game,enemy.stage)) game.defeated.add(enemy.id);
      else game.respawns.set(enemy.id,time+respawnDelay);
      return;
    }
    game.defeated.add(enemy.id);
    for (let i=1;i<countFor(enemy.stage);i++) {
      const id=enemy.stage+"-"+i;
      if (game.respawns.delete(id)) game.defeated.add(id);
    }
    game.hazards = game.hazards.filter(hazard=>hazard.source!==enemy.id);
    game.cleared++;
    stats(game);
    if (enemy.final) game.bolts.length = 0;
    game.events.push({type:"clear",name:enemy.name,relic:dropped});
  }

  function castPlayerSkill(game,index) {
    const skill=playerSkills[index];
    const {player,time}=game;
    const strength=19+game.cleared*12+(effectiveGear(game,"weapon")?.amount ?? 0);
    const origin={x:player.x,y:player.y,angle:player.angle};
    game.skillEffects.push({...origin,index,start:time,color:skill.color,range:skill.range});
    for (const enemy of game.enemies) {
      const heading=angleTo(origin,enemy);
      if (distance(origin,enemy)>skill.range || Math.abs(angleDelta(heading,origin.angle))>skill.arc ||
          Math.abs(world.elevation(enemy.x,enemy.y)-world.elevation(origin.x,origin.y))>1.65 ||
          !world.sight(origin.x,origin.y,enemy.x,enemy.y,game.cleared)) continue;
      if (index===1 && !enemy.boss) {
        enemy.attack=null;
        enemy.ready=time+.62;
      }
      const amount=Math.round(strength*skill.multiplier);
      hitEnemy(game,enemy,amount,heading,index===0,undefined,index);
      if (index===1 && enemy.hp) world.move(enemy,Math.cos(heading)*.46,Math.sin(heading)*.46,game.cleared,.23);
    }
    game.shake = Math.max(game.shake || 0, index === 2 ? .72 : index === 1 ? .56 : .36);
    game.events.push({type:"skill",name:skill.name});
  }

  function fire(game) {
    const {player} = game;
    if (game.slash.skill!==undefined) {
      castPlayerSkill(game,game.slash.skill);
      return;
    }
    if (game.slash.ranged) {
      if (!game.arrows) {
        game.events.push({type:"empty"});
        return;
      }
      const { x, y, angle, slope, z } = aimRay(game);
      const element = equipment.spendArrow(game);
      game.projectiles.push({ x,y,z,slope,angle,travelled:0,power:game.power,element });
      game.events.push({ type: "arrow" });
      if (wearGear(game,"ranged",1)) stats(game);
      return;
    }
    const form=meleeForm(game);
    const enemy=target(game,true);
    if (!enemy) {
      game.events.push({type:"swing"});
      return;
    }
    const weapon=currentWeapon(game);
    const power=game.power;
    const ray=aimRay(game);
    const extras=form.hits>1 ? game.enemies.filter(e=>e!==enemy && inMelee(game,e,ray,form)).slice(0,form.hits-1) : [];
    if (wearGear(game,"weapon",1)) stats(game);
    for (const victim of [enemy,...extras]) {
      hitEnemy(game,victim,victim===enemy ? power : Math.round(power*.68),angleTo(player,victim),false,weapon?.element);
    }
  }

  function flyArrows(game, dt) {
    const arrows = game.projectiles;
    for (const arrow of arrows) {
      let left = 15.5 * dt;
      while (left > 0 && !arrow.done) {
        const d = Math.min(left, .16);
        left -= d;
        const previousX = arrow.x, previousY = arrow.y;
        arrow.travelled += d;
        arrow.x += Math.cos(arrow.angle) * d;
        arrow.y += Math.sin(arrow.angle) * d;
        arrow.z += arrow.slope * d;
        if (arrow.travelled > 13.5 || arrow.z < world.elevation(arrow.x, arrow.y) + .02 ||
            !world.sight(previousX, previousY, arrow.x, arrow.y, game.cleared)) {
          arrow.done = true;
          break;
        }
        const hit = game.enemies.find(enemy => distance(arrow, enemy) < (enemy.boss ? .4 : .29) &&
          inHeight(enemy, game.time, arrow.z, .13));
        if (hit) {
          arrow.done = true;
          hitEnemy(game, hit, arrow.power, arrow.angle, true, arrow.element);
        }
      }
      if (game.projectiles !== arrows) break;
    }
    game.projectiles = game.projectiles.filter(arrow => !arrow.done);
  }

  function flyBolts(game, dt) {
    for (const bolt of game.bolts) {
      let left = dt * bolt.speed;
      bolt.lifetime -= dt;
      while (left > 0 && bolt.lifetime > 0) {
        const stride = Math.min(.19,left);
        left -= stride;
        const x = bolt.x + Math.cos(bolt.angle)*stride, y = bolt.y + Math.sin(bolt.angle)*stride;
        bolt.z += bolt.slope * stride;
        const floor = world.elevation(x,y);
        if (bolt.z < floor || !world.sight(bolt.x,bolt.y,x,y,game.cleared)) { bolt.lifetime = 0; break; }
        bolt.x = x; bolt.y = y;
        if (distance(bolt,game.player) < .36 && bolt.z < world.elevation(game.player.x, game.player.y) + 1 &&
            hurtPlayer(game,bolt.damage,bolt.angle,bolt.slow,true)) bolt.lifetime = 0;
      }
    }
    game.bolts = game.bolts.filter(bolt => bolt.lifetime > 0);
  }

  function verticalLockTarget(game) {
    const { player, cleared } = game;
    const dx = Math.cos(player.angle), dy = Math.sin(player.angle);
    const maxDist = isBow(game) ? 14.5 : 8.5;
    let best = null, bestScore = Infinity;
    for (const enemy of game.enemies) {
      if (enemy.hp <= 0) continue;
      const ex = enemy.x - player.x, ey = enemy.y - player.y;
      const along = ex * dx + ey * dy;
      if (along <= .25 || along > maxDist) continue;
      const side = Math.abs(ey * dx - ex * dy);
      const halfWidth = (enemy.boss ? .78 : .52) + along * .14;
      if (side > halfWidth) continue;
      if (!world.sight(player.x, player.y, enemy.x, enemy.y, cleared)) continue;
      const angleErr = Math.abs(angleDelta(player.angle, angleTo(player, enemy)));
      const score = angleErr * 5 + along * .08 - (enemy.boss ? .12 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = enemy;
      }
    }
    return best;
  }

  function autoAdjustPitch(game, dt) {
    const { player, time } = game;
    const locked = verticalLockTarget(game);
    game.verticalLock = locked;
    if (!locked) {
      // Gently level out pitch when no target is in front so the crosshair stays natural.
      if (Math.abs(player.pitch) > .001 && !player.tiltRate) {
        player.pitch *= Math.exp(-dt * 2.2);
        if (Math.abs(player.pitch) < .001) player.pitch = 0;
      }
      return;
    }
    const dx = Math.cos(player.angle), dy = Math.sin(player.angle);
    const along = Math.max(.35, (locked.x - player.x) * dx + (locked.y - player.y) * dy);
    const targetZ = world.elevation(locked.x, locked.y) + flightHeight(locked, time) +
      bodyHeights[locked.sprite] * enemyScale(locked) * .52;
    const pose = camera.pose(game, player.viewHeight, player.viewRatio);
    const currentZ = pose.aimHeight + pose.slope * along;
    const errZ = targetZ - currentZ;
    const sensitivity = Math.max(.18, along * player.viewRatio * 2 * pose.fov);
    const desiredStep = errZ / sensitivity;
    const blend = 1 - Math.exp(-dt * 16);
    player.pitch = Math.max(-.27, Math.min(.27, player.pitch + desiredStep * blend));
  }

  function updateView(player, input, dt, hasVerticalLock = false) {
    if (input.viewRatio > 0) player.viewRatio = input.viewRatio;
    if (input.viewHeight > 0) player.viewHeight = input.viewHeight;
    const ramp = 1 - Math.exp(-dt * 8);
    const turn = input.turn || 0, tilt = hasVerticalLock ? 0 : (input.tilt || 0);
    player.turnRate = turn ? player.turnRate + (turn * .50 * turnMultiplier - player.turnRate) * ramp : 0;
    player.tiltRate = tilt ? player.tiltRate + (tilt * .275 * turnMultiplier - player.tiltRate) * ramp : 0;
    const yaw = (input.turnTap || 0) * .009 + player.turnRate * dt + (input.look || 0);
    const pitch = hasVerticalLock ? 0 : ((input.tiltTap || 0) * .008 + player.tiltRate * dt + (input.pitch || 0));
    player.angle = angleDelta(player.angle + yaw, 0);
    player.pitch = Math.max(-.27, Math.min(.27, player.pitch + pitch));
  }

  function step(game, input, elapsed) {
    if (game.dead) return;
    const dt = Math.max(0, Math.min(elapsed, .05));
    const {player} = game;
    game.time += dt;
    const preLock = Boolean(verticalLockTarget(game));
    updateView(player, input, dt, preLock);
    if (game.hp === 0) return;
    autoAdjustPitch(game, dt);
    const {time} = game;
    game.recoil = Math.max(0, game.recoil - dt * 3.7);
    game.shake = Math.max(0, (game.shake || 0) - dt * 2.8);
    const forward = input.forward || 0, side = input.side || 0;
    if (game.frontView && (forward || side || input.dash || input.attack || input.skill >= 0)) game.frontView = false;
    const direction = player.angle + Math.atan2(side, forward);
    if (input.dash && time >= game.dodgeReady) {
      game.direction = forward || side ? direction : player.angle - Math.PI;
      game.dodge = time + .25;
      game.dodgeReady = time + .94;
    }
    const dodging = time < game.dodge;
    game.guarding=Boolean(input.block && !dodging && game.blockPercent &&
      (!game.slash || game.slash.fired || time>=game.slash.end));
    game.shieldRaise+=(Number(game.guarding)-game.shieldRaise)*(1-Math.exp(-dt*18));
    let moved = 0;
    game.climbing = false;
    if (dodging || forward || side) {
      const heading = dodging ? game.direction : direction;
      const pace = dodging ? 6.9 : time < game.slowUntil ? 2.04 : 3.35;
      const dx = Math.cos(heading), dy = Math.sin(heading);
      const oldHeight = world.elevation(player.x, player.y);
      const slope = (world.elevation(player.x + dx * .24, player.y + dy * .24) - oldHeight) / .24;
      const boost = !dodging && time < game.boostUntil ? equipment.stimulant.multiplier : 1;
      const speed = pace * boost * (game.guarding ? .55 : 1) * (1 - .36 * Math.max(0, Math.min(1, slope))) * dt;
      const oldX = player.x, oldY = player.y;
      world.move(player, Math.cos(heading) * speed, Math.sin(heading) * speed, game.cleared);
      if (!dodging && game.enemies.some(enemy => distance(player, enemy) < contactDistance(enemy) &&
          distance(player, enemy) < Math.hypot(oldX - enemy.x, oldY - enemy.y))) {
        player.x = oldX;
        player.y = oldY;
      }
      moved = Math.hypot(oldX - player.x, oldY - player.y);
      game.climbing = moved > .002 && world.elevation(player.x, player.y) - oldHeight > moved * .18;
      game.stride += moved * 6.6;
      if (moved > .002) revealFog(game, player.x, player.y, 13);
    }
    if (!game.leftLobby && !isInLobby(game)) {
      game.leftLobby = true;
      game.events.push({ type: "leaveLobby" });
    }
    if (game.leftLobby && !game.raidWon && !game.raidFailed && !game.dead) {
      game.raidRemaining = Math.max(0, game.raidRemaining - dt);
      if (!checkRaidGoal(game) && game.raidRemaining <= 0) {
        game.raidFailed = true;
        game.dead = true;
        game.events.push({ type: "raidTimeout", total: totalTreasureValue(game) });
      }
    }
    game.walking = Math.min(1, Math.max(0, game.walking + dt * (moved > .002 ? 7 : -8)));
    frameCombat(game,dt);
    const skill=playerSkills[input.skill];
    if (time>=game.attackReady && !dodging && !game.guarding) {
      if (skill && time>=game.skillReady[input.skill]) {
        const end=time+skill.windup+.27;
        game.skillReady[input.skill]=time+skill.cooldown;
        game.attackReady=end;
        game.slash={start:time,impact:time+skill.windup,end,skill:input.skill,alternate:false};
      } else if (input.attack) {
        const ranged=isBow(game), form=meleeForm(game);
        const end=time+(ranged ? .65 : form.cycle);
        game.attackReady=end;
        if (ranged && !game.arrows) game.events.push({type:"empty"});
        else game.slash={start:time,impact:time+(ranged ? .31 : form.windup),end,
          ranged,alternate:!game.slash?.alternate};
      }
    }
    if (game.slash && !game.slash.fired && time >= game.slash.impact) {
      game.slash.fired = true;
      fire(game);
    }
    if (game.projectiles.length) flyArrows(game, dt);
    if (game.bolts.length) flyBolts(game, dt);
    if (game.hazards.length) updateHazards(game);
    for (const enemy of game.enemies) {
      if (game.dead) break;
      if (enemy.effects) updateEffects(game, enemy);
      if (enemy.hp > 0 && (enemy.engaged ||
          Math.abs(enemy.x-player.x)<(enemy.boss?32:22) && Math.abs(enemy.y-player.y)<(enemy.boss?32:22))) updateEnemy(game,enemy,dt);
    }
    if (!game.dead) updateRespawns(game);
    advanceEffects(game);
  }

  function advanceEffects(game) {
    const {time}=game;
    game.corpses = game.corpses.filter(entry => time - entry.fall < corpseLifetime);
    for (const entry of game.corpses) {
      const travel = corpseMotion(entry,time).travel;
      entry.x = entry.fromX + (entry.endX-entry.fromX)*travel;
      entry.y = entry.fromY + (entry.endY-entry.fromY)*travel;
    }
    game.skillEffects=game.skillEffects.filter(entry=>time-entry.start<1.15);
    game.impacts = game.impacts.filter(entry => time - entry.start < .6);
  }

  const Game = { stages, playerSkills, meleeForm, camera, turnMultiplier, distance, angleTo, angleDelta, create, step, countFor, snapshot, stats, advanceEffects, target, isBow, aimRay, attackMotion, corpseMotion, verticalLockTarget,
    currentWeapon,effectiveGear,selectWeapon,repairGear,completed,travel,bossTarget,bossSight,bossRange,signatures,skills,
    nearbyChest,nearbyMushroom,harvest,openChest,dropLoot,enemyScale,flightHeight,
    startingCoins,raidTarget,raidDuration,fogStep,fogWidth,fogHeight,
    isInLobby,revealFog,isExplored,totalTreasureValue,checkRaidGoal,canBuy,canSell,buyShopItem,sellTreasure,sellAllTreasures,returnToLobby };
  if (typeof module !== "undefined") module.exports = Game;
  else window.InsectGame = Game;
})();
