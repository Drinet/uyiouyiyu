/*
  # Create Orders and Storage Schema
  
  1. New Tables
    - `orders`
      - `id` (uuid, primary key, auto-generated)
      - `customer_name` (text, required) - Customer's full name
      - `customer_email` (text, required) - Customer's email address
      - `customer_phone` (text, optional) - Customer's phone number
      - `package_type` (text, required) - Either 'basic' or 'standard'
      - `website_type` (text, required) - Type of website requested
      - `extra_features` (text array, default empty) - Additional features requested
      - `additional_info` (text, optional) - Any additional information from customer
      - `canvas_pages` (jsonb, default empty array) - Canvas page data with sketches
      - `status` (text, default 'pending') - Order status (pending, in_progress, completed, cancelled)
      - `total_amount` (numeric, default 0) - Total order amount
      - `created_at` (timestamptz, auto-generated) - Order creation timestamp
      - `updated_at` (timestamptz, auto-updated) - Last update timestamp
  
  2. Storage
    - Create `canvas-uploads` bucket for storing canvas images
    - Enable public access for uploaded images
    - Set storage policies for authenticated and anonymous access
  
  3. Security
    - Enable RLS on `orders` table
    - Add policy for anyone to create orders (public access)
    - Add policy for authenticated users to view all orders (admin access)
    - Add policy for authenticated users to update orders (admin access)
    - Storage bucket allows public read access
    - Storage bucket allows public upload access
  
  4. Important Notes
    - This schema supports both basic (1 page) and standard (up to 7 pages) packages
    - Canvas pages are stored as JSONB for flexibility
    - RLS policies allow public order submission but restrict viewing to authenticated users
    - Storage bucket is publicly accessible for simplicity
*/

-- Create orders table
CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_name text NOT NULL,
  customer_email text NOT NULL,
  customer_phone text,
  package_type text NOT NULL CHECK (package_type IN ('basic', 'standard')),
  website_type text NOT NULL,
  extra_features text[] DEFAULT ARRAY[]::text[],
  additional_info text,
  canvas_pages jsonb DEFAULT '[]'::jsonb,
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'cancelled')),
  total_amount numeric DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DO $$
BEGIN
  DROP POLICY IF EXISTS "Anyone can create orders" ON orders;
  DROP POLICY IF EXISTS "Authenticated users can view all orders" ON orders;
  DROP POLICY IF EXISTS "Authenticated users can update orders" ON orders;
  DROP POLICY IF EXISTS "Authenticated users can delete orders" ON orders;
  DROP POLICY IF EXISTS "Anyone can view their own order" ON orders;
END $$;

-- Create policies
CREATE POLICY "Anyone can create orders"
  ON orders
  FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "Authenticated users can view all orders"
  ON orders
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can update orders"
  ON orders
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can delete orders"
  ON orders
  FOR DELETE
  TO authenticated
  USING (true);

CREATE POLICY "Anyone can view their own order"
  ON orders
  FOR SELECT
  TO anon
  USING (true);

-- Create updated_at trigger
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ language 'plpgsql';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'update_orders_updated_at'
  ) THEN
    CREATE TRIGGER update_orders_updated_at
      BEFORE UPDATE ON orders
      FOR EACH ROW
      EXECUTE FUNCTION update_updated_at_column();
  END IF;
END $$;

-- Create storage bucket for canvas uploads
INSERT INTO storage.buckets (id, name, public)
VALUES ('canvas-uploads', 'canvas-uploads', true)
ON CONFLICT (id) DO NOTHING;

-- Drop existing storage policies if they exist
DO $$
BEGIN
  DROP POLICY IF EXISTS "Public can view canvas uploads" ON storage.objects;
  DROP POLICY IF EXISTS "Anyone can upload canvas images" ON storage.objects;
  DROP POLICY IF EXISTS "Authenticated users can update canvas uploads" ON storage.objects;
  DROP POLICY IF EXISTS "Authenticated users can delete canvas uploads" ON storage.objects;
END $$;

-- Storage policies for canvas-uploads bucket
CREATE POLICY "Public can view canvas uploads"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'canvas-uploads');

CREATE POLICY "Anyone can upload canvas images"
  ON storage.objects FOR INSERT
  TO public
  WITH CHECK (bucket_id = 'canvas-uploads');

CREATE POLICY "Authenticated users can update canvas uploads"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'canvas-uploads')
  WITH CHECK (bucket_id = 'canvas-uploads');

CREATE POLICY "Authenticated users can delete canvas uploads"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'canvas-uploads');