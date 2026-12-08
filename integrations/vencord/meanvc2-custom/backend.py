"""Flamingo MeanVC2 custom backend; CPU streaming, speaker profiles cached."""
from pathlib import Path
import sys
import os
import numpy as np
ROOT=Path(__file__).resolve().parent
ONNX_ROOT=Path(os.environ.get('MEANVC2_ONNX_ROOT', '/home/lsannier/voice-conversion-bench/meanvc/meanvc2_onnx'))
sys.path.insert(0,str(ONNX_ROOT/'tool') if (ONNX_ROOT/'tool'/'onnx_stream.py').exists() else str(ROOT))
from onnx_stream import OnnxStreamingVC,CHUNK
VOICES=('harper','sebastien','axel','quinn','skye','justus','solara')
class MeanVC2Backend:
    sample_rate=16000
    chunk_samples=CHUNK
    def __init__(self,voice='skye',threads=2,steps=2):
        self.engine=OnnxStreamingVC(ONNX_ROOT/'checkpoints',threads=threads,steps=steps)
        self.set_voice(voice)
    def set_voice(self,voice):
        if voice not in VOICES: raise ValueError(f'Unknown voice {voice!r}; choose from {VOICES}')
        self.engine.set_target(np.load(ROOT/f'{voice}_speaker.npy'))
        self.voice=voice
    def process(self,samples):
        samples=np.asarray(samples,dtype=np.float32)
        if samples.ndim!=1 or samples.size!=CHUNK: raise ValueError(f'Expected mono float32 chunk of {CHUNK} samples at 16 kHz')
        return self.engine.process(samples)
    def reset(self): self.engine.reset()
