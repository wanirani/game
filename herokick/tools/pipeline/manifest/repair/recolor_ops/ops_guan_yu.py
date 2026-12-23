# hair, beard, moustache, brows: washed-out grey-brown -> brown-black of the approved design. Nothing else is touched
box=(gHead>.4)*(y>1.545)+(y>1.30)*(y<=1.56)*(z>.02)*(np.abs(x)<.12)
hair=np.clip(box,0,1)*(1-sm(S,.42,.55))*(1-sm(V,.44,.56))*((H<32)|(H>290)|(S<.10))
apply(blur(np.clip(hair,0,1),.8),hue=18,sat=lambda s:s*.75+.02,val=lambda v:curve(v,[(0,.12),(.2,.17),(.28,.20),(.38,.25),(.48,.335),(.6,.5),(1,1)]))
brow=(1-np.clip(hair*1.5,0,1))*(gHead>.4)*(z>.04)*(np.abs(x)<.075)*(((y>1.62)&(y<1.68))|((y>1.55)&(y<1.60)))*(1-sm(V,.38,.5))
apply(blur(brow*1.,.8),hue=15,sat=lambda s:s*.6,val=lambda v:curve(v,[(0,.12),(.2,.17),(.3,.20),(.4,.28),(.5,.48),(1,1)]))
