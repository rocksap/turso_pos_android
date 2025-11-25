/*
  # Fix Daily Reports Trigger Permissions

  1. Security Updates
    - Drop existing restrictive policies on daily_reports table
    - Add comprehensive policies that allow trigger functions to work
    - Ensure authenticated users can read daily reports
    - Allow service role full access for trigger operations

  2. Trigger Function Updates
    - Ensure trigger functions run with proper security context
    - Add SECURITY DEFINER to allow bypassing RLS in triggers
*/

-- Drop existing policies that might be too restrictive
DROP POLICY IF EXISTS "Authenticated users can read daily reports" ON daily_reports;
DROP POLICY IF EXISTS "Service role can manage daily reports" ON daily_reports;
DROP POLICY IF EXISTS "Allow authenticated users to insert daily reports" ON daily_reports;
DROP POLICY IF EXISTS "Allow authenticated users to update daily reports" ON daily_reports;

-- Create comprehensive policies for daily_reports
CREATE POLICY "Enable read access for authenticated users"
  ON daily_reports
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Enable insert for service role and triggers"
  ON daily_reports
  FOR INSERT
  TO authenticated, service_role
  WITH CHECK (true);

CREATE POLICY "Enable update for service role and triggers"
  ON daily_reports
  FOR UPDATE
  TO authenticated, service_role
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Enable delete for service role"
  ON daily_reports
  FOR DELETE
  TO service_role
  USING (true);

-- Recreate the trigger function with SECURITY DEFINER to bypass RLS
CREATE OR REPLACE FUNCTION update_daily_report()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql AS $$
BEGIN
  -- Insert or update daily report for the transaction date
  INSERT INTO daily_reports (
    date,
    total_sales,
    total_transactions,
    total_items_sold
  )
  VALUES (
    DATE(NEW.created_at),
    NEW.total,
    1,
    (SELECT COALESCE(SUM(quantity), 0) FROM transaction_items WHERE transaction_id = NEW.id)
  )
  ON CONFLICT (date)
  DO UPDATE SET
    total_sales = daily_reports.total_sales + NEW.total,
    total_transactions = daily_reports.total_transactions + 1,
    total_items_sold = daily_reports.total_items_sold + (
      SELECT COALESCE(SUM(quantity), 0) FROM transaction_items WHERE transaction_id = NEW.id
    ),
    updated_at = now();

  RETURN NEW;
END;
$$;

-- Recreate the stock update trigger function with SECURITY DEFINER
CREATE OR REPLACE FUNCTION update_stock_after_transaction()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql AS $$
BEGIN
  -- Update stock for the menu item
  UPDATE menu_items 
  SET 
    stock = stock - NEW.quantity,
    updated_at = now()
  WHERE id = NEW.menu_item_id;
  
  RETURN NEW;
END;
$$;

-- Utility: Reset data (truncate operational tables and clear profiles except caller)
CREATE OR REPLACE FUNCTION reset_data(preserve_user uuid)
RETURNS void
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql AS $$
BEGIN
  -- Truncate dependent tables first
  TRUNCATE TABLE transaction_items RESTART IDENTITY;
  TRUNCATE TABLE transactions RESTART IDENTITY;
  TRUNCATE TABLE daily_reports RESTART IDENTITY;

  -- Business master data
  TRUNCATE TABLE menu_items RESTART IDENTITY;
  TRUNCATE TABLE menu_categories RESTART IDENTITY;
  TRUNCATE TABLE system_settings RESTART IDENTITY;

  -- Clear profiles except the preserved user
  DELETE FROM profiles WHERE id <> preserve_user;
END;
$$;

-- Utility: Seed base data
CREATE OR REPLACE FUNCTION seed_base_data(default_tax_rate numeric)
RETURNS void
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql AS $$
BEGIN
  -- System settings
  INSERT INTO system_settings (setting_key, setting_value, description) VALUES
    ('default_tax_rate', default_tax_rate::text, 'Default tax rate for new menu items (as decimal, e.g., 0.10 for 10%)'),
    ('company_name', 'Coffee Shop POS', 'Company name displayed on receipts'),
    ('company_address', 'Jl. Contoh No. 123', 'Company address for receipts'),
    ('company_phone', '021-12345678', 'Company phone number'),
    ('receipt_footer', 'Thank You! Please Come Again', 'Footer message on receipts')
  ON CONFLICT (setting_key) DO NOTHING;

  -- Categories
  INSERT INTO menu_categories (name, description) VALUES
    ('Coffee', 'Hot and cold coffee beverages'),
    ('Non-Coffee', 'Tea, juice, and other beverages'),
    ('Food', 'Pastries, sandwiches, and snacks'),
    ('Add-ons', 'Extra shots, milk alternatives, and toppings')
  ON CONFLICT DO NOTHING;

  -- Items (ensure enum labels exist)
  PERFORM ensure_menu_category_labels();

  INSERT INTO menu_items (name, category, price, cost, stock, description) VALUES
    ('Americano', 'coffee', 25000, 8000, 100, 'Bold espresso with hot water'),
    ('Cappuccino', 'coffee', 30000, 10000, 80, 'Espresso with steamed milk and foam'),
    ('Latte', 'coffee', 32000, 11000, 75, 'Espresso with steamed milk'),
    ('Espresso', 'coffee', 20000, 6000, 120, 'Pure espresso shot'),
    ('Mocha', 'coffee', 35000, 12000, 60, 'Espresso with chocolate and steamed milk'),
    ('Cold Brew', 'coffee', 28000, 9000, 50, 'Smooth cold-brewed coffee'),

    ('Green Tea Latte', 'non_coffee', 28000, 9000, 40, 'Matcha latte with steamed milk'),
    ('Chai Latte', 'non_coffee', 30000, 10000, 35, 'Spiced tea with steamed milk'),
    ('Hot Chocolate', 'non_coffee', 25000, 8000, 45, 'Rich chocolate drink'),
    ('Orange Juice', 'non_coffee', 20000, 7000, 30, 'Fresh orange juice'),

    ('Croissant', 'food', 15000, 5000, 20, 'Buttery French pastry'),
    ('Brownies', 'food', 18000, 6000, 25, 'Fudgy chocolate brownies'),
    ('Sandwich', 'food', 35000, 15000, 15, 'Grilled chicken sandwich'),
    ('Muffin', 'food', 12000, 4000, 30, 'Blueberry muffin'),

    ('Extra Shot', 'add_ons', 5000, 1500, 200, 'Additional espresso shot'),
    ('Oat Milk', 'add_ons', 8000, 3000, 50, 'Plant-based milk alternative'),
    ('Almond Milk', 'add_ons', 7000, 2500, 45, 'Nutty milk alternative'),
    ('Whipped Cream', 'add_ons', 3000, 1000, 60, 'Fresh whipped cream topping')
  ON CONFLICT DO NOTHING;
END;
$$;

-- Utility: Ensure the enum used by menu_items.category has all labels
CREATE OR REPLACE FUNCTION ensure_menu_category_labels()
RETURNS void
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql AS $$
DECLARE
  enum_oid oid;
  enum_typename text;
BEGIN
  SELECT t.oid, t.typname INTO enum_oid, enum_typename
  FROM pg_attribute a
  JOIN pg_type t ON a.atttypid = t.oid
  WHERE a.attrelid = 'public.menu_items'::regclass AND a.attname = 'category';

  IF enum_oid IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM pg_enum e WHERE e.enumtypid = enum_oid AND e.enumlabel = 'coffee') THEN
      EXECUTE format('ALTER TYPE %I ADD VALUE ''coffee''', enum_typename);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_enum e WHERE e.enumtypid = enum_oid AND e.enumlabel = 'non_coffee') THEN
      EXECUTE format('ALTER TYPE %I ADD VALUE ''non_coffee''', enum_typename);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_enum e WHERE e.enumtypid = enum_oid AND e.enumlabel = 'food') THEN
      EXECUTE format('ALTER TYPE %I ADD VALUE ''food''', enum_typename);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_enum e WHERE e.enumtypid = enum_oid AND e.enumlabel = 'add_ons') THEN
      EXECUTE format('ALTER TYPE %I ADD VALUE ''add_ons''', enum_typename);
    END IF;
  END IF;
END;
$$;