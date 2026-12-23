import sys
from PIL import Image
import os
D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'shots','')
out,w,cols,*names=sys.argv[1:];w=int(w);cols=int(cols)
I=[Image.open(D+n+'.png').convert('RGB') for n in names]
I=[i.resize((w,round(i.height*w/i.width))) for i in I];h=I[0].height
W=Image.new('RGB',(w*cols,h*-(-len(I)//cols)))
for k,i in enumerate(I):W.paste(i,(k%cols*w,k//cols*h))
W.save(D+out)
