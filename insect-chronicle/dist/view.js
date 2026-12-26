(() => {
  const world = window.InsectWorld;
  const { camera, currentWeapon, enemyScale, flightHeight, isBow, aimRay, corpseMotion } = window.InsectGame;
  const equipment = window.InsectEquipment;
  const weaponModel = window.InsectWeapon;
  const surface = window.InsectGround;
  const loadImage = (file) => Object.assign(new Image(), { src: file });
  const backdrop = loadImage("assets/forest.jpg");
  const heroHead = loadImage("assets/hero-head.png");
  const meshes = window.InsectMeshes;

  const colors = [[48, 55, 32], [36, 53, 44], [47, 60, 36], [51, 42, 56], [74, 44, 31]];
  const materialsFor = [0, 1, 1, 2, 3];
  const land = world.surface;
  const fogs = ["18,29,19", "14,28,26", "17,34,22", "24,22,32", "28,16,13"];
  const icons = new Map();
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const groundDetail = new Int8Array(128 * 128);
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x++) {
      const px = x * Math.PI / 64, py = y * Math.PI / 64;
      const grain = ((x * 374761393 ^ y * 668265263) >>> 10) & 15;
      groundDetail[y * 128 + x] = Math.round(
        Math.sin(px * 2 + py * 3) * 6 + Math.sin(px * 5 - py * 2) * 3 +
        Math.sin(px * 9 + py * 13) * 3 + grain * .7 - 4
      );
    }
  }

  function decorArt(kind, biome) {
    const key = kind + biome;
    if (icons.has(key)) return icons.get(key);
    const art = Object.assign(document.createElement("canvas"), { width: 128, height: 128 });
    const c = art.getContext("2d");
    const glow = ["#e0bd4c", "#81e6b5", "#b9e878", "#c3a1ff", "#ff8551"][biome];
    if (kind === "fern") {
      for (let frond = 0; frond < 9; frond++) {
        const side = (frond - 4) / 4;
        const endX = 65 + side * 57, endY = 30 + Math.abs(side) * 48;
        const point = t => [65 + (endX - 65) * t * t, 125 + (endY - 125) * t];
        c.strokeStyle = "#88a365";
        c.lineWidth = 1.4;
        c.beginPath();
        c.moveTo(65,125);
        c.quadraticCurveTo(65,(125+endY)/2,endX,endY);
        c.stroke();
        for (let i = 3; i <= 10; i++) {
          const t = i / 11, [x,y] = point(t);
          const reach = 20 * Math.sin(t * Math.PI);
          for (const sign of [-1,1]) {
            c.beginPath();
            c.moveTo(x,y);
            c.quadraticCurveTo(x+sign*reach*.72,y-reach*.8,x+sign*reach,y-reach*.55);
            c.quadraticCurveTo(x+sign*reach*.56,y+2,x,y+2);
            c.fillStyle = sign < 0 ? "#718e4f" : "#46613b";
            c.fill();
          }
        }
      }
    } else if (kind === "stone") {
      const facets = [
        [[[13,123],[26,83],[54,61],[78,88],[68,118]],"#667163"],
        [[[54,61],[93,70],[110,93],[78,88]],"#879280"],
        [[[78,88],[110,93],[119,121],[68,118]],"#424e46"],
        [[[26,83],[53,66],[71,84],[52,92]],"#687d4c"],
      ];
      for (const [points,color] of facets) {
        c.fillStyle = color;
        c.beginPath();
        points.forEach(([x,y],i) => i ? c.lineTo(x,y) : c.moveTo(x,y));
        c.fill();
      }
    } else if (kind === "grass") {
      for (let i = 0; i < 12; i++) {
        const x = 16 + i * 8;
        const y = 69 - Math.sin(i * 1.65) * 22 - Math.sin(i * .55) * 14;
        c.beginPath();
        c.moveTo(60 + i * 1.7, 125);
        c.quadraticCurveTo(x + 14, y + 11, x, y);
        c.quadraticCurveTo(x - 2, y + 18, 55 + i * 1.7, 125);
        c.fillStyle = i % 3 === 0 ? glow + "ad" : ["#53763e", "#416b49", "#567745", "#6e5483", "#805035"][biome];
        c.fill();
      }
    } else {
      const light = c.createRadialGradient(63, 49, 2, 63, 49, 53);
      light.addColorStop(0, glow + "ee");
      light.addColorStop(.4, glow + "62");
      light.addColorStop(1, glow + "00");
      c.fillStyle = light;
      c.fillRect(0, 0, 128, 116);
      c.fillStyle = "#504332";
      c.fillRect(60, 62, 7, 64);
      c.fillStyle = "#363323";
      c.fillRect(48, 35, 30, 32);
      c.fillStyle = glow;
      c.fillRect(52, 39, 22, 24);
      c.fillStyle = "#fff0ae";
      c.fillRect(56, 40, 8, 20);
      c.fillStyle = "#4b392b";
      c.fillRect(62, 36, 3, 31);
      c.beginPath();
      c.moveTo(43, 37);
      c.lineTo(63, 25);
      c.lineTo(83, 37);
      c.fill();
    }
    icons.set(key, art);
    return art;
  }

  function renderer(canvas) {
    const ctx = canvas.getContext("2d", { alpha: false });
    const heroLayer = document.createElement("canvas");
    const heroCtx = heroLayer.getContext("2d");
    const floorCanvas = document.createElement("canvas");
    const floorCtx = floorCanvas.getContext("2d", {alpha: false});
    const hillCanvas = document.createElement("canvas");
    const hillCtx = hillCanvas.getContext("2d");
    let w, h, fov, focus, horizon, depths, floor, resizeNeeded = true, quality = 1;
    let hill, hillDepths, hillsVisible;
    let player, eye, game, dirX, dirY, rightX, rightY, biome, quietTint, hitTint;

    function resize() {
      resizeNeeded = false;
      const bounds = canvas.getBoundingClientRect();
      const wide = Math.round(Math.min(960, Math.max(390, bounds.width * .96)) * quality);
      const tall = Math.max(195, Math.min(760, Math.round(wide * bounds.height / Math.max(1, bounds.width))));
      if (w === wide && h === tall) return;
      w = canvas.width = wide;
      h = canvas.height = tall;
      heroLayer.width=w; heroLayer.height=h;
      depths = new Float32Array(w);
      floorCanvas.width = Math.ceil(w * .51);
      floorCanvas.height = Math.ceil(h * .57);
      floor = floorCtx.createImageData(floorCanvas.width, floorCanvas.height);
      hillCanvas.width = floorCanvas.width;
      hillCanvas.height = floorCanvas.height;
      hill = hillCtx.createImageData(hillCanvas.width, hillCanvas.height);
      hillDepths = new Float32Array(hill.width * hill.height);
      const tint = (color) => {
        const grad = ctx.createRadialGradient(w * .50, h * .43, Math.min(w, h) * .19, w * .50, h * .48, Math.max(w, h) * .63);
        grad.addColorStop(0, "#050b0700");
        grad.addColorStop(1, color);
        return grad;
      };
      quietTint = tint("#070c0ba0");
      hitTint = tint("#7b221edc");
    }

    function toScreen(x, y, z) {
      const dx = x - player.x;
      const dy = y - player.y;
      const d = dx * dirX + dy * dirY;
      const scale = focus / Math.max(.035, d);
      return { x: w / 2 + (dx * rightX + dy * rightY) * scale, y: horizon + (eye - z) * scale, d, scale };
    }

    const onGround = (x,y,z = 0) => toScreen(x,y,world.elevation(x,y) + z);

    function hillDepth(x,y) {
      if (!hillsVisible || x < 0 || x >= w || y < 0 || y >= h) return Infinity;
      return hillDepths[Math.floor(y * hill.height / h) * hill.width + Math.floor(x * hill.width / w)] || Infinity;
    }

    function terrain() {
      hillsVisible = world.rises.some(rise => {
        const dx = rise.x - player.x, dy = rise.y - player.y;
        const depth = dx * dirX + dy * dirY;
        return depth > -rise.radius && depth < 22 + rise.radius &&
          Math.abs(dx * rightX + dy * rightY) < depth * fov + rise.radius * 1.3;
      });
      if (!hillsVisible) return;
      hillDepths.fill(0);
      hill.data.fill(0);
      const {width:tw,height:th,data} = hill;
      for (let x = 0; x < tw; x++) {
        const offset = (2 * x / tw - 1) * fov;
        const vx = dirX + rightX * offset, vy = dirY + rightY * offset;
        const limit = Math.min(24, depths[Math.floor(x * w / tw)]);
        let bottom = th;
        for (let d = .12; d < limit && bottom > 0; d += Math.max(.08, d * .025)) {
          const gx = player.x + vx * d, gy = player.y + vy * d;
          const z = world.elevation(gx,gy);
          const top = clamp(Math.floor((horizon + (eye - z) * focus / d) * th / h), 0, th);
          if (top >= bottom) continue;
          if (z > .003) {
            const sx = Math.floor(gx * 35), sy = Math.floor(gy * 35);
            const grit = groundDetail[(Math.floor(gy * 44) & 127) * 128 + (Math.floor(gx * 44) & 127)];
            const mottling = groundDetail[(Math.floor(gy * 10) & 127) * 128 + (Math.floor(gx * 10) & 127)];
            const area = world.biomes[Math.floor(gy) * world.width + Math.floor(gx)];
            const sample = (materialsFor[area] * 4096 + (sy & 63) * 64 + (sx & 63)) * 3;
            const ground = colors[area];
            const red = surface ? surface[sample] : ground[0], green = surface ? surface[sample+1] : ground[1];
            const blue = surface ? surface[sample+2] : ground[2];
            const facing = world.elevation(gx + .2, gy + .16) - z;
            const moss = Math.min(1,z * 1.3);
            const light = 1 - facing * .85;
            const fog = clamp(1 - d / 22,.14,1);
            const tint = grit * .58 + mottling * .75;
            for (let y = top; y < bottom; y++) {
              const index = y * tw + x, p = index * 4;
              const variation = ((x * 31 + y * 17) & 7) * .48 + tint;
              hillDepths[index] = d;
              data[p] = ((ground[0] * .58 + red * .40 + variation + moss * 9) * light - 22) * fog + 22;
              data[p+1] = ((ground[1] * .58 + green * .40 + variation * 1.10 + moss * 17) * light - 29) * fog + 29;
              data[p+2] = ((ground[2] * .58 + blue * .40 + variation * .68 + moss * 3) * light - 21) * fog + 21;
              data[p+3] = 255;
            }
          }
          bottom = top;
        }
      }
      hillCtx.putImageData(hill,0,0);
      ctx.drawImage(hillCanvas,0,0,w,h);
    }

    function ground() {
      const fw = floor.width, fh = floor.height;
      const scaleX = w / fw, scaleY = h / fh;
      const start = clamp(Math.floor((horizon + 1) / scaleY), 0, fh - 1);
      const output = floor.data;
      const wavePhase = game.time*1.18;
      for (let y = start; y < fh; y++) {
        const d = eye * focus / Math.max(1, y * scaleY - horizon);
        const changeX = d * rightX * scaleX / focus, changeY = d * rightY * scaleX / focus;
        let xw = player.x + d * dirX - changeX * fw / 2;
        let yw = player.y + d * dirY - changeY * fw / 2;
        const fog = clamp(1 - d / 19, .1, 1);
        const hazeR = 22 * (1 - fog), hazeG = 29 * (1 - fog), hazeB = 21 * (1 - fog);
        let p = y * fw * 4;
        for (let x = 0; x < fw; x++, p += 4, xw += changeX, yw += changeY) {
          const ix = Math.floor(xw), iy = Math.floor(yw);
          const inside = ix>=0 && iy>=0 && ix<world.width && iy<world.height;
          const cell = iy*world.width+ix;
          const area = inside ? world.biomes[cell] : biome;
          const kind = inside ? world.surfaces[cell] : land.water;
          if (kind===land.water) {
            const ripples = groundDetail[((Math.floor(yw*9+wavePhase*17)&127)*128)+(Math.floor(xw*16+wavePhase*38)&127)];
            const reflection = groundDetail[((Math.floor(yw*2-wavePhase*3)&127)*128)+(Math.floor(xw*2+wavePhase*6)&127)];
            const shallows = inside ? clamp(1+world.shoreDepth[cell]*.87,0,1) : 0;
            const foam = Math.max(0,ripples-5)*3.5 + shallows*(7+Math.max(0,ripples)*2.1);
            output[p] = (13+ripples*.89+reflection+foam*.62)*fog+hazeR;
            output[p+1] = (80+ripples*1.45+reflection*2+foam)*fog+hazeG;
            output[p+2] = (95+ripples*1.6+reflection*2.1+foam)*fog+hazeB;
            output[p+3] = 255;
            continue;
          }
          if (kind===land.bridge) {
            const along = world.bridgeAxes[cell]===1 ? xw : yw;
            const across = world.bridgeAxes[cell]===1 ? yw : xw;
            const seam = along*3.4-Math.floor(along*3.4);
            const grain = groundDetail[(Math.floor(across*15)&127)*128+(Math.floor(along*49)&127)];
            const light = grain+((Math.floor(along*3.4)*13)&15)-(seam<.095?49:0);
            const peg = seam>.15 && seam<.25 && Math.abs(across-Math.round(across))<.055 ? 19 : 0;
            output[p] = (117+light-peg)*fog+hazeR;
            output[p+1] = (78+light*.85-peg)*fog+hazeG;
            output[p+2] = (44+light*.54-peg)*fog+hazeB;
            output[p+3] = 255;
            continue;
          }
          const c = colors[area];
          const sx = Math.floor(xw * 44) & 127;
          const sy = Math.floor(yw * 44) & 127;
          const texture = groundDetail[sy * 128 + sx];
          const tileIndex = materialsFor[area];
          const texel = (tileIndex * 4096 + ((Math.floor(yw * 35) & 63) * 64 + (Math.floor(xw * 35) & 63))) * 3;
          const r = surface ? c[0] * .58 + surface[texel] * .40 : c[0];
          const g = surface ? c[1] * .58 + surface[texel+1] * .40 : c[1];
          const b = surface ? c[2] * .58 + surface[texel+2] * .40 : c[2];
          const light = groundDetail[(Math.floor(yw * 4) & 127) * 128 + (Math.floor(xw * 4) & 127)];
          const canopy = light*.8 + Math.max(0,light + groundDetail[(Math.floor(yw*1.7)&127)*128+(Math.floor(xw*1.7)&127)]-3)*1.8;
          const shore = kind===land.bank ? clamp(1-world.shoreDepth[cell]*.36,0,1) : 0;
          const dirt = kind===land.trail ? 1 : shore*.85;
          output[p] = (r+texture*.54+canopy*1.1+dirt*25)*fog+hazeR;
          output[p+1] = (g+texture*.47+canopy+dirt*10)*fog+hazeG;
          output[p+2] = (b+texture*.33+canopy*.62+dirt*4)*fog+hazeB;
          output[p+3] = 255;
        }
      }
      floorCtx.putImageData(floor, 0, 0, 0, start, fw, fh - start);
      const top = Math.floor(start * scaleY);
      ctx.drawImage(floorCanvas, 0, start, fw, fh - start, 0, top, w, h - top);
    }

    function sky() {
      ctx.fillStyle = "#243322";
      ctx.fillRect(0, 0, w, h);
      if (backdrop.complete && backdrop.naturalWidth) {
        const bw = backdrop.naturalWidth;
        const slice = bw * .46;
        // Mirror adjacent panorama strips at the seam. Pitch moves the
        // horizon without compressing the distant trees.
        const shift = (player.angle / Math.PI + 1)*bw;
        const band = Math.max(w * .60,h*.78);
        const strip = w / .46;
        for (let i=0;i<3;i++) {
          const x = (i*bw-shift)/slice*w;
          if (x >= w || x+strip <= 0) continue;
          ctx.save();
          ctx.translate(x+(i%2 ? strip : 0),horizon+2-band);
          if (i%2) ctx.scale(-1,1);
          ctx.drawImage(backdrop,0,0,bw,backdrop.naturalHeight*.69,0,0,strip,band);
          ctx.restore();
        }
      }
      const shade = ctx.createLinearGradient(0, 0, 0, Math.max(2, horizon));
      shade.addColorStop(0, "rgba(12,22,14,.1)");
      shade.addColorStop(1, `rgba(${fogs[biome]},.75)`);
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, w, horizon + 2);
    }

    function warning(attack) {
      if (attack.ranged) {
        const p = onGround(attack.x, attack.y, .12);
        if (p.d < .2 || p.x < 0 || p.x > w) return;
        ctx.beginPath();
        ctx.ellipse(p.x,p.y,p.scale*.42,p.scale*.14,0,0,Math.PI*2);
        ctx.strokeStyle = attack.color;
        ctx.globalAlpha = .61;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.globalAlpha = 1;
        return;
      }
      const ring = radius => Array.from({length:32},(_,i)=>{
        const angle = Math.PI*i/16;
        return [attack.x+Math.cos(angle)*radius,attack.y+Math.sin(angle)*radius];
      });
      const trace = points => {
        const projected = points.map(([x,y])=>onGround(x,y,.025));
        const clipped = [];
        projected.forEach((point,i)=>{
          const j = (i+projected.length-1)%projected.length;
          const last = projected[j];
          if ((last.d>.085)!==(point.d>.085)) {
            const t = (.085-last.d)/(point.d-last.d);
            clipped.push(onGround(points[j][0]+(points[i][0]-points[j][0])*t,points[j][1]+(points[i][1]-points[j][1])*t,.025));
          }
          if (point.d>.085) clipped.push(point);
        });
        if (clipped.length < 3) return;
        clipped.forEach((p,i)=>i ? ctx.lineTo(p.x,p.y) : ctx.moveTo(p.x,p.y));
        ctx.closePath();
      };

      ctx.beginPath();
      if (attack.lane) {
        const ax = Math.cos(attack.angle), ay = Math.sin(attack.angle);
        trace([[-.1,-1],[attack.travel,-1],[attack.travel,1],[-.1,1]].map(([p,q])=>[
          attack.x+ax*p-ay*q*attack.width,attack.y+ay*p+ax*q*attack.width,
        ]));
      } else {
        trace(ring(attack.reach));
        if (attack.inner) trace(ring(attack.inner));
      }
      const active = game.time >= attack.burst;
      const windup = attack.windup || .6;
      const charge = clamp(1 - (attack.burst - game.time) / windup, 0, 1);
      const pulse = active ? 1 : .75 + .25 * Math.sin(game.time * 22);
      const baseColor = attack.color ?? "#ff734b";
      ctx.fillStyle = attack.color ? attack.color + (active ? "9e" : "30") : active ? "#ff734b9f" : "#a8352d52";
      ctx.strokeStyle = active ? "#fff2c6" : baseColor;
      ctx.lineWidth = active ? 2.6 : 1.6 + charge * 1.1;
      ctx.fill("evenodd");
      ctx.stroke();
      if (!active && charge > .04) {
        ctx.save();
        ctx.globalAlpha = (.32 + .52 * charge) * pulse;
        ctx.beginPath();
        if (attack.lane) {
          const ax = Math.cos(attack.angle), ay = Math.sin(attack.angle);
          const prog = Math.max(.2, attack.travel * charge);
          trace([[-.05,-1],[prog,-1],[prog,1],[-.05,1]].map(([p,q])=>[
            attack.x+ax*p-ay*q*attack.width*.94,attack.y+ay*p+ax*q*attack.width*.94,
          ]));
          ctx.fillStyle = baseColor + "5a";
          ctx.fill();
          ctx.strokeStyle = "#fff1c2";
          ctx.lineWidth = 1.6;
          for (let k=0;k<3;k++) {
            const d = ((game.time * 2.4 + k / 3) % 1) * attack.travel;
            if (d < .35 || d > attack.travel - .25) continue;
            const c = onGround(attack.x+ax*d,attack.y+ay*d,.04);
            const l = onGround(attack.x+ax*(d-.42)-ay*attack.width*.62,attack.y+ay*(d-.42)+ax*attack.width*.62,.04);
            const r = onGround(attack.x+ax*(d-.42)+ay*attack.width*.62,attack.y+ay*(d-.42)-ax*attack.width*.62,.04);
            if (c.d>.1 && l.d>.1 && r.d>.1) {
              ctx.beginPath();
              ctx.moveTo(l.x,l.y); ctx.lineTo(c.x,c.y); ctx.lineTo(r.x,r.y);
              ctx.stroke();
            }
          }
        } else {
          const inner = attack.inner ?? 0;
          const rNow = inner + (attack.reach - inner) * charge;
          trace(ring(rNow));
          if (inner) trace(ring(inner));
          ctx.fillStyle = baseColor + "52";
          ctx.fill("evenodd");
          ctx.beginPath();
          trace(ring(rNow));
          ctx.strokeStyle = "#fff1c2";
          ctx.lineWidth = 1.8;
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    function billboard(image, sx, sy, sw, sh, p, size, lift, params = {}) {
      if (!image || p.d < .16 || p.d > 23 || sw <= 0 || sh <= 0) return;
      const dw = p.scale * size * (params.wide || 1), dh = p.scale * size * sh / sw * (params.tall || 1);
      const left = p.x - dw / 2, top = p.y - dh - lift * p.scale;
      if (left >= w || left + dw <= 0) return;
      ctx.globalAlpha = clamp(1.19 - p.d * .038, .33, 1) * (params.alpha ?? 1);
      if (params.hit) ctx.filter = "brightness(1.35) saturate(1.3)";
      const start = Math.max(0, Math.round(left));
      const end = Math.min(w, Math.ceil(left + dw));
      let run = -1;
      for (let i = start; i <= end; i++) {
        const visible = i < end && depths[i] > p.d - .035 && hillDepth(i,top + dh * .55) + .24 > p.d;
        if (visible && run < 0) run = i;
        if (!visible && run >= 0) {
          const frac = clamp((run - left) / dw, 0, 1);
          const piece = Math.min((i - run) * sw / dw, sw * (1 - frac));
          if (piece > 0) ctx.drawImage(image, sx + frac * sw, sy, piece, sh, run, top, i - run, dh);
          run = -1;
        }
      }
      if (params.hit) ctx.filter = "none";
      ctx.globalAlpha = 1;
    }

    function shadow(p, size, strength=1) {
      if (p.x < 0 || p.x >= w || p.d >= depths[Math.floor(p.x)] ||
          hillDepth(p.x,p.y) + .22 < p.d || p.scale < 0) return;
      const radius = Math.min(w*.44,p.scale*size*.59);
      ctx.save();
      ctx.translate(p.x,p.y);
      ctx.scale(1,clamp(eye/p.d,.12,.48));
      const shade = ctx.createRadialGradient(0,0,0,0,0,radius);
      shade.addColorStop(0,"#060902e8");
      shade.addColorStop(.55,"#06090288");
      shade.addColorStop(1,"#0b130600");
      ctx.globalAlpha *= strength;
      ctx.fillStyle = shade;
      ctx.fillRect(-radius,-radius,2*radius,2*radius);
      ctx.restore();
    }

    function lootLabels(onScreen) {
      const boxes = [];
      const labels = [];
      ctx.font = "600 12px system-ui";
      ctx.textBaseline = "middle";
      ctx.textAlign = "center";
      for (let i = onScreen.length - 1; i >= 0; i--) {
        const {obj, kind, p} = onScreen[i];
        if (kind !== "loot" || p.d < .45 || p.d > 5.5 || p.x < 0 || p.x >= w || p.d >= depths[Math.floor(p.x)] ||
            hillDepth(p.x,p.y - p.scale * .38) + .2 < p.d) continue;
        const data = equipment.item(obj.id);
        const upgrade = Boolean(equipment.upgradeHint(data,game.equipped,game.condition));
        const isVal = data.kind === "treasure";
        const tag = data.rarityLabel ? `[${data.rarityLabel}] ` : "";
        const label = isVal ? `${tag}${data.name} · ¥${data.value.toLocaleString()}` :
          data.kind === "ammo" ? `${data.name} +${obj.amount ?? data.amount}` :
          `${data.relic ? "✦ " : upgrade ? "▲ " : ""}${tag}${data.name}`;
        labels.push({p,data,upgrade: upgrade || isVal,label});
      }
      labels.sort((a,b) => Number(b.upgrade) - Number(a.upgrade));
      for (const {p,data,upgrade,label} of labels) {
        const width = ctx.measureText(label).width + 12;
        const x = p.x - width / 2, y = p.y - p.scale * .72 - 21;
        if (x < 1 || x + width > w - 1 || y < 1 || y + 20 > h ||
            boxes.some(box => x < box.x + box.width + 3 && x + width + 3 > box.x && Math.abs(y - box.y) < 22)) continue;
        boxes.push({x,y,width});
        ctx.fillStyle = upgrade ? "#352a14f4" : "#141d16e8";
        ctx.fillRect(x, y, width, 20);
        if (upgrade) {
          ctx.strokeStyle = "#ffe19b";
          ctx.lineWidth = 1;
          ctx.strokeRect(x+.5,y+.5,width-1,19);
        }
        ctx.fillStyle = upgrade ? "#ffe8a7" : data.color;
        ctx.fillText(label, p.x, y + 10);
      }
      ctx.textBaseline = "alphabetic";
    }

    function upgradeHalo(p, color = "#ffcf71") {
      if (p.x < 0 || p.x >= w || p.d >= depths[Math.floor(p.x)] || hillDepth(p.x,p.y) + .22 < p.d) return;
      const radius = clamp(p.scale*.31,3,38);
      ctx.beginPath();
      ctx.ellipse(p.x,p.y,radius,radius*.32,0,0,Math.PI*2);
      ctx.fillStyle = color + "40";
      ctx.fill();
      ctx.strokeStyle = color + "cc";
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    function model(actor, p, kind) {
      const chest = kind === "chest", knight = kind === "knight", mushroom = !!actor.mushroom;
      if (chest && Math.hypot(player.x - actor.x, player.y - actor.y) < .64) return;
      const loot = kind === "loot" ? equipment.item(actor.id) : null;
      const size = mushroom ? actor.size*1.52 : knight || loot ? 1 : chest ? .86 : enemyScale(actor);
      const left = Math.max(0, Math.floor(p.x - p.scale * size * 1.28));
      const right = Math.min(w, Math.ceil(p.x + p.scale * size * 1.28));
      const top = Math.max(0, Math.floor(p.y - p.scale * size * 2));
      const bottom = Math.min(h, Math.ceil(p.y + p.scale * size * .3));
      let first = -1, visible = false;
      let clipEnd = bottom;
      ctx.save();
      ctx.beginPath();
      for (let x = left; x <= right; x++) {
        let cut = bottom;
        if (hillsVisible && x < right) {
          for (let y = top; y < bottom; y += 2) {
            if (hillDepth(x,y) + .22 < p.d) {
              cut = y;
              break;
            }
          }
        }
        const clear = x < right && depths[x] + .09 > p.d && cut > top;
        if (first >= 0 && (!clear || cut !== clipEnd)) {
          ctx.rect(first,top,x-first,clipEnd-top);
          first = -1;
          visible = true;
        }
        if (clear && first < 0) first = x;
        clipEnd = cut;
      }
      if (visible) {
        ctx.clip();
        if (actor.fall !== undefined) ctx.globalAlpha = corpseMotion(actor,game.time).opacity;
        shadow(p,loot ? .45 : knight ? .64 : mushroom ? .55 : size,actor.flying ? .58 : 1);
        if (!mushroom && !loot && !chest) {
          const length = knight ? .35 : (actor.flying ? .53 : .2)*size;
          shadow(onGround(actor.x+length,actor.y+length*.61),size*.86,.47);
        }
        ctx.globalAlpha = 1;
        if (loot && (loot.kind === "treasure" || equipment.upgradeHint(loot,game.equipped,game.condition))) upgradeHalo(p, loot.color || "#ffcf71");
        // Composite the knight once so overlapping armor facets do not
        // accumulate opacity and hide the opponent at melee distance.
        const fadeHero = knight && player.combat>.04;
        if (fadeHero) heroCtx.clearRect(0,0,w,h);
        meshes.draw(fadeHero ? heroCtx : ctx, toScreen, actor, {time:game.time,size,chest,chestTier:chest && actor.tier,mushroom,viewAngle:player.angle,knight:knight && game,open:chest&&game.opened.includes(actor.id),
          drop:loot && (loot.kind === "treasure" ? "treasure-"+(loot.rarity ?? 0) : loot.style==="wood" ? "wood-shield" : loot.form || loot.kind || loot.slot), distance:p.d, base:world.elevation(actor.x,actor.y),
          aim:knight && isBow(game) ? aimRay(game,player) : null,
          flight:loot ? .052 + Math.sin(game.time * 2 + actor.x) * .018 : chest || knight ? 0 : flightHeight(actor, game.time)});
        if (fadeHero) {
          // Fade only the overlapping upper body, keeping the player's
          // footwork visible below the enemy.
          const veil=heroCtx.createLinearGradient(0,p.y-p.scale*.94,0,p.y);
          veil.addColorStop(0,"rgba(0,0,0,"+player.combat*.84+")");
          veil.addColorStop(.45,"rgba(0,0,0,"+player.combat*.69+")");
          veil.addColorStop(.85,"transparent");
          heroCtx.save();
          heroCtx.globalCompositeOperation="destination-out";
          heroCtx.fillStyle=veil;
          heroCtx.fillRect(0,0,w,h);
          heroCtx.restore();
          ctx.drawImage(heroLayer,0,0);
        }
        if (knight && heroHead.complete && heroHead.naturalWidth && Math.cos(actor.angle - player.angle) < -.25) {
          const breathe = Math.sin(game.time * 2.5) * .007;
          const headZ = world.elevation(actor.x, actor.y) + .972 + breathe;
          const hx = actor.x + Math.cos(actor.angle) * .02, hy = actor.y + Math.sin(actor.angle) * .02;
          const hp = toScreen(hx, hy, headZ);
          if (hp.d > .2) {
            const hh = clamp(hp.scale * .278, 16, h * .44);
            const hw = hh * (heroHead.naturalWidth / heroHead.naturalHeight);
            const dx = hp.x - hw * .5, dy = hp.y - hh * .52;
            ctx.save();
            // Soft chin shadow cast onto the sculpted neck
            ctx.fillStyle = "rgba(18,14,10,.34)";
            ctx.beginPath();
            ctx.ellipse(hp.x, dy + hh * .99, hw * .22, hh * .055, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.drawImage(heroHead, dx, dy, hw, hh);
            ctx.restore();
          }
        }
        if (!chest && actor.attack?.ranged && !actor.attack.resolved) {
          const glow=onGround(actor.x,actor.y,actor.flying?.8:.53);
          ctx.globalAlpha=.62 + Math.sin(game.time*19)*.19;
          ctx.fillStyle=actor.attack.color;
          ctx.beginPath();
          ctx.arc(glow.x,glow.y,clamp(glow.scale*.067,2,12),0,Math.PI*2);
          ctx.fill();
          ctx.globalAlpha=1;
        }
        if (actor.effects) statusParticles(actor);
      }
      ctx.restore();
    }

    // Generate only nearby cells. Each root stays in world space, so the
    // leaves overlap and turn naturally as the camera passes between them.
    const leafTints = [
      ["#405629","#719338","#9dbf54","#ffcd58"],["#204832","#488359","#90b961","#80ebbf"],
      ["#455524","#91a846","#c3d479","#f7efab"],["#383151","#695383","#ac8dba","#e3b3ff"],
      ["#532d1d","#92452b","#bc753c","#ffa14e"],
    ];
    const visibleAt = p => p.d>.18 && p.x>=0 && p.x<w && depths[Math.floor(p.x)]>p.d-.04 && hillDepth(p.x,p.y)+.22>p.d;

    function collectMeadow(list) {
      const cx=Math.floor(player.x),cy=Math.floor(player.y);
      for (let y=cy-17;y<=cy+17;y++) for (let x=cx-17;x<=cx+17;x++) {
        const seed = (Math.imul(x,73856093)^Math.imul(y,19349663))>>>0;
        const tall = seed%29===0;
        const kind=world.surfaceAt(x,y);
        if ((!tall && (seed%4 || quality<.74 && seed%8)) || kind===land.water || kind===land.bridge || kind===land.trail) continue;
        const gx=x+.18+((seed>>7)&63)*.01, gy=y+.2+((seed>>12)&63)*.009;
        const d=(gx-player.x)*dirX+(gy-player.y)*dirY;
        if (d<.36 || d>(tall ? 17 : 8) || Math.abs((gx-player.x)*rightX+(gy-player.y)*rightY)>d*fov+.4) continue;
        const p=onGround(gx,gy);
        if (!visibleAt(p)) continue;
        const zone=world.districtAt(gx,gy);
        if (tall && zone.stage!==undefined && Math.hypot(gx-zone.x-zone.w/2,gy-zone.y-zone.h/2)<8.5) continue;
        const size=(tall ? 1.45 : kind===land.bank ? .22 : .08)*(1+((seed>>4)&31)*.036);
        if (p.y-p.scale*size>h) continue;
        list.push({p,kind:"plant",obj:{x:gx,y:gy,tall,seed,size,biome:zone.biome}});
      }
    }

    function plant({x,y,tall,seed,size,biome},p) {
      if (player.combat>.3 && p.d<player.back+1.7 && Math.abs(p.x-w/2)<w*.38) return;
      const colors = leafTints[biome], z=world.elevation(x,y);
      const sway = Math.sin(game.time*1.5+x*.8+y)*.038;
      const opacity = clamp((p.d-.4)/(tall?2:.65),0,1)*clamp(((tall?17:8)-p.d)*.35,0,1);
      if (!opacity) return;
      if (tall) shadow(p,size*.43,opacity*.66);
      ctx.globalAlpha=opacity;
      const poly=(color,...points)=>{
        if(points.some(q=>q.d<.15))return;
        ctx.beginPath();
        points.forEach((q,i)=>i ? ctx.lineTo(q.x,q.y) : ctx.moveTo(q.x,q.y));
        ctx.closePath();
        ctx.fillStyle=color;
        ctx.fill();
      };
      const at=(t,dx=0,dy=0)=>toScreen(x+size*(dx+t*t*(.12+sway)),y+size*(dy+t*t*.09),z+t*size);
      if (tall) {
        ctx.beginPath();
        ctx.moveTo(p.x,p.y);
        for (let i=1;i<=5;i++) {
          const q=at(i/5);
          ctx.lineTo(q.x,q.y);
        }
        ctx.lineWidth=clamp(size*p.scale*.017,1,8);
        ctx.strokeStyle=colors[1];
        ctx.stroke();
      }
      for (let i=0;i<6;i++) {
        const a = seed%56+i*2.4, c=Math.cos(a), s=Math.sin(a);
        const t = tall ? .12+i*.115 : 0;
        const len = tall ? .48-i*.04 : .36+i*.11;
        const q = (r,b,h)=>at(t+h*len,(c*r+s*b)*len,(s*r-c*b)*len);
        const mid=q(.44,0,tall?.34:.68), tip=q(.91,0,tall?.12:1);
        const root=tall?at(t):p;
        const spread=tall?.20:.12;
        poly(colors[0],root,q(.45,-spread,tall?.21:.60),tip,mid);
        poly(colors[i%2+1],root,mid,tip,q(.45,spread,tall?.23:.63));
      }
      if (tall) {
        const bud = at(1);
        for (let i=0;i<7;i++) {
          const petal=(a,r,t)=>at(t,r*Math.cos(a),r*Math.sin(a));
          const a=i*.898+seed;
          poly(colors[3],bud,petal(a-.43,.085,1.06),petal(a,.155,1.03),petal(a+.43,.085,1.05));
        }
        const mote=at(1.08+.045*Math.sin(game.time*2+seed),.12*Math.cos(game.time+seed),.03);
        glow(mote,colors[3],clamp(p.scale*.14,4,28));
      }
      ctx.globalAlpha=1;
    }

    function glow(p,color,r) {
      const fade=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
      fade.addColorStop(0,"#fffad6");
      fade.addColorStop(.18,color+"cf");
      fade.addColorStop(1,color+"00");
      ctx.fillStyle=fade;
      ctx.fillRect(p.x-r,p.y-r,r*2,r*2);
    }

    const bridgeRails = [];
    for (const bridge of world.bridges) {
      const point = (along,across) => bridge.alongX ? [along,across] : [across,along];
      for (const side of [bridge.left+.15,bridge.right-.15]) {
        for (let d=bridge.start+.25;d<bridge.end-1;d+=2.3) {
          const end = Math.min(bridge.end-.25,d+2.3);
          const [x,y] = point((d+end)/2,side);
          bridgeRails.push({x,y,from:point(d,side),to:point(end,side)});
        }
      }
    }

    function drawRail(rail) {
      const [x1,y1]=rail.from,[x2,y2]=rail.to;
      const nearSide=toScreen(x1,y1,.1);
      const farSide=toScreen(x2,y2,.1);
      if (nearSide.d<.18 && farSide.d<.18) return;
      let u=0,v=1;
      if (nearSide.d<.18) u=(.18-nearSide.d)/(farSide.d-nearSide.d);
      if (farSide.d<.18) v=(nearSide.d-.18)/(nearSide.d-farSide.d);
      const point = (t,z)=>toScreen(x1+(x2-x1)*t,y1+(y2-y1)*t,z);
      const middle=point((u+v)/2,.65);
      if (hillDepth(middle.x,middle.y)+.4<middle.d) return;
      const fog=clamp(1-middle.d/27,.11,1);
      ctx.save();
      ctx.globalAlpha=fog;
      const beam = (top,bottom,color) => {
        const points=[point(u,top),point(v,top),point(v,bottom),point(u,bottom)];
        ctx.beginPath();
        for (const p of points) ctx.lineTo(p.x,p.y);
        ctx.closePath();
        ctx.fillStyle=color;
        ctx.fill();
      };
      beam(.85,.69,"#65472d");
      beam(.855,.796,"#bd9560");
      beam(.37,.275,"#856540");
      for (const at of [0,1]) {
        const tip=point(at,.96), foot=point(at,.015);
        if (tip.d<.18 || hillDepth(tip.x,tip.y)+.22<tip.d) continue;
        const width=clamp(tip.scale*.13,1.6,82);
        ctx.fillStyle="#5a3c23";
        ctx.fillRect(tip.x-width*.5,tip.y,width,foot.y-tip.y);
        ctx.fillStyle="#b28c59";
        ctx.fillRect(tip.x-width*.5,tip.y,width*.46,foot.y-tip.y);
        ctx.fillStyle="#d2af77";
        ctx.fillRect(tip.x-width*.56,tip.y,width*1.12,Math.max(1,width*.24));
      }
      ctx.restore();
    }

    function objects() {
      const onScreen = [];
      const collect = (list, kind, limit) => {
        for (const obj of list) {
          if (kind==="decor" && (obj.hidden || world.surfaceAt(obj.x,obj.y)===land.water ||
            world.surfaceAt(obj.x,obj.y)===land.bridge)) continue;
          if (kind === "loot" && obj.appearAt > game.time || obj.mushroom && game.harvested.has(obj.mushroom)) continue;
          if (Math.abs(obj.x - player.x) > limit || Math.abs(obj.y - player.y) > limit) continue;
          const p = onGround(obj.x, obj.y);
          if (player.combat && kind === "enemy" && p.d < player.back-.1) continue;
          if (player.combat>.4 && kind !== "enemy" && p.d < player.back+.5 && Math.abs(p.x-w/2)<w*.31) continue;
          if (p.d > .16 && p.d <= limit && p.x > -.45 * w && p.x < 1.45 * w) onScreen.push({obj, kind, p});
        }
      };
      collect(world.decor, "decor", 15);
      collectMeadow(onScreen);
      collect(bridgeRails,"rail",24);
      collect(game.enemies.filter(e => e.boss), "enemy", 30);
      collect(game.enemies.filter(e => !e.boss), "enemy", 16);
      collect(game.corpses, "enemy", 11);
      collect(game.chests, "chest", 12);
      collect(game.loot, "loot", 9);
      if (game.thirdPerson && player.back >= .8) onScreen.push({obj:game.player,kind:"knight",p:onGround(game.player.x,game.player.y)});
      onScreen.sort((a, b) => b.p.d - a.p.d);
      for (const {obj, p, kind} of onScreen) {
        if (kind === "plant") plant(obj,p);
        else if (kind==="rail") drawRail(obj);
        else if (kind !== "decor" || obj.mushroom) model(obj, p, kind);
        else {
          shadow(p,obj.size*.65,.62);
          const art = decorArt(obj.kind, obj.biome);
          billboard(art, 0, 0, 128, 128, p, obj.size, 0);
        }
      }
      healthBars(onScreen);
      lootLabels(onScreen);
    }

    const hpGhosts = new WeakMap();

    function healthBars(onScreen) {
      for (const {obj, kind, p} of onScreen) {
        if (kind !== "enemy" || obj.fall !== undefined || obj.hp <= 0) continue;
        if (!obj.boss && !obj.engaged && obj.hp === obj.maxHp) continue;
        const maxD = obj.boss ? 28 : 12;
        if (p.d < .45 || p.d > maxD || p.x < 12 || p.x > w - 12) continue;
        if (hillDepth(p.x, p.y - p.scale * .6) + .2 < p.d) continue;
        const size = enemyScale(obj);
        const topZ = world.elevation(obj.x, obj.y) + (obj.flying ? .62 : .06) + size * (obj.final ? 1.18 : obj.boss ? 1.02 : .72);
        const top = toScreen(obj.x, obj.y, topZ);
        if (top.d < .18 || top.y < 14 || top.y > h - 18) continue;
        const ratio = clamp(obj.hp / obj.maxHp, 0, 1);
        const prev = hpGhosts.get(obj) ?? ratio;
        const ghost = prev > ratio ? Math.max(ratio, prev - .018) : ratio;
        hpGhosts.set(obj, ghost);
        const bw = clamp((obj.boss ? 108 : 54) * Math.min(1.25, 5.5 / Math.max(2.6, p.d)), obj.boss ? 68 : 34, obj.boss ? 132 : 66);
        const bh = obj.boss ? 7 : 4.5;
        const x = clamp(top.x - bw / 2, 10, w - bw - 10);
        const y = clamp(top.y - 12, 16, h - 24);
        ctx.save();
        ctx.fillStyle = "#10130ee6";
        ctx.fillRect(x - 1.5, y - 1.5, bw + 3, bh + 3);
        if (ghost > ratio) {
          ctx.fillStyle = "#fff1ccf0";
          ctx.fillRect(x, y, bw * ghost, bh);
        }
        const angry = obj.final && ratio <= .5;
        ctx.fillStyle = obj.boss ? (angry ? "#ff5c38" : "#df6c3a") : "#c74838";
        ctx.fillRect(x, y, bw * ratio, bh);
        ctx.fillStyle = "rgba(255,255,255,.22)";
        ctx.fillRect(x, y, bw * ratio, Math.max(1, bh * .38));
        ctx.strokeStyle = obj.boss ? (angry ? "#ffbf7a" : "#e6c16d") : "#3e372b";
        ctx.lineWidth = obj.boss ? 1.3 : .9;
        ctx.strokeRect(x - 1.5, y - 1.5, bw + 3, bh + 3);
        if (obj.final) {
          ctx.fillStyle = "#fff2c6";
          ctx.fillRect(x + bw * .5 - .6, y - 1.5, 1.2, bh + 3);
        }
        if (obj.boss) {
          ctx.font = "700 11px system-ui";
          ctx.textAlign = "center";
          ctx.textBaseline = "bottom";
          ctx.strokeStyle = "#141008e8";
          ctx.lineWidth = 3;
          const label = angry ? `${obj.name} · 狂暴` : obj.name;
          ctx.strokeText(label, x + bw / 2, y - 4);
          ctx.fillStyle = angry ? "#ffba75" : "#ffe6a6";
          ctx.fillText(label, x + bw / 2, y - 4);
        }
        if (obj.effects) {
          let ix = x + bw + 5;
          for (const key of Object.keys(obj.effects)) {
            ctx.fillStyle = equipment.elements[key]?.color ?? "#fff";
            ctx.beginPath();
            ctx.arc(ix, y + bh / 2, 3.2, 0, Math.PI * 2);
            ctx.fill();
            ix += 8;
          }
        }
        ctx.restore();
      }
    }

    function statusParticles(actor) {
      for (const key of Object.keys(actor.effects)) {
        ctx.fillStyle = equipment.elements[key].color;
        for (let i = 0; i < 7; i++) {
          const t = (game.time * (key === "fire" ? 1.7 : .8) + i * .143) % 1;
          const a = i * 2.4 + game.time * 2;
          const p = onGround(actor.x + Math.cos(a) * .29, actor.y + Math.sin(a) * .29, .22 + t * .9);
          if (p.d < .16 || hillDepth(p.x,p.y) + .15 < p.d) continue;
          const radius = clamp(p.scale * (1-t) * .036, 1, 6);
          ctx.globalAlpha = (1-t) * .85;
          ctx.fillRect(p.x-radius,p.y-radius,radius*2,radius*2);
        }
      }
      ctx.globalAlpha = 1;
    }

    function sparks() {
      for (const hit of game.impacts) {
        const age = game.time - hit.start;
        const z=world.elevation(hit.x,hit.y)+(hit.z??.37);
        const p=toScreen(hit.x,hit.y,z);
        if (!visibleAt(p)) continue;
        const color=window.InsectGame.playerSkills[hit.skill]?.color ?? equipment.elements[hit.element]?.color ?? (hit.lethal?"#ffb358":"#96eaff");
        ctx.save();
        ctx.globalAlpha=1-age/.6;
        if (age<.17) {
          glow(p,color,clamp(p.scale*.28,14,104)*(1-age/.18));
          const flare=clamp(p.scale*(hit.lethal?.24:.15)*(1-age/.17),5,56);
          ctx.save();
          ctx.globalCompositeOperation="lighter";
          ctx.strokeStyle="#fffbe8";
          ctx.lineWidth=clamp(p.scale*.012,1.6,3.8)*(1-age/.17);
          ctx.beginPath();
          ctx.moveTo(p.x-flare,p.y); ctx.lineTo(p.x+flare,p.y);
          ctx.moveTo(p.x,p.y-flare*.75); ctx.lineTo(p.x,p.y+flare*.75);
          ctx.stroke();
          ctx.restore();
        }
        if (hit.angle!==undefined) {
          const dx=Math.cos(hit.angle),dy=Math.sin(hit.angle);
          if (!hit.ranged && hit.skill===undefined && age<.24) {
            // Double-layered crescent slash across the struck surface.
            const dir=hit.alternate?1:-1;
            const path = (i,offset,scale=1) => {
              const t = i/9-1;
              const along=.29*t*t-.15+offset, side=t*(.44+age)*scale;
              return toScreen(hit.x+dx*along-dy*side,hit.y+dy*along+dx*side,z-.28*t*dir*scale+offset);
            };
            ctx.beginPath();
            for (let i=0;i<=18;i++) {
              const a=path(i,0,1);
              if(a.d>.15)ctx.lineTo(a.x,a.y);
            }
            ctx.strokeStyle=color+"66";
            ctx.lineWidth=clamp(p.scale*.07,7,22);
            ctx.stroke();
            ctx.strokeStyle="#fffbe8";
            ctx.lineWidth=clamp(p.scale*.015,2,5.5);
            ctx.stroke();
            for (let i=18;i>=0;i--) {
              const a=path(i,.082*Math.sin(Math.PI*i/18),1);
              if(a.d>.15)ctx.lineTo(a.x,a.y);
            }
            ctx.fillStyle=color+"82";
            ctx.fill();
            if (age>.03) {
              ctx.beginPath();
              for (let i=0;i<=14;i++) {
                const a=path(i*18/14,-.08,.76);
                if(a.d>.15)ctx.lineTo(a.x,a.y);
              }
              ctx.strokeStyle="#fff8df99";
              ctx.lineWidth=clamp(p.scale*.01,1.2,3);
              ctx.stroke();
            }
          }
          if (age<.26) {
            const t=age/.26;
            const radius=clamp(p.scale*(.08+.40*Math.sqrt(t)),6,128);
            ctx.beginPath();
            ctx.ellipse(p.x,p.y,radius,radius*.74,hit.alternate?.63:-.63,0,Math.PI*2);
            ctx.strokeStyle=color;
            ctx.lineWidth=1.4+3.1*(1-t);
            ctx.globalAlpha=(1-t)*.92;
            ctx.stroke();
            ctx.globalAlpha=1-age/.6;
          }
          const n=hit.lethal ? 26 : hit.skill!==undefined ? 20 : 16;
          for(let i=0;i<n;i++){
            const a=hit.angle+i*2.4, vx=Math.cos(a)*(1.35+i%5*.25), vy=Math.sin(a)*(1.35+i%5*.25);
            const at=t=>toScreen(hit.x+t*vx,hit.y+t*vy,z+t*(i%6*.56-.55)-5.2*t*t);
            const tip=at(age),tail=at(Math.max(0,age-.042));
            if(!visibleAt(tip) || tail.d<.14 || tip.y>horizon+eye*tip.scale)continue;
            ctx.beginPath();
            ctx.moveTo(tail.x,tail.y);
            ctx.lineTo(tip.x,tip.y);
            ctx.strokeStyle=i%3?color:"#fff9ed";
            ctx.lineWidth=clamp(tip.scale*.010,1.1,3.2);
            ctx.stroke();
            if (i%4===0 && age<.35) {
              const s=clamp(tip.scale*.018,1.5,4.8)*(1-age/.35);
              ctx.fillStyle=i%8?"#5c4a35":color;
              ctx.fillRect(tip.x-s*.5,tip.y-s*.5,s,s);
            }
          }
        }
        const pop=age<.1 ? 1+(.1-age)*3.8 : 1;
        const fontSize=Math.round(clamp(p.scale*.095,16,hit.lethal?40:hit.skill!==undefined?34:30)*pop);
        const label="-"+hit.amount;
        const side=hit.alternate?-1:1;
        const x=clamp(p.x+side*(fontSize*1.9+Math.min(w*.14,p.scale*.42)),fontSize*2,w-fontSize*2);
        const y=clamp(p.y-p.scale*.13-age*h*.33,h*.18,h*.76);
        ctx.font="800 "+fontSize+"px system-ui";
        ctx.lineWidth=3;
        ctx.textAlign="center";
        ctx.strokeStyle="#221910";
        ctx.strokeText(label,x,y);
        ctx.fillStyle=color;
        ctx.fillText(label,x,y);
        ctx.restore();
      }
    }

    function battleSignals() {
      ctx.save();
      const bossActive = game.enemies.some(e => e.boss && e.engaged);
      if (bossActive) {
        const vig = ctx.createRadialGradient(w/2,h/2,Math.min(w,h)*.34,w/2,h/2,Math.max(w,h)*.72);
        vig.addColorStop(0,"rgba(8,10,8,0)");
        vig.addColorStop(1,"rgba(8,10,8,.28)");
        ctx.fillStyle = vig;
        ctx.fillRect(0,0,w,h);
      }
      if (game.dodge > game.time) {
        const left = clamp((game.dodge - game.time) / .25, 0, 1);
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = "#dff7ff";
        ctx.globalAlpha = left * .42;
        ctx.lineWidth = 1.6;
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2 + .22;
          const r0 = Math.min(w,h) * (.32 + (1 - left) * .12);
          const r1 = Math.max(w,h) * .68;
          ctx.beginPath();
          ctx.moveTo(w/2 + Math.cos(a) * r0, h/2 + Math.sin(a) * r0 * .78);
          ctx.lineTo(w/2 + Math.cos(a) * r1, h/2 + Math.sin(a) * r1 * .78);
          ctx.stroke();
        }
        ctx.restore();
      }
      if (game.blockUntil>game.time) {
        const left=(game.blockUntil-game.time)/.28;
        const rad=h*(.145+.06*(1-left));
        ctx.globalAlpha=left;
        ctx.strokeStyle="#ffe2a4";
        ctx.lineWidth=2.5+4.5*left;
        ctx.beginPath();
        ctx.arc(w/2,h/2,rad,-2.7,-.44);
        ctx.stroke();
        ctx.globalCompositeOperation="lighter";
        for (let i=0;i<8;i++) {
          const a=-2.5+i*.29;
          const s=rad*(1.04+(1-left)*.35);
          const e=s+h*(.025+.03*left);
          ctx.strokeStyle=i%2?"#ffd97a":"#fffdf0";
          ctx.lineWidth=1.5+1.8*left;
          ctx.beginPath();
          ctx.moveTo(w/2+Math.cos(a)*s,h/2+Math.sin(a)*s);
          ctx.lineTo(w/2+Math.cos(a)*e,h/2+Math.sin(a)*e);
          ctx.stroke();
        }
        ctx.globalCompositeOperation="source-over";
        ctx.font="700 13px system-ui";
        ctx.textAlign="center";
        ctx.strokeStyle="#241a0ce8";
        ctx.lineWidth=3;
        const ty=h/2-rad-10-(1-left)*10;
        ctx.strokeText("格挡",w/2,ty);
        ctx.fillStyle="#ffe7a8";
        ctx.fillText("格挡",w/2,ty);
        ctx.globalAlpha=1;
      }
      if (game.hp>0 && game.hp/game.maxHp<.30) {
        const pulse=(.16+.12*Math.sin(game.time*5.5))*(1-game.hp/(game.maxHp*.30));
        const edge=ctx.createRadialGradient(w/2,h/2,Math.min(w,h)*.28,w/2,h/2,Math.max(w,h)*.65);
        edge.addColorStop(0,"rgba(180,25,18,0)");
        edge.addColorStop(1,`rgba(180,25,18,${pulse.toFixed(3)})`);
        ctx.fillStyle=edge;
        ctx.fillRect(0,0,w,h);
      }
      if (game.hurtUntil>game.time) {
        const a=game.hitFrom-player.angle-Math.PI/2;
        ctx.globalAlpha=clamp((game.hurtUntil-game.time)*4,0,1);
        ctx.strokeStyle="#ff7854";
        ctx.lineWidth=4;
        ctx.beginPath();
        ctx.arc(w/2,h/2,h*.146,a-.46,a+.46);
        ctx.stroke();
      }
      const hit=game.impacts.at(-1);
      if (hit?.angle!==undefined && game.time-hit.start<.18) {
        const t=(game.time-hit.start)/.18;
        ctx.globalAlpha=1-t;
        ctx.translate(w/2,h/2);
        ctx.strokeStyle=hit.lethal?"#ffae56":"#fff6ce";
        ctx.lineWidth=2;
        for (let i=0;i<4;i++) {
          ctx.rotate(Math.PI*.5);
          const d=8+t*6;
          ctx.beginPath();
          ctx.moveTo(d,d);
          ctx.lineTo(d+6,d+6);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // Draw skill trails in world coordinates before the creatures, so their
    // silhouettes stay readable even when several warnings overlap.
    function trail(points,color,width,opacity=1) {
      ctx.beginPath();
      let connected=false;
      for (const p of points) {
        if (p.d<.16 || p.x<0 || p.x>=w || !visibleAt(p)) {connected=false;continue;}
        if (connected) ctx.lineTo(p.x,p.y);
        else ctx.moveTo(p.x,p.y);
        connected=true;
      }
      const alpha=ctx.globalAlpha;
      ctx.strokeStyle=color;
      ctx.lineWidth=width*3.4;
      ctx.globalAlpha=alpha*opacity*.19;
      ctx.stroke();
      ctx.lineWidth=width;
      ctx.globalAlpha=alpha*opacity;
      ctx.stroke();
      ctx.globalAlpha=alpha;
    }

    function playerSkillEffects() {
      if (!game.skillEffects.length) return;
      ctx.save();
      ctx.globalCompositeOperation="lighter";
      for (const effect of game.skillEffects) {
        const {x,y,angle,color,range,index,start}=effect;
        const age=game.time-start;
        const at=(a,r,z)=>onGround(x+Math.cos(a)*r,y+Math.sin(a)*r,z);
        if (index===0) {
          const t=clamp(age/.49,0,1);
          ctx.globalAlpha=1-t;
          for (let layer=0;layer<3;layer++) {
            const points=Array.from({length:25},(_,i)=>{
              const u=i/12-1;
              return at(angle+u*.53,Math.max(.24,range*(.18+.88*t)-u*u*.72-layer*.32),
                .48+u*.26+layer*.09);
            });
            trail(points,layer ? color : "#d9fbff",layer ? 2 : 4);
          }
        } else if (index===1) {
          const t=clamp(age/.70,0,1);
          ctx.globalAlpha=1-t;
          const radius=.34+range*(1-(1-t)**2);
          for (const layer of [0,.27,.52]){
            trail(Array.from({length:45},(_,i)=>at(i*Math.PI/22,Math.max(.15,radius-layer),.055)),color,layer ? 1.2 : 3);
          }
          for(let i=0;i<18;i++) {
            const a=i*2.4;
            const high=at(a,radius,.09+Math.sin(t*Math.PI)*(i%4+1)*.19);
            trail([at(a,radius*.90,.02),high],color,1.8);
          }
        } else {
          const t=clamp(age/1.15,0,1);
          ctx.globalAlpha=1-t;
          for (let j=0;j<14;j++){
            const a=j*2.399, r=1+range*.79*((j*.618)%1);
            const phase=Math.min(1,Math.max(0,(age-j*.014)/.43));
            if (phase<=0) continue;
            const head=at(a,r,.09+2.8*(1-phase)**2);
            if (!visibleAt(head)) continue;
            trail([at(a-.12,r+.35,1.15+2.8*(1-phase)**2),head],color,3.8);
            glow(head,color,clamp(head.scale*(phase<1?.085:.13),4,31));
          }
          const radius=Math.min(range,range*t*1.8+.4);
          trail(Array.from({length:53},(_,i)=>at(i*Math.PI/26,radius,.04)),"#ffe6a6",3.6);
        }
      }
      ctx.restore();
    }

    function sigils() {
      ctx.save();
      ctx.globalCompositeOperation="lighter";
      for (const e of game.enemies) {
        const angry = e.final && e.hp <= e.maxHp/2 && e.hp > 0;
        const cast=e.attack;
        if (angry && (!cast || game.time>cast.impact+.17)) {
          const p=onGround(e.x,e.y);
          if (visibleAt(p)) {
            const size=enemyScale(e);
            const at=(a,r,z)=>onGround(e.x+Math.cos(a)*r*size,e.y+Math.sin(a)*r*size,z*size);
            ctx.globalAlpha=.28+.18*Math.sin(game.time*8);
            trail(Array.from({length:25},(_,j)=>at(j*Math.PI/12+game.time,.88,.04)),"#ff6e3a",2.2);
          }
        }
        if (!cast || !e.boss || game.time>cast.impact+.17) continue;
        const p=onGround(e.x,e.y);
        if (!visibleAt(p)) continue;
        const color=cast.color??e.skill.color;
        const charge=clamp(1+(game.time-cast.burst)/cast.windup,0,1);
        const size=enemyScale(e);
        const spin=game.time*1.7+charge*charge*1.5;
        const at=(a,r,z)=>onGround(e.x+Math.cos(a)*r*size,e.y+Math.sin(a)*r*size,z*size);
        ctx.globalAlpha=(.38+.62*charge)*clamp((cast.impact+.17-game.time)/.17,0,1);
        for (let side=0;side<2;side++) {
          const count=side?6:3;
          for (let n=0;n<count;n++) {
            const start=n*Math.PI*2/count+(side?spin:-spin);
            const radius=side?.92:.78;
            const arc=Array.from({length:8},(_,j)=>at(start+j*.80/count,radius,.035));
            trail(arc,color,side?1.5:2.5,.88);
            if (side) {
              const rune=[at(start-.063,.99,.04),at(start,1.14,.04),at(start+.063,.99,.04)];
              trail(rune,color,1.7);
            }
          }
        }
        for (let i=0;i<6;i++) {
          const a=spin*.8+i*Math.PI/3;
          const top=.15+charge*(e.flying?1.35:1.05);
          trail([at(a,.95,.03),at(a,.82,top)],color,1.4,.42+.45*charge);
        }
        for (let i=0;i<14;i++) {
          const phase=(game.time*1.25+i*.381)%1;
          const a=spin+i*2.4;
          const mote=at(a,.94-.28*phase,.03+phase*(e.flying?1.15:.86));
          if(!visibleAt(mote)) continue;
          trail([at(a-.23,.94-.28*phase,phase*.59),mote],color,1.1,1-phase);
          glow(mote,color,clamp(mote.scale*.055,2,16));
        }
      }
      ctx.restore();
    }

    function eruptions() {
      ctx.save();
      ctx.globalCompositeOperation="lighter";
      for (const hazard of game.hazards) {
        const {x,y,color,reach,zone}=hazard;
        const age=game.time-hazard.impact;
        const t=clamp(age/.34,0,1);
        const at=(a,r,z)=>onGround(x+r*Math.cos(a),y+r*Math.sin(a),z);
        if (zone.biome===3) {
          // Spider silk tightens during the tell, then lingers with the slow.
          ctx.globalAlpha=clamp(1+age*1.55,.08,.84)*clamp((hazard.end-game.time)*4,0,1);
          const web=(i,r)=>at(i*Math.PI/8,r*reach,.038+.16*(1-r)*Math.max(0,1-t));
          for(let i=0;i<16;i+=2) trail([web(i,0),web(i,1)],color,1.2);
          for(let r=1;r<4;r++) trail(Array.from({length:17},(_,i)=>web(i,r*.27*(i%2?.79:1))),color,1);
          continue;
        }
        if (age<-.3 || t>=1) continue;
        ctx.globalAlpha=1-t;
        if (hazard.lane) {
          // Two crossing, moving sickle edges along the telegraphed lanes.
          if (age<0) continue;
          const a=hazard.angle;
          const edge=(i,offset)=>{
            const u=i/10-1;
            const d=clamp(t*1.53,0,1)*hazard.travel-.6*u*u-offset;
            const s=u*hazard.width;
            return onGround(x+Math.cos(a)*d-Math.sin(a)*s,y+Math.sin(a)*d+Math.cos(a)*s,.53+.38*u);
          };
          for(const offset of [0,.14,.3]) {
            trail(Array.from({length:21},(_,i)=>edge(i,offset)),color,offset?2:4,1-2*offset);
          }
          continue;
        }
        if (zone.biome===0 || zone.biome===4) {
          const bee=zone.biome===0;
          // A single focused sting versus a fan of falling venom shards.
          for(let i=0;i<(bee?1:5);i++) {
            const a=i*2.4, r=i?.57:0;
            const z=Math.max(.045,-age*(bee?10:8)+i*.077);
            const head=at(a,r,z);
            if (!visibleAt(head)) continue;
            const tint=i%2?"#abef66":color;
            const length=age<0?1.35:.64*(1-t);
            const tip=at(a,r+length*.24,z+length);
            trail([head,tip],tint,i?2:3);
            glow(head,tint,clamp(head.scale*.126,4,32));
          }
        }
        if (age<0) continue;
        const radius=(hazard.inner??0)+(reach-(hazard.inner??0))*(1-(1-t)**2);
        trail(Array.from({length:49},(_,i)=>at(i*Math.PI/24,radius,.06)),color,2.6);
        if (zone.biome===1) {
          for (let i=0;i<22;i++) {
            const a=i*2.4;
            const lift=Math.sin(t*Math.PI)*(.21+i%5*.13);
            const tip=at(a,radius,lift);
            if (!visibleAt(tip)) continue;
            const r=clamp(tip.scale*.049,2,13);
            ctx.fillStyle=i%3?"#eb803b":"#ffdf90";
            ctx.beginPath();
            ctx.moveTo(tip.x,tip.y-r);
            ctx.lineTo(tip.x+r*.79,tip.y);
            ctx.lineTo(tip.x,tip.y+r*1.44);
            ctx.lineTo(tip.x-r,tip.y);
            ctx.fill();
            trail([tip,at(a,radius,.02)],color,1.3,.6);
          }
        }
      }
      ctx.restore();
    }

    function finishBurst() {
      ctx.save();
      ctx.globalCompositeOperation="lighter";
      for (const body of game.corpses) {
        const age=game.time-body.fall;
        if (!body.boss || age>.92) continue;
        const t=age/.92;
        ctx.globalAlpha=Math.sin(t*Math.PI);
        const color=body.skill.color;
        for (let i=0;i<26;i++) {
          const a=i*2.4+t*1.4;
          const r=.2+Math.sqrt(t)*(.8+i%4*.24);
          const tip=onGround(body.x+r*Math.cos(a),body.y+r*Math.sin(a),.03+t*t*(.8+i%5*.34));
          if (!visibleAt(tip)) continue;
          const radius=clamp(tip.scale*.09,4,21);
          glow(tip,color,radius);
          ctx.fillStyle="#ffefbd";
          ctx.fillRect(tip.x-1,tip.y-radius*.46,2,radius*.92);
        }
      }
      ctx.restore();
    }

    function landingDust() {
      for (const body of game.corpses) {
        const {sinceLanding:age} = corpseMotion(body,game.time);
        if (!body.meleeFall || age < 0 || age > .48 || Math.hypot(body.x-player.x,body.y-player.y) > 9) continue;
        const size = enemyScale(body);
        for (let i = 0; i < 11; i++) {
          const angle = i*2.4;
          const spread = size * (.17 + age*(.9+i%4*.20));
          const z = Math.max(.018,age*(.62+i%3*.22)-age*age*1.6);
          const p = onGround(body.x+Math.cos(angle)*spread,body.y+Math.sin(angle)*spread,z);
          if (p.d < .18 || p.x < 0 || p.x >= w || p.d >= depths[Math.floor(p.x)] || hillDepth(p.x,p.y) + .22 < p.d) continue;
          const radius = clamp(p.scale*size*(.016+age*.08),1.5,14);
          ctx.globalAlpha = .46*(1-age/.48);
          ctx.fillStyle = i%3 ? "#baaa7d" : "#e2c397";
          ctx.beginPath();
          ctx.ellipse(p.x,p.y,radius,radius*.55,angle/4,0,Math.PI*2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    }

    function arrows() {
      for (const arrow of game.projectiles) {
        const head = toScreen(arrow.x, arrow.y, arrow.z);
        if (head.d < .18 || head.x < 0 || head.x >= w || head.d >= depths[Math.floor(head.x)] || hillDepth(head.x,head.y) + .1 < head.d) continue;
        const shaft = Math.min(.49,arrow.travelled*.70);
        const tail = toScreen(arrow.x - Math.cos(arrow.angle) * shaft, arrow.y - Math.sin(arrow.angle) * shaft,
          arrow.z - arrow.slope * shaft);
        ctx.beginPath();
        ctx.moveTo(tail.x, tail.y);
        ctx.lineTo(head.x, head.y);
        ctx.strokeStyle = equipment.elements[arrow.element]?.color ?? "#f8dab0e6";
        ctx.lineWidth = clamp(head.scale * .013, 1.2, 3.8);
        ctx.stroke();
        if (arrow.element) {
          const tint = equipment.elements[arrow.element].color;
          glow(head,tint,clamp(head.scale*.052,4.5,19));
          for (let k=1;k<=2;k++) {
            const drop=toScreen(arrow.x-Math.cos(arrow.angle)*k*.24,arrow.y-Math.sin(arrow.angle)*k*.24,arrow.z-arrow.slope*k*.24);
            if (drop.d>.18) {
              ctx.globalAlpha=.55/k;
              ctx.fillStyle=tint;
              ctx.beginPath();
              ctx.arc(drop.x,drop.y,clamp(drop.scale*.014,1.2,3.4),0,Math.PI*2);
              ctx.fill();
            }
          }
          ctx.globalAlpha=1;
        }
        ctx.fillStyle = "#fff4cb";
        ctx.fillRect(head.x - 1.5, head.y - 1.5, 3, 3);
      }
    }

    function enemyBolts() {
      for(const bolt of game.bolts){
        const p=toScreen(bolt.x,bolt.y,bolt.z);
        if(p.d<.14 || p.x<0 || p.x>=w || depths[Math.floor(p.x)]<p.d || hillDepth(p.x,p.y) + .1 < p.d)continue;
        const radius=clamp(p.scale*(bolt.boss?.112:.087),2,bolt.boss?24:19);
        const tailLen=bolt.boss?.78:.46;
        const tail=toScreen(bolt.x-tailLen*Math.cos(bolt.angle),bolt.y-tailLen*Math.sin(bolt.angle),bolt.z-tailLen*bolt.slope);
        if (tail.d>.15) {
          ctx.beginPath();
          ctx.moveTo(tail.x,tail.y);
          ctx.lineTo(p.x,p.y);
          ctx.lineWidth=radius*.92;
          ctx.strokeStyle=bolt.color+"88";
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(tail.x,tail.y);
          ctx.lineTo(p.x,p.y);
          ctx.lineWidth=radius*.28;
          ctx.strokeStyle="#fff7dfb8";
          ctx.stroke();
        }
        glow(p,bolt.color,radius*(bolt.boss?3.2:2.8));
        if (bolt.boss) {
          ctx.save();
          ctx.translate(p.x,p.y);
          ctx.rotate(game.time*7+bolt.angle);
          ctx.strokeStyle="#fff4d6cc";
          ctx.lineWidth=1.5;
          const r=radius*1.32;
          ctx.beginPath();
          ctx.moveTo(0,-r); ctx.lineTo(r,0); ctx.lineTo(0,r); ctx.lineTo(-r,0);
          ctx.closePath();
          ctx.stroke();
          ctx.restore();
        }
        ctx.fillStyle=bolt.color;
        ctx.globalAlpha=.30;
        ctx.beginPath();
        ctx.arc(p.x,p.y,radius*1.57,0,Math.PI*2);
        ctx.fill();
        ctx.globalAlpha=.93;
        ctx.beginPath();
        ctx.arc(p.x,p.y,radius*.81,0,Math.PI*2);
        ctx.fill();
        ctx.fillStyle="#fff4d6";
        ctx.fillRect(p.x-radius*.28,p.y-radius*.28,radius*.56,radius*.56);
        ctx.globalAlpha=1;
      }
    }

    function lobbyRing() {
      const lb = world.lobby;
      if (!lb || Math.hypot(player.x - lb.x, player.y - lb.y) > 22) return;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const pts = Array.from({length: 49}, (_, i) => {
        const a = i * Math.PI / 24;
        return onGround(lb.x + Math.cos(a) * lb.radius, lb.y + Math.sin(a) * lb.radius, .04);
      });
      trail(pts, game.leftLobby ? "#7ae6d4" : "#ffd86b", 2.6, .68 + .18 * Math.sin(game.time * 3));
      const inner = Array.from({length: 33}, (_, i) => {
        const a = i * Math.PI / 16;
        return onGround(lb.x + Math.cos(a) * 1.15, lb.y + Math.sin(a) * 1.15, .04);
      });
      trail(inner, "#ffeb9a", 1.8, .55);
      ctx.restore();
    }

    function combatLights() {
      ctx.save();
      ctx.globalCompositeOperation="lighter";
      const pool = (x,y,color,size,alpha) => {
        const p=onGround(x,y,.03);
        if (!visibleAt(p) || p.d>22) return;
        const rx=clamp(p.scale*size,10,w*.42);
        const ry=rx*clamp(eye/p.d,.15,.46);
        ctx.save();
        ctx.translate(p.x,p.y);
        ctx.scale(1,ry/rx);
        ctx.globalAlpha=alpha;
        const g=ctx.createRadialGradient(0,0,0,0,0,rx);
        g.addColorStop(0,color+"cc");
        g.addColorStop(.45,color+"44");
        g.addColorStop(1,color+"00");
        ctx.fillStyle=g;
        ctx.fillRect(-rx,-rx,rx*2,rx*2);
        ctx.restore();
      };
      for (const e of game.enemies) {
        if (e.attack && e.boss) pool(e.x,e.y,e.attack.color??e.skill.color,enemyScale(e)*1.45,.34);
      }
      for (const b of game.bolts) {
        if (b.boss) pool(b.x,b.y,b.color,.75,.28);
      }
      for (const fx of game.skillEffects) {
        const age=game.time-fx.start;
        if (age<.75) pool(fx.x,fx.y,fx.color,fx.range*.52,.32*(1-age/.75));
      }
      for (const hit of game.impacts) {
        const age=game.time-hit.start;
        if (age<.22) {
          const c=window.InsectGame.playerSkills[hit.skill]?.color ?? equipment.elements[hit.element]?.color ?? "#ffe09e";
          pool(hit.x,hit.y,c,hit.lethal?1.35:.82,.38*(1-age/.22));
        }
      }
      ctx.restore();
    }

    const sporeColors = ["#e8d878","#86f2c7","#c4f08c","#d2b3ff","#ff9c63"];
    function spores() {
      ctx.save();
      ctx.globalCompositeOperation="lighter";
      const tint=sporeColors[biome]||"#e8d878";
      ctx.fillStyle=tint;
      for (let i=0;i<16;i++) {
        const px=Math.floor(player.x/8)*8+((i*37)%17)-8+Math.sin(game.time*.38+i*1.9)*2.4;
        const py=Math.floor(player.y/8)*8+((i*53)%17)-8+Math.cos(game.time*.32+i*2.3)*2.4;
        const pz=world.elevation(px,py)+.45+((i*19)%10)*.18+Math.sin(game.time*.9+i)*.22;
        const p=toScreen(px,py,pz);
        if (p.d<.8 || p.d>14 || p.x<0 || p.x>=w || p.y<0 || p.y>=h) continue;
        const r=clamp(p.scale*.018,1,3.4);
        ctx.globalAlpha=(.22+.24*Math.sin(game.time*2.2+i*1.7))*clamp(1-p.d/14,0,1);
        ctx.beginPath();
        ctx.arc(p.x,p.y,r,0,Math.PI*2);
        ctx.fill();
      }
      ctx.restore();
    }

    function render(state) {
      game = state;
      if (resizeNeeded || !w) resize();
      player = camera.pose(game, h, h / w);
      eye = player.eye;
      dirX = Math.cos(player.angle);
      dirY = Math.sin(player.angle);
      rightX = -dirY;
      rightY = dirX;
      horizon = player.horizon;
      fov = player.fov;
      focus = w/(2*fov);
      biome = world.biomes[Math.floor(player.y) * world.width + Math.floor(player.x)] || 0;
      const shake = game.shake || 0;
      const sx = shake > .01 ? Math.sin(game.time * 61) * shake * 5.5 : 0;
      const sy = shake > .01 ? Math.cos(game.time * 47) * shake * 4.2 : 0;
      ctx.save();
      if (sx || sy) ctx.translate(sx, sy);
      sky();
      ground();
      game.enemies.forEach(enemy => { if (enemy.attack) warning(enemy.attack); });
      for (const hazard of game.hazards) warning(hazard);
      depths.fill(Infinity);
      terrain();
      if (hillsVisible) {
        for (const enemy of game.enemies) {
          const p = onGround(enemy.x,enemy.y,.12);
          if (enemy.attack && world.elevation(enemy.x,enemy.y) > .04 && p.x >= 0 && p.x < w &&
              p.d > 0 && depths[Math.floor(p.x)] > p.d && hillDepth(p.x,p.y) + .35 > p.d) warning(enemy.attack);
        }
      }
      sigils();
      lobbyRing();
      combatLights();
      playerSkillEffects();
      eruptions();
      finishBurst();
      objects();
      spores();
      landingDust();
      sparks();
      enemyBolts();
      arrows();
      const weapon = currentWeapon(game);
      if (!game.thirdPerson || player.back < .8) {
        if (weapon?.kind === "bow") {
          if (game.shieldRaise<.52) weaponModel.bow(ctx,w,h,game);
        }
        else weaponModel.render(ctx, w, h, game, weapon);
        weaponModel.shield(ctx,w,h,game,window.InsectGame.effectiveGear(game,"shield"));
      }
      battleSignals();
      ctx.fillStyle = game.hurtUntil > game.time ? hitTint : quietTint;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
    new ResizeObserver(() => { resizeNeeded = true; }).observe(canvas);
    return { render, ratio: () => w ? h / w : .55, height: () => h ?? 340,
      setScale(value) { quality = value; resizeNeeded = true; } };
  }

  window.InsectView = { renderer };
})();
