import json,re,sys,types,pandas as pd,numpy as np,psutil
psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
src=open("scripts/near-atm-oi-range/build.py",encoding="utf8").read()
i=src.index("IDX = {");j=src.index("def main")
ns={"pd":pd,"np":np,"re":re};exec(src[i:j],ns);fix=ns["fix_dte"]
MON=ns["MON"]
D3={"A":0,"B":1,"C":2,"D":3}
def nth(n,wd,m,y):
    f=pd.Timestamp(2020+int(y),MON[m],1); return f+pd.Timedelta(days=(wd-f.dayofweek)%7+7*(int(n)-1))
def true(fk,c):
    for rx,wd in ((r"[QE](\d)([ABCD])(.)(\d)",None),(r"R(\d)([AUCDE])(.)(\d)",None)):
        m=re.fullmatch(rx,c)
        if m: return nth(m[1],{"A":0,"B":1,"U":1,"C":2,"D":3,"E":4}[m[2]],m[3],m[4])
    m=re.fullmatch(r"(?:QN|EW|YM)(\d)([FGHJKMNQUVXZ])(\d)",c)
    if m: return nth(m[1],4,m[2],m[3])
    m=re.fullmatch(r"(?:NQ|ES|YM|RTO)([HMUZ])(\d)",c)
    if m: return nth(3,4,m[1],m[2])
    m=re.fullmatch(r"(MO|TU|WE|SU|EU|MB|TG|WG|SB|BP|MA|TA|WA|SA|AD|MD|TL|WD|SD|CD|SF)(\d)([FGHJKMNQUVXZ])(\d)",c)
    if m:
        p=m[1]; wd=4 if p in("EU","BP","AD","CD","SF") else 0 if p[0]=="M" else 1 if p[0]=="T" else 2 if p[0]=="W" else 3
        return nth(m[2],wd,m[3],m[4])
    m=re.fullmatch(r"([MTWS])J(\d)([FGHJKMNQUVXZ])(\d)",c)
    if m: return nth(m[2],"MTWS".index(m[1]),m[3],m[4])
    m=re.fullmatch(r"(\d)JY(.)(\d)",c)
    if m: return nth(m[1],4,m[2],m[3])
    m=re.fullmatch(r"OG(\d)(.)(\d)",c)
    if m: return nth(m[1],4,m[2],m[3])
    m=re.fullmatch(r"G(\d)([MTWR])(.)(\d)",c)
    if m: return nth(m[1],"MTWR".index(m[2]),m[3],m[4])
R=[]
for l in open("data/oi_strike_xs/strikes.jsonl"):
    r=json.loads(l)
    if not r.get("U") or not r.get("savedAtMs"): continue
    t=pd.Timestamp(r["savedAtMs"],unit="ms",tz="UTC").tz_convert("Europe/London")
    if t.strftime("%Y-%m-%d")!=r["date"] or t.weekday()>=5 or t.hour>=12: continue
    a=pd.DataFrame([(g["code"],g["dte"],sum(g["c"])+sum(g["p"])) for g in r["legs"]],columns=["code","dte","oi"])
    a["new"]=np.asarray(fix(r["fk"],r["date"],a)); a["fk"]=r["fk"];a["date"]=r["date"];a["hr"]=t.hour+t.minute/60
    a["true"]=[(true(r["fk"],c)-pd.Timestamp(r["date"])).days if true(r["fk"],c) is not None else np.nan for c in a.code]
    R.append(a)
R=pd.concat(R); R["g"]=np.where(R.fk.isin(["NQ","SPX500","US30","US2000"]),"IDX",np.where(R.fk=="GOLD","GOLD","FX"))
R.to_pickle(sys.argv[1]+"/dte.pkl")
print("hours",R.drop_duplicates(["fk","date"]).hr.describe().round(2).to_dict(), "late dates",R[R.hr>8].groupby("date").hr.first().round(2).to_dict())
R["err"]=R.new-R.true
k=R[R.true.notna()]
print("unparsed",R[R.true.isna()].code.str.replace(r"\d$","",regex=True).value_counts().head(20).to_dict())
near=k[(k.new<=1)|(k.true<=1)]
print(near.groupby(["g",near.hr>8,"err"]).size())
b=near[(near.err!=0)]
print(b.sort_values("date").to_string(max_rows=80))
u=R[R.true.isna()&(R.new<=1)];print(u.to_string(max_rows=30))
