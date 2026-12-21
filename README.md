# Study Reader

A desktop PDF reader for studying: mark up what you read, then pull it onto a whiteboard to think it through.
Built with Electron for Windows; the interface comes from a Claude Design project (v8).

## What it does

- **Home**: recent PDFs shown by the top of their first page, and folders of PDFs.
- **Folders**: the files open together as tabs and share one board.
- **Right-click** a file to rename, move, copy to a folder or remove it. Removing never deletes the PDF.
- **Read**: highlight and tag passages, write notes, draw, sign, bookmark pages and search.
- **Board**: a whiteboard beside the page. Drag in pages, highlights and snips; cards link back to their page.
- **Themes**: light, dark and seasonal.

Everything stays on your device and the app never needs the network. Word and PowerPoint files are not
supported; export them to PDF first.

## Run

```
npm install
npm start          # copies fonts, pdf.js and OCR data into app/vendor, then launches
npm run dist       # builds the Windows installer and portable exe into dist/
```

Bundled: DM Sans, DM Mono, Lora and Caveat typefaces, Phosphor icons, React, pdf.js and Tesseract OCR.

## Notes

- The app points to your PDFs instead of copying them. If you move one, open it from its new place and its marks come back.
- Annotations autosave to the device; Save marks them as saved. Closing with unsaved edits asks first.
- The CSP allows `unsafe-eval` because the design runtime (`app/support.js`) compiles its templates in the browser.
