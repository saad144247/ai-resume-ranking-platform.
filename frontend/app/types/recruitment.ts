export interface CandidateRecord {
  id: string;
  full_name: string;
  email: string | null;
  filename: string;
  file_type: string;
  extracted_skills: string[];
  years_experience: number;
  summary: string;
  created_at: string;
}

export interface CandidateUploadResult {
  uploaded_count: number;
  candidates: CandidateRecord[];
  errors: Array<{ filename: string; error: string }>;
}

export interface JobRecord {
  id: string;
  title: string;
  department: string;
  description_text: string;
  required_skills: string[];
  min_years_experience: number;
  created_at: string;
  updated_at: string;
}

export interface JobPayload {
  title: string;
  department: string;
  description_text: string;
  required_skills: string[];
  min_years_experience: number;
}

export interface ScoreBreakdown {
  overall_score: number;
  semantic_similarity: number;
  skill_match_score: number;
  experience_score: number;
}

export interface RankedCandidate {
  rank: number;
  candidate_id: string;
  full_name: string;
  email: string | null;
  filename: string;
  years_experience: number;
  extracted_skills: string[];
  scores: ScoreBreakdown;
  matched_skills: string[];
  missing_skills: string[];
  rag_summary: string;
  interview_questions: string[];
}

export interface RankingResult {
  job: JobRecord;
  total_candidates: number;
  rankings: RankedCandidate[];
}