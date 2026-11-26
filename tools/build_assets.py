# 사용: py tools/build_assets.py <원본폴더> <출력폴더>   (매핑은 design/asset-map.md와 동일)
import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from cutout import cutout
MAP = {"AaHFmkHA":"mascot_base","AaHFmkUY":"mascot_spring","AaHFmkhZ":"mascot_summer","AaHFmkvL":"mascot_autumn","AaHFmk89":"mascot_winter",
"AaHFmryK":"mascot_tier1","AaHFmr_3":"mascot_tier2","AaHFmsPO":"mascot_tier3","AaHFmsdm":"mascot_tier4","AaHFmsqN":"mascot_tier5",
"AaHFhN4q":"food_strawberry","AaHFig_F":"food_webfoot_octopus","AaHFlXrT":"food_dalrae","AaHFigu5":"food_bomdong","AaHFhOTB":"food_corn",
"AaHFihfG":"food_watermelon","AaHFihr9":"food_peach","AaHFlgB-":"food_eel","AaHFhOhr":"food_chestnut","AaHFhOFQ":"food_sweetpotato",
"AaHFip-c":"food_gizzard_shad","AaHFiqLf":"food_apple","AaHFiqY2":"food_oyster","AaHFiyy_":"food_yellowtail",
"AaHFizFz":"food_cockle","AaHFizZG":"food_gunsan_jjamppong","AaHFizntDW"[:8]:"food_jeonju_bibimbap","AaHFiz1Q":"food_chuncheon_dakgalbi",
"AaHG262P":"food_manila_clam","AaHG26om":"food_dureup","AaHG27DH":"food_sea_squirt","AaHG27gX":"food_chamoe","AaHG27tk":"food_potato",
"AaHG28UY":"food_grape","AaHG28_y":"food_hairtail","AaHG28ln":"food_prawn","AaHG28zK":"food_blue_crab","AaHG29PV":"food_hallabong",
"AaHG29db":"food_snow_crab","AaHG3jU8":"food_naengi","AaHG3jnU":"food_maesil"}
i, o = map(pathlib.Path, sys.argv[1:3]); o.mkdir(parents=True, exist_ok=True)
for f in sorted(i.glob("*.jpg")):
    n = MAP.get(f.name[:8])
    if n: cutout(f, o / f"{n}.png"); print("ok", n)
    else: print("skip(폐기)", f.name[:8])
