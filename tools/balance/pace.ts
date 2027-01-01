/**
 * จำลองผู้เล่นคนเดียวเก็บเลเวล 1-10 บนระบบต่อสู้และของจริง แบบเร่งเวลา ใช้ดูผลของการปรับตัวเลข
 * รัน: npx tsx tools/balance/pace.ts [seed]
 * บอทไม่พักคุยและไม่หลงทาง คนจริงจึงช้ากว่านี้
 */
import { type Item, type MonsterKind, type Stats, TICK_RATE, buyPrice, ZONES, distance, shopStock } from "@mmo/shared";
import { Bag } from "../../server/src/characters/Bag.ts";
import { FieldCombat } from "../../server/src/combat/FieldCombat.ts";
import { Fighter } from "../../server/src/combat/Fighter.ts";

const FIELD = ZONES.field;
const TICK = 1000 / TICK_RATE;
const seed = Number(process.argv[2] ?? 1);
const TOWN_TRIP_MS = 60_000;
const DEATH_MS = 25_000;
const LIMIT_MS = 6 * 3_600_000;
const hunt = (level: number): MonsterKind => (level <= 3 ? "slime" : level <= 6 ? "wolf" : "goblin");

let state = seed * 7919;
const random = () => {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
};
const WEIGHT: Partial<Record<keyof Stats, number>> = { atk: 4, hp: 0.4, def: 2, critChance: 50, critDamage: 5, dodge: 100, lifesteal: 200, penetration: 20, attackSpeed: 100, haste: 20, hpRegen: 2000 };
const score = ({ stats }: Pick<Item, "stats">) => Object.entries(stats).reduce((sum, [stat, value]) => sum + value * (WEIGHT[stat as keyof Stats] ?? 0), 0);

let ids = 0;
const bag = new Bag({ gold: 0, potions: 3, items: [] }, () => `s${++ids}`);
const start = { x: FIELD.spawn.x, y: FIELD.spawn.y };
const me = new Fighter({ id: "me", accountId: "me", ...start, level: 1, xp: 0, hp: null, mana: null }, bag);
const combat = new FieldCombat(FIELD, { random });
const wornScore = (slot: string) => { const item = bag.items.find((i) => i.on && i.slot === slot); return item ? score(item) : 0; };

function wearBest(): void {
  for (const item of bag.items) if (!item.on && score(item) > wornScore(item.slot)) bag.equip(item.id, "sword");
  me.refreshStats();
}
/** กลับเมืองเมื่อซื้อของที่ดีกว่าได้ ยาหมดและมีเงิน หรือกระเป๋าใกล้เต็ม */
function shopTrip(): number {
  const upgrade = () => shopStock(me.level, "sword").find((s) => score(s) > wornScore(s.slot) * 1.05 && bag.gold >= buyPrice(s.level));
  if (!upgrade() && !(bag.potions === 0 && bag.gold >= 150) && bag.items.length < 24) return 0;
  for (const item of bag.items) if (!item.on) bag.sell(item.id);
  for (let stock = upgrade(); stock; stock = upgrade()) { bag.buyItem(stock.slot, me.level, "sword"); wearBest(); }
  while (bag.potions < 10 && bag.gold >= 30) bag.buyPotions(1);
  Object.assign(me, { ...start, hp: me.stats.hp });
  return TOWN_TRIP_MS;
}

const began = 1_000_000;
let now = began, mark = began, level = 1, kills = 0, before = 0, deaths = 0, trips = 0, detour = 0, side = 1, resting = false, lastKill = began, jams = 0;
const rows: string[] = [];
while (me.level < 10 && now - began < LIMIT_MS) {
  now += TICK;
  let target: { x: number; y: number } | undefined, best = Infinity;
  for (const m of combat.monsters.values()) {
    const away = distance(m, me);
    if ((m.kind === hunt(me.level) || away < 40) && away < best) [target, best] = [m, away];
  }
  if (me.hp < me.stats.hp * 0.4) me.drinkPotion(now);
  if (me.hp < me.stats.hp * 0.3 && best > 60) resting = true;
  if (me.hp > me.stats.hp * 0.8) resting = false;
  me.attacking = best < 32;
  if (target) me.angle = Math.atan2(target.y - me.y, target.x - me.x);
  if (me.attacking && me.mana > 40) me.castSkill(1, me.angle, now);
  if (me.attacking && me.hp < me.stats.hp * 0.6) me.castSkill(3, 0, now);
  if (target && best > 16 && !resting) {
    let [dx, dy] = [target.x - me.x, target.y - me.y];
    if (detour > 0) { [dx, dy] = [-dy * side, dx * side]; detour--; }
    const from = { x: me.x, y: me.y };
    const axis = (d: number) => (d > 4 ? 1 : d < -4 ? -1 : 0);
    me.step(FIELD, { dx: axis(dx), dy: axis(dy) }, now);
    if (distance(from, me) < 0.5 && detour === 0) { detour = 12 + Math.floor(random() * 25); side = random() < 0.5 ? 1 : -1; }
  }
  for (const event of combat.tick(now, [me])) if (event.t === "die" && event.id !== "me") { kills++; lastKill = now; }
  // บอทเดินติดสิ่งกีดขวาง ไม่ใช่ปัญหาสมดุล ให้เริ่มเดินใหม่โดยเสียเวลาเท่าคนเดินอ้อม
  if (now - lastKill > 30_000 && !resting) { jams++; lastKill = now; Object.assign(me, start); }
  if (me.loot.splice(0).some((loot) => loot.item)) wearBest();
  if (me.dead) {
    deaths++;
    bag.loseOnDeath();
    now += DEATH_MS;
    Object.assign(me, { dead: false, ...start, hp: me.stats.hp });
  } else if (best > 60) {
    const spent = shopTrip();
    if (spent > 0) { trips++; now += spent; }
  }
  if (me.level !== level) {
    const minutes = (now - mark) / 60_000;
    rows.push(`${level}: ${minutes.toFixed(0)} น. ${((kills - before) / minutes).toFixed(0)}/น.`);
    [level, mark, before] = [me.level, now, kills];
  }
}
console.log(`seed ${seed}: เลเวล ${me.level} ใน ${((now - began) / 60_000).toFixed(0)} นาที ตาย ${deaths} กลับเมือง ${trips} เดินติด ${jams} ฆ่า ${kills} ทอง ${bag.gold} | ${rows.join(" | ")}`);
console.log("  ใส่อยู่:", bag.items.filter((i) => i.on).map((i) => `${i.slot} Lv.${i.level} ${i.rarity}`).join(", "));
