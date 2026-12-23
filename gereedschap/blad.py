import cv2,glob,numpy as np,sys
L=sorted(glob.glob(f'/tmp/m_{sys.argv[1]}_*.png'))[int(sys.argv[2]):int(sys.argv[3])]; n=int(sys.argv[4]); w=int(sys.argv[5]); I=[cv2.imread(f) for f in L]; I=[cv2.resize(i,(w,i.shape[0]*w//i.shape[1]),interpolation=cv2.INTER_AREA) for i in I]; h=max(i.shape[0] for i in I); I=[cv2.copyMakeBorder(i,0,h-i.shape[0]+6,0,6,cv2.BORDER_CONSTANT,value=(90,90,90)) for i in I]
while len(I)%n: I.append(I[0]*0)
cv2.imwrite('/tmp/v.png',np.vstack([np.hstack(I[i:i+n]) for i in range(0,len(I),n)]))
