/*
  # Create Orders and Related Tables

  1. New Tables
    - `orders`
      - `id` (uuid, primary key) - Unique order identifier
      - `order_number` (text, unique) - Human-readable order number
      - `package_type` (text) - Package selected (basic/standard)
      - `customer_name` (text) - Customer's full name
      - `customer_email` (text) - Customer's email address
      - `customer_phone` (text) - Customer's phone number
      - `business_name` (text, optional) - Business name if provided
      - `project_description` (text) - Project requirements description
      - `reference_sites` (text, optional) - Reference website URLs
      - `canvas_pages` (jsonb) - Array of canvas page data
      - `status` (text) - Order status (pending, in_progress, completed, cancelled)
      - `total_amount` (numeric) - Order total amount
      - `created_at` (timestamptz) - Order creation timestamp
      - `updated_at` (timestamptz) - Last update timestamp

  2. Storage
    - Create `canvas-images` bucket for uploaded images
    - Configure public access for canvas images

  3. Security
    - Disable RLS for public access to orders table (orders are meant to be submitted publicly)
    - Enable public access to canvas-images storage bucket
*/

-- Create orders table
CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text UNIQUE NOT NULL DEFAULT 'ORD-' || substring(gen_random_uuid()::text, 1, 8),
  package_type text NOT NULL CHECK (package_type IN ('basic', 'standard')),
  customer_name text NOT NULL,
  customer_email text NOT NULL,
  customer_phone text,
  business_name text,
  project_description text NOT NULL,
  reference_sites text,
  canvas_pages jsonb DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'cancelled')),
  total_amount numeric(10, 2) NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_email ON orders(customer_email);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);

-- Disable RLS for public access
ALTER TABLE orders DISABLE ROW LEVEL SECURITY;

-- Create storage bucket for canvas images if it doesn't exist
INSERT INTO storage.buckets (id, name, public)
VALUES ('canvas-images', 'canvas-images', true)
ON CONFLICT (id) DO NOTHING;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Anyone can upload canvas images" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can view canvas images" ON storage.objects;

-- Create storage policy for public uploads
CREATE POLICY "Anyone can upload canvas images"
ON storage.objects FOR INSERT
TO public
WITH CHECK (bucket_id = 'canvas-images');

-- Create storage policy for public access
CREATE POLICY "Anyone can view canvas images"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'canvas-images');

-- Create updated_at trigger
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_orders_updated_at ON orders;

CREATE TRIGGER update_orders_updated_at
BEFORE UPDATE ON orders
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();
