"""The boxing glove: knuckles to +z, thumb to +x, the same size as the one it replaces."""
import numpy as np
from sdf import A, chain, cone, ell, smax, smin, step, torus


def guante(P):
    x, y, z = P.T
    d = ell(P, (0, 0.014, 0.030), (0.079, 0.070, 0.098))
    d = smin(d, ell(P, (0, 0.000, -0.035), (0.060, 0.056, 0.055)), 0.03)
    dedos = ell(P, (-0.004, -0.030, 0.050), (0.071, 0.046, 0.073))
    d = smin(d, dedos, 0.008)
    pul = chain(P, [(0.050, -0.012, -0.030), (0.080, -0.014, 0.012), (0.076, -0.018, 0.066)], [0.026, 0.0285, 0.0235], 0.02)
    d = smin(d, pul, 0.005)
    puno = cone(P, (0, 0, -0.050), (0, 0, -0.118), 0.050, 0.057)
    puno = smax(puno, -0.136 - z, 0.012)
    d = smin(d, puno, 0.014)
    # Seams: shallow grooves where two pieces of leather meet.
    d = d + 0.0016 * np.exp(-((y - 0.018 - 0.10 * (z - 0.03)) / 0.0022) ** 2) * step(-0.03, 0.0, z)
    d = d + 0.0016 * np.exp(-((z + 0.030 + 0.3 * np.abs(x)) / 0.0022) ** 2) * step(-0.01, 0.01, y)
    # The leather gives a little at the wrist.
    d = d + 0.0010 * np.sin(z * 260 + np.sin(x * 50) * 2) * step(-0.02, -0.045, z) * step(-0.09, -0.06, z)
    cinta = np.maximum(smax(puno - 0.0035, np.abs(z + 0.093) - 0.0165, 0.004), -puno - 0.004)
    a = np.arctan2(x, y)
    ribete = torus(P, (0, 0, -0.131), (0, 0, 1), 0.0535, 0.0062)
    return dict(cuero=d, cinta=cinta, ribete=ribete)


def brazo(P):
    """A forearm with its bandage, going back from the glove, and the arm after it."""
    d = cone(P, (0, 0, -0.10), (0, -0.004, -0.30), 0.037, 0.054)
    d = smin(d, cone(P, (0, -0.004, -0.30), (0, 0, -0.50), 0.054, 0.045), 0.05)
    d = smin(d, ell(P, (0.018, 0.010, -0.30), (0.040, 0.044, 0.11)), 0.03)
    d = smin(d, cone(P, (0, 0, -0.50), (0, 0, -1.05), 0.046, 0.066), 0.03)
    z = P[:, 2] + 0.25 * P[:, 0]
    v = smax(d - 0.0035 + 0.0012 * np.abs(((z * 55) % 1) - 0.5) * 2, -0.20 - P[:, 2], 0.004)
    return dict(piel=d, venda=v)
