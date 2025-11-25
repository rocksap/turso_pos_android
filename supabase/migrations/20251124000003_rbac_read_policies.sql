-- Allow authenticated users to read menu categories
DROP POLICY IF EXISTS "Authenticated users can read menu categories" ON public.menu_categories;
CREATE POLICY "Authenticated users can read menu categories"
  ON public.menu_categories FOR SELECT
  TO authenticated
  USING (true);

-- Allow authenticated users to read available menu items
DROP POLICY IF EXISTS "Authenticated users can read available menu items" ON public.menu_items;
CREATE POLICY "Authenticated users can read available menu items"
  ON public.menu_items FOR SELECT
  TO authenticated
  USING (is_available = true);

DROP POLICY IF EXISTS "Owners and admins can read all menu items" ON public.menu_items;
CREATE POLICY "Owners and admins can read all menu items"
  ON public.menu_items FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role IN ('owner','admin')
    )
  );

-- Allow owners and admins to update menu items
DROP POLICY IF EXISTS "Owners and admins can update menu items" ON public.menu_items;
CREATE POLICY "Owners and admins can update menu items"
  ON public.menu_items FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role IN ('owner','admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role IN ('owner','admin')
    )
  );

-- Allow owners and admins to read all transactions
DROP POLICY IF EXISTS "Owners can read all transactions" ON public.transactions;
DROP POLICY IF EXISTS "Owners and admins can read all transactions" ON public.transactions;
CREATE POLICY "Owners and admins can read all transactions"
  ON public.transactions FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role IN ('owner','admin')
    )
  );

-- Allow owners and admins to read all transaction items
DROP POLICY IF EXISTS "Owners can read all transaction items" ON public.transaction_items;
DROP POLICY IF EXISTS "Owners and admins can read all transaction items" ON public.transaction_items;
CREATE POLICY "Owners and admins can read all transaction items"
  ON public.transaction_items FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role IN ('owner','admin')
    )
  );

-- Allow owners and admins to read system settings
DROP POLICY IF EXISTS "Owners and admins can read system settings" ON public.system_settings;
CREATE POLICY "Owners and admins can read system settings"
  ON public.system_settings FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role IN ('owner','admin')
    )
  );
