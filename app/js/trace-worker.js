/* Finds outlines away from the window, so the sliders never stick. SPDX-License-Identifier: AGPL-3.0-only */
import { trace } from './curves.js';
onmessage = ({ data: d }) => { try { postMessage({ id: d.id, pieces: trace(new Float32Array(d.field), d.w, d.h, d.opts) }); } catch (e) { postMessage({ id: d.id, error: e.message }); } };
