const fs = require("fs");

// Reads the text out of an uploaded answer (.pdf or .txt). Returns "" if nothing can be read.
async function extractText(filePath) {
  try {
    if (filePath.toLowerCase().endsWith(".txt")) return fs.readFileSync(filePath, "utf8");
    const pdfParse = require("pdf-parse");
    const { text } = await pdfParse(fs.readFileSync(filePath));
    return (text || "").trim();
  } catch (e) {
    console.error("Could not read text from file:", e.message);
    return "";
  }
}

module.exports = { extractText };
