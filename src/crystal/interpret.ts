import { getInterferenceOrder } from '../engine/order';
import { extinctionInfo, figureKind, opticInfo, orthoState, plateU, XtalParams } from './optics';

/** Apparent optic angle in air (Mallard): sin E = nβ sin V. Returns degrees, or null if the axes cannot leave the crystal. */
export function apparent2E(p: XtalParams): number | null {
  const info = opticInfo(p);
  if (p.cls !== 'biaxial' || info.sign === 0) return null;
  const s = info.nRef * Math.sin((info.twoV / 2) * (Math.PI / 180));
  return s >= 1 ? null : (2 * Math.asin(s) * 180) / Math.PI;
}

/** Plain-language conclusions for the current crystal, section, stage and plate. */
export function interpretXtal(p: XtalParams, stage: number, NA: number, plateNm: number, plateSign: 1 | -1, nameAt: (g: number) => string) {
  const o = orthoState(p);
  const ext = extinctionInfo(p, o);
  const info = opticInfo(p);
  const fk = figureKind(p, NA);
  const pos = info.sign > 0;
  const dir = plateSign > 0 ? 'NE–SW' : 'NW–SE';
  const items: { k: string; v: string }[] = [];
  const diag = p.shape === 'rhomb' ? 'long diagonal' : 'length';
  if (ext.extinct) {
    items.push({
      k: 'Section',
      v:
        p.cls === 'isotropic' || info.dnMax < 1e-7
          ? 'Isotropic: one refractive index, so the grain stays dark at every stage angle (cubic crystal or glass).'
          : 'Δn′ = 0: this section is normal to an optic axis, so it stays dark at every stage angle. Use the conoscopic figure to read the optic sign.'
    });
  } else {
    items.push({
      k: 'Section',
      v: `Δn′ = ${o.dn.toFixed(4)}, so Γ = ${Math.round(o.gamma)} nm at ${p.d} µm: ${nameAt(o.gamma).toLowerCase()} (order ${getInterferenceOrder(o.gamma).roman}) at the 45° position. No section of this crystal can exceed Δn = ${info.dnMax.toFixed(4)}.`
    });
    const st = ext.extStages.map((s) => `${Math.round(s)}°`).join(', ');
    const kindText =
      ext.kind === 'symmetrical'
        ? 'Symmetrical extinction: the vibration directions bisect the angles between the rhomb edges.'
        : ext.kind === 'parallel'
          ? `Parallel extinction: the grain is dark when its ${diag} is parallel to a crosshair.`
          : `Inclined extinction: ${ext.angle.toFixed(1)}° between the ${diag} and the nearer vibration direction (Z′∧${diag} = ${ext.lengthToSlow.toFixed(1)}°).`;
    items.push({
      k: 'Extinction',
      v: `${p.shape === 'hexagon' || p.shape === 'square' ? 'Equant outline, so no extinction angle to measure.' : kindText} Dark at stage ${st}. Inclined extinction to a crystal edge or cleavage is typical of monoclinic and triclinic crystals; uniaxial crystals extinguish parallel or symmetrically to edges parallel to c.`
    });
    if (ext.elongation !== 'none') {
      const e = p.shape === 'rhomb'
        ? ext.elongation === 'indeterminate'
          ? 'Z′ and X′ are both 45° from the long diagonal.'
          : `${ext.elongation === 'slow' ? 'Z′ (slow)' : 'X′ (fast)'} lies ${(ext.elongation === 'slow' ? ext.lengthToSlow : 90 - ext.lengthToSlow).toFixed(0)}° from the long diagonal.`
        : ext.elongation === 'slow'
          ? `Length-slow (positive elongation): Z′ ${ext.lengthToSlow < 0.5 ? 'is parallel to' : `lies ${ext.lengthToSlow.toFixed(0)}° from`} the ${diag}.`
          : ext.elongation === 'fast'
            ? `Length-fast (negative elongation): X′ ${90 - ext.lengthToSlow < 0.5 ? 'is parallel to' : `lies ${(90 - ext.lengthToSlow).toFixed(0)}° from`} the ${diag}.`
            : 'Not defined: Z′ and X′ are both 45° from the length.';
      const c = p.cls === 'uniaxial' && p.lengthDeg % 180 === 0 && o.cTraceAz !== null ? ' For a crystal elongated along c, length-slow means optically positive.' : '';
      items.push({ k: p.shape === 'rhomb' ? 'Slow direction' : 'Sign of elongation', v: `${e}${c} Test: turn the ${diag} to ${dir}, parallel to γ′ of the plate. The colour rises if the ${diag} is the slow direction and falls if it is the fast one.` });
    }
    if (plateNm > 0) {
      const u = plateU(o.slowAz + stage, plateSign);
      items.push({
        k: 'Plate now',
        v:
          Math.abs(u) < 0.05
            ? 'The grain is at extinction, so you see the plate colour alone.'
            : u > 0
              ? `Adding: Z′ of the grain is within 45° of γ′, so the colour moves up the chart (Γ + ${plateNm} = ${Math.round(o.gamma + plateNm)} nm at the 45° position).`
              : `Subtracting: Z′ of the grain is within 45° of X′ of the plate, so the colour moves down the chart (|Γ − ${plateNm}| = ${Math.round(Math.abs(o.gamma - plateNm))} nm at the 45° position).`
      });
    }
  }
  if (fk.kind !== 'none') {
    const e2 = apparent2E(p);
    const extra =
      p.cls === 'biaxial' && info.sign !== 0
        ? ` 2V = ${info.twoV.toFixed(1)}°; apparent 2E = ${e2 === null ? 'beyond the critical angle (the optic axes cannot be seen together)' : e2.toFixed(1) + '° in air'}.`
        : '';
    items.push({ k: 'Interference figure', v: `${fk.label}. ${info.label}.${extra}` });
    const plate = plateNm > 0 ? '' : 'Insert a full-wave (530 nm) plate first. ';
    let rule = '';
    if (fk.kind === 'u-oa' || fk.kind === 'u-oa-off')
      rule = `${plate}With γ′ ${dir}, the two quadrants beside the melatope that lie along γ′ turn ${pos ? 'blue (addition)' : 'yellow (subtraction)'} and the other two turn ${pos ? 'yellow' : 'blue'}: ${pos ? 'positive' : 'negative'}. In thick crystals, the colour rings move inward where the plate adds and outward where it subtracts.`;
    else if (fk.kind === 'u-flash')
      rule = 'The broad, fuzzy cross fills the field at extinction and splits and leaves within a few degrees of rotation. The optic axis lies in the section; read the sign from the sign of elongation instead (for crystals elongated along c, length-slow means positive).';
    else if (fk.kind === 'u-off-out')
      rule = 'The melatope is outside the field, so colour rings sweep across it as the stage turns. Choose a grain with lower interference colours to find an optic-axis figure.';
    else if (fk.kind === 'b-bxa' || fk.kind === 'b-off2')
      rule = `${plate}Turn the stage until the melatopes lie along γ′ (${dir}), the 45° position. The area between the melatopes (the convex side of the isogyres) turns ${pos ? 'yellow (subtraction)' : 'blue (addition)'} and the area outside them turns ${pos ? 'blue' : 'yellow'}: ${pos ? 'positive' : 'negative'}.`;
    else if (fk.kind === 'b-oa' || fk.kind === 'b-off1')
      rule =
        info.twoV > 84
          ? 'At the 45° position the isogyre is almost straight because 2V is close to 90°, so this figure cannot give the sign.'
          : `${plate}At the 45° position the isogyre curves, with its convex side towards the acute bisectrix; the curvature estimates 2V. With the optic-axial plane along γ′ (${dir}), the convex side turns ${pos ? 'yellow' : 'blue'}: ${pos ? 'positive' : 'negative'}.`;
    else if (fk.kind === 'b-bxo')
      rule = 'The isogyres leave the field within a few degrees of rotation. Read with the Bxa rule, this figure gives the wrong sign: use a Bxa or optic-axis section instead.';
    else if (fk.kind === 'b-on')
      rule = 'Flash figure. The section contains X and Z, so it shows the full birefringence nγ − nα: the best grain for measuring Δn, but not for the sign.';
    else rule = 'No melatope in the field. Choose a grain with lower interference colours, nearer an optic-axis section.';
    items.push({ k: 'Reading the sign', v: rule });
  }
  return items;
}
