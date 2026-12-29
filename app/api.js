/* Puts the PressForge editor inside another page. The shape follows the ONLYOFFICE / Euro Office DocsAPI. SPDX-License-Identifier: AGPL-3.0-only
   const editor = new PressForgeAPI.DocEditor('placeholder', { document: { url, title }, events: { onRequestSaveAs(e) {} } }); */
(() => {
  const base = new URL('.', document.currentScript.src);
  class DocEditor {
    constructor(id, config = {}) {
      const place = typeof id === 'string' ? document.getElementById(id) : id; if (!place) throw new Error('PressForge: no element ' + id);
      this.config = config; this.frame = document.createElement('iframe'); this.frame.src = new URL('index.html?embed=1', base).href; this.frame.title = 'PressForge'; this.frame.allow = 'clipboard-read; clipboard-write; local-fonts'; this.frame.style.cssText = `border:0;width:${config.width ?? '100%'};height:${config.height ?? '100%'}`; place.replaceWith(this.frame);
      this.onMessage = (e) => {
        if (e.source !== this.frame.contentWindow || e.origin !== base.origin || !e.data?.pressforge) return; const { event, data } = e.data;
        if (event === 'onLoaded') this.send('init');
        if (event === 'onAppReady') { const d = config.document; if (d?.buffer) this.openDocumentFromBinary(d.buffer, d.title); else if (d?.url) this.send('openDocument', { url: new URL(d.url, location.href).href, title: d.title }); else this.send('new', d?.page ?? { w: 595.28, h: 841.89 }); }
        config.events?.[event]?.({ target: this, data });
      };
      addEventListener('message', this.onMessage);
    }
    send(command, data) { this.frame.contentWindow.postMessage({ pressforge: true, command, data }, base.origin); }
    openDocumentFromBinary(buffer, title = '') { this.send('openDocumentFromBinary', { buffer: new Uint8Array(buffer), title }); }
    /** format: pforge, pub or png. The answer arrives as onDownloadAs with { fileType, buffer }. */
    downloadAs(format = 'pforge') { this.send('downloadAs', { format }); }
    destroyEditor() { removeEventListener('message', this.onMessage); this.frame.remove(); }
  }
  globalThis.PressForgeAPI = { DocEditor };
})();
