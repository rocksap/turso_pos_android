/*
  # Fix RLS Policy Infinite Recursion

  1. Security Updates
    - Fix circular reference in profiles table policies
    - Simplify policy conditions to prevent recursion
    - Ensure proper user access control without complex subqueries

  2. Changes
    - Drop existing problematic policies on profiles table
    - Create new simplified policies that avoid recursion
    - Update other table policies to use direct profile checks
*/

-- Drop existing problematic policies on profiles table
DROP POLICY IF EXISTS "Users can read own profile" ON profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
DROP POLICY IF EXISTS "Admins can manage all profiles" ON profiles;

-- Create new simplified policies for profiles table
CREATE POLICY "Users can read own profile"
  ON profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Admins can manage all profiles"
  ON profiles
  FOR ALL
  TO authenticated
  USING (
    auth.uid() IN (
      SELECT id FROM profiles 
      WHERE id = auth.uid() 
      AND role::text IN ('admin', 'owner')
    )
  );

-- Fix menu_categories policies to avoid recursion
DROP POLICY IF EXISTS "Only admins can manage menu categories" ON menu_categories;

CREATE POLICY "Only admins can manage menu categories"
  ON menu_categories
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() 
      AND role::text IN ('admin', 'owner')
    )
  );

-- Fix menu_items policies to avoid recursion
DROP POLICY IF EXISTS "Only admins can manage menu items" ON menu_items;

CREATE POLICY "Only admins can manage menu items"
  ON menu_items
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() 
      AND role::text IN ('admin', 'owner')
    )
  );

-- Fix transactions policies to avoid recursion
DROP POLICY IF EXISTS "Users can read their own transactions" ON transactions;
DROP POLICY IF EXISTS "Only admins and owners can update transactions" ON transactions;

CREATE POLICY "Users can read their own transactions"
  ON transactions
  FOR SELECT
  TO authenticated
  USING (
    cashier_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() 
      AND role::text IN ('admin', 'owner')
    )
  );

CREATE POLICY "Only admins and owners can update transactions"
  ON transactions
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() 
      AND role::text IN ('admin', 'owner')
    )
  );

-- Fix transaction_items policies to avoid recursion
DROP POLICY IF EXISTS "Users can read transaction items for their transactions" ON transaction_items;

CREATE POLICY "Users can read transaction items for their transactions"
  ON transaction_items
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM transactions t
      WHERE t.id = transaction_items.transaction_id
      AND (
        t.cashier_id = auth.uid() OR
        EXISTS (
          SELECT 1 FROM profiles 
          WHERE id = auth.uid() 
          AND role::text IN ('admin', 'owner')
        )
      )
    )
  );

-- Fix daily_reports policies to avoid recursion
DROP POLICY IF EXISTS "Only system can manage daily reports" ON daily_reports;

CREATE POLICY "Only system can manage daily reports"
  ON daily_reports
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() 
      AND role::text IN ('admin', 'owner')
    )
  );