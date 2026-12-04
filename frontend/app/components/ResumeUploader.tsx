"use client";

import React, { useRef, useState } from "react";
import { FileText, Loader2, Trash2, UploadCloud, Users } from "lucide-react";
import { deleteCandidate, uploadResumes } from "../lib/api";
import type { CandidateRecord } from "../types/recruitment";

interface ResumeUploaderProps {
  candidates: CandidateRecord[];
  onCandidatesChanged: () => Promise<void> | void;
}

export default function ResumeUploader({
  candidates,
  onCandidatesChanged,
}: ResumeUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleFilesSelection = (incoming: FileList | null) => {
    if (!incoming) return;
    const valid: File[] = [];
    const rejected: string[] = [];

    Array.from(incoming).forEach((file) => {
      const lower = file.name.toLowerCase();
      if (lower.endsWith(".pdf") || lower.endsWith(".docx")) {
        valid.push(file);
      } else {
        rejected.push(file.name);
      }
    });

    if (rejected.length > 0) {
      setErrorMessage(`Skipped unsupported files: ${rejected.join(", ")} (only .pdf and .docx allowed).`);
    } else {
      setErrorMessage(null);
    }

    setSelectedFiles((prev) => {
      const existingNames = new Set(prev.map((f) => `${f.name}-${f.size}`));
      const merged = [...prev];
      for (const f of valid) {
        const key = `${f.name}-${f.size}`;
        if (!existingNames.has(key)) {
          existingNames.add(key);
          merged.push(f);
        }
      }
      return merged;
    });
  };

  const handleUploadSubmit = async () => {
    if (selectedFiles.length === 0) {
      setErrorMessage("Please select at least one PDF or DOCX resume first.");
      return;
    }

    setIsUploading(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const result = await uploadResumes(selectedFiles);
      setStatusMessage(
        `Processed ${result.uploaded_count} resume(s) and generated pgvector embeddings.`
      );
      if (result.errors.length > 0) {
        setErrorMessage(
          result.errors.map((e) => `${e.filename}: ${e.error}`).join(" | ")
        );
      }
      setSelectedFiles([]);
      await onCandidatesChanged();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to upload resumes.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteCandidate = async (candidateId: string) => {
    setDeletingId(candidateId);
    setErrorMessage(null);
    try {
      await deleteCandidate(candidateId);
      await onCandidatesChanged();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to delete candidate.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Multi-File Resume Uploader</h2>
          <p className="text-sm text-slate-500">
            Upload PDF or DOCX resumes to extract skills, experience, and vector embeddings.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
          <Users className="h-3.5 w-3.5"/>
          {candidates.length} Indexed
        </span>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          handleFilesSelection(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        className={`cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition ${
          isDragging
            ? "border-indigo-500 bg-indigo-50/60"
            : "border-slate-300 bg-slate-50 hover:border-indigo-400 hover:bg-slate-100/70"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="hidden"
          onChange={(e) => handleFilesSelection(e.target.files)}
        />
        <UploadCloud className="mx-auto mb-2 h-8 w-8 text-indigo-600"/>
        <p className="text-sm font-medium text-slate-800">
          Click to choose resumes or drag and drop multiple files here
        </p>
        <p className="mt-1 text-xs text-slate-500">Supports PDF (.pdf) and Word (.docx)</p>
      </div>

      {selectedFiles.length > 0 && (
        <div className="mt-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-slate-600">
            <span>Queued files ({selectedFiles.length})</span>
            <button
              type="button"
              onClick={() => setSelectedFiles([])}
              className="text-slate-500 hover:text-slate-800"
            >
              Clear queue
            </button>
          </div>
          <ul className="max-h-36 space-y-1.5 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-2.5">
            {selectedFiles.map((file) => (
              <li
                key={`${file.name}-${file.size}`}
                className="flex items-center justify-between text-xs text-slate-700"
              >
                <span className="flex items-center gap-2 truncate">
                  <FileText className="h-3.5 w-3.5 shrink-0 text-indigo-600"/>
                  <span className="truncate">{file.name}</span>
                </span>
                <span className="ml-2 shrink-0 text-slate-400">
                  {(file.size / 1024).toFixed(1)} KB
                </span>
              </li>
            ))}
          </ul>

          <button
            type="button"
            disabled={isUploading}
            onClick={handleUploadSubmit}
            className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isUploading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin"/>
                Parsing & Embedding Resumes...
              </>
            ) : (
              <>
                <UploadCloud className="h-4 w-4"/>
                Parse & Index {selectedFiles.length} Resume(s)
              </>
            )}
          </button>
        </div>
      )}

      {statusMessage && (
        <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
          {statusMessage}
        </div>
      )}

      {errorMessage && (
        <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          {errorMessage}
        </div>
      )}

      <div className="mt-6">
        <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
          Indexed Candidate Pool
        </h3>
        {candidates.length === 0 ? (
          <p className="rounded-lg border border-slate-100 bg-slate-50 p-4 text-center text-xs text-slate-500">
            No resumes indexed yet. Upload PDF or DOCX files above to populate the vector store.
          </p>
        ) : (
          <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
            {candidates.map((cand) => (
              <div
                key={cand.id}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 transition hover:border-slate-300"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{cand.full_name}</p>
                    <p className="text-xs text-slate-500">
                      {cand.filename} • {cand.years_experience} yrs exp
                      {cand.email ? ` • ${cand.email}` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={deletingId === cand.id}
                    onClick={() => handleDeleteCandidate(cand.id)}
                    title="Delete candidate"
                    className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                  >
                    {deletingId === cand.id ? (
                      <Loader2 className="h-4 w-4 animate-spin"/>
                    ) : (
                      <Trash2 className="h-4 w-4"/>
                    )}
                  </button>
                </div>

                {cand.extracted_skills.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {cand.extracted_skills.slice(0, 7).map((skill) => (
                      <span
                        key={skill}
                        className="rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 ring-1 ring-slate-200"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}