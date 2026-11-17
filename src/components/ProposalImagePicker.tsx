import { useId, useRef, useState } from "react";
import { prepareProposalImage } from "../utils/proposalImage";

type Props = {
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
};

/** One optional picture. The button opens the phone's gallery (or the computer's file browser). */
export default function ProposalImagePicker({ label, hint, value, onChange, disabled = false }: Props) {
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setError("");
    setWorking(true);
    try {
      onChange(await prepareProposalImage(file));
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "That picture could not be used.");
    } finally {
      setWorking(false);
      // Allows choosing the same file again after removing it.
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="proposal-image-picker">
      <span className="proposal-image-label" id={`${inputId}-label`}>{label}</span>
      <div className="proposal-image-row">
        <div className="proposal-image-preview" aria-hidden="true">
          {value ? <img src={value} alt="" /> : <span>+</span>}
        </div>
        <div className="proposal-image-actions">
          <input
            ref={input}
            id={inputId}
            className="proposal-image-input"
            type="file"
            accept="image/*"
            aria-labelledby={`${inputId}-label`}
            disabled={disabled || working}
            onChange={(event) => { void handleFile(event.target.files?.[0]); }}
          />
          <button type="button" className="proposal-image-button" disabled={disabled || working} onClick={() => input.current?.click()}>
            {working ? "Preparing..." : value ? "Change picture" : "Choose from gallery"}
          </button>
          {value && (
            <button type="button" className="proposal-image-remove" disabled={disabled || working} onClick={() => { setError(""); onChange(""); }}>
              Remove
            </button>
          )}
        </div>
      </div>
      {hint && !error && <p className="proposal-image-hint">{hint}</p>}
      {/* The limit itself is unchanged (utils/proposalImage); this only tells people about it. */}
      {!error && <p className="proposal-image-hint">PNG, JPEG or WebP. Pictures are shrunk to a small thumbnail of about 20 KB so markets load fast on mobile data.</p>}
      {error && <p className="proposal-image-error" role="alert">{error}</p>}
    </div>
  );
}
