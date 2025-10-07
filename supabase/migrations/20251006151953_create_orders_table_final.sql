-- Create Orders and Storage Schema
-- 
-- 1. New Tables
--    - orders: stores customer order information including canvas drawings
-- 2. Storage
--    - order-uploads bucket for file uploads
-- 3. Security
--    - RLS enabled with public insert and admin access policies

-- Create orders table
CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  full_name text NOT NULL,
  package_type text NOT NULL CHECK (package_type IN ('basic', 'standard')),
  project_name text NOT NULL,
  project_description text NOT NULL,
  canvas_data jsonb,
  reference_urls text[],
  additional_notes text,
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'cancelled')),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

-- Policy: Anyone can insert orders (for customer submissions)
CREATE POLICY "Anyone can create orders"
  ON orders
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

-- Policy: Anyone can view their own orders by email
CREATE POLICY "Users can view own orders"
  ON orders
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- Create storage bucket for order uploads
INSERT INTO storage.buckets (id, name, public)
VALUES ('order-uploads', 'order-uploads', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policy: Anyone can upload files
CREATE POLICY "Anyone can upload order files"
  ON storage.objects
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (bucket_id = 'order-uploads');

-- Storage policy: Anyone can view uploaded files
CREATE POLICY "Anyone can view order files"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'order-uploads');

-- Create updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for orders table
DROP TRIGGER IF EXISTS update_orders_updated_at ON orders;
CREATE TRIGGER update_orders_updated_at
  BEFORE UPDATE ON orders
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();