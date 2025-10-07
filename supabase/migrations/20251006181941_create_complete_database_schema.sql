/*
  # Complete SiteSprint Database Schema

  1. New Tables
    - `orders`
      - `id` (uuid, primary key) - Unique order identifier
      - `email` (text) - Customer email
      - `name` (text) - Customer name
      - `phone` (text) - Customer phone number
      - `company` (text) - Company name (optional)
      - `package_type` (text) - basic or standard
      - `project_description` (text) - Description of the project
      - `budget` (text) - Budget range
      - `timeline` (text) - Expected timeline
      - `additional_notes` (text) - Additional requirements
      - `status` (text) - Order status (pending, in_progress, completed, cancelled)
      - `created_at` (timestamptz) - When order was created
      - `updated_at` (timestamptz) - Last update time

    - `canvas_pages`
      - `id` (uuid, primary key) - Unique page identifier
      - `order_id` (uuid, foreign key) - References orders table
      - `page_number` (integer) - Page order/sequence
      - `page_name` (text) - Name of the page
      - `image_url` (text) - URL to the canvas image in storage
      - `image_data` (text) - Base64 encoded image data
      - `created_at` (timestamptz) - When page was created

  2. Storage
    - `canvas-images` bucket for storing uploaded images and canvas exports

  3. Security
    - Enable RLS on all tables
    - Public read access for orders and canvas_pages (no authentication required)
    - Storage bucket is publicly accessible for reading
    - All tables have proper indexes for performance

  4. Important Notes
    - Orders table stores all customer submissions
    - Canvas pages are linked to orders via order_id foreign key
    - Storage bucket holds all image assets
    - RLS policies allow public insert/read access (no auth needed for MVP)
*/

-- Create orders table
CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  name text NOT NULL,
  phone text,
  company text,
  package_type text NOT NULL CHECK (package_type IN ('basic', 'standard')),
  project_description text NOT NULL,
  budget text,
  timeline text,
  additional_notes text,
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'cancelled')),
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

-- Create canvas_pages table
CREATE TABLE IF NOT EXISTS public.canvas_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid REFERENCES public.orders(id) ON DELETE CASCADE,
  page_number integer NOT NULL DEFAULT 1,
  page_name text NOT NULL DEFAULT 'Untitled Page',
  image_url text,
  image_data text,
  created_at timestamptz DEFAULT now() NOT NULL
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_orders_email ON public.orders(email);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_canvas_pages_order_id ON public.canvas_pages(order_id);
CREATE INDEX IF NOT EXISTS idx_canvas_pages_page_number ON public.canvas_pages(order_id, page_number);

-- Enable Row Level Security
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.canvas_pages ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for public access (no authentication required)
-- Orders table policies
CREATE POLICY "Anyone can insert orders"
  ON public.orders
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Anyone can view orders"
  ON public.orders
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Anyone can update orders"
  ON public.orders
  FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

-- Canvas pages table policies
CREATE POLICY "Anyone can insert canvas pages"
  ON public.canvas_pages
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Anyone can view canvas pages"
  ON public.canvas_pages
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Anyone can update canvas pages"
  ON public.canvas_pages
  FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Anyone can delete canvas pages"
  ON public.canvas_pages
  FOR DELETE
  TO anon, authenticated
  USING (true);

-- Create storage bucket for canvas images
INSERT INTO storage.buckets (id, name, public)
VALUES ('canvas-images', 'canvas-images', true)
ON CONFLICT (id) DO NOTHING;

-- Create storage policies for canvas-images bucket
CREATE POLICY "Public can upload canvas images"
  ON storage.objects
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (bucket_id = 'canvas-images');

CREATE POLICY "Public can view canvas images"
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

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically update updated_at
CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();
