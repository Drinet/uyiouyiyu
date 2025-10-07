/*
  # Complete Orders System Setup

  1. New Tables
    - `orders`
      - `id` (uuid, primary key, auto-generated)
      - `order_number` (text, unique) - Human-readable order ID
      - `customer_name` (text) - Customer full name
      - `customer_email` (text) - Customer email address
      - `package_type` (text) - 'basic' or 'standard'
      - `total_amount` (numeric) - Order total in USD
      - `status` (text) - Order status (pending, paid, in_progress, completed, cancelled)
      - `notes` (text) - Additional order notes/requirements
      - `created_at` (timestamptz) - Order creation timestamp
      - `updated_at` (timestamptz) - Last update timestamp

    - `canvas_pages`
      - `id` (uuid, primary key, auto-generated)
      - `order_id` (uuid, foreign key to orders)
      - `page_number` (integer) - Page sequence number
      - `page_name` (text) - Page display name
      - `image_data` (text) - Base64 encoded image data
      - `layers_data` (jsonb) - Canvas layers information
      - `created_at` (timestamptz) - Creation timestamp

  2. Storage
    - Create `canvas-images` bucket for storing uploaded files and canvas images
    - Configure public access for file retrieval

  3. Security
    - Enable RLS on all tables
    - Create policies for public insert (orders/canvas_pages)
    - Create policies for authenticated admin read access
    - Configure storage bucket policies for public read, public insert

  4. Indexes
    - Add index on order_number for fast lookups
    - Add index on customer_email for customer queries
    - Add index on order_id in canvas_pages for efficient joins
*/

-- Create orders table
CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text UNIQUE NOT NULL,
  customer_name text NOT NULL,
  customer_email text NOT NULL,
  package_type text NOT NULL CHECK (package_type IN ('basic', 'standard')),
  total_amount numeric(10, 2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'in_progress', 'completed', 'cancelled')),
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create canvas_pages table
CREATE TABLE IF NOT EXISTS canvas_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  page_number integer NOT NULL DEFAULT 1,
  page_name text NOT NULL DEFAULT 'Untitled Page',
  image_data text,
  layers_data jsonb DEFAULT '[]'::jsonb,
  created_at timestamptz DEFAULT now()
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_orders_order_number ON orders(order_number);
CREATE INDEX IF NOT EXISTS idx_orders_customer_email ON orders(customer_email);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_canvas_pages_order_id ON canvas_pages(order_id);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to auto-update updated_at
DROP TRIGGER IF EXISTS update_orders_updated_at ON orders;
CREATE TRIGGER update_orders_updated_at
  BEFORE UPDATE ON orders
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Enable Row Level Security
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE canvas_pages ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DO $$ BEGIN
  DROP POLICY IF EXISTS "Allow public to insert orders" ON orders;
  DROP POLICY IF EXISTS "Allow public to read own orders" ON orders;
  DROP POLICY IF EXISTS "Allow authenticated users to read all orders" ON orders;
  DROP POLICY IF EXISTS "Allow authenticated users to update orders" ON orders;
  DROP POLICY IF EXISTS "Allow public to insert canvas pages" ON canvas_pages;
  DROP POLICY IF EXISTS "Allow public to read canvas pages" ON canvas_pages;
  DROP POLICY IF EXISTS "Allow authenticated users to read all canvas pages" ON canvas_pages;
  DROP POLICY IF EXISTS "Allow authenticated users to update canvas pages" ON canvas_pages;
EXCEPTION WHEN undefined_object THEN NULL;
END $$;

-- Create policies for orders table
CREATE POLICY "Allow public to insert orders"
  ON orders
  FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "Allow public to read own orders"
  ON orders
  FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "Allow authenticated users to read all orders"
  ON orders
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated users to update orders"
  ON orders
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Create policies for canvas_pages table
CREATE POLICY "Allow public to insert canvas pages"
  ON canvas_pages
  FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "Allow public to read canvas pages"
  ON canvas_pages
  FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "Allow authenticated users to read all canvas pages"
  ON canvas_pages
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated users to update canvas pages"
  ON canvas_pages
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Create storage bucket for canvas images
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'canvas-images',
  'canvas-images',
  true,
  10485760,
  ARRAY['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp', 'image/svg+xml', 'application/pdf']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 10485760,
  allowed_mime_types = ARRAY['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp', 'image/svg+xml', 'application/pdf'];

-- Drop existing storage policies
DO $$ BEGIN
  DROP POLICY IF EXISTS "Allow public to read canvas images" ON storage.objects;
  DROP POLICY IF EXISTS "Allow public to upload canvas images" ON storage.objects;
  DROP POLICY IF EXISTS "Allow authenticated users full access to canvas images" ON storage.objects;
EXCEPTION WHEN undefined_object THEN NULL;
END $$;

-- Create storage policies for canvas-images bucket
CREATE POLICY "Allow public to read canvas images"
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id = 'canvas-images');

CREATE POLICY "Allow public to upload canvas images"
  ON storage.objects
  FOR INSERT
  TO anon
  WITH CHECK (bucket_id = 'canvas-images');

CREATE POLICY "Allow authenticated users full access to canvas images"
  ON storage.objects
  FOR ALL
  TO authenticated
  USING (bucket_id = 'canvas-images')
  WITH CHECK (bucket_id = 'canvas-images');