/*
  # Fix Reports Access for All Users

  1. Security Changes
    - Update transactions RLS policy to allow all authenticated users to read
    - Update transaction_items RLS policy to allow all authenticated users to read
    - Keep insert policies restricted to transaction creators
  
  2. Purpose
    - Allow Reports page to show data from all cashiers
    - Maintain security for creating transactions
    - Enable proper analytics and reporting
*/

-- Drop existing restrictive policies
DROP POLICY IF EXISTS "Users can read own transactions" ON transactions;
DROP POLICY IF EXISTS "Users can read own transaction items" ON transaction_items;

-- Create new policies that allow all authenticated users to read transactions for reporting
CREATE POLICY "Authenticated users can read all transactions for reports"
  ON transactions
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can read all transaction items for reports"
  ON transaction_items
  FOR SELECT
  TO authenticated
  USING (true);

-- Keep existing insert policies (users can only create their own transactions)
-- These should already exist, but let's make sure they're correct
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'transactions' 
    AND policyname = 'Authenticated users can create transactions'
  ) THEN
    CREATE POLICY "Authenticated users can create transactions"
      ON transactions
      FOR INSERT
      TO authenticated
      WITH CHECK (cashier_id = auth.uid());
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'transaction_items' 
    AND policyname = 'Authenticated users can create transaction items'
  ) THEN
    CREATE POLICY "Authenticated users can create transaction items"
      ON transaction_items
      FOR INSERT
      TO authenticated
      WITH CHECK (
        transaction_id IN (
          SELECT id FROM transactions WHERE cashier_id = auth.uid()
        )
      );
  END IF;
END $$;