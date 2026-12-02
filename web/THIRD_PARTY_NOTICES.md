# Third-party notices

The earlier seasonal effect used [Snow Flakes by designali-in on 21st.dev](https://21st.dev/@designali-in/components/snow-flakes) as a reference. Its redistribution licence was not supplied. The source release replaces that implementation with original CSS texture layers in `Atmosphere.tsx` and `journal.css`, retaining reduced-motion, hidden-tab suspension and pointer-event handling. The footer credits the visual inspiration. That replacement does not redistribute Snow Flakes source, demos, screenshots or videos. The separately licensed Background Gradient Animation adaptation is described below.

Existing opening imagery and place-data attribution: `public/PHOTO_CREDITS.md` and the credits shown in the destination picker. Original landmark SVGs are part of this project.

Map data © OpenStreetMap contributors, [ODbL and attribution](https://www.openstreetmap.org/copyright). Nearby place fallback uses the Wikipedia geosearch API, with links to the individual articles; no article bodies or images are copied into the app.

DM Sans and DM Serif Display are loaded through Google Fonts. Runtime dependencies retain their licenses in their installed packages and lockfile. This notice does not replace those licenses.

## Background Gradient Animation by Ali Imam / designali-in

Primary 21st.dev source for the ambient destination background:
https://21st.dev/@designali-in/components/background-gradient-animation
Official MCP demo ID 2068, retrieved 2026-12-01. The component page lists MIT License.

Adapted in web/src/BackgroundGradientAnimation.tsx and destination-scene.css.
The adaptation keeps five radial colour fields, scopes tokens to each destination,
removes global body mutations, pointer tracking and blur filters, and uses native
CSS motion with reduced-motion and hidden-tab suspension. No marketplace demo,
preview media or third-party screenshots are redistributed. Destination landmark
SVGs remain original Lost In artwork.

MIT License

Copyright (c) Ali Imam (designali-in)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.


## Browser local AI and OCR

Private question answering runs DistilBERT base cased distilled SQuAD (Hugging Face,
Apache-2.0) using the Xenova ONNX conversion at revision
`bdbb0a5e9c617c3c7ea9f3cbaf2be3ad871bcd7d`. It extracts English answer spans;
it is not a general-purpose conversational model. Source/model card:
https://huggingface.co/distilbert/distilbert-base-cased-distilled-squad
https://huggingface.co/Xenova/distilbert-base-cased-distilled-squad

Transformers.js 4.3.2 (Hugging Face, Apache-2.0) and ONNX Runtime Web
(Microsoft, MIT) perform inference. Tesseract.js 7.0.0 and Tesseract.js-core
(Apache-2.0) perform local image OCR. English weights are from
`tesseract-ocr/tessdata_fast` tag 4.1.0 (Apache-2.0):
https://github.com/tesseract-ocr/tessdata_fast/tree/4.1.0

The build downloads public weights pinned by revision and SHA-256 and copies
runtime files from the locked npm dependencies. Full licences are served under
`/ai/licenses/`. Original project MIT licensing does not replace these licences.
Model binaries are generated build assets and excluded from the source snapshot.
No private documents, images or prompts are sent with model downloads.
