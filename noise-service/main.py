import os, io, threading
import numpy as np
import soundfile as sf
import torch
from df.enhance import init_df, enhance
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.responses import Response
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI()
app.add_middleware(CORSMiddleware, allow_origins=os.getenv('ALLOWED_ORIGINS','http://localhost:3000').split(','), allow_methods=['POST'], allow_headers=['*'])
lock = threading.Lock()
model, state, _ = init_df(model_base_dir='DeepFilterNet3')
MAX_SECONDS = 1800
MAX_BYTES = MAX_SECONDS * 48000 * 2 + 65536
@app.get('/health')
def health():
    return {'model':'DeepFilterNet3','ready':True}
@app.post('/enhance')
def process(audio: UploadFile = File(...), strength: str = Form('studio')):
    limits = {'light': 12, 'balanced': 24, 'strong': 40, 'studio': 100}
    if strength not in limits:
        raise HTTPException(400, 'Unknown strength')
    if not lock.acquire(blocking=False):
        raise HTTPException(429, 'Service busy')
    try:
        raw = audio.file.read(MAX_BYTES + 1)
        if len(raw) > MAX_BYTES: raise HTTPException(413, 'Audio too large')
        try:
            with sf.SoundFile(io.BytesIO(raw)) as f:
                if f.format != 'WAV' or f.samplerate != 48000 or f.channels != 1 or not 0 < f.frames <= MAX_SECONDS * 48000:
                    raise ValueError('Invalid audio format')
                samples = f.read(dtype='float32')
        except Exception:
            raise HTTPException(400, 'Expected mono 48 kHz WAV')
        if not np.isfinite(samples).all(): raise HTTPException(400, 'Invalid samples')
        # Bound inference memory with overlapping 30-second windows.
        window, overlap = 30*48000, 48000
        output = np.zeros_like(samples)
        for start in range(0, len(samples), window-overlap):
            end = min(start+window, len(samples))
            chunk = samples[start:end]
            with torch.inference_mode():
                y = enhance(model, state, torch.from_numpy(chunk.copy()).unsqueeze(0), pad=True, atten_lim_db=limits[strength]).detach().cpu().numpy().reshape(-1)
            if len(y) != len(chunk) or not np.isfinite(y).all(): raise HTTPException(500, 'Invalid model output')
            n = min(overlap, len(y)) if start else 0
            if n:
                fade = np.linspace(0,1,n,dtype=np.float32)
                output[start:start+n] = output[start:start+n]*(1-fade)+y[:n]*fade
            output[start+n:end] = y[n:]
            if end == len(samples): break
        result = io.BytesIO()
        sf.write(result, np.clip(output,-1,1),48000,format='FLAC',subtype='PCM_16')
        return Response(result.getvalue(),media_type='audio/flac',headers={'Cache-Control':'no-store'})
    finally:
        audio.file.close()
        lock.release()
