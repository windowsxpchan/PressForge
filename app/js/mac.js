/* What differs on a Mac: the Command key takes the place of Ctrl. SPDX-License-Identifier: AGPL-3.0-only */
export const mac = /^Mac/.test(navigator.platform);
/** Whether the key for shortcuts and for adding to a selection is held. On a Mac, Ctrl and a click is a right-click. */
export const ctrl = (e) => (mac ? e.metaKey : e.ctrlKey);
/** Names of keys as this computer shows them. */
export const keys = (t) => (!mac || typeof t !== 'string' ? t : t.replace('Ctrl+Y', '⇧⌘Z').replace('Ctrl+H', '⇧⌘H').replace(/Ctrl\+Shift\+/g, '⇧⌘').replace(/Ctrl\+?/g, '⌘').replace(/\bAlt\b\+?/g, '⌥'));
