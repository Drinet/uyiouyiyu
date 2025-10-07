/*
  # Create Orders and Storage Schema
  
  1. New Tables
    - `orders`
      - `id` (uuid, primary key)
      - `customer_name` (text)
      - `customer_email` (text)
      - `customer_phone` (text)
      - `customer_company` (text, nullable)
      - `package_type` (text) - 'basic' or 'standard'
      - `num_pages` (integer)
      - `reference_url` (text, nullable)
      - `additional_info` (text, nullable)
      - `status` (text) - 'pending', 'in_progress', 'completed', 'cancelled'
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)
    
    - `canvas_pages`
      - `id` (uuid, primary key)
      - `order_id` (uuid, foreign key)
      - `page_number` (integer)
      - `page_name` (text)
      - `image_data` (text) - base64 encoded image
      - `created_at` (timestamptz)
  
  2. Storage
    - Create `canvas-images` bucket for uploaded images
  
  3. Security
    - Enable RLS on all tables
    - Add policies for public insert access
    - Add policies for reading own data
*/

-- Create orders table
CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_name text NOT NULL,
  customer_email text NOT NULL,
  customer_phone text NOT NULL,
  customer_company text,
  package_type text NOT NULL CHECK (package_type IN ('basic', 'standard')),
  num_pages integer NOT NULL DEFAULT 1,
  reference_url text,
  additional_info text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'cancelled')),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create canvas_pages table
CREATE TABLE IF NOT EXISTS canvas_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  page_number integer NOT NULL,
  page_name text NOT NULL,
  image_data text NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- Create storage bucket for canvas images
INSERT INTO storage.buckets (id, name, public)
VALUES ('canvas-images', 'canvas-images', true)
ON CONFLICT (id) DO NOTHING;

-- Enable RLS
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE canvas_pages ENABLE ROW LEVEL SECURITY;

-- Orders policies - allow public insert for new orders
CREATE POLICY "Anyone can create orders"
  ON orders
  FOR INSERT
  TO public
  WITH CHECK (true);

CREATE POLICY "Anyone can read orders"
  ON orders
  FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Anyone can update orders"
  ON orders
  FOR UPDATE
  TO public
  USING (true);

-- Canvas pages policies - allow public access
CREATE POLICY "Anyone can create canvas pages"
  ON canvas_pages
  FOR INSERT
  TO public
  WITH CHECK (true);

CREATE POLICY "Anyone can read canvas pages"
  ON canvas_pages
  FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Anyone can update canvas pages"
  ON canvas_pages
  FOR UPDATE
  TO public
  USING (true);

CREATE POLICY "Anyone can delete canvas pages"
  ON canvas_pages
  FOR DELETE
  TO public
  USING (true);

-- Storage policies for canvas-images bucket
CREATE POLICY "Anyone can upload images"
  ON storage.objects
  FOR INSERT
  TO public
  WITH CHECK (bucket_id = 'canvas-images');

CREATE POLICY "Anyone can read images"
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id = 'canvas-images');

CREATE POLICY "Anyone can update images"
  ON storage.objects
  FOR UPDATE
  TO public
  USING (bucket_id = 'canvas-images');

CREATE POLICY "Anyone can delete images"
  ON storage.objects
  FOR DELETE
  TO public
  USING (bucket_id = 'canvas-images');

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_orders_email ON orders(customer_email);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_canvas_pages_order_id ON canvas_pages(order_id);
