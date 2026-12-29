/* The only bridge between the window and the computer. SPDX-License-Identifier: AGPL-3.0-only */
const { contextBridge, ipcRenderer: ipc } = require('electron');
contextBridge.exposeInMainWorld('pressforgeDesktop', {
  open: () => ipc.invoke('open'), save: (o) => ipc.invoke('save', o), pdf: (o) => ipc.invoke('pdf', o), print: (o) => ipc.invoke('print', o),
  initialFile: () => ipc.invoke('initial'), setDirty: (d) => ipc.send('dirty', !!d), setTheme: (dark) => ipc.send('theme', !!dark), closeNow: () => ipc.send('close-now'),
  onOpenFile: (f) => ipc.on('open-file', (_e, x) => f(x)), onCloseRequest: (f) => ipc.on('close-request', () => f()),
});
