# steel: bright silver -> dark iron (about a third darker, more contrast in the highlights). Gold, red, brown leather and skin stay
steel=(1-sm(S,.17,.27))*(gHead<.6)*(y<1.60)*(1-(y>1.42)*sm(V,.66,.78)*(np.abs(x)<.12)*(z>-.02))
scale=band(H,200,215,300,330)*(1-sm(S,.25,.4))*(gHead<.6)
steel=np.clip(np.maximum(steel,scale),0,1)*(gHand<.6)
apply(blur(steel),hue=None,sat=lambda s:np.minimum(s*.95+.01,.3),val=lambda v:curve(v,[(0,.12),(.20,.203),(.28,.218),(.36,.262),(.44,.315),(.52,.385),(.62,.50),(.72,.63),(.85,.78),(1,.9)]))
# bronze edges a little deeper, so that they still stand out against the iron
# hair, beard, brows: grey-brown -> black
head=(gHead>.45)*(y>1.40)
hair=head*(1-sm(S,.45,.57))*(1-sm(V,.42,.54))*((H<34)|(H>300)|(S<.12))
apply(blur(np.clip(hair*1.,0,1),.8),hue=18,sat=lambda s:s*.5,val=lambda v:curve(v,[(0,.12),(.2,.175),(.3,.20),(.4,.245),(.5,.35),(.6,.5),(1,1)]))
brow=(1-np.clip(hair*1.5,0,1))*(gHead>.45)*(z>.04)*(np.abs(x)<.075)*(((y>1.605)&(y<1.665))|((y>1.548)&(y<1.578)))*(1-sm(V,.38,.52))
apply(blur(brow*1.,.8),hue=15,sat=lambda s:s*.5,val=lambda v:curve(v,[(0,.12),(.2,.16),(.3,.19),(.4,.27),(.52,.5),(1,1)]))
