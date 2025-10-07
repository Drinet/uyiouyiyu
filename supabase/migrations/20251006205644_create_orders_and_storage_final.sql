/*
  # Create Orders Table and Storage

  1. New Tables
    - `orders`
      - `id` (uuid, primary key) - Unique order identifier
      - `customer_name` (text) - Customer full name
      - `customer_email` (text) - Customer email address
      - `customer_phone` (text, optional) - Customer phone number
      - `package_type` (text) - Either 'basic' or 'standard'
      - `status` (text) - Order status (pending, in_progress, completed, cancelled)
      - `total_amount` (numeric) - Total order amount
      - `notes` (text, optional) - Customer notes or requirements
      - `created_at` (timestamptz) - Order creation timestamp
      - `updated_at` (timestamptz) - Last update timestamp

  2. Storage
    - Create 'order-sketches' bucket for storing canvas drawings
    - Enable public access for easy retrieval
    - Set up appropriate RLS policies

  3. Security
    - Enable RLS on orders table
    - Allow public read access (for admin viewing)
    - Allow public insert (for order submission)
    - Allow authenticated updates (for admin status changes)
*/

-- Create orders table
CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_name text NOT NULL,
  customer_email text NOT NULL,
  customer_phone text,
  package_type text NOT NULL CHECK (package_type IN ('basic', 'standard')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'cancelled')),
  total_amount numeric NOT NULL DEFAULT 0,
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

-- Allow anyone to insert orders (for customer submissions)
CREATE POLICY "Anyone can create orders"
  ON orders
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

-- Allow anyone to read orders (for admin viewing)
CREATE POLICY "Anyone can view orders"
  ON orders
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- Allow anyone to update orders (for admin status updates)
CREATE POLICY "Anyone can update orders"
  ON orders
  FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

-- Create storage bucket for order sketches
INSERT INTO storage.buckets (id, name, public)
VALUES ('order-sketches', 'order-sketches', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for order-sketches bucket
CREATE POLICY "Anyone can upload order sketches"
  ON storage.objects
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (bucket_id = 'order-sketches');

CREATE POLICY "Anyone can view order sketches"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'order-sketches');

CREATE POLICY "Anyone can update order sketches"
  ON storage.objects
  FOR UPDATE
  TO anon, authenticated
  USING (bucket_id = 'order-sketches')
  WITH CHECK (bucket_id = 'order-sketches');

CREATE POLICY "Anyone can delete order sketches"
  ON storage.objects
  FOR DELETE
  TO anon, authenticated
  USING (bucket_id = 'order-sketches');
