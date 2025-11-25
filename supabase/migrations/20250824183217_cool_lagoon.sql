/*
  # Coffee Shop POS Database Schema

  1. New Tables
    - `profiles` - User profiles with roles (admin, cashier, owner)
    - `menu_categories` - Categories for menu organization
    - `menu_items` - Coffee shop menu with pricing and stock
    - `transactions` - Sales transactions
    - `transaction_items` - Individual items in each transaction
    - `daily_reports` - Aggregated daily sales data

  2. Security
    - Enable RLS on all tables
    - Add policies for role-based access control
    - Secure data based on user authentication and roles

  3. Initial Data
    - Sample menu categories and items
    - Default admin user setup
*/

-- Create enum types
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
    CREATE TYPE user_role AS ENUM ('admin', 'cashier', 'owner');
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum e WHERE e.enumtypid = 'user_role'::regtype AND e.enumlabel = 'admin'
  ) THEN
    ALTER TYPE user_role ADD VALUE 'admin';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum e WHERE e.enumtypid = 'user_role'::regtype AND e.enumlabel = 'cashier'
  ) THEN
    ALTER TYPE user_role ADD VALUE 'cashier';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum e WHERE e.enumtypid = 'user_role'::regtype AND e.enumlabel = 'owner'
  ) THEN
    ALTER TYPE user_role ADD VALUE 'owner';
  END IF;
END $$;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'payment_method') THEN
    CREATE TYPE payment_method AS ENUM ('cash', 'qris', 'e_wallet');
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum e WHERE e.enumtypid = 'payment_method'::regtype AND e.enumlabel = 'cash'
  ) THEN
    ALTER TYPE payment_method ADD VALUE 'cash';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum e WHERE e.enumtypid = 'payment_method'::regtype AND e.enumlabel = 'qris'
  ) THEN
    ALTER TYPE payment_method ADD VALUE 'qris';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum e WHERE e.enumtypid = 'payment_method'::regtype AND e.enumlabel = 'e_wallet'
  ) THEN
    ALTER TYPE payment_method ADD VALUE 'e_wallet';
  END IF;
END $$;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'menu_category') THEN
    CREATE TYPE menu_category AS ENUM ('coffee', 'non_coffee', 'food', 'add_ons');
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum e WHERE e.enumtypid = 'menu_category'::regtype AND e.enumlabel = 'coffee'
  ) THEN
    ALTER TYPE menu_category ADD VALUE 'coffee';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum e WHERE e.enumtypid = 'menu_category'::regtype AND e.enumlabel = 'non_coffee'
  ) THEN
    ALTER TYPE menu_category ADD VALUE 'non_coffee';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum e WHERE e.enumtypid = 'menu_category'::regtype AND e.enumlabel = 'food'
  ) THEN
    ALTER TYPE menu_category ADD VALUE 'food';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum e WHERE e.enumtypid = 'menu_category'::regtype AND e.enumlabel = 'add_ons'
  ) THEN
    ALTER TYPE menu_category ADD VALUE 'add_ons';
  END IF;
END $$;

-- Profiles table (extends auth.users)
CREATE TABLE IF NOT EXISTS profiles (
  id uuid REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  name text NOT NULL,
  role user_role NOT NULL DEFAULT 'cashier',
  email text UNIQUE NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Menu categories table
CREATE TABLE IF NOT EXISTS menu_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  created_at timestamptz DEFAULT now()
);

-- Menu items table
CREATE TABLE IF NOT EXISTS menu_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category menu_category NOT NULL,
  price decimal(10,2) NOT NULL,
  cost decimal(10,2) DEFAULT 0,
  stock integer NOT NULL DEFAULT 0,
  min_stock integer DEFAULT 5,
  description text,
  image_url text,
  is_available boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Transactions table
CREATE TABLE IF NOT EXISTS transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_number text UNIQUE NOT NULL,
  subtotal decimal(10,2) NOT NULL,
  tax_amount decimal(10,2) NOT NULL DEFAULT 0,
  total decimal(10,2) NOT NULL,
  payment_method payment_method NOT NULL,
  cashier_id uuid REFERENCES profiles(id),
  customer_name text,
  notes text,
  created_at timestamptz DEFAULT now()
);

-- Transaction items table
CREATE TABLE IF NOT EXISTS transaction_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id uuid REFERENCES transactions(id) ON DELETE CASCADE,
  menu_item_id uuid REFERENCES menu_items(id),
  quantity integer NOT NULL,
  unit_price decimal(10,2) NOT NULL,
  subtotal decimal(10,2) NOT NULL,
  notes text
);

-- Daily reports table
CREATE TABLE IF NOT EXISTS daily_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  date date UNIQUE NOT NULL,
  total_sales decimal(10,2) DEFAULT 0,
  total_transactions integer DEFAULT 0,
  total_items_sold integer DEFAULT 0,
  best_selling_item_id uuid REFERENCES menu_items(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE transaction_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_reports ENABLE ROW LEVEL SECURITY;

-- Policies for profiles
DROP POLICY IF EXISTS "Users can read own profile" ON profiles;
CREATE POLICY "Users can read own profile"
  ON profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Admins can manage all profiles" ON profiles;
CREATE POLICY "Admins can manage all profiles"
  ON profiles FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() 
      AND role::text IN ('admin', 'owner')
    )
  );

-- Policies for menu_categories
DROP POLICY IF EXISTS "Anyone can read menu categories" ON menu_categories;
CREATE POLICY "Anyone can read menu categories"
  ON menu_categories FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Only admins can manage menu categories" ON menu_categories;
CREATE POLICY "Only admins can manage menu categories"
  ON menu_categories FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() 
      AND role::text IN ('admin', 'owner')
    )
  );

-- Policies for menu_items
DROP POLICY IF EXISTS "Anyone can read menu items" ON menu_items;
CREATE POLICY "Anyone can read menu items"
  ON menu_items FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Only admins can manage menu items" ON menu_items;
CREATE POLICY "Only admins can manage menu items"
  ON menu_items FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() 
      AND role::text IN ('admin', 'owner')
    )
  );

-- Policies for transactions
DROP POLICY IF EXISTS "Users can read their own transactions" ON transactions;
CREATE POLICY "Users can read their own transactions"
  ON transactions FOR SELECT
  TO authenticated
  USING (
    cashier_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() 
      AND role::text IN ('admin', 'owner')
    )
  );

DROP POLICY IF EXISTS "Authenticated users can create transactions" ON transactions;
CREATE POLICY "Authenticated users can create transactions"
  ON transactions FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Only admins and owners can update transactions" ON transactions;
CREATE POLICY "Only admins and owners can update transactions"
  ON transactions FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() 
      AND role::text IN ('admin', 'owner')
    )
  );

-- Policies for transaction_items
DROP POLICY IF EXISTS "Users can read transaction items for their transactions" ON transaction_items;
CREATE POLICY "Users can read transaction items for their transactions"
  ON transaction_items FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM transactions t
       WHERE t.id = transaction_id 
       AND (t.cashier_id = auth.uid() OR
            EXISTS (
              SELECT 1 FROM profiles 
              WHERE id = auth.uid() 
              AND role::text IN ('admin', 'owner')
            ))
     )
   );

DROP POLICY IF EXISTS "Authenticated users can create transaction items" ON transaction_items;
CREATE POLICY "Authenticated users can create transaction items"
  ON transaction_items FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL);

-- Policies for daily_reports
DROP POLICY IF EXISTS "Authenticated users can read daily reports" ON daily_reports;
CREATE POLICY "Authenticated users can read daily reports"
  ON daily_reports FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Only system can manage daily reports" ON daily_reports;
CREATE POLICY "Only system can manage daily reports"
  ON daily_reports FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles 
      WHERE id = auth.uid() 
      AND role::text IN ('admin', 'owner')
    )
  );

-- Insert sample data
INSERT INTO menu_categories (name, description) VALUES
  ('Coffee', 'Hot and cold coffee beverages'),
  ('Non-Coffee', 'Tea, juice, and other beverages'),
  ('Food', 'Pastries, sandwiches, and snacks'),
  ('Add-ons', 'Extra shots, milk alternatives, and toppings');

-- Insert sample menu items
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
  ('Whipped Cream', 'add_ons', 3000, 1000, 60, 'Fresh whipped cream topping');

-- Create function to generate transaction number
CREATE OR REPLACE FUNCTION generate_transaction_number()
RETURNS text AS $$
DECLARE
  new_number text;
  date_part text;
  sequence_part text;
BEGIN
  date_part := to_char(now(), 'YYYYMMDD');
  
  SELECT LPAD((COUNT(*) + 1)::text, 4, '0')
  INTO sequence_part
  FROM transactions
  WHERE DATE(created_at) = CURRENT_DATE;
  
  new_number := 'TRX-' || date_part || '-' || sequence_part;
  
  RETURN new_number;
END;
$$ LANGUAGE plpgsql;

-- Create function to update stock after transaction
CREATE OR REPLACE FUNCTION update_stock_after_transaction()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE menu_items 
  SET stock = stock - NEW.quantity,
      updated_at = now()
  WHERE id = NEW.menu_item_id;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for stock updates
CREATE TRIGGER update_stock_trigger
  AFTER INSERT ON transaction_items
  FOR EACH ROW
  EXECUTE FUNCTION update_stock_after_transaction();

-- Create function to update daily reports
CREATE OR REPLACE FUNCTION update_daily_report()
RETURNS TRIGGER AS $$
DECLARE
  report_date date;
  best_item_id uuid;
BEGIN
  report_date := DATE(NEW.created_at);
  
  -- Get best selling item for the day
  SELECT ti.menu_item_id INTO best_item_id
  FROM transaction_items ti
  JOIN transactions t ON ti.transaction_id = t.id
  WHERE DATE(t.created_at) = report_date
  GROUP BY ti.menu_item_id
  ORDER BY SUM(ti.quantity) DESC
  LIMIT 1;
  
  -- Insert or update daily report
  INSERT INTO daily_reports (date, total_sales, total_transactions, total_items_sold, best_selling_item_id)
  VALUES (
    report_date,
    NEW.total,
    1,
    (SELECT SUM(quantity) FROM transaction_items WHERE transaction_id = NEW.id),
    best_item_id
  )
  ON CONFLICT (date) DO UPDATE SET
    total_sales = daily_reports.total_sales + NEW.total,
    total_transactions = daily_reports.total_transactions + 1,
    total_items_sold = daily_reports.total_items_sold + (SELECT SUM(quantity) FROM transaction_items WHERE transaction_id = NEW.id),
    best_selling_item_id = best_item_id,
    updated_at = now();
    
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for daily reports
CREATE TRIGGER update_daily_report_trigger
  AFTER INSERT ON transactions
  FOR EACH ROW
  EXECUTE FUNCTION update_daily_report();

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(created_at);
CREATE INDEX IF NOT EXISTS idx_transactions_cashier ON transactions(cashier_id);
CREATE INDEX IF NOT EXISTS idx_transaction_items_transaction ON transaction_items(transaction_id);
CREATE INDEX IF NOT EXISTS idx_transaction_items_menu_item ON transaction_items(menu_item_id);
CREATE INDEX IF NOT EXISTS idx_menu_items_category ON menu_items(category);
CREATE INDEX IF NOT EXISTS idx_daily_reports_date ON daily_reports(date);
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
END $$;