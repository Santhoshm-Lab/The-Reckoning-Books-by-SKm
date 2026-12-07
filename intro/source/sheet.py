import sys
from PIL import Image
fs=open(__import__('os').path.join(__import__('os').path.dirname(__file__), '_list.txt')).read().split()
cols=int(sys.argv[2]) if len(sys.argv)>2 else 3; w=int(sys.argv[3]) if len(sys.argv)>3 else 640; h=w*9//16
S=Image.new('RGB',(cols*w,((len(fs)+cols-1)//cols)*h))
for i,f in enumerate(fs): S.paste(Image.open(f).resize((w,h)),((i%cols)*w,(i//cols)*h))
S.save(sys.argv[1])
