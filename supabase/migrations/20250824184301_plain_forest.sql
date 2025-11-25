/*
  # Completely Fix Profiles RLS Infinite Recursion

  This migration completely removes all RLS policies from the profiles table
  and recreates them with the simplest possible non-recursive policies.

  1. Disable RLS temporarily
  2. Drop all existing policies
  3. Re-enable RLS with basic policies
  4. Fix related table policies
*/

-- Temporarily disable RLS on profiles table
ALTER TABLE profiles DISABLE ROW LEVEL SECURITY;

-- Drop all existing policies on profiles table
DROP POLICY IF EXISTS "Service role can manage all profiles" ON profiles;
DROP POLICY IF EXISTS "Users can read own profile" ON profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
DROP POLICY IF EXISTS "Admins can read all profiles" ON profiles;
DROP POLICY IF EXISTS "Owners can read all profiles" ON profiles;

-- Re-enable RLS
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Create the most basic policies possible
CREATE POLICY "Enable read access for users based on user_id" ON profiles
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Enable update for users based on user_id" ON profiles
  FOR UPDATE USING (auth.uid() = id);

-- Service role policy (this should not cause recursion)
CREATE POLICY "Enable all access for service role" ON profiles
  FOR ALL USING (auth.role() = 'service_role');

-- Fix other tables to avoid any profile table references
DROP POLICY IF EXISTS "Users can read own transactions" ON transactions;
DROP POLICY IF EXISTS "Users can read own transaction items" ON transaction_items;

-- Recreate transaction policies without profile references
CREATE POLICY "Users can read own transactions" ON transactions
  FOR SELECT USING (cashier_id = auth.uid());

CREATE POLICY "Users can read own transaction items" ON transaction_items
  FOR SELECT USING (
    transaction_id IN (
      SELECT id FROM transactions WHERE cashier_id = auth.uid()
    )
  );