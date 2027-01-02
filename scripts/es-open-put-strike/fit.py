import numpy as np
from scipy.optimize import least_squares
from scipy.stats import norm
# video's own figures for SPX 31 Dec: (minutes to 16:00, price, strike, $bn)
D=[(390,7315.4,7250,8.5),(377,7284,7250,13.6),(318,7260,7250,20.4),(288,7251,7250,24.7),(186,7218.5,7250,18.2),(186,7218.5,7200,8.8),(65,7250,7250,41.5),(65,7250,7200,1.7)]
def g(T,S,K,s):
    t=T/(390*252);v=s*np.sqrt(t);return norm.pdf((np.log(S/K)+.5*v*v)/v)/(S*v)*S*S*.01*100/1e9
def f(p): return [np.log(np.exp(p[0] if K==7250 else p[1])*g(T,S,K,np.exp(p[2]))/y) for T,S,K,y in D]
r=least_squares(f,[10,10,np.log(.15)]);n1,n2,s=np.exp(r.x)
print('fixed contracts 7250 %.0f, 7200 %.0f, one vol %.3f'%(n1,n2,s))
for (T,S,K,y) in D: print(K,'to close',T,'price',S,'video',y,'| no new contracts would give %.1f'%((n1 if K==7250 else n2)*g(T,S,K,s)))
