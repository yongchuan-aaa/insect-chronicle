(() => {
  const mapVersion = 6;
  const oldEdge = value => Math.floor(value * 1.42 + .000001);
  const v4Edge = value => Math.round(oldEdge(value) * Math.sqrt(5));
  const edge = value => Math.round(v4Edge(value) * 1.23);
  const shiftY = -edge(-16);
  const width = edge(67), height = edge(50) + shiftY;
  const interpolate = (value, boundary) => {
    const whole = Math.floor(value);
    return boundary(whole) + (value - whole) * (boundary(whole + 1) - boundary(whole));
  };
  const expand = value => interpolate(value, edge);
  const fromScale = (value, boundary, estimate) => {
    let whole = Math.floor(value / estimate);
    while (boundary(whole) > value) whole--;
    while (boundary(whole + 1) <= value) whole++;
    return whole + (value - boundary(whole)) / (boundary(whole + 1) - boundary(whole));
  };
  const fromV4 = value => fromScale(value, v4Edge, 1.42 * Math.sqrt(5));

  const origins = [
    {name:"蜜露林",x:1,y:1,w:14,h:13,entry:[2.45,7.5,0],paint:["#242b18","#61744a"]},
    {name:"根须地堡",x:18,y:1,w:14,h:13,entry:[18.45,7.5,0],paint:["#1d3029","#527d68"]},
    {name:"芦叶泽",x:35,y:1,w:14,h:13,entry:[35.45,7.5,0],paint:["#202e20","#8b9b65"]},
    {name:"蛛网幽谷",x:35,y:19,w:14,h:13,entry:[41.5,19.3,Math.PI/2],paint:["#2a2535","#a890c4"]},
    {name:"蝎王巢穴",x:18,y:19,w:14,h:13,entry:[31.45,25.5,Math.PI],paint:["#3c231b","#db8d63"]},
  ].map((room,biome) => ({...room,biome}));
  const branches = [
    {name:"晨雾菇圃",x:1,y:-14,w:14,h:10,biome:0},
    {name:"青芦浅滩",x:35,y:-14,w:14,h:10,biome:2},
    {name:"银丝密林",x:35,y:37,w:14,h:11,biome:3},
  ];
  const dens = [
    {name:"蜂巢王庭",x:1,y:19,w:14,h:11,biome:0,stage:2},
    {name:"蚁穴王厅",x:18,y:-14,w:14,h:10,biome:1,stage:5},
    {name:"双镰芦场",x:53,y:1,w:12,h:13,biome:2,stage:8},
    {name:"织网王殿",x:53,y:19,w:12,h:13,biome:3,stage:12},
    {name:"毒尾深窟",x:18,y:37,w:14,h:11,biome:4,stage:13},
  ];
  const roomPlans = [...origins,...branches,...dens];
  const districts = roomPlans.map((room,id) => ({
    ...room,id,x:edge(room.x),y:edge(room.y)+shiftY,
    w:edge(room.x+room.w)-edge(room.x),h:edge(room.y+room.h)-edge(room.y),
    entry:room.entry && [expand(room.entry[0]),expand(room.entry[1])+shiftY,room.entry[2]],
  }));
  const regions = districts.slice(0,origins.length);
  const arenas = districts.slice(origins.length+branches.length);
  const arenaFor = index => arenas.find(room => room.stage === index);
  const groupFor = stage => stage < 3 ? 0 : stage < 6 ? 1 : stage < 9 ? 2 : stage < 13 ? 3 : 4;
  const districtFor = stage => arenaFor(stage) ?? districts[{1:5,7:6,10:7,11:7}[stage]] ?? regions[groupFor(stage)];
  const center = room => [room.x+room.w/2+.1,room.y+room.h/2+.1];
  const spots = Array.from({length:14},(_,stage)=>center(districtFor(stage)));

  const tiles = new Uint8Array(width * height).fill(1);
  const biomes = new Uint8Array(width * height);
  const roomIds = new Uint8Array(width * height);
  const setTile = (x, y, type, biome, district) => {
    for (let row = edge(y)+shiftY; row < edge(y+1)+shiftY; row++) {
      for (let col = edge(x); col < edge(x+1); col++) {
        const index = row*width+col;
        tiles[index] = type;
        biomes[index] = biome;
        if (district) roomIds[index] = district.id+1;
      }
    }
  };
  for (const [i, room] of roomPlans.entries()) {
    for (let y = room.y-1; y <= room.y+room.h; y++) {
      for (let x = room.x-1; x <= room.x+room.w; x++) {
        const wall = x < room.x || y < room.y || x >= room.x+room.w || y >= room.y+room.h;
        setTile(x,y,wall ? room.biome+1 : 0,room.biome,districts[i]);
      }
    }
  }
  const passages = [
    {x:15,y:6,w:3,h:3,region:0}, {x:32,y:6,w:3,h:3,region:1},
    {x:40,y:14,w:3,h:5,region:2}, {x:32,y:24,w:3,h:3,region:4},
    {x:6,y:14,w:3,h:5,region:0}, {x:23,y:-4,w:3,h:5,region:1},
    {x:49,y:6,w:4,h:3,region:2}, {x:49,y:24,w:4,h:3,region:3},
    {x:23,y:32,w:3,h:5,region:4},
    {x:6,y:-4,w:3,h:5,region:0,wild:true},{x:40,y:-4,w:3,h:5,region:2,wild:true},{x:40,y:32,w:3,h:5,region:3,wild:true},
  ];
  // Keep the newly opened roads bare to preserve the old harvest ID order.
  const roads = new Uint8Array(width*height);
  for (const g of passages) {
    if (!g.wild) {
      for (let y=edge(g.y)+shiftY;y<edge(g.y+g.h)+shiftY;y++) {
        roads.fill(1,y*width+edge(g.x),y*width+edge(g.x+g.w));
      }
    }
    for (let y = g.y; y < g.y+g.h; y++) {
      for (let x = g.x; x < g.x+g.w; x++) setTile(x,y,0,g.region,regions[g.region]);
    }
  }

  const inside = (room,x,y,radius = 0) => !room ||
    x-radius >= room.x && x+radius < room.x+room.w && y-radius >= room.y && y+radius < room.y+room.h;
  const districtAt = (x,y) => {
    const cell = Math.floor(y)*width+Math.floor(x);
    return districts[roomIds[cell]-1] ?? regions[biomes[cell] || 0];
  };

  const rocks = [
    [[4,4],[7,10],[11,10],[11,11],[12,11],[9,2]],
    [[20,3],[24,4],[25,4],[24,8],[27,10],[28,10],[29,3]],
    [[37,3],[38,3],[39,6],[44,7],[45,7],[44,10],[46,11]],
    [[37,22],[38,22],[44,22],[44,25],[45,26],[39,29],[47,29]],
    [[20,21],[23,22],[24,22],[27,22],[24,29],[26,28],[27,28],[29,27]],
  ];
  rocks.forEach((stones, region) => {
    for (const [x, y] of stones) setTile(x, y, region + 1, region);
  });

  const rises = [
    [17.5,26.5,2.10], [76.5,23.5,1.85], [125.5,16.5,1.65],
    [137.5,70.5,2.20], [85.5,81.5,2.30],
  ].map(([x,y,peak], biome) => ({x:expand(fromV4(x)),y:expand(fromV4(y))+shiftY,peak,biome,radius:5.1}));
  // The old cells seed the same chests and enemy homes on existing saves.
  // Until buildLandscape runs, they also place the original mushrooms.
  const originalTiles = tiles.slice();
  let seededDecor;
  const surface = Object.freeze({grass:0, trail:1, bank:2, water:3, bridge:4});
  const surfaces = new Uint8Array(width * height);
  const shoreDepth = new Float32Array(width * height);
  const bridgeAxes = new Uint8Array(width * height);
  const bridges = [];
  const raisedTiles = new Uint8Array(width * height);
  function indexRises() {
    rises.forEach(({x,y,radius},i) => {
      for (let row = Math.max(0,Math.floor(y-radius)); row <= Math.min(height-1,y+radius); row++) {
        for (let col = Math.max(0,Math.floor(x-radius)); col <= Math.min(width-1,x+radius); col++) {
          raisedTiles[row*width+col] = i+1;
        }
      }
    });
  }
  indexRises();

  function surfaceAt(x,y) {
    const col = Math.floor(x), row = Math.floor(y);
    if (col < 0 || col >= width || row < 0 || row >= height) return surface.water;
    return surfaces[row*width+col];
  }

  function elevation(x, y) {
    const col = Math.floor(x), row = Math.floor(y);
    if (col < 0 || col >= width || row < 0 || row >= height) return 0;
    const rise = rises[raisedTiles[row * width + col] - 1];
    if (!rise) return 0;
    const dx = x - rise.x, dy = y - rise.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    const t = Math.min(1, Math.max(0, (rise.radius - d) / (rise.radius - 1.1)));
    return rise.peak * t * t * (3 - 2 * t);
  }

  function relocate(x, y, cleared, version) {
    if (Math.abs(x) > 512 || Math.abs(y) > 512) return regions[groupFor(cleared)].entry.slice(0, 2);
    if (version === 5) return nearbyLand(x,y,.22) ?? regions[groupFor(cleared)].entry.slice(0,2);
    const oldX = version === 4 ? fromV4(x) : version === 3 ? fromScale(x,oldEdge,1.42) : version === 2 ? x : x + (x >= 25 ? 10 : x >= 13 ? 5 : x >= 11 ? 4 : 0);
    const oldY = version === 4 ? fromV4(y) : version === 3 ? fromScale(y,oldEdge,1.42) : version === 2 ? y : y + (y >= 13 ? 8 : y >= 10 ? 5 : 2);
    const nx = expand(oldX), ny = expand(oldY)+shiftY;
    if (free(nx, ny, .08, cleared)) return [nx, ny];
    for (let r = 1; r <= 4; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if ((Math.abs(dx) === r || Math.abs(dy) === r) && free(nx + dx, ny + dy, .08, cleared)) return [nx + dx, ny + dy];
        }
      }
    }
    return regions[groupFor(cleared)].entry.slice(0, 2);
  }

  const lobby = { x: regions[0].entry[0], y: regions[0].entry[1], radius: 4.8 };
  const chestTiers = [
    { key: "wood", label: "木宝箱", color: "#b6834e", maxRarity: 0 },
    { key: "silver", label: "银宝箱", color: "#b4c8d8", maxRarity: 1 },
    { key: "gold", label: "金宝箱", color: "#ffd154", maxRarity: 2 },
  ];

  // Pick distinct wilderness districts without replacement. Each chest has a fixed
  // tier from Wood -> Silver -> Gold, and chests can yield at most Purple treasures.
  function placeChests(seed) {
    const random = () => {
      seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    // 4 chests near the 4 regional bosses: 2 Silver, 2 Gold
    const bossChestTiers = ["silver", "silver", "gold", "gold"];
    const list = arenas.slice(0,4).map((room,id) => {
      const [x,y] = center(room);
      return {id,x:x+1.5,y:y-4.2,biome:room.biome,stage:room.stage,tier:bossChestTiers[id]};
    });
    // 5 wilderness chests: 3 Wood, 1 Silver, 1 Gold (total 9 chests: 3 Wood, 3 Silver, 3 Gold)
    const wildTiers = ["wood", "wood", "wood", "silver", "gold"];
    const pool = districts.filter(room => room.stage === undefined);
    while (list.length < 9 && pool.length) {
      const room = pool.splice(Math.floor(random()*pool.length),1)[0];
      const id = list.length;
      const biome = room.biome;
      const stage = [1,4,7,11,13][biome];
      const tier = wildTiers[id - 4] ?? "wood";
      const offset = Math.floor(random()*room.w*room.h);
      for (let i=0;i<room.w*room.h;i++) {
        const cell = (offset+i)%(room.w*room.h);
        const x = room.x+cell%room.w+.5, y = room.y+Math.floor(cell/room.w)+.5;
        if (!inside(room,x,y,2) || !originalFree(x,y,1) || !free(x,y,1) ||
            Math.hypot(x-lobby.x,y-lobby.y) < 7 ||
            seededDecor.some(o=>Math.abs(o.x-x)<1.2 && Math.abs(o.y-y)<1.2)) continue;
        list.push({id,x,y,biome,stage,tier});
        break;
      }
    }
    return list;
  }

  function spread(index, count, salt, occupied=[]) {
    const region = districtFor(index);
    let seed = (salt ^ Math.imul(index + 1, 65497)) >>> 0;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const spots = [];
    const [cx, cy] = regions[region.biome].entry;
    for (const radius of [5.65, 4.7, 3.9]) {
      for (let attempt = 0; attempt < 260 && spots.length < count; attempt++) {
        const x = region.x + 1 + random() * (region.w - 2);
        const y = region.y + 1 + random() * (region.h - 2);
        if (!originalFree(x,y,.38) || !free(x,y,.38) || Math.hypot(x - cx, y - cy) < 4.7 ||
            occupied.some(pos=>Math.hypot(x-pos.x,y-pos.y)<radius) ||
            spots.some(pos => Math.hypot(x-pos.x, y-pos.y) < radius)) continue;
        spots.push({x,y});
      }
      if (spots.length === count) return spots;
    }
    return spots;
  }

  function rockTile(x,y) {
    return x>=0 && y>=0 && x<width && y<height ? tiles[y*width+x] : 0;
  }

  function tile(x,y) {
    if (x<0 || y<0 || x>=width || y>=height || surfaces[y*width+x]===surface.water) return 6;
    return tiles[y*width+x];
  }

  function clearFootprint(x,y,radius,at) {
    return !at(Math.floor(x-radius),Math.floor(y-radius)) &&
      !at(Math.floor(x+radius),Math.floor(y-radius)) &&
      !at(Math.floor(x-radius),Math.floor(y+radius)) &&
      !at(Math.floor(x+radius),Math.floor(y+radius));
  }

  const free = (x,y,radius) => clearFootprint(x,y,radius,tile);
  const originalFree = (x,y,radius) => clearFootprint(x,y,radius,(col,row)=>originalTiles[row*width+col]);

  function nearbyLand(x,y,radius,offBridge=false) {
    const fits=(gx,gy)=>free(gx,gy,radius) && (!offBridge || surfaceAt(gx,gy)!==surface.bridge);
    if (fits(x,y)) return [x,y];
    for (let r=1;r<=8;r++) {
      for (let dy=-r;dy<=r;dy++) {
        for (let dx=-r;dx<=r;dx++) {
          if (Math.max(Math.abs(dx),Math.abs(dy))===r && fits(x+dx,y+dy)) return [x+dx,y+dy];
        }
      }
    }
    return null;
  }

  function move(actor, dx, dy, cleared, radius = .2) {
    if (inside(actor.zone,actor.x+dx,actor.y,radius) && free(actor.x+dx,actor.y,radius,cleared)) actor.x += dx;
    if (inside(actor.zone,actor.x,actor.y+dy,radius) && free(actor.x,actor.y+dy,radius,cleared)) actor.y += dy;
  }

  function sight(x, y, tx, ty, cleared, radius = 0) {
    if (radius === 0) return traceCells(x,y,tx,ty,rockTile);
    const steps = Math.ceil(Math.hypot(tx-x,ty-y)*9);
    for (let i=1;i<steps;i++) {
      if (!free(x+(tx-x)*i/steps,y+(ty-y)*i/steps,radius)) return false;
    }
    return true;
  }

  function traceCells(x,y,tx,ty,blocked) {
    const dx = tx - x, dy = ty - y;
    let cx = Math.floor(x), cy = Math.floor(y);
    const endX = Math.floor(tx), endY = Math.floor(ty);
    const stepX = dx < 0 ? -1 : 1, stepY = dy < 0 ? -1 : 1;
    const deltaX = dx ? Math.abs(1 / dx) : Infinity;
    const deltaY = dy ? Math.abs(1 / dy) : Infinity;
    let nextX = dx ? (stepX === 1 ? cx + 1 - x : x - cx) * deltaX : Infinity;
    let nextY = dy ? (stepY === 1 ? cy + 1 - y : y - cy) * deltaY : Infinity;
    while (cx !== endX || cy !== endY) {
      const edgeX = cx === endX ? Infinity : nextX;
      const edgeY = cy === endY ? Infinity : nextY;
      if (edgeX === edgeY) {
        if (blocked(cx + stepX, cy) || blocked(cx, cy + stepY)) return false;
        cx += stepX;
        cy += stepY;
        nextX += deltaX;
        nextY += deltaY;
      } else if (edgeX < edgeY) {
        cx += stepX;
        nextX += deltaX;
      } else {
        cy += stepY;
        nextY += deltaY;
      }
      if (blocked(cx, cy)) return false;
    }
    return true;
  }

  const queue = new Int32Array(width * height);
  const prev = new Int32Array(width * height);
  const neighbors = [[1,0],[-1,0],[0,1],[0,-1]];
  function path(x, y, tx, ty, cleared) {
    if (tile(Math.floor(x),Math.floor(y)) || tile(Math.floor(tx),Math.floor(ty))) return [];
    const start = Math.floor(y) * width + Math.floor(x);
    const end = Math.floor(ty) * width + Math.floor(tx);
    prev.fill(-1);
    queue[0] = start;
    let tail = 1;
    prev[start] = start;
    for (let head = 0; head < tail && prev[end] === -1; head++) {
      const node = queue[head];
      const nx = node % width;
      const ny = Math.floor(node / width);
      for (const [dx, dy] of neighbors) {
        const col = nx + dx;
        const row = ny + dy;
        const next = row * width + col;
        if (tile(col, row, cleared) || prev[next] !== -1) continue;
        prev[next] = node;
        queue[tail++] = next;
      }
    }
    if (prev[end] === -1) return [];
    const route = [];
    for (let node = end; node !== start; node = prev[node]) {
      route.push([node % width + .5, Math.floor(node / width) + .5]);
    }
    return route.reverse();
  }

  function route(start, goal, cleared) {
    const clearance = .25;
    const visible = (a,b,radius=clearance) => {
      if (!free(a.x,a.y,radius) || !free(b.x,b.y,radius)) return false;
      for (const [dx,dy] of [[-radius,-radius],[-radius,radius],[radius,-radius],[radius,radius]]) {
        if (!traceCells(a.x+dx,a.y+dy,b.x+dx,b.y+dy,tile)) return false;
      }
      return true;
    };
    if (visible(start, goal)) return [goal];
    if (Math.floor(start.x) === Math.floor(goal.x) && Math.floor(start.y) === Math.floor(goal.y)) return [goal];
    const cells = path(start.x, start.y, goal.x, goal.y, cleared).map(([x, y]) => ({x, y}));
    if (!cells.length) return [];
    cells.unshift({x: Math.floor(start.x) + .5, y: Math.floor(start.y) + .5});
    const waypoints = [];
    let from = start;
    for (let next = 0; next < cells.length;) {
      let farthest = next;
      while (farthest + 1 < cells.length && visible(from, cells[farthest + 1])) farthest++;
      if (!visible(from, cells[farthest], farthest === 0 ? .2 : clearance)) break;
      from = cells[farthest];
      waypoints.push(from);
      next = farthest + 1;
    }
    if (visible(from, goal, .2)) waypoints.push(goal);
    return waypoints;
  }

  const decor = [];
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      if (tiles[y * width + x]) continue;
      if (roads[y*width+x]) continue;
      const seed = ((x * 73856093) ^ (y * 19349663)) >>> 0;
      if (seed % 10 > 3) continue;
      const walls = [[-1,0],[0,-1],[1,0],[0,1]].filter(([dx, dy]) => {
        const type = tile(x + dx, y + dy, 14);
        return type > 0 && type < 10;
      });
      if (!walls.length) {
        if (seed % 37 < 2) {
          decor.push({x:x+.24+(seed%11)*.046,y:y+.34+(seed%7)*.067,
            kind:seed % 3 ? "fern" : "stone",biome:biomes[y * width + x],size:.30 + (seed % 7) * .061});
        }
        continue;
      }
      const [dx, dy] = walls[seed % walls.length];
      const biome = biomes[y * width + x];
      const kind = seed%3 ? "grass" : districtAt(x,y).stage === undefined ? "mushroom" : "fern";
      decor.push({x:x+.5+dx*.31,y:y+.5+dy*.31,kind,biome,size:seed%3 ? .55+seed%8*.065 : .65});
    }
  }
  for (const [x, y, biome] of [
    [2.1,6.05,0],[7.8,6.12,0],[13.6,6.24,0],[4.2,11.4,0],
    [18.3,8.61,1],[23.1,4.22,1],[30.1,6.22,1],[26.2,11.65,1],
    [35.6,6.22,2],[43.1,5.4,2],[40.9,12.7,2],[47.5,11.25,2],
    [40.32,19.8,3],[47.5,23.1,3],[36.3,24.8,3],[43.5,29.3,3],
    [30.7,24.1,4],[24.0,24.5,4],[20,27,4],[20.4,22.7,4],
  ]) decor.push({ x: expand(x), y: expand(y)+shiftY, biome, kind: "lantern", size: 1.2 });

  for (const rise of rises) {
    for (let i = 0; i < 18; i++) {
      const angle = i * 2.4 + rise.biome;
      const d = 1.45 + (i * 13 % 19) * .20;
      const x = rise.x + d * Math.cos(angle), y = rise.y + d * Math.sin(angle);
      if (free(x, y, .14, 14)) decor.push({x,y,biome:rise.biome,kind:i % 4 ? "fern" : "stone",size:.48 + (i % 5) * .13});
    }
  }

  const mushrooms = [];
  const edible = entry => {
    const id = `mushroom-${entry.biome}-${mushrooms.length}`;
    Object.assign(entry,{mushroom:id});
    mushrooms.push(entry);
  };
  for (const entry of decor) {
    if (entry.kind === "mushroom") edible(entry);
  }
  for (const district of [...regions,...districts.slice(origins.length,origins.length+branches.length)]) {
    const [cx,cy] = district.entry ?? center(district);
    for (const [dx,dy] of [[1.6,1.3],[2.3,-1.8],[4.2,.2]]) {
      if (!free(cx+dx,cy+dy,.2,14)) continue;
      const entry = {x:cx+dx,y:cy+dy,biome:district.biome,kind:"mushroom",size:.63};
      decor.push(entry);
      edible(entry);
    }
  }
  function buildLandscape() {
    // Districts retain their centres and save coordinates. Open land between
    // the old boundaries takes on the nearest district's terrain and label.
    tiles.fill(0);
    for (const entry of decor) {
      // Keep the seed inputs, while removing the grass that outlined old walls.
      if (entry.kind==="grass") entry.hidden=true;
    }
    const stones = [
      ...rocks[0], ...rocks[1], ...rocks[2], ...rocks[3], ...rocks[4],
    ];
    for (const [x,y] of stones) {
      const gx = expand(x+.5), gy = expand(y+.5)+shiftY;
      const biome = districtAt(gx,gy).biome;
      decor.push({x:gx,y:gy,kind:"stone",biome,size:1.25});
    }
    for (let y=0;y<height;y++) {
      for (let x=0;x<width;x++) {
        let nearest, distance=Infinity;
        for (const room of districts) {
          const dx=Math.max(room.x-x,0,x+.5-room.x-room.w);
          const dy=Math.max(room.y-y,0,y+.5-room.y-room.h);
          const d=dx*dx+dy*dy;
          if (d>=distance) continue;
          distance=d;
          nearest=room;
          if (d===0) break;
        }
        const i=y*width+x;
        roomIds[i]=nearest.id+1;
        biomes[i]=nearest.biome;
      }
    }

    const riverX = y => 129.5+1.45*Math.sin(y*.067)+.63*Math.sin(y*.14);
    const northY = x => 55.5+2.25*Math.sin(x*.082);
    const eastY = x => 124.5+2.65*Math.sin((x-125)*.075);
    for (let y=0;y<height;y++) {
      for (let x=0;x<width;x++) {
        const gx=x+.5,gy=y+.5;
        const branch = gx<riverX(55) ? northY(gx) : eastY(gx);
        const channel = Math.min(Math.abs(gx-riverX(gy)),Math.abs(gy-branch));
        const edge = Math.min(gx,gy,width-gx,height-gy);
        const bank = Math.min(channel-3,edge-1.5);
        shoreDepth[y*width+x] = bank;
        surfaces[y*width+x] = bank<0 ? surface.water :
          bank<1.7 ? surface.bank : surface.grass;
      }
    }

    function addBridge(alongX, crossing, channel) {
      const cross = Math.round(channel(crossing));
      const start = cross-6, end = cross+6;
      const left = crossing-2, right = crossing+2;
      for (let u=start;u<end;u++) {
        for (let v=left;v<right;v++) {
          const i=alongX ? v*width+u : u*width+v;
          surfaces[i]=surface.bridge;
          bridgeAxes[i]=alongX ? 1 : 2;
        }
      }
      bridges.push({alongX,crossing,start,end,left,right});
    }
    for (const y of [25,79,101,151,173,228]) addBridge(true,y,riverX);
    for (const x of [23,64,105]) addBridge(false,x,northY);
    for (const x of [148,177,221]) addBridge(false,x,eastY);

    const routes = [
      [[10,91],[30,89],[53,84],[81,79],[124,79],[151,79],[185,84],[226,90]],
      [[22,26],[23,49],[23,61],[30,89],[24,115],[20,154]],
      [[65,29],[64,49],[64,61],[53,84],[64,104],[89,118],[99,149],[124,151],[148,151],[171,158],[217,165]],
      [[97,23],[105,49],[105,62],[102,79],[105,101],[124,101],[145,101],[148,119],[148,134],[148,151]],
      [[97,23],[122,25],[140,25],[166,23],[176,52],[179,82],[177,120],[177,132],[171,158]],
      [[24,154],[52,158],[80,169],[109,173],[124,173],[145,173],[169,196],[164,229],[136,228],[119,228],[96,227]],
      [[99,149],[91,184],[96,227]],
      [[228,90],[221,117],[221,132],[217,165]],
    ];
    for (const trail of routes) {
      for (let i=1;i<trail.length;i++) {
        const [x,y]=trail[i-1], [tx,ty]=trail[i];
        const dx=tx-x,dy=ty-y;
        const steps=Math.ceil(Math.hypot(dx,dy)*2);
        for(let k=0;k<=steps;k++) {
          const cx=Math.floor(x+dx*k/steps), cy=Math.floor(y+dy*k/steps);
          for (let row=cy-1;row<=cy+1;row++) {
            for (let col=cx-1;col<=cx+1;col++) {
              const index=row*width+col;
              if (surfaces[index]===surface.grass || surfaces[index]===surface.bank) surfaces[index]=surface.trail;
            }
          }
        }
      }
    }

    for (const [x,y,radius,peak] of [
      [38.5,74.5,9.5,2.2],[47.5,111.5,9,2.4],[48.5,29.5,9,2.1],
      [80.5,25.5,7.5,1.85],[111.5,67.5,8.2,2.4],[110.5,116.5,8.4,2.7],
      [145.5,92.5,7.4,2.35],[155.5,49.5,9,2.1],[190.5,104.5,9.2,2.75],
      [199.5,143.5,8.3,2.1],[152.5,165.5,8.6,2.3],[173.5,218.5,10.5,2.65],
      [106.5,210.5,8,2.45],[54.5,177.5,9.4,2.6],
    ]) {
      rises.push({x,y,radius,peak,biome:districtAt(x,y).biome});
    }
    indexRises();
    for (const mushroom of mushrooms) {
      const dry = nearbyLand(mushroom.x,mushroom.y,.2,true);
      if (dry) [mushroom.x,mushroom.y]=dry;
    }
  }

  seededDecor = decor.map(({x,y})=>({x,y}));
  buildLandscape();
  // Pick a few separated patches in each wilderness and keep their original
  // IDs so harvested mushrooms and carried food remain valid in old saves.
  const patches = new Map();
  for (const entry of [...mushrooms].reverse()) {
    const district=districtAt(entry.x,entry.y);
    const chosen=patches.get(district) ?? [];
    if (district.stage!==undefined || chosen.length>=4 ||
        chosen.some(other=>Math.hypot(other.x-entry.x,other.y-entry.y)<9)) {
      entry.hidden=true;
      continue;
    }
    chosen.push(entry);
    patches.set(district,chosen);
  }
  mushrooms.splice(0,mushrooms.length,...mushrooms.filter(entry=>!entry.hidden));

  const World = {mapVersion,width,height,lobby,chestTiers,regions,districts,arenas,arenaFor,districtFor,districtAt,inside,
    spots,groupFor,tile,rockTile,free,nearbyLand,surface,surfaceAt,surfaces,shoreDepth,bridges,bridgeAxes,move,sight,path,route,decor,biomes,relocate,spread,placeChests,rises,elevation,mushrooms};
  if (typeof module !== "undefined") module.exports = World;
  else window.InsectWorld = World;
})();
