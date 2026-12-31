# hair and brows: brown-grey -> black with the painted highlights kept
box=(gHead>.4)*(y>1.50)
hair=box*(1-sm(S,.40,.54))*(1-sm(V,.44,.58))*((H<30)|(H>290)|(S<.10))
apply(blur(np.clip(hair,0,1),.8),hue=15,sat=lambda s:s*.6+.02,val=lambda v:curve(v,[(0,.12),(.2,.17),(.28,.20),(.38,.245),(.48,.33),(.6,.5),(1,1)]))
