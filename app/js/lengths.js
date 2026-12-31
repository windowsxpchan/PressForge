/* Lengths in the unit of your choice: reading and writing them. SPDX-License-Identifier: AGPL-3.0-only */
import { app } from './state.js';
import { UNITS } from './model.js';

/** What was typed, in points: "5", "5,2", "5 cm" or "2in". Without a unit it is in the current one. Null when it is no number. */
export function lengthOf(text, unit = app.unit.n) {
  const m = /^([+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+))\s*(mm|cm|in|pt|px|")?$/i.exec(String(text).trim()); if (!m) return null;
  return parseFloat(m[1].replace(',', '.')) * UNITS[m[2] === '"' ? 'in' : (m[2] ?? unit).toLowerCase()];
}
const places = () => (['cm', 'in'].includes(app.unit.n) ? 100 : 10);
/** A length in the current unit, rounded so that it reads well. */
export const inUnit = (v) => Math.round((v / app.unit.k) * places()) / places() + 0;
export const sizeText = (w, hh) => `${inUnit(w)} × ${inUnit(hh)} ${app.unit.n}`;
export function setUnit(n) { app.unit = { n, k: UNITS[n] }; try { localStorage.setItem('pf-unit', n); } catch { /* private mode */ } }
