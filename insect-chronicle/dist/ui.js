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
  const saveKey = "insect-chronicle-raid-v1";
  const previousKeys = [];
  const soundKey = "insect-chronicle-sound-v1";
  const read = (key) => {
    try { return localStorage.getItem(key); } catch { return null; }
  };
  const save = (key, value) => {
    try { localStorage.setItem(key, String(value)); return true; } catch {
      $("save-status").textContent = "进度仅保留在当前页面";
      return false;
    }
  };
  const removeKey = (key) => {
    try { localStorage.removeItem(key); } catch {}
  };
  const manualSlotKeys = ["insect-chronicle-raid-slot-1", "insect-chronicle-raid-slot-2", "insect-chronicle-raid-slot-3"];
  function parseRecord(raw) {
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return null;
      if (parsed.data && typeof parsed.data === "object") return parsed;
      return { savedAt: parsed.savedAt || 0, data: parsed };
    } catch { return null; }
  }
  function makeRecord(state) {
    const snap = Game.snapshot(state);
    const zone = Game.isInLobby(state) ? "开局大厅" : World.districtAt(state.player.x, state.player.y).name;
    return {
      savedAt: Date.now(),
      summary: {
        zone,
        coins: state.coins,
        totalVal: Game.totalTreasureValue(state),
        raidTarget: state.raidTarget,
        raidRemaining: state.raidRemaining,
        leftLobby: state.leftLobby,
        raidWon: state.raidWon,
        opened: state.opened.length,
        chests: state.chests.length,
        hp: state.hp,
        maxHp: state.maxHp,
      },
      data: snap,
    };
  }
  function readProgress() {
    for (const key of [saveKey, ...previousKeys]) {
      const rec = parseRecord(read(key));
      if (rec?.data) return rec.data;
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
    save(saveKey, JSON.stringify(makeRecord(game)));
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
  const isModal = () => finaleUntil>0 || $("bag-dialog").open || $("shop-dialog")?.open || $("save-dialog")?.open || $("help-dialog").open ||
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

  const formatCoins = n => Math.floor(n).toLocaleString();
  const formatTime = sec => {
    const s = Math.max(0, Math.ceil(sec));
    return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  };
  const chestTierInfo = tier => World.chestTiers.find(t => t.key === tier) ?? World.chestTiers[0];

  function jump(zone, point) {
    if (isModal() || !zone) return;
    if (point && distance(point, World.lobby) <= World.lobby.radius + 4) {
      goLobby();
      return;
    }
    const tx = point ? point.x : zone.x + zone.w / 2;
    const ty = point ? point.y : zone.y + zone.h / 2;
    if (!Game.isExplored(game, tx, ty)) {
      notice = "该区域尚在黑幕迷雾中，请步行探索揭开地图";
      messageUntil = game.time + 2.2;
      return;
    }
    if (!Game.travel(game,zone)) {
      notice = game.hp ? "落点附近有敌人，请稍后再试" : "先使用恢复物品";
    } else {
      if (!Game.isInLobby(game) && !game.leftLobby) {
        game.leftLobby = true;
        notice = "已离开开局大厅 · 8 分钟摸金倒计时开始！随时可回大厅买卖装备与宝物";
      } else {
        notice = "已抵达 · " + zone.name;
      }
      Game.revealFog(game, game.player.x, game.player.y, 13);
      clearInput();
      releasePointer();
      syncProgress();
      storeProgress();
      audioEvent("click");
      scene.scrollIntoView({block:"nearest"});
      scene.focus({preventScroll:true});
    }
    messageUntil = game.time + 2.0;
  }

  function goLobby() {
    if (isModal()) return;
    if (Game.isInLobby(game)) {
      toggleShop();
      return;
    }
    if (!Game.returnToLobby(game)) {
      notice = "当前无法返回大厅";
      messageUntil = game.time + 1.8;
      return;
    }
    clearInput();
    releasePointer();
    syncProgress();
    storeProgress();
    audioEvent("click");
    notice = "已返回开局大厅 · 按 G 可购买装备与出售宝物";
    messageUntil = game.time + 3.2;
    scene.focus({ preventScroll: true });
  }

  const roster = World.arenas.map(room => {
    const stage=stages[room.stage];
    const drop = Gear.item(Gear.bossTreasures[room.biome]);
    const tile = document.createElement("li");
    tile.className = stage.final ? "boss final" : stage.boss ? "boss" : "";
    const icon = document.createElement("span");
    icon.className = "creature";
    icon.setAttribute("aria-hidden", "true");
    changeSprite(icon, stage.sprite);
    const label = document.createElement("span");
    label.className = "tile-name";
    label.textContent = `${stage.name} · ${drop.rarityLabel}宝`;
    label.style.color = drop.color;
    const button = document.createElement("button");
    button.type = "button";
    button.title = `${stage.name}掉落 [${drop.rarityLabel}]${drop.name}（¥${formatCoins(drop.value)}）`;
    button.append(icon,label);
    button.addEventListener("click",()=>jump(room));
    tile.append(button);
    $("roster").append(tile);
    return {tile,room,stage,drop};
  });

  let currentZone;
  function syncProgress() {
    $("perspective").setAttribute("aria-pressed", String(game.thirdPerson));
    currentZone = World.districtAt(game.player.x,game.player.y);
    const totalVal = Game.totalTreasureValue(game);
    $("progress").max = game.raidTarget;
    $("progress").value = Math.min(game.raidTarget, totalVal);
    show($("progress-text"), `${formatCoins(totalVal)} / ${formatCoins(game.raidTarget)}`);
    show($("coins-text"), formatCoins(game.coins));
    show($("panel-stage"), "宝箱 "+game.opened.length+" / "+game.chests.length);
    const inLobby = Game.isInLobby(game);
    const discoveredBoss = game.enemies.find(e => e.boss && Game.isExplored(game, e.x, e.y));
    if (inLobby) {
      show($("objective-label"), game.leftLobby ? "开局大厅 · 交易点" : "开局大厅 · 备战阶段");
      show($("enemy-name"), "按 G 买卖装备与宝物");
      show($("objective-region"), `当前钱币 ¥${formatCoins(game.coins)} · 背包宝物 ¥${formatCoins(Gear.heldTreasureValue(game))}`);
      show($("enemy-copy"), game.leftLobby
        ? "已回到开局大厅：可随时出售宝物换钱、购买更强装备并免费修理。"
        : "你拥有 10 万开局钱币！在大厅可随时买卖装备与宝物，走出大厅即启动 8 分钟倒计时。");
      changeSprite($("enemy-portrait"), 9);
    } else if (discoveredBoss) {
      const bDrop = Gear.item(Gear.bossTreasures[discoveredBoss.zone.biome]);
      show($("objective-label"), `已发现首领 · 掉落${bDrop.rarityLabel}宝`);
      show($("enemy-name"), discoveredBoss.name);
      show($("objective-region"), `${discoveredBoss.zone.name} · 掉落 ${bDrop.name}（¥${formatCoins(bDrop.value)}）`);
      show($("enemy-copy"), `生命 ${discoveredBoss.maxHp} · 攻击 ${discoveredBoss.atk} · ${Game.signatures[discoveredBoss.zone.biome][0]}`);
      changeSprite($("enemy-portrait"), discoveredBoss.sprite);
    } else {
      show($("objective-label"), "迷雾摸金探索中");
      show($("enemy-name"), "搜寻宝箱与首领");
      show($("objective-region"), `${currentZone.name} · 背包宝物 ¥${formatCoins(Gear.heldTreasureValue(game))}`);
      show($("enemy-copy"), "木箱出绿宝、银箱出蓝宝、金箱出紫宝；小怪不掉宝物，击败首领必掉金/红高价宝物！");
      changeSprite($("enemy-portrait"), 9);
    }
    show($("level"), `Lv.${game.cleared + 1}`);
    $("health").max = game.maxHp;
    roster.forEach(({tile,room,stage,drop}) => {
      const cleared = Game.completed(game,room.stage);
      const discovered = Game.isExplored(game, room.x + room.w / 2, room.y + room.h / 2);
      tile.classList.toggle("active", room === currentZone);
      tile.classList.toggle("cleared", cleared);
      tile.classList.toggle("undiscovered", !discovered && !cleared);
      tile.firstChild.setAttribute("aria-label", `${stage.name}，掉落${drop.rarityLabel}阶宝物${drop.name}${cleared ? "，已击败" : discovered ? "，已探索" : "，未探索"}`);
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
  const fogCanvas = document.createElement("canvas");
  fogCanvas.width = Game.fogWidth;
  fogCanvas.height = Game.fogHeight;
  const fogCtx = fogCanvas.getContext("2d");
  let renderedFogVersion = -1;

  function mapPoint(event) {
    const rect = map.getBoundingClientRect();
    const x = (event.clientX-rect.left)/rect.width*World.width;
    const y = (event.clientY-rect.top)/rect.height*World.height;
    return { x, y, zone: World.surfaceAt(x,y)===World.surface.water ? null : World.districtAt(x,y) };
  }
  map.addEventListener("click",event=>{
    const pt = mapPoint(event);
    jump(pt.zone, pt);
  });
  map.addEventListener("pointermove",event=>{
    const pt = mapPoint(event);
    const nearLobby = distance(pt, World.lobby) <= World.lobby.radius + 4;
    const explored = nearLobby || Game.isExplored(game, pt.x, pt.y);
    map.title = nearLobby ? "返回开局大厅" : !explored ? "未探索区域（黑幕）" : pt.zone ? "传送至" + pt.zone.name : "";
    map.style.cursor = (nearLobby || (explored && pt.zone)) ? "pointer" : "default";
  });
  let painted = false;
  let navigation = null;
  const mapAreas = ["#526944", "#47675a", "#537149", "#6f5f84", "#8b5741"];
  const surfaces = World.surface;
  const mapSurfaces = {[surfaces.trail]:"#888060",[surfaces.bank]:"#60877e",
    [surfaces.water]:"#2b667e",[surfaces.bridge]:"#d9a669"};

  function updateNavigation(timestamp) {
    // Only navigate to already-discovered Bosses, OR guide player back to Opening Lobby when carrying treasures!
    const discovered = game.enemies.filter(e => e.boss && Game.isExplored(game, e.x, e.y));
    const boss = discovered.sort((a, b) => distance(game.player, a) - distance(game.player, b))[0] ?? null;
    const wantLobby = !boss && !Game.isInLobby(game) && Gear.heldTreasureValue(game) > 0;
    if (!boss && !wantLobby) {
      navigation = null;
      return;
    }
    const {player, cleared} = game;
    const goal = boss ? {x: boss.x, y: boss.y} : {x: World.lobby.x, y: World.lobby.y};
    const label = boss ? boss.name : "开局大厅（卖宝）";
    const last = navigation;
    if (last?.label === label && timestamp - last.checked < 175 &&
        distance(player, last.start) < .38 && distance(goal, last.goal) < .38) return;
    const start = {x:player.x, y:player.y};
    const route = World.route(start, goal, cleared);
    let length = 0;
    for (let i = 0; i < route.length; i++) length += distance(i ? route[i - 1] : start, route[i]);
    navigation = {boss, label, start, goal, route, length, checked: timestamp};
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
      base.fillStyle = "#9ee6da";
      for (const region of World.regions) {
        base.fillRect(region.entry[0]*cell-3,region.entry[1]*cell-3,6,6);
      }
      base.globalAlpha = 1;
    }
    pen.drawImage(mapBase, 0, 0);
    // Draw opening lobby sanctuary ring
    pen.save();
    pen.beginPath();
    pen.arc(World.lobby.x * cell, World.lobby.y * cell, World.lobby.radius * cell, 0, Math.PI * 2);
    pen.fillStyle = "rgba(255,216,107,.24)";
    pen.fill();
    pen.strokeStyle = "#ffd86b";
    pen.lineWidth = 2.4;
    pen.stroke();
    pen.textAlign = "center";
    pen.font = 'bold 16px "PingFang SC", "Microsoft YaHei", system-ui';
    pen.lineWidth = 3.5;
    pen.strokeStyle = "#121a12";
    pen.strokeText("大厅", World.lobby.x * cell, World.lobby.y * cell - World.lobby.radius * cell - 4);
    pen.fillStyle = "#ffe698";
    pen.fillText("大厅", World.lobby.x * cell, World.lobby.y * cell - World.lobby.radius * cell - 4);
    pen.restore();

    if (navigation?.route.length) {
      pen.beginPath();
      pen.moveTo(player.x * cell, player.y * cell);
      for (const point of navigation.route) pen.lineTo(point.x * cell, point.y * cell);
      pen.strokeStyle = "#161d16";
      pen.lineWidth = 6;
      pen.lineJoin = pen.lineCap = "round";
      pen.stroke();
      pen.strokeStyle = navigation.boss ? "#ffce77" : "#7de8d5";
      pen.lineWidth = 3;
      pen.stroke();
    }

    // Draw ONLY discovered unopened chests (color-coded Wood / Silver / Gold!)
    for (const chest of game.chests) {
      if (game.opened.includes(chest.id) || !Game.isExplored(game, chest.x, chest.y)) continue;
      const info = chestTierInfo(chest.tier);
      pen.fillStyle = info.color;
      pen.strokeStyle = "#18130a";
      pen.lineWidth = 1.6;
      pen.fillRect(chest.x * cell - 4, chest.y * cell - 4, 8, 8);
      pen.strokeRect(chest.x * cell - 4, chest.y * cell - 4, 8, 8);
    }

    // Draw ONLY discovered Bosses & their labels
    for (const boss of game.enemies) {
      if (!boss.boss || !Game.isExplored(game, boss.x, boss.y)) continue;
      pen.save();
      pen.translate(boss.x * cell, boss.y * cell);
      pen.rotate(Math.PI / 4);
      pen.fillStyle = "#ffce77";
      pen.strokeStyle = "#3a2411";
      pen.lineWidth = 2;
      pen.fillRect(-6,-6,12,12);
      pen.strokeRect(-6,-6,12,12);
      pen.restore();
      pen.save();
      pen.textAlign = "center";
      pen.font = 'bold 18px "PingFang SC", "Microsoft YaHei", system-ui';
      pen.lineWidth = 4;
      pen.strokeStyle = "#161d16";
      pen.strokeText(boss.name, boss.x * cell, boss.y * cell + 24);
      pen.fillStyle = "#ffebb7";
      pen.fillText(boss.name, boss.x * cell, boss.y * cell + 24);
      pen.restore();
    }

    // Overlay pitch-black fog of war over ALL unexplored cells!
    if (renderedFogVersion !== game.fogVersion) {
      renderedFogVersion = game.fogVersion;
      const img = fogCtx.createImageData(Game.fogWidth, Game.fogHeight);
      const data = img.data;
      for (let i = 0; i < game.fog.length; i++) {
        if (!game.fog[i]) {
          data[i*4] = 7;
          data[i*4+1] = 10;
          data[i*4+2] = 8;
          data[i*4+3] = 255;
        }
      }
      fogCtx.putImageData(img, 0, 0);
    }
    pen.save();
    pen.imageSmoothingEnabled = true;
    pen.drawImage(fogCanvas, 0, 0, map.width, map.height);
    pen.restore();

    // Draw player arrow on top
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
    // Only show a Boss diamond on radar if the Boss is nearby (within radarRange) OR already discovered on map!
    const nearbyBoss = enemies.find(e => e.boss && (distance(player, e) <= radarRange || Game.isExplored(game, e.x, e.y)));
    const boss = nearbyBoss ?? null;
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
    const inLobby = Game.isInLobby(game);
    const totalVal = Game.totalTreasureValue(game);
    show($("coins-text"), formatCoins(game.coins));
    $("progress").max = game.raidTarget;
    $("progress").value = Math.min(game.raidTarget, totalVal);
    show($("progress-text"), `${formatCoins(totalVal)} / ${formatCoins(game.raidTarget)}`);
    show($("raid-timer"), game.raidWon ? "目标达成" : !game.leftLobby ? "大厅备战" : formatTime(game.raidRemaining));
    $("timer-pill").classList.toggle("urgent", game.leftLobby && !game.raidWon && game.raidRemaining <= 60);
    $("shop-toggle").classList.toggle("locked", !inLobby);
    $("scene-shop").classList.toggle("in-lobby", inLobby);
    $("scene-shop").classList.toggle("locked", !inLobby);
    $("return-lobby").hidden = inLobby;
    show($("location"), inLobby ? "开局大厅 · 蜜露林" : World.districtAt(player.x,player.y).name);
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
    $("waypoint").hidden = !navigation;
    if (navigation) {
      show($("waypoint-name"), navigation.label);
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
    $("hero-avatar")?.setAttribute("aria-pressed", String(Boolean(game.frontView)));
    crosshair.hidden = Boolean(game.frontView);
    crosshair.classList.toggle("v-locked", Boolean(game.verticalLock && !game.frontView));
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
    const isVal = Gear.isTreasure(item);
    pickup.classList.toggle("upgrade",Boolean(upgrade || item?.relic || isVal));
    const highlight = isVal ? `${item.icon} [${item.rarityLabel}宝物] 估价 ¥${formatCoins(item.value)}` :
      item?.relic ? `✦ [${item.rarityLabel}] 首领遗物${upgrade ? " · "+upgrade : ""}` :
      upgrade ? `▲ 可升级 · ${upgrade}` : "";
    $("pickup-upgrade").hidden = !highlight;
    if (highlight) show($("pickup-upgrade"),highlight);
    if (loot) {
      show($("pickup-label"), item.kind === "ammo" ? `拾取${item.name} +${loot.amount ?? item.amount}` : `拾取 ${item.name}`);
    } else if (chest) {
      const info = chestTierInfo(chest.tier);
      const maxR = Gear.rarityOf(info.maxRarity).label;
      show($("pickup-label"), `开启${info.label}（${maxR}阶宝物）`);
    } else if (mushroom) show($("pickup-label"),`采摘蜜露菇 · 回复 ${Gear.item(mushroom.mushroom).dose} 生命`);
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
      const tItem = Gear.item(treasure.id);
      notice = `宝箱已开启 · [${tItem.rarityLabel}] ${tItem.name}（¥${formatCoins(tItem.value)}）`;
      messageUntil = game.time + 3.0;
      lastHud = -Infinity;
      syncProgress();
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
      notice = Gear.isTreasure(item)
        ? `获得 [${item.rarityLabel}宝物] ${item.name}（¥${formatCoins(item.value)}）· 回大厅可售`
        : typeof result === "number" ? `补充 ${result} 支${Gear.arrowNames[item.element ?? "plain"]}`
        : `已拾取 ${item.name}${upgrade ? ` · 可升级 ${upgrade}` : ""}`;
      if (Gear.isTreasure(item)) {
        Game.checkRaidGoal(game);
        syncProgress();
      }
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
    const rTag = item?.rarityLabel ? `[${item.rarityLabel}] ` : "";
    name.textContent = item ? `${item.icon} ${rTag}${item.name}` : slot ? `${slot.icon} ${slot.label}` : "空格";
    if (item) name.style.setProperty("--item-color", item.color);
    const stat = document.createElement("small");
    stat.className = "item-stat";
    if (Gear.isTreasure(item)) {
      stat.textContent = `估价 ¥${formatCoins(item.value)} · ${item.desc}`;
    } else if (item?.kind === "speed") {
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
    else if (Gear.isTreasure(item)) {
      if (Game.canSell(game)) add(`卖出 ¥${formatCoins(item.value)}`, "sell");
      add("放到地上", "drop");
    } else {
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
    show($("bag-stats"),`钱币 ¥${formatCoins(game.coins)}　背包宝物 ¥${formatCoins(Gear.heldTreasureValue(game))}　攻击 ${game.power}　格挡 ${game.blockPercent}%　生命 ${game.maxHp}　${ammo}`);
  }

  function renderShop() {
    const inLobby = Game.isInLobby(game);
    const canBuy = Game.canBuy(game);
    const canSell = Game.canSell(game);
    show($("shop-coins"), `💰 ¥${formatCoins(game.coins)}`);
    const banner = $("shop-banner");
    banner.classList.toggle("locked", !canBuy);
    if (canBuy) {
      show(banner, game.leftLobby
        ? "当前位于开局大厅：可自由出售宝物换成钱币，也可随时购买更强装备与补给！"
        : `当前位于开局大厅（备战阶段）：可购买装备与补给，也可出售宝物。走出大厅即开启 ${Math.round(game.raidDuration/60)} 分钟倒计时，随时可返回大厅继续买卖！`);
    } else {
      show(banner, "当前不在开局大厅：无法买卖装备或宝物。请先返回开局大厅（点击「返回大厅」或地图金色大厅标记）进行交易。");
    }

    // Sell Treasures Grid
    const sellGrid = $("shop-sell-grid");
    const bagTreasures = game.bag.map(id => Gear.item(id)).filter(Gear.isTreasure);
    const sellAllBtn = $("sell-all");
    const heldVal = Gear.heldTreasureValue(game);
    sellAllBtn.disabled = !canSell || !bagTreasures.length;
    show(sellAllBtn, bagTreasures.length ? `一键卖出全部宝物（+¥${formatCoins(heldVal)}）` : "暂无可售宝物");
    if (!bagTreasures.length) {
      const empty = document.createElement("p");
      empty.className = "compartment-empty";
      empty.textContent = "背包暂无宝物。去野外开木/银/金宝箱或击败 Boss 搜寻高价宝物吧！";
      sellGrid.replaceChildren(empty);
    } else {
      sellGrid.replaceChildren(...bagTreasures.map(t => {
        const card = document.createElement("div");
        card.className = "shop-card";
        card.style.borderColor = t.color + "77";
        const top = document.createElement("div");
        top.className = "shop-card-top";
        const name = document.createElement("span");
        name.className = "shop-card-name";
        name.style.color = t.color;
        name.textContent = `${t.icon} ${t.name}`;
        const tag = document.createElement("span");
        tag.className = `r-tag rarity-${t.rarity}`;
        tag.textContent = `${t.rarityLabel}·${t.rarityTitle}`;
        top.append(name, tag);
        const meta = document.createElement("div");
        meta.className = "shop-card-meta";
        meta.textContent = t.desc;
        const foot = document.createElement("div");
        foot.className = "shop-card-foot";
        const price = document.createElement("span");
        price.className = "shop-price";
        price.textContent = `+¥${formatCoins(t.value)}`;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "secondary";
        btn.dataset.shopAction = "sell";
        btn.dataset.id = t.id;
        btn.disabled = !canSell;
        btn.textContent = canSell ? "卖出" : "需回大厅";
        foot.append(price, btn);
        card.append(top, meta, foot);
        return card;
      }));
    }

    // Buy Gear Grid
    const buyGrid = $("shop-buy-grid");
    buyGrid.replaceChildren(...Gear.shopCatalog.map(entry => {
      const data = Gear.item(entry.id);
      const owned = !entry.consumable && (game.bag.includes(entry.id) || Object.values(game.equipped).includes(entry.id));
      const card = document.createElement("div");
      card.className = "shop-card";
      card.style.borderColor = data.color + "66";
      const top = document.createElement("div");
      top.className = "shop-card-top";
      const name = document.createElement("span");
      name.className = "shop-card-name";
      name.style.color = data.color;
      name.textContent = `${data.icon} ${data.name}`;
      const tag = document.createElement("span");
      tag.className = `r-tag rarity-${data.rarity}`;
      tag.textContent = data.rarityLabel;
      top.append(name, tag);
      const meta = document.createElement("div");
      meta.className = "shop-card-meta";
      if (data.kind === "speed") meta.textContent = `${speedText} · ${Gear.stimulant.duration} 秒`;
      else if (data.kind === "ammo") meta.textContent = `补充 ${data.amount} 支${Gear.arrowNames[data.element]}`;
      else {
        const elText = data.element ? ` · ${Gear.elements[data.element].name}` : "";
        meta.textContent = `${data.label} · ${data.stat} +${data.amount}${data.slot === "shield" ? "%" : ""}${elText}`;
      }
      const foot = document.createElement("div");
      foot.className = "shop-card-foot";
      const price = document.createElement("span");
      price.className = "shop-price";
      price.textContent = `¥${formatCoins(entry.price)}`;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "secondary";
      btn.dataset.shopAction = "buy";
      btn.dataset.id = entry.id;
      btn.disabled = !canBuy || owned || game.coins < entry.price;
      btn.textContent = owned ? "已拥有" : !inLobby ? "需回大厅" : game.coins < entry.price ? "钱币不足" : "购买";
      foot.append(price, btn);
      card.append(top, meta, foot);
      return card;
    }));
  }

  function toggleShop() {
    if (finaleUntil) return;
    const dialog = $("shop-dialog");
    if (dialog.open) { dialog.close(); return; }
    if (document.querySelector("dialog[open]")) return;
    clearInput();
    releasePointer();
    renderShop();
    show($("shop-note"), Game.canBuy(game) ? "点击购买即可直接装备 · 准备就绪后走出金色大厅圈开始摸金" : "战斗已暂停");
    dialog.showModal();
  }

  function formatStamp(ms) {
    if (!ms) return "未知时间";
    const d = new Date(ms);
    const pad = n => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  }

  function describeRecord(rec) {
    const s = rec.summary;
    if (s) {
      const timeText = s.raidWon ? "目标达成" : !s.leftLobby ? "大厅备战" : `剩余 ${formatTime(s.raidRemaining)}`;
      return `${s.zone} · 💰¥${formatCoins(s.coins)} · 宝物 ¥${formatCoins(s.totalVal)}/${formatCoins(s.raidTarget)} · ${timeText} · 宝箱 ${s.opened}/${s.chests} · 生命 ${s.hp}/${s.maxHp}`;
    }
    const d = rec.data;
    return `💰¥${formatCoins(d.coins ?? 100000)} · 已售 ¥${formatCoins(d.soldValue ?? 0)} · 生命 ${d.hp ?? 0}`;
  }

  function loadSaveRecord(rec, label) {
    if (!rec?.data || typeof rec.data !== "object") return false;
    game = Game.create(rec.data);
    renderedFogVersion = -1;
    finaleUntil = 0;
    $("end-screen").hidden = true;
    clearInput();
    storeProgress(true);
    syncProgress();
    notice = `已读取${label}`;
    messageUntil = game.time + 2.8;
    audioEvent("click");
    return true;
  }

  function renderSaves() {
    const slotsEl = $("save-slots");
    const defs = [
      { key: saveKey, title: "自动存档", auto: true },
      ...manualSlotKeys.map((key, i) => ({ key, title: `存档位 ${i + 1}`, auto: false })),
    ];
    slotsEl.replaceChildren(...defs.map(def => {
      const rec = parseRecord(read(def.key));
      const row = document.createElement("div");
      row.className = `save-slot${rec ? "" : " empty"}`;
      const info = document.createElement("div");
      info.className = "save-slot-info";
      const title = document.createElement("div");
      title.className = "save-slot-title";
      title.textContent = def.title;
      const stamp = document.createElement("span");
      stamp.className = "save-slot-time";
      stamp.textContent = rec ? formatStamp(rec.savedAt) : "空槽位";
      title.append(stamp);
      const meta = document.createElement("div");
      meta.className = "save-slot-meta";
      meta.textContent = rec ? describeRecord(rec) : "点击右侧「保存」即可记录当前位置、装备、钱币、迷雾与倒计时。";
      info.append(title, meta);

      const actions = document.createElement("div");
      actions.className = "save-slot-actions";
      const addBtn = (text, action, cls = "secondary", disabled = false) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = cls;
        b.dataset.saveAction = action;
        b.dataset.key = def.key;
        b.dataset.label = def.title;
        b.disabled = disabled;
        b.textContent = text;
        actions.append(b);
      };
      if (!def.auto) addBtn("保存", "save", "primary");
      addBtn("读取", "load", "secondary", !rec);
      if (!def.auto && rec) addBtn("删除", "delete", "secondary");
      row.append(info, actions);
      return row;
    }));
  }

  function toggleSave() {
    if (finaleUntil) return;
    const dialog = $("save-dialog");
    if (dialog.open) { dialog.close(); return; }
    if (document.querySelector("dialog[open]")) return;
    clearInput();
    releasePointer();
    storeProgress(true);
    renderSaves();
    show($("save-note"), "战斗已暂停 · 支持 3 个手动存档位与本地 JSON 文件导入/导出");
    dialog.showModal();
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
    if (action === "sell") {
      const res = Game.sellTreasure(game, id);
      note = res.ok ? `已卖出 ${res.item.name} · 获得 ¥${formatCoins(res.earned)}` : "仅在开局大厅内才能出售宝物";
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

  function endScreen(mode) {
    clearInput();
    releasePointer();
    $("end-screen").hidden = false;
    const total = Game.totalTreasureValue(game);
    if (mode === "victory") {
      show($("end-title"), "摸金大成功！");
      show($("end-copy"), `规定时间内宝物总价值达到 ¥${formatCoins(total)}（目标 ¥${formatCoins(game.raidTarget)}），当前持有钱币 ¥${formatCoins(game.coins)}，剩余时间 ${formatTime(game.raidRemaining)}！你可以继续探索搜宝，或开启新一局。`);
      show($("resume"), "继续摸金");
    } else if (mode === "timeout") {
      show($("end-title"), "时间耗尽 · 摸金失败");
      show($("end-copy"), `本局宝物总价值 ¥${formatCoins(total)}，未达到 ¥${formatCoins(game.raidTarget)} 目标。调整开局装备搭配再战一局吧！`);
      show($("resume"), "开启新一局");
    } else {
      show($("end-title"), "探险阵亡 · 摸金失败");
      show($("end-copy"), `你在幽林中倒下了（本局已搜集宝物 ¥${formatCoins(total)}）。点击重新返回开局大厅，带着 10 万钱币开启新一局！`);
      show($("resume"), "开启新一局");
    }
    $("resume").focus();
  }

  function eventQueue() {
    for (const event of game.events.splice(0)) {
      audioEvent(event.type);
      if (["hit","block","skill","arrow","strike","break","respawn","leaveLobby"].includes(event.type)) storeProgress();
      if (event.type === "leaveLobby") {
        syncProgress();
        notice = "已离开开局大厅 · 8 分钟摸金倒计时开始！随时可返回大厅买卖";
        messageUntil = game.time + 4.2;
      }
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
        const dropItem = Gear.item(event.id);
        notice = event.relic && dropItem ? `♛ 首领掉落 [${dropItem.rarityLabel}宝物] ${dropItem.name}（¥${formatCoins(dropItem.value)}）` :
          `击败${event.name}${dropItem ? " · 掉落 " + dropItem.name : ""}`;
        messageUntil = game.time + 3.2;
      }
      if (event.type === "clear") {
        storeProgress();
        syncProgress();
        const dropItem = Gear.item(event.relic);
        notice = dropItem ? `♛ 击败${event.name} · 掉落 [${dropItem.rarityLabel}] ${dropItem.name}！` : `已击败 ${event.name}`;
        messageUntil = game.time + 3.6;
      }
      if (event.type === "raidVictory") {
        storeProgress(true);
        syncProgress();
        endScreen("victory");
      }
      if (event.type === "raidTimeout") {
        storeProgress(true);
        syncProgress();
        endScreen("timeout");
      }
      if (event.type === "defeat") {
        storeProgress(true);
        endScreen("defeat");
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
    game.frontView = false;
    game.thirdPerson = !game.thirdPerson;
    $("perspective").setAttribute("aria-pressed", String(game.thirdPerson));
    $("hero-avatar")?.setAttribute("aria-pressed", "false");
    needsPaint = true;
    storeProgress();
    scene.focus({preventScroll:true});
  }

  function toggleFrontView() {
    if (isModal()) return;
    const next = !game.frontView;
    game.frontView = next;
    if (next) game.thirdPerson = true;
    $("perspective").setAttribute("aria-pressed", String(game.thirdPerson));
    $("hero-avatar")?.setAttribute("aria-pressed", String(next));
    needsPaint = true;
    scene.focus({preventScroll:true});
  }

  document.addEventListener("keydown", event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.code === "KeyB" && !event.repeat) {
      event.preventDefault();
      toggleBag();
      return;
    }
    if (event.code === "KeyG" && !event.repeat) {
      event.preventDefault();
      toggleShop();
      return;
    }
    if (event.code === "KeyO" && !event.repeat) {
      event.preventDefault();
      toggleSave();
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
  $("hero-avatar")?.addEventListener("click", toggleFrontView);
  meleeButton.addEventListener("click", () => switchWeapon("weapon"));
  rangedButton.addEventListener("click", () => switchWeapon("ranged"));
  $("quiver").addEventListener("click",cycleArrow);
  $("bag-toggle").addEventListener("click", toggleBag);
  $("scene-bag").addEventListener("click", toggleBag);
  $("bag-close").addEventListener("click", toggleBag);
  $("shop-toggle").addEventListener("click", toggleShop);
  $("scene-shop").addEventListener("click", toggleShop);
  $("shop-close").addEventListener("click", toggleShop);
  $("save-toggle").addEventListener("click", toggleSave);
  $("scene-save").addEventListener("click", toggleSave);
  $("save-close").addEventListener("click", toggleSave);
  $("save-dialog").addEventListener("close", () => {
    if ($("end-screen").hidden) scene.focus({ preventScroll: true });
    else $("resume").focus({ preventScroll: true });
  });
  $("quick-save").addEventListener("click", () => {
    const ok = save(manualSlotKeys[0], JSON.stringify(makeRecord(game)));
    storeProgress(true);
    renderSaves();
    show($("save-note"), ok ? `已保存至 存档位 1（${formatStamp(Date.now())}）` : "保存失败：浏览器存储不可用");
    audioEvent("pickup");
  });
  $("export-save").addEventListener("click", () => {
    const rec = makeRecord(game);
    const blob = new Blob([JSON.stringify(rec, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `insect-raid-save-${new Date().toISOString().slice(0,19).replace(/[:T]/g,"-")}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    show($("save-note"), "已导出存档文件（.json），可在任意电脑导入恢复");
    audioEvent("click");
  });
  $("import-save").addEventListener("click", () => $("import-save-file").click());
  $("import-save-file").addEventListener("change", async event => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const rec = parseRecord(text);
      if (!rec?.data || !Number.isFinite(rec.data.seed)) throw new Error("invalid");
      loadSaveRecord(rec, `导入存档（${file.name}）`);
      $("save-dialog").close();
    } catch {
      show($("save-note"), "导入失败：所选文件不是有效的《虫境摸金》存档 JSON");
    }
  });
  $("save-slots").addEventListener("click", event => {
    const btn = event.target.closest("button[data-save-action]");
    if (!btn) return;
    const { saveAction, key, label } = btn.dataset;
    if (saveAction === "save") {
      const ok = save(key, JSON.stringify(makeRecord(game)));
      storeProgress(true);
      renderSaves();
      show($("save-note"), ok ? `已保存到 ${label}（${formatStamp(Date.now())}）` : "保存失败：浏览器存储不可用");
      audioEvent("pickup");
    } else if (saveAction === "load") {
      const rec = parseRecord(read(key));
      if (loadSaveRecord(rec, label)) $("save-dialog").close();
      else show($("save-note"), `${label} 无法读取或为空`);
    } else if (saveAction === "delete") {
      removeKey(key);
      renderSaves();
      show($("save-note"), `已清空 ${label}`);
      audioEvent("click");
    }
  });
  $("return-lobby").addEventListener("click", goLobby);
  $("shop-dialog").addEventListener("close", () => {
    syncProgress();
    if ($("end-screen").hidden) scene.focus({ preventScroll: true });
    else $("resume").focus({ preventScroll: true });
  });
  $("sell-all").addEventListener("click", () => {
    const res = Game.sellAllTreasures(game);
    if (!res.ok) {
      show($("shop-note"), res.reason === "not_in_lobby" ? "请先返回开局大厅再出售宝物" : "背包里没有可出售的宝物");
      return;
    }
    show($("shop-note"), `已卖出 ${res.count} 件宝物，共获得 ¥${formatCoins(res.earned)}！`);
    renderShop();
    syncProgress();
    storeProgress(true);
    audioEvent("chest");
    eventQueue();
  });
  $("shop-dialog").addEventListener("click", event => {
    const btn = event.target.closest("button[data-shop-action]");
    if (!btn) return;
    const { shopAction, id } = btn.dataset;
    if (shopAction === "buy") {
      const res = Game.buyShopItem(game, id);
      if (!res.ok) {
        const reasons = {
          not_in_lobby: "仅在开局大厅内才能购买装备",
          left_lobby: "已离开大厅，本局无法再购买装备",
          no_coins: "钱币不足",
          owned: "已拥有该装备",
          quiver_full: "箭袋已满",
          bag_full: `${res.section ?? "背包"}已满，请先腾出空位`,
        };
        show($("shop-note"), reasons[res.reason] ?? "无法购买");
        return;
      }
      show($("shop-note"), res.added ? `已购买 ${res.item.name}（+${res.added} 支箭）` : `已购买并装备 [${res.item.rarityLabel}] ${res.item.name}！`);
      renderShop();
      syncProgress();
      storeProgress(true);
      audioEvent("pickup");
    } else if (shopAction === "sell") {
      const res = Game.sellTreasure(game, id);
      if (!res.ok) {
        show($("shop-note"), "仅在开局大厅内才能出售宝物");
        return;
      }
      show($("shop-note"), `已卖出 [${res.item.rarityLabel}] ${res.item.name}，获得 ¥${formatCoins(res.earned)}！`);
      renderShop();
      syncProgress();
      storeProgress(true);
      audioEvent("chest");
      eventQueue();
    }
  });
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
    renderedFogVersion = -1;
    finaleUntil=0;
    storeProgress(true);
    $("end-screen").hidden = true;
    messageUntil = 0;
    syncProgress();
    scene.focus({ preventScroll: true });
  });
  $("resume").addEventListener("click", () => {
    if (game.dead || game.raidFailed) {
      game = Game.create();
      renderedFogVersion = -1;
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
