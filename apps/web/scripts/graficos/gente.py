"""The people of Menduch, as solids: a body in a boxing stance, with a big head that can be read from
far away. `persona(p)` gives a dict of parts, each with its distance and its colour."""

import numpy as np
from scipy.spatial import cKDTree
from sdf import A, box, cone, chain, ell, rot, sphere, smax, smin, step, torus, union

CADERA = A(0, 0.86, 0)
CAB = A(0, 0.86 + 0.578, 0.014)  # where the head starts
GRANDE = 1.12  # and how much bigger it is made
OJO, R_OJO = (0.0385, 0.1235, 0.0725), 0.0262  # in head units


def color(h):
    """sRGB '#rrggbb' as 0..1."""
    return np.array([int(h[i : i + 2], 16) for i in (1, 3, 5)], np.float32) / 255


def doblar(ini, fin, a, b, polo):
    """The same as in persona.js: where the elbow or the knee goes."""
    d = fin - ini
    l = np.clip(np.linalg.norm(d), abs(a - b) + 0.01, a + b - 0.004)
    d = d / np.linalg.norm(d)
    k = (a * a - b * b + l * l) / (2 * l)
    s = polo - d * (polo @ d)
    s = s / np.linalg.norm(s)
    return ini + d * k + s * np.sqrt(max(0, a * a - k * k)), ini + d * l


def huesos(p):
    """Joints in the resting pose. Right hand first (-x), as in the game."""
    an = p.get("ancho", 1)
    r = {}
    for i, l in enumerate((-1, 1)):
        h = CADERA + A(l * 0.175 * an, 0.44, 0)
        # In guard; or, for the public, quiet or cheering.
        alto, bajo = {"quieto": (A(l * 0.22, -0.95, 0.12), A(-l * 0.45, -0.1, 0.8)),
                      "festejo": (A(l * 0.62, 0.72, 0.12), A(-l * 0.12, 0.95, 0.18))}.get(
            p.get("pose"), (A(l * 0.5, -0.85, -0.05), A(-l * 0.25, 0.55, 0.8)))
        # Loose sleeves need room: with the arms down they would come out stuck to the ribs.
        if p.get("ropa") and not p.get("pose"): alto, bajo = A(l * 0.95, -0.66, 0.02), A(l * 0.72, -0.42, 0.5)
        d = alto
        codo = h + d / np.linalg.norm(d) * 0.27
        d = bajo
        r[f"hombro{i}"], r[f"codo{i}"] = h, codo
        r[f"mano{i}"] = codo + d / np.linalg.norm(d) * 0.25
        c = A(l * 0.085, 0.80, 0)
        rod, tob = doblar(c, A(l * 0.2, 0.075, -0.02), 0.42, 0.42, A(l * 0.25, 0, 1))
        r[f"cadera{i}"], r[f"rodilla{i}"], r[f"tobillo{i}"] = c, rod, tob
    return r


def cabeza(p, P):
    """The bare head, in its own units: 0 is the top of the neck, +z the face."""
    q = (P - CAB) / GRANDE
    s = q.copy()
    s[:, 0] = np.abs(s[:, 0])  # both sides at once
    g = p.get("cara", {})
    j = g.get("mandibula", 1)
    d = ell(s, (0, 0.134, -0.008), (0.099, 0.103, 0.108))
    d = smin(d, ell(s, (0, 0.078, 0.022), (0.078 * (0.5 + 0.5 * j), 0.074, 0.074)), 0.05)
    d = smin(d, sphere(s, (0.040 * j, 0.040, 0.030), 0.034 * j), 0.045)  # jaw
    d = smin(d, ell(s, (0, 0.022, 0.060), (0.026 * j, 0.019, 0.022)), 0.03)  # chin
    d = smin(d, ell(s, (0.046, 0.088, 0.068), (0.027, 0.021, 0.024)), 0.03)  # cheek
    d = smin(d, cone(s, (0.012, 0.149, 0.099), (0.060, 0.149, 0.074), 0.013, 0.012), 0.022)  # brow
    d = smax(d, -ell(s, (0.040, 0.124, 0.112), (0.027, 0.021, 0.024)), 0.018)  # socket
    n = g.get("nariz", 1)
    d = smin(d, cone(s, (0, 0.139, 0.099), (0, 0.101, 0.117), 0.0075, 0.010 * n), 0.014)
    d = smin(d, ell(s, (0, 0.094, 0.120), (0.0155 * n, 0.0125 * n, 0.0145)), 0.010)
    d = smin(d, ell(s, (0.0135 * n, 0.090, 0.109), (0.009, 0.008, 0.011)), 0.007)
    d = smax(d, -ell(s, (0.0065 * n, 0.083, 0.116), (0.0035, 0.003, 0.005)), 0.004)  # nostril
    # Muzzle, lips and the open mouth between them.
    d = smin(d, ell(s, (0, 0.058, 0.076), (0.034, 0.023, 0.022)), 0.025)
    d = smax(d, -cone(s, (0, 0.074, 0.110), (0, 0.082, 0.114), 0.003, 0.003), 0.008)
    lab = g.get("labios", 1)
    sup = chain(s, [(0, 0.0650, 0.0975), (0.011, 0.0662, 0.0965), (0.0365, 0.0625, 0.0800)],
                [0.0060 * lab, 0.0058 * lab, 0.0026], 0.004)
    inf = chain(s, [(0, 0.0478, 0.0965), (0.013, 0.0490, 0.0945), (0.0365, 0.0618, 0.0798)],
                [0.0072 * lab, 0.0066 * lab, 0.0026], 0.004)
    hueco = ell(s - A(0, 1, 0) * (s[:, :1] ** 2 * 3.5), (0, 0.0568, 0.092), (0.0290, 0.0058, 0.024))
    d = smax(d, -hueco, 0.003)
    boca = smax(smin(sup, inf, 0.001), -hueco, 0.0015)
    # Lids: a skin over the eyeball, open like an almond.
    d = smin(d, sphere(s, OJO, R_OJO + 0.0032), 0.007)
    d = np.maximum(d, -sphere(s, OJO, R_OJO + 0.0004))
    ab = g.get("ojos", 1)
    w = rot("z", 0.10)
    d = smax(d, -ell(s, (OJO[0] + 0.001, OJO[1] + 0.001, 0.103), (0.0235, 0.0160 * ab, 0.030), w), 0.0025)
    # Ears: a shell with a fold.
    R = rot("y", -0.45)
    o = ell(s, (0.103, 0.112, -0.010), (0.011, 0.028, 0.019), R)
    o = smax(o, -ell(s, (0.113, 0.114, -0.004), (0.008, 0.019, 0.012), R), 0.006)
    o = smin(o, ell(s, (0.104, 0.108, -0.003), (0.007, 0.011, 0.007), R), 0.006)
    d = smin(d, o, 0.008)
    return q, s, d * GRANDE, boca * GRANDE, hueco * GRANDE


def pelo(p, q, s, d):
    """Hair, in head units; None for a shaven head. `d` is the head itself."""
    t = p["peinado"]
    casco = ell(q, (0, 0.139, -0.014), (0.1055, 0.1075, 0.113))
    frente = s[:, 1] + 0.05 * step(0.03, 0.10, s[:, 0]) * 0.6
    if t == "rulos":
        # The hairline in front and above the ears.
        borde = smin(0.184 - frente, q[:, 2] - 0.022, 0.02)
        nuca = 0.062 - s[:, 1]
        out = smax(smax(casco - 0.004, borde, 0.01), nuca, 0.012)
        # Only the dots close to the scalp can touch a curl.
        cerca = np.nonzero(np.abs(casco) < 0.04)[0]
        if len(cerca) == 0:
            return out
        w = out[cerca]
        arbol = cKDTree(q[cerca])
        rng = np.random.default_rng(4)
        for i in range(330):
            y = 1 - (i / 330) * 1.55
            a = i * 2.39996
            r = np.sqrt(max(0, 1 - y * y))
            c = A(np.cos(a) * r, y, np.sin(a) * r)
            eje, gordo = A(*rng.normal(size=3)) * 0.35 + c, 0.0105 + rng.random() * 0.003
            if c[2] > 0.20 and c[1] < 0.50 + 0.25 * abs(c[0]):
                continue
            if c[2] > -0.1 and c[1] < 0.06 or c[1] < -0.52:
                continue
            # Each curl is a small ring lying on the head.
            m = A(0, 0.139, -0.014) + c * A(0.109, 0.113, 0.117)
            k = arbol.query_ball_point(m, 0.034)
            if k:
                w[k] = smin(w[k], torus(q[cerca[k]], m, eje, gordo, 0.0078), 0.005)
        out[cerca] = w
        return out
    if t == "rodete":
        borde = smin(smax(0.186 - 0.11 * step(0.03, 0.1, s[:, 0]) - s[:, 1], q[:, 2] - 0.090, 0.01), q[:, 2] - 0.015, 0.02)
        nuca = 0.070 - 0.5 * np.maximum(0, -q[:, 2] - 0.06) - s[:, 1]
        out = smax(smax(casco - 0.002, borde, 0.012), nuca, 0.012)
        # Combed back: grooves that run from the forehead to the bun.
        a = np.arctan2(q[:, 0], q[:, 1] - 0.10)
        out = out + 0.0016 * np.sin(a * 34 + 3 * np.sin(a * 5)) * step(0.03, 0.06, q[:, 1] - 0.10)
        c = A(0, 0.262, -0.060)
        r = q - c
        out = smin(out, ell(q, (0, 0.238, -0.050), (0.030, 0.020, 0.030)), 0.012)
        bun = ell(q, c, (0.046, 0.039, 0.045))
        b = np.arctan2(r[:, 2], r[:, 0])
        bun = bun + 0.0026 * np.sin(b * 3 + r[:, 1] * 190)
        if not p.get("sinRodete"):
            out = smin(out, bun, 0.004)
        for l in (-1, 1):  # two loose locks in front of the ears
            out = smin(out, chain(q, [(l * 0.088, 0.165, 0.040), (l * 0.099, 0.125, 0.036),
                                      (l * 0.090, 0.082, 0.044), (l * 0.094, 0.062, 0.050)],
                                  [0.010, 0.008, 0.006, 0.0015], 0.004), 0.006)
        return out
    if t == "pelado":
        # What is left: a band around the back, cut short, and the sideburns.
        banda = smax(smax(casco + 0.0015, s[:, 1] - 0.150 - 0.2 * np.maximum(0, -q[:, 2]) * 0.3, 0.008),
                     q[:, 2] - 0.012, 0.008)
        out = smax(banda, 0.060 - s[:, 1], 0.010)
        return smin(out, smax(chain(s, [(0.0955, 0.14, 0.012), (0.0915, 0.088, 0.020)],
                                    [0.009, 0.006]), casco - 0.004, 0.004), 0.006)
    # 'jopo': short at the sides, locks combed up and back.
    borde = smin(0.184 - s[:, 1], q[:, 2] - 0.022, 0.02)
    out = smax(smax(casco, borde, 0.01), 0.058 - s[:, 1], 0.012)
    for k in range(17):
        u = k / 16 - 0.5
        f = (k * 7) % 5 / 5
        ini = A(u * 0.150, 0.205 - u * u * 0.18, 0.070 - u * u * 0.20)
        alto = 0.030 + 0.012 * f - u * u * 0.05
        out = smin(out, chain(q, [ini, ini + A(0.012, alto, 0.008), ini + A(0.028, alto * 1.1, -0.035),
                                  ini + A(0.030, alto * 0.7, -0.090)],
                              [0.014, 0.016, 0.014, 0.004], 0.006), 0.005)
    return out


def sueltas(p, P):
    """What the game moves on its own: eyebrow and upper lid of the left eye (+x), in head units."""
    g = p.get("cara", {})
    e = g.get("cejas", 1)
    c = chain(P, [(0.013, 0.1560, 0.1075), (0.036, 0.1620, 0.1035), (0.068, 0.1530, 0.0800)],
              [0.0064 * e, 0.0070 * e, 0.0030 * e], 0.004)
    lid = np.maximum(sphere(P, OJO, R_OJO + 0.0016), -sphere(P, OJO, R_OJO + 0.0003))
    return c, np.maximum(lid, -(P[:, 1] - OJO[1]))


def persona(p):
    """Gives f(P) -> dict name -> distance. The order matters only for who wins a tie."""
    H = huesos(p)
    an = p.get("ancho", 1)
    fz = p.get("fuerza", 1)  # muscle
    pz = p.get("panza", 1)
    cd = p.get("cadera", 1)
    mujer = p.get("mujer", False)
    Y = 0.86

    def cuerpo(P):
        s = P.copy()
        s[:, 0] = np.abs(s[:, 0])
        d = ell(s, (0, Y + 0.335, -0.008), (0.158 * an, 0.150, 0.108))  # ribs
        d = smin(d, ell(s, (0, Y + 0.13, 0.002), (0.128 * an * (0.94 if mujer else 1), 0.15, 0.094)), 0.08)
        if pz > 1:
            d = smin(d, ell(s, (0, Y + 0.15, 0.032), (0.135 * an, 0.135, 0.105 * pz)), 0.07)
        d = smin(d, ell(s, (0.03, Y + 0.0, -0.004), (0.120 * an * cd, 0.10, 0.104)), 0.06)
        h = H["hombro1"]
        d = smin(d, cone(s, (0.045, Y + 0.478, -0.018), h + A(-0.02, 0.012, -0.006), 0.046 * fz, 0.046), 0.06)
        d = smin(d, cone(s, (0, Y + 0.42, -0.012), (0, Y + 0.64, 0.010), 0.060 * (0.5 + fz / 2), 0.050 * (0.45 + fz * 0.55)), 0.04)
        if mujer:
            d = smin(d, ell(s, (0.050 * an, Y + 0.345, 0.066), (0.058, 0.052, 0.042)), 0.06)
        else:
            d = smin(d, ell(s, (0.068 * an, Y + 0.370, 0.074), (0.066 * an, 0.044, 0.030 * fz)), 0.022)
        return d

    def brazos(P, d):
        """Deltoid, biceps and forearm, joined to the torso `d`."""
        for i in (0, 1):
            a, c, m = H[f"hombro{i}"], H[f"codo{i}"], H[f"mano{i}"]
            l = -1 if i == 0 else 1
            b = ell(P, a + (c - a) * 0.10 + A(l * 0.006, 0.004, 0), (0.058 * fz, 0.062 * fz, 0.057 * fz))
            b = smin(b, cone(P, a, c, 0.046 * fz, 0.036 * (0.4 + 0.6 * fz)), 0.03)
            n = np.cross(c - a, m - c)
            fr = np.cross(n, c - a)
            fr = fr / np.linalg.norm(fr)
            me = a + (c - a) * 0.56
            b = smin(b, ell(P, me + fr * 0.016, (0.036 * fz, 0.056, 0.036 * fz)), 0.025)
            b = smin(b, ell(P, me - fr * 0.014, (0.034 * fz, 0.060, 0.034 * fz)), 0.025)
            e = cone(P, c, m, 0.037 * (0.4 + 0.6 * fz), 0.026)
            e = smin(e, cone(P, c + (m - c) * 0.16, c + (m - c) * 0.42, 0.041 * fz, 0.035 * fz), 0.03)
            b = smin(b, e, 0.018)
            if p.get("pose"):  # bare fists
                b = smin(b, ell(P, m + (m - c) * 0.10, (0.036, 0.040, 0.036)), 0.012)
            d = smin(d, b, 0.028)
        return d

    def piernas(P):
        d = None
        for i in (0, 1):
            c, r, t = H[f"cadera{i}"], H[f"rodilla{i}"], H[f"tobillo{i}"]
            b = cone(P, c, r, 0.094 * (0.5 + fz / 2), 0.055)
            b = smin(b, sphere(P, r + A(0, 0.004, 0.010), 0.044), 0.02)
            b = smin(b, cone(P, r, t, 0.049, 0.036), 0.02)
            b = smin(b, ell(P, r + (t - r) * 0.32 + A(0, 0, -0.022), (0.047 * fz, 0.095, 0.047 * fz)), 0.03)
            d = b if d is None else smin(d, b, 0.02)
        return d

    def botas(P, alta=True):
        d = suela = cord = None
        cana, tope = (0.36, 0.40) if alta else (0.10, 0.125)
        for i, l in enumerate((-1, 1)):
            t = H[f"tobillo{i}"]
            R = rot("y", l * 0.25)
            q = (P - A(t[0], 0, -0.02)) @ R
            k = H[f"rodilla{i}"]
            b = cone(P, t + (k - t) * 0.02, t + (k - t) * cana, 0.045, 0.051 if alta else 0.046)
            b = smax(b, -((t + (k - t) * tope)[1] - P[:, 1]), 0.006)
            b = smin(b, ell(q, (0, 0.044, 0.060), (0.050, 0.042, 0.105)), 0.035)
            b = smin(b, ell(q, (0, 0.050, -0.022), (0.044, 0.046, 0.046)), 0.02)
            b = smax(b, 0.014 - P[:, 1], 0.006)
            so = np.maximum(smax(b - 0.006, P[:, 1] - 0.026, 0.004), 0.001 - P[:, 1])
            u = np.clip((q[:, 1] - 0.065) / 0.15, 0, 1)
            z = 0.030 + 0.062 * (1 - u) ** 2.2
            lz = np.full(len(P), 1.0, np.float32)
            for n in range(7 if alta else 4):
                v = n / 6 if alta else n / 3
                zz = 0.034 + 0.066 * (1 - v) ** 2.2 if alta else 0.098 - 0.042 * v
                yy = 0.074 + v * 0.13 if alta else 0.080 + v * 0.024
                lean = (k - t) / np.linalg.norm(k - t) * (yy - t[1])
                c = A(t[0] + lean[0], yy, -0.02 + lean[2] + zz * 0.98)
                lz = np.minimum(lz, cone(P, c + A(-0.016, 0, -0.004), c + A(0.016, 0.006, -0.004), 0.0042, 0.0042))
            d = b if d is None else np.minimum(d, b)
            suela = so if suela is None else np.minimum(suela, so)
            cord = lz if cord is None else np.minimum(cord, lz)
        return d, suela, cord

    def short(P, largo=0.285):
        """Wide and shiny, with folds that hang from the waistband."""
        d = ell(P, (0, Y + 0.0, 0.0), (0.142 * an * cd, 0.13, 0.122 * max(1, pz * 0.97)))
        for i, l in enumerate((-1, 1)):
            c, r = H[f"cadera{i}"], H[f"rodilla{i}"]
            u = (r - c) / np.linalg.norm(r - c)
            f = c + u * (largo + 0.015)
            b = cone(P, c + A(l * 0.004, 0.02, 0), f, 0.104, 0.122)
            h = (P - c) @ u
            a = np.arctan2(P[:, 0] - c[0], P[:, 2] - c[2])
            b = b + step(0.02, 0.26, h) * 0.0055 * (np.sin(a * 7 + h * 9 + l) + 0.5 * np.sin(a * 12 - h * 14))
            b = smax(b, h - largo, 0.008)
            b = smax(b, -smax(cone(P, c - u * 0.02, f + u * 0.02, 0.080, 0.102), largo - 0.035 - h, 0.01), 0.005)
            d = smin(d, b, 0.018)
        d = smax(d, P[:, 1] - (Y + 0.085), 0.01)
        return d

    def cinto(P):
        y = P[:, 1] - (Y + 0.075)
        d = ell(np.stack([P[:, 0], P[:, 1] * 0 + Y, P[:, 2]], 1), (0, Y, 0.0),
                (0.143 * an * (0.5 + cd / 2) * (1.03 if pz > 1 else 1), 0.2, 0.116 * (1.16 if pz > 1 else 1)))
        d = smax(d, np.abs(y) - 0.030, 0.012)
        a = np.arctan2(P[:, 0], P[:, 2])
        return d + 0.0012 * np.sin(y * 420) + 0.0009 * np.sin(a * 60)

    def remera(P, c):
        """A tank top over the body: everything that is not neck, armholes or below the waist."""
        s = P.copy()
        s[:, 0] = np.abs(s[:, 0])
        y = s[:, 1] - Y
        pliegue = 0.0022 * np.sin(y * 62 + s[:, 0] * 40 + P[:, 0] * 25) * step(0.34, 0.12, y)
        d = c - 0.0075 + pliegue
        h = H["hombro1"]
        sisa = ell(s, h + A(0.040, -0.030, 0), (0.082 if not mujer else 0.078, 0.128, 0.16))
        d = smax(d, -sisa, 0.004)
        esc = ell(s, (0, Y + 0.540, 0.055), (0.082, 0.112, 0.12))
        esc = np.minimum(esc, ell(s, (0, Y + 0.57, -0.05), (0.080, 0.085, 0.10)))
        d = smax(d, -esc, 0.004)
        vivo = np.maximum(np.abs(np.minimum(sisa, esc)) - 0.0085, c - 0.0098)
        vivo = np.maximum(vivo, -np.minimum(sisa, esc))
        t = np.maximum(d, -(y - 0.045))
        return t, np.maximum(vivo, -(y - 0.3))

    def bajos(P, bajo):
        """What the hem of a shirt has to cover: the trousers, as far down as it goes."""
        y = P[:, 1] - Y
        q = P.copy()
        q[:, 1] = np.minimum(q[:, 1], Y + 0.03)
        return smax(bajo(q) - 0.006, y - 0.17, 0.09)

    def holgada(P, c, cu, bajo):
        """A loose shirt with sleeves, out of the trousers, and its trims."""
        s = P.copy()
        s[:, 0] = np.abs(s[:, 0])
        y = s[:, 1] - Y
        d = smin(c, ell(s, (0, Y - 0.02, 0.002), (0.140 * an * cd, 0.17, 0.117 * max(1, pz * 0.97))), 0.06)
        d = smin(d, bajos(P, bajo), 0.05) - 0.011
        # It hangs from the chest: folds that open towards the hem.
        a = np.arctan2(P[:, 0], P[:, 2] + 0.02)
        cae = step(0.36, 0.05, y)
        d = d + cae * 0.0042 * (np.sin(a * 6 + y * 9 + 1) + 0.6 * np.sin(a * 11 - y * 17)) - 0.004 * cae
        d = d + 0.0022 * np.sin(y * 55 + s[:, 0] * 46 + P[:, 0] * 21) * step(0.40, 0.25, y)
        larga = p.get("manga") == "larga"
        filo = []
        for i in (0, 1):
            h, co, m = H[f"hombro{i}"], H[f"codo{i}"], H[f"mano{i}"]
            u = (co - h) / 0.27
            t = (P - h) @ u
            e = cu - 0.010 + 0.0020 * np.sin(t * 95 + P[:, 2] * 40 + i)
            if larga:
                w = (m - co) / 0.25
                zona = np.minimum(cone(P, h - u * 0.01, co, 0.090 * fz, 0.072), cone(P, co, m + w * 0.05, 0.072, 0.065))
                corte = (P - m) @ w + 0.012
                corte = np.where(cone(P, co, m + w * 0.05, 0.072, 0.065) < 0, corte, -0.1)
                e = e - 0.003 * np.exp(-((P - co) ** 2).sum(1) / 0.05**2) * np.sin(P[:, 1] * 260)
            else:
                largo = 0.155
                e = e - 0.014 * step(0.03, largo, t)
                zona = cone(P, h - u * 0.01, co + u * 0.02, 0.095 * fz, 0.085)
                corte = t - largo
            e = smax(np.maximum(e, zona), corte, 0.004)
            filo.append(np.maximum(np.abs(corte + 0.007) - 0.007, e - 0.0016))
            d = smin(d, e, 0.018)
        if not p.get("cuello"):
            esc = ell(s, (0, Y + 0.62, 0.030), (0.088, 0.120, 0.100))
        else:  # closed up to the neck
            esc = ell(s, (0, Y + 0.64, 0.030), (0.070, 0.105, 0.086))
        d = smax(d, -esc, 0.004)
        baja = p.get("faldon", 0.055)
        d = smax(d, -(y + baja), 0.005)
        vivo = np.maximum(np.abs(esc - 0.006) - 0.0075, d - 0.0030)
        vivo = np.minimum(vivo, np.minimum(*filo))
        return d, vivo

    def pantalon(P):
        """Long trousers that break over the shoe."""
        d = ell(P, (0, Y + 0.0, 0.0), (0.140 * an * cd, 0.125, 0.118 * max(1, pz * 0.97)))
        for i in (0, 1):
            c, r, t = H[f"cadera{i}"], H[f"rodilla{i}"], H[f"tobillo{i}"]
            b = cone(P, c, r, 0.104 * (0.5 + fz / 2), 0.072)
            b = smin(b, cone(P, r, t, 0.072, 0.064 if not p.get("botas") else 0.052), 0.03)
            y = P[:, 1]
            b = b + 0.0035 * np.sin(y * 105 + P[:, 0] * 50 * (1 if i else -1)) * np.maximum(step(0.24, 0.10, y), 0.6 * np.exp(-((y - r[1]) / 0.07) ** 2))
            d = smin(d, b, 0.022)
        d = smax(d, P[:, 1] - (Y + 0.085), 0.01)
        return smax(d, 0.062 - P[:, 1], 0.004)

    def vestir(P, r, to, cu):
        pi = piernas(P)
        bajo = pantalon if p.get("largo") else lambda q: short(q, p.get("corto", 0.22))
        if p.get("manga") == "no":
            d, v = remera(P, to)
            caida = ell(P, (0, Y - 0.02, 0.002), (0.143 * an * cd, 0.17, 0.119 * max(1, pz * 0.97))) - 0.010
            a = np.arctan2(P[:, 0], P[:, 2] + 0.02)
            y = P[:, 1] - Y
            caida = smin(caida, bajos(P, bajo) - 0.009, 0.05)
            d = smin(d, smax(caida + 0.003 * np.sin(a * 7 + y * 12), np.maximum(y - 0.16, -0.055 - y), 0.01), 0.05)
            d = smax(d, -0.055 - y, 0.005)
        else:
            d, v = holgada(P, to, cu, bajo)
        r["remera"], r["vivo"] = d, v
        if p.get("largo"):
            r["short"] = pantalon(P)
        else:
            r["short"] = short(P, p.get("corto", 0.22))
            # Socks, with their cuff.
            alto = p.get("media", 0.30)
            m = None
            for i in (0, 1):
                rd, t = H[f"rodilla{i}"], H[f"tobillo{i}"]
                u = (rd - t) / np.linalg.norm(rd - t)
                h = (P - t) @ u
                e = smax(pi - 0.0045 - 0.0035 * step(alto - 0.05, alto - 0.04, h) + 0.0008 * np.sin(h * 300), h - alto, 0.004)
                e = np.maximum(e, cone(P, t, rd, 0.09, 0.09))
                m = e if m is None else np.minimum(m, e)
            r["media"] = m
        b, so, co = botas(P, bool(p.get("botas")))
        r["bota"], r["suela"], r["cordon"] = b, so, co
        if p.get("botas") == "lisas":
            r["cordon"] = np.full(len(P), 1.0, np.float32)
        if p.get("cinturon"):
            y = P[:, 1] - (Y + 0.055)
            b = smax(d - 0.004, np.abs(y) - 0.019, 0.004)
            r["cinto"] = b
            r["oro2"] = smax(smax(box(P, (0, Y + 0.055, 0.14), (0.026, 0.024, 0.05), 0.006), -box(P, (0, Y + 0.055, 0.14), (0.016, 0.013, 0.07), 0.003), 0.002), d - 0.0075, 0.002)

    def adornos(P, r, q, s, cab, h):
        if p.get("lentes"):
            g = None
            for l in (-1, 1):
                e = torus(q, (l * 0.0405, 0.1225, 0.1130), (l * 0.20, 0.05, 1), 0.0265, 0.0030)
                e = np.minimum(e, chain(q, [(l * 0.0660, 0.1265, 0.1060), (l * 0.1040, 0.1260, 0.0500), (l * 0.1110, 0.1220, -0.0150)], [0.0026, 0.0026, 0.0026]))
                g = e if g is None else np.minimum(g, e)
            r["lentes"] = np.minimum(g, chain(q, [(-0.0150, 0.1260, 0.1170), (0, 0.1290, 0.1210), (0.0150, 0.1260, 0.1170)], [0.0028] * 3)) * GRANDE
        if p.get("silbato"):
            z = A(0, Y, 0)
            r["soga"] = chain(P, [z + A(l * x, y, w) for l, x, y, w in ((-1, 0.078, 0.512, 0.0), (-1, 0.070, 0.44, 0.112), (1, 0.0, 0.30, 0.158), (1, 0.070, 0.44, 0.112), (1, 0.078, 0.512, 0.0))], [0.0036] * 5, 0.004)
            r["oro"] = np.minimum(ell(P, z + A(0, 0.277, 0.166), (0.019, 0.019, 0.014)), box(P, z + A(0.020, 0.287, 0.166), (0.020, 0.008, 0.009), 0.003))
        if p.get("sombrero"):
            R = rot("x", 0.16)
            w = (q - A(0, 0.200, -0.014)) @ R
            x, y, z = w.T
            rr = np.hypot(x, z)
            ala = y - np.where(x > 0, 2.6, 0.7) * x * x + 0.25 * z * np.abs(z) - 0.004 * np.sin(np.arctan2(z, x) * 5)
            ala = smax(np.abs(ala) * 0.72 - 0.0042, rr - 0.190, 0.005)
            copa = smax(ell(w, (0, 0.0, 0), (0.112, 0.125, 0.118)), y - 0.098 - 0.012 * np.cos(x * 40), 0.02)
            copa = smax(copa, -y - 0.004, 0.005)
            r["sombrero"] = smin(ala, copa, 0.015) * GRANDE
            r["oro"] = np.maximum(copa - 0.005, np.abs(y - 0.022) - 0.011) * GRANDE
            pl = None
            for k in range(13):
                u = k / 12
                c = A(0.108 + 0.050 * u, 0.050 + 0.120 * np.sin(u * 2.5), 0.065 - 0.27 * u)
                for l in (-1, 1):
                    e = chain(w, [c, c + A(0.012, l * 0.022 - 0.008, -0.014), c + A(0.012, l * 0.036 - 0.018, -0.040)], [0.009, 0.010 - 0.004 * u, 0.002], 0.004)
                    pl = e if pl is None else smin(pl, e, 0.003)
            r["pluma"] = pl * GRANDE
        if p.get("gorra"):
            w = q - A(0, 0.150, -0.010)
            x, y, z = w.T
            c = smax(np.minimum(ell(q, (0, 0.139, -0.014), (0.1125, 0.1170, 0.1200)), h - 0.003), 0.022 + 0.10 * np.maximum(0, z) * 0 - y, 0.006)
            vis = smax(np.abs(y - 0.030 + 0.9 * x * x + 0.10 * (z - 0.1)) - 0.004, np.hypot(x * 1.15, z - 0.075) - 0.098, 0.005)
            vis = smax(vis, 0.085 - z - 2.0 * x * x, 0.006)
            r["gorra"] = smin(c, vis, 0.006) * GRANDE

    def f(P):
        r = {}
        q, s, cab, boca, hueco = cabeza(p, P)
        to = cuerpo(P)
        cu = brazos(P, to)
        r["piel"] = np.minimum(smin(cu, cab, 0.022), piernas(P))
        if p.get("largo"):
            r["piel"] = smin(cu, cab, 0.022)
        r["labio"] = boca
        # The mouthguard, seen when the mouth opens.
        prot = ell(s, (0, 0.0605, 0.0745), (0.0270, 0.0095, 0.0215)) * GRANDE
        r["bucal"] = prot
        h = pelo(p, q, s, cab)
        r["pelo"] = h * GRANDE
        if p.get("bigote"):
            rng = np.random.default_rng(2)
            b = None
            for k in range(9):
                u = k / 8
                e = chain(s, [(0.002 + 0.020 * u, 0.0790 - 0.006 * u * u, 0.1085 - 0.012 * u),
                              (0.014 + 0.028 * u, 0.0695 - 0.002 * u, 0.1075 - 0.016 * u),
                              (0.025 + 0.036 * u, 0.0560 + 0.010 * u, 0.1000 - 0.024 * u)],
                          [0.0062, 0.0075, 0.0016], 0.003)
                b = e if b is None else smin(b, e, 0.0012)
            r["pelo"] = np.minimum(r["pelo"], b * GRANDE)
        if p.get("vincha"):
            g = np.minimum(cab / GRANDE, h)
            n = A(0, 0.97, -0.24)
            y = (q - A(0, 0.176, 0.06)) @ n
            banda = smax(smin(ell(q, (0, 0.137, -0.010), (0.1085, 0.1125, 0.1175)), cab / GRANDE - 0.005, 0.004), np.abs(y) - 0.0155, 0.006)
            r["vincha"] = banda * GRANDE
        if p.get("aros"):
            r["oro"] = torus(s, (0.104, 0.072, -0.008), (1, 0, 0.3), 0.0105, 0.0026) * GRANDE
        if p.get("ropa"):
            vestir(P, r, to, cu)
            adornos(P, r, q, s, cab, h)
            return r
        t, v = remera(P, to)
        r["remera"], r["vivo"] = t, v
        if p.get("pose"):  # the public wears sleeves
            for i in (0, 1):
                a, c = H[f"hombro{i}"], H[f"codo{i}"]
                u = (c - a) / 0.27
                largo = p.get("manga", 0.17)
                m = smax(cu - 0.008, (P - a) @ u - largo, 0.005)
                m = np.maximum(m, cone(P, a - u * 0.01, c + u * 0.02, 0.085 * fz, 0.07))
                r["remera"] = np.minimum(r["remera"], m)
            r["vivo"] = np.full(len(P), 1.0, np.float32)
        r["short"] = short(P)
        r["cinto"] = cinto(P)
        b, so, co = botas(P)
        r["bota"], r["suela"], r["cordon"] = b, so, co
        return r

    return f, H


BOXEADORES = {
    "flaco": dict(ancho=0.90, fuerza=0.88, peinado="rulos", piel="#dca07a", pelo="#6a3719", remera="#f3ead2", vivo="#1f7a5c",
                  short="#1f7a5c", cinto="#f3ead2", bota="#f4f1e6", letra="F", guantes="#2a6fb0", 
                  cara=dict(cejas=0.95, pecas=1, mandibula=0.86, nariz=1.08)),
    "tana": dict(ancho=0.94, fuerza=0.93, cadera=1.06, mujer=True, peinado="rodete", piel="#e2a684", pelo="#231512", remera="#5b2c83", vivo="#f2b92f",
                 short="#5b2c83", cinto="#f2b92f", bota="#f2b92f", letra="T", labio="#b23a48", vincha="#f2b92f", aros=True, guantes="#e08a1e",
                 cara=dict(cejas=0.75, mandibula=0.80, nariz=0.86, labios=1.2)),
    "toro": dict(ancho=1.24, fuerza=1.26, panza=1.16, peinado="pelado", bigote=True, piel="#b8774c", pelo="#1a1311", remera="#1b1d24", vivo="#c8322b",
                 short="#c8322b", cinto="#1b1d24", bota="#1b1d24", letra="10", guantes="#2b2e37",
                 cara=dict(cejas=1.35, barba=1, ojos=0.86, mandibula=1.18, nariz=1.3)),
    "amigo": dict(ancho=1.0, fuerza=1.0, peinado="jopo", piel="#d39a74", pelo="#3a2415", remera="#f5f5f0", vivo="#2a6fb0",
                  short="#2a6fb0", cinto="#f5f5f0", bota="#2a6fb0", letra="M", vincha="#2a6fb0", guantes="#2a6fb0", cara={}),
}


# In everyday and sports clothes: for the other games. `dibujo` is how construir.py paints the shirt.
_d = dict(ropa=True, guantes="#ffffff", letra="", labio="#b0604f", cordon="#ffffff")
VESTIDOS = {
    # Football
    "tero": dict(_d, ancho=0.88, fuerza=0.88, peinado="jopo", piel="#dca07a", pelo="#7a431d", remera="#2f9e55", vivo="#fff6de", dibujo="bastones", otro="#248047", letra="4",
                 short="#16202c", cinto="#2f9e55", mediac="#ffffff", bota="#f26a1b", cara=dict(cejas=0.95, pecas=1, mandibula=0.88, nariz=1.1)),
    "rulo": dict(_d, ancho=0.95, fuerza=0.92, cadera=1.05, mujer=True, peinado="rulos", piel="#b97f58", pelo="#23140c", remera="#7a3fa0", vivo="#ffd23f", dibujo="franja", otro="#ffd23f", letra="9",
                 short="#2a1740", cinto="#ffd23f", mediac="#7a3fa0", bota="#ffd23f", labio="#a5364a", aros=True, cara=dict(cejas=0.8, mandibula=0.82, nariz=0.95, labios=1.25)),
    "muro": dict(_d, ancho=1.22, fuerza=1.2, panza=1.14, peinado="pelado", bigote=True, piel="#9a6440", pelo="#17100c", remera="#e8791d", vivo="#16202c", dibujo="hombros", otro="#16202c", letra="1",
                 short="#16202c", cinto="#e8791d", mediac="#16202c", bota="#f4f1e6", vincha="#fff6de", cara=dict(cejas=1.35, barba=1, ojos=0.88, mandibula=1.16, nariz=1.3)),
    "amarillo": dict(_d, ancho=1.0, fuerza=1.0, peinado="jopo", piel="#d8a27d", pelo="#4a2a16", remera="#f2b92f", vivo="#16202c", dibujo="hombros", otro="#16202c", letra="8",
                     short="#16202c", cinto="#f2b92f", mediac="#f2b92f", bota="#f4f1e6", cara={}),
    "rojo": dict(_d, ancho=1.0, fuerza=1.0, peinado="rulos", piel="#cf9770", pelo="#1d1410", remera="#d5362c", vivo="#fff6de", dibujo="banda", otro="#fff6de", letra="10",
                 short="#f4f1e6", cinto="#d5362c", mediac="#d5362c", bota="#23262e", cara=dict(cejas=1.1, mandibula=0.95)),
    # Basketball
    "alto": dict(_d, ancho=0.88, fuerza=0.95, manga="no", peinado="jopo", piel="#d9a17c", pelo="#3a2416", remera="#1f7a6d", vivo="#f3efe2", dibujo="lados", otro="#f3efe2", letra="7",
                 short="#f3efe2", cinto="#1f7a6d", corto=0.30, media=0.17, mediac="#ffffff", bota="#1f7a6d", botas="zapatillas", cara=dict(cejas=1.0, mandibula=0.92, nariz=1.15)),
    "colo": dict(_d, ancho=0.94, fuerza=0.95, cadera=1.05, mujer=True, manga="no", peinado="rodete", piel="#efc3a4", pelo="#b5471f", remera="#5b3fa3", vivo="#f2b92f", dibujo="lados", otro="#f2b92f", letra="23",
                 short="#2b2350", cinto="#f2b92f", corto=0.29, media=0.17, mediac="#f2b92f", bota="#f3efe2", botas="zapatillas", labio="#b3344a", aros=True, cara=dict(cejas=0.8, pecas=1, mandibula=0.8, nariz=0.85, labios=1.2)),
    "ropero": dict(_d, ancho=1.24, fuerza=1.26, panza=1.18, manga="no", peinado="pelado", bigote=True, piel="#8d5a3b", pelo="#17100c", remera="#c8322b", vivo="#f3efe2", dibujo="lados", otro="#1d1f2a", letra="00",
                   short="#1d1f2a", cinto="#c8322b", corto=0.30, media=0.17, mediac="#f3efe2", bota="#c8322b", botas="zapatillas", vincha="#f3efe2", cara=dict(cejas=1.3, barba=1, ojos=0.88, mandibula=1.18, nariz=1.35)),
    "naranja": dict(_d, ancho=1.0, fuerza=1.05, manga="no", peinado="rulos", piel="#d9a17c", pelo="#3a2416", remera="#ff9a3d", vivo="#1d2233", dibujo="lados", otro="#1d2233", letra="1",
                    short="#1d2233", cinto="#ff9a3d", corto=0.30, media=0.17, mediac="#ffffff", bota="#f3efe2", botas="zapatillas", cara={}),
    "celeste": dict(_d, ancho=1.0, fuerza=1.05, manga="no", peinado="jopo", piel="#d9a17c", pelo="#17100c", remera="#62c6ff", vivo="#1d2233", dibujo="lados", otro="#1d2233", letra="2",
                    short="#1d2233", cinto="#62c6ff", corto=0.30, media=0.17, mediac="#ffffff", bota="#f3efe2", botas="zapatillas", cara=dict(mandibula=1.05)),
    # Ping pong, tennis and golf
    "pibe": dict(_d, ancho=0.90, fuerza=0.84, peinado="rulos", piel="#c98f66", pelo="#2b1a10", remera="#f7f7f2", vivo="#1c2740", dibujo="argentina", otro="#74acdf", letra="10",
                 short="#1c2740", cinto="#74acdf", corto=0.25, media=0.13, mediac="#ffffff", bota="#f4f1e6", cara=dict(cejas=0.9, ojos=1.08, mandibula=0.84, nariz=0.9)),
    "norma": dict(_d, ancho=1.08, fuerza=0.98, cadera=1.12, panza=1.08, mujer=True, manga="larga", peinado="rodete", piel="#e2b08e", pelo="#d5d0ca", remera="#8f3a91", vivo="#f3dcef", dibujo="saco", otro="#f3dcef",
                  short="#4d2352", cinto="#4d2352", largo=True, faldon=0.085, bota="#f3e9ee", labio="#b3344a", lentes="#7a1f3d", aros=True, cara=dict(cejas=0.75, mandibula=0.9, nariz=1.0, labios=1.15)),
    "profe": dict(_d, ancho=1.14, fuerza=1.06, panza=1.20, peinado="pelado", bigote=True, piel="#d79c78", pelo="#5b5450", remera="#f4f1e6", vivo="#1f5a46", dibujo="profe", otro="#c8322b",
                  short="#1f5a46", cinto="#f4f1e6", corto=0.24, media=0.19, mediac="#ffffff", bota="#2b2b2b", vincha="#c8322b", silbato=True, cara=dict(cejas=1.25, ojos=0.92, mandibula=1.05, nariz=1.25)),
    "vecino": dict(_d, ancho=1.0, fuerza=1.0, peinado="jopo", piel="#d8a27d", pelo="#4a2a16", remera="#f2b92f", vivo="#24324f", dibujo="franja", otro="#24324f",
                  short="#24324f", cinto="#f2b92f", corto=0.25, media=0.13, mediac="#ffffff", bota="#c8322b", cara={}),
    "vos": dict(_d, ancho=1.0, fuerza=1.0, peinado="jopo", piel="#cf9770", pelo="#1d1410", remera="#c8322b", vivo="#fff3cf", dibujo="cruzada", otro="#fff3cf",
                short="#22262e", cinto="#c8322b", corto=0.25, media=0.13, mediac="#ffffff", bota="#f4f1e6", cara=dict(cejas=1.1, mandibula=0.95)),
    # Fencing
    "grumete": dict(_d, ancho=0.92, fuerza=0.9, peinado="rulos", piel="#c98f66", pelo="#3a1f10", remera="#f3efe4", vivo="#b3273a", dibujo="marinera", otro="#b3273a",
                    short="#4a3322", cinto="#2a1a10", largo=True, botas="lisas", bota="#2a1a10", cinturon=True, vincha="#b3273a", cara=dict(cejas=0.95, ojos=1.05, mandibula=0.86)),
    "mosquetera": dict(_d, ancho=0.94, fuerza=0.92, cadera=1.05, mujer=True, manga="larga", cuello=True, peinado="rodete", sinRodete=True, piel="#e0ac86", pelo="#7a2f14", remera="#2c4f9e", vivo="#e8b23a", dibujo="mosquetera", otro="#f3efe4",
                       short="#3b2a4a", cinto="#3a2214", largo=True, faldon=0.10, botas="lisas", bota="#2a1a10", cinturon=True, sombrero="#2b1d3a", labio="#b3344a", aros=True, cara=dict(cejas=0.8, mandibula=0.8, nariz=0.9, labios=1.2)),
    "maestro": dict(_d, ancho=1.05, fuerza=1.05, manga="larga", cuello=True, peinado="pelado", bigote=True, piel="#d79c78", pelo="#8d8780", remera="#22242c", vivo="#e8b23a", dibujo="maestro", otro="#e8b23a",
                    short="#f3efe4", cinto="#f3efe4", largo=True, botas="lisas", bota="#22242c", cinturon=True, cara=dict(cejas=1.3, ojos=0.9, nariz=1.2)),
    "verde": dict(_d, ancho=1.0, fuerza=1.0, manga="larga", cuello=True, peinado="jopo", piel="#d8a27d", pelo="#4a2a16", remera="#f3efe4", vivo="#2a8f7a", dibujo="chaqueta", otro="#2a8f7a",
                  short="#f3efe4", cinto="#2a8f7a", largo=True, bota="#24365f", cara={}),
    # Dance
    "luz": dict(_d, ancho=0.93, fuerza=0.9, cadera=1.08, mujer=True, peinado="rulos", piel="#b97f58", pelo="#2a150c", remera="#e23a86", vivo="#ffd23f", dibujo="brillos", otro="#ffe9a8",
                short="#fff3dc", cinto="#e23a86", largo=True, faldon=0.03, bota="#ffd23f", labio="#b3244f", aros=True, cinturon=True, cara=dict(cejas=0.8, ojos=1.08, mandibula=0.8, nariz=0.9, labios=1.25)),
    "nico": dict(_d, ancho=0.94, fuerza=0.92, manga="larga", peinado="jopo", piel="#dca07a", pelo="#2f6bff", remera="#ffd23f", vivo="#14202c", dibujo="rayo", otro="#14202c",
                 short="#1b1d2e", cinto="#ffd23f", largo=True, bota="#ffffff", botas="zapatillas", cara=dict(cejas=0.95, ojos=1.05, mandibula=0.88, nariz=0.95)),
    "beto": dict(_d, ancho=1.06, fuerza=1.04, panza=1.10, manga="larga", cuello=True, peinado="rulos", bigote=True, piel="#c98f66", pelo="#17100c", remera="#17a3a8", vivo="#fff3dc", dibujo="brillos", otro="#d9fff6",
                 short="#fff3dc", cinto="#17a3a8", largo=True, botas="lisas", bota="#2a1a10", cinturon=True, cara=dict(cejas=1.25, mandibula=1.02, nariz=1.15)),
    "punzo": dict(_d, ancho=1.0, fuerza=1.0, manga="larga", cuello=True, peinado="jopo", piel="#cf9770", pelo="#1d1410", remera="#f3efe4", vivo="#b3273a", dibujo="chaqueta", otro="#b3273a",
                  short="#f3efe4", cinto="#b3273a", largo=True, bota="#b3273a", cara=dict(cejas=1.1, mandibula=0.95)),
}
for _n in ("tero", "rulo", "muro", "amarillo", "rojo"):
    VESTIDOS[_n].update(media=0.31, corto=0.21)
