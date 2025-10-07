/*
  # Create Orders and Contacts Schema

  ## Overview
  This migration creates the complete database schema for handling order submissions,
  including customer contact information and canvas page data.

  ## Tables Created
  
  ### 1. contacts
  Stores customer contact information for order submissions.
  - `id` (uuid, primary key) - Unique identifier
  - `name` (text, required) - Customer full name
  - `email` (text, required) - Customer email address
  - `phone` (text, optional) - Customer phone number
  - `created_at` (timestamptz) - Record creation timestamp
  
  ### 2. orders
  Stores order information and links to contact and canvas pages.
  - `id` (uuid, primary key) - Unique order identifier
  - `contact_id` (uuid, foreign key) - Links to contacts table
  - `package_type` (text, required) - Either 'basic' or 'standard'
  - `template_name` (text, optional) - Selected template name if applicable
  - `additional_info` (text, optional) - Any additional requirements
  - `status` (text, default 'pending') - Order status tracking
  - `total_pages` (integer, default 1) - Number of canvas pages
  - `created_at` (timestamptz) - Order creation timestamp
  - `updated_at` (timestamptz) - Last update timestamp
  
  ### 3. canvas_pages
  Stores the canvas drawing data for each page of an order.
  - `id` (uuid, primary key) - Unique page identifier
  - `order_id` (uuid, foreign key) - Links to orders table
  - `page_number` (integer, required) - Page sequence number
  - `page_name` (text, required) - Page title/name
  - `image_data` (text, required) - Base64 encoded image data
  - `created_at` (timestamptz) - Page creation timestamp
  
  ## Storage
  
  ### canvas-images bucket
  Stores uploaded images for canvas drawings with public access.
  
  ## Security
  
  All tables have RLS disabled to allow public access for order submissions.
  The application is designed to accept public order submissions without authentication.
  
  ## Notes
  - This schema supports both authenticated and anonymous order submissions
  - Canvas images are stored in a public storage bucket
  - Orders track multiple canvas pages for standard packages
*/

-- Drop existing tables if they exist
DROP TABLE IF EXISTS canvas_pages CASCADE;
DROP TABLE IF EXISTS orders CASCADE;
DROP TABLE IF EXISTS contacts CASCADE;

-- Create contacts table
CREATE TABLE IF NOT EXISTS contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL,
  phone text,
  created_at timestamptz DEFAULT now()
);

-- Create orders table
CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contact_id uuid REFERENCES contacts(id) ON DELETE CASCADE,
  package_type text NOT NULL CHECK (package_type IN ('basic', 'standard')),
  template_name text,
  additional_info text,
  status text DEFAULT 'pending',
  total_pages integer DEFAULT 1,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create canvas_pages table
CREATE TABLE IF NOT EXISTS canvas_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid REFERENCES orders(id) ON DELETE CASCADE NOT NULL,
  page_number integer NOT NULL,
  page_name text NOT NULL,
  image_data text NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- Disable RLS for public access
ALTER TABLE contacts DISABLE ROW LEVEL SECURITY;
ALTER TABLE orders DISABLE ROW LEVEL SECURITY;
ALTER TABLE canvas_pages DISABLE ROW LEVEL SECURITY;

-- Create storage bucket for canvas images
INSERT INTO storage.buckets (id, name, public)
VALUES ('canvas-images', 'canvas-images', true)
ON CONFLICT (id) DO UPDATE SET public = true;

-- Set up storage policies for public access
DROP POLICY IF EXISTS "Public Access" ON storage.objects;
DROP POLICY IF EXISTS "Public Upload" ON storage.objects;

CREATE POLICY "Public Access"
ON storage.objects FOR SELECT
USING (bucket_id = 'canvas-images');

CREATE POLICY "Public Upload"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'canvas-images');

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_orders_contact_id ON orders(contact_id);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_canvas_pages_order_id ON canvas_pages(order_id);
CREATE INDEX IF NOT EXISTS idx_canvas_pages_page_number ON canvas_pages(order_id, page_number);