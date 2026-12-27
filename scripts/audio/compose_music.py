"""Snowveil Sanctuary — original generative score "雪落古寺 / Snowfall at the Old Temple".

Composed and synthesised from scratch for this scene:
  * warm bowed pad + sub drone + xiao (bamboo flute) + shimmer bells: additive synthesis in numpy
  * snow wind bed: shaped noise; bamboo grove ambience: CC BY 4.0 sample (Sakura Fantasy)
  * koto phrases: CC0-derived koto samples (VCSL đàn tranh, voiced by Sakura Fantasy)
  * bonshō temple bell, keisu bowl, fūrin wind chime, mokugyo: CC BY 4.0 samples (Sakura Fantasy / Freesound)
Everything is sequenced in an Eb "in" pentatonic palette (Eb Gb Ab B Db) at a calm 54.5 BPM.
"""
import os
import math
import numpy as np
import soundfile as sf
import lameenc
from scipy.signal import butter, sosfilt, fftconvolve

ROOT = r"C:\Users\www14\WorkBuddy\2026-12-26-21-06-49"
SMP = os.path.join(ROOT, 'tools', 'vendor', 'sakura-audio')
OUT = os.path.join(ROOT, 'web', 'assets', 'music')
os.makedirs(OUT, exist_ok=True)

SR = 44100
BPM = 54.5
BEAT = 60.0 / BPM
BAR = 4 * BEAT
DUR = 38 * BAR            # 167.34 s
N = int(round(DUR * SR))
rng = np.random.default_rng(20261227)
TWO_PI = 2 * np.pi


def midi_hz(m):
    return 440.0 * 2 ** ((m - 69) / 12.0)


def smoothstep(x):
    x = np.clip(x, 0.0, 1.0)
    return x * x * (3 - 2 * x)


def bandpass(x, lo, hi, order=2):
    sos = butter(order, [lo, hi], btype='bandpass', fs=SR, output='sos')
    return sosfilt(sos, x).astype(np.float32)


def lowpass(x, hi, order=2):
    sos = butter(order, hi, btype='lowpass', fs=SR, output='sos')
    return sosfilt(sos, x).astype(np.float32)


def highpass(x, lo, order=2):
    sos = butter(order, lo, btype='highpass', fs=SR, output='sos')
    return sosfilt(sos, x).astype(np.float32)


# ----------------------------------------------------------------------------
# Mix buses
# ----------------------------------------------------------------------------
dry = np.zeros((N, 2), dtype=np.float32)
send = np.zeros((N, 2), dtype=np.float32)


def add(buf, x, t, gain=1.0, pan=0.0):
    """Place mono/stereo clip at time t (seconds) with equal-power pan (-1..1)."""
    i0 = int(round(t * SR))
    if x.ndim == 2 and x.shape[1] == 2:
        l, r = x[:, 0], x[:, 1]
    else:
        ang = (pan + 1) * math.pi / 4
        l, r = x * math.cos(ang) * math.sqrt(2), x * math.sin(ang) * math.sqrt(2)
    n = min(len(l), N - i0)
    if n <= 0:
        return
    buf[i0:i0 + n, 0] += l[:n] * gain
    buf[i0:i0 + n, 1] += r[:n] * gain


def route(x, t, gain=1.0, pan=0.0, wet=0.45):
    add(dry, x, t, gain, pan)
    add(send, x, t, gain * wet, pan)


# ----------------------------------------------------------------------------
# Sample helpers
# ----------------------------------------------------------------------------
def load(name, normalize=True, trim_tail=None, fade=0.05):
    x, sr = sf.read(os.path.join(SMP, name + '.mp3'), dtype='float32')
    if x.ndim > 1:
        x = x.mean(axis=1)
    if sr != SR:
        n2 = int(len(x) * SR / sr)
        x = np.interp(np.linspace(0, len(x) - 1, n2), np.arange(len(x)), x).astype(np.float32)
    if fade > 0:
        k = int(fade * SR)
        x[:k] *= np.linspace(0, 1, k) ** 1.5
        x[-k:] *= np.linspace(1, 0, k) ** 1.5
    if trim_tail:
        x = x[:int(trim_tail * SR)]
    if normalize:
        rms = np.sqrt(np.mean(x ** 2)) + 1e-9
        x = x * (0.12 / rms)
        pk = np.max(np.abs(x))
        if pk > 0.9:
            x = x * (0.9 / pk)
    return x.astype(np.float32)


def stretch(x, rate):
    """Simple resampling for pitch/duration shifts."""
    n = int(len(x) / rate)
    return np.interp(np.linspace(0, len(x) - 1, n), np.arange(len(x)), x).astype(np.float32)


# Koto note library
KOTO = {}
for midi in [51, 54, 56, 59, 61, 63, 66, 68, 71, 73, 75, 78, 80, 83]:
    for layer in ('mf', 'f'):
        name = f'koto_{midi}_{layer}'
        if os.path.exists(os.path.join(SMP, name + '.mp3')):
            x = load(name, fade=0.004)
            # trim trailing near-silence for efficiency
            env = np.abs(x)
            idx = np.where(env > env.max() * 0.003)[0]
            if len(idx):
                x = x[:min(len(x), idx[-1] + int(0.25 * SR))]
                k = int(0.25 * SR)
                x[-k:] *= np.linspace(1, 0, k)
            KOTO[(midi, layer)] = x


def koto(midi, t, beats=1.0, layer='mf', gain=0.5, pan=0.0, wet=0.55):
    x = KOTO.get((midi, layer))
    if x is None:
        x = KOTO.get((midi, 'mf'))
    if x is None:
        x = KOTO.get((midi - 12, 'mf'))
    if x is None:
        return
    route(x, t, gain, pan + rng.uniform(-0.12, 0.12), wet)


# ----------------------------------------------------------------------------
# 1) Warm bowed pad with sub drone
# ----------------------------------------------------------------------------
def pad_chord(midis, t, dur, gain=0.085, attack=2.4, release=3.4):
    total = dur + release
    n = int(total * SR)
    tt = np.arange(n, dtype=np.float32) / SR
    env = smoothstep(tt / attack) * (1 - smoothstep((tt - dur) / release))
    out = np.zeros((n, 2), dtype=np.float32)
    for j, m in enumerate(midis):
        f0 = midi_hz(m)
        for ch in range(2):
            det = 2 ** (((j * 1.7 + ch * 2.6 - 2.2) / 1200.0))
            f = f0 * det
            drift = 1 + 0.0012 * np.sin(TWO_PI * (0.07 + 0.013 * j) * tt + j + ch)
            ph = TWO_PI * f * np.cumsum(drift) / SR
            sig = np.zeros(n, dtype=np.float32)
            for k in range(1, 6):
                sig += (1.0 / k ** 1.85) * np.sin(k * ph + 0.7 * k * j + ch).astype(np.float32)
            lfo = 0.86 + 0.14 * np.sin(TWO_PI * (0.045 + 0.017 * j) * tt + 1.9 * j + 0.6 * ch)
            out[:, ch] += sig * lfo * (0.70 if j == 0 else 0.52)
    out = np.stack([lowpass(out[:, 0], 1150, 2), lowpass(out[:, 1], 1150, 2)], axis=1)
    out *= env[:, None] * (gain / max(1.0, len(midis) * 0.62))
    route(out, t, 1.0, 0.0, wet=0.5)


def sub_drone(t, dur, midi, gain=0.05):
    n = int(dur * SR)
    tt = np.arange(n, dtype=np.float32) / SR
    f = midi_hz(midi)
    env = smoothstep(tt / 3.0) * (1 - smoothstep((tt - dur + 3.0) / 3.0))
    sig = (np.sin(TWO_PI * f * tt) + 0.22 * np.sin(TWO_PI * 2 * f * tt + 0.4)) * env * gain
    add(dry, sig, t, 1.0, 0.0)


CHORDS = {
    'Eb': [39, 46, 51, 56, 63],
    'Db': [37, 44, 49, 54, 61],
    'Gb': [42, 49, 54, 61, 68],
}
# chord per bar (38 bars)
PROG = (
    ['Eb'] * 4 + ['Db'] * 2 + ['Eb'] * 2 +
    ['Eb'] * 4 + ['Db'] * 2 + ['Eb'] * 2 +
    ['Gb'] * 2 + ['Db'] * 2 + ['Eb'] * 2 + ['Db'] * 2 +
    ['Eb'] * 4 + ['Db'] * 2 + ['Eb'] * 2 +
    ['Eb'] * 2 + ['Db'] * 2 + ['Eb'] * 2
)
assert len(PROG) == 38
# section dynamics for the pad
bar_gain = []
for b in range(38):
    if b < 8: g = 0.70 + 0.04 * b
    elif b < 16: g = 0.90
    elif b < 26: g = 0.96
    elif b < 34: g = 1.00
    else: g = max(0.55, 1.0 - 0.10 * (b - 34))
    bar_gain.append(g)

b = 0
while b < 38:
    e = b
    while e + 1 < 38 and PROG[e + 1] == PROG[b] and bar_gain[e + 1] == bar_gain[b]:
        e += 1
    dur = (e - b + 1) * BAR
    t0 = b * BAR + (.0 if b == 0 else -0.9)
    pad_chord(CHORDS[PROG[b]], max(0.0, t0), dur + (0.9 if b else 0.0), gain=0.092 * bar_gain[b])
    sub_drone(max(0.0, t0), dur + (0.9 if b else 0.0), CHORDS[PROG[b]][0] - 12, gain=0.042 * bar_gain[b])
    b = e + 1


# ----------------------------------------------------------------------------
# 2) Xiao (bamboo flute) — additive tone + breath with vibrato and glides
# ----------------------------------------------------------------------------
def xiao_note(midi, t, beats, gain=0.2, prev_midi=None, pan=0.22, wet=0.62):
    dur = beats * BEAT
    f = midi_hz(midi)
    f_start = midi_hz(prev_midi) if prev_midi is not None else f * 0.965
    n = int((dur + 0.55) * SR)
    tt = np.arange(n, dtype=np.float32) / SR
    # portamento into the note, then slow vibrato blooming
    glide = smoothstep(tt / 0.13)
    freq = f_start + (f - f_start) * glide
    vib_env = smoothstep((tt - 0.45) / 0.7) * (1 - 0.5 * smoothstep((tt - dur * 0.82) / 0.25))
    cents = 17.0 * vib_env * np.sin(TWO_PI * 4.9 * tt + 0.3)
    inst_f = freq * 2 ** (cents / 1200.0)
    ph = TWO_PI * np.cumsum(inst_f) / SR
    tone = (np.sin(ph) + 0.24 * np.sin(2 * ph + 0.3) + 0.085 * np.sin(3 * ph + 1.1) + 0.035 * np.sin(4 * ph + 0.4)).astype(np.float32)
    # breath: band-limited noise around the fundamental, strongest at the onset
    noise = rng.standard_normal(n).astype(np.float32)
    breath = bandpass(noise, max(250, f * 0.9), min(9000, f * 2.1), 2)
    breath_env = 0.35 + 0.65 * np.exp(-tt * 2.6) + 0.10 * np.sin(TWO_PI * 1.3 * tt)
    amp = smoothstep(tt / 0.22) * (1 - smoothstep((tt - dur) / 0.42)) * (0.92 + 0.08 * np.sin(TWO_PI * 4.9 * tt + 1.0))
    sig = (tone * 0.82 + breath * 0.55 * breath_env) * amp * gain
    route(sig.astype(np.float32), t, 1.0, pan, wet)


def play_xiao_phrase(notes, start_beat, gain_scale=1.0, pan=0.22):
    prev = None
    for (bt, midi, dur_b, g) in notes:
        xiao_note(midi, (start_beat + bt) * BEAT, dur_b, gain=g * gain_scale, prev_midi=prev, pan=pan)
        prev = midi


# ----------------------------------------------------------------------------
# 3) Koto arrangements (times in beats from the top)
# ----------------------------------------------------------------------------
THEME = [
    (0, 75, 'f'), (1, 73, 'mf'), (1.5, 71, 'mf'), (3, 68, 'mf'),
    (4, 66, 'mf'), (5, 68, 'mf'), (5.5, 71, 'mf'), (6.5, 75, 'f'),
    (8, 78, 'f'), (9, 75, 'mf'), (10, 73, 'mf'), (11, 71, 'mf'),
    (12, 68, 'f'), (14, 66, 'mf'), (15, 63, 'mf'),
    (16, 63, 'mf'), (16.5, 66, 'mf'), (17, 68, 'mf'), (18, 71, 'f'), (19.5, 68, 'mf'),
    (20, 66, 'mf'), (21, 63, 'mf'), (22, 61, 'mf'), (23.5, 63, 'mf'),
    (24, 68, 'f'), (25.5, 71, 'mf'), (26, 75, 'f'), (28, 73, 'mf'), (29, 71, 'mf'), (30, 68, 'mf'), (31, 63, 'mf'),
]
ACCOMP = [51, 56, 54, 59, 51, 56, 61, 63, 51, 56, 54, 59, 51, 56, 54, 51]

# Section A — sparse opening (bars 2–8)
for (bt, m, layer, g) in [(5, 63, 'mf', .32), (7.6, 68, 'mf', .30), (10.2, 75, 'mf', .34), (13.1, 71, 'mf', .30),
                          (17.8, 66, 'mf', .30), (21.2, 63, 'mf', .28), (24.6, 68, 'mf', .32), (27.2, 61, 'mf', .28),
                          (29.7, 63, 'mf', .30)]:
    koto(m, bt * BEAT, layer=layer, gain=g, pan=-0.12)

# Section B — theme, quietly accompanied (bar 9, beat 32)
B0 = 32
for (bt, m, layer) in THEME:
    koto(m, (B0 + bt) * BEAT, layer=layer, gain=(.50 if layer == 'f' else .40), pan=0.12)
for i, m in enumerate(ACCOMP):
    koto(m, (B0 + i * 2) * BEAT, layer='mf', gain=.24, pan=-0.22)

# Section C — xiao sings, koto answers (bar 17, beat 64)
for (bt, m, layer, g) in [(70, 51, 'mf', .26), (72, 63, 'mf', .30), (74.5, 66, 'mf', .26), (78, 71, 'mf', .30),
                          (82, 56, 'mf', .24), (86, 63, 'mf', .28), (90, 66, 'mf', .26), (94, 71, 'mf', .28),
                          (98, 68, 'mf', .27), (100, 75, 'mf', .32), (102, 51, 'mf', .24), (104, 71, 'mf', .28),
                          (106.5, 66, 'mf', .24), (107.5, 63, 'mf', .22)]:
    koto(m, bt * BEAT, layer=layer, gain=g, pan=-0.10)

XIAO_C = [(0, 68, 3, .205), (3, 71, 2, .185), (5, 73, 3, .20), (8, 75, 4, .225), (12, 73, 2, .185),
          (14, 71, 3, .195), (17, 68, 3, .18), (20, 66, 2, .17), (22, 68, 4, .20), (26, 71, 2, .185),
          (28, 75, 4, .22), (32, 73, 2, .19), (34, 71, 2, .18), (36, 68, 4, .175)]
play_xiao_phrase(XIAO_C, 68.0, gain_scale=0.60, pan=0.22)

# Section D — theme returns with xiao drifting above (bar 27, beat 108)
D0 = 108
for (bt, m, layer) in THEME:
    koto(m, (D0 + bt) * BEAT, layer=layer, gain=(.54 if layer == 'f' else .43), pan=0.12)
for i, m in enumerate(ACCOMP):
    koto(m, (D0 + i * 2) * BEAT, layer='mf', gain=.27, pan=-0.22)
XIAO_D = [(2, 75, 5, .155), (8, 73, 4, .145), (14, 71, 4, .14), (20, 68, 5, .15), (26, 75, 5, .16), (32, 71, 4, .12)]
play_xiao_phrase(XIAO_D, D0, gain_scale=0.46, pan=0.20)

# Section E — last light (bar 35, beat 140)
for (bt, m, layer, g) in [(0, 63, 'mf', .32), (2, 75, 'mf', .32), (4.5, 71, 'mf', .28), (8, 68, 'mf', .26),
                          (11, 63, 'mf', .30), (14.5, 51, 'mf', .26), (16, 75, 'mf', .20)]:
    koto(m, (140 + bt) * BEAT, layer=layer, gain=g, pan=0.10)


# ----------------------------------------------------------------------------
# 4) Shimmer particles (soft high bells)
# ----------------------------------------------------------------------------
for k in range(22):
    t = rng.uniform(2, DUR - 6)
    midi = rng.choice([87, 90, 92, 95, 99, 102])  # Eb/Gb/Ab/B high shimmer tones
    f = midi_hz(midi)
    n = int(3.2 * SR)
    tt = np.arange(n, dtype=np.float32) / SR
    env = np.exp(-tt * 1.6) * smoothstep(tt / 0.02)
    sig = (np.sin(TWO_PI * f * tt) + 0.35 * np.sin(TWO_PI * 2.01 * f * tt)) * env * rng.uniform(0.010, 0.022)
    route(sig.astype(np.float32), t, 1.0, rng.uniform(-0.7, 0.7), wet=0.9)


# ----------------------------------------------------------------------------
# 5) Wind bed, bamboo ambience, snow hiss
# ----------------------------------------------------------------------------
t_all = np.arange(N, dtype=np.float32) / SR
for ch in range(2):
    w = rng.standard_normal(N).astype(np.float32)
    deep = bandpass(w, 110, 480, 2)
    mid = bandpass(w, 480, 1700, 2)
    hiss = bandpass(w, 2600, 6500, 2)
    gust = 0.55 + 0.24 * np.sin(TWO_PI * 0.029 * t_all + ch * 1.7) + 0.14 * np.sin(TWO_PI * 0.071 * t_all + 1.2 + ch) \
           + 0.10 * np.sin(TWO_PI * 0.0125 * t_all + 2.2)
    gust = np.clip(gust, 0.12, 1.15)
    bed = deep * gust * 0.060 + mid * gust * 0.022 + hiss * (0.30 + 0.12 * np.sin(TWO_PI * 0.05 * t_all + ch)) * 0.012
    dry[:, ch] += bed.astype(np.float32)

# CC BY 4.0 bamboo grove loop, filtered to a distant winter breeze
bamboo = load('bamboo', fade=0.4, normalize=True)
bamboo = bandpass(bamboo, 160, 1900, 2)
b_len = len(bamboo) - int(1.2 * SR)
cross = int(1.8 * SR)
i = 0
while i < N:
    seg = bamboo[:min(len(bamboo), N - i)].copy()
    if i + len(seg) < N and len(seg) == len(bamboo):
        fade = np.linspace(1, 0, cross)
        seg[-cross:] *= fade
    add(dry, seg, i / SR, 0.42, -0.25)
    add(send, seg, i / SR, 0.16, -0.25)
    i += b_len
# slow amplitude breathing on the ambience is approximated by the wind gust bed.

# ----------------------------------------------------------------------------
# 6) Temple bell, bowl, wind chimes, wooden pulse
# ----------------------------------------------------------------------------
bonsho0 = load('bonsho_0', trim_tail=26.0, fade=0.02)
bonsho1 = load('bonsho_1', trim_tail=26.0, fade=0.02)
for (t, x, g, pan) in [(9.5, bonsho0, .34, -0.18), (35.2, bonsho1, .30, 0.22), (70.6, bonsho0, .26, -0.25),
                       (108.2, bonsho1, .35, 0.15), (142.0, bonsho0, .24, -0.08)]:
    xb = lowpass(x, 5200, 2)
    route(xb, t, g, pan, wet=0.75)

keisu = load('keisu', trim_tail=11.0, fade=0.02)
for (t, g, pan) in [(1.2, .22, 0.25), (26.5, .16, -0.3), (64.5, .20, 0.3), (105.5, .18, -0.2), (138.0, .18, 0.15), (156.0, .22, -0.1)]:
    route(keisu, t, g, pan, wet=0.8)

furin0 = load('furin_0', trim_tail=4.6, fade=0.01)
furin1 = load('furin_1', trim_tail=2.4, fade=0.01)
for k, t in enumerate([4.2, 12.6, 19.8, 30.5, 45.0, 52.4, 62.0, 76.5, 88.0, 96.5, 104.0, 118.5, 127.0, 136.0, 148.5, 158.0]):
    x = furin0 if k % 2 == 0 else furin1
    route(x, t, rng.uniform(.10, .18), rng.uniform(-0.6, 0.6), wet=0.85)

mokugyo = load('mokugyo', trim_tail=1.4, fade=0.01)
mokugyo = lowpass(mokugyo, 900, 2)
for k, beat in enumerate(range(68, 108, 4)):
    route(mokugyo, beat * BEAT, .075 if k % 2 == 0 else .055, -0.12, wet=0.55)


# ----------------------------------------------------------------------------
# 7) Reverb, master, export
# ----------------------------------------------------------------------------
def make_ir(seconds=3.6, tau=2.55):
    n = int(seconds * SR)
    tt = np.arange(n, dtype=np.float32) / SR
    ir = np.zeros((n, 2), dtype=np.float32)
    for ch in range(2):
        noise = rng.standard_normal(n).astype(np.float32)
        env = np.exp(-tt / tau) * (1 - np.exp(-tt * 55))
        noise = lowpass(noise * env, 4600, 2)
        noise[: int(0.012 * SR)] *= np.linspace(0, 1, int(0.012 * SR))
        ir[:, ch] = noise
    # a few early reflections for depth
    for dly, g, ch in [(0.023, .32, 0), (0.031, .26, 1), (0.049, .22, 0), (0.067, .18, 1), (0.097, .13, 0), (0.131, .10, 1)]:
        i = int(dly * SR)
        ir[i, ch] += g
    ir /= np.sqrt((ir ** 2).sum(axis=0, keepdims=True))
    return ir


ir = make_ir()
wet = np.zeros((N, 2), dtype=np.float32)
for ch in range(2):
    conv = fftconvolve(send[:, ch], ir[:, ch], mode='full')[:N]
    wet[:, ch] = conv.astype(np.float32)

mix = dry + wet * 0.88
for ch in range(2):
    mix[:, ch] = highpass(mix[:, ch], 28, 2)
    mix[:, ch] = lowpass(mix[:, ch], 15500, 2)

# gentle glue: soft-knee saturation then fade edges and normalize
peak0 = np.max(np.abs(mix))
mix = np.tanh(mix / max(peak0, 1e-6) * 1.05) / np.tanh(1.05)
fade_in = smoothstep(np.arange(int(1.8 * SR)) / (1.8 * SR))
fade_out = smoothstep(np.arange(int(4.0 * SR))[::-1] / (4.0 * SR))
mix[:len(fade_in)] *= fade_in[:, None]
mix[-len(fade_out):] *= fade_out[:, None]
peak = np.max(np.abs(mix))
mix = mix * (0.92 / peak)
rms = float(np.sqrt(np.mean(mix ** 2)))
print('BUS rms dry=%.4f send=%.4f wet=%.4f' % (np.sqrt(np.mean(dry**2)), np.sqrt(np.mean(send**2)), np.sqrt(np.mean(wet**2))), flush=True)
print(f'MASTER dur={N / SR:.2f}s peak={np.max(np.abs(mix)):.3f} rms={rms:.4f} ({20 * math.log10(rms + 1e-9):.1f} dBFS)')

wav_path = os.path.join(OUT, 'snow_temple_theme.wav')
sf.write(wav_path, mix, SR, subtype='PCM_16')
print('WAV written', round(os.path.getsize(wav_path) / 1048576, 2), 'MB', flush=True)

# MP3 (web asset), 160 kbps stereo
enc = lameenc.Encoder()
enc.set_bit_rate(160)
enc.set_in_sample_rate(SR)
enc.set_channels(2)
enc.set_quality(2)
pcm = (np.clip(mix, -1, 1) * 32767).astype('<i2').tobytes()
mp3 = enc.encode(pcm) + enc.flush()
mp3_path = os.path.join(OUT, 'snow_temple_theme.mp3')
open(mp3_path, 'wb').write(mp3)
print('MP3', round(len(mp3) / 1048576, 2), 'MB', flush=True)
os.remove(wav_path)
print('MUSIC_DONE', flush=True)
