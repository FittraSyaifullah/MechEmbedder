"use client";

import { useCallback, useEffect, useState } from "react";
import { useDropzone } from "react-dropzone";
import { ACCEPTED_EXTENSIONS } from "@/lib/file-types";

type FileUploadZoneProps = {
  onDrop: (files: File[]) => void;
  disabled?: boolean;
};

const dropzoneClass =
  "mb-6 cursor-pointer rounded-xl border-2 border-dashed p-10 text-center transition-colors border-[var(--border)] bg-[var(--card)] hover:border-[var(--accent)]";

export function FileUploadZone({ onDrop, disabled = false }: FileUploadZoneProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleDrop = useCallback(
    (acceptedFiles: File[]) => {
      onDrop(acceptedFiles);
    },
    [onDrop],
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: handleDrop,
    disabled,
    accept: {
      "application/pdf": [".pdf"],
      "text/csv": [".csv"],
      "application/json": [".json"],
      "text/plain": [".txt", ".md"],
      "model/stl": [".stl"],
      "application/step": [".step", ".stp"],
      "application/acad": [".dwg"],
    },
  });

  if (!mounted) {
    return (
      <section className={dropzoneClass}>
        <p className="text-lg font-medium">Drag & drop files, or click to browse</p>
        <p className="mt-2 text-sm text-[var(--muted)]">
          {ACCEPTED_EXTENSIONS.join(", ")}
        </p>
      </section>
    );
  }

  return (
    <section
      {...getRootProps()}
      className={`${dropzoneClass} ${
        isDragActive
          ? "border-[var(--accent)] bg-blue-500/5"
          : ""
      } ${disabled ? "pointer-events-none opacity-60" : ""}`}
    >
      <input {...getInputProps()} />
      <p className="text-lg font-medium">
        {isDragActive ? "Drop files here" : "Drag & drop files, or click to browse"}
      </p>
      <p className="mt-2 text-sm text-[var(--muted)]">
        {ACCEPTED_EXTENSIONS.join(", ")}
      </p>
    </section>
  );
}
