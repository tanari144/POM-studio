// ============================================================================
// 9. BANDED SPHERULITE MODEL
// ============================================================================
export type ThicknessProfile = 'flat' | 'wedge' | 'dome' | 'stepped';

export interface SpheruliteParams {
  sign: 1 | -1; // sign of the dominant birefringence: +1 → n_r > n_t (slow axis radial)
  dnMax: number; // |Δn| when lamellae are edge-on (ψ = 90°)
  dnMin: number; // Δn at ψ = 0°, in the same sign convention (negative → local sign reversal)
  d: number; // nominal thickness, µm
  profile: ThicknessProfile;
  pitch: number; // band spacing P (µm) = half of the full 360° lamellar twist period
  phaseDeg: number; // ψ at r = 0
  R: number; // spherulite radius, µm
}

/**
 * Twisted-lamella model: the indicatrix rotates about the radial growth direction by ψ(r) = πr/P + ψ0,
 * so the tangential index varies as n_t(ψ) ≈ n_b cos²ψ + n_c sin²ψ while n_r is constant. To first order
 *   Δn(r) = n_r − n_t = s · [Δn_max sin²ψ + Δn_min cos²ψ]
 * which can change sign within one period (e.g. polyethylene), producing extinction rings where Δn = 0.
 */
export function spheruliteRadialState(rUm: number, p: SpheruliteParams) {
  const normR = Math.min(1, Math.max(0, rUm / p.R));
  let d = p.d;
  if (p.profile === 'wedge') d = p.d * (1 - 0.85 * Math.pow(normR, 1.4));
  else if (p.profile === 'dome') d = p.d * Math.sqrt(Math.max(0, 1 - 0.75 * normR * normR));
  else if (p.profile === 'stepped') d = p.d * (1 - Math.min(3, Math.floor(normR * 4)) * 0.2);
  const psi = (Math.PI * rUm) / Math.max(1, p.pitch) + (p.phaseDeg * Math.PI) / 180;
  const s2 = Math.sin(psi) ** 2;
  const dn = p.sign * (p.dnMax * s2 + p.dnMin * (1 - s2));
  const psiDeg = (((psi * 180) / Math.PI) % 180 + 180) % 180;
  return { rUm, d, psiDeg, dn, gamma: 1000 * d * dn };
}

/** Largest |Γ| the spherulite can reach (for axis/LUT sizing). */
export function spheruliteMaxGamma(p: SpheruliteParams) {
  return 1000 * p.d * Math.max(Math.abs(p.dnMax), Math.abs(p.dnMin));
}
