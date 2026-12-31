/* Takes a picture of a window for a person to look at. Windows sometimes refuses while several windows are open. That says nothing about PressForge, so the check goes on without it. SPDX-License-Identifier: AGPL-3.0-only */
module.exports = async (contents, file) => {
  for (let i = 0; i < 4; i++) try { return require('fs').writeFileSync(file, (await contents.capturePage()).toPNG()); } catch { await new Promise((r) => setTimeout(r, 300)); }
  console.log('no picture: ' + file);
};
