# 브란 편의 크레딧 장부. python3 ledger.py add '<json>' | sum
import json,sys,os
F=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../../higgsfield/manifest_piece4.json')
J=json.load(open(F,encoding='utf-8'))
if sys.argv[1:2]==['add']:
    a=json.loads(sys.argv[2]); a=a if isinstance(a,list) else [a]
    have={j['job_id'] for j in J['jobs']}
    J['jobs']+= [x for x in a if x['job_id'] not in have]
    J['credits']=round(sum(j['credits'] for j in J['jobs']),2)
    json.dump(J,open(F,'w',encoding='utf-8'),ensure_ascii=False,indent=1)
print('spent',round(sum(j['credits'] for j in J['jobs']),2),'of',J['cap_credits'],'jobs',len(J['jobs']))
