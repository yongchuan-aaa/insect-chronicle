(() => {
  const colors = {
    lime:"#a4ad3a", skin:"#7b8f4c", ochre:"#c9a66a", ivory:"#eddbac", green:"#708533",
    mint:"#a7c45f", shell:"#536083", steel:"#888ea9", red:"#bd3526", orange:"#b96330",
    brown:"#644223", tan:"#9a6942", amber:"#d6a354", yellow:"#e6b54e", dark:"#221c18",
    black:"#292629", rust:"#883b32", purple:"#645175", pink:"#ae8381", violet:"#8667a9",
    teal:"#527376", wing:"#b4d0c0", white:"#d9eece", claw:"#a1442d", gold:"#e3bc62",
    ridge:"#805148", moss:"#7d8a3a", turquoise:"#43bea6", flame:"#ee934c", poison:"#a9cf60",
    bladeSteel:"#b9cbd2",
    chest:"#76502d", rim:"#b08b50", metal:"#697268",
    humanSkin:"#e3b490", humanShade:"#c9936d", hair:"#1e1e23", glass:"#15171c", lens:"#d6e9f2", lip:"#b86c67",
  };
  const glossyPaints = new Set(["bladeSteel","gold","metal","steel","black","shell","claw","amber","poison","flame","turquoise","white","ivory","glass","lens"]);
  const shades = Object.fromEntries(Object.entries(colors).map(([key,value]) => {
    const n = Number.parseInt(value.slice(1),16), rgb = [n>>16,(n>>8)&255,n&255];
    const glossy = glossyPaints.has(key);
    return [key, Array.from({length:32},(_,i) => {
      const t = i / 31;
      const light = .24 + Math.pow(t, .88) * 1.18;
      const cool = (1 - t) * (1 - t) * 14;
      const warm = Math.max(0, t - .45) * 16;
      const spec = glossy ? Math.pow(Math.max(0, (t - .72) / .28), 1.8) * 105 : Math.pow(Math.max(0, (t - .82) / .18), 2) * 42;
      const r = Math.min(255, Math.max(0, Math.round(rgb[0] * light + warm * .7 - cool * .35 + spec)));
      const g = Math.min(255, Math.max(0, Math.round(rgb[1] * light + warm * .45 + cool * .12 + spec * .96)));
      const b = Math.min(255, Math.max(0, Math.round(rgb[2] * light - warm * .25 + cool * .75 + spec * .86)));
      return `rgb(${r},${g},${b})`;
    })];
  }));

  function sphere(rings, sides) {
    const vertices = [], faces = [];
    for (let i=0;i<=rings;i++) {
      const t = Math.PI*i/rings;
      for (let j=0;j<sides;j++) {
        const a = Math.PI*2*j/sides;
        vertices.push([Math.sin(t)*Math.cos(a), Math.sin(t)*Math.sin(a), Math.cos(t)]);
      }
    }
    for (let i=0;i<rings;i++) for (let j=0;j<sides;j++) {
      const k=(j+1)%sides, offset=i*sides;
      faces.push(i===0 ? [offset+j,offset+sides+j,offset+sides+k] :
        i===rings-1 ? [offset+j,offset+sides+j,offset+k] :
          [offset+j,offset+sides+j,offset+sides+k,offset+k]);
    }
    return {vertices,faces};
  }
  const meshes = [sphere(3,5), sphere(4,7), sphere(6,11), sphere(7,13), sphere(10,18)];
  function cylinder(sides) {
    const vertices = [[0,-1,0],[0,1,0]], faces = [];
    for (let i=0;i<sides;i++) {
      const a = Math.PI*2*i/sides, x = Math.cos(a), z = Math.sin(a);
      vertices.push([x,-1,z],[x,1,z]);
    }
    for (let i=0;i<sides;i++) {
      const k = (i+1)%sides;
      const b0 = 2+i*2, t0 = 3+i*2, b1 = 2+k*2, t1 = 3+k*2;
      faces.push([b0,t0,t1,b1], [0,b0,b1], [1,t1,t0]);
    }
    return {vertices,faces};
  }
  const tube = cylinder(12);
  // Tapered pleated 3D cloak mesh (narrow at shoulders z=+1, widening smoothly to flowing hem z=-1)
  function capeShape() {
    const rows = [
      [1.0, .62, .00], [.42, .80, -.12], [-.25, .96, -.28], [-1.0, 1.08, -.52],
    ];
    const cols = [-1, -.55, 0, .55, 1];
    const vertices = [], faces = [];
    for (const [z, w, back] of rows) {
      for (let j=0;j<cols.length;j++) {
        const u = cols[j];
        const pleat = (j%2 ? -.16 : .14) * (1 - (z+1)*.35);
        vertices.push([u * w, back + pleat - u*u*.18, z]);
      }
    }
    const stride = cols.length;
    for (let i=0;i<rows.length-1;i++) for (let j=0;j<stride-1;j++) {
      const a = i*stride+j, b = a+1, c = (i+1)*stride+j, d = c+1;
      // Double-sided so both front and back views render smoothly
      faces.push([a,b,d,c], [a,c,d,b]);
    }
    return {vertices,faces};
  }
  const capeMesh = capeShape();
  const box = { vertices:[[-1,-1,-1],[-1,1,-1],[1,1,-1],[1,-1,-1],[-1,-1,1],[-1,1,1],[1,1,1],[1,-1,1]],
    faces:[[0,1,2,3],[4,7,6,5],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]] };
  const blade = {
    vertices:[[-1,-1,0],[0,-1,1],[1,-1,0],[0,-1,-1],[-.66,.56,0],[0,.56,1],[.66,.56,0],[0,.56,-1],[0,1,0]],
    faces:[[1,5,4,0],[2,6,5,1],[3,7,6,2],[0,4,7,3],[5,8,4],[6,8,5],[7,8,6],[4,8,7]],
  };
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const norm = a => { const d=Math.hypot(...a)||1; return a.map(n=>n/d); };

  function assembly() {
    const parts=[];
    const add=(x,y,z,a,b,c,paint,alpha=1)=>parts.push({x,y,z,a,b,c,paint,alpha});
    const link=(a,b,r,paint,alpha=1,customMesh=null)=>{
      const axis=norm([b[0]-a[0],b[1]-a[1],b[2]-a[2]]);
      const side=norm(cross(axis,Math.abs(axis[2])>.9?[1,0,0]:[0,0,1]));
      const up=cross(axis,side);
      parts.push({x:(a[0]+b[0])/2,y:(a[1]+b[1])/2,z:(a[2]+b[2])/2,
        a:r,b:Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])*(customMesh ? .5 : .57),
        c:customMesh ? r*.26 : r,paint,alpha,basis:[side,axis,up],customMesh});
    };
    const rod=(a,b,r,paint,alpha=1)=>{
      const len=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
      if (len<.001) return;
      const axis=norm([b[0]-a[0],b[1]-a[1],b[2]-a[2]]);
      const side=norm(cross(axis,Math.abs(axis[2])>.9?[1,0,0]:[0,0,1]));
      const up=cross(axis,side);
      parts.push({x:(a[0]+b[0])/2,y:(a[1]+b[1])/2,z:(a[2]+b[2])/2,
        a:r,b:len*.52,c:r,paint,alpha,basis:[side,axis,up],customMesh:tube});
    };
    return {parts,add,link,rod};
  }

  function heldWeapon(add,link,hand,direction,form,rod=link) {
    const point=length=>hand.map((value,i)=>value+direction[i]*length);
    const crossguard=norm(cross(direction,[0,1,0]));
    const tip=point(form==="spear" ? .92 : form==="dagger" ? .43 : .72);
    const shaft=point(form==="spear" ? .67 : form==="axe" ? .58 : .15);
    if (form==="stick") {
      rod(point(-.13),tip,.032,"tan");
      rod(point(-.12),point(.10),.035,"brown");
    } else if (form==="axe") {
      rod(point(-.13),tip,.024,"tan");
      const edge=shaft.map((value,i)=>value+crossguard[i]*.19);
      link(shaft,edge,.125,"bladeSteel",1,blade);
      add(...shaft,.042,.044,.046,"metal");
    } else {
      rod(point(-.13),shaft,.020,"brown");
      add(...point(-.14),.028,.028,.028,"gold");
      if (form!=="spear") {
        rod(shaft.map((n,i)=>n-crossguard[i]*.095),shaft.map((n,i)=>n+crossguard[i]*.095),.016,"gold");
      }
      link(shaft,tip,.052,"bladeSteel",1,blade);
    }
  }

  function shieldShape(add,link,x,y,z,wood) {
    add(x,y,z,.246,.045,.29,"metal");
    add(x,y+.026,z,.224,.042,.267,wood?"tan":"steel");
    for(const side of [-1,1]) {
      link([x+side*.077,y+.057,z-.222],[x+side*.077,y+.058,z+.222],.009,wood?"brown":"metal");
    }
    add(x,y+.064,z,.073,.041,.075,"gold");
  }

  function knight(game, aim, base) {
    const {parts,add,link,rod} = assembly();
    const preview = Boolean(game.frontView);
    const step = preview ? 0 : Math.sin(game.stride) * game.walking;
    const breathe = Math.sin(game.time * 2.5) * .007;
    const {windup,sweep,draw,release,alternate} = preview ? {windup:0,sweep:0,draw:0,release:0,alternate:false} : window.InsectGame.attackMotion(game);
    const direction = alternate ? 1 : -1;
    const bow = !preview && game.activeWeapon==="ranged" && game.shieldRaise<.16;
    const shield=window.InsectGame.effectiveGear(game,"shield");
    const form=window.InsectGame.currentWeapon(game)?.form ?? "unarmed";
    const dip = preview ? 0 : Math.max(0, game.dodge - game.time) * .42;
    const hip = .49 - dip + .022 * Math.abs(step) - .045 * sweep + breathe;
    const lean = preview ? .01 : sweep * .16 - windup * .07 + game.shieldRaise * .05;
    const turn = preview ? 0 : bow ? draw * .17 : direction * (windup * .12 - sweep * .24);
    const sway = Math.sin(game.stride * .5 + game.time * 2.0) * (.02 + (preview ? 0 : game.walking * .045));

    // Youthful heroic athletic torso: tapered forest tunic, sculpted steel breastplate, neat collar & leather belt
    add(0,lean*.50,hip+.165,.118,.078,.195,"teal");
    add(0,lean*.56+.028,hip+.205,.120,.058,.112,"steel");
    add(0,lean*.60+.052,hip+.212,.028,.022,.072,"gold");
    add(0,lean*.62,hip+.318,.082,.068,.030,"metal");
    add(0,lean*.64+.012,hip+.326,.070,.058,.018,"gold");
    add(0,0,hip+.030,.122,.086,.034,"brown");
    add(0,.076,hip+.030,.034,.020,.032,"gold");
    for (const side of [-1,1]) {
      add(side*.082,lean*.15-.005+step*side*.022,hip-.030,.048,.056,.064,"metal");
    }

    // Real tapered pleated 3D emerald cloak draping smoothly from shoulders to hem
    const billow = .035 + (preview ? .018 : game.walking * .10 + sweep * .08 + dip * .18);
    parts.push({x:sway*.45,y:lean*.52-.078-billow*.35,z:hip+.095,a:.165,b:.055+billow*.55,c:.215,paint:"green",alpha:1,customMesh:capeMesh});
    add(0,lean*.62-.065,hip+.288,.118,.045,.034,"moss");

    if (game.arrows > 0) {
      rod([-.09,lean*.4-.115,hip+.07],[.08,lean*.65-.135,hip+.31],.030,"brown");
      rod([.04,lean*.65-.14,hip+.29],[.10,lean*.68-.145,hip+.37],.009,"ivory");
      rod([.07,lean*.65-.13,hip+.28],[.13,lean*.68-.135,hip+.36],.009,"white");
    }

    // Slender human neck & sculpted head
    const hy = lean, hz = hip + .465;
    rod([0,hy-.004,hip+.315],[0,hy-.004,hip+.430],.039,"humanShade");
    if (!preview) {
      add(0,hy,hz,.102,.106,.118,"humanSkin");
      add(0,hy+.018,hz-.050,.074,.078,.056,"humanSkin");
      for (const side of [-1,1]) {
        add(side*.102,hy-.004,hz-.008,.019,.026,.036,"humanShade");
      }
      add(0,hy-.024,hz+.034,.112,.108,.098,"hair");
      add(0,hy-.060,hz-.018,.102,.066,.080,"hair");
      for (const side of [-1,1]) {
        add(side*.090,hy-.018,hz+.016,.028,.068,.070,"hair");
        rod([side*.086,hy+.096,hz+.022],[side*.108,hy+.002,hz+.022],.006,"glass");
        rod([side*.108,hy+.002,hz+.022],[side*.106,hy-.028,hz-.004],.005,"glass");
      }
    }

    let projectBow, bowShape;
    if (bow) {
      const angle = aim.angle - game.player.angle;
      const x = (aim.y - game.player.y) * Math.cos(game.player.angle) - (aim.x - game.player.x) * Math.sin(game.player.angle);
      const forward = norm([Math.sin(angle),Math.cos(angle),aim.slope]);
      const right = norm(cross(forward,[0,0,1]));
      const up = cross(right,forward);
      const origin = [x,0,aim.z-base];
      const cant = .37 + draw*.08;
      const transverse = up.map((n,i) => n*Math.cos(cant) + right[i]*Math.sin(cant));
      const reach = .36 - release*.04;
      projectBow = (along, across = 0) => origin.map((n,i) => n + forward[i]*(reach+along*.74) + transverse[i]*across*.74);
      bowShape = window.InsectWeapon.bowRig(draw,release);
    }
    for (const side of [-1,1]) {
      const stride = (step + sweep*.60) * side;
      const knee = [side*.076,.02+stride*.095,hip*.52+Math.max(0,stride)*.032];
      const boot = [side*.082,stride*.16,.065+Math.max(0,stride)*.065];
      rod([side*.072,0,hip],knee,.046,"teal");
      add(knee[0],knee[1]+.022,knee[2],.042,.040,.042,"metal");
      rod(knee,boot,.039,"brown");
      add(boot[0],boot[1]+.026,boot[2],.050,.084,.048,"tan");
      add(boot[0],boot[1]+.058,boot[2]-.010,.040,.038,.030,"metal");
      const shoulder = [side*.138,lean + side * turn,hip+.275];
      const elbow = [side*(preview ? .188 : .180),.02-stride*.06,hip+.135];
      const hand = [side*(preview ? .225 : .205),preview ? .05 : .08-stride*.085,hip+(preview ? .04 : .058)];
      if (game.climbing && !preview) {
        hand[1] += .14;
        hand[2] += .22 + stride * .07;
      }
      if (preview) {
        if (side > 0) { hand[0] += .02; hand[1] += .04; hand[2] += .03; }
        else { hand[0] -= .02; hand[1] += .04; hand[2] += .02; }
      } else if (bow) {
        const target = projectBow(side > 0 ? 0 : bowShape.drawHand);
        hand[0] = target[0];
        hand[1] = target[1];
        hand[2] = target[2];
        elbow[0] = side * (.18 + (side < 0 ? draw * .17 : 0));
        elbow[1] = (hand[1] + shoulder[1]) * .60;
        elbow[2] += .10;
      } else if (side > 0) {
        hand[0] += .24*windup - .52*sweep*direction;
        hand[1] += .45*sweep - .17*windup;
        hand[2] += .39*windup + .17*sweep;
        elbow[0] += .17*windup - .18*sweep*direction;
        elbow[1] += .26*sweep;
        elbow[2] += .19*windup + .14*sweep;
      } else {
        hand[1] -= sweep*.19;
        hand[2] += windup*.12+game.shieldRaise*.33;
        hand[1] += game.shieldRaise*.32;
        hand[0] -= game.shieldRaise*.10;
      }
      rod(shoulder,elbow,.034,"teal");
      add(...shoulder,.058,.066,.050,"steel");
      add(shoulder[0]+side*.008,shoulder[1],shoulder[2]+.018,.052,.056,.020,"gold");
      rod(elbow,hand,.030,"metal");
      add(...hand,.030,.032,.030,"humanSkin");
      if (preview && side < 0 && shield) {
        // Angled 3/4 kite shield beside left side showing emblem clearly without blocking torso
        add(hand[0]-.045,hand[1]+.055,hand[2]+.04,.11,.08,.21,"metal");
        add(hand[0]-.052,hand[1]+.072,hand[2]+.04,.095,.072,.19,shield.style==="wood"?"tan":"steel");
        add(hand[0]-.058,hand[1]+.105,hand[2]+.04,.034,.028,.055,"gold");
      } else if (!bow && !preview && side<0 && shield) {
        shieldShape(add,link,hand[0],hand[1]+.06,hand[2]+.07,shield.style==="wood");
      }
      if (side>0 && (preview || game.activeWeapon!=="ranged") && form!=="unarmed") {
        const thrust=form==="spear";
        const dir=preview ? norm([.38,.16,.91]) : norm([.23+windup*.47-direction*sweep*(thrust?.35:1.63),
          .30+sweep*(thrust?1.4:.67),.86-sweep*1.12]);
        heldWeapon(add,link,hand,dir,form,rod);
      }
    }
    if (preview && game.activeWeapon==="ranged") {
      // Sleek slender bow held cleanly at the boy's right side during front preview
      const bx=.28, by=.06, bz=hip+.08;
      const pts=[[bx+.02,by-.14,bz-.34],[bx+.06,by-.02,bz-.16],[bx+.07,by+.03,bz],[bx+.06,by-.02,bz+.16],[bx+.02,by-.14,bz+.34]];
      for (let i=1;i<pts.length;i++) rod(pts[i-1],pts[i],.015,"amber");
      rod(pts[0],pts[4],.005,"ivory");
    } else if (bow) {
      const nock = projectBow(bowShape.nock);
      for (const limb of bowShape.limbs) {
        let from = projectBow(0);
        for (let j = 1; j <= 6; j++) {
          const t = j/6, u = 1-t;
          const d = [u*u*u,3*u*u*t,3*u*t*t,t*t*t];
          const [along,across] = [0,1].map(axis => limb.reduce((sum,point,i) => sum + point[axis]*d[i],0));
          const to = projectBow(along,across);
          rod(from,to,.017-.0016*j,j<5?"amber":"ochre");
          from = to;
        }
        rod(from,nock,.005,"ivory");
      }
      if (release < .23 && game.arrows > 0) {
        rod(nock,projectBow(bowShape.arrowTip),.007,game.arrowType === "poison" ? "poison" : game.arrowType === "fire" ? "flame" : "white");
      }
    }
    return parts;
  }

  function rig(id, phase, action, airborne, minion, strike) {
    const {parts,add,link} = assembly();
    const eyes=(y,z,x=.095,r=.045,paint="black")=>{
      for(const side of [-1,1]){
        add(x*side,y,z,r,r*.94,r*.9,paint);
        add(x*side+side*.012,y+r*.64,z+r*.30,r*.24,r*.24,r*.22,"white");
        add(x*side-side*.008,y+r*.54,z-r*.16,r*.14,r*.14,r*.14,"ivory");
      }
    };
    const feelers=(y,z,reach,paint="dark")=>{
      for(const side of [-1,1]){
        const tick=Math.sin(phase*.31+side)*.045;
        const a=[side*.075,y,z], b=[side*(.15+tick),y+reach*.52,z+reach*.19], c=[side*(.19+tick),y+reach,z+reach*.15];
        link(a,b,.019,paint);link(b,c,.014,paint);
      }
    };
    const legs=(count,width,length,height,paint,thin=.035)=>{
      for (let i=0;i<count;i++) for (const side of [-1,1]){
        const baseY=(i-(count-1)/2)*length/Math.max(1,count-1);
        const step=Math.sin(phase+i*1.9+(side===1?Math.PI:0));
        const sweep=(i/(count-1||1)-.5)*.38;
        const a=[side*width*.62,baseY,height];
        const raise=(id===12 && i>=count-2) ? action*(1-strike)*.30 : 0;
        const b=[side*width*(1.24+.09*step),baseY+sweep*.52+step*.07,height+.11+action*.04+raise];
        const c=[side*width*(1.51-.06*step),baseY+sweep+step*.17,Math.max(.019,step*.10)+(airborne?.09:0)+raise*1.55];
        link(a,b,thin,paint);link(b,c,thin*.72,paint);
      }
    };
    const wings=(y,z,span,paint,beat)=>{
      const flap=Math.sin(phase*3.9)*beat*(1-action*.58)+action*.62;
      for(const side of [-1,1]){
        const root=[side*.07,y,z];
        const tip=[side*(span*(.76+Math.cos(flap)*.24)),y-.16,z+.18+Math.sin(flap)*span*.74];
        link(root,tip,.092,paint,.68);
        if (id===9) {
          const vein=[tip[0]*.65,tip[1]+.04,tip[2]*.65+z*.35];
          link(root,vein,.012,"ivory",.78);
          link(vein,tip,.009,"gold",.78);
          link(root,[tip[0]*.84,tip[1]-.21,tip[2]-.14],.062,paint,.55);
        }
        link([side*.1,y-.02,z], [tip[0]*.91,tip[1]-.10,tip[2]-.018],.04,"white",.42);
      }
    };
    const crown=(z,y)=>{
      if (minion) return;
      const r=.12;
      for(let i=0;i<5;i++){
        const a=i*Math.PI*2/5;
        link([Math.cos(a)*r,y+Math.sin(a)*r,z],[Math.cos(a)*r*1.19,y+Math.sin(a)*r*1.19,z+.12+(i%2)*.035],.018,"gold");
      }
      add(0,y,z,.14,.14,.033,"gold");
    };
    if(id===0||id===7||id===8){
      const n=id===7?8:7, width=id===0?.21:id===7?.14:.135;
      for (let i=0;i<n;i++){
        const y=(i-(n-1)/2)*.142;
        const x=Math.sin(phase*.48+i*.61)*(.027+(id===8?.052:.018));
        const z=id===0?.20+Math.sin(i*.52+.2)*.055:id===7?.145:.105;
        add(x,y,z,width*(.64+Math.sin((i+1)/(n+1)*Math.PI)*.36),.135,z,
          id===0?(i%2?"lime":"green"):id===7?(i%2?"orange":"rust"):(i%2?"rust":"dark"));
        if(id===0 && i>0){
          for(const side of [-1,1])add(x+side*.162,y+.016,z+.069,.027,.027,.024,"moss");
        }
        if (id!==8) for(const side of [-1,1]){
          const step=Math.sin(phase+i*1.2+(side===1?2.9:0));
          link([x+width*.58*side,y,z*.53],[x+width*(id===7?1.91:1.04)*side,y+step*.062,.031+Math.max(0,step)*.043],
            id===7?.027:.034,id===7?"ochre":"tan");
        }
      }
      const front=(n-1)*.071+.07;
      add(0,front,id===0?.245:.13,id===0?.183:.143,.148,id===0?.162:.11,id===0?"lime":id===7?"claw":"rust");
      if(id!==8) eyes(front+.107,id===0?.292:.177,id===0?.098:.078,id===0?.047:.028);
      if(id===7) feelers(front+.03,.13,.21,"ochre");
    } else if(id===4||id===5){
      add(0,0,.102,.236,.55,.108,id===4?"purple":"tan");
      add(0,.39,.19,.13,.21,.159,id===4?"violet":"ochre");
      for(const side of [-1,1]){
        const tip=[side*(.151+Math.sin(phase*.33)*.018),.58,.46+Math.sin(phase*.33+side)*.032];
        link([side*.07,.43,.22],tip,.028,id===4?"violet":"tan");
        add(...tip,.041,.045,.041,"black");
      }
      if(id===5){
        add(0,-.135,.34,.32,.34,.34,"brown");
        for(let i=0;i<9;i++){
          const a=i*.83, r=.264*(1-i*.085);
          add(.26,-.135+Math.cos(a)*r,.34+Math.sin(a)*r,.069,.076-i*.003,.065-i*.003,i%3?"amber":"ochre");
          add(-.26,-.135+Math.cos(a)*r,.34+Math.sin(a)*r,.069,.076-i*.003,.065-i*.003,"amber");
        }
      }
    } else if(id===6||id===9) {
      add(0,.07,.28,id===9?.185:.099,.22,id===9?.178:.11,id===9?"dark":"teal");
      for(let i=0;i<(id===9?6:4);i++) {
        const r=(id===9?.238:.079)*(1-i*.105);
        add(0,-.15-i*.073,.27-i*.009,r,.116,r*.82,id===9?(i%2?"dark":"yellow"):(i%2?"purple":"teal"));
      }
      add(0,.275,.308,id===9?.154:.118,.132,.124,id===9?"ochre":"dark");
      eyes(.351,.346,id===9?.086:.078,id===9?.055:.049,id===9?"black":"rust");
      wings(-.05,.401,id===9?.67:.63,"wing",1.34);
      legs(3,id===9?.21:.25,.48,.24,id===9?"brown":"dark",id===9?.023:.017);
      if(id===9){
        crown(.449,.266);feelers(.32,.38,.17);
        add(0,.04,.41,.135,.15,.045,"gold");
        link([0,-.52,.22],[0,-.66-action*.06,.16-strike*.07],.028,"amber",1,blade);
      }
      else link([0,.355,.29],[0,.69,.244],.019,"rust");
    } else if(id===10||id===11) {
      const mantis=id===11;
      add(0,-.32,.26,mantis?.142:.23,mantis?.38:.31,mantis?.13:.20,mantis?"green":"rust");
      add(0,.06,mantis?.367:.25,mantis?.085:.13,.22,mantis?.12:.14,mantis?"mint":"dark");
      add(0,.25,mantis?.52:.31,mantis?.146:.153,.127,.11,mantis?"green":"rust");
      eyes(.322,mantis?.56:.345,.083,.049,mantis?"lime":"black");
      legs(mantis?2:3,mantis?.29:.26,.52,.23,mantis?"green":"dark",.036);
      for(const side of [-1,1]){
        const raised=action*(1-strike);
        if (mantis) {
          const knee=[side*(.34+.10*raised),.30,.37+raised*.18];
          const wrist=[side*(.39+.17*raised-.22*strike),.45+.23*strike,.65+.17*raised-.36*strike];
          const tip=[side*(.21+.22*raised-.23*strike),.55+.25*strike,.45+raised*.21-.29*strike];
          link([side*.091,.15,.37],knee,.056,"mint");
          link(knee,wrist,.052,"green");
          link(wrist,tip,.077,"ivory",1,blade);
          add(...wrist,.047,.044,.048,"gold");
        } else {
          const jaw=[side*(.26+.13*raised-.12*strike),.40,.29+.10*raised];
          const hook=[side*(.13+.18*raised-.12*strike),.57+.12*strike,.24+.12*raised];
          link([side*.086,.21,.26],jaw,.065,"claw");
          link(jaw,hook,.064,"amber");
          link(hook,[hook[0]-side*.08,hook[1]+.06,hook[2]+.08],.041,"ivory",1,blade);
        }
      }
      feelers(.28,mantis?.56:.39,.28,mantis?"green":"rust");
      if (mantis) add(0,-.12,.38,.095,.22,.05,"gold");
      else add(0,.04,.37,.11,.15,.055,"amber");
      crown(mantis?.64:.43,.25);
    } else if(id===12||id===13){
      const scorpion=id===13;
      add(0,-.275,.24,scorpion?.226:.31,scorpion?.38:.29,scorpion?.16:.25,scorpion?"rust":"purple");
      add(0,.12,.24,scorpion?.207:.205,.231,.169,scorpion?"claw":"black");
      legs(4,scorpion?.30:.42,.64,.23,scorpion?"claw":"purple",scorpion?.047:.039);
      for(let i=0;i<3;i++)eyes(.307-i*.053,.295+i*.031,.069+i*.023,.032-i*.003,scorpion?"amber":"rust");
      if(scorpion){
        for(let i=0;i<4;i++){
          const y=-.49+i*.10;
          add(0,y,.355,.147+i*.021,.084,.055,i%2?"ridge":"claw");
        }
        for(const side of [-1,1]){
          const a=[side*.17,.30,.25], b=[side*.37,.48,.27+action*.04], c=[side*.41,.65+action*.12,.31];
          link(a,b,.064,"claw");link(b,c,.084,"rust");
          add(...c,.116,.147,.089,"claw");
          const grip=.115+action*.054-strike*.11;
          link(c,[c[0]+side*grip,c[1]+.23,c[2]+.032],.047,"orange");
          link(c,[c[0]-side*grip,c[1]+.24,c[2]+.018],.047,"claw");
        }
        let prior=[0,-.51,.28];
        for(let i=1;i<=7;i++){
          const a=i*.39;
          const t=i/7;
          const p=[Math.sin(a*.74)*(.39+.14*action)+Math.sin(phase*.8)*t*.055,
            -.49-Math.sin(a)*.39+action*t*.40+strike*t*t*.67,
            .25+(1-Math.cos(a))*.39+t*t*(action*.16-strike*.52)];
          link(prior,p,.103-i*.007,i%2?"rust":"claw");prior=p;
        }
        const barb=[prior[0]-.13,prior[1]+.17+action*.13,prior[2]-.03];
        link(prior,barb,.068,"orange");
        link(barb,[barb[0]-.047,barb[1]+.06,barb[2]-.16],.053,"poison",1,blade);
        add(barb[0]-.035,barb[1]+.045,barb[2]-.12,.038,.038,.038,"poison",.88);
      } else {
        add(0,-.27,.466,.155,.17,.022,"violet");
        add(0,-.27,.486,.065,.095,.020,"red");
        for(const side of [-1,1]) {
          const base=[side*.102,.31,.21];
          link(base,[side*(.06+.07*action),.43,.075],.048,"ivory",1,blade);
        }
      }
      crown(.438,.14);
    } else {
      const lady=id===2, roach=id===3;
      const shell=lady?"red":roach?"brown":"shell";
      add(0,0,.188,lady?.282:roach?.211:.233,lady?.37:.43,lady?.259:.18,shell);
      for(const side of [-1,1]){
        add(side*.111,-.10,lady?.305:.267,lady?.166:.13,lady?.286:.337,lady?.156:.096,shell);
        if(lady) for(const [y,z] of [[-.26,.415],[-.065,.461],[.092,.438]]){
          add(side*(.157+(y<-.1?.02:0)),y,z,.054,.050,.025,"black");
        }
      }
      add(0,.34,.207,lady?.142:.133,.152,.122,"dark");
      legs(3,roach?.265:.238,.63,.19,roach?"tan":"dark",.031);
      eyes(.434,.254,.093,.034);
      feelers(.36,.24,roach?.49:.24,roach?"tan":"dark");
      if(id===1){
        for(const side of [-1,1]){
          link([side*.093,.42,.21],[side*.166,.59,.27],.055,"steel");
          link([side*.166,.59,.27],[side*.074,.75+action*.085,.26],.046,"dark");
        }
      }
    }
    return parts;
  }

  function trunk(open, tier = "wood") {
    const body = tier === "gold" ? "amber" : tier === "silver" ? "steel" : "chest";
    const trim = tier === "gold" ? "gold" : tier === "silver" ? "bladeSteel" : "rim";
    const clasp = tier === "gold" ? "violet" : tier === "silver" ? "turquoise" : "gold";
    const at=(x,y,z,a,b,c,paint,turn=0)=>({x,y,z,a,b,c,paint,solid:true,turn,alpha:1});
    const pieces = [at(0,0,.21,.39,.29,.22,body), at(0,0,.09,.40,.30,.055,trim),
      at(0,.295,.256,.064,.028,.078,clasp), at(0,.318,.243,.022,.018,.028,"dark")];
    for (const side of [-1,1]){
      pieces.push(at(side*.306,.005,.235,.038,.308,.223,trim));
    }
    if(open) pieces.push(at(0,-.26,.62,.39,.27,.055,body,1.24),at(0,-.22,.64,.34,.016,.028,trim,1.24));
    else pieces.push(at(0,0,.46,.397,.3,.077,body),at(0,.294,.447,.396,.02,.024,trim),
      at(-.308,0,.50,.037,.30,.034,trim),at(.308,0,.50,.037,.30,.034,trim));
    return pieces;
  }
  const chests = {
    wood: [trunk(false, "wood"), trunk(true, "wood")],
    silver: [trunk(false, "silver"), trunk(true, "silver")],
    gold: [trunk(false, "gold"), trunk(true, "gold")],
  };

  function equipmentShape(kind) {
    const {parts,add,link} = assembly();
    const chain = (points, width, paint) => {
      for (let i = 1; i < points.length; i++) link(points[i - 1], points[i], width, paint);
    };
    switch (kind) {
      case "stick":
      case "dagger":
      case "spear":
      case "axe":
      case "weapon":
      case "sword":
        heldWeapon(add,link,[-.095,0,.18],norm([.31,.01,1]),kind==="weapon" ? "sword" : kind);
        break;
      case "bow": {
        const points = [[-.20,0,.06],[-.025,0,.09],[.105,0,.21],[.115,0,.36],[.035,0,.49],[-.13,0,.56]];
        chain(points,.026,"amber");
        link(points[0],points[points.length - 1],.012,"ivory");
        link(points[2],points[3],.041,"brown");
        break;
      }
      case "shield":
      case "wood-shield":
        shieldShape(add,link,0,0,.29,kind==="wood-shield");
        break;
      case "charm": {
        const loop = Array.from({length:11}, (_, i) => {
          const angle = i * Math.PI / 5;
          return [.15 * Math.sin(angle),0,.34 + .17 * Math.cos(angle)];
        });
        chain(loop,.018,"gold");
        add(0,0,.14,.079,.041,.104,"gold");
        add(0,-.037,.14,.053,.034,.072,"mint");
        add(0,.037,.14,.053,.034,.072,"mint");
        break;
      }
      case "ammo":
        for (const [x,y,z] of [[-.066,0,.10],[.005,-.05,.08],[.066,.035,.11]]) {
          link([x,y,z],[x+.105,y,z+.42],.014,"ochre");
          link([x-.031,y,z+.015],[x+.055,y,z+.11],.027,"white");
          add(x+.105,y,z+.42,.027,.024,.054,"steel");
        }
        link([-.049,0,.26],[.119,0,.26],.036,"brown");
        break;
      case "food":
        add(0,0,.13,.043,.043,.12,"ivory");
        add(0,0,.25,.134,.124,.072,"amber");
        add(-.044,.043,.295,.028,.028,.022,"ivory");
        add(.049,-.035,.301,.024,.024,.021,"ivory");
        break;
      case "potion":
      case "speed":
        add(0,0,.19,.128,.110,.157,kind === "speed" ? "turquoise" : "red");
        add(-.042,-.067,.23,.032,.033,.086,kind === "speed" ? "white" : "pink");
        add(0,.02,.30,.072,.071,.080,"orange");
        add(0,.02,.36,.063,.068,.059,"amber");
        break;
      case "treasure-0":
      case "treasure-1":
      case "treasure-2":
      case "treasure-3":
      case "treasure-4": {
        const gemPaint = ["mint","turquoise","violet","gold","red"][Number(kind.slice(-1))] || "gold";
        add(0,0,.09,.15,.15,.045,"gold");
        add(0,0,.28,.125,.125,.175,gemPaint);
        add(0,0,.43,.068,.068,.068,"white",.72);
        for (let i=0;i<4;i++) {
          const a = i * Math.PI / 2;
          link([Math.cos(a)*.13,Math.sin(a)*.13,.11],[Math.cos(a)*.09,Math.sin(a)*.09,.34],.018,"gold");
        }
        break;
      }
    }
    return parts;
  }
  const drops = Object.fromEntries(["weapon","stick","dagger","spear","axe","sword","bow","shield","wood-shield","charm","ammo","potion","speed","food","treasure-0","treasure-1","treasure-2","treasure-3","treasure-4"].map(kind => [kind,equipmentShape(kind)]));

  function mushroomPatch() {
    const {parts,add,link} = assembly();
    for (const [x,y,z,r] of [[-.16,-.05,.22,.105],[.052,.042,.34,.16],[.19,-.04,.165,.08]]) {
      link([x*.82,y,.005],[x,y,z],r*.25,"ivory");
      add(x,y,z-.01,r,r,r*.17,"ochre");
      add(x,y,z+.02,r,r,r*.58,"orange");
      for (let i=0;i<5;i++) {
        const a=i*2.4, reach=i ? r*.61 : 0;
        add(x+Math.cos(a)*reach,y+Math.sin(a)*reach,z+.02+r*(i?.44:.57),r*.14,r*.14,r*.064,"ivory");
      }
    }
    return parts;
  }
  const mushrooms = mushroomPatch();

  function draw(ctx, project, actor, options) {
    const chest=options.chest;
    const time=options.time;
    const stage=actor.attack;
    const cast=stage ? time < stage.burst ? Math.max(0,1-(stage.burst-time)/stage.windup) :
      Math.max(0,1-(time-stage.impact)/Math.max(.16,stage.end-stage.impact)) : 0;
    const lunge=stage && !stage.ranged && time >= stage.burst ? Math.sin(Math.PI * Math.min(1,(time-stage.burst)/(stage.end-stage.burst))) : 0;
    const strike=stage && time>=stage.burst ?
      Math.sin(Math.PI*Math.min(1,(time-stage.burst)/Math.max(.15,stage.end-stage.burst))) : 0;
    const brace=cast*(1-strike);
    const collapse=actor.fall === undefined ? null : window.InsectGame.corpseMotion(actor,time);
    const phase=collapse ? actor.stride + actor.fall*(actor.flying?7:2.3) +
      collapse.twitch*Math.sin(collapse.age*24)*1.50 : actor.stride+time*(actor.flying?7:2.3);
    const shape=options.mushroom ? mushrooms : options.drop ? drops[options.drop] : options.knight ? knight(options.knight,options.aim,options.base) :
      chest ? (chests[options.chestTier] ?? chests.wood)[Number(options.open)] : rig(actor.sprite,phase,cast,actor.flying,actor.minion,strike);
    const size=chest?1:options.size;
    const angle=options.mushroom ? actor.x : options.drop ? time * .75 + actor.x : options.knight ? actor.angle : chest ? Math.PI * .20 : actor.facing;
    const cos=Math.cos(angle), sin=Math.sin(angle);
    const flutter=options.flight;
    const recoil=actor.hurtUntil>time ? (actor.hurtUntil-time)*1.52*(actor.hitStrength ?? .65) : 0;
    const flinch=actor.hitAngle === undefined ? Math.PI : actor.hitAngle-angle;
    const hop=actor.meleeFall && collapse.sinceLanding < 0 ?
      .16*Math.sin(Math.PI*collapse.age/(collapse.age-collapse.sinceLanding)) : 0;
    const lift=options.base + (flutter+(actor.flying ? .105*brace-.21*strike : 0))*(collapse?.altitude ?? 1) + hop;
    const rollCos=collapse ? Math.cos(collapse.rotation) : 1;
    const rollSin=collapse ? Math.sin(collapse.rotation) : 0;
    const halfHeight=actor.sprite === 0 || actor.sprite === 4 || actor.sprite === 8 ? .19 : .26;
    const detail=options.mushroom ? Number(options.distance<5) : options.knight ? 2 : options.drop ? 1 :
      options.distance<(actor.boss ? 9.5 : 5.5)?2:options.distance<14?1:0;
    const viewX = Math.cos(options.viewAngle), viewY = Math.sin(options.viewAngle);
    const half = norm([viewX+.42,viewY+.34,-.85]);
    const tiles=[];
    for(const part of shape){
      const large=Math.min(part.a,part.c)>.11;
      const mesh=part.customMesh ?? (part.solid?box:options.knight ? meshes[large?4:3] : meshes[large&&detail===2?3:part.a<.052?Math.max(0,detail-1):detail]);
      const points=mesh.vertices.map(([a,b,c])=>{
        const x=a*part.a,y=b*part.b,z=c*part.c;
        const basis=part.basis;
        let lx=part.x+(basis?basis[0][0]*x+basis[1][0]*y+basis[2][0]*z:x);
        let ly=part.y+(basis?basis[0][1]*x+basis[1][1]*y+basis[2][1]*z:y);
        let lz=part.z+(basis?basis[0][2]*x+basis[1][2]*y+basis[2][2]*z:z);
        if(part.turn){
          ly=part.y+y*Math.cos(part.turn)-z*Math.sin(part.turn);
          lz=part.z+y*Math.sin(part.turn)+z*Math.cos(part.turn);
        }
        if(collapse){
          const along=lx*actor.fallSide + ly*actor.fallForward;
          const high=lz-halfHeight;
          const shifted=along*(rollCos-1) + high*rollSin;
          lx+=shifted*actor.fallSide;
          ly+=shifted*actor.fallForward;
          lz=Math.max(.012,halfHeight+high*rollCos-along*rollSin);
        } else if(!chest){
          lx+=lz*recoil*Math.sin(flinch);
          // Brace on planted feet, then snap the upper body into the strike.
          ly+=lz*(lunge*.37+recoil*Math.cos(flinch)-brace*.18+strike*.16);
          lz*=1+.07*brace-.13*strike;
        }
        const wx=actor.x+(ly*cos-lx*sin)*size, wy=actor.y+(ly*sin+lx*cos)*size;
        let wz=lz*size+lift;
        if (collapse) wz=Math.max(wz,window.InsectWorld.elevation(wx,wy)+.012);
        return {...project(wx,wy,wz),wx,wy,wz};
      });
      for(const face of mesh.faces){
        const p=face.map(index=>points[index]);
        if(p.some(v=>v.d<.10))continue;
        const [a,b,c]=p;
        const area=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
        if(area > -.03) continue;
        const v=[b.wx-a.wx,b.wy-a.wy,b.wz-a.wz],q=[c.wx-a.wx,c.wy-a.wy,c.wz-a.wz];
        const n=norm(cross(v,q));
        const diffuse = Math.max(0,.42*n[0]+.34*n[1]-.85*n[2]);
        const hemi = .5 - .5*n[2];
        const bounce = Math.max(0, n[2]) * .14;
        const rim = 1-Math.abs(n[0]*viewX+n[1]*viewY);
        const avgZ = (a.wz+b.wz+c.wz)/3 - options.base;
        const ao = .74 + .26*Math.max(0,Math.min(1,avgZ/.52));
        const rageGlow = actor.final && actor.hp <= actor.maxHp/2 && !collapse ? (.14 + .09*Math.sin(time*11)) : 0;
        const chargePulse = !collapse && stage && time < stage.burst ? cast*cast*(.20+.10*Math.sin(time*26)) : 0;
        const spec = Math.max(0,n[0]*half[0]+n[1]*half[1]+n[2]*half[2]);
        const glossy = glossyPaints.has(part.paint) || part.customMesh;
        const gleam = Math.pow(spec, glossy ? 10 : 6) * (part.customMesh || part.paint==="gold" || part.paint==="bladeSteel" ? 1.05 : glossy ? .72 : .32);
        const light = (.18 + .58*diffuse + .16*hemi + bounce) * ao + .28*Math.pow(rim, 2.2) + cast*.14 + recoil*.95 + rageGlow + chargePulse;
        const shade=Math.max(0,Math.min(31,Math.round((light+gleam)*24)));
        const d=p.reduce((sum,v)=>sum+v.d,0)/p.length;
        const color = shades[part.paint][shade];
        tiles.push({p,d,color,edge:options.knight ? color : shades[part.paint][Math.max(0,shade-3)],alpha:part.alpha*(collapse?.opacity ?? 1)*Math.max(.56,1-options.distance*.020)});
      }
    }
    tiles.sort((a,b)=>b.d-a.d);
    ctx.lineWidth=.62;
    for(const face of tiles){
      ctx.globalAlpha=face.alpha;
      ctx.fillStyle=face.color;
      ctx.strokeStyle=face.edge;
      ctx.beginPath();
      for(let i=0;i<face.p.length;i++){
        const p=face.p[i];
        if(i===0)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y);
      }
      ctx.closePath();
      ctx.fill();
      if(face.alpha>.6)ctx.stroke();
    }
    ctx.globalAlpha=1;
  }

  window.InsectMeshes={draw};
})();
