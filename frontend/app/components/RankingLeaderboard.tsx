"use client";

import React from "react";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Loader2,
  MessageSquareQuote,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import type { RankedCandidate, RankingResult } from "../types/recruitment";

interface RankingLeaderboardProps {
  rankingData: RankingResult | null;
  isLoading: boolean;
  onRefreshRag: () => Promise<void> | void;
}

function ScoreBar({
  label,
  value,
  colorClass,
}: {
  label: string;
  value: number;
  colorClass: string;
}) {
  const numericValue = Number(value ?? 0);
  const clamped = Number.isFinite(numericValue)
    ? Math.min(Math.max(numericValue, 0), 100)
    : 0;

  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-[11px] font-medium text-slate-600">
        <span>{label}</span>
        <span className="font-semibold text-slate-800">{clamped.toFixed(1)}%</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
        <div
          className={`h-full rounded-full transition-all duration-300 ${colorClass}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}

function CandidateRankCard({ item }: { item: RankedCandidate }) {
  const scores = item?.scores;
  const overallScore = Number(scores?.overall_score ?? 0);
  const semanticScore = Number(scores?.semantic_similarity ?? 0);
  const skillScore = Number(scores?.skill_match_score ?? 0);
  const expScore = Number(scores?.experience_score ?? 0);

  const matchedSkills = Array.isArray(item?.matched_skills) ? item.matched_skills : [];
  const missingSkills = Array.isArray(item?.missing_skills) ? item.missing_skills : [];
  const interviewQuestions = Array.isArray(item?.interview_questions)
    ? item.interview_questions
    : [];

  const badgeStyle =
    item.rank === 1
      ? "bg-amber-100 text-amber-900 ring-amber-300"
      : item.rank === 2
      ? "bg-slate-200 text-slate-900 ring-slate-300"
      : item.rank === 3
      ? "bg-orange-100 text-orange-900 ring-orange-200"
      : "bg-slate-100 text-slate-700 ring-slate-200";

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-200">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="flex items-start gap-3.5">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold ring-1 ${badgeStyle}`}
          >
            #{item.rank}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-bold text-slate-900">{item.full_name}</h3>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                {item.years_experience ?? 0} yrs exp
              </span>
              {item.email && (
                <span className="text-xs text-slate-500">{item.email}</span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-slate-500">Source file: {item.filename}</p>
          </div>
        </div>

        <div className="text-right">
          <span className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-slate-400">
            <Award className="h-3.5 w-3.5 text-indigo-600" />
            Overall Match
          </span>
          <p className="text-2xl font-extrabold text-indigo-600">
            {overallScore.toFixed(1)}%
          </p>
        </div>
      </div>

      {/* Match Score Breakdown */}
      <div className="mt-4 grid gap-3 rounded-xl bg-slate-50 p-3.5 sm:grid-cols-3">
        <ScoreBar
          colorClass="bg-indigo-600"
          label="pgvector Cosine Similarity"
          value={semanticScore}
        />
        <ScoreBar
          colorClass="bg-emerald-600"
          label="Required Skill Coverage"
          value={skillScore}
        />
        <ScoreBar
          colorClass="bg-amber-500"
          label="Experience Alignment"
          value={expScore}
        />
      </div>

      {/* Matched vs Missing Skill Gaps */}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-3">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            Matched Skills ({matchedSkills.length})
          </div>
          {matchedSkills.length === 0 ? (
            <p className="text-xs text-slate-500">No direct required-skill matches found.</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {matchedSkills.map((skill) => (
                <span
                  key={skill}
                  className="rounded-md bg-white px-2 py-0.5 text-xs font-medium text-emerald-800 ring-1 ring-emerald-200"
                >
                  {skill}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-rose-100 bg-rose-50/50 p-3">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-rose-800">
            <AlertTriangle className="h-4 w-4 text-rose-600" />
            Missing Skill Gaps ({missingSkills.length})
          </div>
          {missingSkills.length === 0 ? (
            <p className="text-xs font-medium text-emerald-700">
              All required skills covered in resume.
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {missingSkills.map((skill) => (
                <span
                  key={skill}
                  className="rounded-md bg-white px-2 py-0.5 text-xs font-medium text-rose-700 ring-1 ring-rose-200"
                >
                  {skill}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* RAG Grounded Evaluation Summary */}
      <div className="mt-4 rounded-xl border border-indigo-100 bg-indigo-50/40 p-3.5">
        <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-indigo-900">
          <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
          RAG Candidate Fit Synthesis
        </div>
        <p className="text-xs leading-relaxed text-slate-700">
          {item.rag_summary || "No RAG synthesis available yet."}
        </p>
      </div>

      {/* AI-Generated Interview Questions */}
      <div className="mt-4">
        <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-800">
          <MessageSquareQuote className="h-4 w-4 text-indigo-600" />
          Suggested Technical Interview Questions
        </div>
        {interviewQuestions.length === 0 ? (
          <p className="text-xs text-slate-500">No interview questions generated yet.</p>
        ) : (
          <ul className="space-y-2">
            {interviewQuestions.map((question, idx) => (
              <li
                key={idx}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700"
              >
                <span className="mr-2 font-bold text-indigo-600">Q{idx + 1}.</span>
                {question}
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}

export default function RankingLeaderboard({
  rankingData,
  isLoading,
  onRefreshRag,
}: RankingLeaderboardProps) {
  const rankings = Array.isArray(rankingData?.rankings) ? rankingData.rankings : [];

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Candidate Ranking Leaderboard
          </h2>
          <p className="text-sm text-slate-500">
            {rankingData
              ? `Ranked for "${rankingData.job?.title ?? "Selected Role"}" using cosine similarity + skill & experience scoring.`
              : "Select or create a job role and upload resumes to view ranked candidates."}
          </p>
        </div>

        {rankingData && (
          <button
            type="button"
            disabled={isLoading}
            onClick={onRefreshRag}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
          >
            {isLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            Regenerate RAG Insights
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-12 text-sm text-slate-600">
          <Loader2 className="mr-2.5 h-5 w-5 animate-spin text-indigo-600" />
          Computing vector similarity rankings and RAG interview questions...
        </div>
      ) : !rankingData ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          No active job role selected. Create a job description to run candidate ranking.
        </div>
      ) : rankings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          No candidates in the pool yet. Upload PDF or DOCX resumes to rank them against{" "}
          <strong className="text-slate-700">
            {rankingData.job?.title ?? "this job role"}
          </strong>
          .
        </div>
      ) : (
        <div className="space-y-4">
          {rankings.map((item) => (
            <CandidateRankCard item={item} key={item.candidate_id} />
          ))}
        </div>
      )}
    </section>
  );
}