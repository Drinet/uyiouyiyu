/*
  # Create Complete Database Schema

  ## New Tables
    - `orders`
      - `id` (uuid, primary key) - Unique order identifier
      - `name` (text) - Customer name
      - `email` (text) - Customer email address
      - `package_type` (text) - Selected package (basic/standard)
      - `project_description` (text) - Project details
      - `budget` (text) - Budget information
      - `additional_notes` (text, nullable) - Extra notes
      - `status` (text) - Order status, defaults to 'pending'
      - `created_at` (timestamptz) - Order creation timestamp
      - `updated_at` (timestamptz) - Last update timestamp

    - `canvas_pages`
      - `id` (uuid, primary key) - Unique page identifier
      - `order_id` (uuid, foreign key) - Reference to orders table
      - `page_number` (integer) - Page sequence number
      - `page_name` (text) - Custom page name
      - `image_url` (text) - Public URL of the canvas image
      - `image_data` (text, nullable) - Base64 encoded image data
      - `created_at` (timestamptz) - Page creation timestamp

  ## Security
    - Disable RLS on both tables to allow public submissions
    - This is intentional as this is a public order form
*/

-- Drop existing tables if they exist to start fresh
DROP TABLE IF EXISTS canvas_pages CASCADE;
DROP TABLE IF EXISTS orders CASCADE;

-- Create orders table
CREATE TABLE orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL,
  package_type text NOT NULL DEFAULT 'basic',
  project_description text NOT NULL,
  budget text DEFAULT '',
  additional_notes text,
  status text DEFAULT 'pending',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create canvas_pages table
CREATE TABLE canvas_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  page_number integer NOT NULL DEFAULT 1,
  page_name text NOT NULL DEFAULT 'Untitled Page',
  image_url text NOT NULL,
  image_data text,
  created_at timestamptz DEFAULT now()
);

-- Create indexes for better query performance
CREATE INDEX idx_orders_email ON orders(email);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_created_at ON orders(created_at DESC);
CREATE INDEX idx_canvas_pages_order_id ON canvas_pages(order_id);

-- Disable RLS for public access (this is intentional for order forms)
ALTER TABLE orders DISABLE ROW LEVEL SECURITY;
ALTER TABLE canvas_pages DISABLE ROW LEVEL SECURITY;