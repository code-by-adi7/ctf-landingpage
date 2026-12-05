-- ============================================================================
-- GTA6CTF - Secure Admin Portal Schema & RPCs
-- Run this in Supabase SQL Editor (safe to run on an existing database)
-- ============================================================================

-- 1. Dedicated admin allowlist (no client write policies!)
CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
-- Intentionally NO client policies on admin_users.
-- Promote an admin from SQL Editor with:
-- INSERT INTO public.admin_users (user_id)
-- SELECT id FROM auth.users WHERE email = 'your-admin@email.com'
-- ON CONFLICT DO NOTHING;

-- 2. Helper: check if caller is an admin
CREATE OR REPLACE FUNCTION public.is_current_user_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admin_users WHERE user_id = auth.uid()
  );
$$;

REVOKE ALL ON FUNCTION public.is_current_user_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_current_user_admin() TO authenticated;

-- 3. Admin: list all participants + scores
CREATE OR REPLACE FUNCTION public.admin_list_participants()
RETURNS TABLE (
  user_id UUID,
  email TEXT,
  username TEXT,
  total_points BIGINT,
  flags_captured BIGINT,
  last_solve TIMESTAMPTZ,
  created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF NOT public.is_current_user_admin() THEN
    RAISE EXCEPTION 'Forbidden: admin access required';
  END IF;

  RETURN QUERY
  SELECT
    u.id AS user_id,
    u.email::TEXT AS email,
    COALESCE(p.username, split_part(u.email, '@', 1))::TEXT AS username,
    COALESCE(SUM(s.points_awarded), 0)::BIGINT AS total_points,
    COUNT(s.challenge_id)::BIGINT AS flags_captured,
    MAX(s.solved_at) AS last_solve,
    u.created_at
  FROM auth.users u
  LEFT JOIN public.profiles p ON p.id = u.id
  LEFT JOIN public.solves s ON s.user_id = u.id
  WHERE NOT EXISTS (
    SELECT 1 FROM public.admin_users a WHERE a.user_id = u.id
  )
  GROUP BY u.id, u.email, p.username, u.created_at
  ORDER BY total_points DESC, u.created_at DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_list_participants() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_list_participants() TO authenticated;

-- 4. Admin: recent submission audit logs
CREATE OR REPLACE FUNCTION public.admin_list_submissions()
RETURNS TABLE (
  id UUID,
  username TEXT,
  email TEXT,
  challenge_id INTEGER,
  is_correct BOOLEAN,
  submitted_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF NOT public.is_current_user_admin() THEN
    RAISE EXCEPTION 'Forbidden: admin access required';
  END IF;

  RETURN QUERY
  SELECT
    l.id,
    COALESCE(p.username, split_part(u.email, '@', 1))::TEXT AS username,
    u.email::TEXT AS email,
    l.challenge_id,
    l.is_correct,
    l.submitted_at
  FROM public.submission_logs l
  JOIN auth.users u ON u.id = l.user_id
  LEFT JOIN public.profiles p ON p.id = l.user_id
  ORDER BY l.submitted_at DESC
  LIMIT 50;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_list_submissions() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_list_submissions() TO authenticated;

-- 5. Admin: update a challenge flag (hashed server-side with bcrypt)
CREATE OR REPLACE FUNCTION public.admin_update_flag(
  p_challenge_id INTEGER,
  p_new_flag TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_clean TEXT;
BEGIN
  IF NOT public.is_current_user_admin() THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Forbidden: admin access required.');
  END IF;

  v_clean := btrim(COALESCE(p_new_flag, ''));
  IF v_clean = '' THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Flag cannot be empty.');
  END IF;

  INSERT INTO public.flag_secrets (challenge_id, flag_hash)
  VALUES (p_challenge_id, crypt(v_clean, gen_salt('bf')))
  ON CONFLICT (challenge_id)
  DO UPDATE SET flag_hash = EXCLUDED.flag_hash;

  RETURN jsonb_build_object('ok', true, 'message', format('Flag %s updated securely.', p_challenge_id));
END;
$$;

REVOKE ALL ON FUNCTION public.admin_update_flag(INTEGER, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_update_flag(INTEGER, TEXT) TO authenticated;

-- 6. Admin: reset one user's solves/logs
CREATE OR REPLACE FUNCTION public.admin_reset_user_solves(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_current_user_admin() THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Forbidden: admin access required.');
  END IF;

  DELETE FROM public.solves WHERE user_id = p_user_id;
  DELETE FROM public.submission_logs WHERE user_id = p_user_id;

  RETURN jsonb_build_object('ok', true, 'message', 'User progress cleared.');
END;
$$;

REVOKE ALL ON FUNCTION public.admin_reset_user_solves(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_reset_user_solves(UUID) TO authenticated;

-- 7. Admin: reset all solves/logs for a fresh round
CREATE OR REPLACE FUNCTION public.admin_reset_all_solves()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_current_user_admin() THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Forbidden: admin access required.');
  END IF;

  DELETE FROM public.solves WHERE id IS NOT NULL;
  DELETE FROM public.submission_logs WHERE id IS NOT NULL;

  RETURN jsonb_build_object('ok', true, 'message', 'All participant scores and logs cleared.');
END;
$$;

REVOKE ALL ON FUNCTION public.admin_reset_all_solves() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_reset_all_solves() TO authenticated;

-- 8. Admin: delete a participant account
CREATE OR REPLACE FUNCTION public.admin_delete_user(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF NOT public.is_current_user_admin() THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Forbidden: admin access required.');
  END IF;

  IF p_user_id = auth.uid() THEN
    RETURN jsonb_build_object('ok', false, 'message', 'You cannot delete your own admin account.');
  END IF;

  DELETE FROM auth.users WHERE id = p_user_id;

  RETURN jsonb_build_object('ok', true, 'message', 'Participant account deleted.');
END;
$$;

REVOKE ALL ON FUNCTION public.admin_delete_user(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_delete_user(UUID) TO authenticated;
