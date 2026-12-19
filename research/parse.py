import re,glob,os,json,html
out={}
for f in sorted(glob.glob('html/*.html')):
    n=os.path.basename(f)[:-5]; s=open(f,errors='ignore').read()
    if len(s)<2000: continue
    g=lambda p:(re.search(p,s,re.I|re.S) or [None,''])[1]
    title=html.unescape(g(r'<title[^>]*>(.*?)</title>')).strip()[:80]
    desc=html.unescape(g(r'<meta[^>]+name=["\']description["\'][^>]+content=["\'](.*?)["\']'))[:150]
    theme=g(r'name=["\']theme-color["\'][^>]+content=["\'](.*?)["\']')
    fonts=sorted(set(re.findall(r'font-family:\s*["\']?([A-Za-z][A-Za-z0-9 \-]{2,30})["\']?\s*[;,}]',s)))
    fonts=[x for x in fonts if x.lower() not in('inherit','arial','helvetica','sans','serif','sans-serif','georgia','times','verdana','tahoma','roboto','system')][:6]
    links=re.findall(r'<a[^>]*href=["\']([^"\']+)["\'][^>]*>(.*?)</a>',s,re.S)
    pages=set()
    for h,t in links:
        t=re.sub(r'<[^>]+>','',t); t=html.unescape(re.sub(r'\s+',' ',t)).strip()
        if 2<len(t)<32 and re.search(r'about|story|contact|shipping|return|refund|privacy|terms|cookie|journal|gift|faq|care|sustain|refill|wholesale|stockist|store|track|size|ingredient|impact|press',h+t,re.I): pages.add(t)
    out[n]={'title':title,'desc':desc,'theme':theme,'fonts':fonts,'pages':sorted(pages)[:14]}
json.dump(out,open('sitedata.json','w'),indent=1)
for k,v in out.items(): print(k,'|',v['title'][:50],'|',v['theme'],'|',','.join(v['fonts'][:3]),'|',', '.join(v['pages'][:8]))
