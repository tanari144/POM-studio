// ============================================================================
// 2. COLOUR-SPACE CONSTANTS
// ============================================================================
export type Vec3 = [number, number, number];
export type Mat3 = [Vec3, Vec3, Vec3];

// Adobe RGB (1998), D65. Exact inverse of the Adobe RGB primaries (Pascale 2003).
// Note: Sørensen (2013) Eq. (6) prints M11 = 2.04414; the published Adobe/Pascale value is 2.04159.
export const MATRIX_ADOBE_RGB: Mat3 = [
  [2.04159, -0.56501, -0.34473],
  [-0.96924, 1.87597, 0.04156],
  [0.01344, -0.11836, 1.01517]
];

// sRGB (IEC 61966-2-1), D65
export const MATRIX_SRGB: Mat3 = [
  [3.2406, -1.5372, -0.4986],
  [-0.9689, 1.8758, 0.0415],
  [0.0557, -0.204, 1.057]
];

// sRGB → XYZ (D65), used to read photographs and display colours into CIELAB
export const MATRIX_SRGB_TO_XYZ: Mat3 = [
  [0.4124, 0.3576, 0.1805],
  [0.2126, 0.7152, 0.0722],
  [0.0193, 0.1192, 0.9505]
];

export const D65_WHITE: Vec3 = [0.95047, 1.0, 1.08883];

// Bradford cone-response matrices (chromatic adaptation / "white balance")
export const BRADFORD: Mat3 = [
  [0.8951, 0.2664, -0.1614],
  [-0.7502, 1.7135, 0.0367],
  [0.0389, -0.0685, 1.0296]
];
export const BRADFORD_INV: Mat3 = [
  [0.9869929, -0.1470543, 0.1599627],
  [0.4323053, 0.5183603, 0.0492912],
  [-0.0085287, 0.0400428, 0.9684867]
];

export const mulMV = (m: Mat3, v: Vec3): Vec3 => [
  m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
  m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
  m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2]
];
export const mulMM = (a: Mat3, b: Mat3): Mat3 =>
  [0, 1, 2].map((i) => [0, 1, 2].map((j) => a[i][0] * b[0][j] + a[i][1] * b[1][j] + a[i][2] * b[2][j])) as Mat3;

export function bradfordAdaptation(srcWhite: Vec3, dstWhite: Vec3): Mat3 {
  const s = mulMV(BRADFORD, srcWhite);
  const d = mulMV(BRADFORD, dstWhite);
  const D: Mat3 = [
    [d[0] / s[0], 0, 0],
    [0, d[1] / s[1], 0],
    [0, 0, d[2] / s[2]]
  ];
  return mulMM(BRADFORD_INV, mulMM(D, BRADFORD));
}
