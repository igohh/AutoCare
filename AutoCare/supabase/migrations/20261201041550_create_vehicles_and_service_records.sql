/*
# Vehicle Maintenance & Service Tracker — core schema

1. New Tables
- `vehicles` — a vehicle owned by one signed-in user.
  - `id` (uuid, primary key, default random)
  - `user_id` (uuid, not null, defaults to the signed-in user, links to auth user)
  - `registration_number` (text, not null, e.g. "AB-1234")
  - `brand` (text, not null)
  - `model` (text, not null)
  - `fuel_type` (text, not null: Petrol / Diesel / Electric / Hybrid / CNG)
  - `purchase_date` (date, not null)
  - `current_odometer` (integer, not null, km)
  - `created_at` / `updated_at` (timestamps)
- `service_records` — one maintenance event on one vehicle.
  - `id` (uuid, primary key, default random)
  - `vehicle_id` (uuid, not null, links to vehicles; deleting a vehicle removes its records)
  - `user_id` (uuid, not null, defaults to the signed-in user)
  - `service_date` (date, not null)
  - `odometer_reading` (integer, not null, km)
  - `service_type` (text, not null: Oil Change, Tire Rotation, Brake Service, Engine Tune-up, Transmission Service, Battery Replacement, Inspection, Other)
  - `description` (text)
  - `cost` (numeric, not null, >= 0)
  - `next_service_date` (date, nullable)
  - `next_service_odometer` (integer, nullable, km)
  - `created_at` / `updated_at` (timestamps)

2. Modified Tables
- None.

3. Security
- RLS enabled on both tables.
- Grants: SELECT/INSERT/UPDATE/DELETE on both tables to `authenticated` only (sign-in required). `service_role` also granted for administrative access.
- 4 owner-scoped policies per table (SELECT / INSERT / UPDATE / DELETE), scoped to `auth.uid() = user_id`. Child table (`service_records`) also verifies the parent vehicle belongs to the user.
- No `anon` access: every row is private to its owner.
- Indexes on user_id, vehicle_id, service_date, next_service_date for fast queries.
- `updated_at` maintained automatically via trigger.
*/

CREATE TABLE IF NOT EXISTS vehicles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  registration_number text NOT NULL,
  brand text NOT NULL,
  model text NOT NULL,
  fuel_type text NOT NULL,
  purchase_date date NOT NULL,
  current_odometer integer NOT NULL CHECK (current_odometer >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, registration_number)
);

CREATE TABLE IF NOT EXISTS service_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id uuid NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  service_date date NOT NULL,
  odometer_reading integer NOT NULL CHECK (odometer_reading >= 0),
  service_type text NOT NULL,
  description text,
  cost numeric(12,2) NOT NULL CHECK (cost >= 0),
  next_service_date date,
  next_service_odometer integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_vehicles_user_id ON vehicles(user_id);
CREATE INDEX IF NOT EXISTS idx_service_records_user_id ON service_records(user_id);
CREATE INDEX IF NOT EXISTS idx_service_records_vehicle_id ON service_records(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_service_records_service_date ON service_records(service_date);
CREATE INDEX IF NOT EXISTS idx_service_records_next_service_date ON service_records(next_service_date);

DROP POLICY IF EXISTS "vehicles_select_own" ON vehicles;
CREATE POLICY "vehicles_select_own" ON vehicles
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "vehicles_insert_own" ON vehicles;
CREATE POLICY "vehicles_insert_own" ON vehicles
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "vehicles_update_own" ON vehicles;
CREATE POLICY "vehicles_update_own" ON vehicles
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "vehicles_delete_own" ON vehicles;
CREATE POLICY "vehicles_delete_own" ON vehicles
  FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "service_records_select_own" ON service_records;
CREATE POLICY "service_records_select_own" ON service_records
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "service_records_insert_own" ON service_records;
CREATE POLICY "service_records_insert_own" ON service_records
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM vehicles v
      WHERE v.id = vehicle_id AND v.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "service_records_update_own" ON service_records;
CREATE POLICY "service_records_update_own" ON service_records
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM vehicles v
      WHERE v.id = vehicle_id AND v.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "service_records_delete_own" ON service_records;
CREATE POLICY "service_records_delete_own" ON service_records
  FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON vehicles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON service_records TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON vehicles TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON service_records TO service_role;

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS vehicles_set_updated_at ON vehicles;
CREATE TRIGGER vehicles_set_updated_at
  BEFORE UPDATE ON vehicles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS service_records_set_updated_at ON service_records;
CREATE TRIGGER service_records_set_updated_at
  BEFORE UPDATE ON service_records
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
