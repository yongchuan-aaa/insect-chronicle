(() => {
  const quiver = 36;
  const compartments = [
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
  const colors = ["#c6db91", "#92cfac", "#8ccfe7", "#bfa0ef", "#ffbc76"];
  const treasures = ["bow-1-2","1-2","3-1","4-1","bow-7-2","6-0","9-1","10-1","bow-13-2","13-2",
    "speed-0-0","speed-3-0","speed-6-0","speed-9-0","speed-13-0",
    "ammo-poison-1-4","ammo-fire-7-4","ammo-poison-10-4"];
  const relics = [
    {name:"蜂翼长弓",slot:"ranged",kind:"bow",amount:16},
    {name:"蚁卫重盾",slot:"shield",amount:69},
    {name:"双镰长剑",slot:"weapon",amount:39,form:"sword",element:"poison"},
    {name:"织网王冠",slot:"charm",amount:96},
    {name:"蝎尾毒刃",slot:"weapon",amount:64,form:"sword",element:"poison"},
  ];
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
    [starter.weapon]:{name:"木棍",slot:"weapon",amount:1,form:"stick",color:"#dcba88"},
    [starter.ranged]:{name:"粗枝短弓",slot:"ranged",amount:1,kind:"bow",color:"#dcba88"},
    [starter.shield]:{name:"木盾",slot:"shield",amount:46,style:"wood",color:"#dcba88"},
  };

  function withElement(weapon, stage, index) {
    const element = ["poison", "fire", null][(stage + 2 * index) % 3];
    return element ? {...weapon, element, name: `${elements[element].name}·${weapon.name}`} : weapon;
  }

  function item(id) {
    if (typeof id !== "string") return null;
    if (Object.hasOwn(starterGear,id)) {
      const gear=starterGear[id];
      const slot=slots.find(entry=>entry.key===gear.slot);
      return {...gear,id,label:slot.label,icon:slot.icon,stat:slot.stat ?? "攻击"};
    }
    const relic = /^relic-([0-4])$/.exec(id);
    if (relic) {
      const reward = relics[Number(relic[1])];
      const {icon,stat = "攻击"} = slots.find(slot => slot.key === reward.slot);
      return {...reward,id,icon,stat,label:"首领遗物",relic:true,color:"#ffd68d"};
    }
    const specialAmmo = /^ammo-(poison|fire)-(\d{1,2})-([0-4])$/.exec(id);
    if (specialAmmo && Number(specialAmmo[2]) < 14) {
      const element = specialAmmo[1];
      return {id,kind:"ammo",element,name:`${arrowNames[element]}束`,label:"弹药",icon:"➷",
        amount:Number(specialAmmo[2]) < 6 ? 5 : 7,color:elements[element].color};
    }
    const mushroom = /^mushroom-([0-4])-\d{1,5}$/.exec(id);
    if (mushroom) {
      const amount = 18 + Number(mushroom[1])*5;
      return {id,kind:"food",name:"蜜露菇",dose:amount,label:"食物",icon:"✚",stat:"恢复生命",amount,color:"#e6c580"};
    }
    // The new eight chests have separate IDs from carried legacy treasure.
    const hoard = /^hoard-([0-7])-(1|2|4|5|7|8|11|12|13)$/.exec(id);
    if (hoard) {
      const stage = Number(hoard[2]);
      const key = ["weapon","ranged","shield","weapon","ranged","shield","charm","weapon"][hoard[1]];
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
    if (kind === "ammo") return { id, kind, name:"箭束", label:"弹药", icon:"➷", amount:stage < 5 ? 6 : 8, color:"#e3c58f" };
    if (kind === "speed") return {id, kind, name:"体力药剂", label:"药剂", icon:"✚", color:"#7ee8d6"};
    if (kind === "aid" || kind === "potion") {
      const dose = kind === "aid" ? 42 : stage < 5 ? 34 : stage < 10 ? 68 : 110;
      const name = kind === "aid" ? "营地急救药" : dose === 34 ? "小瓶恢复药" : dose === 68 ? "中瓶恢复药" : "大瓶恢复药";
      return {id, kind: "potion", name, dose, label: "消耗品", icon: "✚", stat: "恢复生命", amount: dose, color: "#e9a48f"};
    }
    if (kind === "bow") {
      const tier = stage < 3 ? 0 : stage < 6 ? 1 : stage < 9 ? 2 : stage < 13 ? 3 : 4;
      const names = ["榛枝短弓", "琥珀猎弓", "芦木长弓", "蛛丝反曲弓", "赤岩战弓"];
      return {id,kind,name:names[tier],slot:"ranged",label:"远程武器",icon:"➶",stat:"攻击",amount:5+stage*3+Math.floor(index/2),color:colors[tier]};
    }
    const tier = stage < 3 ? 0 : stage < 6 ? 1 : stage < 9 ? 2 : stage < 13 ? 3 : 4;
    const slot = standardSlots[(stage + index) % standardSlots.length];
    const amounts = { weapon: 7 + stage * 3 + Math.floor(index/2), shield: 50 + stage * 2, charm: 18 + stage * 6 + index };
    const result = {
      id, name: slot.names[tier], slot: slot.key, label: slot.label,
      icon: slot.icon, stat: slot.stat, amount: amounts[slot.key], color: colors[tier],
    };
    if (slot.key === "weapon") {
      result.form=["dagger","spear","axe","sword","spear"][tier];
      return withElement(result,stage,index);
    }
    return result;
  }

  const sectionFor = data => data.slot === "charm" ? "shield" : data.slot ?? "potion";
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

  const Equipment = { starter, meleeForms, capacity, quiver, slots, compartments, elements, stimulant, section, contents, upgradeHint,
    ammoTypes,arrowNames,restoreAmmo,ammoCount,selectArrow,spendArrow,
    healing, maxCondition, durability, usable, wear, restoreCondition,
    item, restore, nearby, pickup, equip, unequip, drop, usePotion };
  if (typeof module !== "undefined") module.exports = Equipment;
  else window.InsectEquipment = Equipment;
})();
