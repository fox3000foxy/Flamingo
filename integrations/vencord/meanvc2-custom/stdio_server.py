"""FLM1-compatible local MeanVC2 bridge; 48 kHz float32 mono I/O, Linux experimental."""
import os,sys,struct,time
os.environ.setdefault('OMP_NUM_THREADS','1');os.environ.setdefault('OPENBLAS_NUM_THREADS','1')
import numpy as np
from scipy.signal import resample_poly
from backend import MeanVC2Backend,CHUNK
NAMES=('skye','cave','megaphone','space_bunny','robot','deepfried','villain','ghost','tunes','harper','sebastien','axel','quinn','justus','solara')
VOICE=set(('skye','harper','sebastien','axel','quinn','justus','solara'))
def read_exact(n):
 b=bytearray()
 while len(b)<n:
  x=sys.stdin.buffer.read(n-len(b))
  if not x:return None
  b.extend(x)
 return b
def main():
 threads=int(os.getenv('FLAMINGO_THREADS','1'))
 engine=MeanVC2Backend('skye',threads=threads,steps=int(os.getenv('MEANVC2_STEPS','2')))
 current='skye'; incoming=np.zeros(0,np.float32);outgoing=np.zeros(0,np.float32)
 sys.stdout.buffer.write(b'FLM1');sys.stdout.buffer.flush()
 while True:
  header=read_exact(4)
  if header is None:break
  raw=struct.unpack('<I',header)[0];count=raw&0xffffff;effect=raw>>24
  if count==0:break
  if count<480 or count>7680 or count%480 or effect>=len(NAMES):break
  data=read_exact(count*4)
  if data is None:break
  x=np.frombuffer(data,dtype='<f4');name=NAMES[effect]
  if name not in VOICE:
   # DSP filters remain on the native engine, not silently approximated.
   print('MeanVC2 backend does not support DSP effect '+name,file=sys.stderr,flush=True)
   break
  if name!=current:
   engine.set_voice(name);current=name;incoming=np.zeros(0,np.float32);outgoing=np.zeros(0,np.float32)
  started=time.perf_counter()
  incoming=np.concatenate((incoming,resample_poly(x,1,3).astype(np.float32)))
  while len(incoming)>=CHUNK:
   y=engine.process(incoming[:CHUNK]);incoming=incoming[CHUNK:]
   if len(y):outgoing=np.concatenate((outgoing,resample_poly(y,3,1).astype(np.float32)))
  response=np.zeros(count,np.float32);take=min(count,len(outgoing));response[:take]=outgoing[:take];outgoing=outgoing[take:]
  ms=(time.perf_counter()-started)*1000
  sys.stdout.buffer.write(struct.pack('<If',count,ms));sys.stdout.buffer.write(response.astype('<f4').tobytes());sys.stdout.buffer.flush()
if __name__=='__main__':main()
