# 1년 시뮬레이션: ① 월별 제철 이벤트 밀도 ② 사용자 유형별 XP·티어·씰 (현재 규칙)
# 데이터: design/season-data.md 의 월별 코드 (0 없음 / 1 곧 시작 / 2 절정 / 3 막바지)
import random
C = {"딸기":"122230000001","봄동":"223000000011","주꾸미":"012230000000","달래":"012300000000",
"옥수수":"000001223000","수박":"000012230000","복숭아":"000001223000","장어":"000001222300",
"감":"000000012230","밤":"000000012300","고구마":"000000012230","전어":"000000012230","사과":"000000112230",
"굴":"223000000012","귤":"230000000012","방어":"230000000012","꼬막":"223000000012"}
REGION = ["군산 짬뽕","전주 비빔밥","춘천 닭갈비"]
code = lambda f,m: int(C[f][m % 12])

print("① 월별 이벤트 (새로 열림 / 절정 시작 / 막바지 / 먹을 수 있는 수)")
for m in range(12):
    op=[f for f in C if code(f,m) and not code(f,m-1)]
    pk=[f for f in C if code(f,m)==2 and code(f,m-1)!=2]
    ls=[f for f in C if code(f,m)==3]
    av=[f for f in C if code(f,m)]
    print(f"{m+1:>2}월  열림 {len(op)} 절정 {len(pk)} 막바지 {len(ls)} 가능 {len(av)}  | 열림:{','.join(op) or '-'}  절정:{','.join(pk) or '-'}")

ROUTE = {"마트":5,"식당":10,"온라인":15,"방문":30}
TIERS = [(0,"철부지"),(100,"철든 사람"),(300,"제철 사냥꾼"),(700,"계절 포식자"),(1500,"진짜 제철이")]
tier = lambda x: [n for t,n in TIERS if x>=t][-1]
PERSONA = {  # 한 달 인증 횟수, 경로 확률
 "가벼운":  (1, {"마트":.7,"식당":.3}),
 "보통":    (3, {"마트":.45,"식당":.35,"온라인":.15,"방문":.05}),
 "열성":    (6, {"마트":.3,"식당":.35,"온라인":.2,"방문":.15}),
}
print("\n② 사용자 유형별 1년 (현재 규칙: 첫 씰 +10, 경로 첫 조합만 XP, 방문+절정 +10). 시드 고정, 200회 평균")
for name,(n,rp) in PERSONA.items():
    xp_m=[0]*12; seals=0; ups=[]
    for s in range(200):
        rnd=random.Random(s); got=set(); combos=set(); xp=0; last=tier(0)
        for m in range(12):
            for _ in range(n):
                av=[f for f in C if code(f,m)]+REGION
                new=[f for f in av if f not in got]
                f=rnd.choice(new if new and rnd.random()<.7 else av)
                r=rnd.choices(list(rp),list(rp.values()))[0]
                g=0
                if f not in got: got.add(f); g+=10
                if (f,r) not in combos: combos.add((f,r)); g+=ROUTE[r]+(10 if r=="방문" and f in C and code(f,m)==2 else 0)
                xp+=g
            xp_m[m]+=xp/200
            if s==0 and tier(xp)!=last: ups.append(f"{m+1}월 {tier(xp)}"); last=tier(xp)
        seals+=len(got)/200
    flat=sum(1 for m in range(1,12) if tier(xp_m[m])==tier(xp_m[m-1]))
    print(f"{name:<4} 월 {n}회 | 연말 XP {xp_m[-1]:.0f} → {tier(xp_m[-1])} | 씰 {seals:.1f}/20 | 티어 그대로인 달 {flat}/11 | 승급(예시): {', '.join(ups) or '없음'}")
