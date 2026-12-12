/**
 * Tiny global language store + dictionary.
 *
 * - Default language is Indonesian ('id') for first-time visitors (no stored value).
 * - Switching updates every subscriber immediately (no reload) and persists to
 *   localStorage under 'bytedoc:lang'.
 * - Only the navigation surface (header items, dropdown/mega section titles and the
 *   tool names shown there) is translated for now; tool-page copy still comes from the
 *   registry. Lookups fall back to English, then to the key, so nothing renders blank.
 */
import { useSyncExternalStore } from 'react'

export const LANGS = ['id', 'en']
export const DEFAULT_LANG = 'id'
export const STORAGE_KEY = 'bytedoc:lang'

const DICT = {
  /* header navigation */
  'nav.merge': { id: 'Gabung PDF', en: 'Merge PDF' },
  'nav.split': { id: 'Pisah PDF', en: 'Split PDF' },
  'nav.compress': { id: 'Kompres PDF', en: 'Compress PDF' },
  'nav.convert': { id: 'Konversi PDF', en: 'Convert PDF' },
  'nav.photo': { id: 'Studio Foto', en: 'Photo Studio' },
  'nav.all': { id: 'Semua Alat', en: 'All Tools' },

  /* section titles inside the dropdowns / mega menu */
  'cat.organize': { id: 'Susun PDF', en: 'Organize PDF' },  'cat.optimize': { id: 'Optimalkan PDF', en: 'Optimize PDF' },
  'cat.convertTo': { id: 'Konversi ke PDF', en: 'Convert to PDF' },
  'cat.convertFrom': { id: 'Konversi dari PDF', en: 'Convert from PDF' },
  'cat.photo': { id: 'Studio Foto', en: 'Photo Studio' },
  'cat.edit': { id: 'Edit PDF', en: 'Edit PDF' },
  'cat.security': { id: 'Keamanan PDF', en: 'PDF Security' },

  /* disabled (server / AI dependent) tools */
  'ui.soon': { id: 'Segera', en: 'Soon' },
  /* shared labels for the Office / image to PDF converters */
  'convert.toPdf': { id: 'Konversi ke PDF', en: 'Convert to PDF' },
  'convert.toWord': { id: 'Konversi ke Word', en: 'Convert to Word' },
  'convert.toPowerpoint': { id: 'Konversi ke PowerPoint', en: 'Convert to PowerPoint' },
  'convert.toExcel': { id: 'Konversi ke Excel', en: 'Convert to Excel' },
  'ui.convertingFile': { id: 'Mengonversi file {n} dari {total}...', en: 'Converting file {n} of {total}...' },
  'ui.converting': { id: 'Mengonversi...', en: 'Converting...' },
  'ui.filesCount': { id: '{n} file akan dikonversi.', en: '{n} files will be converted.' },
  'ui.sheetsCount': { id: '{n} sheet terdeteksi.', en: '{n} sheet(s) detected.' },
  'ui.slidesCount': { id: '{n} slide terdeteksi.', en: '{n} slides detected.' },
  'ui.orientation': { id: 'Orientasi', en: 'Orientation' },
  'ui.auto': { id: 'Otomatis', en: 'Automatic' },
  'ui.landscape': { id: 'Landscape', en: 'Landscape' },
  'ui.portrait': { id: 'Portrait', en: 'Portrait' },
  'merge.info': {
    id: "Silakan pilih lebih banyak file PDF dengan mengklik kembali tombol '+' atau 'Pilih file PDF'. Pilih beberapa file sekaligus dengan menahan tombol 'Ctrl'.",
    en: "Please, select more PDF files by clicking again on 'Select PDF files'. Select multiple files by maintaining pressed 'Ctrl'",
  },
  'ui.addMore': { id: 'Tambah file lagi', en: 'Add more files' },
  'ui.pagesShort': { id: 'halaman', en: 'pages' },
  'ui.replaceFile': { id: 'Ganti file', en: 'Replace file' },
  'ui.backHome': { id: 'Kembali ke Beranda', en: 'Back to Home' },
  'soon.body': {
    id: 'Fitur ini sedang dalam pengembangan dan akan segera hadir.',
    en: 'This feature is under development and coming soon.',
  },

  /* unified Photo Studio (/photo-studio) */
  'studio.title': { id: 'Studio Foto', en: 'Photo Studio' },
  'studio.select': { id: 'Pilih Foto', en: 'Select Photo' },
  'studio.drop': { id: 'atau jatuhkan foto di sini', en: 'or drop photos here' },
  'studio.heroSub': {
    id: 'Ganti latar belakang, potong ke ukuran formal, lalu kompres, semuanya di satu editor.',
    en: 'Replace the background, crop to formal sizes and compress, all in one editor.',
  },
  'studio.changePhoto': { id: 'Ganti Foto', en: 'Change Photo' },
  'studio.background': { id: 'Latar Belakang', en: 'Background' },
  'studio.crop': { id: 'Ukuran & Potong', en: 'Crop & Resize' },
  'studio.compress': { id: 'Kompresi & Format', en: 'Compress & Export' },
  'studio.original': { id: 'Asli', en: 'Original' },
  'studio.red': { id: 'Merah', en: 'Red' },
  'studio.blue': { id: 'Biru', en: 'Blue' },
  'studio.white': { id: 'Putih', en: 'White' },
  'studio.customColor': { id: 'Warna Kustom', en: 'Custom Color' },
  'studio.customSize': { id: 'Custom (px)', en: 'Custom (px)' },
  'studio.width': { id: 'Lebar', en: 'Width' },
  'studio.height': { id: 'Tinggi', en: 'Height' },
  'studio.zoom': { id: 'Zoom', en: 'Zoom' },
  'studio.dragHint': { id: 'Geser bingkai untuk menempatkan wajah', en: 'Drag the frame to position the face' },
  'studio.compressOff': { id: 'Asli (Tanpa Kompres)', en: 'Original (No Compression)' },
  'studio.compressBalanced': { id: 'Seimbang (Kualitas 80%)', en: 'Balanced (80% Quality)' },
  'studio.compressTarget': { id: 'Target Ukuran Maksimal', en: 'Max File Size' },
  'studio.customKb': { id: 'KB Kustom', en: 'Custom KB' },
  'studio.format': { id: 'Format', en: 'Format' },
  'studio.formatNote': {
    id: 'PNG tidak mendukung kompresi lossy, jadi format dipaksa ke JPG saat target ukuran aktif.',
    en: 'PNG ignores lossy quality, so the format switches to JPG while a size target is active.',
  },
  'studio.busy': { id: 'Memproses Foto...', en: 'Processing Photo...' },
  'studio.done': { id: 'Unduh Foto', en: 'Download Photo' },
  'studio.from': { id: 'dari', en: 'from' },
  'studio.preparing': { id: 'Menyiapkan AI Studio...', en: 'Loading Studio AI...' },
  'studio.stageLoad': { id: 'Memuat model AI...', en: 'Loading AI model...' },
  'studio.stageSegment': { id: 'Mendeteksi subjek foto...', en: 'Detecting portrait...' },
  'studio.stageRefine': { id: 'Merapikan tepi latar...', en: 'Refining edges...' },
  'studio.stageApply': { id: 'Menerapkan warna latar...', en: 'Applying background...' },
  'studio.refineToggle': { id: 'Rapikan Manual', en: 'Refine Brush' },
  'studio.brushErase': { id: 'Hapus Latar', en: 'Erase BG' },
  'studio.brushRestore': { id: 'Pulihkan Foto', en: 'Restore' },
  'studio.brushSize': { id: 'Ukuran Kuas', en: 'Brush Size' },
  'studio.resetMask': { id: 'Reset', en: 'Reset' },
  'studio.brushHint': {
    id: 'Gores pada foto untuk menghapus sisa latar atau memulihkan bagian yang terpotong. Ganti warna latar tidak menghapus hasil goresan.',
    en: 'Paint on the photo to remove leftover background or bring back cropped detail. Switching backdrop colour keeps your strokes.',
  },
  'studio.retry': { id: 'Coba lagi', en: 'Try again' },
  'studio.offline': {
    id: 'Koneksi internet diperlukan sekali untuk mengunduh AI pemotong latar belakang.',
    en: 'Internet connection required once to load background AI.',
  },
  'studio.cutFailed': {
    id: 'Latar belakang tidak bisa dipotong untuk foto ini. Crop & kompres tetap bisa dipakai.',
    en: 'This photo could not be segmented. Crop and compression still work.',
  },

  /* tool names as shown in the header menus */
  'tool.merge-pdf': { id: 'Gabung PDF', en: 'Merge PDF' },
  'tool.split-pdf': { id: 'Pisah PDF', en: 'Split PDF' },
  'tool.remove-pages': { id: 'Hapus Halaman', en: 'Remove Pages' },
  'tool.extract-pages': { id: 'Ambil Halaman', en: 'Extract Pages' },
  'tool.organize-pdf': { id: 'Susun Ulang PDF', en: 'Organize PDF' },
  'tool.scan-to-pdf': { id: 'Pindai ke PDF', en: 'Scan to PDF' },
  'tool.compress-pdf': { id: 'Kompres PDF', en: 'Compress PDF' },
  'tool.repair-pdf': { id: 'Perbaiki PDF', en: 'Repair PDF' },
  'tool.ocr-pdf': { id: 'OCR PDF', en: 'OCR PDF' },
  'tool.jpg-to-pdf': { id: 'JPG ke PDF', en: 'JPG to PDF' },
  'tool.word-to-pdf': { id: 'WORD ke PDF', en: 'WORD to PDF' },
  'tool.powerpoint-to-pdf': { id: 'POWERPOINT ke PDF', en: 'POWERPOINT to PDF' },
  'tool.excel-to-pdf': { id: 'EXCEL ke PDF', en: 'EXCEL to PDF' },
  'tool.html-to-pdf': { id: 'HTML ke PDF', en: 'HTML to PDF' },
  'tool.pdf-to-jpg': { id: 'PDF ke JPG', en: 'PDF to JPG' },
  'tool.pdf-to-word': { id: 'PDF ke WORD', en: 'PDF to WORD' },
  'tool.pdf-to-powerpoint': { id: 'PDF ke POWERPOINT', en: 'PDF to POWERPOINT' },
  'tool.pdf-to-excel': { id: 'PDF ke EXCEL', en: 'PDF to EXCEL' },
  'tool.pdf-to-pdfa': { id: 'PDF ke PDF/A', en: 'PDF to PDF/A' },
  'tool.photo-studio': { id: 'Studio Foto', en: 'Photo Studio' },
  'tool.rotate-pdf': { id: 'Putar PDF', en: 'Rotate PDF' },
  'tool.page-numbers': { id: 'Nomor Halaman', en: 'Add Page Numbers' },
  'tool.watermark-pdf': { id: 'Tambah Watermark', en: 'Add Watermark' },
  'tool.crop-pdf': { id: 'Potong PDF', en: 'Crop PDF' },
  'tool.sign-pdf': { id: 'Tanda Tangan & Formulir', en: 'Sign PDF & Forms' },
  'tool.pdf-to-markdown': { id: 'PDF ke Markdown', en: 'PDF to Markdown' },
  'tool.protect-pdf': { id: 'Kunci PDF', en: 'Protect PDF' },
  'tool.unlock-pdf': { id: 'Buka Kunci PDF', en: 'Unlock PDF' },
  'tool.redact-pdf': { id: 'Redaksi PDF', en: 'Redact PDF' },
  'tool.compare-pdf': { id: 'Bandingkan PDF', en: 'Compare PDF' },
}

/**
 * Look up a string and substitute {placeholders}, used by sentences that carry
 * live numbers (Split PDF callouts), so no half-translated concatenation is
 * ever needed in a component.
 */
export function tf(key, vars = {}, lang = current) {
  const raw = t(key, lang)
  return raw.replace(/\{(\w+)\}/g, (m, name) => (vars[name] !== undefined ? String(vars[name]) : m))
}

/* Split PDF workspace (iLovePDF layout: 3 tabs, no Smart mode, Size is free) */
const SPLIT = {
  'split.title': { id: 'Pisah PDF', en: 'Split' },
  'split.cta': { id: 'Pisah PDF', en: 'Split PDF' },
  'split.tabRange': { id: 'Rentang', en: 'Range' },
  'split.tabPages': { id: 'Halaman', en: 'Pages' },
  'split.tabSize': { id: 'Ukuran', en: 'Size' },
  'split.rangeMode': { id: 'Mode rentang:', en: 'Range mode:' },
  'split.modeCustom': { id: 'Kustom', en: 'Custom' },
  'split.modeFixed': { id: 'Tetap', en: 'Fixed' },
  'split.rangeN': { id: 'Rentang', en: 'Range' },
  'split.fromPage': { id: 'dari halaman', en: 'from page' },
  'split.to': { id: 'ke', en: 'to' },
  'split.addRange': { id: '+ Tambah Rentang', en: '+ Add Range' },
  'split.mergeRanges': { id: 'Gabungkan semua rentang dalam satu file PDF.', en: 'Merge all ranges in one PDF file.' },
  'split.fixedLabel': { id: 'Pisah menjadi rentang halaman:', en: 'Split into page ranges of:' },
  'split.fixedInfo': {
    id: 'PDF ini akan dipisah menjadi file berisi {n} halaman. {count} PDF akan dibuat.',
    en: 'This PDF will be split into files of {n} pages. {count} PDFs will be created.',
  },
  'split.extractMode': { id: 'Mode ekstrak:', en: 'Extract mode:' },
  'split.extractAll': { id: 'Ekstrak semua halaman', en: 'Extract all pages' },
  'split.selectPages': { id: 'Pilih halaman', en: 'Select pages' },
  'split.pagesToExtract': { id: 'Halaman yang akan diekstrak:', en: 'Pages to extract:' },
  'split.pagesPlaceholder': { id: 'contoh: 1,5-8', en: 'example: 1,5-8' },
  'split.mergeExtract': { id: 'Gabungkan halaman yang diekstrak ke satu file PDF.', en: 'Merge extracted pages into one PDF file.' },
  'split.pagesInfo': {
    id: 'Halaman yang dipilih akan dikonversi menjadi file PDF terpisah. {count} PDF akan dibuat.',
    en: 'Selected pages will be converted into separate PDF files. {count} PDF will be created.',
  },
  'split.pagesInfoMerged': {
    id: '{count} halaman terpilih akan digabungkan menjadi 1 file PDF.',
    en: 'The {count} selected pages will be merged into 1 PDF file.',
  },
  'split.maxSizePer': { id: 'Ukuran maksimal per file:', en: 'Maximum size per file:' },
  'split.sizeInfo': {
    id: 'Halaman otomatis dikelompokkan berurutan agar setiap file PDF hasilnya tidak melebihi {target}.',
    en: 'Pages are grouped in order so each output PDF stays under {target}.',
  },
  'split.sizeSummary': { id: 'Ringkasan', en: 'Summary' },
  'split.fileSize': { id: 'Ukuran file', en: 'File size' },
  'split.targetSize': { id: 'Target per file', en: 'Target per file' },
  'split.pagesWord': { id: 'halaman', en: 'pages' },
  'split.pageN': { id: 'Halaman', en: 'Page' },
  'split.oversize': {
    id: 'Catatan: satu halaman saja sudah {size}, lebih besar dari target. Halaman seperti ini tetap dibuat satu file sendiri.',
    en: 'Note: a single page is already {size}, which is bigger than the target. Those pages still become their own file.',
  },
  'split.nothing': { id: 'Tidak ada yang bisa dipisah, periksa rentang halaman Anda.', en: 'Nothing to split, check your page ranges.' },
  'split.oneFileNote': {
    id: '1 file dibuat berisi {pages} halaman.',
    en: '1 file created with {pages} pages.',
  },
  'split.zipNote': {
    id: '{count} PDF dibungkus jadi satu ZIP.',
    en: '{count} PDFs bundled into one ZIP.',
  },
}

/* completion screen: delete-modal, buttons, and per-tool result headings */
const EXPIRY = {
  'expiry.title': { id: 'Waktu ketersediaan file', en: 'File available time' },
  'expiry.sub': { id: 'Semua file Anda akan dihapus secara otomatis setelah', en: 'All your files will be automatically deleted after' },
  'expiry.hours': { id: 'Jam', en: 'Hours' },
  'expiry.minutes': { id: 'Menit', en: 'Minutes' },
  'expiry.seconds': { id: 'Detik', en: 'Seconds' },
  'expiry.deleteNow': { id: 'Hapus sekarang', en: 'Delete it now' },
  'ui.backToEditor': { id: 'Kembali ke editor', en: 'Back to editor' },
  'ui.deleteFile': { id: 'Hapus file', en: 'Delete file' },
  'ui.saveDrive': { id: 'Simpan ke Google Drive', en: 'Save to Google Drive' },
  'ui.continueTo': { id: 'Lanjutkan ke...', en: 'Continue to...' },
  'ui.seeMore': { id: 'Lihat lainnya', en: 'See more' },
  'ui.downloadPdf': { id: 'Unduh PDF', en: 'Download PDF' },
  'ui.downloadZip': { id: 'Unduh ZIP', en: 'Download ZIP' },
  'ui.downloadImage': { id: 'Unduh Gambar', en: 'Download images' },
  'ui.downloadPhoto': { id: 'Unduh Foto', en: 'Download photo' },
  'ui.downloadFile': { id: 'Unduh file', en: 'Download file' },
}

/* headings shown once a job finishes; generic fallback for tools not listed */
const DONE = {
  'done.fallback': { id: 'Selesai, file Anda siap diunduh.', en: 'Done, your file is ready.' },
  'done.merge-pdf': { id: 'PDF telah digabungkan!', en: 'PDF files have been merged!' },
  'done.split-pdf': { id: 'PDF telah dipisahkan!', en: 'PDF has been split!' },
  'done.remove-pages': { id: 'Halaman telah dihapus!', en: 'Pages have been removed' },
  'done.extract-pages': { id: 'Halaman telah diambil!', en: 'Pages have been extracted' },
  'done.organize-pdf': { id: 'PDF telah disusun ulang!', en: 'Your PDF has been reorganised' },
  'done.scan-to-pdf': { id: 'PDF hasil pindaian siap!', en: 'Your scanned PDF is ready' },
  'done.compress-pdf': { id: 'PDF telah dikompres!', en: 'Your PDF has been compressed' },
  'done.jpg-to-pdf': { id: 'Gambar telah dikonversi ke PDF!', en: 'Images have been converted to PDF' },
  'done.word-to-pdf': { id: 'Word telah dikonversi ke PDF!', en: 'Your Word file has been converted to PDF' },
  'done.excel-to-pdf': { id: 'Excel telah dikonversi ke PDF!', en: 'Your Excel file has been converted to PDF' },
  'done.html-to-pdf': { id: 'HTML telah dikonversi ke PDF!', en: 'Your HTML has been converted to PDF' },
  'done.pdf-to-jpg': { id: 'PDF telah dikonversi ke gambar!', en: 'Your PDF has been converted to images' },
  'done.pdf-to-markdown': { id: 'PDF telah dikonversi ke Markdown!', en: 'Your PDF has been converted to Markdown' },
  'done.rotate-pdf': { id: 'Halaman telah diputar!', en: 'Pages have been rotated' },
  'done.page-numbers': { id: 'Nomor halaman telah ditambahkan!', en: 'Page numbers have been added' },
  'done.watermark-pdf': { id: 'Watermark telah ditambahkan!', en: 'Watermark has been applied' },
  'done.crop-pdf': { id: 'Halaman telah dipotong!', en: 'Pages have been cropped' },
  'done.sign-pdf': { id: 'PDF Anda telah ditandatangani!', en: 'Your PDF is signed' },
  'done.redact-pdf': { id: 'Redaksi sudah permanen.', en: 'Redactions are permanent' },
  'done.compare-pdf': { id: 'Perbandingan selesai.', en: 'Comparison finished' },
  'done.photo-studio': { id: 'Foto telah diproses!', en: 'Photo processed!' },
  'done.powerpoint-to-pdf': { id: 'Presentasi telah dikonversi ke PDF!', en: 'Your presentation is now a PDF' },
  'done.pdf-to-word': { id: 'PDF telah dikonversi ke Word!', en: 'Your PDF is now an editable Word file' },
  'done.pdf-to-powerpoint': { id: 'PDF telah dikonversi ke PowerPoint!', en: 'Your PDF is now a PowerPoint deck' },
  'done.pdf-to-excel': { id: 'Tabel PDF telah diekspor ke Excel!', en: 'Your PDF tables are now in Excel' },
}

/** Home page, black footer and the legal / info pages. */
const BRAND = {
  /* hero */
  'home.title': { id: 'Selamat datang di ByteDoc', en: 'Welcome to ByteDoc' },
  'home.sub': {
    id: 'Ubah, gabung, dan kompres dokumen PDF hingga rapikan pas foto dalam hitungan detik tanpa perlu menginstal aplikasi tambahan.',
    en: 'Merge, compress, and convert PDF documents or retouch studio photos in seconds without installing extra software.',
  },
  'home.frequent': { id: 'Tools yang Sering Dipakai', en: 'Frequently Used Tools' },
  'home.prevCard': { id: 'Kartu sebelumnya', en: 'Previous card' },
  'home.nextCard': { id: 'Kartu berikutnya', en: 'Next card' },
  /* full-screen mobile drawer group headings (rendered uppercase) */
  'drawer.organize': { id: 'Atur PDF', en: 'Organize PDF' },
  'drawer.optimize': { id: 'Optimalkan PDF', en: 'Optimize PDF' },
  'drawer.convertTo': { id: 'Konversi ke PDF', en: 'Convert to PDF' },
  'drawer.convertFrom': { id: 'Konversi dari PDF', en: 'Convert from PDF' },
  'drawer.editSecurity': { id: 'Edit & Keamanan PDF', en: 'Edit & Security' },
  'drawer.photo': { id: 'Studio Foto', en: 'Photo Studio' },
  'drawer.menu': { id: 'Menu navigasi', en: 'Navigation menu' },
  'drawer.close': { id: 'Tutup menu', en: 'Close menu' },
  'home.featured.merge': { id: 'Gabung beberapa PDF jadi satu file rapi.', en: 'Combine several PDFs into one tidy file.' },
  'home.featured.compress': { id: 'Kecilkan ukuran PDF tanpa bikin hasil terlihat pecah.', en: 'Shrink a PDF without making the output look bad.' },
  'home.featured.word': { id: 'Ubah dokumen Word jadi PDF rapi.', en: 'Turn a Word document into a tidy PDF.' },
  'home.featured.studio': { id: 'Ganti latar, potong pas foto, dan kompres.', en: 'Swap backgrounds, crop studio photos, compress.' },

  /* footer */
  'footer.tools': { id: 'Semua Tools', en: 'All Tools' },
  'footer.info': { id: 'Informasi', en: 'Information' },
  'footer.security': { id: 'Keamanan', en: 'Security' },
  'footer.privacy': { id: 'Kebijakan Privasi', en: 'Privacy Policy' },
  'footer.terms': { id: 'Syarat & Ketentuan', en: 'Terms & Condition' },
  'footer.faq': { id: 'FAQ', en: 'FAQ' },
  'footer.dev': { id: 'Temukan pengembang di berbagai platform', en: 'Find the developer on various platforms' },
  'footer.porto': { id: 'Porto.', en: 'Porto.' },
  'footer.unavailable': { id: 'Belum tersedia, pantau terus.', en: 'Not available, stay tuned.' },
  'footer.local': { id: '100% Local Browser Processing', en: '100% Local Browser Processing' },
  'footer.blurb': {
    id: 'Platform utilitas PDF dan studio foto modern yang memproses seluruh file langsung di perangkat Anda demi menjaga kerahasiaan data.',
    en: 'A modern PDF utility and photo studio suite built to process every file locally on your device so your data stays private.',
  },
  'footer.rights': { id: '© 2026 ByteDoc. All rights reserved.', en: '© 2026 ByteDoc. All rights reserved.' },

  /* ---------- Keamanan ---------- */
  'sec.title': { id: 'Keamanan ByteDoc', en: 'ByteDoc Security' },
  'sec.lead': {
    id: 'ByteDoc adalah aplikasi web yang bekerja sepenuhnya di dalam browser. Halaman ini menjelaskan secara teknis mengapa file Anda tidak pernah meninggalkan perangkat, bagaimana memori dikelola, dan apa yang terjadi ketika sesi berakhir.',
    en: 'ByteDoc is a web application that works entirely inside the browser. This page explains in technical detail why your files never leave the device, how memory is managed, and what happens when a session ends.',
  },
  'sec.s1.h': { id: 'Arsitektur 100% Pemrosesan Lokal di Browser', en: 'A 100% Client-Side Processing Architecture' },
  'sec.s1.p1': {
    id: 'Setiap operasi PDF di ByteDoc dijalankan pustaka yang dimuat ke memori browser: pdf-lib untuk menyusun, memisah, memutar, dan menulis ulang struktur dokumen; pdfjs-dist untuk membaca sekaligus merender halaman; jszip untuk mengemas banyak hasil menjadi satu arsip. Konversi gambar dan HTML memakai canvas serta html2canvas, semuanya lokal.',
    en: 'Every PDF operation in ByteDoc runs from libraries loaded into browser memory: pdf-lib to merge, split, rotate, and rewrite the document structure; pdfjs-dist to read and render pages; jszip to pack several outputs into one archive. Image and HTML conversion uses the canvas and html2canvas, all locally.',
  },
  'sec.s1.p2': {
    id: 'Sebagian besar pustaka tersebut dikompilasi ke WebAssembly sehingga beban kerjanya setara aplikasi desktop: byte file dibaca dari input, diolah di RAM, lalu dilepas sebagai unduhan Blob. Tidak ada jalur unggah, tidak ada antrean server, dan tidak ada penyangga di sisi kami.',
    en: 'Most of those libraries are compiled to WebAssembly, so the workload is equivalent to a desktop app: file bytes are read from the input, processed in RAM, then released as a Blob download. There is no upload path, no server queue, and no buffering on our side.',
  },
  'sec.s1.b1': { id: 'Tidak ada endpoint unggah pada aplikasi; tidak ada tombol yang pernah mengirim isi file.', en: 'There is no upload endpoint in the app; no button ever sends file contents.' },
  'sec.s1.b2': { id: 'Nama file hanya dipakai untuk penamaan hasil unduhan, tidak dikirim ke mana pun.', en: 'File names are only used to label the download and are never sent anywhere.' },
  'sec.s1.b3': { id: 'Proses tetap berjalan saat jaringan terputus setelah halaman termuat.', en: 'Processing keeps running when the network drops after the page has loaded.' },
  'sec.s2.h': { id: 'Zero Penyimpanan Server dan Bebas Kebocoran Data', en: 'Zero Server Storage and No Data Leakage' },
  'sec.s2.p1': {
    id: 'ByteDoc tidak memiliki backend file. Tidak ada penyimpanan objek, tidak ada basis data yang mencatat dokumen, tidak ada antrean pekerjaan, dan tidak ada pihak ketiga yang menerima salinan file Anda. Konsekuensinya sederhana: tidak ada satu titik pun yang bisa dibocorkan.',
    en: 'ByteDoc has no file backend. No object storage, no database logging documents, no job queue, and no third party receiving a copy of your file. The consequence is simple: there is no single point that could leak.',
  },
  'sec.s2.p2': {
    id: 'Dokumen sensitif seperti KTP, ijazah, transkrip nilai, kontrak kerja, laporan keuangan, dan pas foto resmi tetap berada di perangkat Anda. Untuk berkas semacam ini, pemrosesan lokal memang pilihan paling aman karena tidak menyentuh jaringan sama sekali.',
    en: 'Sensitive documents such as ID cards, diplomas, transcripts, employment contracts, financial reports, and official ID photos stay on your device. For files like these, local processing is the safest option because it never touches the network.',
  },
  'sec.s2.b1': { id: 'Tidak ada cadangan di server karena tidak ada server yang menerima file.', en: 'No server-side backup, because no server receives the file.' },
  'sec.s2.b2': { id: 'Tidak ada log isi dokumen, pratinjau, maupun thumbnail di sisi kami.', en: 'No logs of document content, previews, or thumbnails on our side.' },
  'sec.s2.b3': { id: 'Tidak ada integrasi analitik yang membaca konten berkas.', en: 'No analytics integration reads the content of a file.' },
  'sec.s3.h': { id: 'Manajemen Memori Sementara dan Penghapusan Otomatis', en: 'Temporary Memory Management and Automatic Deletion' },
  'sec.s3.p1': {
    id: 'File aktif disimpan sebagai Blob dan ObjectURL di RAM browser. Hasil kerja tampil di layar unduhan dengan hitungan waktu ketersediaan 2 jam. Menekan tombol Hapus sekarang pada kartu hasil langsung membuang Blob, ObjectURL, dan tautan unduhannya.',
    en: 'Active files are held as Blob and ObjectURL values in browser RAM. Results appear on the download screen with a 2-hour availability countdown. Pressing Delete it now on the result card immediately discards the Blob, the ObjectURL, and its download link.',
  },
  'sec.s3.p2': {
    id: 'Setelah 2 jam, hasil kedaluwarsa dan dibersihkan dari memori. Menutup tab, memuat ulang halaman, atau berpindah rute juga menghancurkan seluruh objek Blob, termasuk bitmap pratinjau dan mask hasil segmentasi.',
    en: 'After 2 hours the result expires and is cleared from memory. Closing the tab, reloading the page, or navigating away also destroys every Blob object, including preview bitmaps and segmentation masks.',
  },
  'sec.s3.b1': { id: 'Setiap ObjectURL selalu di-revoke saat komponen dilepas.', en: 'Every ObjectURL is revoked when its component unmounts.' },
  'sec.s3.b2': { id: 'Tidak ada riwayat file; membuka halaman lagi berarti mulai dari kosong.', en: 'There is no file history; reopening the page starts from empty.' },
  'sec.s3.b3': { id: 'Hasil unduhan berada di folder perangkat Anda, jadi hapus manual bila perlu.', en: 'Downloads sit in your device folder, so delete them manually when needed.' },
  'sec.s4.h': { id: 'Model AI Studio Foto yang Lokal dan Siap Offline', en: 'A Local, Offline-Ready Photo Studio AI Model' },
  'sec.s4.p1': {
    id: 'Pemotongan latar pada Studio Foto memakai model RMBG-1.4 yang dijalankan ONNX Runtime di atas WebAssembly. Setelah sekali diunduh dan masuk cache browser, seluruh inferensi berjalan di perangkat: piksel foto Anda tidak pernah dikirim ke layanan AI mana pun.',
    en: 'Background removal in Photo Studio uses the RMBG-1.4 model running on ONNX Runtime over WebAssembly. Once downloaded into the browser cache, all inference runs on the device: your photo pixels are never sent to any AI service.',
  },
  'sec.s4.p2': {
    id: 'Karena itu Studio Foto hanya butuh internet pada pemakaian pertama. Setelah model tersimpan di cache, pemrosesan berjalan tanpa koneksi dan hasilnya identik.',
    en: 'That is why Photo Studio needs the internet only on first use. Once the model is cached, processing runs with no connection and produces the same result.',
  },
  'sec.s4.b1': { id: 'Model dan bobotnya diambil dari mirror publik, lalu dipakai dari cache.', en: 'The model and its weights come from a public mirror, then run from cache.' },
  'sec.s4.b2': { id: 'Inferensi memakai CPU atau GPU perangkat, bukan server.', en: 'Inference uses the device CPU or GPU, not a server.' },
  'sec.s4.b3': { id: 'Menghapus cache browser ikut membuang modelnya.', en: 'Clearing the browser cache removes the model as well.' },
  'sec.s5.h': { id: 'Enkripsi Koneksi HTTPS/TLS dan Tanpa Pelacakan Konten', en: 'HTTPS/TLS Connection Encryption and No Content Tracking' },
  'sec.s5.p1': {
    id: 'Aplikasi disajikan lewat HTTPS/TLS sehingga kode, pustaka, font, dan model yang diunduh terenkripsi dalam perjalanan. Setelah aset termuat, komunikasi jaringan berhenti pada aset saja; tidak ada permintaan yang membawa isi dokumen.',
    en: 'The app is served over HTTPS/TLS, so the code, libraries, fonts, and models you download are encrypted in transit. Once the assets are loaded, network activity stays on assets; no request carries document content.',
  },
  'sec.s5.p2': {
    id: 'Tidak ada telemetri isi: kami tidak membaca, menganalisis, atau menyimpan isi dokumen, metadata, maupun nama file. Yang mungkin tercatat penyedia CDN adalah permintaan aset statis, termasuk alamat IP standar untuk pengiriman berkas, seperti pada situs manapun yang memakai CDN.',
    en: 'There is no content telemetry: we never read, analyse, or store document contents, metadata, or file names. A CDN provider may log static asset requests, including a standard IP address for delivery, as it does for any site behind a CDN.',
  },
  'sec.s5.b1': { id: 'Tidak ada cookie pelacakan dan tidak ada piksel analitik.', en: 'No tracking cookies and no analytics pixels.' },
  'sec.s5.b2': { id: 'Tidak ada sidik jari perangkat untuk membuat profil pengguna.', en: 'No device fingerprinting to build user profiles.' },
  'sec.s5.b3': { id: 'Preferensi bahasa disimpan lokal di perangkat Anda.', en: 'Your language preference is stored locally on your device.' },
  'sec.s6.h': { id: 'Rekomendasi Praktik Keamanan bagi Pengguna', en: 'Security Practices Recommended to Users' },
  'sec.s6.p1': {
    id: 'Arsitektur lokal memang mengurangi risiko, tetapi kebiasaan pemakaian tetap menentukan. Langkah-langkah sederhana berikut membuat ByteDoc lebih aman pada kondisi nyata.',
    en: 'A local architecture lowers the risk, but usage habits still matter. The simple steps below make ByteDoc safer in real conditions.',
  },
  'sec.s6.b1': { id: 'Pada komputer bersama atau warnet, klik tombol merah Hapus setelah mengunduh lalu kosongkan folder unduhan browser.', en: 'On shared or internet-cafe computers, click the red Delete button after downloading, then clear the browser downloads folder.' },
  'sec.s6.b2': { id: 'Selalu perbarui browser, karena pembaruan menambal celah pada WebAssembly dan canvas.', en: 'Keep the browser updated, since updates patch holes in WebAssembly and the canvas.' },
  'sec.s6.b3': { id: 'Simpan cadangan file asli sebelum operasi merusak seperti redaksi atau kompresi.', en: 'Keep a backup of the original file before destructive operations such as redaction or compression.' },
  'sec.s6.b4': { id: 'Untuk dokumen sangat rahasia, pakai perangkat Anda sendiri dan matikan sinkronisasi browser.', en: 'For highly confidential documents, use your own device and turn off browser sync.' },
  'sec.s6.b5': { id: 'Hapus cache dan penyimpanan situs bila perangkat pernah dipakai orang lain.', en: 'Clear the site cache and storage if someone else has used the device.' },

  /* ---------- Kebijakan Privasi ---------- */
  'priv.title': { id: 'Kebijakan Privasi', en: 'Privacy Policy' },
  'priv.lead': {
    id: 'Kebijakan ini singkat karena produknya juga singkat: ByteDoc tidak mengumpulkan data pribadi dan tidak pernah menyentuh isi file Anda. Rinciannya ada di bawah.',
    en: 'This policy is short because the product is too: ByteDoc collects no personal data and never touches the contents of your file. The details follow below.',
  },
  'priv.s1.h': { id: 'Tidak Ada File atau Data Pribadi yang Dikumpulkan', en: 'No Files or Personal Data Are Collected' },
  'priv.s1.p1': {
    id: 'Kami tidak meminta akun, tidak ada formulir pendaftaran, tidak ada penyimpanan file, dan tidak ada basis data pengguna. Semua yang terjadi pada dokumen Anda berlangsung di browser Anda sendiri.',
    en: 'We ask for no account, there is no signup form, no file storage, and no user database. Everything that happens to your document takes place in your own browser.',
  },
  'priv.s1.b1': { id: 'Tidak ada nama, email, nomor ponsel, atau identitas lain yang diminta.', en: 'No name, email, phone number, or other identity is requested.' },
  'priv.s1.b2': { id: 'Tidak ada riwayat pemakaian alat yang dicatat di sisi kami.', en: 'No record of which tools you used is kept on our side.' },
  'priv.s1.b3': { id: 'Tidak ada penjualan atau pembagian data ke pihak ketiga.', en: 'No selling or sharing of data with third parties.' },
  'priv.s2.h': { id: 'Yang Disimpan di Perangkat Anda', en: 'What Is Stored on Your Device' },
  'priv.s2.p1': {
    id: 'Hanya dua hal disimpan, dan keduanya di perangkat Anda: preferensi bahasa pada localStorage, serta aset dan model AI pada cache browser. Keduanya bisa dihapus kapan saja lewat pengaturan browser dan tidak berpindah antar perangkat.',
    en: 'Only two things are stored, both on your device: the language preference in localStorage, and the assets and AI model in the browser cache. You can delete either at any time from browser settings, and neither moves between devices.',
  },
  'priv.s2.b1': { id: 'Preferensi bahasa (ID atau ENG) di localStorage.', en: 'Your language preference (ID or ENG) in localStorage.' },
  'priv.s2.b2': { id: 'Aset statis dan model RMBG-1.4 di cache browser.', en: 'Static assets and the RMBG-1.4 model in the browser cache.' },
  'priv.s2.b3': { id: 'File hasil unduhan di folder unduhan milik Anda.', en: 'Downloaded results in your own downloads folder.' },
  'priv.s3.h': { id: 'Permintaan Jaringan', en: 'Network Requests' },
  'priv.s3.p1': {
    id: 'Saat halaman dibuka, browser mengambil kode, pustaka, font, dan model dari penyedia CDN. Permintaan itu membawa alamat IP standar untuk pengiriman berkas, tetapi tidak membawa isi dokumen, nama file, maupun metadata Anda.',
    en: 'When the page opens, the browser fetches code, libraries, fonts, and models from a CDN. Those requests carry a standard IP address for delivery, but never your document contents, file names, or metadata.',
  },
  'priv.s3.p2': {
    id: 'Setelah aset termuat dan model ter-cache, pemakaian berikutnya dapat berjalan tanpa permintaan jaringan baru sama sekali.',
    en: 'Once the assets are loaded and the model cached, later visits can run without any new network request at all.',
  },
  'priv.s4.h': { id: 'Tidak Ada Iklan, Pelacak, atau Analitik', en: 'No Ads, Trackers, or Analytics' },
  'priv.s4.p1': {
    id: 'ByteDoc tidak memuat skrip iklan, widget media sosial yang melacak, maupun layanan analitik. Tidak ada cookie pihak ketiga yang ditanam ketika Anda memakai alat.',
    en: 'ByteDoc loads no advertising scripts, no tracking social media widgets, and no analytics service. No third-party cookie is set while you use the tools.',
  },
  'priv.s5.h': { id: 'Anak-Anak dan Penggunaan Umum', en: 'Children and General Use' },
  'priv.s5.p1': {
    id: 'Aplikasi ini alat produktivitas umum dan tidak dirancang untuk mengumpulkan informasi dari anak-anak. Karena tidak ada pengumpulan data, tidak terbentuk pula profil pengguna siapa pun.',
    en: 'This is a general productivity tool and is not designed to gather information from children. Since no data is collected, no user profile is ever built.',
  },
  'priv.s6.h': { id: 'Perubahan Kebijakan', en: 'Changes to This Policy' },
  'priv.s6.p1': {
    id: 'Bila arsitektur aplikasi berubah sehingga kebijakan ini perlu disesuaikan, teks halaman ini yang diperbarui. Tidak ada pemberitahuan email, karena kami memang tidak menyimpan alamat email siapa pun.',
    en: 'If the application architecture changes so that this policy must be adjusted, the text on this page is updated. There is no email notice, because we store no email address in the first place.',
  },

  /* ---------- Syarat & Ketentuan ---------- */
  'terms.title': { id: 'Syarat dan Ketentuan', en: 'Terms and Condition' },
  'terms.lead': {
    id: 'Dengan membuka dan memakai ByteDoc, Anda menyetujui ketentuan berikut. Tujuannya menjaga alat ini tetap gratis, aman, dan tidak disalahgunakan.',
    en: 'By opening and using ByteDoc you agree to the following terms. Their purpose is to keep this tool free, safe, and free of misuse.',
  },
  'terms.s1.h': { id: 'Lisensi Penggunaan Gratis', en: 'Free Usage Licence' },
  'terms.s1.p1': {
    id: 'ByteDoc boleh dipakai gratis untuk keperluan pribadi, pendidikan, maupun pekerjaan, tanpa kewajiban mencantumkan sumber. Anda cukup mematuhi ketentuan pada halaman ini.',
    en: 'ByteDoc may be used free of charge for personal, educational, and professional work, with no obligation to credit the source. You only need to follow the terms on this page.',
  },
  'terms.s2.h': { id: 'Penggunaan yang Dilarang', en: 'Prohibited Use' },
  'terms.s2.p1': {
    id: 'Larangan ini mengikuti sifat alatnya: ByteDoc mengolah dokumen, jadi penyalahgunaan dokumen adalah risiko yang harus ditekan.',
    en: 'These prohibitions follow what the tool does: ByteDoc handles documents, so document misuse is the risk to keep down.',
  },
  'terms.s2.b1': { id: 'Memalsukan atau mengubah dokumen untuk menipu pihak lain.', en: 'Forging or altering documents to deceive others.' },
  'terms.s2.b2': { id: 'Menghapus atau menyamarkan identitas, tanda tangan, atau cap resmi milik pihak lain.', en: 'Removing or hiding another party identity, signature, or official stamp.' },
  'terms.s2.b3': { id: 'Mengedarkan konten ilegal atau melanggar hak cipta orang lain.', en: 'Distributing illegal content or infringing someone copyright.' },
  'terms.s2.b4': { id: 'Mengganggu, membebani, atau mencoba menembus aplikasi dan penyedia asetnya.', en: 'Disrupting, overloading, or attempting to breach the app and its asset providers.' },
  'terms.s3.h': { id: 'Tanpa Jaminan dan Batas Tanggung Jawab', en: 'No Warranty and Limitation of Liability' },
  'terms.s3.p1': {
    id: 'Layanan diberikan apa adanya tanpa jaminan hasil tertentu. Kami tidak bertanggung jawab atas kerugian akibat pemakaian, termasuk file rusak, data hilang, atau dokumen yang tidak diterima instansi.',
    en: 'The service is provided as is, with no guarantee of a particular outcome. We are not liable for losses from use, including damaged files, lost data, or documents rejected by an institution.',
  },
  'terms.s3.p2': {
    id: 'Selalu simpan salinan asli dokumen Anda. Operasi seperti kompresi, redaksi, dan konversi dapat mengubah detail yang tidak bisa dikembalikan.',
    en: 'Always keep a copy of the original document. Operations such as compression, redaction, and conversion can change details that cannot be restored.',
  },
  'terms.s4.h': { id: 'Batasan Teknis Browser', en: 'Browser Technical Limits' },
  'terms.s4.p1': {
    id: 'Kemampuan aplikasi dibatasi memori dan performa perangkat Anda. File sangat besar, browser versi lama, atau mode privat tertentu bisa gagal memproses. Kegagalan semacam itu bukan gangguan layanan, karena tidak ada server yang terlibat.',
    en: 'What the app can do is limited by your device memory and performance. Very large files, older browsers, or certain private modes may fail to process. That is not a service outage, since no server is involved.',
  },
  'terms.s4.b1': { id: 'Gunakan browser modern versi terbaru.', en: 'Use a current version of a modern browser.' },
  'terms.s4.b2': { id: 'PDF ratusan halaman membutuhkan memori lebih besar daripada dokumen pendek.', en: 'A PDF with hundreds of pages needs far more memory than a short one.' },
  'terms.s4.b3': { id: 'Unduh hasil kerja sebelum menutup tab.', en: 'Download the result before closing the tab.' },
  'terms.s5.h': { id: 'Kepemilikan File dan Hak atas Konten', en: 'File Ownership and Content Rights' },
  'terms.s5.p1': {
    id: 'Anda tetap pemilik penuh dokumen Anda. Kami tidak menuntut hak apa pun atas isi file, karena kami memang tidak pernah menerimanya.',
    en: 'You remain the full owner of your document. We claim no rights over its contents, because we never receive them.',
  },
  'terms.s6.h': { id: 'Perubahan Ketentuan', en: 'Changes to These Terms' },
  'terms.s6.p1': {
    id: 'Ketentuan ini dapat diperbarui seiring penambahan fitur. Memakai aplikasi setelah halaman ini berubah berarti Anda menyetujui versi terbarunya.',
    en: 'These terms may be updated as features are added. Using the app after this page changes means you accept the latest version.',
  },

  /* ---------- FAQ (accordion) ---------- */
  'faq.title': { id: 'Pertanyaan yang Sering Diajukan (FAQ)', en: 'Frequently Asked Questions (FAQ)' },
  'faq.lead': {
    id: 'Temukan jawaban cepat seputar cara kerja, privasi file, dan fitur ByteDoc.',
    en: 'Find quick answers about how ByteDoc works, file privacy, and supported features.',
  },
  'faq.q1': { id: 'Apakah file PDF dan foto saya benar-benar aman dan tidak diunggah ke server?', en: 'Are my PDF files and photos really safe and never uploaded to a server?' },
  'faq.a1': {
    id: 'Ya. Seluruh pemrosesan berjalan di dalam browser memakai JavaScript dan WebAssembly: pdf-lib menyusun ulang struktur PDF, pdfjs-dist membaca halaman, jszip mengemas hasil, dan canvas memproses gambar. Aplikasi ini tidak punya endpoint unggah, jadi isi file Anda tidak pernah meninggalkan perangkat dan tidak ada satu titik di sisi kami yang bisa dibocorkan.',
    en: 'Yes. All processing happens inside the browser with JavaScript and WebAssembly: pdf-lib rewrites the PDF structure, pdfjs-dist reads pages, jszip packs the output, and canvas handles images. The app has no upload endpoint, so your file contents never leave the device and there is no point on our side that could leak.',
  },
  'faq.q2': { id: 'Apakah ByteDoc gratis digunakan tanpa batasan jumlah file atau watermark?', en: 'Is ByteDoc free without file limits or watermarks?' },
  'faq.a2': {
    id: 'Gratis penuh, tanpa akun dan tanpa langganan. Tidak ada watermark pada hasil, tidak ada batas jumlah file dari sisi kami, dan tidak ada fitur terkunci. Yang membatasi hanya memori perangkat Anda.',
    en: 'Completely free, with no account and no subscription. Outputs carry no watermark, there is no file count limit on our side, and no feature is locked. The only limit is your device memory.',
  },
  'faq.q3': { id: 'Bisakah ByteDoc digunakan saat koneksi internet terputus (offline)?', en: 'Can ByteDoc be used when the internet is down (offline)?' },
  'faq.a3': {
    id: 'Setelah halaman terbuka satu kali, hampir semua alat tetap jalan tanpa internet karena kodenya sudah ada di browser. Studio Foto butuh koneksi pada pemakaian pertama saja untuk mengunduh model AI-nya; setelah masuk cache, pemotongan latar berjalan offline.',
    en: 'After the page has been opened once, almost every tool keeps running without internet because the code is already in the browser. Photo Studio needs a connection only on first use to download its AI model; once cached, background removal works offline.',
  },
  'faq.q4': { id: 'Berapa ukuran maksimal file PDF yang bisa diproses?', en: 'What is the maximum PDF file size that can be processed?' },
  'faq.a4': {
    id: 'Tidak ada batas angka dari kami. Batasnya adalah memori tab browser Anda: file puluhan megabyte dan PDF ratusan halaman umumnya lancar di laptop modern, sedangkan perangkat dengan RAM kecil lebih nyaman memakai dokumen yang lebih pendek.',
    en: 'We set no numeric cap. The limit is your browser tab memory: files of tens of megabytes and PDFs with hundreds of pages usually run smoothly on a modern laptop, while low-RAM devices are more comfortable with shorter documents.',
  },
  'faq.q5': { id: 'Mengapa hasil tab Ukuran di Pisah PDF terkadang tidak mengecil di bawah target MB?', en: 'Why does the Size tab in Split PDF sometimes not go below the target MB?' },
  'faq.a5': {
    id: 'Memisah PDF dilakukan tanpa merusak kualitas: setiap bagian menyalin resource bersama seperti font dan gambar yang dipakai halamannya, dan teks vektor dibiarkan apa adanya supaya tetap tajam serta bisa disalin. Kalau satu halaman saja sudah melebihi target, misalnya hasil pindai atau font besar yang tertanam, bagian itu tidak bisa dikecilkan tanpa menurunkan kualitas. ByteDoc memilih jujur dan menampilkan ukuran asli hasilnya, bukan mengecilkan diam-diam dengan merusak mutu. Untuk mengecilkan file, pakai tool Kompres PDF.',
    en: 'Splitting a PDF is done losslessly: every part copies the shared resources its pages use, such as fonts and images, and vector text is kept as is so it stays sharp and selectable. If a single page is already larger than the target, for example a scan or a page with a large embedded font, that part cannot shrink without hurting quality. ByteDoc reports the real size instead of silently degrading it. To reduce a file, use the Compress PDF tool.',
  },
  'faq.q6': { id: 'Bagaimana cara mengganti latar belakang pas foto dan merapikan bagian yang terpotong di Studio Foto?', en: 'How do I change an ID photo background and tidy the cut-off edges in Photo Studio?' },
  'faq.a6': {
    id: 'Buka Studio Foto, unggah foto, lalu gunakan blok Latar untuk menghapus latar asli dan menggantinya dengan warna formal. Kalau ada bagian rambut atau tepi yang ikut terpotong, aktifkan Rapikan Manual: pilih mode Hapus Latar atau Pulihkan Foto, atur Ukuran Kuas, lalu coret pada area tersebut; Undo dan Reset selalu tersedia. Setelah itu potong ke rasio 2x3, 3x4, atau 4x6 di blok Ukuran dan Potong.',
    en: 'Open Photo Studio, upload the picture, then use the Background block to remove the original backdrop and switch to a formal colour. If hair or an edge got cut away, turn on Manual Refine: pick Erase BG or Restore, set the Brush Size, and paint over that area; Undo and Reset are always available. Then crop to a 2x3, 3x4, or 4x6 ratio in the Crop and Resize block.',
  },
  'faq.q7': { id: 'Apakah hasil Studio Foto mendukung format JPG, PNG, dan WEBP serta pengaturan ukuran KB/MB?', en: 'Does Photo Studio support JPG, PNG, and WEBP output and a KB/MB size target?' },
  'faq.a7': {
    id: 'Foto yang diunggah boleh berformat JPG, PNG, atau WEBP. Untuk hasil, Studio Foto mengekspor JPG atau PNG, plus mode target ukuran: Anda menentukan KB atau MB tertentu dan kualitasnya diturunkan sampai mendekati target. Mode target selalu memakai JPG karena PNG tidak bisa dikompres kehilangan.',
    en: 'Uploaded photos may be JPG, PNG, or WEBP. For output, Photo Studio exports JPG or PNG, plus a target size mode: you set a specific KB or MB and the quality drops until it gets close to the target. Target mode always uses JPG, because PNG cannot be lossily compressed.',
  },
  'faq.q8': { id: 'Format dokumen apa saja yang bisa dikonversi ke PDF (Word, Excel, PowerPoint, JPG, HTML)?', en: 'Which document formats can be converted to PDF (Word, Excel, PowerPoint, JPG, HTML)?' },
  'faq.a8': {
    id: 'Sudah aktif: JPG dan PNG, Word (.docx), PowerPoint (.pptx), Excel dan CSV, serta HTML yang Anda tempel sendiri. Arah sebaliknya juga jalan: PDF ke Word, PDF ke PowerPoint, PDF ke Excel, PDF ke gambar, dan PDF ke Markdown.',
    en: 'Live today: JPG and PNG, Word (.docx), PowerPoint (.pptx), Excel and CSV, plus HTML you paste yourself. The reverse direction works too: PDF to Word, PDF to PowerPoint, PDF to Excel, PDF to images, and PDF to Markdown.',
  },
  'faq.q9': { id: 'Bagaimana cara menggabungkan beberapa file PDF dan mengatur urutan halamannya?', en: 'How do I merge several PDFs and control the page order?' },
  'faq.a9': {
    id: 'Buka Gabung PDF, pilih beberapa file sekaligus dengan menahan tombol Ctrl atau seret semuanya ke area unggah. Urutan penggabungan mengikuti posisi kartu, jadi tinggal geser kartunya; jumlah halaman dan ukuran tiap file terlihat di kartu tersebut. Setelah pas, klik Gabung PDF.',
    en: 'Open Merge PDF and pick several files at once by holding Ctrl, or drag them all into the upload area. The merge order follows the card positions, so just drag the cards; each card shows its page count and size. When it looks right, click Merge PDF.',
  },
  'faq.q10': { id: 'Apakah ByteDoc bisa digunakan dengan nyaman di HP (Android / iPhone)?', en: 'Does ByteDoc work comfortably on a phone (Android / iPhone)?' },
  'faq.a10': {
    id: 'Bisa. Tampilannya responsif dan menu mobile terbuka layar penuh, bahkan tool Pindai ke PDF memakai kamera perangkat langsung. Untuk PDF sangat besar atau Studio Foto dengan foto resolusi tinggi, laptop tetap lebih nyaman karena memori browser HP lebih terbatas.',
    en: 'It does. The layout is responsive and the mobile menu opens full screen, and Scan to PDF even uses the device camera directly. For very large PDFs or high-resolution Photo Studio work, a laptop is still more comfortable because phone browser memory is tighter.',
  },
  'faq.q11': { id: 'Apa yang terjadi pada file saya setelah selesai diunduh atau saat tombol Hapus diklik?', en: 'What happens to my files after downloading, or when I press Delete?' },
  'faq.a11': {
    id: 'Hasil kerja hanya hidup sebagai Blob dan ObjectURL di memori tab, dengan hitungan waktu ketersediaan 2 jam. Menekan tombol merah Hapus pada kartu hasil, atau Hapus sekarang di pengingat waktu, langsung membuang file dari memori. Menutup atau memuat ulang tab juga membersihkan semuanya. File yang sudah Anda unduh tentu tetap ada di folder perangkat sampai Anda hapus sendiri.',
    en: 'Results live only as Blob and ObjectURL values in tab memory, with a 2-hour availability countdown. Pressing the red Delete button on the result card, or Delete it now in the time reminder, drops the file from memory right away. Closing or reloading the tab clears everything too. Files you downloaded of course stay in your device folder until you delete them yourself.',
  },
  'faq.q12': { id: 'Mengapa beberapa alat di menu masih bertanda "Segera" / "Soon"?', en: 'Why are some tools in the menu still marked "Soon"?' },
  'faq.a12': {
    id: 'Alat yang butuh server atau layanan AI pihak ketiga sengaja dinonaktifkan supaya ByteDoc tetap 100% lokal dan gratis. Alat itu ditandai "Segera" di menu, antara lain Repair PDF, OCR PDF, PDF ke PDF/A, Kunci PDF, dan Buka Kunci PDF. Alat-alat itu baru diaktifkan bila bisa dijalankan sepenuhnya di browser.',
    en: 'Tools that need a server or a third-party AI service are disabled on purpose so ByteDoc stays 100% local and free. They carry the "Soon" mark in the menu, including Repair PDF, OCR PDF, PDF to PDF/A, Protect PDF, and Unlock PDF. They turn on only once they can run fully in the browser.',
  },
  'faq.ask': { id: 'Menemukan bug atau punya ide fitur baru?', en: 'Found a bug or have a feature idea?' },
  'faq.askLink': { id: 'Kirim Pesan & Masukan', en: 'Send Feedback & Impressions' },
}

/** Feedback page (/feedback): a zero-backend form that always works on Vercel. */
const FEEDBACK = {
  'footer.feedback': { id: 'Pesan & Masukan', en: 'Feedback' },
  'fb.title': { id: 'Pesan & Masukan', en: 'Feedback & Impressions' },
  'fb.lead': {
    id: 'Hubungi pengembang untuk melaporkan masalah, menyampaikan kesan penggunaan, atau berbagi ide fitur baru untuk ByteDoc.',
    en: 'Reach out to report an issue, share your experience, or suggest new feature ideas for ByteDoc.',
  },
  'fb.nameLabel': { id: 'Nama Anda', en: 'Your Name' },
  'fb.namePh': { id: 'Nama Anda', en: 'Your Name' },
  'fb.emailLabel': { id: 'Email Anda', en: 'Your Email' },
  'fb.emailPh': { id: 'Email Anda', en: 'Your Email' },
  'fb.emailBad': { id: 'Format email belum benar.', en: 'That email address does not look right.' },
  'fb.fillRequired': { id: 'Lengkapi nama, email, dan subjek dulu ya.', en: 'Please fill in your name, email, and subject.' },
  'fb.subjectLabel': { id: 'Subjek Umum', en: 'General Subject' },
  'fb.subjectPh': { id: 'Pilih subjek...', en: 'Select a subject...' },
  'fb.subj1': { id: 'Lapor Bug & Masalah Teknis', en: 'Bug Report & Technical Issue' },
  'fb.subj2': { id: 'Saran Fitur Baru', en: 'New Feature Suggestion' },
  'fb.subj3': { id: 'Pesan & Kesan Penggunaan', en: 'User Feedback & Impressions' },
  'fb.subj4': { id: 'Privasi & Keamanan', en: 'Privacy & Security' },
  'fb.subj5': { id: 'Tips & Pertanyaan Umum', en: 'Tips & General Inquiry' },
  'fb.message': { id: 'Pesan', en: 'Message' },
  'fb.messagePh': {
    id: 'Ceritakan pengalaman Anda, langkah menemukan bug, atau ide fitur yang Anda inginkan.',
    en: 'Describe your experience, the steps to reproduce a bug, or the feature idea you have in mind.',
  },
  'fb.min10': { id: 'Masukkan setidaknya 10 karakter.', en: 'Enter at least 10 characters.' },
  'fb.next': { id: 'Langkah Berikutnya', en: 'Next Step' },
  'fb.prev': { id: 'Langkah Sebelumnya', en: 'Previous Step' },
  'fb.summary': { id: 'Ringkasan', en: 'Summary' },
  'fb.sumName': { id: 'Nama Anda:', en: 'Your Name:' },
  'fb.sumEmail': { id: 'Email Anda:', en: 'Your Email:' },
  'fb.sumSubject': { id: 'Subjek Umum:', en: 'General Subject:' },
  'fb.sumExtra': { id: 'Jawaban kolom tambahan', en: 'Additional field answers' },
  'fb.sumMessage': { id: 'Pesan:', en: 'Message:' },
  'fb.send': { id: 'Kirim Masukan', en: 'Send Feedback' },
  'fb.sending': { id: 'Mengirim...', en: 'Sending...' },
  'fb.sendFail': {
    id: 'Pengiriman gagal. Cek koneksi lalu kirim lagi, tulisan Anda tetap tersimpan.',
    en: 'Sending failed. Check your connection and send again; your text is kept.',
  },
  'fb.okTitle': { id: 'Terima Kasih atas Masukan Anda!', en: 'Thank You for Your Feedback!' },
  'fb.okBody': {
    id: 'Pesan dan masukan Anda telah berhasil dikirim. Kontribusi Anda sangat berarti untuk pengembangan ByteDoc ke depannya.',
    en: 'Your feedback has been successfully sent. Your contribution means a lot to improving ByteDoc.',
  },
  'fb.privacyNote': {
    id: 'Yang dikirim ke Formspree hanya nama, email, subjek, dan isi pesan Anda. Email digunakan semata untuk membalas masukan Anda.',
    en: 'Only your name, email, subject, and message are sent via Formspree. Your email is used solely to reply to your feedback.',
  },
}

/** Browser tab titles: `{name} | {tagline} | ByteDoc`, built in seo.js. */
const SEO = {
  'title.home': {
    id: 'Alat PDF & Studio Foto Online Gratis di Browser',
    en: 'Online PDF Tools & Photo Studio for Everyone',
  },
  'title.security': { id: 'Pemrosesan Lokal 100% di Browser', en: '100% Local Browser Processing' },
  'title.privacy': { id: 'Perlindungan Data Pengguna', en: 'User Data Protection' },
  'title.terms': { id: 'Aturan Penggunaan Layanan', en: 'Service Usage Rules' },
  'title.termsLabel': { id: 'Syarat & Ketentuan', en: 'Terms & Conditions' },
  'title.faq': { id: 'Pertanyaan yang Sering Diajukan', en: 'Frequently Asked Questions' },
  'title.feedback': { id: 'Kirim Saran & Laporan Bug', en: 'Send Suggestions & Bug Reports' },

  'tt.merge-pdf': { id: 'Gabungkan Banyak File PDF Online Gratis', en: 'Combine PDF Files Online for Free' },
  'tt.split-pdf': { id: 'Pisahkan Halaman PDF Online Gratis', en: 'Separate PDF Pages Online for Free' },
  'tt.remove-pages': { id: 'Hapus Halaman PDF Tertentu Gratis', en: 'Delete Specific PDF Pages for Free' },
  'tt.extract-pages': { id: 'Ambil Halaman PDF Jadi File Baru', en: 'Extract PDF Pages into New Files' },
  'tt.organize-pdf': { id: 'Susun Ulang, Putar, dan Hapus Halaman', en: 'Reorder, Rotate, and Delete Pages' },
  'tt.scan-to-pdf': { id: 'Pindai Dokumen Jadi PDF Lewat Kamera', en: 'Scan Documents to PDF with Your Camera' },
  'tt.compress-pdf': { id: 'Perkecil Ukuran File PDF Online Gratis', en: 'Reduce PDF File Size Online for Free' },
  'tt.repair-pdf': { id: 'Perbaiki File PDF yang Rusak', en: 'Repair a Damaged PDF File' },
  'tt.ocr-pdf': { id: 'Kenali Teks dari Hasil Pindai', en: 'Recognize Text in Scanned PDFs' },
  'tt.jpg-to-pdf': { id: 'Ubah JPG dan PNG Jadi PDF', en: 'Convert JPG and PNG Images to PDF' },
  'tt.word-to-pdf': { id: 'Konversi Dokumen Word Jadi PDF', en: 'Convert Word Documents to PDF' },
  'tt.powerpoint-to-pdf': { id: 'Konversi Presentasi Jadi PDF', en: 'Convert Presentations to PDF' },
  'tt.excel-to-pdf': { id: 'Ubah Sheet Excel Jadi PDF', en: 'Turn Excel Sheets into PDF' },
  'tt.html-to-pdf': { id: 'Buat PDF dari HTML dan CSS', en: 'Build a PDF from HTML and CSS' },
  'tt.pdf-to-jpg': { id: 'Ekspor Halaman PDF Jadi Gambar', en: 'Export PDF Pages as Images' },
  'tt.pdf-to-word': { id: 'Konversi PDF Jadi Dokumen Word', en: 'Convert a PDF into a Word Document' },
  'tt.pdf-to-powerpoint': { id: 'Konversi PDF Jadi Presentasi', en: 'Turn a PDF into Slides' },
  'tt.pdf-to-excel': { id: 'Ekspor Tabel PDF ke Excel', en: 'Extract PDF Tables into Excel' },
  'tt.pdf-to-pdfa': { id: 'Arsipkan PDF ke Format PDF/A', en: 'Archive Your PDF to PDF/A' },
  'tt.photo-studio': { id: 'Edit Pas Foto & Hapus Latar Otomatis', en: 'Edit ID Photos & Remove Background Online' },
  'tt.rotate-pdf': { id: 'Putar Halaman PDF 90 atau 180 Derajat', en: 'Rotate PDF Pages by 90 or 180 Degrees' },
  'tt.page-numbers': { id: 'Tambahkan Nomor Halaman ke PDF', en: 'Add Page Numbers to Your PDF' },
  'tt.watermark-pdf': { id: 'Pasang Watermark Teks pada PDF', en: 'Put a Text Watermark on Your PDF' },
  'tt.crop-pdf': { id: 'Potong Margin Halaman PDF', en: 'Trim PDF Page Margins' },
  'tt.sign-pdf': { id: 'Tandatangani PDF dan Isi Formulir', en: 'Sign a PDF and Fill Forms' },
  'tt.pdf-to-markdown': { id: 'Ubah PDF Jadi Markdown Bersih', en: 'Turn a PDF into Clean Markdown' },
  'tt.protect-pdf': { id: 'Kunci PDF dengan Password', en: 'Protect Your PDF with a Password' },
  'tt.unlock-pdf': { id: 'Buka PDF yang Diproteksi Password', en: 'Unlock a Password Protected PDF' },
  'tt.redact-pdf': { id: 'Hitam Permanen Bagian Sensitif PDF', en: 'Permanently Black Out Sensitive PDF Areas' },
  'tt.compare-pdf': { id: 'Bandingkan Dua Dokumen PDF', en: 'Compare Two PDF Documents Side by Side' },
}

/** Tentang / About page + its footer entry. */
const ABOUT = {
  'footer.about': { id: 'Tentang', en: 'About' },
  'footer.securityPrivacy': { id: 'Keamanan & Privasi', en: 'Security & Privacy' },
  'about.title': { id: 'Tentang ByteDoc', en: 'About ByteDoc' },
  /* the page itself shows only this short heading */
  'about.pageTitle': { id: 'Tentang', en: 'About' },
  'about.edu': { id: 'Universitas Potensi Utama - Informatika', en: 'Universitas Potensi Utama - Informatics' },
  'title.about': { id: 'Pembuat & Tujuan Platform', en: 'Creator & Platform Mission' },
  'about.card': { id: 'Kartu Identitas Pengembang Aplikasi', en: 'Developer Engineer ID Card' },
  'about.name': { id: 'Nama', en: 'Name' },
  'about.education': { id: 'Pendidikan', en: 'Education' },
  'about.location': { id: 'Domisili', en: 'Location' },
  'about.email': { id: 'Email', en: 'Email' },
  'about.github': { id: 'GitHub', en: 'GitHub' },
  'about.linkedin': { id: 'LinkedIn', en: 'LinkedIn' },
  'about.portfolio': { id: 'Portofolio', en: 'Portfolio' },
  'about.photoAlt': { id: 'Foto pembuat ByteDoc', en: 'Photo of the ByteDoc creator' },
  'about.purposeTitle': { id: 'Tujuan Aplikasi', en: 'Application Purpose' },
  'about.purpose': {
    id: 'ByteDoc dibangun dan dirancang khusus untuk menjaga kerahasiaan data pribadi Anda, baik dokumen PDF maupun file foto. Seluruh proses di dalam aplikasi ini berjalan 100% secara lokal di browser perangkat Anda dan tidak pernah disimpan di server backend mana pun. Langkah ini saya ambil untuk melindungi data kita sebagai pengguna agar tidak dijadikan bahan latih maupun data implementasi oleh pengembang AI di masa mendatang. Di era kecerdasan buatan saat ini, menjaga privasi dokumen adalah langkah wajib untuk meminimalkan risiko kebocoran data pribadi.',
    en: 'ByteDoc was built and designed specifically to protect the confidentiality of your personal data, whether PDF documents or photo files. Every process in this application runs 100% locally inside your device\'s browser and is never stored on any backend server. I took this approach to safeguard our data as users so it is never harvested as training or implementation data by AI developers in the future. In today\'s AI era, protecting private documents is essential to minimize the risk of personal data leaks.',
  },
  'about.collabTitle': { id: 'Komitmen dan Koneksi', en: 'Commitment and Connection' },
  'about.collab': {
    id: 'Setiap pengalaman Anda saat mencoba ByteDoc sangat berarti bagi saya. Jika Anda memiliki penilaian, pesan, atau kesan terhadap aplikasi ini, silakan sampaikan langsung melalui menu Pesan & Masukan. Di sisi lain, sebagai developer yang tumbuh lewat pendekatan vibe coding, saya sangat antusias untuk terhubung dan berkolaborasi dengan para developer yang sudah mahir maupun sesama pembelajar untuk bertukar wawasan, mengasah kemampuan, dan membangun aplikasi bersama. Silakan hubungi saya lewat tautan akun profesional yang sudah tercantum di kartu identitas di atas atau di bagian footer.',
    en: 'Every experience you have while exploring ByteDoc matters greatly to me. If you have any thoughts, reviews, or impressions about this application, please share them directly through the Feedback menu. At the same time, as a developer growing through a vibe coding workflow, I am eager to connect and collaborate with skilled developers and fellow learners to exchange insights, sharpen our craft, and build applications together. Feel free to reach me via the professional account links provided in the identity card above or in the footer.',
  },
}

Object.assign(DICT, SPLIT, EXPIRY, DONE, BRAND, FEEDBACK, SEO, ABOUT)

function readStoredLang() {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY)
    return LANGS.includes(saved) ? saved : DEFAULT_LANG
  } catch {
    // private mode / storage disabled: never crash, just fall back to the default
    return DEFAULT_LANG
  }
}

const listeners = new Set()
let current = typeof window === 'undefined' ? DEFAULT_LANG : readStoredLang()

export function getLang() {
  return current
}

export function setLang(next) {
  if (!LANGS.includes(next) || next === current) return
  current = next
  try {
    window.localStorage.setItem(STORAGE_KEY, next)
  } catch {
    /* persistence is best-effort */
  }
  listeners.forEach((notify) => notify())
}

function subscribe(notify) {
  listeners.add(notify)
  return () => listeners.delete(notify)
}

/** Reactive language value for any component. */
export function useLang() {
  return useSyncExternalStore(subscribe, getLang, () => DEFAULT_LANG)
}

/** Plain lookup, usable outside React. */
export function t(key, lang = current) {
  const entry = DICT[key]
  if (!entry) return key
  return entry[lang] ?? entry.en ?? key
}

/** Localised tool label; falls back to the registry name. */
export function toolName(tool, lang = current) {
  if (!tool) return ''
  const entry = DICT[`tool.${tool.id}`]
  return (entry && (entry[lang] ?? entry.en)) || tool.name
}

/** Category title used by the mega menu / dropdown columns. */
export function categoryLabel(cat, lang = current) {
  if (!cat) return ''
  const entry = DICT[`cat.${cat.id}`]
  return (entry && (entry[lang] ?? entry.en)) || cat.label
}

/** React hook returning a translate bound to the active language. */
export function useT() {
  const lang = useLang()
  return {
    lang,
    t: (key) => t(key, lang),
    toolName: (tool) => toolName(tool, lang),
    categoryLabel: (cat) => categoryLabel(cat, lang),
    hero: (id, tool) => heroFor(id, tool, lang),
  }
}

/**
 * iLovePDF-style opening screen per tool: big title, one-sentence subtitle,
 * select button and drop hint, in both languages.
 *
 * `select` / `drop` are optional: they default to the PDF wording, so only the
 * tools that take something else (images, Office files, photos) override them.
 */
export const HEROES = {
  'merge-pdf': {
    title: { id: 'Gabungkan file PDF', en: 'Merge PDF files' },
    sub: {
      id: 'Gabungkan file PDF sesuai urutan yang Anda inginkan dengan penggabung PDF termudah yang tersedia.',
      en: 'Combine PDFs in the order you want with the easiest PDF merger available.',
    },
  },
  'split-pdf': {
    title: { id: 'Pisahkan file PDF', en: 'Split PDF files' },
    sub: {
      id: 'Pisahkan PDF menjadi halaman atau kelompok halaman yang Anda tentukan dengan pemisah PDF termudah.',
      en: 'Split PDFs into separate pages, groups of pages or sizes with the easiest PDF splitter available.',
    },
  },
  'remove-pages': {
    title: { id: 'Hapus halaman PDF', en: 'Remove PDF pages' },
    sub: {
      id: 'Hapus satu atau beberapa halaman dari PDF lalu unduh dokumen yang bersih.',
      en: 'Delete one or more pages from a PDF and download a clean document.',
    },
  },
  'extract-pages': {
    title: { id: 'Ambil halaman PDF', en: 'Extract PDF pages' },
    sub: {
      id: 'Pilih halaman yang Anda butuhkan menjadi PDF baru atau ZIP berisi halaman tunggal.',
      en: 'Pick the pages you need into a new PDF or a ZIP of single pages.',
    },
  },
  'organize-pdf': {
    title: { id: 'Susun ulang PDF', en: 'Organise PDF pages' },
    sub: {
      id: 'Ubah urutan, putar, dan hapus halaman secara visual sebelum mengunduh.',
      en: 'Reorder, rotate and delete pages visually before you download.',
    },
  },
  'scan-to-pdf': {
    title: { id: 'Pindai ke PDF', en: 'Scan to PDF' },
    sub: {
      id: 'Ubah kamera laptop atau HP Anda menjadi pemindai dokumen yang simpel dan cepat.',
      en: 'Turn your laptop or phone camera into a simple, fast document scanner.',
    },
  },
  'compress-pdf': {
    title: { id: 'Kompres file PDF', en: 'Compress PDF' },
    sub: {
      id: 'Kecilkan ukuran file PDF Anda sampai tingkat tertentu tanpa mengorbankan kualitas.',
      en: 'Reduce the size of your PDF file to a certain level without compromising on quality.',
    },
  },
  'jpg-to-pdf': {
    title: { id: 'Konversi JPG ke PDF', en: 'Convert JPG to PDF' },
    sub: {
      id: 'Ubah file JPG, PNG, atau WebP Anda menjadi PDF dalam hitungan detik.',
      en: 'Convert your JPG, PNG or WebP images into a PDF in seconds.',
    },
    select: { id: 'Pilih gambar', en: 'Select images' },
    drop: { id: 'atau jatuhkan gambar di sini', en: 'or drop images here' },
  },
  'word-to-pdf': {
    title: { id: 'Konversi WORD ke PDF', en: 'Convert WORD to PDF' },
    sub: {
      id: 'Ubah dokumen .docx Anda menjadi PDF yang rapi, seluruhnya di browser.',
      en: 'Turn your .docx documents into tidy PDFs, entirely in your browser.',
    },
    select: { id: 'Pilih file Word', en: 'Select Word files' },
    drop: { id: 'atau jatuhkan file Word di sini', en: 'or drop Word files here' },
  },
  'excel-to-pdf': {
    title: { id: 'Konversi EXCEL ke PDF', en: 'Convert EXCEL to PDF' },
    sub: {
      id: 'Ubah spreadsheet .xlsx, .xls, atau .csv Anda menjadi tabel PDF yang bersih.',
      en: 'Convert your .xlsx, .xls or .csv sheets into clean PDF tables.',
    },
    select: { id: 'Pilih file Excel', en: 'Select Excel files' },
    drop: { id: 'atau jatuhkan file Excel di sini', en: 'or drop Excel files here' },
  },
  'html-to-pdf': {
    title: { id: 'Konversi HTML ke PDF', en: 'Convert HTML to PDF' },
    sub: {
      id: 'Tempel HTML dan CSS Anda, lalu unduh hasilnya sebagai A4 atau US Letter.',
      en: 'Paste your HTML and CSS, then export the result as A4 or US Letter.',
    },
    select: { id: 'Pilih file HTML', en: 'Select HTML files' },
    drop: { id: 'atau jatuhkan file HTML di sini', en: 'or drop HTML files here' },
  },
  'pdf-to-jpg': {
    title: { id: 'Konversi PDF ke JPG', en: 'Convert PDF to JPG' },
    sub: {
      id: 'Ubah setiap halaman PDF menjadi JPG atau PNG pada 150 atau 300 DPI.',
      en: 'Turn every page of your PDF into a JPG or PNG at 150 or 300 DPI.',
    },
  },
  'pdf-to-markdown': {
    title: { id: 'Konversi PDF ke Markdown', en: 'Convert PDF to Markdown' },
    sub: {
      id: 'Ekstrak teks terstruktur menjadi file .md dengan pratinjau langsung.',
      en: 'Extract structured text into a .md file with a live preview.',
    },
  },
  'rotate-pdf': {
    title: { id: 'Putar PDF', en: 'Rotate PDF' },
    sub: {
      id: 'Putar semua halaman atau satu halaman tertentu sebesar 90° atau 180°.',
      en: 'Rotate all pages or single thumbnails by 90° or 180°.',
    },
  },
  'page-numbers': {
    title: { id: 'Tambah nomor halaman', en: 'Add page numbers' },
    sub: {
      id: 'Beri nomor halaman dengan posisi, nilai awal, ukuran, dan format yang bisa diatur.',
      en: 'Number your pages with a position, start value, size and format you control.',
    },
  },
  'watermark-pdf': {
    title: { id: 'Tambah watermark', en: 'Add a watermark' },
    sub: {
      id: 'Bubuhkan teks watermark dengan opasitas, sudut, diagonal, atau pola berulang.',
      en: 'Stamp a text watermark with opacity, angle, diagonal or tiled placement.',
    },
  },
  'crop-pdf': {
    title: { id: 'Potong PDF', en: 'Crop PDF' },
    sub: {
      id: 'Geser bingkai potong untuk memangkas margin halaman dengan presisi.',
      en: 'Drag a crop box to trim page margins precisely.',
    },
  },
  'sign-pdf': {
    title: { id: 'Tanda tangani & isi PDF', en: 'Sign & fill a PDF' },
    sub: {
      id: 'Gambar atau unggah tanda tangan, tempatkan di halaman, lalu isi field formulir.',
      en: 'Draw or upload a signature, place it on the page, then fill AcroForm fields.',
    },
  },
  'redact-pdf': {
    title: { id: 'Redaksi PDF', en: 'Redact a PDF' },
    sub: {
      id: 'Hitamkan area sensitif dan ratakan halaman sehingga benar-benar hilang permanen.',
      en: 'Black out sensitive areas and flatten pages so the content is permanently gone.',
    },
  },
  'compare-pdf': {
    title: { id: 'Bandingkan dua PDF', en: 'Compare two PDFs' },
    sub: {
      id: 'Lihat perbedaan teks berdampingan antara dua dokumen Anda.',
      en: 'See a side-by-side text diff between two of your documents.',
    },
    select: { id: 'Pilih dua file PDF', en: 'Select two PDF files' },
  },
  'photo-studio': {
    title: { id: 'Edit Foto Studio', en: 'Photo Studio' },
    sub: {
      id: 'Ganti latar belakang, potong ke ukuran formal, lalu kompres semuanya dalam satu editor.',
      en: 'Replace the background, crop to formal dimensions, and compress your photo in one editor.',
    },
    select: { id: 'Pilih Foto', en: 'Select Photo' },
    drop: { id: 'atau jatuhkan foto di sini', en: 'or drop photos here' },
  },
  'powerpoint-to-pdf': {
    title: { id: 'Konversi PowerPoint ke PDF', en: 'Convert PowerPoint to PDF' },
    sub: {
      id: 'Ubah slide presentasi menjadi PDF 16:9 dengan judul, poin, tabel, dan gambarnya tetap utuh.',
      en: 'Turn your slides into a 16:9 PDF with titles, bullets, tables and pictures kept intact.',
    },
    select: { id: 'Pilih file PPTX', en: 'Select PPTX file' },
    drop: { id: 'atau jatuhkan presentasi di sini', en: 'or drop a deck here' },
  },
  'pdf-to-word': {
    title: { id: 'Konversi PDF ke Word', en: 'Convert PDF to Word' },
    sub: {
      id: 'PDF teks menjadi dokumen Word yang bisa diedit. Halaman scan dibaca dengan OCR, susunan dan grafik dapat berubah.',
      en: 'Convert text PDFs into editable Word documents. Scanned pages use OCR, so layout and charts may change.',
    },
  },
  'pdf-to-powerpoint': {
    title: { id: 'Konversi PDF ke PowerPoint', en: 'Convert PDF to PowerPoint' },
    sub: {
      id: 'Setiap halaman PDF menjadi satu slide dengan ukuran mengikuti halaman asli. Halaman scan tetap terlihat utuh dengan teks OCR tambahan.',
      en: 'Each PDF page becomes one slide at the original page size. Scanned pages keep their full appearance with an added OCR text layer.',
    },
  },
  'pdf-to-excel': {
    title: { id: 'Konversi PDF ke Excel', en: 'Convert PDF to Excel' },
    sub: {
      id: 'Susun teks, tabel, dan label grafik dari PDF ke sel Excel berdasarkan posisinya, satu sheet per halaman.',
      en: 'Place PDF text, tables, and chart labels into Excel cells by page position, one sheet per page.',
    },
  },
}

const pick = (entry, lang) => (entry ? (entry[lang] ?? entry.en) : null)

/**
 * Opening-screen copy for a tool. Anything missing falls back to the registry's
 * English copy, and unknown tools get sane PDF defaults, so a new tool never
 * renders an empty headline.
 */
export function heroFor(id, tool, lang = current) {
  const hero = HEROES[id]
  const isImage = String(tool?.accept || '').includes('image/')
  return {
    heroTitle: pick(hero?.title, lang) || tool?.heroTitle || tool?.name || 'ByteDoc',
    heroSub: pick(hero?.sub, lang) || tool?.heroSub || tool?.desc || '',
    selectLabel:
      pick(hero?.select, lang) ||
      tool?.selectLabel ||
      (isImage ? (lang === 'id' ? 'Pilih gambar' : 'Select images') : lang === 'id' ? 'Pilih file PDF' : 'Select PDF files'),
    dropHint:
      pick(hero?.drop, lang) ||
      tool?.dropHint ||
      (isImage
        ? lang === 'id'
          ? 'atau jatuhkan gambar di sini'
          : 'or drop images here'
        : lang === 'id'
          ? 'atau jatuhkan PDF di sini'
          : 'or drop PDFs here'),
  }
}
