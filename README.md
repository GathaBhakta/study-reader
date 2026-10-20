# Study Reader

A desktop PDF reader for studying: highlight, tag, write in the margins, sign, and password-protect.
Built with Electron; the UI comes from the Claude Design project "Study Reader v4".

## Run

```
npm install
npm start          # copies fonts, pdf.js, OCR data into app/vendor, then launches
npm run dist       # builds the Windows installer and portable exe into dist/
```

Everything is bundled (typefaces: DM Sans, DM Mono, Lora; React; pdf.js; Tesseract OCR), so the app never needs the network.

## Notes

- Annotations autosave to the device; Save marks them as saved. Closing with unsaved edits asks first.
- Theme follows the system by default; the top-bar button cycles system / light / dark.
- The CSP allows `unsafe-eval` because the design runtime (`app/support.js`) compiles its templates in the browser.
