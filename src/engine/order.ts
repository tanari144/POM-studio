// ============================================================================
// 6. INTERFERENCE ORDER
// ============================================================================
export const ORDER_STEP_NM = 551; // Order boundaries at the sensitive tints (Sørensen 2013)
export const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV'];
export function getInterferenceOrder(gammaNm: number) {
  // A boundary value belongs to the lower order: 551 nm is the end of the first order (the "first-order red" plate)
  const n = Math.max(1, Math.ceil(Math.abs(gammaNm) / ORDER_STEP_NM - 1e-9));
  return { number: n, roman: ROMAN[n - 1] || `${n}` };
}
