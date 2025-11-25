/*
  # Add tax_rate column to menu_items table

  1. Schema Changes
    - Add `tax_rate` column to `menu_items` table
    - Set default value to 0.10 (10%)
    - Allow null values for backward compatibility

  2. Data Migration
    - Update existing items with default tax rate from system settings
*/

-- Add tax_rate column to menu_items table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'menu_items' AND column_name = 'tax_rate'
  ) THEN
    ALTER TABLE menu_items ADD COLUMN tax_rate numeric(5,4) DEFAULT 0.10;
  END IF;
END $$;

-- Update existing menu items with default tax rate if they don't have one
UPDATE menu_items 
SET tax_rate = 0.10 
WHERE tax_rate IS NULL;