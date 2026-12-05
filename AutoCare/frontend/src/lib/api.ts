import type { ServiceRecord, ServiceRecordInput, ServiceRecordWithVehicle, Vehicle, VehicleInput } from '@/lib/types';

const configuredApiUrl = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '');
export const API_URL = configuredApiUrl
  ? configuredApiUrl.endsWith('/api')
    ? configuredApiUrl
    : `${configuredApiUrl}/api`
  : '/api';

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('auth_token');
  const headers = new Headers(options.headers);
  headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const response = await fetch(`${API_URL}${path}`, { ...options, headers });
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const body = await response.json();
      message = body.error || message;
    } catch {
      // Keep the HTTP status fallback.
    }
    throw new Error(message);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export async function fetchVehicles(): Promise<Vehicle[]> {
  return request<Vehicle[]>('/vehicles');
}

export async function fetchVehicle(id: string): Promise<Vehicle | null> {
  return request<Vehicle>(`/vehicles/${id}`).catch((error) => {
    if (error.message.includes('404')) return null;
    throw error;
  });
}

export async function createVehicle(input: VehicleInput): Promise<Vehicle> {
  return request<Vehicle>('/vehicles', { method: 'POST', body: JSON.stringify(input) });
}

export async function updateVehicle(id: string, input: VehicleInput): Promise<Vehicle> {
  return request<Vehicle>(`/vehicles/${id}`, { method: 'PUT', body: JSON.stringify(input) });
}

export async function deleteVehicle(id: string): Promise<void> {
  return request<void>(`/vehicles/${id}`, { method: 'DELETE' });
}

export async function fetchServiceRecords(): Promise<ServiceRecordWithVehicle[]> {
  return request<ServiceRecordWithVehicle[]>('/service-records');
}

export async function fetchVehicleServiceRecords(vehicleId: string): Promise<ServiceRecord[]> {
  return request<ServiceRecord[]>(`/service-records?vehicle_id=${encodeURIComponent(vehicleId)}`);
}

export async function createServiceRecord(input: ServiceRecordInput): Promise<ServiceRecord> {
  return request<ServiceRecord>('/service-records', { method: 'POST', body: JSON.stringify(input) });
}

export async function updateServiceRecord(id: string, input: ServiceRecordInput): Promise<ServiceRecord> {
  return request<ServiceRecord>(`/service-records/${id}`, { method: 'PUT', body: JSON.stringify(input) });
}

export async function deleteServiceRecord(id: string): Promise<void> {
  return request<void>(`/service-records/${id}`, { method: 'DELETE' });
}
