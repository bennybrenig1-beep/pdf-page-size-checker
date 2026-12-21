# PDF Page Size Checker

Check whether the pages in a PDF match the size you meant to export. Useful for printable downloads and print-on-demand interiors. It does not certify that a PDF meets your printer's requirements.

## Try it

1. Download and unzip the repository on a computer. Open `dist/pdf-page-size-checker.html` in a current browser. No install or internet connection is required. If it opens as a file preview rather than a webpage, download and open it in Chrome or Firefox on a computer.
2. Use **Try a sample** to see a three-page US Letter document with one deliberately different page. Or choose your own PDF.
3. Pick an expected size and click **Check page sizes**. If a page does not match, its page number and measured dimensions appear first.

Start with **Full page** to check the PDF page dimensions. For a print PDF with bleed, **Finished size** reads the declared TrimBox if present; otherwise it uses the CropBox or MediaBox and names the fallback. **Visible area** reads the CropBox and falls back to MediaBox. These are declared PDF boundaries, not measurements of the drawn content.

The built-in presets are US Letter (8.5 × 11 in), A4 (210 × 297 mm), and 6 × 9 in. You can set landscape or enter a custom size. A match means each side is within 0.5 PDF points (about 0.18 mm) of the expected size, after applying the page rotation and `/UserUnit`. The comparison itself uses unrounded values.

The checker does not change PDFs or verify artwork, actual bleed, image resolution, margins, fonts or printer requirements. It supports PDFs up to 40 MiB and 2,000 pages, does not handle encrypted PDFs, and stops a slow parse after 25 seconds. The report checks every page and displays up to 200 rows, with differences and unreadable pages first.

## How privacy works

The HTML includes its dependencies and reads the selected document bytes into an in-browser worker. It does not send the PDF, its name or the results anywhere. It does not save a PDF or browser preferences. The PDF parser reads metadata; it does not render the document or execute its embedded scripts. Only open documents you trust; a page-size checker does not tell you whether a PDF is safe.

## Develop or test

Use Node.js 22 and npm:

```sh
npm ci
npm test
npm run build
```

The test suite creates synthetic PDFs in memory. The build regenerates the offline HTML file and bundled dependency notices. `src/measure.mjs` reads PDF geometry, `src/sizes.mjs` handles units and comparison, `src/worker.mjs` isolates PDF parsing, and `src/app.mjs` connects the controls and results. No account, API key or service is needed.

## License

The project source is available under the [MIT License](LICENSE). Bundled dependencies retain their own licenses; see [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt).
