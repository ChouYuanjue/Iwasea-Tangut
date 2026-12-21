#!/usr/bin/env python3
"""Freeze a stratified sample of real sentences, without copying corpora into the app."""
import bz2, hashlib, html, json, pathlib, re, sys, unicodedata
p=pathlib.Path(sys.argv[1])
seed='iwasea-public-blind-v1'
def rank(key): return hashlib.sha256((seed + '|' + key).encode()).hexdigest()
def clean(x): return ' '.join(html.unescape(re.sub('<[^>]+>', '', x)).split())
def glyphs(x): return len(re.findall(r'[\U00017000-\U000187ff\U00018d00-\U00018d7f]', x))
def split(rows, nd, nt):
    dedup={}
    for row in sorted(rows,key=lambda row:rank(row['id'])):
        dedup.setdefault(unicodedata.normalize('NFKC',row['text']).casefold(),row)
    a=list(dedup.values()); assert len(a)>=nd+nt
    return dict(dev=a[:nd],test=a[nd:nd+nt],pool=len(a))
keywords={
'en':[
r'\b(?:cellphone|smartphone|cell phone|mobile phone|phone)\b',
r'\b(?:computer|laptop|internet|email|browser)\b',
r'\b(?:airplane|train|bicycle|motorcycle|bus)\b',
r'\b(?:camera|electricity|battery|television|refrigerator)\b'],
'zh':[r'手机|手機|移动电话|行動電話|智能手机|智慧型手機',r'电脑|電腦|笔记本电脑|網路|互联网|电子邮件|電子郵件',r'飞机|飛機|地铁|地鐵|自行车|腳踏車|公交车|公車',r'相机|相機|电池|電池|冰箱|电视|電視|充电器|充電器']
}
files={'en':'en.bz2','zh':'zh.bz2','gold':'golden.html','king':'king.html'}
def modern(lang):
    buckets=[[] for _ in range(5)]
    with bz2.open(p/files[lang],'rt',encoding='utf-8') as f:
        for line in f:
            x,_,s=line.rstrip('\n').split('\t',2)
            if lang=='en':
                if not re.fullmatch(r'[A-Za-z ,\u2019\'?!.;:-]+',s) or not 5 <= len(s.split()) <= 13:continue
            elif not re.fullmatch(r'[\u3400-\u9fff，、。！？；]+',s) or not 8 <= len(s) <= 23:continue
            grp=next((j for j,q in enumerate(keywords[lang]) if re.search(q,s,re.I)),4)
            buckets[grp].append(dict(id='tatoeba-'+lang+'-'+x,text=s,language=lang,source='https://tatoeba.org/en/sentences/show/'+x,group=['phone','computing','transport','equipment','general'][grp]))
    return [split(a, (2 if j==4 else 1), (4 if j==4 else 2)) for j,a in enumerate(buckets)]
gold_url='https://www.babelstone.co.uk/Tangut/Golden-Guide.html'
g=(p/files['gold']).read_text(encoding='utf-8')
gold=[]
for b in re.split(r'<tr><th class="sm" rowspan="[0-9]+">',g)[1:]:
    n=b.split('<')[0]
    if len(n)!=3 or not n.isdigit() or int(n)>52:continue
    rows=re.findall(r'<tr\b[^>]*>(.*?)</tr>', '<tr>'+b, re.S)
    s=re.search(r'<span class="tangut big">(.*?)</span>',rows[0],re.S)
    if not s or glyphs(s[1])!=10 or len(rows)<4:continue
    z=next((clean(row) for row in rows[1:4] if re.search(r'[\u4e00-\u9fff]',clean(row))),None)
    e=next((clean(row) for row in rows[1:4] if 'amritas.com' in row),None)
    if not z or not e:continue
    gold.append(dict(id='gold-'+n,text=clean(s[1]),zh=z,en=e,source=gold_url,group='historical-verse'))
king_url='https://www.babelstone.co.uk/Tangut/DragonKing.html'
k=(p/files['king']).read_text(encoding='utf-8')
pair=re.findall(r'<p class="tangut big">(.*?)</p>\s*<p class="han big">(.*?)</p>',k,re.S)
king=[dict(id='king-%02d'%j,text=clean(x),zh=clean(z),source=king_url,group='historical-sutra') for j,(x,z) in enumerate(pair,1) if glyphs(x)>=7 and '□' not in x and not x.startswith('《')]
sets=modern('zh')+modern('en')+[split(gold,2,6),split(king,1,3)]
dev=[r for s in sets for r in s['dev']]
test=[r for s in sets for r in s['test']]
for j,r in enumerate([x for x in sorted(test+dev,key=lambda r:rank(r['id'])) if 'en' in x]):r['language']='en' if j%2 else 'zh'
for r in test+dev:r.setdefault('language','zh')
(p/'corpus.dev.json').write_text(json.dumps(dev,ensure_ascii=False,indent=1),encoding='utf-8')
(p/'corpus.test.json').write_text(json.dumps(test,ensure_ascii=False,indent=1),encoding='utf-8')
manifest={d:[{'id':r['id'],'source':r['source'],'group':r['group'],'language':r['language']} for r in rows] for d,rows in [('dev',dev),('test',test)]}
manifest.update(seed=seed, poolSizes=[s['pool'] for s in sets], inputs={f:hashlib.sha256((p/f).read_bytes()).hexdigest() for f in files.values()})
(p/'corpus-manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(f'dev={len(dev)} test={len(test)} poolSizes={manifest["poolSizes"]}')
