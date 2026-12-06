"""Record Arabic narration for every scene with the offline Piper 'Kareem' voice (sherpa-onnx 1.12).

usage: node tools/ar_lines.mjs /tmp/ar.json && python3 tools/ar_audio.py /tmp/ar.json
Writes assets/audio/ar/<story>-<scene>.mp3 and skips files that already exist.
The voice model comes from https://github.com/k2-fsa/sherpa-onnx/releases/tag/tts-models
(vits-piper-ar_JO-kareem-medium). Set VOICE_DIR to where it is unpacked.
"""
import json, os, sys, subprocess, tempfile
import numpy as np, soundfile as sf, sherpa_onnx

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LANG = os.environ.get('LANG_CODE', 'ar')
MODEL = {'ar': 'ar_JO-kareem-medium', 'en': 'en_GB-alan-medium'}[LANG]
D = os.environ.get('VOICE_DIR', f'/home/claude/artts/vits-piper-{MODEL}')
OUT = os.path.join(ROOT, f'assets/audio/{LANG}')
os.makedirs(OUT, exist_ok=True)
cfg = sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(
    vits=sherpa_onnx.OfflineTtsVitsModelConfig(model=f'{D}/{MODEL}.onnx', tokens=f'{D}/tokens.txt', data_dir=f'{D}/espeak-ng-data'),
    num_threads=2))
tts = sherpa_onnx.OfflineTts(cfg)
lines = json.load(open(sys.argv[1]))

def for_voice(t):
    """The voice swallows a fully vowelled 'Allah'; the spelling with a small alif is pronounced clearly."""
    for case in ('\u064e', '\u064f', '\u0650'):
        t = t.replace('\u0627\u0644\u0644\u0647' + case, '\u0627\u0644\u0644\u0651\u0670\u0647' + case)
        t = t.replace('\u0644\u0650\u0644\u0647' + case, '\u0644\u0650\u0644\u0651\u0670\u0647' + case)
    return t

REDO = os.environ.get('REDO') == '1'  # re-record lines whose voice text differs from the script
done = 0
for ln in lines:
    dst = f"{OUT}/{ln['id']}-{ln['i']}.mp3"
    vt = for_voice(ln['text']) if LANG == 'ar' else ln['text']
    SINCE = float(os.environ.get('SINCE', '0'))
    if os.path.exists(dst) and not (REDO and vt != ln['text'] and os.path.getmtime(dst) < SINCE):
        continue
    a = tts.generate(vt, sid=0, speed=0.92 if LANG == 'ar' else 0.95)
    x = np.array(a.samples, dtype='float32')
    if len(x) == 0:
        print('EMPTY', ln['id'], ln['i'], flush=True); continue
    pad = np.zeros(int(a.sample_rate * .15), dtype='float32')
    x = np.concatenate([pad, x, pad]); x = x / max(1e-6, np.abs(x).max()) * 0.92
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as t:
        sf.write(t.name, x, a.sample_rate)
    tmp = dst[:-4] + '.tmp.mp3'
    r = subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', t.name, '-ac', '1', '-ar', '22050', '-c:a', 'libmp3lame', '-b:a', '40k', tmp])
    os.unlink(t.name)
    if r.returncode == 0:
        os.replace(tmp, dst); done += 1
        if done % 25 == 0: print('recorded', done, flush=True)
print('finished, new files:', done, flush=True)
