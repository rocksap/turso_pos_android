CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'payment_method') THEN
    CREATE TYPE payment_method AS ENUM ('cash', 'qris', 'e_wallet');
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'menu_category') THEN
    CREATE TYPE menu_category AS ENUM ('coffee', 'non_coffee', 'food', 'add_ons');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY,
  name text NOT NULL,
  role text NOT NULL CHECK (role IN ('admin','cashier','owner')),
  email text UNIQUE NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS system_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  setting_key text UNIQUE NOT NULL,
  setting_value text NOT NULL,
  description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS menu_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS menu_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category menu_category NOT NULL,
  price numeric NOT NULL,
  cost numeric NOT NULL DEFAULT 0,
  stock integer NOT NULL DEFAULT 0,
  min_stock integer NOT NULL DEFAULT 0,
  tax_rate numeric,
  description text,
  image_url text,
  is_available boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_number text UNIQUE NOT NULL,
  subtotal numeric NOT NULL,
  tax_amount numeric NOT NULL DEFAULT 0,
  total numeric NOT NULL,
  payment_method payment_method NOT NULL,
  cashier_id uuid NOT NULL,
  customer_name text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS transaction_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id uuid NOT NULL,
  menu_item_id uuid NOT NULL,
  quantity integer NOT NULL,
  unit_price numeric NOT NULL,
  subtotal numeric NOT NULL,
  notes text
);

CREATE TABLE IF NOT EXISTS daily_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  date date UNIQUE NOT NULL,
  total_sales numeric NOT NULL DEFAULT 0,
  total_transactions integer NOT NULL DEFAULT 0,
  total_items_sold integer NOT NULL DEFAULT 0,
  best_selling_item_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE system_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE transaction_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Enable read access for users based on user_id" ON profiles;
CREATE POLICY "Enable read access for users based on user_id"
  ON profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Enable update for users based on user_id" ON profiles;
CREATE POLICY "Enable update for users based on user_id"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Enable all access for service role" ON profiles;
CREATE POLICY "Enable all access for service role"
  ON profiles FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Service role can manage menu categories" ON menu_categories;
CREATE POLICY "Service role can manage menu categories"
  ON menu_categories FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Service role can manage menu items" ON menu_items;
CREATE POLICY "Service role can manage menu items"
  ON menu_items FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Users can read own transactions" ON transactions;
CREATE POLICY "Users can read own transactions"
  ON transactions FOR SELECT
  TO authenticated
  USING (cashier_id = auth.uid());

DROP POLICY IF EXISTS "Authenticated users can create transactions" ON transactions;
CREATE POLICY "Authenticated users can create transactions"
  ON transactions FOR INSERT
  TO authenticated
  WITH CHECK (cashier_id = auth.uid());

DROP POLICY IF EXISTS "Service role can manage transactions" ON transactions;
CREATE POLICY "Service role can manage transactions"
  ON transactions FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Users can read own transaction items" ON transaction_items;
CREATE POLICY "Users can read own transaction items"
  ON transaction_items FOR SELECT
  TO authenticated
  USING (
    transaction_id IN (
      SELECT id FROM transactions WHERE cashier_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Authenticated users can create transaction items" ON transaction_items;
CREATE POLICY "Authenticated users can create transaction items"
  ON transaction_items FOR INSERT
  TO authenticated
  WITH CHECK (
    transaction_id IN (
      SELECT id FROM transactions WHERE cashier_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Enable read access for authenticated users" ON daily_reports;
CREATE POLICY "Enable read access for authenticated users"
  ON daily_reports FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Service role can manage daily reports" ON daily_reports;
CREATE POLICY "Service role can manage daily reports"
  ON daily_reports FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Service role can manage system settings" ON system_settings;
CREATE POLICY "Service role can manage system settings"
  ON system_settings FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

CREATE OR REPLACE FUNCTION update_stock_after_transaction()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql AS $$
BEGIN
  UPDATE menu_items 
  SET 
    stock = stock - NEW.quantity,
    updated_at = now()
  WHERE id = NEW.menu_item_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS update_stock_trigger ON transaction_items;
CREATE TRIGGER update_stock_trigger
  AFTER INSERT ON transaction_items
  FOR EACH ROW
  EXECUTE FUNCTION update_stock_after_transaction();

CREATE OR REPLACE FUNCTION update_daily_report()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql AS $$
BEGIN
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

DROP TRIGGER IF EXISTS update_daily_report_trigger ON transactions;
CREATE TRIGGER update_daily_report_trigger
  AFTER INSERT ON transactions
  FOR EACH ROW
  EXECUTE FUNCTION update_daily_report();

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
END;
$$;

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

CREATE OR REPLACE FUNCTION list_profiles()
RETURNS SETOF profiles
SECURITY DEFINER
SET search_path = public
LANGUAGE sql AS $$
  SELECT * FROM profiles ORDER BY created_at DESC;
$$;

GRANT EXECUTE ON FUNCTION list_profiles() TO authenticated;
GRANT EXECUTE ON FUNCTION list_profiles() TO anon;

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

CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(created_at);
CREATE INDEX IF NOT EXISTS idx_transactions_cashier ON transactions(cashier_id);
CREATE INDEX IF NOT EXISTS idx_transaction_items_transaction ON transaction_items(transaction_id);
CREATE INDEX IF NOT EXISTS idx_transaction_items_menu_item ON transaction_items(menu_item_id);
CREATE INDEX IF NOT EXISTS idx_menu_items_category ON menu_items(category);
CREATE INDEX IF NOT EXISTS idx_daily_reports_date ON daily_reports(date);

-- Seed default settings
INSERT INTO system_settings (setting_key, setting_value, description) VALUES
  ('default_tax_rate', '10', 'Default tax rate for new menu items (percent)'),
  ('company_name', 'Kickstart Brew', 'Company name displayed on receipts'),
  ('company_address', 'Jl. Contoh No. 123, Jakarta', 'Company address for receipts'),
  ('company_phone', '021-12345678', 'Company phone number'),
  ('receipt_footer', 'Thank You! Please Come Again', 'Footer message on receipts')
ON CONFLICT (setting_key) DO NOTHING;

-- Seed default menu categories
INSERT INTO menu_categories (name, description) VALUES
  ('Coffee', 'Hot and cold coffee beverages'),
  ('Non-Coffee', 'Tea, juice, and other beverages'),
  ('Food', 'Pastries, sandwiches, and snacks'),
  ('Add-ons', 'Extra shots, milk alternatives, and toppings')
ON CONFLICT DO NOTHING;

-- Ensure enum labels exist (for menu_items.category)
DO $$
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

-- Seed default menu items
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
