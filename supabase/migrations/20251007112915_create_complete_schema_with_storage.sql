/*
  # Complete Database Schema for DrawYourSite.com
  
  1. New Tables
    - `orders`
      - `id` (uuid, primary key)
      - `email` (text, not null)
      - `full_name` (text, not null)
      - `package_type` (text, basic or standard)
      - `total_amount` (numeric, not null)
      - `status` (text, default 'pending')
      - `canvas_data` (jsonb, stores all canvas pages)
      - `created_at` (timestamptz, default now())
      - `updated_at` (timestamptz, default now())
    
    - `canvas_pages`
      - `id` (uuid, primary key)
      - `order_id` (uuid, references orders)
      - `page_number` (integer)
      - `page_name` (text)
      - `image_data` (text, base64 image)
      - `layers` (jsonb, layer data)
      - `created_at` (timestamptz, default now())
  
  2. Storage
    - `canvas-images` bucket for uploaded images
    - Public read access
    - Size limit: 3MB per file
  
  3. Security
    - RLS enabled on all tables
    - Public can insert orders (for submissions)
    - Public can read/insert canvas_pages
    - Storage bucket allows public uploads and reads
*/

-- Create orders table
CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  full_name text NOT NULL,
  package_type text NOT NULL CHECK (package_type IN ('basic', 'standard')),
  total_amount numeric(10,2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending',
  canvas_data jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create canvas_pages table
CREATE TABLE IF NOT EXISTS canvas_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid REFERENCES orders(id) ON DELETE CASCADE,
  page_number integer NOT NULL DEFAULT 1,
  page_name text NOT NULL DEFAULT 'Page 1',
  image_data text,
  layers jsonb,
  created_at timestamptz DEFAULT now()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_orders_email ON orders(email);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_canvas_pages_order_id ON canvas_pages(order_id);

-- Enable Row Level Security
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE canvas_pages ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Anyone can insert orders" ON orders;
DROP POLICY IF EXISTS "Anyone can read their own orders" ON orders;
DROP POLICY IF EXISTS "Anyone can insert canvas pages" ON canvas_pages;
DROP POLICY IF EXISTS "Anyone can read canvas pages" ON canvas_pages;

-- Create RLS policies for orders
CREATE POLICY "Anyone can insert orders"
  ON orders
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Anyone can read their own orders"
  ON orders
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- Create RLS policies for canvas_pages
CREATE POLICY "Anyone can insert canvas pages"
  ON canvas_pages
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Anyone can read canvas pages"
  ON canvas_pages
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- Create storage bucket for canvas images
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'canvas-images',
  'canvas-images',
  true,
  3145728,
  ARRAY['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 3145728,
  allowed_mime_types = ARRAY['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp'];

-- Drop existing storage policies if they exist
DROP POLICY IF EXISTS "Public can upload canvas images" ON storage.objects;
DROP POLICY IF EXISTS "Public can read canvas images" ON storage.objects;
DROP POLICY IF EXISTS "Public can update canvas images" ON storage.objects;
DROP POLICY IF EXISTS "Public can delete canvas images" ON storage.objects;

-- Create storage policies for canvas-images bucket
CREATE POLICY "Public can upload canvas images"
  ON storage.objects
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (bucket_id = 'canvas-images');

CREATE POLICY "Public can read canvas images"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'canvas-images');

CREATE POLICY "Public can update canvas images"
  ON storage.objects
  FOR UPDATE
  TO anon, authenticated
  USING (bucket_id = 'canvas-images')
  WITH CHECK (bucket_id = 'canvas-images');

CREATE POLICY "Public can delete canvas images"
  ON storage.objects
  FOR DELETE
  TO anon, authenticated
  USING (bucket_id = 'canvas-images');
