(() => {
  const quiver = 36;
  const rarities = [
    { tier: 0, key: "green", label: "绿", title: "精良", color: "#67dd7e" },
    { tier: 1, key: "blue", label: "蓝", title: "稀有", color: "#5cb8ff" },
    { tier: 2, key: "purple", label: "紫", title: "史诗", color: "#c985ff" },
    { tier: 3, key: "gold", label: "金", title: "传说", color: "#ffd154" },
    { tier: 4, key: "red", label: "红", title: "神话", color: "#ff6464" },
  ];
  const rarityOf = tier => rarities[Math.max(0, Math.min(4, tier | 0))];
  const compartments = [
    { key: "treasure", label: "宝物", capacity: 16 },
    { key: "weapon", label: "近战武器", capacity: 5 },
    { key: "ranged", label: "远程武器", capacity: 5 },
    { key: "potion", label: "药剂与食物", capacity: 9 },
    { key: "shield", label: "盾牌与饰品", capacity: 6 },
  ];
  const capacity = compartments.reduce((sum, section) => sum + section.capacity, 0);
  const elements = {
    poison: { name: "毒性", effect: "中毒", color: "#b6ed71", ticks: 4, interval: 1, power: .10 },
    fire: { name: "火性", effect: "灼烧", color: "#ff9e62", ticks: 2, interval: 1, power: .19 },
  };
  const stimulant = { duration: 12, multiplier: 2 };
  const ammoTypes = ["plain","poison","fire"];
  const arrowNames = {plain:"普通箭",poison:"毒箭",fire:"火箭"};
  const standardSlots = [
    { key: "weapon", label: "近战武器", icon: "⚔", stat: "攻击", names: ["嫩叶短刃", "琥珀长矛", "雾钢战斧", "幽谷阔刃", "赤岩长矛"] },
    { key: "shield", label: "盾牌", icon: "⬡", stat: "格挡减伤", names: ["苔木圆盾", "甲壳壁盾", "泽鳞护盾", "蛛丝晶盾", "赤岩塔盾"] },
    { key: "charm", label: "饰品", icon: "◆", stat: "生命上限", names: ["露珠吊坠", "蜂蜡护符", "绿珀挂坠", "暮光晶石", "赤砂护符"] },
  ];
  const slots = [standardSlots[0], { key: "ranged", label: "远程武器", icon: "➶" }, ...standardSlots.slice(1)];
  const colors = rarities.map(r => r.color);
  const treasures = ["bow-1-2","1-2","3-1","4-1","bow-7-2","6-0","9-1","10-1","bow-13-2","13-2",
    "speed-0-0","speed-3-0","speed-6-0","speed-9-0","speed-13-0",
    "ammo-poison-1-4","ammo-fire-7-4","ammo-poison-10-4"];
  const relics = [
    {name:"蜂翼长弓",slot:"ranged",kind:"bow",amount:20,rarity:3},
    {name:"蚁卫重盾",slot:"shield",amount:72,rarity:3},
    {name:"双镰长剑",slot:"weapon",amount:44,form:"sword",element:"poison",rarity:3},
    {name:"织网王冠",slot:"charm",amount:115,rarity:4},
    {name:"蝎尾毒刃",slot:"weapon",amount:70,form:"sword",element:"poison",rarity:4},
  ];

  // Fixed-rarity treasures (same item always has the exact same rarity tier & value!)
  // Green/Blue/Purple drop from Wood/Silver/Gold chests (chests cap at Purple).
  // Gold/Red drop exclusively from Bosses!
  const treasureTemplates = {
    "val-green-0":  { name: "琥珀虫泪", rarity: 0, value: 4500,  icon: "❖", desc: "凝结在古树皮上的晶莹琥珀滴" },
    "val-green-1":  { name: "萤光苔晶", rarity: 0, value: 5200,  icon: "❖", desc: "幽林深处散发微光的绿苔矿晶" },
    "val-green-2":  { name: "青甲玉片", rarity: 0, value: 6000,  icon: "❖", desc: "纹理致密的古代青铜甲虫壳片" },
    "val-blue-0":   { name: "蜜露金珀", rarity: 1, value: 11000, icon: "❖", desc: "封存百年花蜜的澄澈蓝纹琥珀" },
    "val-blue-1":   { name: "银翼标本", rarity: 1, value: 12800, icon: "❖", desc: "罕见的银脉古蜂翅翼化石" },
    "val-blue-2":   { name: "古根翠核", rarity: 1, value: 14500, icon: "❖", desc: "根须地堡凝结的灵泉晶核" },
    "val-purple-0": { name: "紫晶蜂蜡", rarity: 2, value: 22000, icon: "❖", desc: "王庭秘藏的紫晶高纯蜂蜡块" },
    "val-purple-1": { name: "幽泽螳玉", rarity: 2, value: 25000, icon: "❖", desc: "如螳螂双镰般锋润的紫纹古玉" },
    "val-purple-2": { name: "夜丝琉璃", rarity: 2, value: 28000, icon: "❖", desc: "蛛谷夜露凝成的紫光琉璃球" },
    "val-gold-0":   { name: "蜂王金冠", rarity: 3, value: 38000, icon: "♛", desc: "蜂王王庭的纯金王冠，仅首领掉落" },
    "val-gold-1":   { name: "蚁巢圣玺", rarity: 3, value: 44000, icon: "♛", desc: "统御地堡蚁群的黄金圣印，仅首领掉落" },
    "val-gold-2":   { name: "碧镰王印", rarity: 3, value: 50000, icon: "♛", desc: "螳螂王传世金玉刀印，仅首领掉落" },
    "val-red-0":    { name: "蛛母血钻", rarity: 4, value: 68000, icon: "♛", desc: "织网王殿深处的猩红巨钻，仅首领掉落" },
    "val-red-1":    { name: "蝎王毒心", rarity: 4, value: 100000,icon: "♛", desc: "蝎王巢穴的传奇赤红核心，仅终极首领掉落" },
  };
  const bossTreasures = ["val-gold-0", "val-gold-1", "val-gold-2", "val-red-0", "val-red-1"];
  const chestTreasurePools = {
    wood:   ["val-green-0", "val-green-1", "val-green-2"],
    silver: ["val-blue-0", "val-blue-1", "val-blue-2"],
    gold:   ["val-purple-0", "val-purple-1", "val-purple-2"],
  };

  // Lobby shop catalog: fixed item -> fixed rarity tier (Green/Blue/Purple/Gold/Red) & price!
  const shopCatalog = [
    { id: "shop-w-green",  name: "翠叶短刃", slot: "weapon", form: "dagger", amount: 14, rarity: 0, price: 8000 },
    { id: "shop-w-blue",   name: "碧甲长矛", slot: "weapon", form: "spear",  amount: 24, rarity: 1, price: 18000 },
    { id: "shop-w-purple", name: "紫雾战斧", slot: "weapon", form: "axe",    amount: 36, element: "poison", rarity: 2, price: 36000 },
    { id: "shop-w-gold",   name: "鎏金斩剑", slot: "weapon", form: "sword",  amount: 50, element: "fire",   rarity: 3, price: 62000 },
    { id: "shop-w-red",    name: "赤蝎弑神刃", slot: "weapon", form: "sword", amount: 72, element: "poison", rarity: 4, price: 92000 },

    { id: "shop-b-green",  name: "翠竹轻弓",   slot: "ranged", kind: "bow", amount: 12, rarity: 0, price: 7500 },
    { id: "shop-b-blue",   name: "蓝珀猎弓",   slot: "ranged", kind: "bow", amount: 22, rarity: 1, price: 17000 },
    { id: "shop-b-purple", name: "紫藤长弓",   slot: "ranged", kind: "bow", amount: 34, rarity: 2, price: 34000 },
    { id: "shop-b-gold",   name: "金翼反曲弓", slot: "ranged", kind: "bow", amount: 48, rarity: 3, price: 58000 },
    { id: "shop-b-red",    name: "猩红猎王弓", slot: "ranged", kind: "bow", amount: 68, rarity: 4, price: 88000 },

    { id: "shop-s-green",  name: "苍木圆盾", slot: "shield", style: "wood", amount: 54, rarity: 0, price: 6500 },
    { id: "shop-s-blue",   name: "蓝钢护盾", slot: "shield", amount: 62, rarity: 1, price: 15000 },
    { id: "shop-s-purple", name: "紫晶壁盾", slot: "shield", amount: 70, rarity: 2, price: 30000 },
    { id: "shop-s-gold",   name: "鎏金塔盾", slot: "shield", amount: 78, rarity: 3, price: 52000 },
    { id: "shop-s-red",    name: "赤甲神盾", slot: "shield", amount: 86, rarity: 4, price: 78000 },

    { id: "shop-c-green",  name: "露叶护符", slot: "charm", amount: 40,  rarity: 0, price: 6000 },
    { id: "shop-c-blue",   name: "蓝珀吊坠", slot: "charm", amount: 75,  rarity: 1, price: 14000 },
    { id: "shop-c-purple", name: "紫晶挂坠", slot: "charm", amount: 115, rarity: 2, price: 28000 },
    { id: "shop-c-gold",   name: "金蝉圣符", slot: "charm", amount: 165, rarity: 3, price: 48000 },
    { id: "shop-c-red",    name: "血钻王印", slot: "charm", amount: 230, rarity: 4, price: 74000 },

    { id: "shop-p-med",    name: "中瓶恢复药", kind: "potion", dose: 68,  stat: "恢复生命", amount: 68,  rarity: 1, price: 3500, consumable: true },
    { id: "shop-p-big",    name: "大瓶恢复药", kind: "potion", dose: 110, stat: "恢复生命", amount: 110, rarity: 2, price: 6000, consumable: true },
    { id: "shop-p-spd",    name: "体力药剂",   kind: "speed",  rarity: 1, price: 4500, consumable: true },
    { id: "shop-a-poison", name: "毒箭束",     kind: "ammo",   element: "poison", amount: 10, rarity: 0, price: 3000, consumable: true },
    { id: "shop-a-fire",   name: "火箭束",     kind: "ammo",   element: "fire",   amount: 10, rarity: 1, price: 4000, consumable: true },
  ];
  const shopById = Object.fromEntries(shopCatalog.map(entry => [entry.id, entry]));

  const durabilityBySlot = {weapon:65,ranged:52,shield:100,charm:75};

  const meleeForms = {
    unarmed: {name:"徒手", reach:1.61, arc:.64, windup:.125, cycle:.34, hits:1},
    stick: {name:"木棍", reach:1.78, arc:.64, windup:.13, cycle:.36, hits:1},
    dagger: {name:"短刃", reach:1.68, arc:.66, windup:.09, cycle:.27, hits:1},
    spear: {name:"长矛", reach:2.64, arc:.36, windup:.19, cycle:.49, hits:1},
    axe: {name:"战斧", reach:1.97, arc:.96, windup:.23, cycle:.64, hits:3},
    sword: {name:"长剑", reach:1.93, arc:.75, windup:.145, cycle:.41, hits:1},
  };
  const starter = {weapon:"starter-stick",ranged:"starter-bow",shield:"starter-shield"};
  const starterGear = {
    [starter.weapon]:{name:"木棍",slot:"weapon",amount:1,form:"stick",rarity:0,color:rarities[0].color},
    [starter.ranged]:{name:"粗枝短弓",slot:"ranged",amount:1,kind:"bow",rarity:0,color:rarities[0].color},
    [starter.shield]:{name:"木盾",slot:"shield",amount:46,style:"wood",rarity:0,color:rarities[0].color},
  };

  function withElement(weapon, stage, index) {
    const element = ["poison", "fire", null][(stage + 2 * index) % 3];
    return element ? {...weapon, element, name: `${elements[element].name}·${weapon.name}`} : weapon;
  }

  function item(id) {
    if (typeof id !== "string") return null;
    // Strip optional instance suffix (#1, #2...) so duplicate shop items/treasures keep identical fixed rarity!
    const baseId = id.split("#")[0];
    if (Object.hasOwn(treasureTemplates, baseId)) {
      const t = treasureTemplates[baseId];
      const r = rarityOf(t.rarity);
      return {
        ...t, id, baseId, kind: "treasure", label: `${r.label}阶宝物`,
        rarityLabel: r.label, rarityTitle: r.title, color: r.color, stat: "估价", amount: t.value,
      };
    }
    if (Object.hasOwn(shopById, baseId)) {
      const s = shopById[baseId];
      const r = rarityOf(s.rarity);
      if (s.slot) {
        const slot = slots.find(entry => entry.key === s.slot);
        return {
          ...s, id, baseId, label: slot.label, icon: slot.icon, stat: slot.stat ?? "攻击",
          rarityLabel: r.label, rarityTitle: r.title, color: r.color,
        };
      }
      return {
        ...s, id, baseId, label: s.kind === "ammo" ? "弹药" : "药剂",
        icon: s.kind === "ammo" ? "➷" : "✚",
        rarityLabel: r.label, rarityTitle: r.title, color: r.color,
      };
    }
    if (Object.hasOwn(starterGear,id)) {
      const gear=starterGear[id];
      const slot=slots.find(entry=>entry.key===gear.slot);
      const r = rarityOf(gear.rarity);
      return {...gear,id,label:slot.label,icon:slot.icon,stat:slot.stat ?? "攻击",rarityLabel:r.label,rarityTitle:r.title,color:r.color};
    }
    const relic = /^relic-([0-4])$/.exec(id);
    if (relic) {
      const reward = relics[Number(relic[1])];
      const {icon,stat = "攻击"} = slots.find(slot => slot.key === reward.slot);
      const r = rarityOf(reward.rarity);
      return {...reward,id,icon,stat,label:"首领遗物",relic:true,rarityLabel:r.label,rarityTitle:r.title,color:r.color};
    }
    const specialAmmo = /^ammo-(poison|fire)-(\d{1,2})-([0-4])$/.exec(id);
    if (specialAmmo && Number(specialAmmo[2]) < 14) {
      const element = specialAmmo[1];
      const r = rarityOf(element === "fire" ? 1 : 0);
      return {id,kind:"ammo",element,name:`${arrowNames[element]}束`,label:"弹药",icon:"➷",
        amount:Number(specialAmmo[2]) < 6 ? 5 : 7,rarity:r.tier,rarityLabel:r.label,rarityTitle:r.title,color:elements[element].color};
    }
    const mushroom = /^mushroom-([0-4])-\d{1,5}$/.exec(id);
    if (mushroom) {
      const amount = 18 + Number(mushroom[1])*5;
      const r = rarityOf(0);
      return {id,kind:"food",name:"蜜露菇",dose:amount,label:"食物",icon:"✚",stat:"恢复生命",amount,rarity:0,rarityLabel:r.label,rarityTitle:r.title,color:r.color};
    }
    const hoard = /^hoard-([0-8])-(1|2|4|5|7|8|11|12|13)$/.exec(id);
    if (hoard) {
      const stage = Number(hoard[2]);
      const key = ["weapon","ranged","shield","weapon","ranged","shield","charm","weapon","charm"][hoard[1]];
      const member = (standardSlots.findIndex(slot=>slot.key === key)-stage+15)%3;
      const gear = item(key === "ranged" ? "bow-"+stage+"-2" : stage+"-"+member);
      return {...gear,id,amount:gear.amount+(key === "charm" ? 6 : 2)};
    }
    const treasure = /^treasure-(\d{1,2})$/.exec(id);
    if (treasure) {
      const reward = item(treasures[Number(treasure[1])]);
      return reward && {...reward, id};
    }
    const chest = /^cache-(kit|med|arrows)-(\d)$/.exec(id);
    if (chest) {
      const [, type, position] = chest;
      const level = [1,2,4,5,7,8,10,12,13,13][Number(position)];
      const base = item(type === "kit" ? `bow-${level}-2` : type === "med" ? `potion-${level}-0` : `ammo-${level}-0`);
      return {...base,id, amount: type === "arrows" ? 12 : base.amount};
    }
    const match = /^(?:(bow|potion|speed|aid|ammo)-)?(\d{1,2})-([0-4])$/.exec(id);
    if (!match) return null;
    const [, kind, rawStage, rawIndex] = match;
    const stage = Number(rawStage);
    const index = Number(rawIndex);
    if (stage > 14 || stage === 14 && kind !== "aid") return null;
    if (kind === "ammo") return { id, kind, name:"箭束", label:"弹药", icon:"➷", amount:stage < 5 ? 6 : 8, rarity:0, rarityLabel:"绿", rarityTitle:"精良", color:"#e3c58f" };
    if (kind === "speed") return {id, kind, name:"体力药剂", label:"药剂", icon:"✚", rarity:1, rarityLabel:"蓝", rarityTitle:"稀有", color:"#7ee8d6"};
    if (kind === "aid" || kind === "potion") {
      const dose = kind === "aid" ? 42 : stage < 5 ? 34 : stage < 10 ? 68 : 110;
      const name = kind === "aid" ? "营地急救药" : dose === 34 ? "小瓶恢复药" : dose === 68 ? "中瓶恢复药" : "大瓶恢复药";
      const r = rarityOf(dose >= 110 ? 2 : dose >= 68 ? 1 : 0);
      return {id, kind: "potion", name, dose, label: "消耗品", icon: "✚", stat: "恢复生命", amount: dose, rarity:r.tier, rarityLabel:r.label, rarityTitle:r.title, color: r.color};
    }
    if (kind === "bow") {
      const tier = stage < 3 ? 0 : stage < 6 ? 1 : stage < 9 ? 2 : stage < 13 ? 3 : 4;
      const r = rarityOf(tier);
      const names = ["榛枝短弓", "琥珀猎弓", "芦木长弓", "蛛丝反曲弓", "赤岩战弓"];
      return {id,kind,name:names[tier],slot:"ranged",label:"远程武器",icon:"➶",stat:"攻击",amount:5+stage*3+Math.floor(index/2),rarity:tier,rarityLabel:r.label,rarityTitle:r.title,color:r.color};
    }
    const tier = stage < 3 ? 0 : stage < 6 ? 1 : stage < 9 ? 2 : stage < 13 ? 3 : 4;
    const r = rarityOf(tier);
    const slot = standardSlots[(stage + index) % standardSlots.length];
    const amounts = { weapon: 7 + stage * 3 + Math.floor(index/2), shield: 50 + stage * 2, charm: 18 + stage * 6 + index };
    const result = {
      id, name: slot.names[tier], slot: slot.key, label: slot.label,
      icon: slot.icon, stat: slot.stat, amount: amounts[slot.key], rarity: tier, rarityLabel: r.label, rarityTitle: r.title, color: r.color,
    };
    if (slot.key === "weapon") {
      result.form=["dagger","spear","axe","sword","spear"][tier];
      return withElement(result,stage,index);
    }
    return result;
  }

  const isTreasure = data => data?.kind === "treasure";
  const sectionFor = data => data?.kind === "treasure" ? "treasure" : data?.slot === "charm" ? "shield" : data?.slot ?? "potion";
  const heldTreasureValue = state => (state.bag ?? []).reduce((sum, id) => {
    const data = item(id);
    return sum + (data?.kind === "treasure" ? data.value : 0);
  }, 0);
  const chestTreasureId = (chest, seed = 1) => {
    const pool = chestTreasurePools[chest.tier] ?? chestTreasurePools.wood;
    const base = pool[(chest.id + (seed % pool.length)) % pool.length];
    return `${base}#c${chest.id}`;
  };
  const contents = (bag, key) => bag.filter(id => sectionFor(item(id)) === key);
  const section = data => compartments.find(entry => entry.key === sectionFor(data));
  const hasRoom = (state, data) => {
    const {key, capacity} = section(data);
    return contents(state.bag, key).length < capacity;
  };

  const maxCondition = data => durabilityBySlot[data?.slot] ?? 0;
  const durability = (data, condition) => condition?.[data?.id] ?? maxCondition(data);
  const usable = (data, condition) => !!data && durability(data,condition) > 0;
  const healing = data => data?.kind === "potion" || data?.kind === "food";

  function wear(state,id,cost) {
    const data = item(id);
    const before = durability(data,state.condition);
    if (!before) return false;
    state.condition[id] = Math.max(0,before-cost);
    return state.condition[id] === 0;
  }

  function restoreCondition(records) {
    const condition = Object.create(null);
    for (const [id,value] of Object.entries(records ?? {})) {
      const max = maxCondition(item(id));
      if (max && Number.isInteger(value) && value < max) condition[id] = Math.max(0,value);
    }
    return condition;
  }

  function upgradeHint(candidate, equipped, condition) {
    if (!candidate?.slot || !usable(candidate,condition)) return "";
    const current = item(equipped[candidate.slot]);
    const gain = candidate.amount - (usable(current,condition) ? current.amount : 0);
    if (gain > 0) return `${candidate.stat} +${gain}${candidate.slot==="shield" ? "%" : ""}`;
    if (gain === 0 && candidate.element && !current?.element) return `新增${elements[candidate.element].name}`;
    return "";
  }

  function restoreAmmo(total, counts) {
    let remaining = total;
    const stock = {};
    for (const type of ammoTypes.slice(1)) {
      const value = counts?.[type];
      stock[type] = Number.isInteger(value) ? Math.max(0,Math.min(remaining,value)) : 0;
      remaining -= stock[type];
    }
    return stock;
  }

  function ammoCount(state,type) {
    return type === "plain" ? state.arrows-(state.stock?.poison ?? 0)-(state.stock?.fire ?? 0) : state.stock?.[type] ?? 0;
  }

  function selectArrow(state, type = state.arrowType) {
    state.arrowType = ammoTypes.includes(type) && ammoCount(state,type) > 0 ? type :
      ammoTypes.find(entry=>ammoCount(state,entry) > 0) ?? "plain";
    return state.arrowType;
  }

  function spendArrow(state) {
    const type = selectArrow(state);
    if (type !== "plain") state.stock[type]--;
    state.arrows--;
    selectArrow(state);
    return type === "plain" ? undefined : type;
  }

  function restore(source = {}, canPlace = () => true) {
    const bag = [], equipped = {}, loot = [];
    const used = new Set();
    const oldWeapon = source.equipped?.weapon;
    const oldBow = item(oldWeapon)?.kind === "bow" ? oldWeapon : null;
    for (const {key} of slots) {
      const id = source.equipped?.[key] ??
        (key==="ranged" ? oldBow : key==="shield" ? source.equipped?.armor : undefined);
      if (item(id)?.slot === key && !used.has(id)) {
        equipped[key] = id;
        used.add(id);
      }
    }
    if (Array.isArray(source.bag)) {
      for (const id of source.bag) {
        // Earlier saves can initially exceed a compartment limit.
        if (item(id) && item(id).kind !== "ammo" && !used.has(id)) {
          bag.push(id);
          used.add(id);
        }
      }
    }
    if (Array.isArray(source.loot)) {
      for (const entry of source.loot) {
        if (item(entry?.id) && !used.has(entry.id) && Number.isFinite(entry.x) && Number.isFinite(entry.y) && canPlace(entry.x, entry.y)) {
          const data = item(entry.id);
          const amount = data.kind === "ammo" ? Math.max(1, Math.min(data.amount, Number.isInteger(entry.amount) ? entry.amount : data.amount)) : undefined;
          loot.push({ id: entry.id, x: entry.x, y: entry.y, ...(amount ? {amount} : {}) });
          used.add(entry.id);
        }
      }
    }
    if (source.rules !== 2) {
      for (const [slot,id] of Object.entries(starter)) {
        if (!equipped[slot] && !used.has(id)) equipped[slot]=id;
      }
    }
    return { bag, equipped, loot };
  }

  function nearby(state, visible) {
    const {player} = state;
    let closest = null;
    let threshold = 1.65;
    for (const entry of state.loot) {
      if (entry.appearAt > state.time) continue;
      const d = Math.hypot(entry.x - player.x, entry.y - player.y);
      if (d < threshold && visible(entry)) {
        closest = entry;
        threshold = d;
      }
    }
    return closest;
  }

  function pickup(state, entry) {
    const index = state.loot.indexOf(entry);
    if (index < 0 || entry.appearAt > state.time) return "missing";
    const data = item(entry.id);
    if (data.kind === "ammo") {
      const remaining = entry.amount ?? data.amount;
      const added = Math.min(quiver - state.arrows, remaining);
      if (!added) return "quiver";
      state.arrows += added;
      if (data.element) {
        state.stock ??= restoreAmmo(state.arrows);
        state.stock[data.element] += added;
      }
      selectArrow(state);
      if (remaining > added) entry.amount = remaining - added;
      else state.loot.splice(index, 1);
      return added;
    }
    if (!hasRoom(state, data)) return "full";
    state.loot.splice(index, 1);
    state.bag.push(entry.id);
    return "picked";
  }

  function equip(state, id) {
    const index = state.bag.indexOf(id);
    if (index < 0) return false;
    const {slot} = item(id);
    if (!slot) return false;
    const outgoing = state.equipped[slot];
    if (outgoing) state.bag[index] = outgoing;
    else state.bag.splice(index, 1);
    state.equipped[slot] = id;
    return true;
  }

  function unequip(state, slot) {
    const id = state.equipped[slot];
    if (!id) return "missing";
    if (!hasRoom(state, item(id))) return "full";
    state.bag.push(id);
    delete state.equipped[slot];
    return "removed";
  }

  function drop(state, id, {x, y} = state.player) {
    const index = state.bag.indexOf(id);
    if (index < 0) return false;
    state.bag.splice(index, 1);
    state.loot.push({id, x, y});
    return true;
  }

  function usePotion(state, id) {
    const potion = item(id);
    const index = state.bag.indexOf(id);
    if (index < 0 || state.dead) return 0;
    if (potion?.kind === "speed") {
      if (state.hp <= 0 || state.boostUntil > state.time) return 0;
      state.bag.splice(index, 1);
      state.boostUntil = state.time + stimulant.duration;
      return stimulant.duration;
    }
    if (!healing(potion) || state.hp >= state.maxHp) return 0;
    const amount = Math.min(state.maxHp - state.hp, potion.dose);
    state.bag.splice(index, 1);
    state.hp += amount;
    return amount;
  }

  const Equipment = { rarities, rarityOf, treasureTemplates, bossTreasures, chestTreasurePools, chestTreasureId, shopCatalog, shopById,
    starter, meleeForms, capacity, quiver, slots, compartments, elements, stimulant, section, contents, hasRoom, upgradeHint,
    ammoTypes,arrowNames,restoreAmmo,ammoCount,selectArrow,spendArrow,
    healing, isTreasure, heldTreasureValue, maxCondition, durability, usable, wear, restoreCondition,
    item, restore, nearby, pickup, equip, unequip, drop, usePotion };
  if (typeof module !== "undefined") module.exports = Equipment;
  else window.InsectEquipment = Equipment;
})();
