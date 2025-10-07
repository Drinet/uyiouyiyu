/*
  # Create Complete Orders and Canvas Pages Schema

  1. New Tables
    - `orders`
      - `id` (uuid, primary key) - Unique order identifier
      - `order_number` (text, unique) - Human-readable order number
      - `package_type` (text) - Package type: 'basic' or 'standard'
      - `customer_name` (text) - Customer's full name
      - `customer_email` (text) - Customer's email address
      - `customer_phone` (text, optional) - Customer's phone number
      - `project_description` (text) - Description of the project
      - `target_audience` (text, optional) - Target audience information
      - `design_preferences` (text, optional) - Design preferences and notes
      - `status` (text) - Order status: 'pending', 'processing', 'completed', 'cancelled'
      - `total_pages` (integer) - Total number of pages in order
      - `created_at` (timestamptz) - When the order was created
      - `updated_at` (timestamptz) - When the order was last updated
      
    - `canvas_pages`
      - `id` (uuid, primary key) - Unique page identifier
      - `order_id` (uuid, foreign key) - Reference to orders table
      - `page_number` (integer) - Page order number
      - `page_name` (text) - Name/title of the page
      - `image_url` (text) - Storage path to the canvas image
      - `canvas_data` (jsonb) - Complete canvas data including layers
      - `created_at` (timestamptz) - When the page was created
      - `updated_at` (timestamptz) - When the page was last updated

  2. Storage
    - Create 'canvas-images' bucket for storing page images
    - Public read access for canvas images
    - Public upload access

  3. Security
    - Enable RLS on both tables
    - Public can insert orders (for form submissions)
    - Public can read all orders
    - Authenticated users can manage all orders (admin access)
    - Canvas pages follow order permissions

  4. Indexes
    - Index on order_number for fast lookups
    - Index on customer_email for customer queries
    - Index on order_id in canvas_pages for fast page retrieval
*/

-- Create orders table
CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text UNIQUE NOT NULL,
  package_type text NOT NULL CHECK (package_type IN ('basic', 'standard')),
  customer_name text NOT NULL,
  customer_email text NOT NULL,
  customer_phone text,
  project_description text NOT NULL,
  target_audience text,
  design_preferences text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'cancelled')),
  total_pages integer NOT NULL DEFAULT 1,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create canvas_pages table
CREATE TABLE IF NOT EXISTS canvas_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  page_number integer NOT NULL,
  page_name text NOT NULL,
  image_url text,
  canvas_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(order_id, page_number)
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_orders_order_number ON orders(order_number);
CREATE INDEX IF NOT EXISTS idx_orders_email ON orders(customer_email);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_canvas_pages_order_id ON canvas_pages(order_id);

-- Enable Row Level Security
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE canvas_pages ENABLE ROW LEVEL SECURITY;

-- Orders policies: Allow public to insert (form submissions) and read all
CREATE POLICY "Allow public to insert orders"
  ON orders
  FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "Allow public to read orders"
  ON orders
  FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "Allow authenticated users to read orders"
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

CREATE POLICY "Allow authenticated users to delete orders"
  ON orders
  FOR DELETE
  TO authenticated
  USING (true);

-- Canvas pages policies: Follow order access patterns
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

CREATE POLICY "Allow authenticated users to read canvas pages"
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

CREATE POLICY "Allow authenticated users to delete canvas pages"
  ON canvas_pages
  FOR DELETE
  TO authenticated
  USING (true);

-- Create storage bucket for canvas images
INSERT INTO storage.buckets (id, name, public)
VALUES ('canvas-images', 'canvas-images', true)
ON CONFLICT (id) DO NOTHING;

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for updated_at
DROP TRIGGER IF EXISTS update_orders_updated_at ON orders;
CREATE TRIGGER update_orders_updated_at
  BEFORE UPDATE ON orders
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_canvas_pages_updated_at ON canvas_pages;
CREATE TRIGGER update_canvas_pages_updated_at
  BEFORE UPDATE ON canvas_pages
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();