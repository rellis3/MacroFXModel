import json,sys,numpy as np,pandas as pd,psutil
psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
MK={'EURUSD':'eurusd','GBPUSD':'gbpusd','AUDUSD':'audusd','NZDUSD':'nzdusd','USDJPY':'usdjpy','USDCHF':'usdchf','USDCAD':'usdcad','GOLD':'gold','SILVER':'silver','SPX500':'spx','NQ':'nq','US30':'dow','US2000':'us2000','DE30':'dax','UK100':'uk100','WTI':'wti','BRENT':'oil','COPPER':'copper','PLATINUM':'platinum'}
o={}
for k,f in MK.items():
    m=pd.read_parquet(f'data/m1_bidask/{f}_m1.parquet',columns=['time','open','close']); m['time']=pd.to_datetime(m.time); m=m[m.time<(sys.argv[2] if len(sys.argv)>2 else '2026-08-22')]   # a later end is for the links only, never for scoring (lockbox)
    m=m.sort_values('time')
    lt=m.time.dt.tz_localize('UTC').dt.tz_convert('Europe/London').dt.tz_localize(None); day=lt.dt.normalize(); mod=lt.dt.hour*60+lt.dt.minute; w=day.dt.dayofweek<5
    a=m[w&(mod<1320)].groupby(day[w&(mod<1320)]); n=a.size(); op=m[w&(mod<=130)].groupby(day[w&(mod<=130)]).open.first(); t=pd.DataFrame({'c':a.close.last(),'o':op})[n>=300].dropna(subset=['c'])
    o[k]=[[str(d)[:10],float(r.o) if r.o==r.o else None,float(r.c)] for d,r in t.iterrows()]
u=pd.read_parquet('VolRangeForecaster/data/m1/all_macro_h1.parquet').xs('US02Y',level=0).close; lt=u.index.tz_convert('Europe/London').tz_localize(None); d=pd.DataFrame({'day':lt.normalize(),'h':lt.hour,'c':np.log(u.values)}); d=d[(d.day.dt.dayofweek<5)&(d.h<22)]
g=d.groupby('day').c; y=(g.last()-g.first())*-100/1.9; y2=json.load(open('analysis/output/prop-all-systems/inputs/swing_data/y2.json'))['USD']
json.dump({'mk':o,'y2':[x for x in y2 if x['value'] is not None and x['date']>='2016-06-01'],'y2day':{str(k)[:10]:float(v) for k,v in y.items()}},open(sys.argv[1],'w')); print({k:len(v) for k,v in o.items()})
