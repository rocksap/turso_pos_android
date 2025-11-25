CREATE OR REPLACE FUNCTION ensure_profile_by_email(p_email text, p_name text, p_role text)
RETURNS uuid
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql AS $$
DECLARE uid uuid;
BEGIN
  SELECT id INTO uid FROM auth.users WHERE trim(lower(email)) = trim(lower(p_email)) ORDER BY created_at DESC LIMIT 1;
  IF uid IS NULL THEN
    RETURN NULL;
  END IF;
  INSERT INTO profiles (id, email, name, role)
  VALUES (uid, trim(lower(p_email)), p_name, lower(p_role))
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    name = EXCLUDED.name,
    role = EXCLUDED.role,
    updated_at = now();
  RETURN uid;
END $$;

GRANT EXECUTE ON FUNCTION ensure_profile_by_email(text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION ensure_profile_by_email(text, text, text) TO anon;

CREATE OR REPLACE FUNCTION list_profiles_all()
RETURNS SETOF profiles
SECURITY DEFINER
SET search_path = public
LANGUAGE sql AS $$
  SELECT * FROM profiles ORDER BY created_at DESC;
$$;

GRANT EXECUTE ON FUNCTION list_profiles_all() TO authenticated;
GRANT EXECUTE ON FUNCTION list_profiles_all() TO anon;

-- Allow owners to manage all profiles via client (no service role)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'profiles' 
      AND policyname = 'Owners can insert profiles'
  ) THEN
    CREATE POLICY "Owners can insert profiles"
      ON profiles
      FOR INSERT
      TO authenticated
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM profiles p 
          WHERE p.id = auth.uid() AND p.role::text = 'owner'
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'profiles' 
      AND policyname = 'Owners can update all profiles'
  ) THEN
    CREATE POLICY "Owners can update all profiles"
      ON profiles
      FOR UPDATE
      TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM profiles p 
          WHERE p.id = auth.uid() AND p.role::text = 'owner'
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM profiles p 
          WHERE p.id = auth.uid() AND p.role::text = 'owner'
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'profiles' 
      AND policyname = 'Owners can delete all profiles'
  ) THEN
    CREATE POLICY "Owners can delete all profiles"
      ON profiles
      FOR DELETE
      TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM profiles p 
          WHERE p.id = auth.uid() AND p.role::text = 'owner'
        )
      );
  END IF;
END $$;

-- Auto-create profile row when a new auth user is created
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO profiles (id, email, name, role)
  VALUES (
    NEW.id,
    trim(lower(NEW.email)),
    COALESCE(NULLIF(NEW.raw_user_meta_data->>'name', ''), split_part(NEW.email, '@', 1)),
    'cashier'
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    name = EXCLUDED.name,
    updated_at = now();
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'on_auth_user_created_create_profile'
  ) THEN
    CREATE TRIGGER on_auth_user_created_create_profile
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION handle_new_user();
  END IF;
END $$;
