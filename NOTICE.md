# Credits and licences

PressForge is free software under the [GNU AGPL, version 3 only](LICENSE), without any warranty.

| Part | Comes from | Licence |
|---|---|---|
| `app/js/pub/`, `app/js/shapes.js` | Ported to JavaScript from [libmspub](https://github.com/LibreOffice/libmspub), Document Liberation Project. The parts that write files are new | [MPL 2.0](https://mozilla.org/MPL/2.0/) |
| `tests/fixtures/` (except `slides*`), `app/blank.pub` | Sample files, and an empty publication made from one of them, from [Apache POI](https://github.com/apache/poi) | Apache 2.0 |
| `PressForge.exe` and its libraries | [Electron](https://github.com/electron/electron) and Chromium | MIT and others, see `LICENSE.electron.txt` and `LICENSES.chromium.html` beside the program |

Clipart and photos found in the program belong to their makers. Openverse, Wikimedia, iNaturalist, NASA, StockSnap and Pexels do not endorse PressForge. PressForge records the maker and licence of each picture in your design and lists them under Uploads, Picture credits.

The interface and its icons were made for PressForge and are covered by its own licence. Versions up to 0.3.0 used icons and theme values from Euro Office and ONLYOFFICE; their credits are in the `NOTICE.md` of those versions.

PressForge is not made, sponsored or endorsed by Microsoft, Adobe, Euro Office, ONLYOFFICE or Ascensio System SIA. Product names belong to their owners.

## Background remover

These files are not in the repository. `tools/get-ai.ps1` fetches them, checks them, and puts them in `app/vendor/`.

- **ISNet model** (`isnet.onnx`), published by onnx-community at <https://huggingface.co/onnx-community/ISNet-ONNX> under AGPL-3.0. ISNet comes from "Highly Accurate Dichotomous Image Segmentation" by Xuebin Qin and others: <https://github.com/xuebinqin/DIS>.
- **ONNX Runtime Web 1.31.1**, <https://github.com/microsoft/onnxruntime>, MIT licence:

> MIT License
>
> Copyright (c) Microsoft Corporation
>
> Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

## Pictures from words

None of these files are in the repository or the setup program. PressForge downloads them only when you ask for it in the Create panel, from fixed versions, and checks each one against a known SHA-256 value.

| Part | Comes from | Licence |
|---|---|---|
| Engine | [stable-diffusion.cpp](https://github.com/leejet/stable-diffusion.cpp) | MIT |
| Fast | DreamShaper 8 LCM, by Lykon, as a [GGUF file by haven-ai-companion](https://huggingface.co/haven-ai-companion/dreamshaper8-lcm-gguf) | [CreativeML OpenRAIL-M](https://huggingface.co/spaces/CompVis/stable-diffusion-license), free to use and share, with a list of uses that are not allowed. This is not an open source licence |
| Best quality | [FLUX.2 klein 4B](https://huggingface.co/black-forest-labs/FLUX.2-klein-4B) by Black Forest Labs, as a [GGUF file by leejet](https://huggingface.co/leejet/FLUX.2-klein-4B-GGUF), and [Qwen3 4B](https://huggingface.co/unsloth/Qwen3-4B-GGUF) by the Qwen team, as a GGUF file by Unsloth | Apache 2.0 |

## Google Fonts

No Google font comes with PressForge. It fetches the ones you choose from [Google Fonts](https://fonts.google.com). They are open fonts, mostly under the SIL Open Font License, and each one's own page there names its makers and licence.

## Setup program

The setup program is made with [Inno Setup](https://jrsoftware.org/isinfo.php) by Jordan Russell and Martijn Laan.
