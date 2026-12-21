(() => {
  const clamp = x => Math.max(0, Math.min(1, x));
  const faces = [];
  const blade = [[-.04,.094],[.38,.115],[.88,.108],[1.21,.082],[1.43,.002]];
  const vertexRing = ([y, width]) => [
    [-width,y,0],[-width*.62,y,.026],[width*.62,y,.026],[width,y,0],
    [width*.62,y,-.026],[-width*.62,y,-.026],
  ];
  for (let i = 0; i < blade.length - 1; i++) {
    const a = vertexRing(blade[i]), b = vertexRing(blade[i+1]);
    for (let j = 0; j < a.length; j++) {
      const k = (j + 1) % a.length;
      faces.push({points:[a[j],a[k],b[k],b[j]],palette:"blade",edge:j !== 1 && j !== 4,tone:j < 3 ? 1 : .82});
    }
  }

  function box(x, y, z, dx, dy, dz, palette, list=faces) {
    const p = [
      [x,y,z], [x+dx,y,z], [x+dx,y+dy,z], [x,y+dy,z],
      [x,y,z+dz], [x+dx,y,z+dz], [x+dx,y+dy,z+dz], [x,y+dy,z+dz],
    ];
    [[0,1,2,3],[7,6,5,4],[4,5,1,0],[2,6,7,3],[0,3,7,4],[1,5,6,2]].forEach((side,i) => {
      list.push({ points: side.map(v => p[v]), palette, tone: [1,.85,.68,1.12,.78,.93][i] });
    });
  }
  for (let i=0;i<5;i++) box(-.082, -.53+i*.093, -.057, .164,.087,.11, i % 2 ? "leather" : "brass");
  box(-.245,-.073,-.083,.49,.105,.175,"brass");
  box(-.082,-.095,-.117,.164,.147,.235,"gold");
  box(-.14,-.75,-.04,.32,.31,.19,"leather");
  for (let i=0;i<4;i++) box(-.126,-.47-i*.064,.11,.26,.055,.064,"metal");

  const forms = {sword:faces, dagger:faces.map(face=>({...face,
    points:face.points.map(([x,y,z])=>[x*.81,y>0 ? y*.59 : y,z])})), stick:[], spear:[], axe:[], unarmed:[]};
  function shaft(list, end) {
    const rings=[[-.52,.074],[.1,.076],[end-.32,.060],[end,.047]];
    for (let n=1;n<rings.length;n++) {
      const ring=([y,r],j)=>[Math.cos(j*Math.PI/3)*r+.018*y,y,Math.sin(j*Math.PI/3)*r];
      for (let j=0;j<6;j++) list.push({palette:j%3 ? "wood" : "bark",tone:1,
        points:[ring(rings[n-1],j),ring(rings[n-1],j+1),ring(rings[n],j+1),ring(rings[n],j)]});
    }
    for (let i=0;i<3;i++) box(-.083,-.30+i*.065,-.083,.166,.036,.166,"leather",list);
  }
  box(-.12,-.34,-.09,.27,.39,.21,"leather",forms.unarmed);
  for(let i=0;i<4;i++) box(-.115+i*.063,-.019,.067,.057,.12,.075,"brass",forms.unarmed);
  shaft(forms.stick,1.16);
  shaft(forms.spear,1.42);
  shaft(forms.axe,1.11);
  for (const face of faces.filter(face=>face.palette==="blade")) forms.spear.push({...face,
    points:face.points.map(([x,y,z])=>[x*.92,1.15+y*.47,z])});
  const axeHead=[[-.04,.98],[.24,.90],[.53,.60],[.62,.85],[.58,1.19],[.38,1.30],[.06,1.17]];
  for (let i=0;i<axeHead.length;i++) {
    const [x,y]=axeHead[i], [tx,ty]=axeHead[(i+1)%axeHead.length];
    forms.axe.push({palette:"blade",edge:i>=2&&i<=4,tone:1,points:[[x,y,.055],[tx,ty,.055],[.16,1.06,.115]]});
    forms.axe.push({palette:"blade",edge:i>=2&&i<=4,tone:.8,points:[[tx,ty,-.055],[x,y,-.055],[.16,1.06,-.105]]});
  }

  function swordPose(width,height,state,time,form) {
    const {windup,sweep,recovery,alternate} = window.InsectGame.attackMotion(state,time);
    const flip = alternate ? 1 : -1;
    const dodge = state.dodge > state.time ? (state.dodge - state.time) * 2.7 : 0;
    const bob = Math.sin(state.stride) * state.walking * .025;
    const thrust=form==="spear";
    const yaw = -.32 + (windup*.6-sweep*(thrust ? .24 : 1.34))*flip;
    const pitch = .25 + windup * .66 - sweep * .85;
    const roll = -.39 - windup * .62 * flip + sweep * 1.63 * flip - dodge * .68 - recovery*(1-recovery)*.16;
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const cr = Math.cos(roll), sr = Math.sin(roll);
    const lens = Math.min(width * .72, height * .91);
    const shiftX = .94 * Math.min(1, width / height / 1.28) + .14 * windup * flip - sweep * (thrust ? .45 : 1.02) + dodge * .28;
    const shiftY = -1.04 + bob - sweep * .13 - dodge * .35 - (state.climbing ? .11 : 0);
    const shiftZ = 1.57 + .15 * windup + (thrust ? .58 : -.47)*sweep;
    const point = ([x,y,z]) => {
      const ax = x * cy + z * sy, az = -x * sy + z * cy;
      const by = y * cp - az * sp, bz = y * sp + az * cp;
      return { x: ax * cr - by * sr + shiftX, y: ax * sr + by * cr + shiftY, z: bz + shiftZ };
    };
    const project = p => [width / 2 + p.x * lens / Math.max(.27,p.z), height * .65 - p.y * lens / Math.max(.27,p.z)];
    return {point,project,sweep};
  }

  function render(ctx, width, height, state, weapon) {
    const form=weapon?.form ?? "unarmed";
    const {point,project,sweep} = swordPose(width,height,state,state.time,form);
    const hitTint = state.hurtUntil > state.time;
    const metal = {gold:[191,163,82],brass:[143,111,58],leather:[67,52,35],metal:[106,117,76],wood:[135,90,48],bark:[96,61,35]};
    const element = window.InsectEquipment.elements[weapon?.element]?.color;
    const projected = forms[form].map(face => {
      const points = face.points.map(point);
      return { ...face, points, z: points.reduce((sum,p) => sum + p.z, 0) / points.length };
    }).sort((a,b) => b.z-a.z);
    if (sweep > .10 && (form==="sword" || form==="dagger" || form==="axe")) {
      const last = swordPose(width,height,state,state.time - .030,form);
      const mid = swordPose(width,height,state,state.time - .058,form);
      const oldest = swordPose(width,height,state,state.time - .090,form);
      const tipY = form==="dagger" ? .86 : form==="axe" ? 1.24 : 1.43;
      const baseY = form==="dagger" ? .36 : form==="axe" ? .62 : .48;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const ribbon = ctx.createLinearGradient(...project(point([0,tipY,0])),...oldest.project(oldest.point([0,tipY,0])));
      ribbon.addColorStop(0,(element ?? "#eaf8ff") + "b8");
      ribbon.addColorStop(.45,(element ?? "#9edaff") + "60");
      ribbon.addColorStop(1,(element ?? "#9edaff") + "00");
      ctx.beginPath();
      ctx.moveTo(...project(point([0,tipY,0])));
      ctx.lineTo(...last.project(last.point([0,tipY,0])));
      ctx.lineTo(...mid.project(mid.point([0,tipY,0])));
      ctx.lineTo(...oldest.project(oldest.point([0,tipY,0])));
      ctx.lineTo(...oldest.project(oldest.point([0,baseY+.26,0])));
      ctx.lineTo(...mid.project(mid.point([0,baseY+.16,0])));
      ctx.lineTo(...last.project(last.point([0,baseY+.08,0])));
      ctx.lineTo(...project(point([0,baseY,0])));
      ctx.closePath();
      ctx.fillStyle = ribbon;
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(...project(point([0,tipY,0])));
      ctx.lineTo(...last.project(last.point([0,tipY,0])));
      ctx.lineTo(...mid.project(mid.point([0,tipY,0])));
      ctx.strokeStyle = "#fffdf2cc";
      ctx.lineWidth = Math.max(1.5, Math.min(4.2, height * .007));
      ctx.stroke();
      ctx.restore();
    }
    for (const face of projected) {
      const [a,b,c] = face.points;
      const ax = b.x-a.x, ay = b.y-a.y, az = b.z-a.z;
      const bx = c.x-a.x, by = c.y-a.y, bz = c.z-a.z;
      const nx = ay*bz-az*by, ny = az*bx-ax*bz, nz = ax*by-ay*bx;
      const magnitude = Math.max(.0001,Math.hypot(nx,ny,nz));
      const light = Math.abs((nx * -.45 + ny * .58 + nz * -.67) / magnitude);
      const shine = Math.abs((nx * -.24 + ny * .30 + nz * -.923) / magnitude) ** 14;
      const screen = face.points.map(project);
      if (face.palette === "blade") {
        const [x1,y1] = screen[0], [x2,y2] = screen[2];
        const reflection = ctx.createLinearGradient(x1,y1,x2,y2);
        const value = (face.edge ? 104 : 55) + light * 57 + shine * 73;
        const steel = (lift,blue) => `rgb(${Math.min(255,value+lift)},${Math.min(255,value+lift+9)},${Math.min(255,value+lift+blue)})`;
        reflection.addColorStop(0,steel(-18,25));
        reflection.addColorStop(.48,steel(face.edge ? 54 : 44,31));
        reflection.addColorStop(.66,steel(26,34));
        reflection.addColorStop(1,steel(-13,17));
        ctx.fillStyle = reflection;
        ctx.strokeStyle = face.edge ? "#edf8ff96" : "#8dabb241";
      } else {
        const tint = face.tone * (.56 + light * .74);
        const rgb = metal[face.palette].map((value,i) => Math.min(255, Math.round(value * tint + (hitTint ? i === 0 ? 26 : 4 : 0))));
        ctx.fillStyle = `rgb(${rgb})`;
        ctx.strokeStyle = "#e4c58c35";
      }
      ctx.lineWidth = .6;
      ctx.beginPath();
      screen.forEach(([x,y],i) => { if (i) ctx.lineTo(x,y); else ctx.moveTo(x,y); });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    if (element) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = element + "cc";
      ctx.beginPath();
      ctx.moveTo(...project(point([0,.10,.028])));
      ctx.lineTo(...project(point([0,.95,.028])));
      ctx.stroke();
      ctx.fillStyle = element;
      for (let i=0;i<3;i++) {
        const phase = (state.time * 1.4 + i * .33) % 1;
        const [ex,ey] = project(point([Math.sin(state.time*5+i*2)*.045,.18+phase*.92,.04]));
        ctx.globalAlpha = Math.sin(phase*Math.PI) * .85;
        ctx.beginPath();
        ctx.arc(ex,ey,1.4+phase*1.2,0,Math.PI*2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // Each point is measured along and across the arrow, with the grip at zero.
  function bowRig(draw,release) {
    const end = -.21 - draw*.115;
    const nock = end - draw*(1-release)*.24 + release*Math.sin((1-release)*20)*.075;
    const halfSpan = .52 - draw*.055;
    const limbs = [-1,1].map(side => [
      [0,0],[.065,side*.24],[-.060 - draw*.08,side*halfSpan],[end,side*halfSpan],
    ]);
    return {
      limbs,nock,arrowTip:nock+.83,drawHand:end-Math.max(draw,release)*.24-release*.12,
    };
  }

  function bow(ctx, w, h, state) {
    const {draw, release} = window.InsectGame.attackMotion(state);
    const grip = [w * .71 + release * h * .032, h * .77 + Math.sin(state.stride) * 2.4 * state.walking];
    const dx = w / 2 - grip[0], dy = h / 2 - grip[1];
    const distance = Math.hypot(dx,dy);
    const length = Math.min(w*.37,h*.50,distance/.74);
    const [fx,fy] = [dx / distance,dy / distance];
    const project = (forward, across = 0) => [
      grip[0]+length*(fx*forward-fy*across*.87),
      grip[1]+length*(fy*forward+fx*across*.87),
    ];
    const form = bowRig(draw,release);
    const limbs = form.limbs.map(limb => limb.map(([forward,across]) => project(forward,across)));
    const nock = project(form.nock);
    const tip = project(form.arrowTip);
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#ded2ad";
    ctx.lineWidth = 1.25 + draw * .45;
    ctx.beginPath();
    ctx.moveTo(...limbs[0][3]);
    ctx.lineTo(...nock);
    ctx.lineTo(...limbs[1][3]);
    ctx.stroke();

    const timber = ctx.createLinearGradient(...project(-.09),...project(.05));
    timber.addColorStop(0,"#63442c");
    timber.addColorStop(.42,"#bf8952");
    timber.addColorStop(.64,"#ecc08b");
    timber.addColorStop(1,"#513823");
    ctx.beginPath();
    for (const [start,inner,outer,end] of limbs) {
      ctx.moveTo(...start);
      ctx.bezierCurveTo(...inner,...outer,...end);
    }
    ctx.strokeStyle = "#36291f";
    ctx.lineWidth = length * .059;
    ctx.stroke();
    ctx.strokeStyle = timber;
    ctx.lineWidth = length * .045;
    ctx.stroke();

    const hand = (at, tangent, size) => {
      ctx.save();
      ctx.translate(...at);
      ctx.rotate(tangent);
      const leather = ctx.createLinearGradient(-size,0,size,0);
      leather.addColorStop(0,"#383429");
      leather.addColorStop(.55,"#877058");
      leather.addColorStop(1,"#4e412e");
      ctx.fillStyle = leather;
      ctx.beginPath();
      ctx.ellipse(0,0,size,size*.77,0,0,Math.PI*2);
      ctx.fill();
      ctx.strokeStyle = "#ceb288b0";
      ctx.lineWidth = .8;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(i*size*.39,-size*.52);
        ctx.lineTo(i*size*.39,size*.03);
        ctx.stroke();
      }
      ctx.restore();
    };
    hand(grip,Math.atan2(fy,fx)+1.2,length * .075);
    if (release < .23 && state.arrows > 0) {
      ctx.beginPath();
      ctx.moveTo(...nock);
      ctx.lineTo(...tip);
      const color = window.InsectEquipment.elements[state.arrowType]?.color;
      ctx.strokeStyle = color ?? "#cbb392";
      ctx.lineWidth = 2.1;
      ctx.stroke();
      for (const side of [-1,1]) {
        ctx.beginPath();
        ctx.moveTo(...nock);
        ctx.lineTo(...project(form.nock+.015,side*.035));
        ctx.lineTo(...project(form.nock+.11,side*.035));
        ctx.lineTo(...project(form.nock+.15));
        ctx.fillStyle = "#f1e3c7";
        ctx.fill();
      }
      ctx.beginPath();
      ctx.moveTo(...tip);
      ctx.lineTo(tip[0] - fx*10 - fy*3.6,tip[1] - fy*10 + fx*3.6);
      ctx.lineTo(tip[0] - fx*10 + fy*3.6,tip[1] - fy*10 - fx*3.6);
      ctx.closePath();
      ctx.fillStyle = "#e2eff1";
      ctx.fill();
      if (draw > .55) {
        const pulse = (draw - .55) / .45;
        const r = (5 + pulse * 6) * (.85 + .15 * Math.sin(state.time * 24));
        const tint = color ?? "#fff2c2";
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = tint;
        ctx.globalAlpha = pulse * .85;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(tip[0]-r,tip[1]); ctx.lineTo(tip[0]+r,tip[1]);
        ctx.moveTo(tip[0],tip[1]-r); ctx.lineTo(tip[0],tip[1]+r);
        ctx.stroke();
        ctx.restore();
      }
    }
    if (draw > .04 || release > .04) {
      const rear = project(form.drawHand);
      hand(rear,Math.atan2(fy,fx),length * .059);
    }
    ctx.restore();
  }

  function shield(ctx,w,h,state,gear) {
    const raised=state.shieldRaise;
    if (!gear || (raised<.05 && state.activeWeapon==="ranged")) return;
    const size=Math.min(w*.24,h*.41);
    const recoil=Math.max(0,state.blockUntil-state.time)/.28;
    ctx.save();
    ctx.translate(w*(.145+.125*raised),h*(1.12-.27*raised)+Math.sin(state.stride)*state.walking*2+recoil*8);
    ctx.rotate(-.29+raised*.22-recoil*.11);
    const wood=gear.style==="wood";
    const outline=()=>{
      ctx.beginPath();
      ctx.moveTo(-size*.61,-size*.68);
      ctx.quadraticCurveTo(0,-size*.92,size*.61,-size*.68);
      ctx.bezierCurveTo(size*.59,size*.12,size*.39,size*.54,0,size*.79);
      ctx.bezierCurveTo(-size*.39,size*.54,-size*.59,size*.12,-size*.61,-size*.68);
      ctx.closePath();
    };
    outline();
    const grain=ctx.createLinearGradient(-size*.7,0,size*.7,0);
    grain.addColorStop(0,wood?"#4c2c1d":"#2c3c49");
    grain.addColorStop(.48,wood?"#98643e":"#6d8390");
    grain.addColorStop(1,wood?"#533522":"#31424c");
    ctx.fillStyle=grain;
    ctx.fill();
    ctx.strokeStyle=recoil>.16?"#ffe0a3":wood?"#bda172":"#aebcbe";
    ctx.lineWidth=size*.047;
    ctx.stroke();
    ctx.save();
    ctx.clip();
    for(let i=-2;i<=2;i++){
      const x=i*size*.19;
      ctx.fillStyle=wood?"#34241b99":"#15253566";
      ctx.fillRect(x,-size,size*.012,2*size);
      ctx.fillStyle=wood?"#c18d5766":"#d3e5ee55";
      ctx.fillRect(x+size*.02,-size,size*.01,2*size);
    }
    ctx.fillStyle=wood?"#33291e":"#263842";
    ctx.fillRect(-size,-size*.29,2*size,size*.09);
    ctx.fillRect(-size,size*.31,2*size,size*.085);
    const sheen=ctx.createLinearGradient(-size*.6,-size*.7,size*.5,size*.6);
    sheen.addColorStop(0,"rgba(255,250,228,0)");
    sheen.addColorStop(.45,"rgba(255,250,228,"+(wood?".08":".18")+")");
    sheen.addColorStop(.55,"rgba(255,250,228,0)");
    ctx.fillStyle=sheen;
    ctx.fillRect(-size,-size,2*size,2*size);
    for (const [rx,ry] of [[-.42,-.52],[.42,-.52],[-.45,.04],[.45,.04],[-.26,.44],[.26,.44]]) {
      ctx.fillStyle=wood?"#b89a6a":"#cfdce2";
      ctx.beginPath();
      ctx.arc(rx*size,ry*size,size*.026,0,Math.PI*2);
      ctx.fill();
    }
    ctx.restore();
    ctx.beginPath();
    ctx.ellipse(0,-size*.12,size*.16,size*.18,0,0,Math.PI*2);
    ctx.fillStyle=recoil>.16?"#f7c775":"#746550";
    ctx.fill();
    ctx.strokeStyle="#b5a484";
    ctx.lineWidth=size*.022;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0,-size*.22);
    ctx.quadraticCurveTo(size*.09,-size*.12,0,-size*.02);
    ctx.quadraticCurveTo(-size*.09,-size*.12,0,-size*.22);
    ctx.fillStyle=recoil>.16?"#fff8d6":"#9ac964";
    ctx.fill();
    if (recoil > .08) {
      ctx.save();
      ctx.globalCompositeOperation="lighter";
      ctx.globalAlpha=recoil;
      for (let i=0;i<7;i++) {
        const a=-2.1+i*.7;
        const inner=size*(.22+(1-recoil)*.28);
        const outer=inner+size*(.18+recoil*.26);
        ctx.strokeStyle=i%2?"#ffe09c":"#fffbe6";
        ctx.lineWidth=1.5+recoil*2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a)*inner,-size*.12+Math.sin(a)*inner);
        ctx.lineTo(Math.cos(a)*outer,-size*.12+Math.sin(a)*outer);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  window.InsectWeapon = { render, bow, bowRig, shield };
})();
