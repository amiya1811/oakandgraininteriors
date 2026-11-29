-- ============================================================================
-- OAK & GRAIN INTERIORS — 1-CLICK ADMIN ACCOUNT CREATION SCRIPT
-- ============================================================================
-- Run this in your Supabase Dashboard -> SQL Editor -> Click "Run"
-- It will immediately create all 3 authorized admin accounts with the password:
--
-- Password for all accounts: OakGrain@2026
--
-- 1. amit@oakandgrain.in    (Primary Lead Designer)
-- 2. studio@oakandgrain.in  (Studio Operations)
-- 3. manager@oakandgrain.in (Project Manager)
-- ============================================================================

-- Enable pgcrypto for password hashing
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Insert or update amit@oakandgrain.in
INSERT INTO auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at
) VALUES (
  '00000000-0000-0000-0000-000000000000',
  gen_random_uuid(),
  'authenticated',
  'authenticated',
  'amit@oakandgrain.in',
  crypt('OakGrain@2026', gen_salt('bf')),
  now(),
  '{"provider":"email","providers":["email"]}',
  '{"full_name":"Amit Singh"}',
  now(),
  now()
) ON CONFLICT (email) DO UPDATE
SET encrypted_password = crypt('OakGrain@2026', gen_salt('bf')),
    email_confirmed_at = now(),
    updated_at = now();

-- Insert or update studio@oakandgrain.in
INSERT INTO auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at
) VALUES (
  '00000000-0000-0000-0000-000000000000',
  gen_random_uuid(),
  'authenticated',
  'authenticated',
  'studio@oakandgrain.in',
  crypt('OakGrain@2026', gen_salt('bf')),
  now(),
  '{"provider":"email","providers":["email"]}',
  '{"full_name":"Oak & Grain Studio"}',
  now(),
  now()
) ON CONFLICT (email) DO UPDATE
SET encrypted_password = crypt('OakGrain@2026', gen_salt('bf')),
    email_confirmed_at = now(),
    updated_at = now();

-- Insert or update manager@oakandgrain.in
INSERT INTO auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at
) VALUES (
  '00000000-0000-0000-0000-000000000000',
  gen_random_uuid(),
  'authenticated',
  'authenticated',
  'manager@oakandgrain.in',
  crypt('OakGrain@2026', gen_salt('bf')),
  now(),
  '{"provider":"email","providers":["email"]}',
  '{"full_name":"Studio Manager"}',
  now(),
  now()
) ON CONFLICT (email) DO UPDATE
SET encrypted_password = crypt('OakGrain@2026', gen_salt('bf')),
    email_confirmed_at = now(),
    updated_at = now();

-- Ensure all 3 admins exist in public.admin_profiles
INSERT INTO public.admin_profiles (id, email, full_name, role)
SELECT id, email, COALESCE(raw_user_meta_data->>'full_name', email), 'admin'
FROM auth.users
WHERE email IN ('amit@oakandgrain.in', 'studio@oakandgrain.in', 'manager@oakandgrain.in')
ON CONFLICT (id) DO UPDATE
SET email = EXCLUDED.email;

-- Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
