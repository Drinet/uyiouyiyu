-- Create Orders and Canvas Storage Schema
--
-- 1. New Tables
--    - orders: Stores customer orders with canvas data
--
-- 2. Storage
--    - canvas-sketches bucket for uploaded canvas images
--
-- 3. Security
--    - Disable RLS to allow public order submissions
--    - Storage bucket is publicly readable

-- Create orders table
CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_name text NOT NULL,
  customer_email text NOT NULL,
  package_type text NOT NULL CHECK (package_type IN ('basic', 'standard')),
  canvas_data jsonb,
  canvas_image_url text,
  project_description text,
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'cancelled')),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for updated_at
DROP TRIGGER IF EXISTS update_orders_updated_at ON orders;
CREATE TRIGGER update_orders_updated_at
  BEFORE UPDATE ON orders
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Disable RLS for public access
ALTER TABLE orders DISABLE ROW LEVEL SECURITY;

-- Create storage bucket for canvas sketches
INSERT INTO storage.buckets (id, name, public)
VALUES ('canvas-sketches', 'canvas-sketches', true)
ON CONFLICT (id) DO NOTHING;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Public Access" ON storage.objects;
DROP POLICY IF EXISTS "Public Upload" ON storage.objects;

-- Create storage policy for public read access
CREATE POLICY "Public Access"
ON storage.objects FOR SELECT
USING (bucket_id = 'canvas-sketches');

-- Create storage policy for public upload
CREATE POLICY "Public Upload"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'canvas-sketches');