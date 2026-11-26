# 사용: py tools/cutout.py <입력폴더> <출력폴더>
# 크림 배경(#fcf5ea)을 모서리부터 flood fill로 지워 투명 PNG로 저장한다. 바닥 그림자 타원은 유지(반투명).
import sys, pathlib
from PIL import Image, ImageDraw
import numpy as np

BG = np.array([0xfc, 0xf5, 0xea])
TOL = 3  # 배경 허용 오차(채널 합 TOL*3). 크림색 몸통(장어 덮밥·달래)이 지워지지 않게 작게

def cutout(src, dst):
    im = Image.open(src).convert("RGB")
    a = np.asarray(im).astype(int)
    near = (np.abs(a - BG).sum(axis=2) <= TOL * 3)
    # 가장자리와 이어진 배경만 제거 (캐릭터 내부 크림색은 보존)
    from scipy.ndimage import label
    lab, _ = label(near)
    edge = set(lab[0]) | set(lab[-1]) | set(lab[:, 0]) | set(lab[:, -1])
    edge.discard(0)
    bg = np.isin(lab, list(edge))
    fg = ~bg
    # 배경 얼룩(JPEG 노이즈)으로 남은 작은 조각 제거: 전체의 0.3% 미만 덩어리
    flab, n = label(fg)
    sizes = np.bincount(flab.ravel())
    small = np.isin(flab, [i for i in range(1, n + 1) if sizes[i] < fg.size * 0.003])
    alpha = np.where(fg & ~small, 255, 0).astype(np.uint8)
    out = Image.fromarray(np.dstack([a.astype(np.uint8), alpha]), "RGBA")
    out.save(dst)

if __name__ == "__main__":
    i, o = map(pathlib.Path, sys.argv[1:3])
    o.mkdir(parents=True, exist_ok=True)
    for f in sorted(i.glob("*")):
        if f.suffix.lower() in (".jpg", ".jpeg", ".png"):
            cutout(f, o / (f.stem + ".png")); print("ok", f.name)
