import { conoIndex, opticInfo, orthoState, principalIndices, xtalRotation } from '../crystal/optics';
import { APP_META, citationText, creditLine } from '../data/meta';
import { CIE_XBAR, CIE_YBAR, CIE_ZBAR, D65_SPD } from '../engine/cie';
import { MATRIX_ADOBE_RGB, MATRIX_SRGB } from '../engine/colorspace';
import { CodeParams, fmtArr } from './common';

/** Python section that redraws the single-crystal conoscopic figure with the same equations as the web tool. */
export function xtalPython(x: NonNullable<CodeParams['xtal']>): string {
  const R = xtalRotation(x.p, x.stage);
  const n = principalIndices(x.p);
  const info = opticInfo(x.p);
  const o = orthoState(x.p);
  return `
# --- 6. Single crystal: conoscopic interference figure (exact indicatrix sections)
# ${info.label}; thickness ${x.p.d} um; section path difference ${o.gamma.toFixed(1)} nm at normal incidence; stage ${Math.round(x.stage)} deg
XT_N = np.array([${n.map((v) => v.toFixed(6)).join(', ')}])   # principal indices along crystal X, Y, Z
XT_R = np.array([${R.map((r) => '[' + r.map((v) => v.toFixed(9)).join(', ') + ']').join(',\n                 ')}])   # crystal -> lab (x east, y north, z up)
XT_D, XT_NA, XT_NMAP = ${x.p.d}, ${x.NA}, ${conoIndex(x.p)}   # thickness (um), numerical aperture, index for refraction into the crystal
XT_GP, XT_SIGN = ${x.plateNm}, ${x.plateSign}   # plate retardation (nm); +1 = plate slow axis NE-SW
N2 = 601
ax2 = np.linspace(-1, 1, N2)
X2, Y2 = np.meshgrid(ax2, ax2[::-1])
rho, phi = np.hypot(X2, Y2), np.arctan2(Y2, X2)
sa = XT_NA * np.minimum(rho, 1.0)                  # sin(theta) in air (Abbe sine condition)
sth = sa / XT_NMAP
cth = np.sqrt(1 - sth ** 2)
er = np.stack([cth * np.cos(phi), cth * np.sin(phi), -sth], axis=-1)    # radial unit vector normal to the wave normal
ep = np.stack([-np.sin(phi), np.cos(phi), np.zeros_like(phi)], axis=-1)  # tangential unit vector
a, b = er @ XT_R, ep @ XT_R                        # the same vectors in crystal axes (R^T v)
eta = 1 / XT_N ** 2                                # impermeability tensor diag(1/n^2)
P, Q, S = (a * a * eta).sum(-1), (a * b * eta).sum(-1), (b * b * eta).sum(-1)
mean, rd = (P + S) / 2, np.sqrt(((P - S) / 2) ** 2 + Q ** 2)
nS2, nF2 = 1 / (mean - rd), 1 / (mean + rd)        # squared indices of the slow and fast waves
G = 1000 * XT_D * (np.sqrt(np.maximum(0, nS2 - sa ** 2)) - np.sqrt(np.maximum(0, nF2 - sa ** 2)))
chi = 0.5 * np.arctan2(2 * Q, P - S) + np.pi / 2   # slow vibration direction in the (er, ep) basis
vx = np.cos(chi) * er[..., 0] + np.sin(chi) * ep[..., 0]
vy = np.cos(chi) * er[..., 1] + np.sin(chi) * ep[..., 1]
u = XT_SIGN * 2 * vx * vy / np.maximum(vx ** 2 + vy ** 2, 1e-30)   # u = sin 2(beta) relative to the plate
G = np.minimum(G, 20000)                           # beyond 20 000 nm the colour is a steady high-order white
g_tab = np.arange(0, int(np.ceil(G.max())) + 2, 1.0)
Ca, Cs = lin_comp(g_tab, XT_GP, 1), lin_comp(g_tab, XT_GP, -1)
C0x = lin_comp(np.zeros(1), XT_GP, 0)[0]
pick = lambda C: np.stack([np.interp(G, g_tab, C[:, k]) for k in range(3)], axis=-1)
lin = ((1 - u ** 2)[..., None] * C0x + (0.5 * u * (u + 1))[..., None] * pick(Ca)
       + (0.5 * u * (u - 1))[..., None] * pick(Cs))
cono = encode(lin)
cono[rho > 1] = 1.0
fig2, axc = plt.subplots(figsize=(6, 6.3), dpi=120)
axc.imshow(cono, extent=[-1, 1, -1, 1])
axc.set_title('Conoscopic figure, NA ${x.NA}${x.plateNm ? `, ${x.plateNm} nm plate` : ''}')
axc.set_axis_off()
fig2.text(0.01, 0.01, '${creditLine().replace(/'/g, "\\'")}', fontsize=7, color='0.4')
plt.savefig('conoscopic_figure.png', dpi=300)
`;
}

export function generatePython(c: CodeParams): string {
  const e = c.eng;
  const M = e.colorSpace === 'adobe' ? MATRIX_ADOBE_RGB : MATRIX_SRGB;
  const s = c.sph;
  return `"""
${APP_META.title} — standalone reproduction script (v${APP_META.version})
${APP_META.role}.

Interference colours from first principles after Sørensen (2013), Eur. J. Mineral. 25, 5–10.
Generated with the current settings of the web tool. Requires numpy and matplotlib.

Licence: ${APP_META.license} — ${APP_META.licenseUrl}
${APP_META.licenseNote}
Suggested citation: ${citationText()}
"""
import numpy as np
import matplotlib.pyplot as plt

# --- 1. CIE 1931 2-degree colour-matching functions and D65, 360-830 nm, 5 nm steps
wl = np.arange(360, 835, 5, dtype=float)
xbar = np.array([
${fmtArr(CIE_XBAR)}])
ybar = np.array([
${fmtArr(CIE_YBAR)}])
zbar = np.array([
${fmtArr(CIE_ZBAR)}])
d65 = np.array([
${fmtArr(D65_SPD)}])

# --- 2. Engine settings
ILLUMINANT = '${e.illuminant}'   # 'E' (Sørensen 2013), 'D65', 'A', 'HAL3200', 'BB'
CCT = ${e.cct}                 # K, used when ILLUMINANT == 'BB'
ADAPT = ${e.adapt ? 'True' : 'False'}             # Bradford adaptation of the lamp white to D65 (white balance)
EXPOSURE = ${e.exposure}           # Y of the empty field under parallel polars
TRANSFER = '${e.transfer}'      # 'power' (R' = R**GAMMA, Sørensen) or 'srgb'
GAMMA = ${e.gamma}
PHI, TAU = ${e.phiDeg}, ${e.tauDeg}         # polariser-analyser angle, sample angle (deg)
D_DISP = ${e.dispersion}            # dispersion: dn(l) = dn(589.3)*(1 + D*((589.3/l)**2 - 1))
M_RGB = np.array([${M.map((r) => `[${r.join(', ')}]`).join(',\n                  ')}])  # ${e.colorSpace === 'adobe' ? 'Adobe RGB (1998)' : 'sRGB'}

def planck(l, T):
    return l ** -5 / (np.exp(1.4388e7 / (l * T)) - 1)

S = {'E': np.ones_like(wl), 'D65': d65, 'A': planck(wl, 2856),
     'HAL3200': planck(wl, 3200), 'BB': planck(wl, CCT)}[ILLUMINANT]
Wt = np.vstack([S * xbar, S * ybar, S * zbar])
Wt /= Wt[1].sum()                     # Y of the illuminant = 1
white = Wt.sum(axis=1)
A = np.eye(3)
if ADAPT:
    B = np.array([[0.8951, 0.2664, -0.1614], [-0.7502, 1.7135, 0.0367], [0.0389, -0.0685, 1.0296]])
    d65w = np.array([0.95047, 1.0, 1.08883])
    A = np.linalg.inv(B) @ np.diag((B @ d65w) / (B @ white)) @ B
M = EXPOSURE * M_RGB @ A
f = 1 + D_DISP * ((589.3 / wl) ** 2 - 1)

def encode(lin):
    c = np.clip(lin, 0.0, 1.0)        # clipping keeps first-order white white (Sørensen 2013)
    if TRANSFER == 'power':
        return c ** GAMMA
    return np.where(c <= 0.0031308, 12.92 * c, 1.055 * c ** (1 / 2.4) - 0.055)

def lin_single(G):
    """Eq. (1): L = cos^2(phi) - sin2(tau-phi) sin2(tau) sin^2(pi G/l), integrated to linear RGB."""
    G = np.atleast_1d(np.asarray(G, float))[:, None]
    phi, tau = np.deg2rad(PHI), np.deg2rad(TAU)
    L = np.cos(phi) ** 2 - np.sin(2 * (tau - phi)) * np.sin(2 * tau) * np.sin(np.pi * G * f / wl) ** 2
    return (np.clip(L, 0, 1) @ Wt.T) @ M.T

def lin_comp(Gs, Gp, u):
    """Crossed polars, sample (signed Gs) + plate Gp at 45 deg; u = +1 addition, -1 subtraction, 0 plate only."""
    Gs = np.atleast_1d(np.asarray(Gs, float))[:, None]
    T = np.sin(np.pi * (Gp + u * Gs * f) / wl) ** 2
    return (T @ Wt.T) @ M.T

# --- 3. Michel-Lévy chart (Sørensen Fig. 3) and Raith-Sørensen chart (Fig. 4)
MAX_G, MAX_D, MAX_DN = ${c.maxG}, ${c.maxD}, ${c.maxDn}
G_tab = np.arange(0, int(max(MAX_G, 1000 * MAX_D * MAX_DN)) + 2, 1.0)
lin_tab = lin_single(G_tab)
ml = encode(lin_tab[: MAX_G + 1])
d_ax = np.linspace(0, MAX_D, 400)
dn_ax = np.linspace(0, MAX_DN, 600)
Grs = 1000 * d_ax[:, None] * dn_ax[None, :]
rs = encode(np.stack([np.interp(Grs, G_tab, lin_tab[:, k]) for k in range(3)], axis=-1))

# --- 4. Banded spherulite (exact two-retarder solution, quadratic in u = sin 2theta)
SIGN, DN_MAX, DN_MIN = ${s.sign}, ${s.dnMax}, ${s.dnMin}
THICK, PROFILE, PITCH, PSI0, RADIUS = ${s.d}, '${s.profile}', ${s.pitch}, ${s.phaseDeg}, ${s.R}
GP, PLATE_SIGN = ${c.plateNm}, ${c.plateSign}       # plate retardation (nm); +1 = slow axis NE-SW

def radial_gamma(r):
    nr = np.clip(r / RADIUS, 0, 1)
    d = np.full_like(r, THICK, dtype=float)
    if PROFILE == 'wedge':
        d = THICK * (1 - 0.85 * nr ** 1.4)
    elif PROFILE == 'dome':
        d = THICK * np.sqrt(np.maximum(0, 1 - 0.75 * nr ** 2))
    elif PROFILE == 'stepped':
        d = THICK * (1 - np.minimum(3, np.floor(nr * 4)) * 0.2)
    psi = np.pi * r / PITCH + np.deg2rad(PSI0)
    dn = SIGN * (DN_MAX * np.sin(psi) ** 2 + DN_MIN * np.cos(psi) ** 2)
    return 1000 * d * dn                 # signed: > 0 means slow axis radial

r_tab = np.linspace(0, RADIUS, 2000)
g_tab = radial_gamma(r_tab)
C_add, C_sub = lin_comp(g_tab, GP, 1), lin_comp(g_tab, GP, -1)
C0 = lin_comp(np.zeros(1), GP, 0)[0]
N = 700
ax = np.linspace(-1.12 * RADIUS, 1.12 * RADIUS, N)
X, Y = np.meshgrid(ax, ax[::-1])
r = np.hypot(X, Y)
u = PLATE_SIGN * np.where(r > 0, 2 * X * Y / np.maximum(r ** 2, 1e-12), 0.0)
interp = lambda C: np.stack([np.interp(np.minimum(r, RADIUS), r_tab, C[:, k]) for k in range(3)], axis=-1)
lin = ((1 - u ** 2)[..., None] * C0 + (0.5 * u * (u + 1))[..., None] * interp(C_add)
       + (0.5 * u * (u - 1))[..., None] * interp(C_sub))
lin[r > RADIUS] = C0
sph = encode(lin)

# --- 5. Figures
fig, axs = plt.subplots(1, 3, figsize=(18, 5.5), dpi=120)
axs[0].imshow(np.tile(ml[None], (300, 1, 1)), extent=[0, MAX_G, 0, MAX_D], aspect='auto', origin='lower')
for dn in [0.005, 0.01, 0.015, 0.02, 0.025, 0.03, 0.035, 0.04, 0.045, 0.05, 0.06, 0.08, 0.1, 0.14, 0.2]:
    axs[0].plot([0, 1000 * MAX_D * dn], [0, MAX_D], 'k-', lw=0.7, alpha=0.7)
axs[0].set_xlim(0, MAX_G); axs[0].set_ylim(0, MAX_D)
axs[0].set_xlabel('Path difference Γ (nm)'); axs[0].set_ylabel('Thickness d (µm)')
axs[0].set_title('Michel-Lévy chart')
axs[1].imshow(rs, extent=[0, MAX_DN, 0, MAX_D], aspect='auto', origin='lower')
axs[1].set_xlabel('Birefringence Δn'); axs[1].set_ylabel('Thickness d (µm)')
axs[1].set_title('Raith-Sørensen chart')
axs[2].imshow(sph, extent=[ax[0], ax[-1], ax[0], ax[-1]])
axs[2].set_xlabel('x (µm)'); axs[2].set_ylabel('y (µm)')
axs[2].set_title(f'Banded spherulite, plate {GP} nm')
fig.text(0.005, 0.005, '${creditLine().replace(/'/g, "\\'")}', fontsize=7, color='0.4')
plt.tight_layout(rect=(0, 0.02, 1, 1))
plt.savefig('interference_colours.png', dpi=300)
${c.xtal ? xtalPython(c.xtal) : ''}plt.show()
`;
}
