"""Provisional acoustic similarity, aligned mono 48 kHz float32 WAVs."""
import argparse,json
import numpy as np
import subprocess
def load(p):
    meta=json.loads(subprocess.check_output(["ffprobe","-v","error","-select_streams","a:0","-show_entries","stream=sample_rate,channels","-of","json",str(p)]))["streams"][0]
    if int(meta["sample_rate"])!=48000 or meta["channels"]!=1: raise ValueError("expected mono 48 kHz")
    x=np.frombuffer(subprocess.check_output(["ffmpeg","-v","error","-i",str(p),"-f","f32le","-"]),dtype="<f4").astype(float)
    if not np.isfinite(x).all(): raise ValueError("nonfinite audio")
    return x
def compare(a,b):
    if len(a)!=len(b): raise ValueError("length mismatch: do not silently truncate")
    def stft(x):
        frames=np.lib.stride_tricks.sliding_window_view(np.pad(x,(512,512)),1024)[::256]
        return np.fft.rfft(frames*np.hanning(1024),axis=1).T/512
    A,B=stft(a),stft(b)
    A,B=np.abs(A),np.abs(B)
    def sim(x,y):
        return float(np.clip(1-np.linalg.norm(x-y)/(np.linalg.norm(x)+np.linalg.norm(y)+1e-15),0,1))
    spectral=sim(np.log1p(1000*A),np.log1p(1000*B))
    envelope=sim(np.sqrt(np.sum(A*A,axis=0)),np.sqrt(np.sum(B*B,axis=0)))
    transient=sim(np.diff(np.sqrt(np.sum(A*A,axis=0))),np.diff(np.sqrt(np.sum(B*B,axis=0))))
    score=100.0 if np.array_equal(a,b) else 100*(.6*spectral+.3*envelope+.1*transient)
    return dict(score=score,spectral=spectral,envelope=envelope,transient=transient,exact=bool(np.array_equal(a,b)),rms_error=float(np.sqrt(np.mean((a-b)**2))),tier="excellent" if score>=99 else "good" if score>=95 else "passable" if score>=90 else "reject")
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("reference");p.add_argument("candidate");args=p.parse_args()
    print(json.dumps(compare(load(args.reference),load(args.candidate)),indent=2))
