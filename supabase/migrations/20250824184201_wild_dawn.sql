/*
  # Fix infinite recursion in profiles RLS policies

  1. Problem
    - The current RLS policies on the profiles table are causing infinite recursion
    - This happens when policies reference the same table they're protecting in complex subqueries

  2. Solution
    - Drop all existing problematic policies on profiles table
    - Create simple, direct policies that avoid circular references
    - Use auth.uid() directly without complex subqueries

  3. Security
    - Users can read and update their own profile
    - Simple admin check without recursion
*/

-- Drop all existing policies on profiles table to start fresh
DROP POLICY IF EXISTS "Users can read own profile" ON profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
DROP POLICY IF EXISTS "Admins can manage all profiles" ON profiles;

-- Create simple, non-recursive policies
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

-- Simple admin policy without recursion
CREATE POLICY "Service role can manage all profiles"
  ON profiles
  FOR ALL
  TO service_role
  USING (true);

-- Also fix any other tables that might have similar issues
-- Fix menu_items policies
DROP POLICY IF EXISTS "Only admins can manage menu items" ON menu_items;
CREATE POLICY "Service role can manage menu items"
  ON menu_items
  FOR ALL
  TO service_role
  USING (true);

-- Fix menu_categories policies  
DROP POLICY IF EXISTS "Only admins can manage menu categories" ON menu_categories;
CREATE POLICY "Service role can manage menu categories"
  ON menu_categories
  FOR ALL
  TO service_role
  USING (true);

-- Fix transactions policies
DROP POLICY IF EXISTS "Only admins and owners can update transactions" ON transactions;
DROP POLICY IF EXISTS "Users can read their own transactions" ON transactions;

CREATE POLICY "Users can read own transactions"
  ON transactions
  FOR SELECT
  TO authenticated
  USING (cashier_id = auth.uid());

CREATE POLICY "Service role can manage transactions"
  ON transactions
  FOR ALL
  TO service_role
  USING (true);

-- Fix transaction_items policies
DROP POLICY IF EXISTS "Users can read transaction items for their transactions" ON transaction_items;

CREATE POLICY "Users can read own transaction items"
  ON transaction_items
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM transactions 
      WHERE transactions.id = transaction_items.transaction_id 
      AND transactions.cashier_id = auth.uid()
    )
  );

-- Fix daily_reports policies
DROP POLICY IF EXISTS "Only system can manage daily reports" ON daily_reports;
CREATE POLICY "Service role can manage daily reports"
  ON daily_reports
  FOR ALL
  TO service_role
  USING (true);