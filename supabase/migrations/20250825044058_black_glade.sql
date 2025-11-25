/*
  # Add System Settings Table

  1. New Tables
    - `system_settings`
      - `id` (uuid, primary key)
      - `setting_key` (text, unique)
      - `setting_value` (text)
      - `description` (text, optional)
      - `created_at` (timestamp)
      - `updated_at` (timestamp)

  2. Security
    - Enable RLS on `system_settings` table
    - Add policy for owner-only access to system settings
    - Add policy for all users to read basic settings

  3. Initial Data
    - Default tax rate setting
    - Company information settings
*/

CREATE TABLE IF NOT EXISTS system_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  setting_key text UNIQUE NOT NULL,
  setting_value text NOT NULL,
  description text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE system_settings ENABLE ROW LEVEL SECURITY;

-- Owner can manage all system settings
DROP POLICY IF EXISTS "Owner can manage system settings" ON system_settings;
CREATE POLICY "Owner can manage system settings"
  ON system_settings
  FOR ALL
  TO authenticated
  USING (
    (SELECT role FROM profiles WHERE id = auth.uid()) = 'owner'
  )
  WITH CHECK (
    (SELECT role FROM profiles WHERE id = auth.uid()) = 'owner'
  );

-- All authenticated users can read system settings
DROP POLICY IF EXISTS "All users can read system settings" ON system_settings;
CREATE POLICY "All users can read system settings"
  ON system_settings
  FOR SELECT
  TO authenticated
  USING (true);

-- Service role can manage all
DROP POLICY IF EXISTS "Service role can manage system settings" ON system_settings;
CREATE POLICY "Service role can manage system settings"
  ON system_settings
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Insert default settings
INSERT INTO system_settings (setting_key, setting_value, description) VALUES
  ('default_tax_rate', '0.10', 'Default tax rate for new menu items (as decimal, e.g., 0.10 for 10%)'),
  ('company_name', 'Coffee Shop POS', 'Company name displayed on receipts'),
  ('company_address', 'Jl. Contoh No. 123', 'Company address for receipts'),
  ('company_phone', '021-12345678', 'Company phone number'),
  ('receipt_footer', 'Thank You! Please Come Again', 'Footer message on receipts')
ON CONFLICT (setting_key) DO NOTHING;