"""Hands. Fingers to +y, palm to +z, thumb to +x: a right hand seen from its palm has its thumb there, so
the other one is this one in a mirror. The wrist is at the origin; in the fist, so is what it holds."""
import numpy as np
from sdf import A, chain, cone, ell, smax, smin, step, torus

# Where each finger starts, which way it leans, how long and how thick. From the index to the little one.
DEDOS = [(0.027, 0.078, 0.10, 0.066, 0.0102), (0.0095, 0.083, 0.02, 0.073, 0.0106), (-0.0085, 0.080, -0.06, 0.067, 0.0101), (-0.0255, 0.072, -0.16, 0.053, 0.0090)]
TINTES = ["#2f9e55", "#7a3fa0", "#e8791d", "#f2b92f", "#d5362c"]


def dedo(P, x, y, inclina, largo, r, dobla=0.35, z=0.0):
    """Three bones that bend towards the palm."""
    p = [A(x, y, z)]
    a = 0.10
    for k in (0.44, 0.31, 0.25):
        d = A(np.sin(inclina) * np.cos(a), np.cos(inclina) * np.cos(a), np.sin(a))
        p.append(p[-1] + d * largo * k)
        a += dobla
    d = chain(P, p, [r, r * 0.97, r * 0.92, r * 0.80], 0.004)
    for q in p[1:3]:  # knuckles
        d = smin(d, ell(P, q + A(0, 0, -0.001), (r * 1.04, r * 0.8, r * 1.02)), 0.006)
    return d, p


def abierta(P):
    d = ell(P, (0.001, 0.046, 0.0), (0.038, 0.044, 0.0165))
    d = smin(d, cone(P, (0, -0.035, 0), (0, 0.012, 0), 0.0255, 0.0250, ((0, 0, 1), 0.80)), 0.025)
    d = smin(d, ell(P, (0.021, 0.030, 0.009), (0.018, 0.027, 0.014)), 0.012)  # below the thumb
    d = smin(d, ell(P, (-0.022, 0.030, 0.007), (0.013, 0.028, 0.012)), 0.012)
    d = smax(d, -ell(P, (0, 0.050, 0.032), (0.018, 0.026, 0.016)), 0.014)
    pu = chain(P, [(0.020, 0.018, 0.004), (0.042, 0.044, 0.014), (0.053, 0.066, 0.020), (0.058, 0.082, 0.024)], [0.0150, 0.0120, 0.0112, 0.0090], 0.006)
    d = smin(d, pu, 0.014)
    for x, y, i, l, r in DEDOS:
        e, _ = dedo(P, x, y, i, l, r)
        d = smin(d, e, 0.0075)
    return dict(piel=d)


def puno(P):
    """Closed round a handle that runs along y."""
    d = ell(P, (0.0, 0.002, -0.020), (0.032, 0.042, 0.023))
    d = smin(d, ell(P, (-0.010, -0.014, -0.010), (0.030, 0.034, 0.030)), 0.02)
    for k, y in enumerate((0.030, 0.0105, -0.009, -0.0275)):
        r = (0.0112, 0.0116, 0.0110, 0.0098)[k]
        R = 0.0245 - 0.0015 * (k == 3)
        # From the back of the hand round the front, and in to the palm.
        pts = [(R * np.sin(a) * 1.08, y + 0.002 * np.cos(a), R * np.cos(a) - 0.001) for a in np.linspace(-2.5, 1.15, 8)]
        d = smin(d, chain(P, pts, [r * 1.08] * 3 + [r] * 4 + [r * 0.85], 0.004), 0.0045)
    pu = chain(P, [(0.022, 0.012, -0.022), (0.034, 0.030, 0.000), (0.024, 0.040, 0.022), (0.006, 0.038, 0.032)], [0.014, 0.0125, 0.0115, 0.0092], 0.006)
    return dict(piel=smin(d, pu, 0.006))


def rosado(n, P, N):
    """Redder where the blood shows: tips, knuckles and palm."""
    if n == "puno":
        return 0.45 * step(0.2, 0.9, N[:, 2]) * step(0.02, 0.03, np.abs(P[:, 0])) + 0.25 * step(0.3, 0.9, -N[:, 2])
    k = 0.55 * step(0.1, 0.8, N[:, 2])
    for x, y, i, l, r in DEDOS:
        _, p = dedo(P[:1], x, y, i, l, r)
        for q, f in ((p[3], 0.7), (p[1], 0.35)):
            k = np.maximum(k, f * np.exp(-((P - q) ** 2).sum(1) / 0.011**2))
    return k


def arquero(P):
    """The goalkeeper's glove: fat fingers, white palm and a wide strap."""
    d = ell(P, (0.0, 0.052, 0.0), (0.066, 0.068, 0.030))
    d = smin(d, ell(P, (0.030, 0.030, 0.010), (0.032, 0.040, 0.026)), 0.02)
    for (x, y, i, l, r) in DEDOS:
        e, p = dedo(P, x * 1.66, y * 1.22, i * 1.25, l * 1.5, 0.0178 if r > 0.0095 else 0.0162, 0.24)
        d = smin(d, e, 0.006)
    d = smin(d, chain(P, [(0.034, 0.024, 0.004), (0.072, 0.060, 0.014), (0.092, 0.100, 0.020)], [0.026, 0.0205, 0.0170], 0.01), 0.014)
    # Sewn channels on the back, across each finger and along the hand.
    atras = step(0.004, -0.004, P[:, 2])
    d = d + 0.0016 * atras * np.exp(-((((P[:, 1] + 0.25 * np.abs(P[:, 0])) * 42) % 1 - 0.5) / 0.10) ** 2) * step(0.10, 0.11, P[:, 1])
    d = d + 0.0014 * atras * np.exp(-((np.abs(P[:, 0]) - 0.036 - 0.1 * (P[:, 1] - 0.05)) / 0.0022) ** 2) * step(0.115, 0.10, P[:, 1])
    muneca = cone(P, (0, -0.090, 0), (0, 0.010, 0), 0.046, 0.044, ((0, 0, 1), 0.78))
    muneca = smax(muneca, -0.088 - P[:, 1], 0.008)
    d = smin(d, muneca, 0.02)
    goma = np.maximum(d - 0.0022, 0.004 - P[:, 2] + 0.0025 * np.sin(P[:, 1] * 60) * 0)
    goma = np.maximum(goma, 0.004 - P[:, 1])
    cinta = np.maximum(muneca - 0.0045, smax(np.abs(P[:, 1] + 0.045) - 0.021, -P[:, 2] * 0 - 1, 0.004))
    ribete = np.maximum(muneca - 0.0035, np.abs(P[:, 1] + 0.083) - 0.005)
    return dict(tela=d, goma=goma, cinta=cinta, ribete=ribete)


def antebrazo(P):
    """From the wrist, at the origin, down to past the elbow: what each one sees of their own arm."""
    d = cone(P, (0, 0.012, 0), (0, -0.10, 0), 0.0250, 0.0290, ((0, 0, 1), 0.82))
    d = smin(d, cone(P, (0, -0.08, 0), (0, -0.26, -0.004), 0.0290, 0.0440), 0.03)
    d = smin(d, ell(P, (0.012, -0.20, 0.006), (0.038, 0.085, 0.040)), 0.03)
    return dict(piel=smin(d, cone(P, (0, -0.26, -0.004), (0, -0.46, 0), 0.0440, 0.0400), 0.04))


def paleta(P):
    """The ping pong bat: blade to +y, its rubber to +z, and the handle round the origin."""
    x, y, z = P.T
    y = y - 0.108
    aro = np.hypot(x / 1.0, y / 1.06) - 0.0775
    cuello = smax(np.abs(x) - 0.0135 - 0.9 * np.maximum(0, y + 0.083) , np.abs(y + 0.078) - 0.030, 0.006)
    forma = smin(aro, cuello, 0.018)
    madera = smax(forma, np.abs(z) - 0.0034, 0.0016)
    corte = -(y + 0.056 - 1.6 * x * x)
    goma = smax(smax(forma + 0.0022, corte, 0.003), np.abs(z - 0.0058) - 0.0028, 0.0014)
    negra = smax(smax(forma + 0.0022, corte, 0.003), np.abs(z + 0.0058) - 0.0028, 0.0014)
    Y = P[:, 1]
    k = np.clip((0.045 - Y) / 0.10, 0, 1)
    mango = smax(np.hypot(x / (1.0 + 0.16 * k * k), z * 1.28) - 0.0158, np.abs(Y + 0.012) - 0.056, 0.005)
    canto = np.maximum(smax(forma - 0.0008, np.abs(z) - 0.0062, 0.001), -(y + 0.052))
    return dict(madera=madera, goma1=goma, goma2=negra, mango=mango, canto=np.maximum(canto, -forma - 0.004))
