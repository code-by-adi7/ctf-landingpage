-- ============================================================================
-- GTA6CTF (Neon Tide) - Secure Supabase Schema & Flag Verification RPC
-- ============================================================================
-- Security guarantees:
-- 1. Flags are NEVER stored in plaintext or exposed to any client SELECT policy.
-- 2. `flag_secrets` has RLS enabled with ZERO client policies (only SECURITY DEFINER
--    functions owned by postgres/service_role can read it).
-- 3. Flags are stored as salted bcrypt/sha256 hashes via pgcrypto.
-- 4. `submit_flag` requires an authenticated Supabase user (`auth.uid()`),
--    rate-limits attempts, logs submissions, and awards points atomically.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Public challenge metadata (NO flags or hashes here)
CREATE TABLE IF NOT EXISTS public.challenges (
  id INTEGER PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  mission_name TEXT NOT NULL,
  difficulty TEXT NOT NULL,
  points INTEGER NOT NULL,
  sort_order INTEGER NOT NULL
);

ALTER TABLE public.challenges ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Challenges are readable by everyone" ON public.challenges;
CREATE POLICY "Challenges are readable by everyone"
  ON public.challenges FOR SELECT
  USING (true);

-- 2. Private flag hashes (LOCKED DOWN: no SELECT/INSERT/UPDATE/DELETE for anon or authenticated)
CREATE TABLE IF NOT EXISTS public.flag_secrets (
  challenge_id INTEGER PRIMARY KEY REFERENCES public.challenges(id) ON DELETE CASCADE,
  flag_hash TEXT NOT NULL
);

ALTER TABLE public.flag_secrets ENABLE ROW LEVEL SECURITY;
-- Intentionally NO policies on flag_secrets! Clients cannot query this table at all.

-- 3. Player profiles (linked to Supabase Auth)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Profiles are viewable by everyone" ON public.profiles;
CREATE POLICY "Profiles are viewable by everyone"
  ON public.profiles FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id);

-- 4. Verified solves (read-only for authenticated users; inserts only via RPC)
CREATE TABLE IF NOT EXISTS public.solves (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  challenge_id INTEGER NOT NULL REFERENCES public.challenges(id) ON DELETE CASCADE,
  points_awarded INTEGER NOT NULL,
  solved_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, challenge_id)
);

ALTER TABLE public.solves ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own solves" ON public.solves;
CREATE POLICY "Users can view their own solves"
  ON public.solves FOR SELECT
  USING (auth.uid() = user_id);

-- 5. Submission audit log (for anti-cheat & rate limiting)
CREATE TABLE IF NOT EXISTS public.submission_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  challenge_id INTEGER NOT NULL REFERENCES public.challenges(id) ON DELETE CASCADE,
  is_correct BOOLEAN NOT NULL,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.submission_logs ENABLE ROW LEVEL SECURITY;
-- No client policies: only SECURITY DEFINER RPC writes/reads this.

-- 6. Seed the 5 GTA6CTF challenges (matching the PDF storyline & scoring)
INSERT INTO public.challenges (id, slug, title, mission_name, difficulty, points, sort_order)
VALUES
  (1, 'recon', 'Flag 1 - Recon', 'Cheap Locks', 'Very Easy', 100, 1),
  (2, 'initial-access', 'Flag 2 - Initial Access', 'Back Door Entry', 'Very Easy', 150, 2),
  (3, 'privilege-escalation', 'Flag 3 - Privilege Escalation', 'Fake Plates', 'Easy', 250, 3),
  (4, 'data-extraction', 'Flag 4 - Data Extraction', 'Dirty Badge', 'Medium', 350, 4),
  (5, 'final-breach', 'Flag 5 - Final Breach', 'Smuggler''s Dock', 'Hard', 600, 5)
ON CONFLICT (id) DO UPDATE SET
  slug = EXCLUDED.slug,
  title = EXCLUDED.title,
  mission_name = EXCLUDED.mission_name,
  difficulty = EXCLUDED.difficulty,
  points = EXCLUDED.points,
  sort_order = EXCLUDED.sort_order;

-- 7. Seed hashed flags (CHANGE THESE FLAGS before deploying to production!)
-- Example format: GTA6CTF{...}
-- Stored using bcrypt via pgcrypto's crypt(..., gen_salt('bf'))
INSERT INTO public.flag_secrets (challenge_id, flag_hash)
VALUES
  (1, crypt('GTA6CTF{ch34p_l0cks_h1dd3n_p0rt}', gen_salt('bf'))),
  (2, crypt('GTA6CTF{b4ckd00r_sql_1nj3ct10n}', gen_salt('bf'))),
  (3, crypt('GTA6CTF{f4k3_pl4t3s_1d0r_pwn}', gen_salt('bf'))),
  (4, crypt('GTA6CTF{d1rty_b4dg3_c00k1e_c4pt41n}', gen_salt('bf'))),
  (5, crypt('GTA6CTF{smuggl3rs_d0ck_bl1nd_rc3}', gen_salt('bf')))
ON CONFLICT (challenge_id) DO NOTHING;

-- 8. Secure RPC for flag submission
CREATE OR REPLACE FUNCTION public.submit_flag(
  p_challenge_id INTEGER,
  p_flag TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user_id UUID;
  v_flag TEXT;
  v_hash TEXT;
  v_points INTEGER;
  v_recent_attempts INTEGER;
  v_already_solved BOOLEAN;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object(
      'ok', false,
      'status', 'unauthorized',
      'message', 'You must be signed in to submit a flag.'
    );
  END IF;

  v_flag := btrim(COALESCE(p_flag, ''));
  IF v_flag = '' THEN
    RETURN jsonb_build_object(
      'ok', false,
      'status', 'invalid',
      'message', 'Please enter a flag.'
    );
  END IF;

  -- Basic rate limit: max 10 attempts per user per minute
  SELECT COUNT(*) INTO v_recent_attempts
  FROM public.submission_logs
  WHERE user_id = v_user_id
    AND submitted_at > now() - interval '1 minute';

  IF v_recent_attempts >= 10 THEN
    RETURN jsonb_build_object(
      'ok', false,
      'status', 'rate_limited',
      'message', 'Too many attempts. Wait 60 seconds before trying again.'
    );
  END IF;

  -- Check if already solved
  SELECT EXISTS (
    SELECT 1 FROM public.solves
    WHERE user_id = v_user_id AND challenge_id = p_challenge_id
  ) INTO v_already_solved;

  IF v_already_solved THEN
    RETURN jsonb_build_object(
      'ok', true,
      'status', 'already_solved',
      'message', 'Flag already captured for this stage.'
    );
  END IF;

  -- Fetch hash and points
  SELECT fs.flag_hash, c.points
  INTO v_hash, v_points
  FROM public.flag_secrets fs
  JOIN public.challenges c ON c.id = fs.challenge_id
  WHERE fs.challenge_id = p_challenge_id;

  IF v_hash IS NULL THEN
    RETURN jsonb_build_object(
      'ok', false,
      'status', 'not_found',
      'message', 'Challenge not found.'
    );
  END IF;

  -- Constant-time hash verification via pgcrypto
  IF crypt(v_flag, v_hash) = v_hash THEN
    INSERT INTO public.submission_logs (user_id, challenge_id, is_correct)
    VALUES (v_user_id, p_challenge_id, true);

    INSERT INTO public.solves (user_id, challenge_id, points_awarded)
    VALUES (v_user_id, p_challenge_id, v_points)
    ON CONFLICT (user_id, challenge_id) DO NOTHING;

    RETURN jsonb_build_object(
      'ok', true,
      'status', 'correct',
      'points', v_points,
      'message', format('Flag accepted! +%s pts awarded.', v_points)
    );
  ELSE
    INSERT INTO public.submission_logs (user_id, challenge_id, is_correct)
    VALUES (v_user_id, p_challenge_id, false);

    RETURN jsonb_build_object(
      'ok', false,
      'status', 'incorrect',
      'message', 'Incorrect flag. Keep digging, Ghost.'
    );
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_flag(INTEGER, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_flag(INTEGER, TEXT) TO authenticated;

-- 9. Public leaderboard RPC (aggregates scores without exposing sensitive user data)
CREATE OR REPLACE FUNCTION public.get_leaderboard()
RETURNS TABLE (
  username TEXT,
  total_points BIGINT,
  flags_captured BIGINT,
  last_solve TIMESTAMPTZ
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    COALESCE(p.username, 'Agent-' || left(s.user_id::text, 6)) AS username,
    SUM(s.points_awarded)::BIGINT AS total_points,
    COUNT(s.challenge_id)::BIGINT AS flags_captured,
    MAX(s.solved_at) AS last_solve
  FROM public.solves s
  LEFT JOIN public.profiles p ON p.id = s.user_id
  GROUP BY s.user_id, p.username
  ORDER BY total_points DESC, last_solve ASC
  LIMIT 25;
$$;

GRANT EXECUTE ON FUNCTION public.get_leaderboard() TO anon, authenticated;
