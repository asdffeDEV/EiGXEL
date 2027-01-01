"""สร้างไฟล์ภาพของเกมจากชุดภาพต้นทาง พร้อมเครดิต

รัน: python tools/art/build.py   (ต้องมี Pillow)
ไฟล์ต้นทางเก็บใน .art-cache/ ซึ่งไม่อยู่ใน git ผลลัพธ์อยู่ใน client/public/art/ และต้อง commit
"""
import csv, io, json, urllib.parse, urllib.request, zipfile
from pathlib import Path
from PIL import Image, ImageDraw, ImageEnhance, ImageOps

ROOT = Path(__file__).resolve().parents[2]
CACHE, OUT = ROOT / ".art-cache", ROOT / "client/public/art"
OGA = "https://opengameart.org/sites/default/files/"
ULPC_REPO = "https://github.com/LiberatedPixelCup/Universal-LPC-Spritesheet-Character-Generator"
ULPC = "https://raw.githubusercontent.com/LiberatedPixelCup/Universal-LPC-Spritesheet-Character-Generator/3afd902e64b7d4a6adba1e418459ac1857f8c6b6/"
LICENSES = {
    "OGA-BY 3.0": "https://static.opengameart.org/OGA-BY-3.0.txt",
    "CC0 1.0": "https://creativecommons.org/publicdomain/zero/1.0/",
    "CC-BY-SA 3.0": "https://creativecommons.org/licenses/by-sa/3.0/",
}
credits = []


def fetch(url):
    path = CACHE / urllib.parse.quote(url.split("://")[1], safe="")[-150:]
    if not path.exists():
        print("โหลด", url)
        request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(request, timeout=90) as response:
            data = response.read()
        CACHE.mkdir(exist_ok=True)
        path.write_bytes(data)
    return path.read_bytes()


def image(data):
    return Image.open(io.BytesIO(data)).convert("RGBA")


def save(img, name):
    if name.startswith("mistkeep") and "torch" not in name:
        img = ImageEnhance.Color(img).enhance(0.72)   # สีหม่นแบบ Dark Fantasy เท่าภาพเป้าหมายในแบบงานภาพ
    path = OUT / name
    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path, optimize=True)
    return name


def credit(files, pack, authors, url, license, changes):
    credits.append(dict(files=files, pack=pack, authors=authors, url=url, license=license,
                        licenseUrl=LICENSES[license], changes=changes))


# ---------- อัศวิน ----------
rows = {r[0].strip(): r for r in csv.reader(io.StringIO(fetch(ULPC + "CREDITS.csv").decode("utf-8")))}


POSES = {"walk": 0, "idle": 256, "slash": 512, "hurt": 768}


def ulpc(key, listed=None):
    """listed คือชื่อใน CREDITS.csv เมื่อไม่ตรงกับชื่อไฟล์"""
    if "OGA-BY 3.0" not in rows[listed or key][3]:
        raise SystemExit(f"{key} ไม่มีสัญญา OGA-BY 3.0")
    return image(fetch(ULPC + "spritesheets/" + key))


def ulpc_authors(keys):
    return sorted({a.strip() for key in keys for a in rows[key][2].split(",")} - {""}, key=str.lower)


def layer(part):
    """แผ่น 9x13 ช่อง: แถว 0-3 เดิน, 4-7 ยืน, 8-11 ฟัน, 12 ล้ม"""
    sheet = Image.new("RGBA", (576, 832))
    for name, y in POSES.items():
        sheet.alpha_composite(ulpc(f"{part}/{name}.png"), (0, y))
    return sheet


def knight(name, parts, finish=lambda sheet: sheet, changes="รวมชั้นภาพเป็นแผ่นเดียว"):
    sheet = Image.new("RGBA", (576, 832))
    for part in parts:
        sheet.alpha_composite(layer(part))
    credit([save(finish(sheet), f"knight/{name}.png")], "Universal LPC Spritesheet Character Generator: " + ", ".join(parts),
           ulpc_authors(f"{p}/{n}.png" for p in parts for n in POSES), ULPC_REPO, "OGA-BY 3.0", changes)


def grey(sheet):
    alpha = sheet.getchannel("A")
    value = ImageOps.autocontrast(sheet.convert("L"), mask=alpha.point(lambda a: 255 if a else 0))
    value = value.point(lambda v: 40 + v * 215 // 255)
    return Image.merge("RGBA", (value, value, value, alpha))


CAPE = "จัดเป็นแผ่นเดียว แปลงเป็นสีเทาและเพิ่มความต่างของแสง เกมย้อมสีตามผู้เล่น"
knight("body", ["body/bodies/male", "head/heads/human/male", "legs/armour/plate/male", "feet/armour/plate/male",
                "torso/armour/plate/male", "arms/armour/plate/male"])
knight("cape-back", ["cape/tattered/bg"], grey, CAPE)
knight("cape-front", ["cape/tattered/fg"], grey, CAPE)
for i, helmet in enumerate(["barbuta/male", "greathelm/male", "sugarloaf/male", "armet/adult"]):
    knight(f"helmet-{i}", ["hat/helmet/" + helmet])

# ดาบ: ท่าฟันใช้ช่อง 192 พิกเซล ตัวอยู่กลางช่อง ท่าเดินช่อง 64 พิกเซล แถว 4 คือล้ม
SWORD = "weapon/sword/longsword/"
sword_files = {"attack_slash/longsword.png": "attack_slash/slash_oversize.png", "attack_slash/behind/longsword.png": "attack_slash/behind/slash_oversize.png",
               "walk/longsword.png": "walk.png", "universal_behind/walk/longsword.png": "universal_behind/walk.png", "hurt/longsword.png": "hurt.png"}
slash_front, slash_back, walk_front, walk_back, fallen = (ulpc(SWORD + file, SWORD + listed) for file, listed in sword_files.items())
carried = Image.new("RGBA", (576, 320))
carried.alpha_composite(walk_front)
carried.alpha_composite(fallen, (0, 256))
credit([save(slash_front, "knight/sword-slash-front.png"), save(slash_back, "knight/sword-slash-back.png"),
        save(carried, "knight/sword-walk-front.png"), save(walk_back, "knight/sword-walk-back.png")],
       "Universal LPC Spritesheet Character Generator: weapon/sword/longsword", ulpc_authors(SWORD + listed for listed in sword_files.values()), ULPC_REPO, "OGA-BY 3.0", "รวมท่าเดินกับท่าล้ม")

# ---------- นักธนูและนักเวท ----------
# แผ่น 13x13 ช่อง แถวเดียวกับอัศวิน ท่าโจมตีกว้างกว่า: ยิงธนู 13 ภาพ แทงไม้เท้า 8 ภาพ
def tinted(img, color):
    if not color:
        return img
    alpha = img.getchannel("A")
    value = ImageOps.autocontrast(img.convert("L"), mask=alpha.point(lambda a: 255 if a else 0)).point(lambda v: 90 + v * 165 // 255)
    return Image.merge("RGBA", (*(value.point(lambda v, c=c: min(255, v * c * 14 // 2550)) for c in color), alpha))


def caster(job, attack, body):
    poses = {"walk": 0, "idle": 256, attack: 512, "hurt": 768}

    def stack(parts):
        sheet = Image.new("RGBA", (832, 832))
        for part, color in parts:
            one = Image.new("RGBA", (832, 832))
            for pose, y in poses.items():
                one.alpha_composite(ulpc(f"{part}/{pose}.png"), (0, y))
            sheet.alpha_composite(tinted(one, color))
        return sheet

    def add(name, parts, finish, changes):
        credit([save(finish(stack(parts)), f"{job}/{name}.png")], "Universal LPC Spritesheet Character Generator: " + ", ".join(p for p, _ in parts),
               ulpc_authors(f"{p}/{pose}.png" for p, _ in parts for pose in poses), ULPC_REPO, "OGA-BY 3.0", changes)

    add("body", body, lambda sheet: sheet, "รวมชั้นภาพเป็นแผ่นเดียวและย้อมสีเสื้อผ้า")
    add("cloak-back", [("cape/solid/bg", None)], grey, CAPE)
    add("cloak-front", [("cape/solid/fg", None), ("hat/cloth/hood/adult", None)], grey, CAPE)


SHIRT = "torso/clothes/longsleeve/longsleeve2/male"
caster("archer", "shoot", [("body/bodies/male", None), ("legs/pants/male", (74, 64, 50)), ("feet/boots/fold/male", (88, 62, 42)), (SHIRT, (104, 96, 72)),
                           ("torso/armour/leather/male", None), ("arms/bracers/male", (96, 68, 44)), ("head/heads/human/male", None)])
caster("mage", "thrust", [("body/bodies/male", None), ("legs/skirts/plain/male", (58, 54, 76)), ("feet/boots/fold/male", (60, 50, 60)), (SHIRT, (70, 66, 92)),
                          ("arms/hands/gloves/male", (150, 126, 80)), ("head/heads/human/male", None), ("beards/beard/medium", (190, 186, 178))])

BOW, STAFF, ARROW = "weapon/ranged/bow/normal/", "weapon/magic/gnarled/", "weapon/ranged/bow/arrow/shoot"
held = {}
for side, ground in (("back", "background"), ("front", "foreground")):
    held["archer", "walk", side] = (BOW + f"walk/{ground}/normal.png", BOW + f"walk/{ground}/walk_128.png")
    held["archer", "attack", side] = (BOW + f"universal/{ground}/shoot/normal.png", BOW + f"universal/{ground}/shoot.png")
    held["mage", "walk", side] = (STAFF + f"universal/{ground}/walk/gnarled.png", STAFF + f"universal/{ground}/walk.png")
    held["mage", "attack", side] = (STAFF + f"thrust/{ground}/gnarled.png", STAFF + f"thrust/{ground}/thrust_oversize.png")
for (job, pose, side), (file, listed) in held.items():
    sheet, used = ulpc(file, listed), [listed]
    if (job, pose, side) == ("archer", "attack", "front"):
        sheet.alpha_composite(ulpc(ARROW + "/arrow.png", ARROW + ".png"))
        used.append(ARROW + ".png")
    credit([save(sheet, f"{job}/weapon-{pose}-{side}.png")], "Universal LPC Spritesheet Character Generator: " + ", ".join(used),
           ulpc_authors(used), ULPC_REPO, "OGA-BY 3.0", "ไม่ได้ดัดแปลง" if len(used) == 1 else "รวมคันธนูกับลูกธนู")

# ถุงธนูอยู่หน้าสุด ไม่มีท่ายืน ใช้ภาพแรกของท่าเดิน
quiver = Image.new("RGBA", (832, 832))
QUIVER = {"walk": 0, "shoot": 512, "hurt": 768}
for pose, y in QUIVER.items():
    quiver.alpha_composite(ulpc(f"quiver/{pose}/quiver.png", f"quiver/{pose}.png"), (0, y))
for column in (0, 1):
    quiver.alpha_composite(quiver.crop((0, 0, 64, 256)), (column * 64, 256))
credit([save(quiver, "archer/quiver.png")], "Universal LPC Spritesheet Character Generator: quiver", ulpc_authors(f"quiver/{p}.png" for p in QUIVER), ULPC_REPO, "OGA-BY 3.0", "รวมท่าเป็นแผ่นเดียว")

# ---------- พ่อค้า ----------
# ยืนหันลงท่าเดียว: ช่องแรกของแถว 2 ในแผ่นท่ายืน
MERCHANT = ["cape/solid/bg", "body/bodies/male", "legs/pants/male", "feet/boots/fold/male", "torso/clothes/longsleeve/longsleeve2/male",
            "torso/aprons/overalls/male", "head/heads/human/male", "beards/beard/medium", "cape/solid/fg", "hat/cloth/hood/adult"]
TINTS = {"cape": (92, 58, 52), "legs": (70, 58, 50), "feet": (84, 62, 44), "torso/clothes": (150, 128, 96), "torso/aprons": (110, 78, 46), "beards": (150, 140, 128), "hat": (92, 58, 52)}
merchant = Image.new("RGBA", (64, 64))
for part in MERCHANT:
    cell = ulpc(f"{part}/idle.png").crop((0, 128, 64, 192))
    tint = next((color for key, color in TINTS.items() if part.startswith(key)), None)
    if tint:
        value = ImageOps.autocontrast(cell.convert("L"), mask=cell.getchannel("A").point(lambda a: 255 if a else 0)).point(lambda v: 90 + v * 165 // 255)
        cell = Image.merge("RGBA", (*(value.point(lambda v, c=c: min(255, v * c * 14 // 2550)) for c in tint), cell.getchannel("A")))
    merchant.alpha_composite(cell)
credit([save(merchant, "merchant/merchant.png")], "Universal LPC Spritesheet Character Generator: " + ", ".join(MERCHANT),
       ulpc_authors(f"{p}/idle.png" for p in MERCHANT), ULPC_REPO, "OGA-BY 3.0", "รวมชั้นภาพ ตัดเฉพาะท่ายืนหันลง และย้อมสีเสื้อผ้า")

# ---------- ของสวมใส่ ----------
CRAWL_REPO = "https://github.com/crawl/tiles"
CRAWL = "https://raw.githubusercontent.com/crawl/tiles/a6ea1655db5c044829d9eea19a232fa6fcac87b0/"
ICONS = {"dagger": "weapon/short_sword1", "falchion": "weapon/falchion1", "longsword": "weapon/long_sword1", "greatsword": "weapon/greatsword1",
         "leather": "armour/leather_armour1", "ring-mail": "armour/ring_mail1", "scale-mail": "armour/scale_mail1", "plate": "armour/plate1",
         "ruby-ring": "ring/ruby", "blue-amulet": "amulet/celtic_blue", "legend-weapon": "weapon/scimitar1", "legend-armor": "armour/gold_dragon_armour",
         "legend-trinket": "amulet/face1_gold", "potion": "potion/ruby", "coins": "gold/10",
         "shortbow": "weapon/ranged/shortbow1", "war-bow": "weapon/ranged/shortbow2", "longbow": "weapon/ranged/longbow1", "great-bow": "weapon/ranged/longbow2",
         "legend-bow": "weapon/artefact/urand_storm_bow", "hook-staff": "staff/staff00", "ember-staff": "staff/staff03", "bone-staff": "staff/staff06",
         "sun-staff": "staff/staff08", "legend-staff": "weapon/artefact/spwpn_staff_of_olgreb"}
unclear = fetch(CRAWL + "TILES_UNDER_UNKNOWN_LICENSE.md").decode("utf-8")
unclear = {line.strip(" -\t\r").split("/")[-1] for line in unclear.splitlines() if line.strip().endswith(".png")}
files = []
for name, source in ICONS.items():
    if source.split("/")[-1] + ".png" in unclear:
        raise SystemExit(f"{source} อยู่ในรายชื่อที่สัญญาไม่ชัด")
    files.append(save(image(fetch(CRAWL + f"releases/Nov-2015/item/{source}.png")), f"items/{name}.png"))
credit(files, "Dungeon Crawl Stone Soup tiles",
       ["abrahamwl", "Adam Borowski", "Brendan Hickey", "CanOfWorms", "Charles Otto", "Chris Hamons", "coolio", "Curio", "David Lawrence Ramsey", "David Ploog", "Denzi",
        "dshaligram", "Eino Keskitalo", "Enne Walker", "gammafunk", "Grunt", "Ixtli", "Jesse Luehrs", "Jinhlk", "Johanna Ploog", "Jude Brown", "LoginError", "minmay",
        "Mitsuhiro Itakura", "n78291", "Neil Moore", "ontoclasm", "Poor_Yurik", "Porkchop", "Purge", "Raphael Langella", "Robert Vollmert", "rsaarelm", "Stefan O'Rear",
        "Totaku", "zebez"], CRAWL_REPO, "CC0 1.0", "ไม่ได้ดัดแปลง")

# ---------- มอนสเตอร์ ----------
# ทุกแผ่นช่องละ 64 พิกเซล 8 คอลัมน์ แถว 0-3 เดิน, 4-7 โจมตี, 8-11 ตาย (ขึ้น ซ้าย ลง ขวา) เท้าอยู่แถว 61
def creature(name, rows_of_boxes, source, foot_and_shift):
    sheet = Image.new("RGBA", (512, 64 * len(rows_of_boxes)))
    for row, boxes in enumerate(rows_of_boxes):
        dx, dy = foot_and_shift(row)
        for column, (x, y, w, h) in enumerate(boxes):
            cell = Image.new("RGBA", (64, 64))
            cell.paste(source.crop((x, y, x + w, y + h)), (32 - w // 2 + dx, 64 - h + dy))
            sheet.paste(cell, (column * 64, row * 64))
    return save(sheet, name)


def strip(x, y, w, h, columns):
    return [(x + c * w, y, w, h) for c in columns]


wolf = image(fetch(OGA + "wolfsheet4_0.png"))
# คอลัมน์ 0 ของแถวเดินคือท่ายืน ที่เหลือคือวิ่ง
wolf_rows = [
    strip(160, 256, 32, 64, [0]) + strip(160, 192, 32, 64, range(5)),
    strip(320, 288, 64, 32, [0]) + strip(320, 320, 64, 32, range(5)),
    strip(0, 256, 32, 64, [0]) + strip(0, 192, 32, 64, range(5)),
    strip(320, 96, 64, 32, [0]) + strip(320, 128, 64, 32, range(5)),
    strip(160, 256, 32, 64, range(5)), strip(320, 352, 64, 32, range(5)), strip(0, 256, 32, 64, range(5)), strip(320, 160, 64, 32, range(5)),
    strip(160, 64, 32, 64, range(4)), strip(320, 192, 64, 32, range(4)), strip(0, 64, 32, 64, range(4)), strip(320, 0, 64, 32, range(4)),
]
credit([creature("monsters/wolf.png", wolf_rows, wolf, lambda row: (0, 0 if row % 4 == 0 else -2))], "LPC Wolf Animation",
       ["Stephen Challener (Redshrike)", "William.Thompsonj"], "https://opengameart.org/content/lpc-wolf-animation", "OGA-BY 3.0", "จัดช่องภาพใหม่")

goblin = image(fetch(OGA + "goblinsword_0.png"))
GOBLIN_ROWS = [128, 192, 0, 64]
goblin_rows = [strip(0, y, 64, 64, range(8)) for y in GOBLIN_ROWS] \
    + [strip(-8 if y == 192 else 8 if y == 64 else 0, y, 64, 64, range(8, 11)) for y in GOBLIN_ROWS] + [strip(0, 256, 64, 64, range(1, 5))] * 4
GOBLIN_SHIFT = [(0, -1), (-6, 4), (0, 6), (6, 5), (0, -1), (-14, 4), (0, 6), (2, 5)] + [(0, 0)] * 4
credit([creature("monsters/goblin.png", goblin_rows, goblin, lambda row: GOBLIN_SHIFT[row])], "LPC Goblin",
       ["Stephen Challener (Redshrike)", "William.Thompsonj"], "https://opengameart.org/content/lpc-goblin", "OGA-BY 3.0", "จัดช่องภาพใหม่")

slime = image(zipfile.ZipFile(io.BytesIO(fetch(OGA + "lpc-monsters.zip"))).read("lpc-monsters/slime.png"))
slime_rows = [strip(0, r * 64, 64, 64, range(4 if r % 2 else 3)) for r in range(4)] \
    + [strip(0, r * 64, 64, 64, range(4, 8) if r % 2 else range(3, 6)) for r in range(4)]
credit([creature("monsters-sa/slime.png", slime_rows, slime, lambda row: (0, 15))], "LPC Monsters", ["Charles Sanchez (CharlesGabriel)", "bagzie", "bluecarrot16"],
       "https://opengameart.org/content/lpc-monsters", "CC-BY-SA 3.0", "จัดช่องภาพใหม่")

# ---------- ฉาก: OGA-BY ----------
base = zipfile.ZipFile(io.BytesIO(fetch(OGA + "lpc_base_assets.zip")))
tiles = lambda name: image(base.read(f"LPC Base Assets/tiles/{name}.png"))
top, trunk = tiles("treetop"), tiles("trunk")
pine = Image.new("RGBA", (192, 144))
for x, box in ((0, (0, 96, 96, 224)), (96, (96, 112, 192, 224))):
    pine.alpha_composite(trunk.crop((0, 0, 96, 96)), (x, 48))
    pine.alpha_composite(top.crop(box), (x, 0))
BASE_URL = "https://opengameart.org/content/liberated-pixel-cup-lpc-base-assets-sprites-map-tiles"
credit([save(tiles("grass"), "mistkeep/grass.png"), save(tiles("dirt2"), "mistkeep/dirt.png"),
        save(tiles("watergrass"), "mistkeep/water.png"), save(pine, "mistkeep/pine.png"),
        save(tiles("barrel").crop((32, 0, 64, 64)), "mistkeep/barrel.png")],
       "LPC Base Assets", ["Lanea Zimmerman (Sharm)"], BASE_URL, "OGA-BY 3.0", "ตัด รวมลำต้นกับยอดไม้ และลดความสดของสี")

# ---------- ฉาก: CC-BY-SA ----------
SA = "CC-BY-SA 3.0"
HUGH = ["Daniel Armstrong (HughSpectrum)"]
CASTLE_AUTHORS = ["bluecarrot16", "Hyptosis", "Zabin", "Daniel Cook", "Evert", "Xenodora", "Lanea Zimmerman (Sharm)",
                  "theidiotmachine", *HUGH]
credit([save(tiles("castlefloors_outside").crop((32, 96, 96, 160)), "mistkeep-sa/floor.png")],
       "LPC Base Assets (castle floors)", HUGH, BASE_URL, SA, "ตัดเฉพาะส่วนที่ใช้ และลดความสดของสี")
credit([save(tiles("castle_lightsources").crop((64, 0, 96, 64)), "mistkeep-sa/torch.png")],
       "LPC Base Assets (castle lights)", HUGH, BASE_URL, SA, "ตัดเฉพาะส่วนที่ใช้")

GRASS = (47, 129, 54, 255)
demo = image(fetch(OGA + "castle-demo-dark.png"))
extras = image(fetch(OGA + "castle-extras_0.png"))
castle8 = image(fetch(OGA + "castle8dark.png"))
spire = {"dark": extras.crop((96, 256, 192, 512)), "red": extras.crop((192, 256, 288, 512))}
for cone in spire.values():                                   # เศษของกรวยเล็กที่อยู่มุมบน
    for box in ((0, 0, 35, 33), (61, 0, 96, 33)):
        ImageDraw.Draw(cone).rectangle(box, fill=(0, 0, 0, 0))


def keyed(img):
    pixels = img.load()
    for y in range(img.height):
        for x in range(img.width):
            if pixels[x, y] == GRASS:
                pixels[x, y] = (0, 0, 0, 0)
    return img


# จุด (0, 0) ของ keep ตรงกับ (240, 1440) ในภาพตัวอย่างของชุด
keep = keyed(demo.crop((240, 1440, 760, 1908)))
erase = ImageDraw.Draw(keep)
erase.rectangle((0, 0, 520, 148), fill=(0, 0, 0, 0))          # กำแพงด้านหลังและยอดแหลม
for x in (69, 357):
    erase.rectangle((x - 2, 149, x + 97, 203), fill=(0, 0, 0, 0))
castle = Image.new("RGBA", (448, 500))
castle.alpha_composite(keep.crop((37, 0, 485, 468)), (0, 32))
for box in ((129, 486, 191, 500), (256, 486, 319, 500)):      # พื้นดินข้างบันได
    ImageDraw.Draw(castle).rectangle(box, fill=(0, 0, 0, 0))
turret = castle.crop((32, 236, 128, 500))
turret.putdata([(42, 38, 52, a) if red > green * 1.4 else (red, green, blue, a) for red, green, blue, a in turret.get_flattened_data()])
for x in (69, 357):
    castle.alpha_composite(spire["red"], (x - 37, 32 + 240 - 256))

tower = Image.new("RGBA", (96, 500))
tower.alpha_composite(turret, (0, 236))
tower.alpha_composite(spire["dark"], (0, 32 + 240 - 256))
tower.alpha_composite(castle8.crop((352, 512, 416, 576)), (16, 422))
save(tower, "mistkeep-sa/tower.png")


def warm(img):
    """กระจกสีฟ้าซีดเป็นแสงไฟ"""
    pixels = img.load()
    for y in range(img.height):
        for x in range(img.width):
            r, g, b, a = pixels[x, y]
            if a and b > 170 and g > 170:
                pixels[x, y] = (255, 190 + (g - 200) // 3, 96, a)
    return img


warm(castle)
save(castle, "mistkeep-sa/castle.png")
house = Image.new("RGBA", (160, 160))
wall = castle8.crop((8, 104, 72, 184))
for x in (0, 64, 128):
    house.alpha_composite(wall.crop((0, 0, min(64, 160 - x), 80)), (x, 80))
slate = tiles("house").crop((98, 130, 190, 190))
for x in (0, 92):
    for y in (4, 64):
        house.alpha_composite(slate.crop((0, 0, min(92, 160 - x), 60 if y == 4 else 24)), (x, y))
shade = ImageDraw.Draw(house)
shade.rectangle((0, 0, 159, 5), fill=(38, 34, 46, 255))
shade.rectangle((0, 86, 159, 91), fill=(28, 24, 34, 255))
house.alpha_composite(castle8.crop((352, 512, 416, 576)), (48, 96))
window = warm(castle8.crop((928, 496, 960, 576))).resize((24, 48), Image.NEAREST)
for x in (14, 122):
    house.alpha_composite(window, (x, 100))
save(house, "mistkeep-sa/house.png")
# ซุ้มประตูเมือง: กำแพงอิฐ เชิงเทินด้านบน และบานประตูใหญ่
gate = Image.new("RGBA", (192, 112))
for x in (0, 64, 128):
    gate.alpha_composite(wall, (x, 32))
merlons = castle8.crop((840, 136, 920, 160))
for x in (0, 80, 160):
    gate.alpha_composite(merlons.crop((0, 0, min(80, 192 - x), 24)), (x, 10))
gate.alpha_composite(castle8.crop((352, 512, 416, 576)), (64, 48))
save(gate, "mistkeep-sa/gate.png")
credit(["mistkeep-sa/castle.png", "mistkeep-sa/tower.png", "mistkeep-sa/house.png", "mistkeep-sa/gate.png"], "LPC Castle Mega-Pack", CASTLE_AUTHORS,
       "https://opengameart.org/content/lpc-castle-mega-pack", SA, "ตัด ประกอบ เปลี่ยนสีหน้าต่าง ลดความสดของสี และใช้หลังคาจาก LPC Base Assets")

markers = image(zipfile.ZipFile(io.BytesIO(fetch(OGA + "lpc_grave_markers_rework-1.3.zip")))
                .read("PNG/32x32/grave_markers-shadow.png"))
graves = Image.new("RGBA", (192, 64))
for i, box in enumerate([(64, 0, 96, 32), (64, 32, 96, 64), (96, 32, 128, 64), (128, 64, 160, 128), (128, 128, 160, 192), (192, 128, 224, 192)]):
    cell = markers.crop(box)
    graves.alpha_composite(cell, (i * 32, 64 - cell.height))
credit([save(graves, "mistkeep-sa/graves.png")], "LPC Grave Markers Rework",
       ["Barbara Rivera", "Casper Nilsson", "Carlo Enrico Victoria (Nemisys)", "Tuomo Untinen (Reemax)", "ak-blanc", "Johann C", "Jordan Irwin (AntumDeluge)"],
       "https://opengameart.org/content/lpc-grave-markers-remix", SA, "ตัดเฉพาะแบบที่ใช้ และลดความสดของสี")
# แท่นตื่นพลัง หินสีทรายลดสีให้เป็นหินเทา
altar = ImageEnhance.Color(image(fetch(OGA + "pedestal_0.png"))).enhance(0.2)
credit([save(image(fetch(OGA + "fountain264x64.png")), "mistkeep-sa/fountain.png"), save(altar, "mistkeep-sa/altar.png")], "Statues & Fountains Collection",
       ["Casper Nilsson", "Daniel Cook", "Rayane Félix (RayaneFLX)", "Wolthera van Hövell tot Westerflier (TheraHedwig)", "Hyptosis", "mold",
        "Zachariah Husiar (Zabin)", "Clint Bellanger"],
       "https://opengameart.org/content/statues-fountains-collection", SA, "ลดความสดของสี")

smithy = image(zipfile.ZipFile(io.BytesIO(fetch(OGA + "lpc-blacksmith.zip"))).read("lpc-blacksmith/blacksmith-smelter.png"))
forge = Image.new("RGBA", (192, 128))
for i in range(3):
    forge.alpha_composite(smithy.crop((64 * (i + 1), 0, 64 * (i + 2), 128)), (64 * i, 0))
credit([save(smithy.crop((320, 416, 384, 448)), "mistkeep/anvil.png"), save(forge, "mistkeep/forge.png")], "[LPC] Blacksmith", ["bluecarrot16"],
       "https://opengameart.org/content/lpc-blacksmith", "OGA-BY 3.0", "ตัดเฉพาะทั่งกับเตา และลดความสดของสี")

# login.png คือภาพถ่ายฉากปราสาทในเกม ถ่ายใหม่เมื่อฉากเปลี่ยน
scene = [c for c in credits if c["files"][0].startswith("mistkeep")]
credit(["login.png"], "ภาพหน้าล็อกอิน: " + ", ".join(c["pack"] for c in scene),
       sorted({a for c in scene for a in c["authors"]}, key=str.lower), BASE_URL, SA, "ประกอบเป็นฉากและใส่แสง")
(OUT / "credits.json").write_text(json.dumps(credits, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
print(len(credits), "เครดิต")
