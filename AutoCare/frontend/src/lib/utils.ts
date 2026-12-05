import { FUEL_TYPES, SERVICE_TYPES } from '@/lib/types';
import type { Reminder, ReminderStatus, ServiceRecord, Vehicle } from '@/lib/types';

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(value || 0);
}

export function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  const d = new Date(`${dateStr.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

export function formatOdometer(km: number | null | undefined): string {
  if (km === null || km === undefined) return '—';
  return `${new Intl.NumberFormat('en-US').format(km)} km`;
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat('en-US').format(n || 0);
}

export function todayISO(): string {
  const d = new Date();
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 10);
}

export function daysBetween(fromISO: string, toISO: string): number {
  const a = new Date(`${fromISO.slice(0, 10)}T00:00:00`).getTime();
  const b = new Date(`${toISO.slice(0, 10)}T00:00:00`).getTime();
  return Math.round((b - a) / 86400000);
}

export function validateVehicleInput(input: {
  registration_number: string;
  brand: string;
  model: string;
  fuel_type: string;
  purchase_date: string;
  current_odometer: string;
}): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!input.registration_number.trim()) errors.registration_number = 'Registration number is required.';
  else if (input.registration_number.trim().length > 20) errors.registration_number = 'Must be 20 characters or fewer.';
  if (!input.brand.trim()) errors.brand = 'Brand is required.';
  if (!input.model.trim()) errors.model = 'Model is required.';
  if (!FUEL_TYPES.includes(input.fuel_type as never)) errors.fuel_type = 'Select a fuel type.';
  if (!input.purchase_date) errors.purchase_date = 'Purchase date is required.';
  else if (input.purchase_date > todayISO()) errors.purchase_date = 'Purchase date cannot be in the future.';
  const odo = Number(input.current_odometer);
  if (!input.current_odometer.trim()) errors.current_odometer = 'Odometer reading is required.';
  else if (!Number.isFinite(odo) || !Number.isInteger(odo) || odo < 0) {
    errors.current_odometer = 'Enter a whole number of 0 or more.';
  }
  return errors;
}

export function validateServiceInput(input: {
  vehicle_id: string;
  service_date: string;
  odometer_reading: string;
  service_type: string;
  cost: string;
  next_service_date: string;
  next_service_odometer: string;
}): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!input.vehicle_id) errors.vehicle_id = 'Select a vehicle.';
  if (!input.service_date) errors.service_date = 'Service date is required.';
  else if (input.service_date > todayISO()) errors.service_date = 'Service date cannot be in the future.';
  const odo = Number(input.odometer_reading);
  if (!input.odometer_reading.trim()) errors.odometer_reading = 'Odometer reading is required.';
  else if (!Number.isFinite(odo) || !Number.isInteger(odo) || odo < 0) {
    errors.odometer_reading = 'Enter a whole number of 0 or more.';
  }
  if (!input.service_type) errors.service_type = 'Select a service type.';
  else if (!SERVICE_TYPES.includes(input.service_type as never)) errors.service_type = 'Invalid service type.';
  const cost = Number(input.cost);
  if (!input.cost.trim()) errors.cost = 'Cost is required.';
  else if (!Number.isFinite(cost) || cost < 0) errors.cost = 'Enter a valid amount of 0 or more.';

  if (input.next_service_date && input.service_date && input.next_service_date <= input.service_date) {
    errors.next_service_date = 'Next due date must be after the service date.';
  }
  if (input.next_service_odometer.trim()) {
    const nextOdo = Number(input.next_service_odometer);
    if (!Number.isFinite(nextOdo) || !Number.isInteger(nextOdo) || nextOdo < 0) {
      errors.next_service_odometer = 'Enter a whole number of 0 or more.';
    } else if (odo && nextOdo <= odo) {
      errors.next_service_odometer = 'Must be greater than the current odometer reading.';
    }
  }
  return errors;
}

export function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

const DUE_SOON_DAYS = 30;
const DUE_SOON_KM = 1000;

export function computeReminder(vehicle: Vehicle, records: ServiceRecord[]): Reminder | null {
  if (records.length === 0) {
    return {
      vehicle,
      record: null,
      type: 'date',
      daysUntil: null,
      kmUntil: null,
      status: 'none',
      label: `No service history for ${vehicle.brand} ${vehicle.model} yet — schedule the first service.`,
    };
  }

  const latest = [...records].sort(
    (a, b) => b.service_date.localeCompare(a.service_date) || b.odometer_reading - a.odometer_reading,
  )[0];

  let status: ReminderStatus = 'ok';
  let label = '';
  let daysUntil: number | null = null;
  let kmUntil: number | null = null;
  let type: 'date' | 'odometer' = 'date';

  if (latest.next_service_date) {
    daysUntil = daysBetween(todayISO(), latest.next_service_date);
    type = 'date';
    if (daysUntil < 0) {
      status = 'overdue';
      label = `Service overdue by ${Math.abs(daysUntil)} day${Math.abs(daysUntil) === 1 ? '' : 's'} (due ${formatDate(latest.next_service_date)}).`;
    } else if (daysUntil <= DUE_SOON_DAYS) {
      status = 'due_soon';
      label = `Service due in ${daysUntil} day${daysUntil === 1 ? '' : 's'} (${formatDate(latest.next_service_date)}).`;
    } else {
      label = `Next service on ${formatDate(latest.next_service_date)}.`;
    }
  }

  if (latest.next_service_odometer !== null) {
    kmUntil = latest.next_service_odometer - vehicle.current_odometer;
    let odoStatus: ReminderStatus;
    if (kmUntil <= 0) {
      odoStatus = 'overdue';
      label = `Odometer service overdue — due at ${formatOdometer(latest.next_service_odometer)} (now ${formatOdometer(vehicle.current_odometer)}).`;
    } else if (kmUntil <= DUE_SOON_KM) {
      odoStatus = 'due_soon';
      label = `Odometer service due within ${formatNumber(kmUntil)} km (at ${formatOdometer(latest.next_service_odometer)}).`;
    } else {
      odoStatus = 'ok';
      if (status !== 'overdue' && status !== 'due_soon') {
        label = `Next service at ${formatOdometer(latest.next_service_odometer)}.`;
      }
    }
    if (odoStatus === 'overdue') {
      status = 'overdue';
      type = 'odometer';
      if (latest.next_service_date && daysUntil !== null && daysUntil < 0) {
        label = `Service overdue — due ${formatDate(latest.next_service_date)} and at ${formatOdometer(latest.next_service_odometer)}.`;
      }
    } else if (odoStatus === 'due_soon' && status !== 'overdue') {
      status = 'due_soon';
      type = 'odometer';
    }
  }

  return { vehicle, record: latest, type, targetDate: latest.next_service_date ?? undefined, targetOdometer: latest.next_service_odometer ?? undefined, daysUntil, kmUntil, status, label };
}

export function summarizeReminders(reminders: Reminder[]): { overdue: number; dueSoon: number } {
  return {
    overdue: reminders.filter((r) => r.status === 'overdue').length,
    dueSoon: reminders.filter((r) => r.status === 'due_soon').length,
  };
}

export interface MonthlyExpense {
  month: string;
  label: string;
  total: number;
}

export function monthlyExpenses(records: ServiceRecord[], months = 6): MonthlyExpense[] {
  const buckets = new Map<string, number>();
  const now = new Date();
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    buckets.set(key, 0);
  }
  for (const r of records) {
    const key = r.service_date.slice(0, 7);
    if (buckets.has(key)) {
      buckets.set(key, (buckets.get(key) ?? 0) + Number(r.cost));
    }
  }
  return Array.from(buckets.entries()).map(([month, total]) => {
    const [y, m] = month.split('-');
    const label = new Date(Number(y), Number(m) - 1, 1).toLocaleDateString('en-US', {
      month: 'short',
      year: '2-digit',
    });
    return { month, label, total };
  });
}

export function costByType(records: ServiceRecord[]): { type: string; total: number }[] {
  const totals = new Map<string, number>();
  for (const r of records) {
    totals.set(r.service_type, (totals.get(r.service_type) ?? 0) + Number(r.cost));
  }
  return Array.from(totals.entries())
    .map(([type, total]) => ({ type, total }))
    .sort((a, b) => b.total - a.total);
}
