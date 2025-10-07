/*
  # Complete Database Schema for SiteSprint Application

  ## Overview
  Creates all necessary tables for the website builder application with proper
  security and storage configuration.

  ## New Tables
  
  ### 1. orders
  Main order tracking table for customer website requests
  - `id` (uuid, primary key) - Unique order identifier
  - `order_number` (text, unique) - Human-readable order number (format: ORD-YYYYMMDD-XXXX)
  - `customer_name` (text) - Customer's full name
  - `customer_email` (text) - Customer's email address
  - `customer_phone` (text, optional) - Customer's phone number
  - `package_type` (text) - 'basic' or 'standard' package selection
  - `total_amount` (numeric) - Order total in USD
  - `status` (text) - Order status tracking
  - `notes` (text, optional) - Additional customer requirements
  - `created_at` (timestamptz) - Order creation timestamp
  - `updated_at` (timestamptz) - Last modification timestamp

  ### 2. canvas_pages
  Stores canvas/sketch pages for each order
  - `id` (uuid, primary key) - Unique page identifier
  - `order_id` (uuid, foreign key) - Links to parent order
  - `page_number` (integer) - Page sequence
  - `page_name` (text) - User-defined page name
  - `image_data` (text) - Base64 encoded canvas image
  - `layers_data` (jsonb) - Complete layer structure with objects
  - `created_at` (timestamptz) - Page creation time
  - `updated_at` (timestamptz) - Last modification time

  ### 3. contacts
  Contact form submissions
  - `id` (uuid, primary key) - Unique submission identifier
  - `name` (text) - Contact name
  - `email` (text) - Contact email
  - `message` (text) - Message content
  - `created_at` (timestamptz) - Submission time

  ## Security
  - RLS enabled on all tables
  - Public access for order/contact submission
  - Permissive read policies for transparency
  - Admin-level write access for management

  ## Storage
  - canvas-images bucket for sketch storage
  - Public read, authenticated write policies

  ## Performance
  - Indexes on frequently queried columns
  - Automatic timestamp updates via triggers
*/

-- Create orders table
CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text UNIQUE NOT NULL,
  customer_name text NOT NULL,
  customer_email text NOT NULL,
  customer_phone text,
  package_type text NOT NULL CHECK (package_type IN ('basic', 'standard')),
  total_amount numeric(10, 2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'cancelled')),
  notes text,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

-- Create canvas_pages table
CREATE TABLE IF NOT EXISTS public.canvas_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  page_number integer NOT NULL DEFAULT 1,
  page_name text NOT NULL DEFAULT 'Page 1',
  image_data text,
  layers_data jsonb DEFAULT '[]'::jsonb,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL,
  UNIQUE(order_id, page_number)
);

-- Create contacts table
CREATE TABLE IF NOT EXISTS public.contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL,
  message text NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_orders_order_number ON public.orders(order_number);
CREATE INDEX IF NOT EXISTS idx_orders_customer_email ON public.orders(customer_email);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_canvas_pages_order_id ON public.canvas_pages(order_id);
CREATE INDEX IF NOT EXISTS idx_canvas_pages_page_number ON public.canvas_pages(order_id, page_number);

-- Enable RLS
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.canvas_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contacts ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DO $$ 
BEGIN
  DROP POLICY IF EXISTS "Anyone can insert orders" ON public.orders;
  DROP POLICY IF EXISTS "Anyone can view their own orders by email" ON public.orders;
  DROP POLICY IF EXISTS "Authenticated users can update orders" ON public.orders;
  DROP POLICY IF EXISTS "Anyone can insert canvas pages" ON public.canvas_pages;
  DROP POLICY IF EXISTS "Anyone can view canvas pages" ON public.canvas_pages;
  DROP POLICY IF EXISTS "Authenticated users can update canvas pages" ON public.canvas_pages;
  DROP POLICY IF EXISTS "Authenticated users can delete canvas pages" ON public.canvas_pages;
  DROP POLICY IF EXISTS "Anyone can insert contacts" ON public.contacts;
  DROP POLICY IF EXISTS "Authenticated users can view contacts" ON public.contacts;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

-- RLS Policies for orders
CREATE POLICY "Anyone can insert orders"
  ON public.orders FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Anyone can view orders"
  ON public.orders FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Authenticated users can update orders"
  ON public.orders FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- RLS Policies for canvas_pages
CREATE POLICY "Anyone can insert canvas pages"
  ON public.canvas_pages FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Anyone can view canvas pages"
  ON public.canvas_pages FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Authenticated users can update canvas pages"
  ON public.canvas_pages FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can delete canvas pages"
  ON public.canvas_pages FOR DELETE
  TO authenticated
  USING (true);

-- RLS Policies for contacts
CREATE POLICY "Anyone can insert contacts"
  ON public.contacts FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can view contacts"
  ON public.contacts FOR SELECT
  TO authenticated
  USING (true);

-- Storage bucket for canvas images
INSERT INTO storage.buckets (id, name, public)
VALUES ('canvas-images', 'canvas-images', true)
ON CONFLICT (id) DO NOTHING;

-- Drop existing storage policies if they exist
DO $$ 
BEGIN
  DROP POLICY IF EXISTS "Public can view canvas images" ON storage.objects;
  DROP POLICY IF EXISTS "Anyone can upload canvas images" ON storage.objects;
  DROP POLICY IF EXISTS "Authenticated users can update canvas images" ON storage.objects;
  DROP POLICY IF EXISTS "Authenticated users can delete canvas images" ON storage.objects;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

-- Storage policies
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

-- Function to update timestamps
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers for auto-updating timestamps
DROP TRIGGER IF EXISTS update_orders_updated_at ON public.orders;
CREATE TRIGGER update_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_canvas_pages_updated_at ON public.canvas_pages;
CREATE TRIGGER update_canvas_pages_updated_at
  BEFORE UPDATE ON public.canvas_pages
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();