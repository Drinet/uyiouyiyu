/*
  # Create Orders System with Storage

  1. New Tables
    - `orders`
      - `id` (uuid, primary key)
      - `email` (text, required) - Customer email
      - `full_name` (text, required) - Customer name
      - `package_type` (text, required) - 'basic' or 'standard'
      - `business_details` (text) - Business information
      - `status` (text) - Order status: 'pending', 'in_progress', 'completed', 'cancelled'
      - `total_pages` (integer) - Number of canvas pages
      - `created_at` (timestamptz) - Order creation time
      - `updated_at` (timestamptz) - Last update time

    - `canvas_pages`
      - `id` (uuid, primary key)
      - `order_id` (uuid, foreign key) - Reference to orders table
      - `page_number` (integer) - Page sequence number
      - `page_name` (text) - Custom page name
      - `image_url` (text) - Storage URL for canvas image
      - `created_at` (timestamptz)

  2. Storage
    - Create `canvas-uploads` bucket for storing canvas drawings
    - Public read access, authenticated write access

  3. Security
    - Enable RLS on all tables
    - Allow public insert on orders (for form submissions)
    - Allow public read on orders (for admin viewing)
    - Allow public insert on canvas_pages
    - Allow public read on canvas_pages
    - Public read access on canvas-uploads storage

  4. Important Notes
    - Orders can be created by anyone (public access for form)
    - Canvas images stored in public bucket for easy access
    - Status tracking for order management
*/

-- Create orders table
CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  full_name text NOT NULL,
  package_type text NOT NULL CHECK (package_type IN ('basic', 'standard')),
  business_details text DEFAULT '',
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'cancelled')),
  total_pages integer DEFAULT 1,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create canvas_pages table
CREATE TABLE IF NOT EXISTS canvas_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  page_number integer NOT NULL DEFAULT 1,
  page_name text NOT NULL DEFAULT 'Page 1',
  image_url text,
  created_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE canvas_pages ENABLE ROW LEVEL SECURITY;

-- Orders policies - public access for submissions
CREATE POLICY "Allow public insert on orders"
  ON orders FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Allow public read on orders"
  ON orders FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Allow public update on orders"
  ON orders FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

-- Canvas pages policies - public access
CREATE POLICY "Allow public insert on canvas_pages"
  ON canvas_pages FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Allow public read on canvas_pages"
  ON canvas_pages FOR SELECT
  TO anon, authenticated
  USING (true);

-- Create storage bucket for canvas uploads
INSERT INTO storage.buckets (id, name, public)
VALUES ('canvas-uploads', 'canvas-uploads', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for canvas-uploads
CREATE POLICY "Public read access on canvas uploads"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'canvas-uploads');

CREATE POLICY "Public insert access on canvas uploads"
  ON storage.objects FOR INSERT
  TO anon, authenticated
  WITH CHECK (bucket_id = 'canvas-uploads');

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_canvas_pages_order_id ON canvas_pages(order_id);
CREATE INDEX IF NOT EXISTS idx_orders_email ON orders(email);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);
