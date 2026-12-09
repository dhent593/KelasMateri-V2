export type UserRole = 'user' | 'admin';
export type PackageType = 'latihan' | 'simulasi';
export type PaymentStatus = 'pending' | 'approved' | 'rejected';
export type OptionKey = 'A' | 'B' | 'C' | 'D' | 'E';

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  created_at: string;
}

export interface Package {
  id: string;
  title: string;
  description: string;
  category: string;
  package_type: PackageType;
  is_paid: boolean;
  price: number;
  use_timer: boolean;
  duration_minutes: number;
  passing_grade: number;
  access_duration_days: number | null;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

export interface Question {
  id: string;
  package_id: string;
  order_num: number;
  question_text: string;
  image_url: string | null;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  option_e: string | null;
  option_a_image_url: string | null;
  option_b_image_url: string | null;
  option_c_image_url: string | null;
  option_d_image_url: string | null;
  option_e_image_url: string | null;
  created_at: string;
}

export interface QuestionAnswer {
  question_id: string;
  correct_option: OptionKey;
  explanation: string;
}

export interface QuestionWithAnswer extends Question {
  question_answers?: QuestionAnswer | null;
}

export interface UserPackageAccess {
  id: string;
  user_id: string;
  package_id: string;
  is_unlocked: boolean;
  expires_at: string | null;
  updated_by: string | null;
  updated_at: string;
}

export interface PaymentProof {
  id: string;
  user_id: string;
  package_id: string;
  amount: number;
  sender_name: string;
  proof_image_url: string;
  status: PaymentStatus;
  admin_note: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface ExamAttempt {
  id: string;
  user_id: string;
  package_id: string;
  score: number;
  correct_count: number;
  total_questions: number;
  answers_json: Record<string, OptionKey>;
  started_at: string;
  finished_at: string | null;
}

export interface PaymentSettings {
  id: number;
  bank_name: string;
  account_number: string;
  account_holder: string;
  ewallet_name?: string | null;
  ewallet_number?: string | null;
  ewallet_holder?: string | null;
  qris_image_url: string | null;
  whatsapp_number: string;
  updated_at: string;
}

export type LiveMode = "host_paced" | "self_paced";
export type LiveScoringMode = "speed_bonus" | "standard";
export type LiveSessionStatus =
  | "lobby"
  | "in_progress"
  | "question_review"
  | "finished";

export interface LiveSession {
  id: string;
  package_id: string;
  room_code: string;
  title: string;
  mode: LiveMode;
  scoring_mode: LiveScoringMode;
  status: LiveSessionStatus;
  question_ids: string[];
  current_question_index: number;
  seconds_per_question: number;
  total_duration_minutes: number;
  question_started_at: string | null;
  created_by: string;
  created_at: string;
  finished_at: string | null;
}

export interface LiveParticipant {
  id: string;
  session_id: string;
  user_id: string;
  display_name: string;
  total_score: number;
  correct_count: number;
  answered_count: number;
  last_answered_at: string | null;
  joined_at: string;
}

export interface LiveAnswer {
  id: string;
  session_id: string;
  participant_id: string;
  question_id: string;
  selected_option: OptionKey;
  is_correct: boolean;
  points_earned: number;
  answered_at: string;
}

