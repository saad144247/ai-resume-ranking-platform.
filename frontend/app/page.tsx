"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Cpu, Database, Sparkles } from "lucide-react";
import JobEditor from "./components/JobEditor";
import RankingLeaderboard from "./components/RankingLeaderboard";
import ResumeUploader from "./components/ResumeUploader";
import { fetchCandidates, fetchJobRankings, fetchJobs } from "./lib/api";
import type { CandidateRecord, JobRecord, RankingResult } from "./types/recruitment";

export default function HomePage() {
  const [candidates, setCandidates] = useState<CandidateRecord[]>([]);
  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [rankingData, setRankingData] = useState<RankingResult | null>(null);
  const [isLoadingRankings, setIsLoadingRankings] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);

  const loadRankings = useCallback(async (jobId: string, refreshRag = false) => {
    setIsLoadingRankings(true);
    setGlobalError(null);
    try {
      const data = await fetchJobRankings(jobId, refreshRag);
      setRankingData(data);
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : "Failed to compute rankings.");
    } finally {
      setIsLoadingRankings(false);
    }
  }, []);

  const refreshCandidatesAndRankings = useCallback(
    async (targetJobId?: string | null) => {
      try {
        const latestCandidates = await fetchCandidates();
        setCandidates(latestCandidates);
        const jobToRank = targetJobId ?? activeJobId;
        if (jobToRank) {
          await loadRankings(jobToRank, false);
        }
      } catch (err) {
        setGlobalError(err instanceof Error ? err.message : "Failed to load candidates.");
      }
    },
    [activeJobId, loadRankings]
  );

  const handleJobSaved = useCallback(
    async (savedJob: JobRecord) => {
      const latestJobs = await fetchJobs();
      setJobs(latestJobs);
      setActiveJobId(savedJob.id);
      await loadRankings(savedJob.id, true);
    },
    [loadRankings]
  );

  const handleSelectJob = useCallback(
    async (jobId: string) => {
      setActiveJobId(jobId);
      await loadRankings(jobId, false);
    },
    [loadRankings]
  );

  useEffect(() => {
    let mounted = true;
    async function bootstrap() {
      try {
        const [initialCandidates, initialJobs] = await Promise.all([
          fetchCandidates(),
          fetchJobs(),
        ]);
        if (!mounted) return;
        setCandidates(initialCandidates);
        setJobs(initialJobs);
        if (initialJobs.length > 0) {
          const firstJobId = initialJobs[0].id;
          setActiveJobId(firstJobId);
          const initialRanking = await fetchJobRankings(firstJobId, false);
          if (mounted) {
            setRankingData(initialRanking);
          }
        }
      } catch (err) {
        if (mounted) {
          setGlobalError(
            err instanceof Error
              ? err.message
              : "Unable to connect to FastAPI backend. Ensure the server is running."
          );
        }
      }
    }
    bootstrap();
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6 lg:px-8">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              <Sparkles className="h-3.5 w-3.5"/>
              pgvector + RAG Recruitment Intelligence
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
              AI Resume Parsing & Candidate Ranking Platform
            </h1>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-medium">
              <Database className="h-4 w-4 text-indigo-600"/>
              PostgreSQL + pgvector
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-medium">
              <Cpu className="h-4 w-4 text-emerald-600"/>
              FastAPI + SQLAlchemy 2
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {globalError && (
          <div className="mb-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {globalError}
          </div>
        )}

        <div className="grid gap-8 lg:grid-cols-12">
          {/* Left Column: Resume Uploader & Job Editor */}
          <div className="space-y-8 lg:col-span-5">
            <ResumeUploader candidates={candidates} onCandidatesChanged={() => refreshCandidatesAndRankings(activeJobId)}
            />
            <JobEditor activeJobId={activeJobId} jobs={jobs} onJobSaved={handleJobSaved} onSelectJob={handleSelectJob}/>
          </div>

          {/* Right Column: Candidate Ranking Leaderboard */}
          <div className="lg:col-span-7">
            <RankingLeaderboard rankingData={rankingData} isLoading={isLoadingRankings} onRefreshRag={() => { if (activeJobId) { void loadRankings(activeJobId, true); } }} />
          </div>
        </div>
      </main>
    </div>
  );
}