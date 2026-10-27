const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const multer = require("multer");

const UPLOAD_DIR = path.join(__dirname, "..", "uploads");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const MAX_MB = 10;

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  // Random name: the original file name is never used on disk (no path tricks, no clashes).
  filename: (_req, _file, cb) => cb(null, crypto.randomBytes(16).toString("hex") + ".pdf"),
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_MB * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const okType = file.mimetype === "application/pdf";
    const okExt = path.extname(file.originalname).toLowerCase() === ".pdf";
    if (!okType || !okExt) return cb(new Error("Only PDF files are allowed"));
    cb(null, true);
  },
});

// Checks the real file content starts with "%PDF" (a renamed .exe would fail here).
function looksLikePdf(filePath) {
  try {
    const fd = fs.openSync(filePath, "r");
    const buf = Buffer.alloc(5);
    fs.readSync(fd, buf, 0, 5, 0);
    fs.closeSync(fd);
    return buf.toString() === "%PDF-";
  } catch {
    return false;
  }
}

// Student answer file: PDF or plain text, field name "file".
const answerUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
    filename: (_req, file, cb) =>
      cb(null, crypto.randomBytes(16).toString("hex") + (path.extname(file.originalname).toLowerCase() === ".txt" ? ".txt" : ".pdf")),
  }),
  limits: { fileSize: MAX_MB * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (![".pdf", ".txt"].includes(ext)) return cb(new Error("Only PDF or TXT files are allowed"));
    cb(null, true);
  },
});
const singleAnswer = (req, res, next) =>
  answerUpload.single("file")(req, res, (err) => {
    if (!err) return next();
    res.status(400).json({ message: err.code === "LIMIT_FILE_SIZE" ? `File must be ${MAX_MB} MB or smaller` : err.message });
  });

const removeFile = (filename) => {
  if (!filename) return;
  fs.unlink(path.join(UPLOAD_DIR, path.basename(filename)), () => {});
};

const pdfPath = (filename) => path.join(UPLOAD_DIR, path.basename(filename));

// Wraps multer so upload errors come back as clean 400 JSON messages.
const singlePdf = (req, res, next) =>
  upload.single("pdf")(req, res, (err) => {
    if (!err) return next();
    const message = err.code === "LIMIT_FILE_SIZE" ? `PDF must be ${MAX_MB} MB or smaller` : err.message;
    res.status(400).json({ message });
  });

module.exports = { singleAnswer, singlePdf, looksLikePdf, removeFile, pdfPath, UPLOAD_DIR };
