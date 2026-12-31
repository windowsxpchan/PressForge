/* The only bridge between the window and the computer. SPDX-License-Identifier: AGPL-3.0-only */
const { contextBridge, ipcRenderer: ipc } = require('electron');
const mac = process.platform === 'darwin';
contextBridge.exposeInMainWorld('pressforgeDesktop', {
  open: () => ipc.invoke('open'), save: (o) => ipc.invoke('save', o), pdf: (o) => ipc.invoke('pdf', o), print: (o) => ipc.invoke('print', o), pdfBytes: (o) => ipc.invoke('pdf-bytes', o),
  initialFile: () => ipc.invoke('initial'), setDirty: (d) => ipc.send('dirty', !!d), setTheme: (dark) => ipc.send('theme', !!dark), closeNow: () => ipc.send('close-now'),
  update: { check: () => ipc.invoke('update-check'), get: () => ipc.invoke('update-get'), apply: () => ipc.invoke('update-apply'), cancel: () => ipc.send('update-cancel'), onProgress: (f) => { ipc.removeAllListeners('update-progress'); ipc.on('update-progress', (_e, p) => f(p)); } },
  // The engine that draws pictures from words is for Windows only, so far.
  create: mac ? undefined : { state: () => ipc.invoke('create-state'), install: (m) => ipc.invoke('create-install', m), make: (o) => ipc.invoke('create-make', o), remove: (m) => ipc.invoke('create-remove', m), stop: () => ipc.send('create-stop'), onProgress: (f) => { ipc.removeAllListeners('create-progress'); ipc.on('create-progress', (_e, p) => f(p)); } },
  fonts: { call: (what, f) => ipc.invoke('fonts', what, f) },
  cloud: { call: (what, ...a) => ipc.invoke('cloud', what, ...a) },
  batch: { pick: (o) => ipc.invoke('batch-pick', o), out: () => ipc.invoke('batch-out'), read: (id) => ipc.invoke('batch-read', id), write: (o) => ipc.invoke('batch-write', o), show: (id) => ipc.invoke('batch-show', id) },
  photoKey: (k) => ipc.invoke('photo-key', k),
  inkProfiles: (name) => ipc.invoke('ink-profiles', name),
  onMenuKey: (f) => ipc.on('menu-key', (_e, k) => f(k)),
  screens: () => ipc.invoke('screens'),
  onOpenFile: (f) => ipc.on('open-file', (_e, x) => f(x)), onCloseRequest: (f) => ipc.on('close-request', () => f()),
});
