# Third-party material

The MIT licence applies to original Lost In code and documentation. Dependencies
retain the licences distributed in their packages; lockfiles record exact versions.

- Destination photographs: individual author, source and licence links are in
  `web/public/PHOTO_CREDITS.md`. Resized and cropped ShareAlike copies retain the
  stated ShareAlike licence. These photographs are outside the MIT grant.
- Geographic destination dataset: GeoNames, CC BY 4.0, https://www.geonames.org/.
  Natural Earth land geometry is public domain, https://www.naturalearthdata.com/.
- Map tiles and map data: OpenStreetMap contributors, ODbL and tile-service policy,
  https://www.openstreetmap.org/copyright. Runtime discovery links to Wikipedia.
- DM Sans and DM Serif Display: Google Fonts, SIL Open Font License. The website
  loads these fonts from the Google Fonts service.
- Manrope: The Manrope Project Authors, SIL Open Font License 1.1. The local
  destination-picker font and full notice are distributed in `web/public/fonts/`.
- Seasonal visual inspiration: designali-in / Snow Flakes on 21st.dev. The
  source release uses a new original CSS texture implementation; marketplace
  component source and preview media are excluded. See `web/THIRD_PARTY_NOTICES.md`.
- Original illustrated opening assets were generated/assembled for the Lost In
  prototype. Historical source references and production experiments outside this
  application are not part of the source release.

No private traveller documents, group photos, repayment proofs or account data
belong in a source distribution. Firebase web API keys are public client
configuration, but this source release excludes live configuration files as well
as server credentials.

Ambient background: the MIT-licensed Background Gradient Animation by designali-in on 21st.dev is adapted in web/src/BackgroundGradientAnimation.tsx. Source, modifications and full notice: web/THIRD_PARTY_NOTICES.md.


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
