/*
  # Fix Menu Items RLS Policies

  1. Security Updates
    - Add INSERT policy for admin and owner roles to create menu items
    - Add UPDATE policy for admin and owner roles to modify menu items
    - Add DELETE policy for admin and owner roles to remove menu items
    - Keep existing SELECT policy for all authenticated users

  2. Policy Details
    - Only users with 'admin' or 'owner' roles can create, update, or delete menu items
    - All authenticated users can read menu items (for POS functionality)
    - Policies check user role from profiles table
*/

-- Drop existing policies if they exist to avoid conflicts
DROP POLICY IF EXISTS "Admin and owner can insert menu items" ON menu_items;
DROP POLICY IF EXISTS "Admin and owner can update menu items" ON menu_items;
DROP POLICY IF EXISTS "Admin and owner can delete menu items" ON menu_items;

-- Create INSERT policy for admin and owner roles
CREATE POLICY "Admin and owner can insert menu items"
  ON menu_items
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT role::text FROM public.profiles WHERE id = auth.uid()) IN ('admin', 'owner')
  );

-- Create UPDATE policy for admin and owner roles
CREATE POLICY "Admin and owner can update menu items"
  ON menu_items
  FOR UPDATE
  TO authenticated
  USING (
    (SELECT role::text FROM public.profiles WHERE id = auth.uid()) IN ('admin', 'owner')
  )
  WITH CHECK (
    (SELECT role::text FROM public.profiles WHERE id = auth.uid()) IN ('admin', 'owner')
  );

-- Create DELETE policy for admin and owner roles
CREATE POLICY "Admin and owner can delete menu items"
  ON menu_items
  FOR DELETE
  TO authenticated
  USING (
    (SELECT role::text FROM public.profiles WHERE id = auth.uid()) IN ('admin', 'owner')
  );