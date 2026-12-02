import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Wrench, Plus, Pencil, Trash2, ArrowLeft } from 'lucide-react';
import { Link, useRouter } from '@/lib/router';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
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
  fetchVehicle,
  fetchVehicleServiceRecords,
  updateServiceRecord,
} from '@/lib/api';
import { SERVICE_TYPES } from '@/lib/types';
import type { ServiceRecord, Vehicle } from '@/lib/types';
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

const emptyForm = (vehicleId: string): FormState => ({
  vehicle_id: vehicleId,
  service_date: '',
  odometer_reading: '',
  service_type: '',
  description: '',
  cost: '',
  next_service_date: '',
  next_service_odometer: '',
});

export default function VehicleDetailPage({ vehicleId }: { vehicleId: string }) {
  const { navigate } = useRouter();
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [records, setRecords] = useState<ServiceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ServiceRecord | null>(null);
  const [form, setForm] = useState<FormState>(() => emptyForm(vehicleId));
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleting, setDeleting] = useState<ServiceRecord | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [v, recs] = await Promise.all([fetchVehicle(vehicleId), fetchVehicleServiceRecords(vehicleId)]);
      if (!v) {
        setNotFound(true);
        return;
      }
      setVehicle(v);
      setRecords(recs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load vehicle.');
    } finally {
      setLoading(false);
    }
  }, [vehicleId]);

  useEffect(() => {
    if (vehicleId) void load();
  }, [vehicleId, load]);

  const openAdd = () => {
    setEditing(null);
    setForm(emptyForm(vehicleId));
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
        vehicle_id: vehicleId,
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

  if (loading) return <Spinner label="Loading vehicle…" />;

  if (notFound) {
    return (
      <Card>
        <EmptyState
          icon={<Wrench className="h-6 w-6" />}
          title="Vehicle not found"
          description="This vehicle doesn't exist or belongs to another account."
          action={
            <Button onClick={() => navigate('/vehicles')}>
              <ArrowLeft className="h-4 w-4" />
              Back to Vehicles
            </Button>
          }
        />
      </Card>
    );
  }

  if (error && !vehicle) return <Alert>{error}</Alert>;
  if (!vehicle) return null;

  const totalCost = records.reduce((sum, r) => sum + Number(r.cost), 0);
  const sorted = [...records].sort((a, b) => b.service_date.localeCompare(a.service_date));

  return (
    <>
      <button
        onClick={() => navigate('/vehicles')}
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition-colors hover:text-slate-800"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to vehicles
      </button>

      <PageHeader
        title={`${vehicle.brand} ${vehicle.model}`}
        description={`Registration ${vehicle.registration_number}`}
      />

      {error && (
        <div className="mb-4">
          <Alert>{error}</Alert>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1 h-fit">
          <CardHeader title="Vehicle Information" />
          <dl className="divide-y divide-slate-100 px-5">
            {[
              ['Brand', vehicle.brand],
              ['Model', vehicle.model],
              ['Fuel Type', vehicle.fuel_type],
              ['Purchase Date', formatDate(vehicle.purchase_date)],
              ['Current Odometer', formatOdometer(vehicle.current_odometer)],
              ['Total Services', String(records.length)],
              ['Total Spent', formatCurrency(totalCost)],
            ].map(([label, value]) => (
              <div key={label} className="flex items-center justify-between gap-4 py-3">
                <dt className="text-sm text-slate-500">{label}</dt>
                <dd className="text-sm font-medium text-slate-900">{value}</dd>
              </div>
            ))}
          </dl>
        </Card>

        <Card className="lg:col-span-2 overflow-hidden">
          <CardHeader
            title="Service History"
            subtitle={`${records.length} record${records.length === 1 ? '' : 's'}`}
            action={
              <Button onClick={openAdd} className="!px-3 !py-1.5 !text-xs">
                <Plus className="h-3.5 w-3.5" />
                Add Service
              </Button>
            }
          />
          {sorted.length === 0 ? (
            <EmptyState
              icon={<Wrench className="h-6 w-6" />}
              title="No service records"
              description="Log the first maintenance visit for this vehicle."
              action={
                <Button onClick={openAdd}>
                  <Plus className="h-4 w-4" />
                  Add Service Record
                </Button>
              }
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {sorted.map((r) => (
                <li key={r.id} className="px-5 py-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900">{r.service_type}</p>
                        <Badge tone="slate">{formatDate(r.service_date)}</Badge>
                      </div>
                      {r.description && <p className="mt-1 text-xs text-slate-500">{r.description}</p>}
                      <p className="mt-1.5 text-xs text-slate-500">
                        Odometer: {formatOdometer(r.odometer_reading)}
                        {(r.next_service_date || r.next_service_odometer !== null) && (
                          <>
                            {' '}· Next due:{' '}
                            {r.next_service_date ? formatDate(r.next_service_date) : ''}
                            {r.next_service_odometer !== null
                              ? `${r.next_service_date ? ' or ' : ''}${formatOdometer(r.next_service_odometer)}`
                              : ''}
                          </>
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="mr-1 text-sm font-semibold text-slate-900">{formatCurrency(Number(r.cost))}</span>
                      <Button variant="ghost" onClick={() => openEdit(r)} title="Edit record" className="!p-2">
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        onClick={() => setDeleting(r)}
                        title="Delete record"
                        className="!p-2 !text-red-600 hover:!bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Service Record' : 'Add Service Record'}
        wide
      >
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {serverError && <Alert>{serverError}</Alert>}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
