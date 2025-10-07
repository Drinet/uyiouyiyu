/*
  # Create Orders and Storage Schema

  1. New Tables
    - `orders`
      - `id` (uuid, primary key)
      - `name` (text, required)
      - `email` (text, required)
      - `package_type` (text, required)
      - `project_description` (text)
      - `canvas_pages` (jsonb, stores all canvas page data)
      - `status` (text, default 'pending')
      - `created_at` (timestamptz, default now())
      - `updated_at` (timestamptz, default now())

  2. Storage
    - Create `canvas-images` bucket for storing canvas drawings
    - Enable public access for uploaded images

  3. Security
    - Disable RLS on orders table for public submissions
    - Public access to storage bucket for canvas images
*/

-- Create orders table
CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL,
  package_type text NOT NULL CHECK (package_type IN ('basic', 'standard')),
  project_description text,
  canvas_pages jsonb DEFAULT '[]'::jsonb,
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'cancelled')),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Disable RLS to allow public submissions
ALTER TABLE orders DISABLE ROW LEVEL SECURITY;

-- Create storage bucket for canvas images
INSERT INTO storage.buckets (id, name, public)
VALUES ('canvas-images', 'canvas-images', true)
ON CONFLICT (id) DO NOTHING;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Public can upload canvas images" ON storage.objects;
DROP POLICY IF EXISTS "Public can read canvas images" ON storage.objects;

-- Allow public uploads to canvas-images bucket
CREATE POLICY "Public can upload canvas images"
ON storage.objects FOR INSERT
TO public
WITH CHECK (bucket_id = 'canvas-images');

-- Allow public to read canvas images
CREATE POLICY "Public can read canvas images"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'canvas-images');

-- Create indexes for faster queries
CREATE INDEX IF NOT EXISTS orders_created_at_idx ON orders(created_at DESC);
CREATE INDEX IF NOT EXISTS orders_email_idx ON orders(email);
CREATE INDEX IF NOT EXISTS orders_status_idx ON orders(status);