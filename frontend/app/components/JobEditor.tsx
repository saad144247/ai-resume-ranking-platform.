"use client";

import React, { useEffect, useState } from "react";
import { Briefcase, Loader2, Plus, Save, Sparkles, X } from "lucide-react";
import { createJob, updateJob } from "../lib/api";
import type { JobPayload, JobRecord } from "../types/recruitment";

interface JobEditorProps {
  jobs: JobRecord[];
  activeJobId: string | null;
  onSelectJob: (jobId: string) => void;
  onJobSaved: (savedJob: JobRecord) => Promise<void> | void;
}

export default function JobEditor({
  jobs,
  activeJobId,
  onSelectJob,
  onJobSaved,
}: JobEditorProps) {
  const activeJob = jobs.find((j) => j.id === activeJobId) || null;

  const [isCreatingNew, setIsCreatingNew] = useState(jobs.length === 0);
  const [title, setTitle] = useState("");
  const [department, setDepartment] = useState("Engineering");
  const [minYearsExperience, setMinYearsExperience] = useState<number>(2);
  const [descriptionText, setDescriptionText] = useState("");
  const [skillInput, setSkillInput] = useState("");
  const [requiredSkills, setRequiredSkills] = useState<string[]>([
    "Python",
    "FastAPI",
    "PostgreSQL",
    "TypeScript",
  ]);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isCreatingNew) return;
    if (activeJob) {
      setTitle(activeJob.title);
      setDepartment(activeJob.department);
      setMinYearsExperience(activeJob.min_years_experience);
      setDescriptionText(activeJob.description_text);
      setRequiredSkills(activeJob.required_skills);
    } else if (jobs.length === 0) {
      setIsCreatingNew(true);
    }
  }, [activeJob, jobs.length, isCreatingNew]);

  const startNewJobForm = () => {
    setIsCreatingNew(true);
    setTitle("");
    setDepartment("Engineering");
    setMinYearsExperience(2);
    setDescriptionText("");
    setRequiredSkills(["Python", "FastAPI", "PostgreSQL"]);
    setMessage(null);
    setError(null);
  };

  const addSkillChip = () => {
    const tokens = skillInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (tokens.length === 0) return;

    setRequiredSkills((prev) => {
      const existing = new Set(prev.map((s) => s.toLowerCase()));
      const next = [...prev];
      for (const tok of tokens) {
        if (!existing.has(tok.toLowerCase())) {
          existing.add(tok.toLowerCase());
          next.push(tok);
        }
      }
      return next;
    });
    setSkillInput("");
  };

  const removeSkillChip = (skillToRemove: string) => {
    setRequiredSkills((prev) => prev.filter((s) => s !== skillToRemove));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (title.trim().length < 2) {
      setError("Please enter a job title (at least 2 characters).");
      return;
    }
    if (descriptionText.trim().length < 20) {
      setError("Please enter a job description of at least 20 characters.");
      return;
    }

    const payload: JobPayload = {
      title: title.trim(),
      department: department.trim() || "Engineering",
      description_text: descriptionText.trim(),
      required_skills: requiredSkills,
      min_years_experience: Number(minYearsExperience) || 0,
    };

    setIsSaving(true);
    try {
      let saved: JobRecord;
      if (!isCreatingNew && activeJob) {
        saved = await updateJob(activeJob.id, payload);
        setMessage("Job description updated and re-embedded into pgvector.");
      } else {
        saved = await createJob(payload);
        setIsCreatingNew(false);
        setMessage("New job description created and indexed for ranking.");
      }
      await onJobSaved(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save job description.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Interactive Job Description Editor</h2>
          <p className="text-sm text-slate-500">
            Define target role requirements, required skills, and experience thresholds.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {jobs.length > 0 && (
            <select
              aria-label="Select job description"
              value={isCreatingNew ? "__new__" : activeJob?.id || ""}
              onChange={(e) => {
                if (e.target.value === "__new__") {
                  startNewJobForm();
                } else {
                  setIsCreatingNew(false);
                  onSelectJob(e.target.value);
                }
              }}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none"
            >
              {jobs.map((job) => (
                <option key={job.id} value={job.id}>
                  {job.title} ({job.department})
                </option>
              ))}
              <option value="__new__">+ New Job Role</option>
            </select>
          )}

          <button
            type="button"
            onClick={startNewJobForm}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            <Plus className="h-3.5 w-3.5"/>
            New Role
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Job Title
            </label>
            <div className="relative">
              <Briefcase className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"/>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Senior Full-Stack AI Engineer"
                className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Min Experience (Years)
            </label>
            <input
              type="number"
              step="0.5"
              min="0"
              max="40"
              value={minYearsExperience}
              onChange={(e) => setMinYearsExperience(parseFloat(e.target.value) || 0)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Department
            </label>
            <input
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="e.g., AI & Data Platforms"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Add Required Skills (Enter or Comma-Separated)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === ",") {
                    e.preventDefault();
                    addSkillChip();
                  }
                }}
                placeholder="e.g., Next.js, pgvector, Docker"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={addSkillChip}
                className="rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Add
              </button>
            </div>
          </div>
        </div>

        <div>
          <span className="mb-1.5 block text-xs font-semibold text-slate-700">
            Required Skills ({requiredSkills.length})
          </span>
          <div className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
            {requiredSkills.length === 0 ? (
              <span className="text-xs text-slate-400">No required skills specified yet.</span>
            ) : (
              requiredSkills.map((skill) => (
                <span
                  key={skill}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-800 ring-1 ring-indigo-200"
                >
                  {skill}
                  <button
                    type="button"
                    onClick={() => removeSkillChip(skill)}
                    aria-label={`Remove ${skill}`}
                    className="text-indigo-500 hover:text-indigo-900"
                  >
                    <X className="h-3 w-3"/>
                  </button>
                </span>
              ))
            )}
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Role Responsibilities & Technical Scope
          </label>
          <textarea
            rows={5}
            value={descriptionText}
            onChange={(e) => setDescriptionText(e.target.value)}
            placeholder="Describe core architecture responsibilities, vector retrieval pipelines, API design, and domain expectations..."
            className="w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        {message && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            {message}
          </div>
        )}
        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
            {error}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSaving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin"/>
                Saving & Embedding Role...
              </>
            ) : !isCreatingNew && activeJob ? (
              <>
                <Save className="h-4 w-4"/>
                Save & Re-Rank Candidates
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4"/>
                Create Job & Rank Candidates
              </>
            )}
          </button>
        </div>
      </form>
    </section>
  );
}