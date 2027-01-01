"""Solids described by distance: every shape is a function from points (n, 3) to how far they are from
its surface, negative inside. They blend into each other, which is what makes a body look like one."""

import numpy as np
from skimage.measure import marching_cubes


def A(*v):
    return np.array(v, np.float32)


def sphere(p, c, r):
    return np.linalg.norm(p - A(*c), axis=1) - r


def ell(p, c, r, rot=None):
    q = p - A(*c)
    if rot is not None:
        q = q @ rot
    r = A(*r)
    k0 = np.linalg.norm(q / r, axis=1)
    k1 = np.linalg.norm(q / (r * r), axis=1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-9)


def cone(p, a, b, ra, rb, flat=None):
    """A round cone from a to b. `flat`: (axis, k) squashes it along a direction."""
    a, b = A(*a), A(*b)
    q = p - a
    ba = b - a
    if flat is not None:
        n = A(*flat[0])
        n = n / np.linalg.norm(n)
        q = q + np.outer(q @ n, n) * (1 / flat[1] - 1)
        ba = ba + n * (ba @ n) * (1 / flat[1] - 1)
    t = np.clip(q @ ba / (ba @ ba), 0, 1)
    return np.linalg.norm(q - np.outer(t, ba), axis=1) - (ra + (rb - ra) * t)


def chain(p, pts, rs, k=0.0, flat=None):
    d = None
    for i in range(len(pts) - 1):
        e = cone(p, pts[i], pts[i + 1], rs[i], rs[i + 1], flat)
        d = e if d is None else (smin(d, e, k) if k else np.minimum(d, e))
    return d


def box(p, c, h, r=0.0, rot=None):
    q = p - A(*c)
    if rot is not None:
        q = q @ rot
    q = np.abs(q) - (A(*h) - r)
    return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r


def torus(p, c, n, R, r, sq=1.0):
    """A ring around axis n; sq squashes its tube along the axis."""
    q = p - A(*c)
    n = A(*n) / np.linalg.norm(n)
    h = q @ n
    w = np.linalg.norm(q - np.outer(h, n), axis=1) - R
    return np.hypot(w, h / sq) - r


def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k / 4


def smax(a, b, k):
    return -smin(-a, -b, k)


def union(k, *ds):
    d = ds[0]
    for e in ds[1:]:
        d = smin(d, e, k)
    return d


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def rot(axis, a):
    c, s = np.cos(a), np.sin(a)
    m = {
        "x": [[1, 0, 0], [0, c, -s], [0, s, c]],
        "y": [[c, 0, s], [0, 1, 0], [-s, 0, c]],
        "z": [[c, -s, 0], [s, c, 0], [0, 0, 1]],
    }[axis]
    return np.array(m, np.float32)


def many(f, p, n=200000):
    return np.concatenate([f(p[i : i + n]) for i in range(0, len(p), n)])


def mesh(f, lo, hi, h, block=8):
    """Surface of f. Looks first at a coarse grid and then only where the surface goes by."""
    lo, hi = np.array(lo, np.float32), np.array(hi, np.float32)
    nb = np.ceil((hi - lo) / (h * block)).astype(int)
    n = nb * block + 1
    vol = np.full(n, 1.0, np.float32)
    g = np.stack(np.meshgrid(*[np.arange(k) for k in nb], indexing="ij"), -1).reshape(-1, 3)
    d = many(f, (lo + (g + 0.5) * block * h).astype(np.float32))
    near = np.abs(d) < block * h * 1.25
    full = vol[:-1, :-1, :-1].reshape(nb[0], block, nb[1], block, nb[2], block)
    for (i, j, k), v in zip(g[~near], d[~near]):
        full[i, :, j, :, k, :] = v
    o = np.stack(np.meshgrid(*[np.arange(block)] * 3, indexing="ij"), -1).reshape(-1, 3)
    gn = g[near]
    for s in range(0, len(gn), 400):
        part = gn[s : s + 400]
        idx = part[:, None] * block + o[None]
        v = f((lo + idx.reshape(-1, 3) * h).astype(np.float32)).reshape(len(part), -1)
        for (i, j, k), w in zip(part, v):
            full[i, :, j, :, k, :] = w.reshape(block, block, block)
    v, t, _, _ = marching_cubes(vol, 0.0, spacing=(h, h, h))
    return v + lo, t


def normals(f, p, e=0.0007):
    k = np.array([[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]], np.float32)
    g = sum(many(f, (p + d * e).astype(np.float32))[:, None] * d for d in k)
    return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
