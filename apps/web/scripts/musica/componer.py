"""The songs of the dance game: written here as notes, played by fluidsynth and mixed.

    apt install fluidsynth fluid-soundfont-gm ffmpeg   # FluidR3, MIT license
    python componer.py out_dir [cumbia pop cuarteto cancan]      (numpy scipy mido)

`cumbia`, `pop` and `cuarteto` were written for Menduch. `cancan` is the galop from Orpheus in the
Underworld (Jacques Offenbach, 1858), in the public domain, in an arrangement of our own. Every
song begins on its first beat and its steps come in groups of eight: see public/baile/temas.js.
"""
import os
import re
import subprocess
import sys
import tempfile
import wave

import mido
import numpy as np
from scipy import signal

HZ = 44100
SF2 = os.environ.get("SF2", "/usr/share/sounds/sf2/FluidR3_GM.sf2")
AZAR = np.random.default_rng(7)
LETRAS = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
# General MIDI: the percussion
BOMBO, CAJA, PALMAS, HH, HHA, CRASH, PANDERO, CENCERRO = 36, 38, 39, 42, 46, 49, 54, 56
CONGA_T, CONGA, TUMBA, TIMBAL, TIMBAL_G, MARACA, GUIRO, GUIRO_L, TOM_G, TOM = 62, 63, 64, 65, 66, 70, 73, 74, 45, 48


def nota(n):
    m = re.fullmatch(r"([A-G])([#b]?)(\d)", n)
    return LETRAS[m[1]] + {"#": 1, "b": -1, "": 0}[m[2]] + 12 * (int(m[3]) + 1)


def melodia(texto, desde=0.0, fuerza=96, corta=0.92, sube=0):
    """'E5/1 r/.5 D5/.5': each note with how many beats it lasts."""
    r, t = [], desde
    for x in texto.replace("|", " ").split():
        n, d = x.split("/"); d = float(d)
        if n != "r": r += [(t, d * corta, nota(q) + sube, fuerza + (6 if (t % 2) < .01 else 0)) for q in n.split("+")]
        t += d
    return r


ACORDES = {"": (0, 4, 7), "m": (0, 3, 7), "7": (0, 4, 7, 10), "m7": (0, 3, 7, 10)}
def acorde(n, cerca=60):
    """The notes of a chord, as close as can be to `cerca`, so that the hand hardly moves."""
    m = re.fullmatch(r"([A-G][#b]?)(.*)", n); raiz = nota(m[1] + "4") % 12
    return raiz, sorted(min((raiz + i) % 12 + 12 * k for k in range(3, 8) if (raiz + i) % 12 + 12 * k >= cerca - 6) for i in ACORDES[m[2]])


class Tema:
    def __init__(self, bpm, tiempos):
        self.bpm, self.n, self.pistas = bpm, tiempos, {}

    def pista(self, nombre, programa, notas, **k):
        p = self.pistas.setdefault(nombre, dict(programa=programa, notas=[], **k)); p["notas"] += notas

    def tocar(self, p):
        """One instrument, dry."""
        if p["programa"] == "sierra": return sierra(p["notas"], self.bpm, self.n, **p.get("voz", {}))
        mid = mido.MidiFile(ticks_per_beat=480); tr = mido.MidiTrack(); mid.tracks.append(tr)
        ca = 9 if p["programa"] == "golpes" else 0
        tr.append(mido.MetaMessage("set_tempo", tempo=mido.bpm2tempo(self.bpm)))
        if ca == 0: tr.append(mido.Message("program_change", program=p["programa"], channel=0))
        ev = []
        for t, d, n, v in p["notas"]:
            t = max(0, t + AZAR.normal(0, p.get("suelto", .006))); v = int(np.clip(v + AZAR.normal(0, 4), 1, 127))
            ev += [(t, 1, n, v), (t + d, 0, n, 0)]
        ant = 0
        for t, on, n, v in sorted(ev):
            k = round(t * 480); tr.append(mido.Message("note_on" if on else "note_off", note=n, velocity=v, channel=ca, time=k - ant)); ant = k
        with tempfile.TemporaryDirectory() as d:
            mid.save(f"{d}/a.mid")
            subprocess.run(["fluidsynth", "-ni", "-q", "-R", "0", "-C", "0", "-g", "0.6", "-r", str(HZ), "-F", f"{d}/a.wav", SF2, f"{d}/a.mid"], check=True, capture_output=True)
            w = wave.open(f"{d}/a.wav"); x = np.frombuffer(w.readframes(w.getnframes()), np.int16).reshape(-1, 2) / 32768
        return x

    def mezclar(self):
        total = int((self.n * 60 / self.bpm + 2.2) * HZ); seco, eco = np.zeros((total, 2)), np.zeros((total, 2))
        for p in self.pistas.values():
            x = self.tocar(p)[:total]; x = np.pad(x, ((0, total - len(x)), (0, 0)))
            if p.get("hp"): x = signal.sosfilt(signal.butter(2, p["hp"], "high", fs=HZ, output="sos"), x, axis=0)
            if p.get("lp"): x = signal.sosfilt(signal.butter(2, p["lp"], "low", fs=HZ, output="sos"), x, axis=0)
            fuerte = np.sqrt(np.mean(x[np.abs(x).max(1) > .003] ** 2) + 1e-9); x = x / fuerte * .1 * 10 ** (p.get("db", 0) / 20)
            if p.get("bombea"):  # it makes room for the bass drum
                f = (np.arange(total) / HZ * self.bpm / 60) % 1; x = x * (1 - p["bombea"] * np.exp(-f * 5))[:, None]
            a = p.get("lado", 0); x = x * [min(1, 1 - a), min(1, 1 + a)]
            seco += x; eco += x * p.get("eco", .15)
        y = seco + sala(eco)
        # Glue, a soft ceiling and the last seconds fading out.
        e = np.sqrt(signal.sosfilt(signal.butter(1, 6, "low", fs=HZ, output="sos"), (y ** 2).mean(1)).clip(1e-9)); u = .16
        y = y * np.where(e > u, (e / u) ** -.38, 1)[:, None]
        for _ in range(4): y = y / 10 ** ((fuerza(y) + 13.5) / 20); y = np.tanh(y * 1.05) * .93
        fin = np.ones(total); k = int(1.1 * HZ); fin[-k:] = np.linspace(1, 0, k) ** 1.5
        return y * fin[:, None]


def fuerza(y):
    """About what people call LUFS."""
    z = signal.sosfilt(signal.butter(2, 90, "high", fs=HZ, output="sos"), y, axis=0); b = HZ * 2 // 5
    m = np.array([(z[i : i + b] ** 2).mean() for i in range(0, len(z) - b, b)]); return 10 * np.log10(m[m > m.max() / 30].mean() * 2)


def sala(x):
    n = int(1.3 * HZ); t = np.arange(n) / HZ; r = AZAR.normal(size=(n, 2)) * np.exp(-t * 4.6)[:, None]; r[: int(.012 * HZ)] = 0
    r = signal.sosfilt(signal.butter(1, [250, 5200], "band", fs=HZ, output="sos"), r, axis=0); r /= np.sqrt((r ** 2).sum(0))
    return np.stack([signal.fftconvolve(x[:, i], r[:, i])[: len(x)] for i in (0, 1)], 1)


def sierra(notas, bpm, n, brillo=3200, cae=5.0, queda=.45, suelta=.08, voces=5, abre=.005, desafina=.11):
    """A synthesizer: several saws a little out of tune, and a filter that closes as the note dies."""
    b = 60 / bpm; total = int((n * b + 2.2) * HZ); y = np.zeros((total, 2)); cache = {}
    for t0, d, nn, v in notas:
        k = (nn, round(d, 3))
        if k not in cache:
            m = int((d * b + suelta * 3) * HZ); t = np.arange(m) / HZ; o = np.zeros((m, 2)); f0 = 440 * 2 ** ((nn - 69) / 12)
            env = np.minimum(t / abre, 1) * (queda + (1 - queda) * np.exp(-t * cae)) * np.where(t > d * b, np.exp(-(t - d * b) / suelta * 1.6), 1)
            corte = np.minimum(brillo * (.35 + .65 * np.exp(-t * cae)) + f0, 14000)
            for j in range(voces):
                u = (j / (voces - 1) * 2 - 1) if voces > 1 else 0; f = f0 * 2 ** (u * desafina / 12); fase = AZAR.random() * 2 * np.pi; s = np.zeros(m)
                for h in range(1, min(40, int(15000 / f)) + 1): s += np.sin(2 * np.pi * f * h * t + fase * h) / h / np.sqrt(1 + (f * h / corte) ** 4)
                o += s[:, None] * [1 - .6 * max(0, u), 1 + .6 * min(0, u)]
            cache[k] = o * env[:, None] / voces
        i = int(t0 * b * HZ); o = cache[k][: total - i]; y[i : i + len(o)] += o * v / 127
    return y


def golpes(patron, desde, hasta, cada):
    """`patron`: [(beat, sound, strength)], every `cada` beats."""
    return [(t + a, .2, s, f) for t in np.arange(desde, hasta, cada) for a, s, f in patron if t + a < hasta]


def cuenta(t, desde):
    """Four knocks before everybody begins."""
    t.pista("cuenta", "golpes", [(desde + i, .2, 76, 120) for i in range(4)], db=-1, eco=.2)


def cumbia():
    t = Tema(94, 120); V, C1, P, C2 = 8, 40, 72, 88
    verso, estribo = "Am E7 E7 Am Dm Am E7 Am".split(), "Am F C G Am F E7 Am".split()
    arm = [(0, "Am"), (4, "E7")] + [(V + i * 4, a) for i, a in enumerate(verso)] + [(C1 + i * 4, a) for i, a in enumerate(estribo)] + [(P + i * 4, a) for i, a in enumerate("Dm Am E7 Am".split())] + [(C2 + i * 4, a) for i, a in enumerate(estribo)]
    for b, a in arm:
        r, ns = acorde(a, 62); g = 36 + r if r >= 4 else 48 + r
        for m in (0, 2): t.pista("bajo", 33, [(b + m, .8, g, 108), (b + m + 1, .42, g + 7 if g < 45 else g - 5, 96), (b + m + 1.5, .42, g + 12 if g < 43 else g, 100)], db=3.5, eco=.03, lp=2400)
        if b >= 4:
            t.pista("teclas", 16, [(b + i + .5, .2, n, 88) for i in range(4) for n in ns], db=-7, lado=-.35, hp=220, eco=.12)
            t.pista("guitarra", 27, [(b + i + .5, .16, n + 12, 84) for i in range(4) for n in ns[:3]], db=-9, lado=.4, hp=250, eco=.15)
        if b >= C1: t.pista("colchon", 48, [(b, 3.9, n, 70) for n in ns], db=-12, eco=.4, hp=200)
    t.pista("perc", "golpes", golpes([(0, GUIRO_L, 92), (1, GUIRO, 84), (1.5, GUIRO, 92)], 0, 119, 2), db=-6, lado=.25, eco=.1, hp=500)
    t.pista("congas", "golpes", golpes([(0, CONGA_T, 70), (.5, CONGA_T, 60), (1, CONGA, 104), (1.5, TUMBA, 92), (2, CONGA_T, 70), (2.5, CONGA_T, 64), (3, CONGA, 100), (3.5, TUMBA, 104)], 4, 119, 4), db=-4, lado=-.2, eco=.14)
    t.pista("bata", "golpes", golpes([(0, BOMBO, 110), (1, CAJA, 62), (1.5, BOMBO, 74)], V, 119, 2), db=-1, eco=.08)
    t.pista("campana", "golpes", golpes([(0, CENCERRO, 92), (1, CENCERRO, 70), (1.5, CENCERRO, 58)], C1, P, 2) + golpes([(0, CENCERRO, 92), (1, CENCERRO, 70), (1.5, CENCERRO, 58)], C2, 119, 2), db=-13, lado=.3, eco=.12)
    t.pista("redoble", "golpes", [(b + i * .25, .1, TIMBAL if i < 5 else TIMBAL_G, 76 + i * 5) for b in (V - 2, C1 - 2, P - 2, C2 - 2) for i in range(8)], db=-5, eco=.2)
    t.pista("plato", "golpes", [(b, 1, CRASH, 96) for b in (V, C1, C2, 119.99)], db=-9, eco=.3)
    v1 = "A4/.5 C5/.5 E5/1 E5/.5 D5/.5 C5/1 | B4/.5 D5/.5 D5/1 D5/.5 C5/.5 B4/1 | G#4/.5 B4/.5 D5/1 D5/.5 C5/.5 B4/1 | C5/.5 B4/.5 A4/2 r/1"
    v2 = "F5/.5 F5/.5 F5/.5 E5/.5 D5/1 A4/1 | E5/.5 E5/.5 E5/.5 D5/.5 C5/1 A4/1 | D5/.5 C5/.5 B4/.5 G#4/.5 B4/.5 C5/.5 D5/.5 B4/.5 | A4/3 r/1"
    es = "r/.5 E5/.5 E5/.5 D5/.5 E5/.5 C5/1 A4/.5 | r/.5 C5/.5 C5/.5 B4/.5 C5/.5 A4/1.5 | r/.5 G4/.5 C5/.5 D5/.5 E5/.5 E5/.5 F5/.5 E5/.5 | D5/1.5 E5/.5 D5/.5 C5/.5 B4/1 | r/.5 E5/.5 E5/.5 D5/.5 E5/.5 C5/1 A4/.5 | r/.5 C5/.5 C5/.5 B4/.5 C5/.5 A4/1.5 | r/.5 B4/.5 E5/.5 D5/.5 C5/.5 B4/.5 G#4/.5 B4/.5 | A4/2.5 r/1.5"
    ac = dict(db=1.5, eco=.24, lado=.08, hp=180)
    t.pista("acordeon", 21, melodia("E5/.5 D#5/.5 E5/.5 C5/.5 A4/1 r/1 | G#4/.5 B4/.5 D5/.5 C5/.5 B4/1 r/1", 0), **ac)
    t.pista("acordeon", 21, melodia(v1 + "|" + v2, V) + melodia(es, C1, 104) + melodia(es, C2, 108), **ac)
    t.pista("segunda", 21, melodia(es, C2, 84, sube=12), db=-7, eco=.3, lado=-.3, hp=300)
    vi = "r/2.5 A4+C5+E5/.5 A4+C5+E5/.5 r/.5 | r/2.5 G#4+B4+E5/.5 G#4+B4+E5/.5 r/.5"
    t.pista("vientos", 61, [x for b in range(V, C1, 8) for x in melodia(vi, b, 88)], db=-6, eco=.25, lado=-.15)
    for b in (C1, C2): t.pista("vientos", 61, melodia("A4+C5+E5/.4 r/3.6 | A4+C5+F5/.4 r/3.6 | G4+C5+E5/.4 r/3.6 | G4+B4+D5/.4 r/1.6 G4+B4+D5/.5 G4+B4+D5/.5 r/1", b, 96) + melodia("A4+C5+E5/.4 r/3.6 | A4+C5+F5/.4 r/3.6 | G#4+B4+E5/.4 r/3.6", b + 16, 96), db=-6)
    t.pista("flauta", 73, melodia("D5/.5 F5/.5 A5/1 A5/.5 G5/.5 F5/1 | E5/.5 C5/.5 E5/1 A5/2 | G#5/.5 B5/.5 G#5/1 E5/.5 D5/.5 B4/1 | C5/.5 E5/.5 A5/1.5 r/1.5", P, 100), db=1, eco=.35)
    t.pista("vientos", 61, [(120 - .01, .5, n, 110) for n in (57, 69, 72, 76)], db=-6)
    t.pista("bajo", 33, [(119.99, .9, 45, 112)]); cuenta(t, 4); return t


def pop():
    t = Tema(118, 128); V, C1, P, C2 = 16, 48, 80, 96
    vuelta = [(0, "Em"), (4, "C"), (8, "G"), (12, "D")]
    for b0 in range(0, 128, 16):
        for d, a in vuelta:
            b = b0 + d; r, ns = acorde(a, 64); g = 28 + (r - 4) % 12; coro = C1 <= b < P or b >= C2
            if b >= 8 and not P <= b < P + 8: t.pista("bajo", "sierra", [(b + i * .5, .42, g + (12 if i % 2 else 0), 112) for i in range(8)], voz=dict(brillo=900, cae=7, queda=.5, voces=3, desafina=.06), db=2.5, eco=.02, bombea=.55)
            t.pista("colchon", "sierra", [(b, 3.95, n, 80) for n in ns + [ns[0] - 12]], voz=dict(brillo=2600 if coro else 1100, cae=.6, queda=.8, suelta=.2, abre=.04, voces=7, desafina=.2), db=-5, eco=.35, hp=170, bombea=.7)
            ar = [ns[0], ns[1], ns[2], ns[0] + 12, ns[2], ns[1]]
            if b >= V: t.pista("arpegio", "sierra", [(b + i * .25, .2, ar[i % 6] + 12, 70 + 24 * (i % 3 == 0)) for i in range(16)], voz=dict(brillo=3800, cae=14, queda=.1, voces=3), db=-9 if not coro else -7, eco=.4, lado=.25, hp=400, bombea=.35)
    b4 = lambda a, z: golpes([(0, BOMBO, 122)], a, z, 1)
    t.pista("bombo", "golpes", b4(0, 12) + b4(V, P) + b4(C2, 128) + [(127.99, .2, BOMBO, 122)], db=3, eco=.02)
    t.pista("palmas", "golpes", golpes([(1, PALMAS, 110), (1, CAJA, 84)], 8, 127, 2), db=-3, eco=.25)
    t.pista("platos", "golpes", golpes([(0, HH, 54), (.25, HH, 40), (.5, HHA, 84), (.75, HH, 44)], V, P, 1) + golpes([(0, HH, 54), (.25, HH, 40), (.5, HHA, 92), (.75, HH, 44)], C2, 127, 1), db=-10, lado=-.2, hp=3000, eco=.08)
    t.pista("redoble", "golpes", [(b + i * .25, .1, CAJA, 50 + i * 4) for b in (C1 - 4, C2 - 4) for i in range(15)], db=-6, eco=.2)
    t.pista("choque", "golpes", [(b, 1, CRASH, 100) for b in (V, C1, C1 + 16, P, C2, C2 + 16, 127.99)], db=-9, eco=.4)
    ve = "E5/.5 G5/.5 A5/.5 B5/1 A5/.5 G5/1 | E5/.5 G5/.5 A5/.5 G5/1 E5/.5 D5/1 | D5/.5 E5/.5 G5/.5 A5/1 G5/.5 E5/1 | D5/.5 E5/.5 F#5/.5 A5/1.5 r/1"
    co = "B5/.75 B5/.75 A5/.5 B5/.5 D6/1 B5/.5 | A5/.5 G5/1 E5/.5 G5/1 r/1 | B5/.75 B5/.75 A5/.5 B5/.5 D6/1 E6/.5 | D6/.5 B5/1 A5/.5 F#5/1 A5/1"
    c2 = "B5/.75 B5/.75 A5/.5 B5/.5 D6/1 B5/.5 | A5/.5 G5/1 E5/.5 G5/.5 A5/.5 B5/1 | D6/.75 B5/.75 G5/.5 A5/.5 B5/1 G5/.5 | F#5/.5 A5/1 G5/.5 E5/2"
    lead = dict(voz=dict(brillo=5200, cae=3, queda=.6, voces=5, desafina=.14, suelta=.12), db=-1, eco=.32, hp=250, bombea=.2)
    t.pista("canto", "sierra", melodia(ve + "|" + ve, V, 92, .8), voz=dict(brillo=2600, cae=6, queda=.35, voces=3), db=-2, eco=.35, hp=250)
    t.pista("lider", "sierra", melodia(co + "|" + c2, C1, 104) + melodia(co + "|" + c2, C2, 110), **lead)
    t.pista("campanas", 14, melodia("E5/1 B5/1 G5/1 B5/1 | E5/1 C6/1 G5/1 C6/1 | D5/1 B5/1 G5/1 B5/1 | D5/1 A5/1 F#5/2", P, 92), db=-3, eco=.5)
    t.pista("campanas", 14, melodia("E5/1 G5/1 B5/2 | E5/1 G5/1 C6/2 | D5/1 G5/1 B5/2", 0, 84), db=-3)
    t.pista("octava", "sierra", melodia(co + "|" + c2, C2, 90, sube=-12), voz=dict(brillo=2200, cae=3, queda=.6, voces=5), db=-6, eco=.2, lado=-.3)
    t.pista("colchon", "sierra", [(127.99, 1, n, 100) for n in (52, 64, 67, 71)]); t.pista("bajo", "sierra", [(127.99, 1, 28, 118)]); cuenta(t, 12); return t


def cuarteto():
    t = Tema(144, 152); V, C1, P, C2 = 8, 40, 72, 88
    verso, estribo = "D A7 A7 D G D A7 D".split(), "D Bm G A7 D Bm G A7".split()
    arm = [(0, "G"), (4, "A7")] + [(V + i * 4, a) for i, a in enumerate(verso)] + [(C1 + i * 4, a) for i, a in enumerate(estribo)] + [(P + i * 4, a) for i, a in enumerate("Bm F#7 Bm A7".split())] + [(C2 + i * 4, a) for i, a in enumerate(estribo + estribo[:6] + ["G", "D"])]
    for b, a in arm:
        r, ns = acorde(a, 62); g = 36 + r if r >= 4 else 48 + r; q = g + 7 if g < 45 else g - 5
        t.pista("bajo", 33, [(b + i, .7, (g, q)[i // 2 % 2], 112) for i in (0, 2)] + [(b + 3.5, .3, q + 2, 74)], db=3, eco=.03, lp=2200)
        # The tunga-tunga: the left hand on the beat, the right one between.
        t.pista("piano", 1, [(b + i, .3, n, 92) for i in (0, 2) for n in (g + 12,)] + [(b + i + d, .28, n, 100 if not d else 78) for i in (1, 3) for d in (0, .5) for n in ns], db=-2, lado=-.25, hp=150, eco=.14)
        if b >= V: t.pista("guitarra", 27, [(b + i, .2, n + 12, 82) for i in (1, 3) for n in ns[:3]], db=-10, lado=.4, hp=300, eco=.15)
    f = 152 - 1
    t.pista("bata", "golpes", golpes([(0, BOMBO, 112), (1, CAJA, 88), (1.5, CAJA, 40)], 4, f, 2), db=0, eco=.1)
    t.pista("hh", "golpes", golpes([(0, HH, 70), (.5, HH, 48)], 0, f, 1), db=-13, lado=.2, hp=2500, eco=.05)
    t.pista("guiro", "golpes", golpes([(0, GUIRO_L, 84), (1, GUIRO, 88), (1.5, GUIRO, 80)], 0, f, 2), db=-9, lado=.3, hp=600, eco=.1)
    t.pista("tumba", "golpes", golpes([(.5, CONGA_T, 66), (1, CONGA, 96), (1.5, TUMBA, 88)], V, f, 2), db=-7, lado=-.3, eco=.12)
    t.pista("campana", "golpes", golpes([(0, CENCERRO, 96), (1, CENCERRO, 76), (1.5, CENCERRO, 60)], C1, P, 2) + golpes([(0, CENCERRO, 96), (1, CENCERRO, 76), (1.5, CENCERRO, 60)], C2, f, 2), db=-12, lado=.25)
    t.pista("redoble", "golpes", [(b + i * .5, .1, TOM if i < 4 else TOM_G, 84 + i * 4) for b in (V - 2, C1 - 4, P - 4, C2 - 4, C2 + 28) for i in range(4 if b == V - 2 else 8)], db=-5, eco=.2)
    t.pista("plato", "golpes", [(b, 1, CRASH, 100) for b in (V, C1, P, C2, C2 + 32, 151.99)], db=-9, eco=.35)
    ve = "F#4/.5 A4/.5 D5/1 D5/.5 E5/.5 F#5/1 | E5/.5 E5/.5 C#5/1 A4/1 r/1 | G5/.5 G5/.5 E5/1 C#5/.5 D5/.5 E5/1 | F#5/.5 E5/.5 D5/2 r/1 | B4/.5 D5/.5 G5/1 G5/.5 F#5/.5 E5/1 | F#5/.5 F#5/.5 D5/1 A4/1 r/1 | C#5/.5 E5/.5 G5/.5 E5/.5 C#5/1 E5/1 | D5/3 r/1"
    es = "F#5/1 F#5/.5 G5/.5 A5/1 F#5/1 | D5/1 D5/.5 E5/.5 F#5/1 D5/1 | B4/.5 D5/.5 G5/1 F#5/.5 E5/.5 D5/1 | E5/1.5 F#5/.5 E5/1 C#5/1"
    e2 = es.rsplit("|", 2)[0] + "| G5/.5 G5/.5 F#5/.5 E5/.5 D5/1 B4/1 | C#5/.5 E5/.5 G5/.5 E5/.5 C#5/1 A4/1"
    ef = es.rsplit("|", 2)[0] + "| B4/.5 D5/.5 G5/.5 B5/.5 A5/.5 G5/.5 E5/.5 C#5/.5 | D5/3 r/1"
    ac = dict(db=1, eco=.2, lado=.1, hp=180)
    t.pista("acordeon", 21, melodia("B4/.5 D5/.5 G5/.5 B5/.5 A5/.5 G5/.5 E5/1 | C#5/.5 E5/.5 G5/.5 E5/.5 C#5/.5 B4/.5 A4/1", 0, 100) + melodia(es + "|" + e2, C1, 106) + melodia(es + "|" + e2 + "|" + es + "|" + ef, C2, 110), **ac)
    t.pista("violin", 40, melodia(ve, V, 104), db=0, eco=.3, lado=.05, hp=200)
    t.pista("vientos", 61, [x for b in (C1, C1 + 16, C2, C2 + 16, C2 + 32) for x in melodia("r/3 F#4+A4+D5/.5 F#4+A4+D5/.5 | r/3 F#4+B4+D5/.5 F#4+B4+D5/.5 | r/3 G4+B4+D5/.5 G4+B4+D5/.5", b, 100)], db=-5, eco=.22, lado=-.2)
    t.pista("vientos", 61, [x for b in (V, V + 16) for x in melodia("r/4 | r/3 E4+A4+C#5/.5 E4+A4+C#5/.5 | r/4 | r/2.5 F#4+A4+D5/.5 F#4+A4+D5/.5 r/.5", b, 90)], db=-5)
    t.pista("vientos", 61, melodia("B4+D5+F#5/.5 r/.5 B4+D5+F#5/.5 B4+D5+F#5/.5 D5+F#5+B5/1.5 r/.5 | A#4+C#5+F#5/.5 r/.5 A#4+C#5+F#5/.5 A#4+C#5+F#5/.5 C#5+F#5+A#5/1.5 r/.5 | B4+D5+F#5/.5 r/.5 B4+D5+F#5/.5 B4+D5+F#5/.5 D5+F#5+B5/1.5 r/.5 | C#5+E5+A5/.5 C#5+E5+A5/.5 r/3", P, 106), db=-5)
    t.pista("violin", 40, melodia(es + "|" + ef, C2 + 32, 92, sube=12), db=0)
    t.pista("vientos", 61, [(151.99, .6, n, 114) for n in (62, 66, 69, 74)], db=-5); t.pista("bajo", 33, [(151.99, .8, 38, 116)]); cuenta(t, 4); return t


def cancan():
    """Offenbach's galop twice as strong: a brass band with the drums of a disco."""
    t = Tema(138, 144); A1, B1, A2, P, A3 = 8, 40, 64, 96, 112
    tema = ["C", "G7", "C", "C", "G7", "G7", "C", "G7"]; final = tema[:6] + ["G7", "C"]
    otra = ["F", "F", "C", "C", "G7", "G7", "C", "C7"]
    arm = [(i * 2, a) for i, a in enumerate("G7 G7 G7 G7".split())]
    for b in (A1, A2, A3): arm += [(b + i * 2, a) for i, a in enumerate(tema + final)]
    arm += [(B1 + i * 2, a) for i, a in enumerate(otra + otra[:4])] + [(P + i * 2, a) for i, a in enumerate("Am E7 Am E7 Am F G7 G7".split())]
    for b, a in arm:
        r, ns = acorde(a, 64); g = 36 + r if r >= 4 else 48 + r; q = g + 7 if g < 45 else g - 5
        t.pista("tuba", 58, [(b, .5, g, 112), (b + 1, .5, q, 100)], db=-2, eco=.08)
        t.pista("bajo", "sierra", [(b + i * .5, .4, g - 12 + (12 if i % 2 else 0), 108) for i in range(4)], voz=dict(brillo=700, cae=8, queda=.4, voces=3, desafina=.05), db=0, eco=.02, bombea=.5)
        t.pista("trompas", 60, [(b + i + .5, .3, n - 12 * (n > 70), 84) for i in (0, 1) for n in ns[:3]], db=-7, lado=-.3, eco=.2)
        t.pista("cuerdas", 45, [(b + i + .5, .2, n + 12, 88) for i in (0, 1) for n in ns[:3]], db=-9, lado=.35, eco=.25)
    t.pista("bombo", "golpes", golpes([(0, BOMBO, 120)], A1, P, 1) + golpes([(0, BOMBO, 120)], A3, 143, 1), db=1.5, eco=.02)
    t.pista("caja", "golpes", golpes([(.5, CAJA, 52), (1, CAJA, 100), (1.5, CAJA, 52), (1.75, CAJA, 44)], A1, 143, 2), db=-5, eco=.15)
    t.pista("palmas", "golpes", golpes([(1, PALMAS, 108)], A2, 143, 2), db=-4, eco=.25)
    t.pista("pandero", "golpes", golpes([(0, PANDERO, 60), (.5, PANDERO, 92)], A1, 143, 1), db=-12, lado=.3, eco=.1)
    t.pista("redoble", "golpes", [(b + i * .25, .1, CAJA, 48 + i * 4) for b in (A1 - 4, A2 - 4, A3 - 4) for i in range(15)], db=-5, eco=.2)
    t.pista("plato", "golpes", [(b, 1, CRASH, 104) for b in (A1, B1, A2, A3, A3 + 16, 143.99)], db=-8, eco=.35)
    a = "C5/2 | D5/.5 F5/.5 E5/.5 D5/.5 | G5/1 G5/1 | G5/.5 A5/.5 E5/.5 F5/.5 | D5/1 D5/1 | D5/.5 F5/.5 E5/.5 D5/.5 |"
    una, dos = a + "C5/.5 C6/.5 B5/.5 A5/.5 | G5/.5 F5/.5 E5/.5 D5/.5", a + "C5/.5 G5/.5 D5/.5 E5/.5 | C5/1 r/1"
    b_ = "A5/.5 C6/.5 A5/.5 F5/.5 | A5/1 C6/1 | G5/.5 C6/.5 G5/.5 E5/.5 | G5/1 C6/1 | F5/.5 G5/.5 A5/.5 B5/.5 | D6/1 B5/1 |"
    bb = b_ + "C6/.5 B5/.5 C6/.5 G5/.5 | E5/1 r/1 | A5/.5 C6/.5 A5/.5 F5/.5 | A5/1 C6/1 | G5/.5 C6/.5 G5/.5 E5/.5 | G5/.5 A5/.5 B5/1"
    tr = dict(db=1, eco=.22, lado=.05)
    t.pista("trompetas", 56, [x for b in (A1, A2, A3) for x in melodia(una + "|" + dos, b, 106, .8)], **tr)
    t.pista("trompetas", 56, melodia("G5/1 r/.5 G5/.25 G5/.25 G5/1 r/1 | G5/.5 G5/.5 G5/.5 G5/.5", 0, 104, .8), **tr)
    t.pista("flautin", 72, melodia(una + "|" + dos, A2, 92, .8, 12) + melodia(una + "|" + dos, A3, 96, .8, 12) + melodia(bb, B1, 100, .8), db=-1, eco=.28, lado=.2)
    t.pista("clarinete", 71, melodia(bb, B1, 96, .8, -12), db=-3, eco=.2, lado=-.2)
    t.pista("violines", 48, melodia("E5/1 A5/1 | G#5/.5 A5/.5 B5/1 | C6/1 A5/1 | B5/.5 A5/.5 G#5/1 | A5/1 E5/1 | F5/.5 A5/.5 C6/1 | B5/1 A5/1 | G5/2", P, 104, .95), db=1, eco=.35)
    t.pista("sierra", "sierra", melodia(una + "|" + dos, A3, 96, .8), voz=dict(brillo=4200, cae=5, queda=.4, voces=5), db=-6, eco=.25)
    t.pista("trompetas", 56, [(143.99, .6, n, 116) for n in (60, 67, 72, 76)]); t.pista("tuba", 58, [(143.99, .6, 36, 120)]); cuenta(t, 4); return t


if __name__ == "__main__":
    dest = sys.argv[1]; os.makedirs(dest, exist_ok=True)
    for n in sys.argv[2:] or ["cumbia", "pop", "cuarteto", "cancan"]:
        y = globals()[n]().mezclar(); ruta = f"{dest}/{n}.wav"
        with wave.open(ruta, "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(HZ); w.writeframes((np.clip(y, -1, 1) * 32767).astype("<i2").tobytes())
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", ruta, "-c:a", "libmp3lame", "-b:a", "112k", "-map_metadata", "-1", f"{dest}/{n}-1.mp3"], check=True)
        print(n, round(len(y) / HZ, 1), "s", round(fuerza(y), 1), "dB", round(float(np.abs(y).max()), 2), flush=True)
