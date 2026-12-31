# robe, sleeves, boots: slate indigo -> near-black navy of the portrait. Gold, cream, skin stay
blue=band(H,175,195,265,300)*sm(S,.05,.10)*(gHead<.9)
boot=blue*(y<.52); robe=blue*(y>=.52)
apply(blur(robe),hue=None,sat=lambda s:np.minimum(s*1.35,.42),val=lambda v:curve(v,[(0,.12),(.20,.203),(.30,.222),(.37,.262),(.47,.325),(.60,.43),(1,.8)]))
apply(blur(boot),hue=None,sat=lambda s:np.minimum(s*1.1,.5),val=lambda v:curve(v,[(0,.12),(.20,.203),(.30,.225),(.42,.285),(.52,.36),(1,.8)]))
# trousers: chestnut near the skin colour -> dark charcoal brown (nearly grey), folds kept and strengthened
tr=band(H,0,4,27,35)*(y>.28)*(y<.99)*(gHand<.25)*(gArm<.35)*sm(S,.2,.3)*(1-sm(V,.62,.7))
apply(blur(tr),hue=19,sat=lambda s:s*.54,val=lambda v:curve(v,[(0,.12),(.20,.203),(.30,.215),(.36,.245),(.42,.285),(.48,.34),(.6,.42),(1,.8)]))
# hair, beard, moustache: brown-grey -> black
beard=(y>1.37)*(y<1.56)*(z>.03)*(np.abs(x)<.055)*(1-sm(S,.5,.6))*(1-sm(V,.42,.5))
head=np.maximum((gHead>.5)*(y>1.545)*(y<1.725),beard)
hair=head*band(H,-1,0,28,40)*(1-sm(V,.44,.56)) + head*((H>300)*(1-sm(V,.44,.56)))
apply(blur(np.clip(hair,0,1),.8),hue=20,sat=lambda s:s*.55,val=lambda v:curve(v,[(0,.12),(.2,.17),(.3,.195),(.4,.235),(.5,.33),(.6,.5),(1,1)]))
# crown: light grey board -> slate
crown=(y>1.715)*(gHead>.5)*np.clip((1-sm(S,.16,.24))+band(H,170,185,265,290)*(1-sm(S,.5,.6)),0,1)*sm(V,.2,.25)*(z>-9)
apply(blur(crown*1.),hue=215,sat=lambda s:np.maximum(s,.12),val=lambda v:curve(v,[(0,.12),(.2,.203),(.34,.25),(.5,.34),(.7,.5),(1,.8)]))
