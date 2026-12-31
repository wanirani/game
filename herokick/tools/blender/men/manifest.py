import json, os
R=os.environ.get('HK','../herokick')+'/assets/'; m=json.load(open(R+'manifest.json')); f={k:v for k,v in m['files'].items() if not k.startswith('chars/men/')}
for n in sorted(os.listdir(R+'chars/men')): f['chars/men/'+n]=os.path.getsize(R+'chars/men/'+n)
m['files']=f; open(R+'m.tmp','w').write(json.dumps(m,separators=(',',':'),ensure_ascii=False)); os.rename(R+'m.tmp',R+'manifest.json'); print(sum(v for k,v in f.items() if k.startswith('chars/men/')))
