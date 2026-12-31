/* The light version people can try on the website. tools/web.cjs marks its page; the desktop program never does. SPDX-License-Identifier: AGPL-3.0-only */
import { h, icon, modal } from './dom.js';

/** Address of the setup program in the web version, undefined in the desktop program. */
export const web = document.documentElement.dataset.web;
const HOME = 'https://github.com/windowsxpchan/PressForge', get = (text = 'Get the full program', cls = 'primary') => h('a', { class: 'getapp ' + cls, href: web, title: 'Download the free PressForge setup program for 64-bit Windows' }, icon('download', 18), h('span', {}, text));

/** Says kindly that something needs the Windows program, and offers it. */
export function needApp(what, why) {
  return modal(what, [h('p', {}, why), h('p', {}, 'The full program is free and runs on 64-bit Windows. Save your design as a .pforge file here, and it opens there just as you left it.'), h('div', { class: 'webget' }, get())], [{ label: 'Carry on here' }], 'webdlg');
}
/** The panel shown where the program has one that cannot work in a browser. */
export const appPanel = (text) => [h('p', { class: 'note' }, text), get()];
export const webButton = () => get();
/** Takes the place of the news on the first screen. */
export const webIntro = () => h('section', { class: 'webintro' }, h('div', {}, h('b', {}, 'You are trying PressForge in your browser'), h('p', {}, 'Nothing to install and no account. The files you open stay on your device. The free Windows program adds background removal, pictures from words, Google Fonts, shared editing and PDF files with CMYK inks.')), get());
export const webAbout = () => h('p', {}, 'This is the web version. ', h('a', { href: HOME, target: '_blank', rel: 'noopener' }, 'Get the source code'), ' or the ', h('a', { href: web }, 'full program for Windows'), '.');
