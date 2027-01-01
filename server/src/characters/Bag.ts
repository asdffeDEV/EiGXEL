import {
  BAG_SIZE, DEATH_GOLD_LOSS, type Item, type ItemSlot, type Job, MAX_POTIONS, POTION, buyPrice, canFeed, canWear, isJunk, isPrecious, needsMaterial, sellPrice, shopStock, upgradeChance, upgradePrice,
} from "@mmo/shared";

const MAX_GOLD = 2_000_000_000;

/** ของ ทอง และยาของผู้เล่นหนึ่งคน คำสั่งที่ทำไม่ได้คืน false และไม่เปลี่ยนอะไรเลย */
export class Bag {
  private coins: number;
  private bottles: number;
  /** ไม่แก้ในที่ ตัวเซฟจึงรู้จากการเปลี่ยนอาร์เรย์ */
  private list: readonly Item[];

  constructor({ gold, potions, items }: { gold: number; potions: number; items: readonly Item[] }, private readonly newId: () => string) {
    [this.coins, this.bottles, this.list] = [gold, potions, items];
  }

  get gold(): number { return this.coins; }
  get potions(): number { return this.bottles; }
  get items(): readonly Item[] { return this.list; }

  earn(gold: number): void { this.coins = Math.min(MAX_GOLD, this.coins + gold); }

  /** คืนทองที่เสีย */
  loseOnDeath(): number {
    const lost = Math.floor(this.coins * DEATH_GOLD_LOSS);
    this.coins -= lost;
    return lost;
  }

  /** กระเป๋าเต็มจะขายหนึ่งชิ้นให้เอง: ชิ้นใหม่ หรือชิ้นธรรมดา/ดีที่ถูกที่สุดเมื่อชิ้นใหม่หายากกว่านั้น */
  add(item: Item): { sold?: Item } {
    if (!this.isFull) {
      this.list = [...this.list, item];
      return { sold: undefined };
    }
    const plain = (i: Item) => !isPrecious(i);
    const cheapest = plain(item) ? undefined : this.list.filter((i) => !i.on && plain(i)).reduce<Item | undefined>((a, b) => (a && sellPrice(a) <= sellPrice(b) ? a : b), undefined);
    if (cheapest) this.list = [...this.list.filter((i) => i !== cheapest), item];
    const sold = cheapest ?? item;
    this.earn(sellPrice(sold));
    return { sold };
  }

  /** ใส่แทนชิ้นเดิมในช่องเดียวกัน จึงทำได้แม้กระเป๋าเต็ม */
  equip(id: string, job: Job): boolean {
    const item = this.loose(id);
    if (!item || !canWear(item, job)) return false;
    this.list = this.list.map((i) => (i === item ? { ...i, on: true } : i.on && i.slot === item.slot ? { ...i, on: false } : i));
    return true;
  }

  unequip(id: string): boolean {
    if (this.isFull || !this.list.some((i) => i.id === id && i.on)) return false;
    this.list = this.list.map((i) => (i.id === id ? { ...i, on: false } : i));
    return true;
  }

  /** ถอดชิ้นที่อาชีพนี้ใส่ไม่ได้ กระเป๋าเต็มก็เก็บเกินไว้ ของต้องไม่หาย */
  takeOffUnfit(job: Job): void {
    const unfit = (i: Item) => i.on && !canWear(i, job);
    if (this.list.some(unfit)) this.list = this.list.map((i) => (unfit(i) ? { ...i, on: false } : i));
  }

  sell(id: string): boolean {
    const item = this.loose(id);
    if (!item) return false;
    this.list = this.list.filter((i) => i !== item);
    this.earn(sellPrice(item));
    return true;
  }

  /** undefined = ทำไม่ได้ to ต้องเป็นขั้นถัดไปพอดี พลาดก็เสียทองและของที่ใช้ */
  upgrade(id: string, to: number, materialId: string | undefined, random: () => number): "up" | "fail" | undefined {
    const item = this.list.find((i) => i.id === id);
    if (!item || to !== (item.plus ?? 0) + 1) return undefined;
    const material = needsMaterial(to) ? this.list.find((i) => i.id === materialId && canFeed(item, i)) : undefined;
    if ((needsMaterial(to) && !material) || !this.pay(upgradePrice(item.level, to))) return undefined;
    const { fails = 0, ...rest } = item;
    const ok = random() < upgradeChance(to, fails);
    const next: Item = ok ? { ...rest, plus: to } : { ...item, fails: fails + 1 };
    this.list = this.list.flatMap((i) => (i === item ? [next] : i === material ? [] : [i]));
    return ok ? "up" : "fail";
  }

  /** ขายของธรรมดาที่ไม่ได้ใส่ทั้งหมด คืนทองที่ได้ */
  sellCommon(): number {
    const sold = this.list.filter(isJunk);
    if (sold.length === 0) return 0;
    const total = sold.reduce((sum, i) => sum + sellPrice(i), 0);
    this.list = this.list.filter((i) => !sold.includes(i));
    this.earn(total);
    return total;
  }

  buyItem(slot: ItemSlot, playerLevel: number, job: Job): boolean {
    const stock = shopStock(playerLevel, job).find((i) => i.slot === slot);
    if (!stock || this.isFull || !this.pay(buyPrice(stock.level))) return false;
    this.list = [...this.list, { ...stock, id: this.newId(), on: false }];
    return true;
  }

  buyPotions(count: number): boolean {
    if (this.bottles + count > MAX_POTIONS || !this.pay(POTION.price * count)) return false;
    this.bottles += count;
    return true;
  }

  takePotion(): boolean {
    if (this.bottles === 0) return false;
    this.bottles--;
    return true;
  }

  private get isFull(): boolean { return this.list.filter((i) => !i.on).length >= BAG_SIZE; }
  private loose(id: string): Item | undefined { return this.list.find((i) => i.id === id && !i.on); }
  private pay(price: number): boolean {
    if (this.coins < price) return false;
    this.coins -= price;
    return true;
  }
}
