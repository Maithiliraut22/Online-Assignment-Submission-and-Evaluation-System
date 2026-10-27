import { useRef, useState } from "react";
import { openPdf } from "../api.js";

export const MAX_PDF_MB = 10;

const prettySize = (bytes) => (bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

// Returns an error message, or "" when the file is fine.
export function checkPdf(file) {
  if (!file) return "";
  const isPdf = file.type === "application/pdf" && file.name.toLowerCase().endsWith(".pdf");
  if (!isPdf) return "Only PDF files are allowed";
  if (file.size > MAX_PDF_MB * 1024 * 1024) return `PDF must be ${MAX_PDF_MB} MB or smaller`;
  return "";
}

/**
 * Click-or-drag PDF picker.
 *  file       - newly chosen File (or null)
 *  existing   - PDF already saved on the task ({ originalName, size }) when editing
 *  taskId     - used to open the saved PDF
 */
export default function PdfUploader({ file, onChange, existing, taskId, onRemoveExisting }) {
  const input = useRef(null);
  const [drag, setDrag] = useState(false);
  const [error, setError] = useState("");

  const pick = (f) => {
    const msg = checkPdf(f);
    setError(msg);
    if (!msg) onChange(f);
  };

  return (
    <div>
      {existing && !file && (
        <div className="file-chip">
          <span className="pdf-badge">PDF</span>
          <div className="grow">
            <b>{existing.originalName}</b>
            <small>{prettySize(existing.size)} &middot; currently attached</small>
          </div>
          <button type="button" className="link" onClick={() => openPdf(taskId)}>View</button>
          <button type="button" className="link danger" onClick={onRemoveExisting}>Remove</button>
        </div>
      )}

      {file ? (
        <div className="file-chip">
          <span className="pdf-badge">PDF</span>
          <div className="grow">
            <b>{file.name}</b>
            <small>{prettySize(file.size)} &middot; will be uploaded when you save</small>
          </div>
          <button type="button" className="link danger" onClick={() => { onChange(null); setError(""); if (input.current) input.current.value = ""; }}>
            Remove
          </button>
        </div>
      ) : (
        <div
          className={"dropzone" + (drag ? " drag" : "")}
          onClick={() => input.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files?.[0]); }}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && input.current?.click()}
        >
          <div className="dz-icon">&#8679;</div>
          <b>{existing ? "Upload a new PDF to replace it" : "Click to upload or drag a PDF here"}</b>
          <small>PDF only, up to {MAX_PDF_MB} MB</small>
        </div>
      )}
      <input ref={input} type="file" accept=".pdf,application/pdf" hidden onChange={(e) => pick(e.target.files?.[0])} />
      {error && <div className="field-error">{error}</div>}
    </div>
  );
}
