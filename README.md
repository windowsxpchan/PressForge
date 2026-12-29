<p align="center"><img src="docs/images/banner.png" alt="PressForge: open source page layout that opens and saves Microsoft Publisher files" width="100%"></p>

<p align="center">
  <a href="https://github.com/windowsxpchan/PressForge/actions/workflows/tests.yml"><img alt="Tests" src="https://github.com/windowsxpchan/PressForge/actions/workflows/tests.yml/badge.svg"></a>
  <a href="https://github.com/windowsxpchan/PressForge/releases"><img alt="Latest release" src="https://img.shields.io/github/v/release/windowsxpchan/PressForge?color=2563eb&label=release"></a>
  <a href="LICENSE"><img alt="Licence: AGPL 3.0" src="https://img.shields.io/badge/licence-AGPL--3.0-0e7c9b"></a>
  <img alt="Runs on Windows" src="https://img.shields.io/badge/runs%20on-Windows-1b3a57">
  <img alt="Opens .pub files from Publisher 97 to 2010" src="https://img.shields.io/badge/opens-.pub%2097%E2%80%932010-10b981">
  <img alt="Opens Illustrator .ai files" src="https://img.shields.io/badge/opens-.ai-10b981">
  <img alt="Electron 45" src="https://img.shields.io/badge/Electron-45-1b3a57?logo=electron&logoColor=white">
</p>

<p align="center"><b>Open your old Publisher files, change them, and save them as .pub again.</b><br>
Make flyers, cards, calendars and posters, with free tools that run on your own PC.<br><br>
<a href="https://github.com/windowsxpchan/PressForge/releases/latest"><b>⬇ Download for Windows</b></a><br><br>
<a href="#get-it">Get it</a> · <a href="#what-it-does">What it does</a> · <a href="#publisher-files">Publisher files</a> · <a href="#build-and-test">Build and test</a> · <a href="docs/COMPATIBILITY.md">What works</a></p>

![The editor with the Layers panel open](docs/images/editor.png)

## What it does

- **Publisher files.** Opens `.pub`, and saves new and changed text, shapes, pictures, tables, groups and pages back to `.pub`.
- **Illustrator files.** Opens `.ai` files as shapes, words and pictures you can change, with one page for each artboard. See [what works](docs/COMPATIBILITY.md#illustrator-files).
- **Pictures from words.** Describe a picture and PressForge draws it on your own computer. There is a fast model (1.8 GB) and a finer one (5.1 GB). Each is an optional download, and nothing you type is sent anywhere.
- **Any page size, or none.** Start from A4, Letter, a business card, your own size, or an infinite canvas.
- **1,939 templates you can search.** Search them right from the start screen: flyers, posters, invitations, business cards, calendars, menus, certificates, newsletters and more, with sets for the seasons, for holidays such as Christmas, Hanukkah, Eid, Diwali and Holi, and for birthdays, weddings and other life events. Calendars fill in the right dates, and 100 polished social media designs are ready for your own photos.
- **WordArt.** 150 ready styles and 34 text shapes, from gold and chrome to neon, bubble, glitch and bold caption looks.
- **Google Fonts.** Pick from nearly 2,000 more fonts. The ones you use are kept on your computer and inside the design, so they work offline and for the people you share it with.
- **Things that belong together.** Move a box and the words, icon or picture on it come along. Make text longer and what is below makes room. Hold Ctrl to move something on its own.
- **Content that scales.** Drag a corner to scale a box with its text and lines. Drag a side to reflow. Change the page size and the design follows.
- **Layers and versions.** Reorder, hide, lock and rename layers. Name a version and go back to it at any time.
- **A media gallery for each design.** Import your own pictures or a whole folder, and use them when you like. They are kept in the `.pforge` file, even before they are on a page.
- **Replace anything.** Right-click an item and swap it for a picture, clipart, a shape, text or WordArt. It keeps its place, angle and layer.
- **Works with Nextcloud.** Sign in to your own server, then open and save designs there and import the pictures you keep on it. You sign in on the server's own page, so PressForge never sees your password.
- **Work together.** Share a design through Nextcloud and change it at the same time. Everyone's changes arrive within several seconds, you see who else is there, and undo only takes back your own work.
- **Saves by itself.** Every 5 minutes, into the design's own file. You can change how often in Settings.
- **Free clipart.** Search Openclipart and Iconify together, or Wikimedia Commons and Openverse, with no account. Add pictures as PNG, and keep each maker and licence.
- **Brand kits.** Keep logos, colours and fonts together and put them on any design with one click. Shades are kept, so text stays readable.
- **Background remover and effects.** Cut the subject out of a picture, or blur, darken or recolour what is behind it. Add an outline or a shadow. It all runs on your own computer, brushes fix what it misses, and the original can always come back.
- **Yours to set up.** Light or dark, seven accent colours, how much things move, units, rulers, snapping, spelling and more, all in Settings.
- **Updates.** PressForge looks for new versions once a day and asks before it installs one. You can turn that off in Settings.
- **Export.** PDF with real text, PNG up to 300 dpi, SVG and PowerPoint.

| Pictures from words | Background effects |
|---|---|
| ![The Create panel with three pictures it drew, one of them on the page](docs/images/create.png) | ![The background window with a new background colour and an outline around a robot](docs/images/effects.png) |

| Media gallery | Replace anything |
|---|---|
| ![The Media panel with imported pictures, one of them on the page](docs/images/media.png) | ![The Replace window with pictures from the gallery](docs/images/replace.png) |

| Templates | WordArt |
|---|---|
| ![The template gallery on the start screen](docs/images/templates.png) | ![The WordArt gallery beside a page of examples](docs/images/wordart.png) |

| Clipart | Infinite canvas |
|---|---|
| ![Clipart search results from several libraries](docs/images/clipart.png) | ![Several designs side by side on an infinite canvas](docs/images/infinite.png) |

| Start screen | Settings |
|---|---|
| ![The start screen with page sizes](docs/images/start.png) | ![The Settings window](docs/images/settings.png) |

| Dark theme |
|---|
| ![The Elements panel in the dark theme](docs/images/dark.png) |

## Get it

PressForge runs on 64-bit Windows as its own program. It works offline, apart from clipart search, Google Fonts you have not used yet, Nextcloud, the update check and the picture model downloads.

1. Download `PressForge-Setup` from [Releases](https://github.com/windowsxpchan/PressForge/releases/latest) and run it. It installs for your user only, so it needs no administrator rights.
2. Open PressForge from the Start menu.

To use it without installing, download the ZIP instead, unpack it and open `PressForge.exe`. You can also [build it yourself](#build-and-test).

To remove it, use Windows Settings, Apps. Your designs stay where you saved them, and downloaded picture models are deleted.

The program is not code-signed, so Windows may show a warning the first time.

### Making pictures from words

Open the **Create** panel, pick a quality and choose **Download** once. After that it works offline.

| | Fast | Best quality |
|---|---|---|
| Download | 1.8 GB | 5.1 GB |
| Time for a square picture on a laptop with Intel Iris Xe graphics | About 30 seconds | About 2 minutes |
| Good at | Scenes and backgrounds | Following your words and the style you pick |
| Licence | [CreativeML OpenRAIL-M](https://huggingface.co/spaces/CompVis/stable-diffusion-license), with some uses not allowed | Apache 2.0 |

## Publisher files

Microsoft never published the `.pub` format. PressForge builds on [libmspub](https://github.com/LibreOffice/libmspub) for reading. The writer is new, worked out by comparing real files.

> [!NOTE]
> Saved files were tested in Microsoft Publisher 2010: all 1,939 templates open there, and so do about 250 changed copies of real Publisher files. Other Publisher versions have not been tried, so keep your originals. If something looks wrong in yours, [tell us](https://github.com/windowsxpchan/PressForge/issues).

| | Publisher 2002 to 2010 | 98 and 2000 | 97 |
|---|---|---|---|
| Open | Yes | Yes, simpler styling | Text and basic layout |
| Save changes to text and positions | Yes | Yes | No |
| Save new objects, pages and pictures | Yes | No | No |

Tables keep their lines and cell colours. A few effects cannot be saved to `.pub` yet. PressForge lists what will be missing before it saves, and its own `.pforge` format keeps everything. The full list is in [What works](docs/COMPATIBILITY.md).

## Build and test

You need only Windows PowerShell. The build downloads Electron (159 MB), checks it against the published checksum and writes `dist\PressForge`.

```powershell
powershell -ExecutionPolicy Bypass -File tools\build.ps1
```

To also make the setup program, install [Inno Setup 7](https://jrsoftware.org/isinfo.php) and add `-Iscc` with the path to its `ISCC.exe`.

With an unpacked Electron, run the test sets. Each writes `report.json` to its folder.

```powershell
electron desktop\test.cjs engine out\engine
electron desktop\test.cjs ui out\ui
electron desktop\test.cjs cloud out\cloud
electron desktop\test.cjs together out\together
electron desktop\test.cjs fonts out\fonts
```

| Folder | What is in it |
|---|---|
| `app/` | The editor: plain JavaScript modules, no build step |
| `app/js/pub/` | The `.pub` reader and writer |
| `app/js/ai/` | The Illustrator file reader |
| `app/api.js` | Embedding in other web pages, with calls in the style of the ONLYOFFICE DocsAPI |
| `desktop/` | The program window, file access, printing, updates, picture models and tests |
| `tests/` | File checks and sample files |
| `tools/` | Build, setup program, icon and README pictures. `get-ai.ps1` fetches the background remover, and the build runs it for you |

## Licence and credits

[AGPL 3.0](LICENSE). The `.pub` code is MPL 2.0 and based on libmspub. Details are in [NOTICE.md](NOTICE.md).

PressForge is not made or endorsed by Microsoft, Adobe, Euro Office or ONLYOFFICE.
