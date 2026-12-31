import gen,math,json,sys
def unit(s): return math.ceil(len(gen.L[s][1])/15)*.08
def key(s): return f'audio/voice/{s}.mp3'
def rows(stems,takes,tag,out):
    r=[dict(model='seed_audio_1_5',args=f'stage2b voices: {s} {tag} x{takes} takes ({gen.V[gen.L[s][0]][1]})',q=round(unit(s)*takes,2),hero=gen.L[s][0],keys=[key(s)]) for s in stems]
    json.dump(r,open(out,'w'),ensure_ascii=False); print(len(r),round(sum(x['q'] for x in r),2)); return r
if __name__=='__main__':
    if sys.argv[1]=='total': print(round(sum(unit(s) for s in gen.L),2))
    else: rows(sys.argv[4:],int(sys.argv[1]),sys.argv[2],sys.argv[3])
