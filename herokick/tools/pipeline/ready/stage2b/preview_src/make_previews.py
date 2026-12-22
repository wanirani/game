#!/usr/bin/env python3
"""소유자가 태블릿에서 듣고 볼 미리보기를 만든다. 게임 파일은 읽기만 한다.
python3 -B make_previews.py sound|voices|music|effects|summons|all [--renders DIR]
summons 는 render.py 로 그린 ship1 ship2 can1 can2 hor1 hor2.png 가 든 폴더가 필요하다."""
import sys, os, json, subprocess, numpy as np
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); A = R + '/assets/'; P = R + '/preview/'; HK = os.path.abspath(R + '/../../../..')
SR = 44100
def load(f, ch=1):
    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-f', 'f32le', '-ac', str(ch), '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(b, np.float32).reshape(-1, ch).copy()
def save(name, x, kbps):
    pk = np.abs(x).max(); assert pk < .98, (name, pk)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', str(x.shape[1]), '-ar', str(SR), '-i', '-', '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', P + name], input=x.astype(np.float32).tobytes(), check=True)
    print(f'{name}  {len(x)/SR:.1f}초  꼭짓점 {20*np.log10(pk):.1f} dBFS  {os.path.getsize(P+name)/1024:.0f} KB')
z = lambda s, ch=1: np.zeros((int(s * SR), ch), np.float32)
mmss = lambda t: f'{int(t//60)}:{t%60:04.1f}'
el = {'fire':'불','water':'물','wind':'바람','earth':'땅','thunder':'천둥','light':'빛','dark':'어둠','ice':'얼음','steel':'강철','spirit':'기백'}
GROUPS = [
 ('몸싸움: 약한 것부터 센 것까지', {'hit_light':'약한 타격(잽)','hit_mid':'중간 타격(훅)','hit_heavy':'센 타격','hit_counter':'반격 타격','block_thud':'몸으로 막기','body_fall':'넘어져 땅에 부딪힘'}),
 ('슛과 킥', {'shot_tap':'살짝 찬 슛','shot_half':'반 힘 슛','shot_full':'꽉 찬 슛','kick_perfect':'완벽한 슛','shot_over':'힘이 넘친 슛','kick_volley':'발리','kick_overhead':'오버헤드 킥','kick_clear':'걷어내기','head_shot':'헤딩 슛','kick_soft':'옛 이름: 약한 킥(지금 경기에서는 쓰지 않음)','kick_hard':'옛 이름: 센 킥(지금 경기에서는 쓰지 않음)'}),
 ('패스와 공 다루기', {'pass_ground':'땅볼 패스','pass_firm':'센 패스','pass_through':'스루 패스','pass_lob':'띄운 패스','pass_cross':'크로스','chip':'칩','head':'헤더','trap':'공 받기'}),
 ('태클과 휘두르기', {'steal':'공 빼앗기','steal_light':'가볍게 빼앗기','tackle_clean':'깨끗한 태클','tackle_win':'태클 성공 알림','swing_light':'가벼운 휘두름','swing_heavy':'센 휘두름','swing_slide':'미끄러짐','whiff':'헛침'}),
 ('골대와 골키퍼', {'gk_block':'골키퍼 막기','catch_thump':'공 잡기','parry_slap':'쳐내기','smother':'몸으로 덮기','post_clang':'골대 맞음','goal_net':'골: 그물','net_swish':'그물 스침','fence':'철망'}),
 ('필살기 발동: 열 가지 원소', {'sp_launch_'+k:'발동: '+v for k,v in el.items()}),
 ('필살기 적중: 열 가지 원소', {'sp_hit_'+k:'적중: '+v for k,v in el.items()}),
 ('필살기 준비와 충격', {'sp_windup':'기 모으기','sp_imp_flash':'충격: 섬광','sp_imp_shock':'충격: 충격파','sp_imp_crack':'충격: 땅 갈라짐','sp_imp_burst':'충격: 폭발','sp_imp_freeze':'충격: 얼어붙음'}),
 ('컷인과 격돌', {'cutin_in':'필살기 컷인','cutin_ult':'궁극기 컷인','cutin_clash':'격돌 컷인','clash_start':'격돌 시작','clash_mash':'연타','clash':'격돌 폭발'}),
 ('소환물과 장애물', {'summon_appear':'소환물 등장','summon_act':'소환물 타격','summon_leave':'소환물 퇴장','ent_wall':'벽 솟음','ent_freeze':'얼음 장애물','ent_shock':'전기 장애물','ent_break':'장애물 깨짐'}),
 ('상태와 신호', {'stun_freeze':'얼음 상태','stun_shock':'감전 상태','stun_burn':'불 상태','stun_dizzy':'어지러움','stun_break':'상태 풀림','cross_drop':'크로스가 떨어짐','head_now':'지금 헤딩 신호','save_beat':'선방 박자','save_now':'지금 선방 신호'}),
]
def sound():
    names = [n for _, g in GROUPS for n in g]; have = sorted(f[:-4] for f in os.listdir(A + 'audio/sfx'))
    assert sorted(names) == have, (set(have) ^ set(names))
    out, t, L, i = [z(.3)], .3, ['타격음·킥·필살기 소리 미리 듣기: hits.mp3', '게임에 들어갈 파일을 크기 그대로 이어 붙였다. 소리 사이는 0.5초, 묶음 사이는 1.5초다.', '* 표시는 검수 뒤에 다시 섞은 소리다. 모든 소리는 추가 비용 없이 다시 섞을 수 있다.', ''], 0
    ch = set(json.load(open(R + '/sounds.json'))['review']['changed'])
    for g, m in GROUPS:
        L += ['', f'[{g}]']
        for n, ko in m.items():
            i += 1; x = load(A + f'audio/sfx/{n}.mp3'); L.append(f'{i:3d}  {mmss(t)}  {"*" if n in ch else " "} {ko}  ({n})'); out += [x, z(.5)]; t += len(x)/SR + .5
        out.append(z(1.)); t += 1
    save('hits.mp3', np.concatenate(out), 96); open(P + 'hits_list.txt', 'w').write('\n'.join(L) + '\n'); print(i, '개')
NAME = {'yi_sunsin':'이순신','gwanggaeto':'광개토대왕','gang_gamchan':'강감찬','sejong':'세종대왕','seondeok':'선덕여왕','charlemagne':'샤를마뉴','roland':'롤랑','jeanne_darc':'잔 다르크','napoleon':'나폴레옹','dartagnan':'다르타냥'}
KIND = {'shout':'기합','goal':'골','hit':'맞음','shot':'슛 필살기','ultimate':'궁극기'}
ASK = {'sp_turtle_ship_charge':'첫 낱말 "필사즉생"이 또렷한지','gwanggaeto_shout':'골 대사보다 높은 목소리가 어울리는지','gang_gamchan_shout':'새로 녹음했다. 노장으로 들리는지','gang_gamchan_goal':'새로 녹음했다. 기합과 같은 사람으로 들리는지','gang_gamchan_hit':'새로 녹음했다. 노장으로 들리는지, 우스운 맛이 나는지','sejong_goal':'다른 세 줄과 같은 사람으로 들리는지'}
def voices():
    F = json.load(open(R + '/voices.json'))['files']; ko = list(NAME)[:5]; G = 10 ** (4 / 20); old = {}
    f0 = P + 'voices_list.txt'
    if os.path.exists(f0):
        for l in open(f0):
            for f in F:
                if f['line'] in l and '?' in l[:9] and l.rstrip().endswith(')'): old[os.path.basename(f['file'])[:-4]] = l.rstrip()[l.rstrip().rfind('   (') + 4:-1]
    old.update(ASK); L = ['영웅 목소리 미리 듣기: voices_kor.mp3, voices_fra.mp3', '게임에 들어갈 파일을 이어 붙이고 전체를 똑같이 4 dB 키웠다. 대사 사이는 0.6초다.', '? 표시는 귀로 꼭 확인할 대사다.']
    for team, name, ids in (('대한민국', 'voices_kor.mp3', ko), ('프랑스', 'voices_fra.mp3', list(NAME)[5:])):
        out, t = [z(.3)], .3; L += ['', f'[{name}] {team}']
        for h in ids:
            for f in [f for f in F if f['heroId'] == h]:
                k = os.path.basename(f['file'])[:-4]; x = load(R + '/assets/audio/voice/' + k + '.mp3') * G
                s = '' if f['line'] == f['subtitle'] else f'  → {f["subtitle"]}'; q = old.get(k)
                L.append(f'{mmss(t)} {"?" if q else " "} {NAME[h]} · {KIND[f["kind"]]}: {f["line"]}{s}' + (f'   ({q})' if q else '')); out += [x, z(.6)]; t += len(x)/SR + .6
            out.append(z(.4)); t += .4
        save(name, np.concatenate(out), 96)
    open(f0, 'w').write('\n'.join(L) + '\n')
def music():
    for k, name, g in (('menu', 'music_menu.mp3', 3), ('match_a', 'music_match.mp3', 6)):
        x = load(A + f'audio/music/{k}.mp3', 2) * 10 ** (g / 20); h = int(22.5 * SR); y = np.concatenate([x[-h:], x[:h]]); r = np.linspace(0, 1, int(.25 * SR))[:, None]; y[:len(r)] *= r; y[-len(r):] *= r[::-1]; save(name, y, 128)
FNT = HK + '/assets/fonts/'
def text(d, xy, s, size, fill, font='do-hyeon'):
    from PIL import ImageFont
    K, E = (ImageFont.truetype(FNT + f'{font}-{q}-400-normal.woff2', size) for q in ('korean', 'latin')); x, y = xy; run = ''; cur = None
    def put(run, f, x): d.text((x, y), run, font=f, fill=fill, anchor='ls'); return x + f.getlength(run)
    for c in s:
        f = K if ord(c) > 0x2000 else E
        if f is not cur and run: x = put(run, cur, x); run = ''
        run += c; cur = f
    return put(run, cur, x) if run else x
FX = [('water_burst','물',''),('wind_burst','바람',''),('spirit_burst','기백',''),('light_burst','빛',''),('earth_burst','땅',''),('steel_burst','강철',''),('thunder_burst','천둥',''),('ice_burst','얼음',''),('imp_burst','충격: 폭발',''),('imp_crack','충격: 땅 갈라짐',''),('imp_freeze','충격: 얼어붙음',''),('hit_spark','타격 불꽃','모든 타격에 쓰임')]
def effects():
    from PIL import Image, ImageDraw
    fb = json.load(open(A + 'tex/fx/flipbooks.json'))['flipbooks']; g = np.array([.24, .46, .18]); T = [.033, .067, .1, .15, .2, .3, .4]; S, X0, Y0, B = 172, 320, 118, 6
    I = Image.new('RGB', (X0 + len(T) * (S + B) + 14, Y0 + len(FX) * (S + B) + 14), '#14181f'); d = ImageDraw.Draw(I); text(d, (20, 48), '이펙트 열두 가지: 터진 뒤 시간별 모습', 34, '#ffffff'); text(d, (620, 46), '잔디 위에 겹쳐 그린 계산 그림이며 게임 화면은 아니다', 22, '#aeb8c6')
    for x, t in enumerate(T): text(d, (X0 + x * (S + B) + 40, 104), f'{t:.2f}초', 26, '#ffd76a')
    for y, (n, ko, sub) in enumerate(FX):
        e = fb[n]; im = Image.open(A + n.join(['tex/fx/', '_sheet.webp'])).convert('RGBA'); c, r = e['cols'], e['rows']; w, h = im.size[0] // c, im.size[1] // r; yy = Y0 + y * (S + B)
        F = [np.asarray(im.crop(((i % c) * w, (i // c) * h, (i % c + 1) * w, (i // c + 1) * h))).astype(float) / 255 for i in range(e['frames'])]; al = e['blend'] == 'normal'; L = e['frames'] / e['fps']
        text(d, (20, yy + 84), ko, 38, '#ffffff'); text(d, (20, yy + 116), f'{L:.2f}초 동안 보임', 20, '#aeb8c6')
        if n == 'hit_spark': text(d, (20, yy + 142), '모든 타격에 쓰임', 20, '#aeb8c6')
        for x, t in enumerate(T):
            o = np.ones((h, w, 3)) * g
            if t < L:
                k = min(t * e['fps'], e['frames'] - 1); a = int(k); b = min(a + 1, e['frames'] - 1); f = F[a] * (1 - (k - a)) + F[b] * (k - a); u = t / L; fd = min(1, (1 - u) / .2) if u > .8 else 1
                if al: q = f[..., 3:] * fd; o = f[..., :3] * q + g * (1 - q)
                else: o = g * (1 - e.get('occlude', .65) * f[..., :3].max(-1, keepdims=True) * fd) + f[..., :3] * fd
            I.paste(Image.fromarray((np.clip(o, 0, 1) * 255).astype('uint8')).resize((S, S), Image.LANCZOS), (X0 + x * (S + B), yy))
    I.save(P + 'effects.jpg', quality=88, subsampling=0); print('effects.jpg', I.size, os.path.getsize(P + 'effects.jpg') // 1024, 'KB')
def summons(D):
    from PIL import Image, ImageDraw
    C = [('ship1','거북선 (이순신 궁극기): 앞에서 본 모습'),('ship2','거북선: 경기 카메라 높이에서 본 모습'),('can1','황제의 대포 (나폴레옹 궁극기): 앞에서 본 모습'),('can2','황제의 대포: 옆에서 본 모습'),('hor1','군마: 대한민국 빛깔, 달리는 모습'),('hor2','군마: 프랑스 빛깔, 서 있는 모습')]
    W, H, B, T = 780, 500, 12, 52; I = Image.new('RGB', (2 * W + 3 * B, 76 + 3 * (H + T + B)), '#14181f'); d = ImageDraw.Draw(I); text(d, (B + 6, 52), '소환물 세 가지', 38, '#ffffff'); text(d, (330, 52), '조명을 단순하게 하여 그린 그림이며 게임 화면은 아니다', 22, '#aeb8c6')
    for i, (f, s) in enumerate(C):
        x, y = B + (i % 2) * (W + B), 76 + (i // 2) * (H + T + B); I.paste(Image.open(f'{D}/{f}.png').convert('RGB').resize((W, H), Image.LANCZOS), (x, y)); text(d, (x + 8, y + H + 36), s, 28, '#ffd76a')
    I.save(P + 'summons.jpg', quality=88, subsampling=0); print('summons.jpg', I.size, os.path.getsize(P + 'summons.jpg') // 1024, 'KB')
if __name__ == '__main__':
    w = sys.argv[1] if len(sys.argv) > 1 else 'all'; D = sys.argv[sys.argv.index('--renders') + 1] if '--renders' in sys.argv else None; os.makedirs(P, exist_ok=True)
    for n, f in (('sound', sound), ('voices', voices), ('music', music), ('effects', effects)):
        if w in (n, 'all'): f()
    if w == 'summons' or (w == 'all' and D): summons(D)
