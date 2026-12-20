(() => {
  const World = window.InsectWorld;
  const Game = window.InsectGame;
  const Gear = window.InsectEquipment;
  const { stages, angleTo, angleDelta, distance } = Game;
  const speedText = `移动速度 ×${Gear.stimulant.multiplier}`;
  const $ = (id) => document.getElementById(id);
  const scene = $("scene");
  const crosshair = document.querySelector(".crosshair");
  const view = window.InsectView.renderer(scene);
  const meleeButton = $("use-melee");
  const rangedButton = $("use-ranged");
  const legacyKey = "insect-chronicle-progress-v1";
  const saveKey = "insect-chronicle-save-v6";
  const previousKeys = ["insect-chronicle-save-v5","insect-chronicle-save-v4","insect-chronicle-save-v3","insect-chronicle-save-v2"];
  const soundKey = "insect-chronicle-sound-v1";
  const read = (key) => {
    try { return localStorage.getItem(key); } catch { return null; }
  };
  const save = (key, value) => {
    try { localStorage.setItem(key, String(value)); } catch {
      $("save-status").textContent = "进度仅保留在当前页面";
    }
  };
  function readProgress() {
    for (const key of [saveKey, ...previousKeys]) {
      try {
        const data = JSON.parse(read(key));
        if (data && typeof data === "object") return data;
      } catch {
        // An unreadable save can fall back to the previous format.
      }
    }
    return Number(read(legacyKey));
  }
  let game = Game.create(readProgress());
  let dirty = false;
  let saveTimer = 0;
  let boostAtSave = game.boostUntil;
  function flushProgress() {
    clearTimeout(saveTimer);
    saveTimer = 0;
    const remaining = Math.max(0, game.boostUntil - game.time);
    if (!dirty && remaining === boostAtSave) return;
    dirty = false;
    boostAtSave = remaining;
    save(saveKey, JSON.stringify(Game.snapshot(game)));
  }
  function storeProgress(immediate = false) {
    dirty = true;
    if (immediate) flushProgress();
    else if (!saveTimer) saveTimer = setTimeout(flushProgress, 180);
  }
  addEventListener("pagehide", () => storeProgress(true));
  let sound = read(soundKey) === "true";
  let audio;
  let gesture;
  let messageUntil = 0;
  let notice = "";
  let lastTick;
  let lastPaint = -Infinity;
  let lastMap = -Infinity;
  let lastHud = -Infinity;
  let paintCost = 0;
  let renderScale = 1;
  let nextScaleCheck = 0;
  let needsPaint = true;
  let finaleUntil = 0;
  let viewAngle = 0;
  let viewPitch = 0;

  const buttons = Array.from(document.querySelectorAll("[data-control]"));
  const skillButtons = Game.playerSkills.map((skill,i)=>{
    const button=$("skill-"+(i+1));
    button.style.setProperty("--skill-color",skill.color);
    button.title=skill.detail+" · 冷却 "+skill.cooldown+" 秒";
    return button;
  });
  const held = new Set();
  const taps = new Set();
  const touch = new Map();
  const keys = {
    KeyW: "forward", KeyS: "back",
    KeyA: "strafeLeft", KeyD: "strafeRight",
    ArrowLeft: "lookLeft", ArrowRight: "lookRight", ArrowUp: "lookUp", ArrowDown: "lookDown",
    KeyU: "lookLeft", KeyI: "lookRight",
    KeyQ: "lookLeft", KeyE: "pickup", KeyL: "block",
    Digit1: "skill1", Digit2: "skill2", Digit3: "skill3",
    Numpad1: "skill1", Numpad2: "skill2", Numpad3: "skill3",
    KeyJ: "attack", Space: "attack", ShiftLeft: "dash", ShiftRight: "dash", KeyK: "dash",
  };

  const show = (el, text) => { if (el.textContent !== text) el.textContent = text; };
  const changeSprite = (el, index) => {
    el.style.setProperty("--sx", `${(index % 4) * 100 / 3}%`);
    el.style.setProperty("--sy", `${Math.floor(index / 4) * 100 / 3}%`);
  };
  const number = n => String(n).padStart(2, "0");
  const isModal = () => finaleUntil>0 || $("bag-dialog").open || $("help-dialog").open ||
    $("reset-dialog").open || !$("end-screen").hidden;

  function audioEvent(type) {
    if (!sound || !window.AudioContext) return;
    try {
      audio ??= new AudioContext();
      void audio.resume().catch(() => {});
      const notes = { block:[282,134], skill:[365,540,720], strike: [192,285], swing: [326], hit: [155,105], clear: [392,494,587], victory: [392,494,587,784], defeat: [247,185,147], click: [462], pickup: [523, 698], arrow: [622,326], drink: [384,490,615], cast:[198,291], chest:[277,390,520] }[type];
      if (!notes) return;
      notes.forEach((frequency, i) => {
        const osc = audio.createOscillator();
        const amp = audio.createGain();
        const at = audio.currentTime + i * .075;
        osc.type = "triangle";
        osc.frequency.setValueAtTime(frequency, at);
        amp.gain.setValueAtTime(.052, at);
        amp.gain.exponentialRampToValueAtTime(.001, at + .16);
        osc.connect(amp).connect(audio.destination);
        osc.start(at);
        osc.stop(at + .16);
      });
    } catch {
      // Audio remains optional.
    }
  }

  function jump(zone) {
    if (isModal() || !zone) return;
    if (!Game.travel(game,zone)) {
      notice = game.hp ? "落点附近有敌人，请稍后再试" : "先使用恢复物品";
    } else {
      clearInput();
      releasePointer();
      syncProgress();
      storeProgress();
      audioEvent("click");
      notice = "已抵达 · "+zone.name;
      scene.scrollIntoView({block:"nearest"});
      scene.focus({preventScroll:true});
    }
    messageUntil = game.time + 1.65;
  }

  const roster = World.arenas.map(room => {
    const stage=stages[room.stage];
    const tile = document.createElement("li");
    tile.className = stage.final ? "boss final" : stage.boss ? "boss" : "";
    const icon = document.createElement("span");
    icon.className = "creature";
    icon.setAttribute("aria-hidden", "true");
    changeSprite(icon, stage.sprite);
    const label = document.createElement("span");
    label.className = "tile-name";
    label.textContent = stage.name;
    const button = document.createElement("button");
    button.type = "button";
    button.title = "传送至"+room.name;
    button.append(icon,label);
    button.addEventListener("click",()=>jump(room));
    tile.append(button);
    $("roster").append(tile);
    return {tile,room,stage};
  });

  let currentZone;
  function syncProgress() {
    $("perspective").setAttribute("aria-pressed", String(game.thirdPerson));
    currentZone = World.districtAt(game.player.x,game.player.y);
    const boss = Game.bossTarget(game);
    const wins = World.arenas.filter(room=>Game.completed(game,room.stage)).length;
    $("progress").value = wins;
    show($("progress-text"), wins+" / 5");
    show($("panel-stage"), "宝箱 "+game.opened.length+" / "+game.chests.length);
    show($("objective-label"), boss ? (boss.final ? "最终首领" : "区域首领")+" · "+(boss.zone.biome+1)+" 阶" : "远征完成");
    show($("enemy-name"), boss?.name ?? "幽林已通关");
    show($("objective-region"), boss?.zone.name ?? "自由探索所有区域");
    show($("enemy-copy"),boss ? `生命 ${boss.maxHp} · 攻击 ${boss.atk} · ${Game.signatures[boss.zone.biome][0]}` : "所有首领均已击败。");
    changeSprite($("enemy-portrait"), boss?.sprite ?? 15);
    show($("level"), `Lv.${game.cleared + 1}`);
    $("health").max = game.maxHp;
    roster.forEach(({tile,room,stage}) => {
      const cleared = Game.completed(game,room.stage);
      tile.classList.toggle("active", room === currentZone);
      tile.classList.toggle("cleared", cleared);
      tile.firstChild.setAttribute("aria-label", `传送至${room.name} · ${stage.name}${cleared ? "，已击败" : ""}`);
    });
    lastMap = lastHud = -Infinity;
    needsPaint = true;
    syncBagCount();
  }

  const map = $("minimap");
  const cell = Math.max(2, Math.round(500 / World.width));
  map.width = World.width * cell;
  map.height = World.height * cell;
  map.style.aspectRatio = `${map.width} / ${map.height}`;
  const pen = map.getContext("2d");
  const mapBase = document.createElement("canvas");
  mapBase.width = map.width;
  mapBase.height = map.height;
  const base = mapBase.getContext("2d");
  function mapZone(event) {
    const rect = map.getBoundingClientRect();
    const x = (event.clientX-rect.left)/rect.width*World.width;
    const y = (event.clientY-rect.top)/rect.height*World.height;
    return World.surfaceAt(x,y)===World.surface.water ? null : World.districtAt(x,y);
  }
  map.addEventListener("click",event=>jump(mapZone(event)));
  map.addEventListener("pointermove",event=>{
    const zone = mapZone(event);
    map.title = zone ? "传送至"+zone.name : "";
    map.style.cursor = zone ? "pointer" : "default";
  });
  let painted = false;
  let navigation = null;
  const mapAreas = ["#526944", "#47675a", "#537149", "#6f5f84", "#8b5741"];
  const surfaces = World.surface;
  const mapSurfaces = {[surfaces.trail]:"#888060",[surfaces.bank]:"#60877e",
    [surfaces.water]:"#2b667e",[surfaces.bridge]:"#d9a669"};

  function updateNavigation(timestamp) {
    const boss = Game.bossTarget(game);
    if (!boss) {
      navigation = null;
      return;
    }
    const {player, cleared} = game;
    const goal = {x: boss.x, y: boss.y};
    const last = navigation;
    if (last?.boss === boss && timestamp - last.checked < 175 &&
        distance(player, last.start) < .38 && distance(goal, last.goal) < .38) return;
    const start = {x:player.x, y:player.y};
    const route = World.route(start, goal, cleared);
    let length = 0;
    for (let i = 0; i < route.length; i++) length += distance(i ? route[i - 1] : start, route[i]);
    navigation = {boss, start, goal, route, length, checked: timestamp};
  }

  function updateMap() {
    if ($("field-panel").hidden) return;
    const {player} = game;
    if (!painted) {
      painted = true;
      base.fillStyle = "#121b15";
      base.fillRect(0, 0, map.width, map.height);
      for (let y=0;y<World.height;y++) {
        for (let x=0;x<World.width;x++) {
          const room = World.districtAt(x,y);
          const kind = World.surfaces[y*World.width+x];
          base.fillStyle = mapSurfaces[kind] || mapAreas[room.biome];
          base.fillRect(x*cell,y*cell,cell,cell);
        }
      }
      base.lineWidth = 1.6;
      for (const rise of World.rises) {
        base.beginPath();
        base.arc(rise.x*cell,rise.y*cell,rise.radius*cell,0,Math.PI*2);
        base.fillStyle = "#365d4caa";
        base.fill();
        base.strokeStyle = "#a0c29f";
        base.stroke();
        base.beginPath();
        base.arc(rise.x*cell,rise.y*cell,rise.radius*cell*.57,0,Math.PI*2);
        base.stroke();
      }
      base.textAlign = "center";
      base.font = 'bold 20px "PingFang SC", "Microsoft YaHei", system-ui';
      for (const room of World.arenas) {
        const x=(room.x+room.w/2)*cell, y=(room.y+room.h/2)*cell+31;
        base.lineWidth=4;
        base.strokeStyle="#18251e";
        base.strokeText(stages[room.stage].name,x,y);
        base.fillStyle="#ffebb7";
        base.fillText(stages[room.stage].name,x,y);
      }
      base.fillStyle = "#9ee6da";
      for (const region of World.regions) {
        base.fillRect(region.entry[0]*cell-3,region.entry[1]*cell-3,6,6);
      }
      base.globalAlpha = 1;
    }
    pen.drawImage(mapBase, 0, 0);
    if (navigation) {
      const {route} = navigation;
      if (route.length) {
        pen.beginPath();
        pen.moveTo(player.x * cell, player.y * cell);
        for (const point of route) pen.lineTo(point.x * cell, point.y * cell);
        pen.strokeStyle = "#161d16";
        pen.lineWidth = 7;
        pen.lineJoin = pen.lineCap = "round";
        pen.stroke();
        pen.strokeStyle = "#ffce77";
        pen.lineWidth = 3.5;
        pen.stroke();
      }
    }
    for (const boss of game.enemies) {
      if (!boss.boss) continue;
      pen.save();
      pen.translate(boss.x * cell, boss.y * cell);
      pen.rotate(Math.PI / 4);
      pen.fillStyle = "#ffce77";
      pen.strokeStyle = "#3a2411";
      pen.lineWidth = 2;
      pen.fillRect(-6,-6,12,12);
      pen.strokeRect(-6,-6,12,12);
      pen.restore();
    }
    pen.save();
    pen.translate(player.x * cell, player.y * cell);
    pen.rotate(player.angle);
    pen.beginPath();
    pen.moveTo(8, 0);
    pen.lineTo(-5, -4.5);
    pen.lineTo(-3, 0);
    pen.lineTo(-5, 4.5);
    pen.closePath();
    pen.fillStyle = "#dcfa99";
    pen.strokeStyle = "#141e13";
    pen.lineWidth = 1.4;
    pen.stroke();
    pen.fill();
    pen.restore();
  }

  const headings = ["前方", "右前方", "右侧", "右后方", "后方", "左后方", "左侧", "左前方"];
  const headingName = angle => headings[(Math.round(angle * 4 / Math.PI) + 8) % 8];
  const radar = $("radar");
  const scope = radar.getContext("2d");
  const radarRange = 16;

  function updateRadar() {
    const {player,enemies} = game;
    const contacts = enemies.filter(enemy => enemy.zone===currentZone && !enemy.boss && enemy.hp > 0);
    const bossStage = currentZone.stage !== undefined;
    const total = stages.reduce((sum,stage,i)=>sum+(World.districtFor(i)===currentZone ?
      Game.countFor(i)-Number(Boolean(stage.boss)) : 0),0);
    show($("remaining"), total ? `${bossStage ? "随从" : "小怪"} ${contacts.length} / ${total}` : "小怪 0");
    const center = radar.width / 2, edge = center - 13;
    scope.clearRect(0,0,radar.width,radar.height);
    scope.beginPath();
    scope.arc(center,center,edge,0,Math.PI*2);
    scope.fillStyle = "#26382b";
    scope.fill();
    scope.lineWidth = 2;
    scope.strokeStyle = "#829674";
    scope.stroke();
    scope.beginPath();
    scope.arc(center,center,edge*.5,0,Math.PI*2);
    scope.moveTo(center-edge,center);
    scope.lineTo(center+edge,center);
    scope.moveTo(center,center-edge);
    scope.lineTo(center,center+edge);
    scope.strokeStyle = "#6983678a";
    scope.lineWidth = 1.5;
    scope.stroke();
    scope.fillStyle = "#d9efaf";
    scope.beginPath();
    scope.moveTo(center,center-9);
    scope.lineTo(center+6,center+6);
    scope.lineTo(center,center+3);
    scope.lineTo(center-6,center+6);
    scope.fill();

    const directions = new Map();
    const boss = Game.bossTarget(game);
    const mark = (enemy,minRadius) => {
      const angle = angleDelta(angleTo(player,enemy),player.angle);
      const range = distance(player,enemy);
      const far = range>radarRange;
      const radius = far ? edge : Math.max(minRadius,range/radarRange*(edge-5));
      return {angle,range,far,radius,x:center+Math.sin(angle)*radius,y:center-Math.cos(angle)*radius};
    };
    const gold = boss && mark(boss,23);
    const occupied = gold ? [{...gold,gap:18}] : [];
    for (const contact of contacts) {
      const {angle,far,radius}=mark(contact,17);
      const direction = headingName(angle);
      directions.set(direction,(directions.get(direction) ?? 0) + 1);
      // Move overlapping dots along the same bearing; retain the hollow
      // symbol when a distant contact has to move in from the rim.
      let x,y;
      for (const offset of [0,12,-12,20,-20,32,-32,44,-44,56,-56]) {
        const r=radius+offset;
        if (r<15 || r>edge) continue;
        x=center+Math.sin(angle)*r;
        y=center-Math.cos(angle)*r;
        if (occupied.every(dot=>Math.hypot(x-dot.x,y-dot.y)>=dot.gap)) break;
      }
      occupied.push({x,y,gap:11});
      scope.beginPath();
      scope.arc(x,y,far ? 4.8 : 5.4,0,Math.PI*2);
      scope.fillStyle = far ? "#26382b" : "#fb876d";
      scope.fill();
      scope.lineWidth = 2;
      scope.strokeStyle = far ? "#ffc3a3" : "#4e231e";
      scope.stroke();
    }
    // The diamond gives the true bearing. The route arrow can point
    // elsewhere when the walkable path goes around an obstacle.
    let bearing = "";
    if (gold) {
      const {angle:delta,range,far,x,y}=gold;
      const pulse = .5+.5*Math.sin(game.time*5);
      scope.save();
      scope.translate(x,y);
      scope.beginPath();
      scope.arc(0,0,10+pulse*2,0,Math.PI*2);
      scope.strokeStyle="rgba(255,209,100,"+(.38+pulse*.39)+")";
      scope.lineWidth=2;
      scope.stroke();
      scope.rotate(Math.PI/4);
      scope.fillStyle=far?"#26382b":"#ffcf60";
      scope.fillRect(-6,-6,12,12);
      scope.strokeStyle="#251707";
      scope.lineWidth=5;
      scope.strokeRect(-6,-6,12,12);
      scope.strokeStyle="#ffda72";
      scope.lineWidth=2.5;
      scope.strokeRect(-6,-6,12,12);
      if (!far) {
        scope.fillStyle="#734114";
        scope.fillRect(-2.5,-2.5,5,5);
      }
      scope.restore();
      bearing=`，${boss.name}在${headingName(delta)}，直线距离${Math.max(1,Math.round(range))}米`;
    }
    const description = contacts.length ? Array.from(directions, ([name,count]) => `${name}${count}只`).join("，") : "无小怪";
    const label = `战斗雷达，${description}${bearing}`;
    if (radar.getAttribute("aria-label") !== label) radar.setAttribute("aria-label",label);
  }

  function hud() {
    const {player, enemies, time} = game;
    const boss = navigation?.boss;
    const aimed = Game.target(game, true);
    const engaged = aimed ?? enemies.find(e=>e.engaged && e.zone===currentZone && e.boss) ?? enemies.find(e=>e.engaged && e.zone===currentZone);
    show($("location"),World.districtAt(player.x,player.y).name);
    const height = World.elevation(player.x, player.y);
    const land = World.surfaceAt(player.x,player.y);
    const terrain = land===surfaces.bridge ? "木桥" :
      height>=.12 ? `${game.climbing ? "正在攀爬" : "高地"} · +${height.toFixed(1)} 米` :
      land===surfaces.bank ? "河岸" : "";
    $("elevation").hidden = !terrain;
    show($("elevation"),terrain);
    const shield=Game.effectiveGear(game,"shield");
    const block=$("block");
    block.disabled=!shield || !game.hp;
    block.title=shield ? shield.name+" · 正面格挡减伤 "+shield.amount+"%" : "需要装备可用的盾牌";
    block.setAttribute("aria-pressed",String(game.guarding));
    scene.parentElement.classList.toggle("guarding",game.guarding);
    skillButtons.forEach((button,i)=>{
      const skill=Game.playerSkills[i];
      const left=Math.max(0,game.skillReady[i]-time);
      button.disabled=left>0 || !game.hp;
      button.style.setProperty("--cooldown",`${left/skill.cooldown*100}%`);
      show($("skill-state-"+(i+1)),left ? Math.ceil(left)+" 秒" : skill.name);
      button.setAttribute("aria-label",`${i+1} ${skill.name}${left ? "，冷却中" : ""}`);
    });
    $("health").value = game.hp;
    show($("quiver-count"),Game.isBow(game) ?
      `${Gear.arrowNames[game.arrowType]} ${Gear.ammoCount(game,game.arrowType)} · 共 ${game.arrows}` :
      `箭矢 ${game.arrows}/${Gear.quiver}`);
    $("quiver").disabled = !Game.isBow(game) || Gear.ammoTypes.filter(type=>Gear.ammoCount(game,type)>0).length < 2;
    meleeButton.setAttribute("aria-pressed", String(game.activeWeapon === "weapon"));
    rangedButton.setAttribute("aria-pressed", String(game.activeWeapon === "ranged"));
    const weapon = Gear.item(game.equipped.weapon), bow = Gear.item(game.equipped.ranged);
    meleeButton.title = weapon ? `${weapon.name} · 耐久 ${Gear.durability(weapon,game.condition)}/${Gear.maxCondition(weapon)}` : "徒手";
    rangedButton.title = bow ? `${bow.name} · 耐久 ${Gear.durability(bow,game.condition)}/${Gear.maxCondition(bow)}` : "请先在背包装备弓";
    rangedButton.classList.toggle("broken",Boolean(bow && !Gear.usable(bow,game.condition)));
    show($("health-label"), `${game.hp} / ${game.maxHp}`);
    $("waypoint").hidden = !boss;
    if (boss) {
      show($("waypoint-name"), boss.name);
      const next = navigation.route[0];
      $("waypoint-arrow").hidden = !next;
      if (next) {
        const delta = angleDelta(angleTo(player, next), player.angle);
        $("waypoint-arrow").style.setProperty("--bearing", `${delta}rad`);
        const heading = headingName(delta);
        show($("waypoint-detail"), `${navigation.route.length > 1 ? "绕行" : ""}${heading} · 路程 ${Math.max(1, Math.round(navigation.length))} 米`);
      } else {
        show($("waypoint-detail"), "正在寻找可通行路线");
      }
    }
    crosshair.classList.toggle("in-reach", Boolean(aimed));
    scene.parentElement.classList.toggle("fighting",Boolean(engaged || game.framing?.blend>.1));
    const warning = game.hazards.find(hazard=>World.inside(hazard.zone,player.x,player.y) && !hazard.hit) ??
      enemies.filter(entry => entry.attack && !entry.attack.resolved).sort((a,b)=>a.attack.impact-b.attack.impact)[0]?.attack;
    const loot = nearbyLoot();
    const chest = loot ? null : Game.nearbyChest(game);
    const mushroom = loot || chest ? null : Game.nearbyMushroom(game);
    const pickup = $("pickup");
    pickup.hidden = (!loot && !chest && !mushroom) || isModal();
    const item = Gear.item(loot?.id);
    const upgrade = Gear.upgradeHint(item,game.equipped,game.condition);
    pickup.classList.toggle("upgrade",Boolean(upgrade || item?.relic));
    const highlight = item?.relic ? `✦ 首领遗物${upgrade ? " · "+upgrade : ""}` : upgrade ? `▲ 可升级 · ${upgrade}` : "";
    $("pickup-upgrade").hidden = !highlight;
    if (highlight) show($("pickup-upgrade"),highlight);
    if (loot) {
      show($("pickup-label"), item.kind === "ammo" ? `拾取${item.name} +${loot.amount ?? item.amount}` : `拾取 ${item.name}`);
    } else if (chest) show($("pickup-label"), "开启宝箱");
    else if (mushroom) show($("pickup-label"),`采摘蜜露菇 · 回复 ${Gear.item(mushroom.mushroom).dose} 生命`);
    updateRadar();
    const wounded = game.hp === 0 && !game.dead;
    const medicine = game.bag.find(id=>Gear.healing(Gear.item(id)));
    const stimulant = game.bag.some(id => Gear.item(id)?.kind === "speed");
    const boost = Math.max(0, Math.ceil(game.boostUntil - time));
    $("speed-shortcut").disabled = !stimulant || Boolean(boost) || game.hp <= 0;
    show($("speed-shortcut-label"), boost ? `×${Gear.stimulant.multiplier} · ${boost} 秒` : "体力药");
    $("potion-shortcut").disabled = !medicine || game.hp >= game.maxHp || game.dead;
    show($("potion-shortcut-label"),medicine ? `${Gear.item(medicine).kind === "food" ? "蜜露菇" : "药水"} +${Gear.item(medicine).dose}` : "恢复");
    show($("attack-touch"), Game.isBow(game) ? "➶" : "⚔");
    const msg = warning ? `${warning.ranged ? "远程技能" : "闪开"} · ${warning.name}` : time < messageUntil ? notice : wounded ?
      medicine ? "生命为 0 · 按 R 或打开背包使用药水" : "生命为 0 · 拾取身旁的急救药再使用" : "";
    $("scene-message").hidden = !msg;
    $("scene-message").classList.toggle("warning", Boolean(warning));
    show($("scene-message"), msg);
    $("enemy-hud").hidden = !engaged;
    if (engaged) {
      show($("combat-name"), `${engaged.name}　${engaged.hp} / ${engaged.maxHp}`);
      $("combat-hp").max = engaged.maxHp;
      $("combat-hp").value = engaged.hp;
      const effects = Object.keys(engaged.effects ?? {}).map(key => Gear.elements[key].effect);
      $("combat-effect").hidden = !effects.length;
      show($("combat-effect"), effects.join(" · "));
    }
  }

  function syncBagCount() {
    const count = `${game.bag.length}/${Gear.capacity}`;
    show($("bag-count"), count);
    show($("bag-capacity"), count);
    $("health").max = game.maxHp;
  }

  function nearbyLoot() {
    return Gear.nearby(game, entry => World.sight(game.player.x, game.player.y, entry.x, entry.y, game.cleared));
  }

  function pickupLoot() {
    const entry = nearbyLoot();
    if (!entry) {
      const treasure = Game.openChest(game, Game.nearbyChest(game));
      if (!treasure) {
        const picked = Game.harvest(game,Game.nearbyMushroom(game));
        if (!picked) return;
        notice = picked === "full" ? "药剂栏已满 · 蜜露菇仍可采摘" : "已采摘蜜露菇 · 按 R 或在背包食用";
        if (picked !== "full") {
          storeProgress();
          syncBagCount();
          audioEvent("pickup");
        }
        messageUntil = game.time + 2.8;
        lastHud = -Infinity;
        return;
      }
      syncProgress();
      notice = `宝箱已开启 · ${Gear.item(treasure.id).name}`;
      messageUntil = game.time + 2.8;
      lastHud = -Infinity;
      storeProgress();
      audioEvent("chest");
      return;
    }
    const result = Gear.pickup(game, entry);
    if (result === "missing") return;
    const item = Gear.item(entry.id);
    if (result === "quiver") notice = "箭袋已满 · 箭束仍在地上";
    else if (result === "full") notice = `${Gear.section(item).label}已满 · 物品仍在地上`;
    else {
      const upgrade = Gear.upgradeHint(item,game.equipped,game.condition);
      notice = typeof result === "number" ? `补充 ${result} 支${Gear.arrowNames[item.element ?? "plain"]}` :
        `已拾取 ${item.name}${upgrade ? ` · 可升级 ${upgrade}` : ""}`;
      storeProgress();
      syncBagCount();
      audioEvent("pickup");
    }
    messageUntil = game.time + 2.6;
  }

  function itemCard(id, slot) {
    const item = Gear.item(id);
    const card = document.createElement("div");
    card.className = `item-card${item ? "" : " empty"}`;
    const title = document.createElement("div");
    const name = document.createElement("strong");
    name.className = "item-name";
    name.textContent = item ? `${item.icon} ${item.name}` : slot ? `${slot.icon} ${slot.label}` : "空格";
    if (item) name.style.setProperty("--item-color", item.color);
    const stat = document.createElement("small");
    stat.className = "item-stat";
    if (item?.kind === "speed") {
      stat.textContent = `${speedText} · ${Gear.stimulant.duration} 秒`;
    } else {
      stat.textContent = item ? `${item.stat} +${item.amount}${item.slot==="shield" ? "%" : ""}` : "未装备";
      if (item?.form) {
        const form=Gear.meleeForms[item.form];
        stat.textContent+=` · ${form.reach.toFixed(1)} 米${form.hits>1 ? " · 可横扫多个敌人" : ""}`;
      }
    }
    title.append(name, stat);
    if (item?.slot) {
      const max = Gear.maxCondition(item), value = Gear.durability(item,game.condition);
      const condition = document.createElement("small");
      condition.className = "item-stat";
      condition.textContent = value ? `耐久 ${value}/${max}` : "已损坏 · 回营地修理";
      const bar = document.createElement("progress");
      bar.className = "item-durability";
      bar.max = max;
      bar.value = value;
      bar.setAttribute("aria-label",`${item.name}耐久`);
      if (value <= max*.2) condition.classList.add("condition-low");
      title.append(condition,bar);
    }
    if (item?.relic) {
      const mark = document.createElement("small");
      mark.className = "relic-stat";
      mark.textContent = "✦ 首领遗物";
      title.append(mark);
    }
    if (item?.element) {
      const element = Gear.elements[item.element];
      const effect = document.createElement("small");
      effect.className = "item-stat";
      effect.style.color = element.color;
      effect.textContent = `${element.effect} · 持续 ${element.interval * element.ticks} 秒`;
      title.append(effect);
    }
    card.append(title);
    if (!item) return card;
    const actions = document.createElement("div");
    actions.className = "item-buttons";
    const add = (label, action) => {
      const button = document.createElement("button");
      button.className = "secondary";
      button.type = "button";
      button.dataset.action = action;
      button.dataset.id = id;
      button.textContent = label;
      button.setAttribute("aria-label", `${label}${item.name}`);
      actions.append(button);
    };
    if (slot) add("卸下", "unequip");
    else {
      if (Gear.section(item).key === "potion") add(item.kind === "food" ? "食用" : "使用", "drink");
      else add("装备", "equip");
      add("放到地上", "drop");
    }
    card.append(actions);
    return card;
  }

  function drinkPotion(id) {
    const item = Gear.item(id);
    const amount = Gear.usePotion(game, id);
    if (!amount) {
      if (game.dead) return "先返回营地，再使用药水";
      if (item.kind === "speed") return game.hp <= 0 ? "请先恢复生命" : "体力药剂仍在生效";
      return "生命已满";
    }
    storeProgress();
    syncBagCount();
    audioEvent("drink");
    notice = item.kind === "speed" ? `${speedText} · ${amount} 秒` :
      `${item.kind === "food" ? "食用" : "使用"}${item.name} · 恢复 ${amount} 点生命`;
    messageUntil = game.time + 2.7;
    return notice;
  }

  function quickDrink(kind = "potion") {
    if (isModal()) return;
    const id = game.bag.find(entry=>kind === "potion" ? Gear.healing(Gear.item(entry)) : Gear.item(entry)?.kind === kind);
    if (id) notice = drinkPotion(id);
    else notice = kind === "speed" ? "背包里没有体力药剂" : "背包里没有恢复药水或蜜露菇";
    messageUntil = game.time + 2.7;
    lastHud = -Infinity;
  }

  function switchWeapon(slot) {
    if (isModal()) return;
    const previous = game.activeWeapon;
    if (Game.selectWeapon(game, slot)) {
      if (previous === slot) return;
      notice = `已切换 ${Game.currentWeapon(game)?.name ?? "徒手"}`;
      audioEvent("click");
      storeProgress();
    } else {
      notice = game.equipped.ranged ? "弓已损坏，回营地修理" : "请先在背包装备弓";
    }
    messageUntil = game.time + 1.9;
    lastHud = -Infinity;
    scene.focus({ preventScroll: true });
  }

  function cycleArrow() {
    if (isModal() || !Game.isBow(game)) return;
    const available = Gear.ammoTypes.filter(type=>Gear.ammoCount(game,type)>0);
    if (available.length < 2) return;
    const next = (available.indexOf(game.arrowType)+1)%available.length;
    Gear.selectArrow(game,available[next]);
    lastHud = -Infinity;
    storeProgress();
    scene.focus({preventScroll:true});
  }

  function renderBag() {
    syncBagCount();
    $("equipped-list").replaceChildren(...Gear.slots.map(slot => itemCard(game.equipped[slot.key], slot)));
    $("bag-grid").replaceChildren(...Gear.compartments.map(section => {
      const group = document.createElement("section");
      const title = document.createElement("h3");
      const items = Gear.contents(game.bag, section.key);
      title.textContent = `${section.label} · ${items.length}/${section.capacity}`;
      group.append(title);
      const list = document.createElement("div");
      list.className = "compartment-items";
      if (items.length) list.append(...items.map(id => itemCard(id)));
      else {
        const empty = document.createElement("p");
        empty.className = "compartment-empty";
        empty.textContent = "暂无物品";
        list.append(empty);
      }
      group.append(list);
      return group;
    }));
    const ammo = Gear.ammoTypes.map(type=>`${Gear.arrowNames[type]} ${Gear.ammoCount(game,type)}`).join(" · ");
    show($("bag-stats"),`攻击 ${game.power}　格挡减伤 ${game.blockPercent}%　生命上限 ${game.maxHp}　${ammo}`);
  }

  function toggleBag() {
    if (finaleUntil) return;
    const dialog = $("bag-dialog");
    if (dialog.open) { dialog.close(); return; }
    if (document.querySelector("dialog[open]")) return;
    clearInput();
    releasePointer();
    renderBag();
    show($("bag-note"), "战斗已暂停 · 已穿戴装备独立存放");
    dialog.showModal();
  }

  $("bag-dialog").addEventListener("click", event => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const { action, id } = button.dataset;
    const item = Gear.item(id);
    const previousWeapon = Game.currentWeapon(game)?.id;
    let note = "";
    if (action === "drink") note = drinkPotion(id);
    if (action === "equip" && Gear.equip(game, id)) {
      if (item.slot === "weapon" || item.slot === "ranged") Game.selectWeapon(game, item.slot);
      note = `已装备 ${item.name}`;
    }
    if (action === "drop" && Game.dropLoot(game, id)) note = `已把 ${item.name} 放到地上`;
    if (action === "unequip") {
      const result = Gear.unequip(game, item.slot);
      if (result === "full") {
        show($("bag-note"), `${Gear.section(item).label}已满，请先腾出一个空格`);
        return;
      }
      if (result === "removed") note = `已卸下 ${item.name}`;
    }
    if (!note) return;
    if (!game.dead) Game.stats(game);
    if (Game.currentWeapon(game)?.id !== previousWeapon && game.slash?.skill===undefined) game.slash = null;
    renderBag();
    storeProgress();
    show($("bag-note"), note);
    $("bag-close").focus({ preventScroll: true });
    audioEvent("click");
  });

  $("repair").addEventListener("click",()=>{
    const repaired = Game.repairGear(game);
    if (repaired === null) {
      show($("bag-note"),"回到地图上青色方块标记的营地即可修理");
      return;
    }
    show($("bag-note"),repaired ? `已修复 ${repaired} 件装备` : "装备耐久已满");
    renderBag();
    storeProgress();
  });

  function clearInput() {
    held.clear();
    taps.clear();
    touch.clear();
    gesture = null;
    viewAngle = 0;
    viewPitch = 0;
    buttons.forEach(button => button.classList.remove("is-held"));
  }

  function releasePointer() {
    if (document.pointerLockElement === scene) document.exitPointerLock();
  }

  function endScreen(victory) {
    clearInput();
    releasePointer();
    $("end-screen").hidden = false;
    show($("end-title"), victory ? "远征通关" : "骑士倒下了");
    show($("end-copy"), victory ? "蝎子王已被击败！继续探索可拾取蝎尾毒刃，挑战其余敌人。" : "返回营地后仍是 0 生命，使用背包里的药水或拾取营地急救药。");
    show($("resume"), victory ? "继续探索" : "返回营地");
    $("resume").focus();
  }

  function eventQueue() {
    for (const event of game.events.splice(0)) {
      audioEvent(event.type);
      if (["hit","block","skill","arrow","strike","break","respawn"].includes(event.type)) storeProgress();
      if (event.type==="block") {
        notice=`盾牌格挡 · 受到 ${event.amount} 点伤害`;
        messageUntil=game.time+1.1;
      }
      if (event.type==="skill") {
        notice=event.name;
        messageUntil=game.time+.85;
      }
      if (event.type === "break") {
        notice = `${event.name}已损坏 · 回营地修理`;
        messageUntil = game.time + 4;
      }
      if (event.type === "empty") {
        notice = "箭矢用完了 · 寻找箭束或切换近战武器";
        messageUntil = game.time + 2.6;
      }
      if (event.type === "loot") {
        storeProgress();
        if (event.relic) syncProgress();
        notice = event.relic && event.id ? `✦ 首领奖励 · ${Gear.item(event.id).name}` : `击败${event.name}${event.id ? " · 掉落 "+Gear.item(event.id).name : ""}`;
        messageUntil = game.time + 2.9;
      }
      if (event.type === "clear" || event.type === "victory") {
        storeProgress();
        syncProgress();
        notice = event.relic ? `✦ 首领奖励 · ${Gear.item(event.relic).name}` :
          `${event.name}已全部击败 · 升至 Lv.${game.cleared+1}`;
        messageUntil = game.time + 3.6;
      }
      if (event.type === "victory" || event.type === "defeat") {
        storeProgress(true);
        if (event.type==="victory") {
          clearInput();
          releasePointer();
          finaleUntil=game.time+.94;
        } else endScreen(false);
      }
    }
  }

  function frame(timestamp) {
    requestAnimationFrame(frame);
    const dt = lastTick === undefined ? 1 / 60 : (timestamp - lastTick) / 1000;
    lastTick = timestamp;
    if (document.hidden) return;
    if (finaleUntil) {
      // Let the final fall play before the result panel covers the scene.
      // Combat is paused, so guards cannot deal damage during this shot.
      game.time+=Math.min(.05,dt);
      Game.advanceEffects(game);
      if (timestamp-lastPaint>=30) {
        lastPaint=timestamp;
        view.render(game);
      }
      if (game.time>=finaleUntil) {
        finaleUntil=0;
        endScreen(true);
      }
      return;
    }
    const paused = isModal();
    if (!paused) {
      const controls = new Set([...held].map(code => keys[code]));
      touch.forEach(action => controls.add(action));
      const active = key => Number(controls.has(key) || taps.has(key));
      const direction = (positive, negative) => Number(controls.has(positive)) - Number(controls.has(negative));
      const nudge = (positive, negative) => Number(taps.has(positive)) - Number(taps.has(negative));
      const skill=Game.playerSkills.findIndex((_,i)=>taps.has("skill"+(i+1)));
      Game.step(game, {
        forward: active("forward") - active("back"), side: active("strafeRight") - active("strafeLeft"),
        turn: direction("lookRight", "lookLeft"), tilt: direction("lookUp", "lookDown"),
        turnTap: nudge("lookRight", "lookLeft"), tiltTap: nudge("lookUp", "lookDown"),
        attack: active("attack"), block:active("block"), skill, dash: taps.has("dash"),
        look: viewAngle, pitch: viewPitch, viewRatio: view.ratio(), viewHeight: view.height(),
      }, dt);
      if (taps.has("pickup") && !game.dead) pickupLoot();
      taps.clear();
      viewAngle = viewPitch = 0;
      eventQueue();
      if (currentZone !== World.districtAt(game.player.x,game.player.y)) {
        syncProgress();
        storeProgress();
      }
    }
    if (!paused || needsPaint) updateNavigation(timestamp);
    if (timestamp - lastMap > 150) {
      lastMap = timestamp;
      if (!paused || needsPaint) updateMap();
    }
    if (timestamp - lastHud > 88 || needsPaint) {
      lastHud = timestamp;
      if (!paused || needsPaint) hud();
    }
    const animating = game.skillEffects.length || game.shieldRaise>.02 || game.slash?.end > game.time || game.dodge > game.time || game.impacts.length ||
      game.corpses.some(body => game.time-body.fall < .86);
    const fast = held.size || touch.size || game.walking > .05 || game.projectiles.length || game.bolts.length || game.enemies.some(enemy => enemy.engaged);
    const interval = animating && paintCost < 13 ? 16 : fast || animating ? 32 : 60;
    if (needsPaint || !paused && timestamp - lastPaint >= interval) {
      lastPaint = timestamp;
      const started = performance.now();
      view.render(game);
      paintCost = paintCost ? paintCost * .86 + (performance.now() - started) * .14 : performance.now() - started;
      if (timestamp > nextScaleCheck) {
        nextScaleCheck = timestamp + 1250;
        const desired = paintCost > 22 ? Math.max(.56, renderScale - .12) : paintCost < 11 ? Math.min(1, renderScale + .07) : renderScale;
        if (desired !== renderScale) {
          renderScale = desired;
          view.setScale(renderScale);
        }
      }
      needsPaint = false;
    }
  }

  function toggleMap() {
    const panel = $("field-panel");
    panel.hidden = !panel.hidden;
    panel.closest(".game-grid").classList.toggle("map-hidden", panel.hidden);
    $("toggle-map").setAttribute("aria-expanded", String(!panel.hidden));
    updateMap();
  }

  function togglePerspective() {
    if (isModal()) return;
    game.thirdPerson = !game.thirdPerson;
    $("perspective").setAttribute("aria-pressed", String(game.thirdPerson));
    needsPaint = true;
    storeProgress();
    scene.focus({preventScroll:true});
  }

  document.addEventListener("keydown", event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.code === "KeyB" && !event.repeat) {
      event.preventDefault();
      toggleBag();
      return;
    }
    if (isModal()) return;
    if (event.code === "KeyV" && !event.repeat) {
      event.preventDefault();
      togglePerspective();
      return;
    }
    if (!event.repeat && (event.code==="KeyZ" || event.code==="KeyX")) {
      event.preventDefault();
      switchWeapon(event.code==="KeyZ" ? "weapon" : "ranged");
      return;
    }
    if (event.code === "KeyR" && !event.repeat) {
      event.preventDefault();
      quickDrink();
      return;
    }
    if (event.code === "KeyT" && !event.repeat) {
      event.preventDefault();
      quickDrink("speed");
      return;
    }
    if (event.code === "KeyF" && !event.repeat) {
      event.preventDefault();
      cycleArrow();
      return;
    }
    if (event.code === "KeyM" && !event.repeat) {
      event.preventDefault();
      toggleMap();
      return;
    }
    const action = keys[event.code];
    if (!action || event.code === "Space" && event.target instanceof HTMLButtonElement) return;
    event.preventDefault();
    held.add(event.code);
    if (!event.repeat) taps.add(action);
  });
  document.addEventListener("keyup", event => held.delete(event.code));
  window.addEventListener("blur", clearInput);
  document.addEventListener("visibilitychange", () => {
    clearInput();
    lastTick = undefined;
    if (document.hidden) storeProgress(true);
    else needsPaint = true;
  });

  scene.addEventListener("pointerdown", event => {
    if (event.button !== 0 || isModal()) return;
    scene.focus({ preventScroll: true });
    if (document.pointerLockElement === scene) {
      taps.add("attack");
      return;
    }
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: 0 };
    scene.setPointerCapture(event.pointerId);
  });
  scene.addEventListener("pointermove", event => {
    if (!gesture || gesture.id !== event.pointerId || document.pointerLockElement === scene) return;
    const dx = event.clientX - gesture.x, dy = event.clientY - gesture.y;
    gesture.x = event.clientX;
    gesture.y = event.clientY;
    gesture.moved += Math.abs(dx) + Math.abs(dy);
    viewAngle += dx * .0063 * Game.turnMultiplier;
    viewPitch -= dy * .0024 * Game.turnMultiplier;
  });
  scene.addEventListener("pointerup", event => {
    if (gesture?.id !== event.pointerId) return;
    if (gesture.moved <= 5) taps.add("attack");
    gesture = null;
  });
  scene.addEventListener("pointercancel", () => { gesture = null; });
  document.addEventListener("mousemove", event => {
    if (document.pointerLockElement !== scene) return;
    viewAngle += event.movementX * .00315 * Game.turnMultiplier;
    viewPitch -= event.movementY * .0019 * Game.turnMultiplier;
  });
  document.addEventListener("pointerlockchange", () => {
    show($("look"), document.pointerLockElement === scene ? "Esc 退出视角" : "鼠标视角");
  });

  function fallbackLook() {
    notice = "拖动画面，或用方向键转动视角";
    messageUntil = game.time + 3;
  }
  document.addEventListener("pointerlockerror", fallbackLook);
  $("look").addEventListener("click", () => {
    scene.focus({ preventScroll: true });
    if (document.pointerLockElement === scene) { releasePointer(); return; }
    try {
      if (scene.requestPointerLock) scene.requestPointerLock()?.catch(fallbackLook);
      else fallbackLook();
    } catch { fallbackLook(); }
  });

  for (const button of buttons) {
    const action = button.dataset.control;
    button.addEventListener("pointerdown", event => {
      if (event.button !== 0) return;
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      touch.set(event.pointerId, action);
      taps.add(action);
      button.classList.add("is-held");
    });
    for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) {
      button.addEventListener(name, event => {
        touch.delete(event.pointerId);
        if (![...touch.values()].includes(action)) button.classList.remove("is-held");
      });
    }
    button.addEventListener("click", event => { if (event.detail === 0) taps.add(action); });
  }

  const updateSound = () => {
    const text = sound ? "关闭音效" : "开启音效";
    $("sound").title = text;
    $("sound").setAttribute("aria-label", text);
    $("sound").setAttribute("aria-pressed", String(sound));
  };
  $("sound").addEventListener("click", () => { sound = !sound; save(soundKey, sound); updateSound(); audioEvent("click"); });
  $("toggle-map").addEventListener("click", toggleMap);
  $("perspective").addEventListener("click", togglePerspective);
  meleeButton.addEventListener("click", () => switchWeapon("weapon"));
  rangedButton.addEventListener("click", () => switchWeapon("ranged"));
  $("quiver").addEventListener("click",cycleArrow);
  $("bag-toggle").addEventListener("click", toggleBag);
  $("scene-bag").addEventListener("click", toggleBag);
  $("bag-close").addEventListener("click", toggleBag);
  $("pickup").addEventListener("click", pickupLoot);
  $("potion-shortcut").addEventListener("click", () => quickDrink());
  $("speed-shortcut").addEventListener("click", () => quickDrink("speed"));
  $("bag-dialog").addEventListener("close", () => {
    if ($("end-screen").hidden) scene.focus({ preventScroll: true });
    else $("resume").focus({ preventScroll: true });
  });
  $("help").addEventListener("click", () => { clearInput(); releasePointer(); $("help-dialog").showModal(); });
  $("reset").addEventListener("click", () => {
    clearInput();
    releasePointer();
    $("reset-dialog").returnValue = "";
    $("reset-dialog").showModal();
  });
  $("reset-dialog").addEventListener("close", () => {
    if ($("reset-dialog").returnValue !== "reset") return;
    game = Game.create();
    finaleUntil=0;
    storeProgress(true);
    $("end-screen").hidden = true;
    messageUntil = 0;
    syncProgress();
    scene.focus({ preventScroll: true });
  });
  $("resume").addEventListener("click", () => {
    if (game.dead) {
      game = Game.create(Game.snapshot(game));
      storeProgress(true);
    }
    $("end-screen").hidden = true;
    clearInput();
    messageUntil = 0;
    syncProgress();
    scene.focus({ preventScroll: true });
  });

  updateSound();
  syncProgress();
  storeProgress();
  requestAnimationFrame(frame);
})();
