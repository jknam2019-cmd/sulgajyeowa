import numpy as np, cv2, json
a=np.load('/tmp/bake/lm.npy'); rgb=a[...,:3].astype(np.float32); alpha=a[...,3]
mask=(rgb.sum(-1)>0).astype(np.float32)
S=float(np.percentile(rgb[mask>0],99.5))*1.15
x=np.clip(rgb/S,0,1)**(1/2.2)
img=(x*255).astype(np.uint8)
img=cv2.fastNlMeansDenoisingColored(img,None,7,7,5,15)
# 빈 칸 메우기(섬 가장자리 번짐 방지)
m=(mask>0).astype(np.uint8)*255
img=cv2.inpaint(img,255-m,3,cv2.INPAINT_TELEA)
cv2.imwrite('/home/claude/sulgajyeowa/img/bake/lm.webp',img[...,::-1],[cv2.IMWRITE_WEBP_QUALITY,90])
json.dump({'scale':S},open('/home/claude/sulgajyeowa/img/bake/lm.json','w'))
print('scale',S)
