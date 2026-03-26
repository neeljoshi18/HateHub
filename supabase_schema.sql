-- ============================================================
-- Phantom App — Supabase SQL Schema
-- Run this in your Supabase SQL Editor (supabase.com → SQL Editor)
-- ============================================================

-- 1. PROFILES
-- Extends auth.users with phone, push token, and credits
CREATE TABLE IF NOT EXISTS public.profiles (
  id          UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  phone       TEXT UNIQUE,
  push_token  TEXT,
  credits     INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read their own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users can update their own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id);

CREATE POLICY "Users can insert their own profile"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

-- Allow server-side lookups by phone (for push notifications)
CREATE POLICY "Allow reading profiles by phone for notification delivery"
  ON public.profiles FOR SELECT
  USING (true);  -- tighten in production with service role


-- 2. BOUNTIES
CREATE TABLE IF NOT EXISTS public.bounties (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  avoider_id     UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  avoidee_phone  TEXT NOT NULL,
  avoidee_id     UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  amount         INTEGER NOT NULL DEFAULT 10,
  status         TEXT NOT NULL DEFAULT 'pending'
                   CHECK (status IN ('pending', 'active', 'expired')),
  created_at     TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.bounties ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Avoiders can read their own bounties"
  ON public.bounties FOR SELECT
  USING (auth.uid() = avoider_id);

CREATE POLICY "Avoidees can read bounties on their phone"
  ON public.bounties FOR SELECT
  USING (
    avoidee_phone = (
      SELECT phone FROM public.profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Avoiders can insert bounties"
  ON public.bounties FOR INSERT
  WITH CHECK (auth.uid() = avoider_id);

CREATE POLICY "Avoiders and avoidees can update status"
  ON public.bounties FOR UPDATE
  USING (
    auth.uid() = avoider_id
    OR avoidee_phone = (SELECT phone FROM public.profiles WHERE id = auth.uid())
    OR auth.uid() = avoidee_id
  );


-- 3. LOCATIONS
-- One row per user, upserted on each location update
CREATE TABLE IF NOT EXISTS public.locations (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  lat         FLOAT8 NOT NULL,
  lng         FLOAT8 NOT NULL,
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.locations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can upsert their own location"
  ON public.locations FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Avoiders must be able to read their target's location (for realtime subscription)
-- NOTE: In production, scope this only to users who have an active bounty
CREATE POLICY "Users in active bounties can read location"
  ON public.locations FOR SELECT
  USING (true);  -- tighten in production


-- 4. ENABLE REALTIME on locations table
-- Go to Supabase Dashboard → Database → Replication and enable 'locations' table
-- Or run:
ALTER PUBLICATION supabase_realtime ADD TABLE public.locations;
