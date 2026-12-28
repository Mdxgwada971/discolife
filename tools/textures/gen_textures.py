# Discolife — textures « façon photo » générées par procédure (aucune image externe) : bitume, trottoir en dalles, herbe tropicale,
# roche volcanique, sable. Toutes raccordables (bords qui se répètent sans couture), avec carte de relief (normal map).
# Lancer :  python3 tools/textures/gen_textures.py   → public/tex/*.jpg
import numpy as np, os
from PIL import Image

OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'tex')
os.makedirs(OUT, exist_ok=True)
N = 1024
rng = np.random.default_rng(7)


def fbm(beta=2.0, lo=1.0, hi=None, seed=None):
    """bruit fractal raccordable (synthèse spectrale) normalisé 0..1 ; beta = pente du spectre (2 = doux, 1 = granuleux)."""
    r = np.random.default_rng(seed) if seed is not None else rng
    f = np.fft.fftfreq(N)[:, None] ** 2 + np.fft.fftfreq(N)[None, :] ** 2
    f = np.sqrt(f) * N; f[0, 0] = 1
    amp = f ** (-beta / 2)
    amp[f < lo] = 0
    if hi: amp[f > hi] = 0
    ph = np.fft.fft2(r.standard_normal((N, N)))
    x = np.real(np.fft.ifft2(ph * amp))
    x -= x.min(); x /= x.max() or 1
    return x


def voronoi(n, seed=1):
    """cellules raccordables : distance au point le plus proche (F1), au second (F2), et identifiant de cellule."""
    r = np.random.default_rng(seed); P = r.random((n, 2)) * N
    yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
    F1 = np.full((N, N), 1e9, np.float32); F2 = np.full((N, N), 1e9, np.float32); ID = np.zeros((N, N), np.int32)
    for i, (px, py) in enumerate(P):
        for ox in (-N, 0, N):
            for oy in (-N, 0, N):
                d = np.hypot(xx - (px + ox), yy - (py + oy))
                m1 = d < F1; F2 = np.where(m1, F1, np.minimum(F2, d)); ID = np.where(m1, i, ID); F1 = np.where(m1, d, F1)
    return F1, F2, ID


def normal_map(h, strength):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    n = np.dstack([-gx, -gy, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    return ((n * .5 + .5) * 255).astype(np.uint8)


def save(name, rgb, h=None, strength=4.0):
    Image.fromarray(np.clip(rgb * 255, 0, 255).astype(np.uint8)).save(os.path.join(OUT, name + '.jpg'), quality=86)
    if h is not None: Image.fromarray(normal_map(h, strength)).save(os.path.join(OUT, name + '_n.jpg'), quality=88)
    print('->', name)


def mix(a, b, t): return a + (b - a) * t[..., None]
C = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])


# 1) bitume : gravillons clairs et sombres bien visibles, variations de ton, fissures fines, taches d'huile
def asphalt():
    base = fbm(2.2, 2, seed=1); w1 = rng.random((N, N)); w2 = np.random.default_rng(31).random((N, N))
    agg = fbm(.2, 200, seed=2); F1, F2, _ = voronoi(60, 4); crack = np.clip(1 - (F2 - F1) / 1.8, 0, 1) ** 4 * (fbm(2, 3, seed=5) > .6)
    stain = np.clip((fbm(2.4, 2, seed=6) - .7) * 5, 0, 1)
    rgb = np.ones((N, N, 3)) * C('#3d3c3b'); rgb = mix(rgb, C('#555350'), base * .9)
    rgb = mix(rgb, C('#9b968d'), (w1 > .93) * (.5 + .5 * agg))       # gravillons clairs
    rgb = mix(rgb, C('#6e6a64'), (w1 > .86) * (w1 <= .93) * .7)
    rgb = mix(rgb, C('#1d1c1b'), (w2 > .9) * .8)                      # creux sombres
    rgb = mix(rgb, C('#262422'), stain * .5); rgb = mix(rgb, C('#151413'), crack * .9)
    h = (w1 > .86) * .6 + agg * .4 - (w2 > .9) * .5 - crack
    save('asphalt', rgb, h, 3)


# 2) trottoir : dalles de béton (16 x 16 par motif de 6 m, soit 37,5 cm), joints, teinte par dalle, salissures dans les joints
def pavers():
    n = 16; s = N / n; yy, xx = np.mgrid[0:N, 0:N].astype(np.float64)
    jx = np.minimum(xx % s, s - xx % s); jy = np.minimum(yy % s, s - yy % s); joint = np.clip(1 - np.minimum(jx, jy) / 3.0, 0, 1)
    cell = (yy // s).astype(int) * n + (xx // s).astype(int); tint = np.random.default_rng(8).random(n * n)[cell]
    noise = fbm(1.1, 20, seed=9); dirt = fbm(2.2, 3, seed=10)
    rgb = np.ones((N, N, 3)) * C('#b9b6ae'); rgb = mix(rgb, C('#a39f96'), tint * .7); rgb = mix(rgb, C('#c9c6be'), noise * .5)
    rgb = mix(rgb, C('#7d786e'), np.clip(dirt - .55, 0, 1) * 1.4); rgb = mix(rgb, C('#5c574f'), joint * .9)
    h = (1 - joint) * .8 + noise * .2
    save('pavers', rgb, h, 6)


# 3) herbe tropicale : brins sombres et clairs mêlés, touffes, plaques sèches, petits bouts de terre (tons naturels, pas fluo)
def grass():
    w = rng.random((N, N)); bl = fbm(.4, 120, seed=11); tuft = fbm(1.4, 12, seed=24)
    patch = fbm(2.3, 2, seed=12); dry = np.clip((fbm(2.2, 2, seed=13) - .6) * 3.5, 0, 1); soil = np.clip((fbm(1, 30, seed=14) - .78) * 5, 0, 1)
    rgb = np.ones((N, N, 3)) * C('#3b6327'); rgb = mix(rgb, C('#557a30'), patch); rgb = mix(rgb, C('#2a4a1c'), np.clip(.5 - tuft, 0, 1) * 1.4)
    rgb = mix(rgb, C('#7f9a45'), (w > .82) * bl); rgb = mix(rgb, C('#1f3a15'), (w < .12) * .8)
    rgb = mix(rgb, C('#9c9152'), dry * .6); rgb = mix(rgb, C('#5d4a30'), soil * .75)
    save('grass', rgb, bl * .5 + tuft * .5 + (w > .82) * .3, 3)


# 4) roche volcanique (andésite) : surface rugueuse et alvéolée, gris-brun, lichens orangés, quelques fissures
def rock():
    big = fbm(2.0, 2, seed=16); mid = fbm(1.3, 8, seed=25); det = fbm(.8, 60, seed=17); ridge = 1 - np.abs(fbm(1.8, 4, seed=26) * 2 - 1)
    pores = (rng.random((N, N)) > .97) * 1.0; lichen = np.clip((fbm(1.6, 6, seed=18) - .64) * 4, 0, 1) * np.clip(det * 1.5, 0, 1)
    rgb = np.ones((N, N, 3)) * C('#5f5953'); rgb = mix(rgb, C('#7d756b'), big * .8); rgb = mix(rgb, C('#4a4541'), np.clip(.45 - mid, 0, 1) * 2)
    rgb = mix(rgb, C('#9b9389'), np.clip(det - .55, 0, 1) * 1.6); rgb = mix(rgb, C('#2b2725'), np.clip(ridge - .86, 0, 1) * 6); rgb = mix(rgb, C('#262321'), pores * .7)
    rgb = mix(rgb, C('#a8662f'), lichen * .5)
    h = big * .3 + mid * .3 + det * .3 - np.clip(ridge - .86, 0, 1) * 4 - pores * .3
    save('rock', rgb, h, 6)


# 5) sable : grains fins clairs et foncés, rides du vent, débris de coquillages et de corail
def sand():
    w = rng.random((N, N)); ripple = (np.sin(np.mgrid[0:N, 0:N][0] / N * np.pi * 2 * 26 + fbm(2, 2, seed=21) * 9) * .5 + .5)
    big = fbm(2.2, 2, seed=22); shell = np.clip((fbm(.5, 100, seed=23) - .86) * 10, 0, 1)
    rgb = np.ones((N, N, 3)) * C('#dcc796'); rgb = mix(rgb, C('#c8af78'), big * .8); rgb = mix(rgb, C('#f2e6c6'), (w > .8) * .6); rgb = mix(rgb, C('#8f7a55'), (w < .05) * .7)
    rgb = mix(rgb, C('#b99c64'), ripple * .25); rgb = mix(rgb, C('#faf5ea'), shell * .8)
    h = (w > .8) * .2 + ripple * .6 + big * .2
    save('sand', rgb, h, 2)


# 6) tissus et peau des personnages (gris neutre : le jeu les teinte avec la couleur choisie)
def knit():
    """jersey de coton (t-shirt) : mailles en V fines + légers plis doux."""
    yy, xx = np.mgrid[0:N, 0:N].astype(np.float64); k = 2 * np.pi * 64 / N
    v = np.abs(np.sin(xx * k / 2)) * .5 + .5 * (np.sin(yy * k + np.abs(np.sin(xx * k / 2)) * 2.2) * .5 + .5)
    fold = fbm(2.6, 2, seed=40); fib = fbm(.4, 150, seed=41)
    g = .82 + .1 * v + .06 * (fold - .5) + .04 * (fib - .5)
    save('knit', np.dstack([g, g, g]), v * .6 + fold * .8, 2.5)


def denim():
    """toile de jean : sergé diagonal, fils clairs/foncés, usure."""
    yy, xx = np.mgrid[0:N, 0:N].astype(np.float64); k = 2 * np.pi * 96 / N
    tw = np.sin((xx + yy) * k) * .5 + .5; slub = fbm(.8, 40, seed=42); wear = fbm(2.3, 2, seed=43)
    g = .62 + .2 * tw + .1 * (slub - .5) + .14 * np.clip(wear - .6, 0, 1)
    save('denim', np.dstack([g, g, g * 1.02]), tw * .7 + slub * .3, 3)


def skin():
    """grain de peau : pores fins, légère variation (taches, rougeurs) — très subtil."""
    pores = rng.random((N, N)) > .985; micro = fbm(.5, 120, seed=44); blot = fbm(2.2, 3, seed=45)
    g = .94 + .05 * (micro - .5) - .05 * pores + .04 * (blot - .5)
    rgb = np.dstack([g * 1.0, g * .985, g * .975])
    save('skin', rgb, micro * .5 - pores * .6, 1.2)


if __name__ == '__main__':
    asphalt(); pavers(); grass(); rock(); sand(); knit(); denim(); skin()
