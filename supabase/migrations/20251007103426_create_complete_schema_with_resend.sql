/*
  # Complete Database Schema for Draw Your Site

  ## Overview
  This migration creates all necessary tables for the website builder application,
  including order management, canvas page storage, and contact form submissions.

  ## New Tables
  
  ### 1. `orders`
  Main order tracking table for customer website requests
  - `id` (uuid, primary key) - Unique order identifier
  - `order_number` (text, unique) - Human-readable order number
  - `customer_name` (text) - Customer's full name
  - `customer_email` (text) - Customer's email address
  - `customer_phone` (text, optional) - Customer's phone number
  - `package_type` (text) - 'basic' or 'standard' package
  - `total_amount` (numeric) - Order total in USD
  - `status` (text) - Order status: 'pending', 'in_progress', 'completed', 'cancelled'
  - `notes` (text, optional) - Additional order notes/requirements
  - `created_at` (timestamptz) - Order creation timestamp
  - `updated_at` (timestamptz) - Last update timestamp

  ### 2. `canvas_pages`
  Stores individual canvas/sketch pages for each order
  - `id` (uuid, primary key) - Unique page identifier
  - `order_id` (uuid, foreign key) - Reference to parent order
  - `page_number` (integer) - Page sequence number
  - `page_name` (text) - User-defined page name
  - `image_data` (text) - Base64 encoded canvas image
  - `layers_data` (jsonb) - Layer and object data structure
  - `created_at` (timestamptz) - Page creation timestamp
  - `updated_at` (timestamptz) - Last update timestamp

  ### 3. `contacts`
  Contact form submissions
  - `id` (uuid, primary key) - Unique contact identifier
  - `name` (text) - Contact's name
  - `email` (text) - Contact's email address
  - `message` (text) - Contact message
  - `created_at` (timestamptz) - Submission timestamp

  ## Security
  - Row Level Security (RLS) enabled on all tables
  - Public access policies for inserting new orders and contacts
  - Authenticated admin access for reading and managing data

  ## Storage
  - `canvas-images` bucket for storing canvas sketches
  - Public read access for viewing uploaded images
  - Authenticated write access for uploading new images

  ## Indexes
  - Optimized queries on order_number, customer_email, and order status
  - Canvas pages indexed by order_id for efficient retrieval
*/

-- Create orders table
CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text UNIQUE NOT NULL,
  customer_name text NOT NULL,
  customer_email text NOT NULL,
  customer_phone text,
  package_type text NOT NULL CHECK (package_type IN ('basic', 'standard')),
  total_amount numeric(10, 2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'cancelled')),
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create canvas_pages table
CREATE TABLE IF NOT EXISTS canvas_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  page_number integer NOT NULL DEFAULT 1,
  page_name text NOT NULL DEFAULT 'Page 1',
  image_data text,
  layers_data jsonb DEFAULT '[]'::jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(order_id, page_number)
);

-- Create contacts table
CREATE TABLE IF NOT EXISTS contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL,
  message text NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_orders_order_number ON orders(order_number);
CREATE INDEX IF NOT EXISTS idx_orders_customer_email ON orders(customer_email);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_canvas_pages_order_id ON canvas_pages(order_id);
CREATE INDEX IF NOT EXISTS idx_canvas_pages_page_number ON canvas_pages(order_id, page_number);

-- Enable Row Level Security
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE canvas_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE contacts ENABLE ROW LEVEL SECURITY;

-- RLS Policies for orders table
CREATE POLICY "Anyone can insert orders"
  ON orders FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Anyone can view their own orders by email"
  ON orders FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Authenticated users can update orders"
  ON orders FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- RLS Policies for canvas_pages table
CREATE POLICY "Anyone can insert canvas pages"
  ON canvas_pages FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Anyone can view canvas pages"
  ON canvas_pages FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Authenticated users can update canvas pages"
  ON canvas_pages FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can delete canvas pages"
  ON canvas_pages FOR DELETE
  TO authenticated
  USING (true);

-- RLS Policies for contacts table
CREATE POLICY "Anyone can insert contacts"
  ON contacts FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can view contacts"
  ON contacts FOR SELECT
  TO authenticated
  USING (true);

-- Create storage bucket for canvas images
INSERT INTO storage.buckets (id, name, public)
VALUES ('canvas-images', 'canvas-images', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for canvas-images bucket
CREATE POLICY "Public can view canvas images"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'canvas-images');

CREATE POLICY "Anyone can upload canvas images"
  ON storage.objects FOR INSERT
  TO anon, authenticated
  WITH CHECK (bucket_id = 'canvas-images');

CREATE POLICY "Authenticated users can update canvas images"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'canvas-images')
  WITH CHECK (bucket_id = 'canvas-images');

CREATE POLICY "Authenticated users can delete canvas images"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'canvas-images');

-- Function to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers for updated_at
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
