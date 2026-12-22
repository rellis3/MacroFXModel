import json,sys,os,re,pandas as pd,numpy as np,psutil
psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
A=sys.argv[1];F=A+"/fixed"
IDX={"SPX500","NQ","US30","US2000"};FX={"EURUSD","GBPUSD","USDJPY","AUDUSD","USDCAD","USDCHF"}
prev={};cor={};n={}
with open(F+"/strikes.jsonl","w") as w:
  for l in open("data/oi_strike_xs/strikes.jsonl"):
    r=json.loads(l);fk,d=r["fk"],r["date"];o={g["code"]:g["off"] for g in r["legs"]};p=prev.get(fk,{})
    c=0.
    if fk in IDX and ("2026-09-15"<=d<="2026-09-18" or (d in("2026-12-14","2026-12-15") and not(fk=="NQ" and d=="2026-12-14"))):
        u=sorted(set(round(x,4) for x in o.values()));c=-(u[1]-u[0]) if len(u)>1 else 0
    if fk in FX:
        if d in("2026-09-07","2026-12-07"):
            k=[z for z in o if z in p];cor[fk]=float(np.median([p[z]-o[z] for z in k])) if k else cor.get(fk,0)
        if "2026-09-07"<=d<="2026-09-13" or "2026-12-07"<=d<="2026-12-11": c=cor.get(fk,0)
        if d in("2026-09-12","2026-09-13"): c=0.
    if c: 
        for g in r["legs"]: g["off"]+=c
        if r["U"]: n.setdefault(fk,[]).append((d,round(c/r["U"],2)))
    if r["U"]: prev[fk]=o
    w.write(json.dumps(r)+"\n")
for k,v in n.items(): print("corrected",k,v)
T=pd.read_pickle(A+"/dte.pkl");T["use"]=np.where(T.true.notna(),T.true,T.new);mp={(a,b,c):int(u) for a,b,c,u in zip(T.fk,T.date,T.code,T.use)}
S="scripts/near-atm-oi-range/build.py";b0=open(S,encoding="utf8").read();b0=b0[:b0.rindex("main()")].replace('OUT = ROOT / "data" / "oi_papers"','OUT = Path(AA)')
from pathlib import Path
def bld(out,dtefix):
    os.makedirs(out,exist_ok=True);s=b0
    if dtefix: s=s.replace('a["dte"] = fix_dte(fk, d, a)','a["dte"] = [mp[(fk,d,c)] for c in a.code]')
    sys.argv=["b","own"];g={"__file__":os.path.abspath(S),"__name__":"x","mp":mp,"AA":out};exec(compile(s,S,"exec"),g);g["xs"].OUT=Path(F)
    import io,contextlib
    with contextlib.redirect_stdout(io.StringIO()): g["main"]()
bld(F+"/basis",False);bld(F+"/both",True)
import shutil
for q in("basis","both"):
    for h in("hist_pred","hist_exp"): shutil.copy(f"data/oi_papers/{h}.parquet",f"{F}/{q}/{h}.parquet")
for name,S2 in(("pin","scripts/expiry-cut-pin/score.py"),("near","scripts/near-atm-oi-range/score.py")):
    s=open(S2,encoding="utf8").read();s=s[:s.rindex("main()")].replace('D = ROOT / "data/oi_papers"','D = Path(DD)').replace('f = ROOT / "analysis/output','f = Path(DD) / "analysis/output').replace('(f / "results.json").write_text(j); print(j)','(f / "results.json").write_text(j)')
    s0=s
    if name=="pin": s=s.replace('T = pd.Timestamp(f"{d} {hh}", tz=NY)','T = pd.Timestamp(f"{d} {hh if not (d==\'2026-11-27\' and fk in IDX) else \'13:15\'}", tz=NY)')
    for lab,D,code in(("orig copy","data/oi_papers",s0),("basis fixed",F+"/basis",s0),("basis+dte",F+"/both",s)):
        if lab=="orig copy": 
            D=F+"/orig";os.makedirs(D,exist_ok=True)
            for h in("own_pred","own_exp","hist_pred","hist_exp"): shutil.copy(f"data/oi_papers/{h}.parquet",f"{D}/{h}.parquet")
        sys.argv=["s"];g={"__file__":os.path.abspath(S2),"__name__":"x","DD":D};exec(compile(code,S2,"exec"),g);g["main"]()
        R=json.load(open(next(Path(D).rglob(("expiry-cut-pin" if name=="pin" else "near-atm-oi-range")+"/results.json"))))
        for c in R["cells"]: print(name,lab,c["name"][:22],c["n"],[round(c[k],4) for k in("est","lo","hi","se","p_holm")],"halves" in c and np.round(c["halves"],3),c.get("own"),np.round(c.get("minus_placebo",[0]),4),c["verdict"])
