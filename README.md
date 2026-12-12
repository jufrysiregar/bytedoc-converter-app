# ByteDoc

ByteDoc is a bilingual (Indonesian and English) browser app for PDF tools, document conversion, and photo editing. Most tools process selected files locally in the browser, without uploading them to a ByteDoc server.

## Requirements

- Node.js 20.19+ or 22.12+
- npm
- A current desktop or mobile browser

## Run locally

```powershell
npm install
npm run dev
```

Vite prints the local URL, usually `http://localhost:5173`.

Useful commands:

```powershell
npm run build       # create the production site in dist/
npm run preview     # serve the production build locally
npm run lint        # check source with oxlint
```

The `postinstall` script prepares the PDF.js standard fonts and character maps used by the app. Run `npm install` after cloning so those assets are available.

## Tech stack

### Languages and UI

- **JavaScript (ES modules)** for application logic.
- **JSX** for React components.
- **CSS** with Tailwind CSS 4 for styling.
- **React 19** for the interface, **React Router 7** for client-side routes, and **Vite 8** for development and production builds.
- **Lucide React** for interface icons.

### Document and file processing

- **pdf-lib** for editing and generating PDFs; **pdfjs-dist** for reading, rendering, and previewing PDF pages.
- **pdf-lib-encrypt** and **@pdfsmaller/pdf-decrypt** for PDF password protection and supported unlock flows.
- **mammoth** and **docx** for Word document conversion.
- **pptxgenjs** for PowerPoint generation; **JSZip** and project helpers for reading PPTX contents.
- **xlsx** for spreadsheet reading and writing.
- **html2pdf.js** for HTML-to-PDF output.
- **jszip** for packaging multiple output files; **file-saver** for downloads.
- Browser **Canvas APIs** for image editing, resizing, rendering, and compression.

### AI, OCR, and development tools

- **@huggingface/transformers** with ONNX Runtime Web for Photo Studio background removal in the browser.
- **tesseract.js** for OCR support in document processing. The standalone OCR PDF tool is currently marked in preparation.
- **oxlint** for source linting.

The feedback form submits its text to Formspree. This is separate from document and image processing.

## Features

There are 30 tools in the catalog. 27 are active and 3 are marked as in preparation in `src/lib/registry.jsx`.

### Active tools

- **Organize PDF:** Merge, Split, Remove Pages, Extract Pages, Organize PDF, and Scan to PDF using the device camera.
- **Optimize PDF:** Compress PDF with presets or a target size.
- **Convert to PDF:** JPG to PDF, Word to PDF, PowerPoint to PDF, Excel to PDF, and HTML to PDF.
- **Convert from PDF:** PDF to JPG, Word, PowerPoint, and Excel.
- **Photo Studio:** Change a photo background, crop and resize to common ID photo dimensions, and export or compress as JPG/PNG.
- **Edit PDF:** Rotate, add page numbers, add a watermark, crop pages, sign PDFs and fill supported form fields, or export text as Markdown.
- **PDF Security:** Protect PDF with an AES-256 password, unlock supported PDFs, permanently redact areas, and compare two PDFs.

### In preparation

- Repair PDF
- OCR PDF
- PDF to PDF/A

These tools remain visible in the catalog with a Soon label. They do not currently offer a working processing flow.

## Languages and routes

The interface supports Indonesian and English. The selected language is saved in browser local storage. Tool routes have localized slugs, for example `/gabung-pdf` and `/merge-pdf`. The app also keeps several older paths working, including `/docx-to-pdf` and `/xlsx-to-pdf`.

## File handling and service dependencies

- PDF, image, and office document processing runs in the browser. The app has no ByteDoc upload API or account system.
- The selected source files and generated downloads are held in the current browser tab. They are cleared when the tab is closed or reloaded; the user must download results they want to keep.
- Photo Studio's background removal downloads its AI model from Hugging Face on first use and runs inference in the browser. The model is browser-cached. The ONNX runtime may be fetched from jsDelivr. This feature therefore needs internet access when those assets are not already cached.
- Some document libraries and PDF.js assets are bundled with the site. Check the browser network panel and console when debugging worker, WASM, model, or CDN loading errors.
- The feedback form sends the information entered in the form to Formspree. This is separate from file processing.

## Known limitations

- Browser memory and device performance limit the size of files that can be processed. Large PDFs and high-resolution photos may be slow or fail on phones with limited memory.
- Document conversion cannot always reproduce a source PDF's exact layout. Complex layouts, scanned pages, charts, and embedded images may need manual adjustment in the converted file.
- Unlock PDF does not ask for a password. It can remove protection only when the PDF can be opened without a user password. A PDF that requires an opening password cannot be unlocked automatically.
- Compress PDF may rasterize pages for stronger size reduction, which can make text unselectable. The tool explains this in its options.
- Photo Studio's AI background removal needs a network connection the first time the model is loaded on a device. Its other editing options do not need the AI model.

## Project structure

```text
src/
  components/  Shared interface components
  lib/         PDF, image, conversion, routing, and language helpers
  pages/       Home, Photo Studio, informational, and feedback pages
  tools/       Individual PDF and conversion tools
public/        Static files, including PDF.js character maps and fonts
scripts/       Install-time setup for PDF.js assets
```

## License and third-party assets

Review the licenses for the libraries and external model assets before redistributing or offering ByteDoc commercially. PDF.js standard fonts and character maps are installed by the project setup script from the relevant package distribution.
