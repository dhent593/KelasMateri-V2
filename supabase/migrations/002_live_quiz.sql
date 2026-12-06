-- =============================================================================
-- KelasMateri - Live Quiz (Kahoot-style & Self-Paced Live) Migration
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.live_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  package_id uuid NOT NULL REFERENCES public.packages(id) ON DELETE CASCADE,
  room_code text NOT NULL UNIQUE,
  title text NOT NULL,
  mode text NOT NULL DEFAULT 'host_paced' CHECK (mode IN ('host_paced', 'self_paced')),
  scoring_mode text NOT NULL DEFAULT 'speed_bonus' CHECK (scoring_mode IN ('speed_bonus', 'standard')),
  status text NOT NULL DEFAULT 'lobby' CHECK (status IN ('lobby', 'in_progress', 'question_review', 'finished')),
  question_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  current_question_index integer NOT NULL DEFAULT 0 CHECK (current_question_index >= 0),
  seconds_per_question integer NOT NULL DEFAULT 30 CHECK (seconds_per_question >= 5),
  total_duration_minutes integer NOT NULL DEFAULT 15 CHECK (total_duration_minutes >= 1),
  question_started_at timestamptz NULL,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz NULL
);

CREATE INDEX IF NOT EXISTS idx_live_sessions_room_code
  ON public.live_sessions (room_code);

CREATE INDEX IF NOT EXISTS idx_live_sessions_created_at
  ON public.live_sessions (created_at DESC);

CREATE TABLE IF NOT EXISTS public.live_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.live_sessions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  display_name text NOT NULL,
  total_score integer NOT NULL DEFAULT 0,
  correct_count integer NOT NULL DEFAULT 0,
  answered_count integer NOT NULL DEFAULT 0,
  last_answered_at timestamptz NULL,
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (session_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_live_participants_leaderboard
  ON public.live_participants (session_id, total_score DESC, last_answered_at ASC);

CREATE TABLE IF NOT EXISTS public.live_answers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.live_sessions(id) ON DELETE CASCADE,
  participant_id uuid NOT NULL REFERENCES public.live_participants(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  selected_option text NOT NULL CHECK (selected_option IN ('A', 'B', 'C', 'D', 'E')),
  is_correct boolean NOT NULL DEFAULT false,
  points_earned integer NOT NULL DEFAULT 0,
  answered_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (participant_id, question_id)
);

CREATE INDEX IF NOT EXISTS idx_live_answers_session_question
  ON public.live_answers (session_id, question_id);

-- -----------------------------------------------------------------------------
-- ROW LEVEL SECURITY (RLS)
-- -----------------------------------------------------------------------------

ALTER TABLE public.live_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.live_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.live_answers ENABLE ROW LEVEL SECURITY;

-- LIVE SESSIONS
DROP POLICY IF EXISTS "Authenticated users can read live sessions" ON public.live_sessions;
CREATE POLICY "Authenticated users can read live sessions"
  ON public.live_sessions FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Admin can manage live sessions" ON public.live_sessions;
CREATE POLICY "Admin can manage live sessions"
  ON public.live_sessions FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- LIVE PARTICIPANTS
DROP POLICY IF EXISTS "Authenticated users can view live participants" ON public.live_participants;
CREATE POLICY "Authenticated users can view live participants"
  ON public.live_participants FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Users can join live session as participant" ON public.live_participants;
CREATE POLICY "Users can join live session as participant"
  ON public.live_participants FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Admin can manage live participants" ON public.live_participants;
CREATE POLICY "Admin can manage live participants"
  ON public.live_participants FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- LIVE ANSWERS (insert & scoring dilakukan di server via service_role agar anti-cheat)
DROP POLICY IF EXISTS "Users can read own live answers or admin reads all" ON public.live_answers;
CREATE POLICY "Users can read own live answers or admin reads all"
  ON public.live_answers FOR SELECT
  TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.live_participants lp
      WHERE lp.id = live_answers.participant_id
        AND lp.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Admin can manage live answers" ON public.live_answers;
CREATE POLICY "Admin can manage live answers"
  ON public.live_answers FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- -----------------------------------------------------------------------------
-- SUPABASE REALTIME PUBLICATION
-- -----------------------------------------------------------------------------

ALTER TABLE public.live_sessions REPLICA IDENTITY FULL;
ALTER TABLE public.live_participants REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'live_sessions'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.live_sessions;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'live_participants'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.live_participants;
  END IF;
END;
$$;
