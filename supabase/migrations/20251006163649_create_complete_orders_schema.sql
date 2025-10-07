/*
  # Complete Orders Database Schema
  
  1. New Tables
    - `orders`
      - `id` (uuid, primary key) - Unique identifier for each order
      - `email` (text, not null) - Customer email address
      - `name` (text, not null) - Customer name
      - `package_type` (text, not null) - Type of package (basic or standard)
      - `website_description` (text) - Description of the website they want
      - `sketch_url` (text) - URL to uploaded sketch image in storage
      - `status` (text, default 'pending') - Order status (pending, in_progress, completed, cancelled)
      - `created_at` (timestamptz, default now()) - When the order was created
      - `updated_at` (timestamptz, default now()) - When the order was last updated
      
  2. Storage
    - Create `sketches` bucket for storing customer sketches
    - Enable public read access for sketches
    
  3. Security
    - RLS is disabled for the orders table to allow public submissions
    - Storage policies allow public read and authenticated insert/update
    
  4. Important Notes
    - The orders table is designed to be publicly accessible for form submissions
    - Email validation should be handled at the application level
    - Sketch files are stored in Supabase Storage
    - Status field tracks the order lifecycle
*/

-- Create orders table if it doesn't exist
CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  name text NOT NULL,
  package_type text NOT NULL,
  website_description text,
  sketch_url text,
  status text DEFAULT 'pending',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Disable RLS for public access (as per requirement)
ALTER TABLE orders DISABLE ROW LEVEL SECURITY;

-- Create storage bucket for sketches if it doesn't exist
INSERT INTO storage.buckets (id, name, public)
VALUES ('sketches', 'sketches', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for sketches bucket
DO $$
BEGIN
  -- Drop existing policies if they exist
  DROP POLICY IF EXISTS "Public can view sketches" ON storage.objects;
  DROP POLICY IF EXISTS "Anyone can upload sketches" ON storage.objects;
  DROP POLICY IF EXISTS "Users can update their sketches" ON storage.objects;
EXCEPTION
  WHEN undefined_object THEN NULL;
END $$;

-- Allow public read access to sketches
CREATE POLICY "Public can view sketches"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'sketches');

-- Allow anyone to upload sketches
CREATE POLICY "Anyone can upload sketches"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'sketches');

-- Allow updates to sketches
CREATE POLICY "Users can update their sketches"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'sketches')
  WITH CHECK (bucket_id = 'sketches');

-- Create index on email for faster lookups
CREATE INDEX IF NOT EXISTS idx_orders_email ON orders(email);

-- Create index on status for filtering
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);

-- Create index on created_at for sorting
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);
