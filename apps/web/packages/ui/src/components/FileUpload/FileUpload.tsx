import {
  forwardRef,
  useId,
  useState,
  type ChangeEvent,
  type ComponentPropsWithRef,
  type ReactNode,
} from "react";

import { useUiLocalization } from "../../localization";
import styles from "./FileUpload.module.css";

export interface FileUploadProps extends Omit<ComponentPropsWithRef<"input">, "children" | "type" | "value"> {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  wrapperClassName?: string;
  maxSize?: number;
  maxFiles?: number;
  onFilesChange?: (files: File[]) => void;
  onValidationError?: (message: string) => void;
}

/** A validated file picker. It never uploads files; applications own the upload request and progress state. */
export const FileUpload = forwardRef<HTMLInputElement, FileUploadProps>(function FileUpload({
  accept,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  className,
  error,
  hint,
  id: providedId,
  label,
  maxFiles,
  maxSize,
  multiple = false,
  onChange,
  onFilesChange,
  onValidationError,
  required,
  wrapperClassName,
  ...props
}, ref) {
  const localization = useUiLocalization();
  const generatedId = useId();
  const id = providedId ?? generatedId;
  const hintId = hint ? `${id}-hint` : undefined;
  const [files, setFiles] = useState<File[]>([]);
  const [validationError, setValidationError] = useState<string>();
  const resolvedError = error ?? validationError;
  const errorId = resolvedError ? `${id}-error` : undefined;
  const describedBy = [ariaDescribedBy, hintId, errorId].filter(Boolean).join(" ") || undefined;
  const classes = [styles.root, wrapperClassName].filter(Boolean).join(" ");

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    onChange?.(event);
    const selected = Array.from(event.target.files ?? []);
    const message = validateFiles(selected, { accept, maxFiles: maxFiles ?? (multiple ? undefined : 1), maxSize, localization });
    if (message) {
      setValidationError(message);
      onValidationError?.(message);
      onFilesChange?.([]);
      setFiles([]);
      return;
    }
    setValidationError(undefined);
    setFiles(selected);
    onFilesChange?.(selected);
  }

  function removeFile(fileName: string) {
    const next = files.filter((file) => file.name !== fileName);
    setFiles(next);
    onFilesChange?.(next);
  }

  return (
    <div className={classes}>
      <label className={styles.label} htmlFor={id}>
        {label}{required ? <span aria-hidden="true"> *</span> : null}
      </label>
      <label className={styles.dropzone} htmlFor={id}>
        <span className={styles.browse}>{localization.messages.fileUpload.browse}</span>
        <span className={styles.filename}>
          {files.length > 0 ? localization.messages.fileUpload.selectedFiles(files.length) : ""}
        </span>
        <input
          {...props}
          ref={ref}
          id={id}
          className={[styles.input, className].filter(Boolean).join(" ")}
          type="file"
          accept={accept}
          multiple={multiple}
          required={required}
          aria-invalid={resolvedError ? true : ariaInvalid}
          aria-describedby={describedBy}
          onChange={handleChange}
        />
      </label>
      {hint ? <p className={styles.hint} id={hintId}>{hint}</p> : null}
      {resolvedError ? <p className={styles.error} id={errorId} role="alert">{resolvedError}</p> : null}
      {files.length > 0 ? (
        <ul className={styles.fileList} aria-label={localization.messages.fileUpload.selectedFiles(files.length)}>
          {files.map((file) => (
            <li key={`${file.name}-${file.lastModified}`}>
              <span>{file.name}</span>
              <button type="button" onClick={() => removeFile(file.name)} aria-label={localization.messages.fileUpload.remove(file.name)}>×</button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
});

function validateFiles(
  files: File[],
  options: { accept?: string; maxFiles?: number; maxSize?: number; localization: ReturnType<typeof useUiLocalization> },
): string | undefined {
  if (options.maxFiles !== undefined && files.length > options.maxFiles) return options.localization.messages.fileUpload.tooManyFiles(options.maxFiles);
  if (options.maxSize !== undefined) {
    const oversized = files.find((file) => file.size > options.maxSize!);
    if (oversized) return options.localization.messages.fileUpload.fileTooLarge(oversized.name);
  }
  if (options.accept && files.some((file) => !matchesAccept(file, options.accept!))) return options.localization.messages.fileUpload.invalidType;
  return undefined;
}

function matchesAccept(file: File, accept: string): boolean {
  return accept.split(",").map((item) => item.trim().toLowerCase()).filter(Boolean).some((item) => {
    if (item.startsWith(".")) return file.name.toLowerCase().endsWith(item);
    if (item.endsWith("/*")) return file.type.toLowerCase().startsWith(item.slice(0, -1));
    return file.type.toLowerCase() === item;
  });
}
