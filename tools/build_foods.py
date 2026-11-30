"""design/*.md(확정 명단) → app/data/foods.json. 실행: py tools/build_foods.py
원본은 md 표다. JSON을 손으로 고치지 말고 md를 고친 뒤 다시 만든다 (DATA.md 1-1, ADR-0003)."""
import io, json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
read = lambda p: io.open(ROOT / p, encoding="utf-8").read()

def rows(md):
    for line in md.splitlines():
        if line.startswith("|") and not line.startswith("|---"):
            yield [c.strip() for c in line.strip().strip("|").split("|")]

# 이름 → 그림 파일명(food_xxx). id는 food_ 뒤.
asset = {r[1].split(" (")[0]: r[2] for r in rows(read("design/asset-map.md")) if len(r) == 3 and r[2].startswith("food_")}
# 제철 코드
codes = {}
for r in rows(read("design/season-data.md")):
    if len(r) == 4 and re.fullmatch(r"[0-3]{12}", r[2]):
        codes[r[1]] = (r[0], r[2], r[3])
# 산지·소개
roster = {}
for r in rows(read("design/food-roster-v2.md")):
    if len(r) == 8 and r[1] in codes:
        roster[r[1]] = {"origins": r[5], "intro": r[6]}

SEASON = {"봄": "spring", "여름": "summer", "가을": "autumn", "겨울": "winter"}
FRUIT = {"딸기", "매실", "참외", "수박", "복숭아", "포도", "사과", "감", "밤", "귤", "한라봉"}
VEG = {"냉이", "달래", "두릅", "감자", "옥수수", "고구마", "봄동"}
FISH = {"장어", "전어", "갈치", "방어"}
# 마트·편의점에서 쉽게 사는 것 (첫 씰 추천 후보)
EASY = {"딸기", "귤", "사과", "감", "고구마", "감자", "수박", "옥수수", "참외", "포도", "복숭아", "봄동"}

def category(name):
    return "fruit" if name in FRUIT else "veg" if name in VEG else "fish" if name in FISH else "seafood"

foods = []
for name, (season, code, grade) in codes.items():
    fid = asset[name].removeprefix("food_")
    foods.append({
        "id": fid, "name": name, "aliases": [name], "type": "seasonal", "category": category(name),
        "seasonByMonth": [int(c) for c in code], "dogamSeason": SEASON[season],
        "originsText": roster[name]["origins"], "intro": roster[name]["intro"],
        "easyToBuy": name in EASY, "sourceGrade": grade, "image": asset[name],
    })
for name, region in [("군산 짬뽕", "전북 군산시"), ("전주 비빔밥", "전북 전주시"), ("춘천 닭갈비", "강원 춘천시")]:
    foods.append({
        "id": asset[name].removeprefix("food_"), "name": name, "aliases": [name], "type": "regional",
        "category": "regional", "seasonByMonth": [0] * 12, "dogamSeason": "region",
        "originsText": region, "intro": "", "easyToBuy": False, "sourceGrade": None, "image": asset[name],
    })

# 소개·고르는 법·보관·안전 문구 (design/food-content.json, 근거 미확인 초안 — design/food-content.md)
content = {c["name"]: c for c in json.loads(read("design/food-content.json"))}
for f in foods:
    c = content.get(f["name"])
    if c:
        f.update(intro=c["intro"], howToPick=c["howToPick"], howToStore=c["howToStore"], safetyNote=c["safetyNote"])
assert len(content) == 30 and all(f["name"] in content for f in foods if f["type"] == "seasonal")

# 자기 점검: 30종 + 지역 3종, id 중복 없음, 그림 파일 존재
assert len(foods) == 33, len(foods)
assert len({f["id"] for f in foods}) == 33
missing = [f["image"] for f in foods if not (ROOT / "assets/png" / f"{f['image']}.png").exists()]
assert not missing, missing

out = ROOT / "app/data/foods.json"
out.parent.mkdir(exist_ok=True)
out.write_text(json.dumps({"schemaVersion": 1, "foods": foods}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
print("ok", len(foods), "->", out.relative_to(ROOT))

# 앱용 그림: 원본(1264px, 장당 ~1MB)을 384px로 줄여 app/assets/foods/에 둔다 (타일 128dp @3x).
from PIL import Image
img_dir = ROOT / "app/assets/foods"
img_dir.mkdir(parents=True, exist_ok=True)
for f in foods:
    im = Image.open(ROOT / "assets/png" / f"{f['image']}.png")
    im.thumbnail((384, 384))
    im.save(img_dir / f"{f['id']}.png", optimize=True)
# F-ONB-02 환영 씰: 제철이 기본 그림
im = Image.open(ROOT / "assets/png/mascot_base.png"); im.thumbnail((384, 384)); im.save(img_dir / "welcome.png", optimize=True)
# 제철이 계절 그림 (홈 한마디·로그인)
ui_dir = ROOT / "app/assets/ui"
ui_dir.mkdir(parents=True, exist_ok=True)
for k in ["base", "spring", "summer", "autumn", "winter"]:
    im = Image.open(ROOT / f"assets/png/mascot_{k}.png"); im.thumbnail((384, 384)); im.save(ui_dir / f"mascot_{k}.png", optimize=True)
# 홀로그램 바탕 (DESIGN.md 2장 holo: 135도, 5색). 그라데이션 라이브러리(네이티브) 대신 이미지 한 장.
W = 256
stops = [(0, (0xFF, 0xD6, 0xE8)), (0.28, (0xFF, 0xF3, 0xB8)), (0.52, (0xC9, 0xF2, 0xD8)), (0.76, (0xCF, 0xE3, 0xFF)), (1, (0xE6, 0xD4, 0xFF))]
def at(t):
    for (a, ca), (b, cb) in zip(stops, stops[1:]):
        if t <= b:
            u = (t - a) / (b - a)
            return tuple(round(x + (y - x) * u) for x, y in zip(ca, cb))
    return stops[-1][1]
holo = Image.new("RGB", (W, W))
holo.putdata([at((x + y) / (2 * (W - 1))) for y in range(W) for x in range(W)])
holo.save(ui_dir / "holo.png", optimize=True)
# RN은 그림을 정적 require로만 묶을 수 있어서 대응표를 생성한다.
lines = ["// tools/build_foods.py가 생성. 손으로 고치지 않는다.", "export const foodImages: Record<string, number> = {"]
lines += [f'  {f["id"]}: require("../../assets/foods/{f["id"]}.png"),' for f in foods]
lines += ["};", ""]
(ROOT / "app/src/data/foodImages.ts").parent.mkdir(exist_ok=True)
(ROOT / "app/src/data/foodImages.ts").write_text("\n".join(lines), encoding="utf-8")
print("images", len(foods), "->", img_dir.relative_to(ROOT))
