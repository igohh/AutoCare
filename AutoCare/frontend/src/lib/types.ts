export const FUEL_TYPES = ['Petrol', 'Diesel', 'Electric', 'Hybrid', 'CNG'] as const;
export type FuelType = (typeof FUEL_TYPES)[number];

export const SERVICE_TYPES = [
  'Oil Change',
  'Tire Rotation',
  'Brake Service',
  'Engine Tune-up',
  'Transmission Service',
  'Battery Replacement',
  'Inspection',
  'Other',
] as const;
export type ServiceType = (typeof SERVICE_TYPES)[number];

export type ReminderStatus = 'overdue' | 'due_soon' | 'ok' | 'none';

export interface Vehicle {
  id: string;
  registration_number: string;
  brand: string;
  model: string;
  fuel_type: FuelType | string;
  purchase_date: string;
  current_odometer: number;
  created_at: string;
  updated_at: string;
}

export interface VehicleInput {
  registration_number: string;
  brand: string;
  model: string;
  fuel_type: string;
  purchase_date: string;
  current_odometer: number;
}

export interface ServiceRecord {
  id: string;
  vehicle_id: string;
  service_date: string;
  odometer_reading: number;
  service_type: string;
  description: string | null;
  cost: number;
  next_service_date: string | null;
  next_service_odometer: number | null;
  created_at: string;
  updated_at: string;
}

export interface ServiceRecordInput {
  vehicle_id: string;
  service_date: string;
  odometer_reading: number;
  service_type: string;
  description?: string | null;
  cost: number;
  next_service_date?: string | null;
  next_service_odometer?: number | null;
}

export interface ServiceRecordWithVehicle extends ServiceRecord {
  vehicle?: Vehicle;
}

export interface Reminder {
  vehicle: Vehicle;
  record: ServiceRecord | null;
  type: 'date' | 'odometer';
  targetDate?: string;
  targetOdometer?: number;
  daysUntil: number | null;
  kmUntil: number | null;
  status: ReminderStatus;
  label: string;
}
