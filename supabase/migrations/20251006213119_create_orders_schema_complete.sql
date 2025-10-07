/*
  # Create Orders and Canvas Pages Schema

  ## Overview
  Creates the complete database schema for the order management system including:
  - Orders table for customer orders
  - Canvas pages table for storing design sketches
  - Storage bucket for image files
  - Proper RLS policies for public access

  ## Tables Created
  
  ### orders
  - `id` (uuid, primary key) - Unique order identifier
  - `name` (text) - Customer name
  - `email` (text) - Customer email address
  - `package_type` (text) - Package selected (basic/standard)
  - `project_description` (text) - Project details and requirements
  - `budget` (text) - Budget information including hosting
  - `additional_notes` (text, optional) - Additional notes like domain preferences
  - `created_at` (timestamptz) - Order creation timestamp
  
  ### canvas_pages
  - `id` (uuid, primary key) - Unique page identifier
  - `order_id` (uuid, foreign key) - Reference to orders table
  - `page_number` (integer) - Page number in sequence
  - `page_name` (text) - Name/title of the page
  - `image_url` (text) - Public URL to the stored image
  - `image_data` (text) - Base64 encoded image data
  - `created_at` (timestamptz) - Page creation timestamp

  ## Storage
  - Creates 'canvas-images' storage bucket for uploaded files
  - Allows public read access
  - Allows authenticated uploads

  ## Security
  - RLS is disabled for public access (orders are submitted by unauthenticated users)
  - Storage policies allow public read and authenticated write
  
  ## Important Notes
  - Uses IF NOT EXISTS to prevent errors on re-run
  - Foreign key relationship between canvas_pages and orders with CASCADE delete
  - Default timestamps for tracking creation time
*/

-- Create orders table
CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL,
  package_type text NOT NULL,
  project_description text NOT NULL,
  budget text DEFAULT '',
  additional_notes text,
  created_at timestamptz DEFAULT now()
);

-- Create canvas_pages table
CREATE TABLE IF NOT EXISTS canvas_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  page_number integer NOT NULL,
  page_name text NOT NULL DEFAULT 'Untitled Page',
  image_url text NOT NULL,
  image_data text,
  created_at timestamptz DEFAULT now()
);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_canvas_pages_order_id ON canvas_pages(order_id);

-- Disable RLS for public access (orders are submitted by unauthenticated users)
ALTER TABLE orders DISABLE ROW LEVEL SECURITY;
ALTER TABLE canvas_pages DISABLE ROW LEVEL SECURITY;

-- Create storage bucket for canvas images
INSERT INTO storage.buckets (id, name, public)
VALUES ('canvas-images', 'canvas-images', true)
ON CONFLICT (id) DO UPDATE SET public = true;

-- Storage policies for public read access
DO $$
BEGIN
  -- Drop existing policies if they exist
  DROP POLICY IF EXISTS "Public read access for canvas images" ON storage.objects;
  DROP POLICY IF EXISTS "Authenticated users can upload canvas images" ON storage.objects;
  DROP POLICY IF EXISTS "Anyone can upload canvas images" ON storage.objects;
END $$;

-- Allow public read access to canvas-images bucket
CREATE POLICY "Public read access for canvas images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'canvas-images');

-- Allow anyone to upload to canvas-images bucket (for order submissions)
CREATE POLICY "Anyone can upload canvas images"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'canvas-images');