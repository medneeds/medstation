"""Gera os efeitos sonoros dos tutoriais (sem música): sons curtos, limpos e discretos."""
import sys, wave, pathlib
import numpy as np

SR = 48000
OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "public/sfx")
OUT.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(7)


def t(d):
    return np.arange(int(SR * d)) / SR


def env(n, a=0.004, r=0.08):
    x = np.arange(n) / SR
    e = np.minimum(1, x / max(a, 1e-4)) * np.exp(-x / r)
    return e


def lowpass(x, cut):
    # filtro de um polo, simples e suficiente
    a = np.exp(-2 * np.pi * cut / SR)
    y = np.zeros_like(x)
    acc = 0.0
    for i, v in enumerate(x):
        acc = (1 - a) * v + a * acc
        y[i] = acc
    return y


def save(name, x, gain=0.8):
    x = x / (np.max(np.abs(x)) + 1e-9) * gain
    fade = int(SR * 0.004)
    x[-fade:] *= np.linspace(1, 0, fade)
    st = np.stack([x, x], axis=1)
    data = (st * 32767).astype(np.int16)
    with wave.open(str(OUT / f"{name}.wav"), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(data.tobytes())


# clique de interface: transiente curto + corpo grave
n = t(0.07)
click = np.sin(2 * np.pi * 1800 * n) * env(len(n), 0.0005, 0.008) + 0.6 * np.sin(2 * np.pi * 420 * n) * env(len(n), 0.001, 0.02)
save("click", click, 0.55)

# pop suave (elemento entrando)
n = t(0.18)
f = 520 + 380 * np.exp(-n / 0.03)
pop = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(n), 0.002, 0.05)
save("pop", pop, 0.45)

# whoosh: ruído filtrado com varredura e envelope em sino
d = 0.55
n = t(d)
noise = rng.standard_normal(len(n))
seg = 64
cuts = 600 + 3800 * np.sin(np.pi * n / d) ** 2
y = np.zeros_like(noise)
acc = 0.0
for i in range(len(noise)):
    a = np.exp(-2 * np.pi * cuts[i] / SR)
    acc = (1 - a) * noise[i] + a * acc
    y[i] = acc
bell = np.sin(np.pi * n / d) ** 2.2
save("whoosh", y * bell, 0.35)

# tecla de digitação (vários tipos para variar)
for k in range(3):
    n = t(0.05)
    nz = rng.standard_normal(len(n))
    body = np.sin(2 * np.pi * (900 + 260 * k) * n)
    key = (0.7 * nz + body) * env(len(n), 0.0003, 0.006 + 0.002 * k)
    save(f"key{k}", key, 0.22)

# bipe de início de gravação: dois tons ascendentes
n = t(0.12)
b1 = np.sin(2 * np.pi * 880 * n) * env(len(n), 0.003, 0.05)
b2 = np.sin(2 * np.pi * 1320 * n) * env(len(n), 0.003, 0.07)
gap = np.zeros(int(SR * 0.03))
save("rec", np.concatenate([b1, gap, b2]), 0.4)

# chime de sucesso: acorde maior curto com brilho
n = t(1.1)
chime = sum(a * np.sin(2 * np.pi * f * n) * env(len(n), 0.004, dec)
            for f, a, dec in [(784, 1, 0.35), (988, 0.7, 0.3), (1175, 0.55, 0.28), (1568, 0.25, 0.2)])
save("success", chime, 0.42)

# toque de copiar: clique duplo leve
n = t(0.06)
c = np.sin(2 * np.pi * 2200 * n) * env(len(n), 0.0005, 0.006)
save("copy", np.concatenate([c, np.zeros(int(SR * 0.05)), c * 0.8]), 0.4)

# impacto grave suave para abertura e fecho do logo
n = t(1.4)
f = 90 + 60 * np.exp(-n / 0.08)
boom = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(n), 0.002, 0.4)
air = lowpass(rng.standard_normal(len(n)), 2500) * env(len(n), 0.01, 0.25) * 0.6
save("impact", boom + air, 0.5)

print("ok", sorted(p.name for p in OUT.glob("*.wav")))
