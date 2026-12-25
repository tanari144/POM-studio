import { APP_META, citationText, creditLine } from '../data/meta';
import { CIE_XBAR, CIE_YBAR, CIE_ZBAR, D65_SPD } from '../engine/cie';
import { MATRIX_ADOBE_RGB, MATRIX_SRGB } from '../engine/colorspace';
import { CodeParams, matArr } from './common';

export function generateMatlab(c: CodeParams): string {
  const e = c.eng;
  const M = e.colorSpace === 'adobe' ? MATRIX_ADOBE_RGB : MATRIX_SRGB;
  const s = c.sph;
  const S =
    e.illuminant === 'E'
      ? 'ones(size(wl))'
      : e.illuminant === 'D65'
        ? 'd65'
        : `planck(wl, ${e.illuminant === 'A' ? 2856 : e.illuminant === 'HAL3200' ? 3200 : e.cct})`;
  const prof =
    s.profile === 'wedge'
      ? 'THICK * (1 - 0.85 * nr.^1.4)'
      : s.profile === 'dome'
        ? 'THICK * sqrt(max(0, 1 - 0.75 * nr.^2))'
        : s.profile === 'stepped'
          ? 'THICK * (1 - min(3, floor(nr * 4)) * 0.2)'
          : 'THICK * ones(size(nr))';
  const encLine =
    e.transfer === 'power'
      ? `enc = @(x) min(max(x, 0), 1) .^ ${e.gamma};`
      : `clip01 = @(x) min(max(x, 0), 1);\nenc = @(x) (clip01(x) <= 0.0031308) .* 12.92 .* clip01(x) + (clip01(x) > 0.0031308) .* (1.055 * clip01(x) .^ (1/2.4) - 0.055);`;
  return `% ${APP_META.title} — standalone reproduction script (v${APP_META.version})
% ${APP_META.role}.
% Interference colours from first principles after Sorensen (2013), Eur. J. Mineral. 25, 5-10.
% Licence: ${APP_META.license} - ${APP_META.licenseUrl}
% ${APP_META.licenseNote}
% Suggested citation: ${citationText()}
% Runs in MATLAB R2016b+ (implicit expansion) and GNU Octave.
clear; clc; close all;

%% 1. CIE 1931 2-degree CMFs and D65 (360:5:830 nm)
wl = (360:5:830)';
xbar = [ ...
${matArr(CIE_XBAR)}]';
ybar = [ ...
${matArr(CIE_YBAR)}]';
zbar = [ ...
${matArr(CIE_ZBAR)}]';
d65 = [ ...
${matArr(D65_SPD)}]';

%% 2. Engine settings
planck = @(l, T) l.^-5 ./ (exp(1.4388e7 ./ (l * T)) - 1);
S = ${S};                 % illuminant: ${e.illuminant}
Wt = [S .* xbar, S .* ybar, S .* zbar];   % 95 x 3
Wt = Wt / sum(Wt(:, 2));                  % Y of the illuminant = 1
white = sum(Wt, 1)';
M_RGB = [${M.map((r) => r.join(' ')).join('; ')}];  % ${e.colorSpace === 'adobe' ? 'Adobe RGB (1998)' : 'sRGB'}
A = eye(3);
${e.adapt ? `B = [0.8951 0.2664 -0.1614; -0.7502 1.7135 0.0367; 0.0389 -0.0685 1.0296];
A = B \\ diag((B * [0.95047; 1; 1.08883]) ./ (B * white)) * B;   % Bradford white balance` : '% (no chromatic adaptation)'}
M = ${e.exposure} * M_RGB * A;
f = 1 + ${e.dispersion} * ((589.3 ./ wl).^2 - 1);   % dispersion of birefringence
phi = deg2rad(${e.phiDeg}); tau = deg2rad(${e.tauDeg});
${encLine}

% Eq. (1) single retarder -> linear RGB (N x 3)
linSingle = @(G) (min(max(cos(phi)^2 - sin(2*(tau - phi)) * sin(2*tau) * sin(pi * (G(:) * f') ./ wl').^2, 0), 1) * Wt) * M.';
% crossed polars, sample (signed Gs) + plate Gp at 45 deg; u = +1 add, -1 subtract, 0 plate only
linComp = @(Gs, Gp, u) (sin(pi * (Gp + u * Gs(:) * f') ./ wl').^2 * Wt) * M.';

%% 3. Michel-Levy and Raith-Sorensen charts
MAX_G = ${c.maxG}; MAX_D = ${c.maxD}; MAX_DN = ${c.maxDn};
Gtab = (0:ceil(max(MAX_G, 1000 * MAX_D * MAX_DN)) + 1)';
LT = linSingle(Gtab);
ml = enc(LT(1:MAX_G + 1, :));
d_ax = linspace(0, MAX_D, 400)'; dn_ax = linspace(0, MAX_DN, 600);
Grs = 1000 * d_ax * dn_ax;
rs = zeros([size(Grs), 3]);
for k = 1:3, rs(:, :, k) = reshape(interp1(Gtab, LT(:, k), Grs(:)), size(Grs)); end
rs = enc(rs);

%% 4. Banded spherulite (exact, quadratic in u = sin 2theta)
SIGN = ${s.sign}; DN_MAX = ${s.dnMax}; DN_MIN = ${s.dnMin}; THICK = ${s.d};
PITCH = ${s.pitch}; PSI0 = deg2rad(${s.phaseDeg}); RADIUS = ${s.R};
GP = ${c.plateNm}; PLATE_SIGN = ${c.plateSign};
r_tab = linspace(0, RADIUS, 2000)'; nr = r_tab / RADIUS;
d_r = ${prof};
psi = pi * r_tab / PITCH + PSI0;
g_tab = 1000 * d_r .* SIGN .* (DN_MAX * sin(psi).^2 + DN_MIN * cos(psi).^2);
Cadd = linComp(g_tab, GP, 1); Csub = linComp(g_tab, GP, -1); C0 = linComp(0, GP, 0);
N = 700; ax = linspace(-1.12 * RADIUS, 1.12 * RADIUS, N);
[X, Y] = meshgrid(ax, fliplr(ax));
r = hypot(X, Y);
u = PLATE_SIGN * 2 * X .* Y ./ max(r.^2, 1e-12);
img = zeros(N, N, 3);
for k = 1:3
    a = interp1(r_tab, Cadd(:, k), min(r, RADIUS));
    s = interp1(r_tab, Csub(:, k), min(r, RADIUS));
    ch = (1 - u.^2) * C0(k) + 0.5 * u .* (u + 1) .* a + 0.5 * u .* (u - 1) .* s;
    ch(r > RADIUS) = C0(k);
    img(:, :, k) = ch;
end
img = enc(img);

%% 5. Figures
figure('Position', [50 50 1600 480]);
subplot(1, 3, 1);
image([0 MAX_G], [0 MAX_D], repmat(reshape(ml, 1, [], 3), 300, 1, 1)); axis xy; hold on;
for dn = [0.005 0.01 0.015 0.02 0.025 0.03 0.035 0.04 0.045 0.05 0.06 0.08 0.1 0.14 0.2]
    plot([0 1000 * MAX_D * dn], [0 MAX_D], 'k-', 'LineWidth', 0.6);
end
xlim([0 MAX_G]); ylim([0 MAX_D]);
xlabel('Path difference \\Gamma (nm)'); ylabel('Thickness d (\\mum)'); title('Michel-Levy chart');
subplot(1, 3, 2);
image([0 MAX_DN], [0 MAX_D], rs); axis xy;
xlabel('Birefringence \\Deltan'); ylabel('Thickness d (\\mum)'); title('Raith-Sorensen chart');
subplot(1, 3, 3);
image([ax(1) ax(end)], [ax(end) ax(1)], img); axis xy image;
xlabel('x (\\mum)'); ylabel('y (\\mum)'); title(sprintf('Banded spherulite, plate %g nm', GP));
annotation('textbox', [0 0 1 0.04], 'String', '${creditLine().replace(/'/g, "''")}', 'EdgeColor', 'none', 'FontSize', 7, 'Color', [0.4 0.4 0.4], 'Interpreter', 'none');
print('-dpng', '-r300', 'interference_colours.png');
% The single-crystal conoscopic figure is reproduced in the Python version of this script.
`;
}
