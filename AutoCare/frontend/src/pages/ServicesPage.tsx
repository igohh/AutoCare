import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Wrench, Plus, Pencil, Trash2 } from 'lucide-react';
import { Link } from '@/lib/router';
import {
  Alert,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  Spinner,
  Textarea,
} from '@/components/ui';
import {
  createServiceRecord,
  deleteServiceRecord,
  fetchServiceRecords,
  fetchVehicles,
  updateServiceRecord,
} from '@/lib/api';
import { SERVICE_TYPES } from '@/lib/types';
import type { ServiceRecord, ServiceRecordWithVehicle, Vehicle } from '@/lib/types';
import { formatCurrency, formatDate, formatOdometer, todayISO, validateServiceInput } from '@/lib/utils';

interface FormState {
  vehicle_id: string;
  service_date: string;
  odometer_reading: string;
  service_type: string;
  description: string;
  cost: string;
  next_service_date: string;
  next_service_odometer: string;
}

const emptyForm: FormState = {
  vehicle_id: '',
  service_date: '',
  odometer_reading: '',
  service_type: '',
  description: '',
  cost: '',
  next_service_date: '',
  next_service_odometer: '',
};

export default function ServicesPage() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [records, setRecords] = useState<ServiceRecordWithVehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [filterVehicle, setFilterVehicle] = useState('');
  const [filterType, setFilterType] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ServiceRecord | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleting, setDeleting] = useState<ServiceRecord | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [vs, recs] = await Promise.all([fetchVehicles(), fetchServiceRecords()]);
      setVehicles(vs);
      setRecords(recs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load service records.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openAdd = () => {
    setEditing(null);
    setForm({ ...emptyForm, vehicle_id: filterVehicle });
    setFormErrors({});
    setServerError(null);
    setModalOpen(true);
  };

  const openEdit = (r: ServiceRecord) => {
    setEditing(r);
    setForm({
      vehicle_id: r.vehicle_id,
      service_date: r.service_date,
      odometer_reading: String(r.odometer_reading),
      service_type: r.service_type,
      description: r.description ?? '',
      cost: String(r.cost),
      next_service_date: r.next_service_date ?? '',
      next_service_odometer: r.next_service_odometer === null ? '' : String(r.next_service_odometer),
    });
    setFormErrors({});
    setServerError(null);
    setModalOpen(true);
  };

  const setField = (field: keyof FormState, value: string) => {
    setForm((f) => ({ ...f, [field]: value }));
    setFormErrors((e) => {
      if (!e[field]) return e;
      const next = { ...e };
      delete next[field];
      return next;
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError(null);
    const errors = validateServiceInput(form);
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSaving(true);
    try {
      const payload = {
        vehicle_id: form.vehicle_id,
        service_date: form.service_date,
        odometer_reading: Number(form.odometer_reading),
        service_type: form.service_type,
        description: form.description.trim() || null,
        cost: Number(form.cost),
        next_service_date: form.next_service_date || null,
        next_service_odometer: form.next_service_odometer ? Number(form.next_service_odometer) : null,
      };
      if (editing) {
        await updateServiceRecord(editing.id, payload);
      } else {
        await createServiceRecord(payload);
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Failed to save service record.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setDeleteLoading(true);
    setError(null);
    try {
      await deleteServiceRecord(deleting.id);
      setDeleting(null);
      await load();
    } catch (err) {
      setDeleting(null);
      setError(err instanceof Error ? err.message : 'Failed to delete service record.');
    } finally {
      setDeleteLoading(false);
    }
  };

  const visible = records.filter((r) => {
    if (filterVehicle && r.vehicle_id !== filterVehicle) return false;
    if (filterType && r.service_type !== filterType) return false;
    return true;
  });

  const vehicleName = (r: ServiceRecordWithVehicle) =>
    r.vehicle ? `${r.vehicle.brand} ${r.vehicle.model}` : 'Unknown vehicle';

  return (
    <>
      <PageHeader
        title="Service Records"
        description="All maintenance activity across your vehicles."
        action={
          <Button onClick={openAdd} disabled={vehicles.length === 0}>
            <Plus className="h-4 w-4" />
            Add Record
          </Button>
        }
      />

      {error && (
        <div className="mb-4">
          <Alert>{error}</Alert>
        </div>
      )}

      {loading ? (
        <Spinner label="Loading service records…" />
      ) : vehicles.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Wrench className="h-6 w-6" />}
            title="Add a vehicle first"
            description="Service records belong to vehicles. Add a vehicle, then log its maintenance here."
            action={
              <Link
                to="/vehicles"
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-blue-700"
              >
                Go to Vehicles
              </Link>
            }
          />
        </Card>
      ) : (
        <>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Select
              value={filterVehicle}
              onChange={(e) => setFilterVehicle(e.target.value)}
              className="sm:max-w-xs"
              aria-label="Filter by vehicle"
            >
              <option value="">All vehicles</option>
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.brand} {v.model} ({v.registration_number})
                </option>
              ))}
            </Select>
            <Select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="sm:max-w-xs"
              aria-label="Filter by service type"
            >
              <option value="">All service types</option>
              {SERVICE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </Select>
            <span className="text-xs text-slate-400 sm:ml-auto">
              {visible.length} of {records.length} record{records.length === 1 ? '' : 's'}
            </span>
          </div>

          {visible.length === 0 ? (
            <Card>
              <EmptyState
                icon={<Wrench className="h-6 w-6" />}
                title={records.length === 0 ? 'No service records yet' : 'No records match your filters'}
                description={
                  records.length === 0
                    ? 'Log your first maintenance visit to start building service history.'
                    : 'Try changing or clearing the filters above.'
                }
                action={
                  records.length === 0 ? (
                    <Button onClick={openAdd}>
                      <Plus className="h-4 w-4" />
                      Add Record
                    </Button>
                  ) : undefined
                }
              />
            </Card>
          ) : (
            <Card className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-medium">Date</th>
                    <th className="px-5 py-3 font-medium">Vehicle</th>
                    <th className="px-5 py-3 font-medium">Service</th>
                    <th className="px-5 py-3 font-medium">Odometer</th>
                    <th className="px-5 py-3 font-medium">Next Due</th>
                    <th className="px-5 py-3 font-medium text-right">Cost</th>
                    <th className="px-5 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visible.map((r) => (
                    <tr key={r.id} className="transition-colors hover:bg-slate-50">
                      <td className="px-5 py-3.5 text-slate-600">{formatDate(r.service_date)}</td>
                      <td className="px-5 py-3.5">
                        <Link to={`/vehicles/${r.vehicle_id}`} className="font-medium text-blue-600 hover:text-blue-700">
                          {vehicleName(r)}
                        </Link>
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-slate-900">{r.service_type}</p>
                        {r.description && <p className="max-w-[220px] truncate text-xs text-slate-400">{r.description}</p>}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">{formatOdometer(r.odometer_reading)}</td>
                      <td className="px-5 py-3.5 text-slate-600">
                        {r.next_service_date ? (
                          <Badge tone="blue">{formatDate(r.next_service_date)}</Badge>
                        ) : r.next_service_odometer !== null ? (
                          <Badge tone="blue">{formatOdometer(r.next_service_odometer)}</Badge>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right font-semibold text-slate-900">
                        {formatCurrency(Number(r.cost))}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex justify-end gap-1.5">
                          <Button variant="ghost" onClick={() => openEdit(r)} title="Edit record" className="!p-2">
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            onClick={() => setDeleting(r)}
                            title="Delete record"
                            className="!p-2 !text-red-600 hover:!bg-red-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}
        </>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Service Record' : 'Add Service Record'} wide>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {serverError && <Alert>{serverError}</Alert>}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Vehicle" required error={formErrors.vehicle_id}>
              <Select
                value={form.vehicle_id}
                onChange={(e) => setField('vehicle_id', e.target.value)}
                hasError={!!formErrors.vehicle_id}
              >
                <option value="">Select vehicle…</option>
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.brand} {v.model} ({v.registration_number})
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Service type" required error={formErrors.service_type}>
              <Select
                value={form.service_type}
                onChange={(e) => setField('service_type', e.target.value)}
                hasError={!!formErrors.service_type}
              >
                <option value="">Select service type…</option>
                {SERVICE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Service date" required error={formErrors.service_date}>
              <Input
                type="date"
                value={form.service_date}
                max={todayISO()}
                onChange={(e) => setField('service_date', e.target.value)}
                hasError={!!formErrors.service_date}
              />
            </Field>
            <Field label="Odometer reading (km)" required error={formErrors.odometer_reading}>
              <Input
                type="number"
                min={0}
                step={1}
                value={form.odometer_reading}
                onChange={(e) => setField('odometer_reading', e.target.value)}
                placeholder="e.g. 46200"
                hasError={!!formErrors.odometer_reading}
              />
            </Field>
            <Field label="Cost" required error={formErrors.cost}>
              <Input
                type="number"
                min={0}
                step="0.01"
                value={form.cost}
                onChange={(e) => setField('cost', e.target.value)}
                placeholder="e.g. 89.99"
                hasError={!!formErrors.cost}
              />
            </Field>
            <Field label="Next service due (date)" error={formErrors.next_service_date} hint="Optional — powers date reminders">
              <Input
                type="date"
                value={form.next_service_date}
                onChange={(e) => setField('next_service_date', e.target.value)}
                hasError={!!formErrors.next_service_date}
              />
            </Field>
            <Field
              label="Next service due (odometer km)"
              error={formErrors.next_service_odometer}
              hint="Optional — powers mileage reminders"
            >
              <Input
                type="number"
                min={0}
                step={1}
                value={form.next_service_odometer}
                onChange={(e) => setField('next_service_odometer', e.target.value)}
                placeholder="e.g. 55000"
                hasError={!!formErrors.next_service_odometer}
              />
            </Field>
          </div>
          <Field label="Description" error={formErrors.description}>
            <Textarea
              rows={3}
              value={form.description}
              onChange={(e) => setField('description', e.target.value)}
              placeholder="Notes about the work performed…"
            />
          </Field>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? 'Save Changes' : 'Add Record'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        title="Delete service record"
        message={`Delete the ${deleting?.service_type ?? ''} record from ${formatDate(deleting?.service_date ?? '')}? This cannot be undone.`}
        loading={deleteLoading}
        onConfirm={handleDelete}
        onCancel={() => setDeleting(null)}
      />
    </>
  );
}
