import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Car, Plus, Pencil, Trash2 } from 'lucide-react';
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
} from '@/components/ui';
import { createVehicle, deleteVehicle, fetchVehicles, updateVehicle } from '@/lib/api';
import { FUEL_TYPES } from '@/lib/types';
import type { Vehicle } from '@/lib/types';
import { formatDate, formatOdometer, todayISO, validateVehicleInput } from '@/lib/utils';

interface FormState {
  registration_number: string;
  brand: string;
  model: string;
  fuel_type: string;
  purchase_date: string;
  current_odometer: string;
}

const emptyForm: FormState = {
  registration_number: '',
  brand: '',
  model: '',
  fuel_type: '',
  purchase_date: '',
  current_odometer: '',
};

export default function VehiclesPage() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Vehicle | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleting, setDeleting] = useState<Vehicle | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setVehicles(await fetchVehicles());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load vehicles.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openAdd = () => {
    setEditing(null);
    setForm(emptyForm);
    setFormErrors({});
    setServerError(null);
    setModalOpen(true);
  };

  const openEdit = (v: Vehicle) => {
    setEditing(v);
    setForm({
      registration_number: v.registration_number,
      brand: v.brand,
      model: v.model,
      fuel_type: v.fuel_type,
      purchase_date: v.purchase_date,
      current_odometer: String(v.current_odometer),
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
    const errors = validateVehicleInput(form);
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSaving(true);
    try {
      const payload = {
        registration_number: form.registration_number.trim(),
        brand: form.brand.trim(),
        model: form.model.trim(),
        fuel_type: form.fuel_type,
        purchase_date: form.purchase_date,
        current_odometer: Number(form.current_odometer),
      };
      if (editing) {
        await updateVehicle(editing.id, payload);
      } else {
        await createVehicle(payload);
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Failed to save vehicle.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setDeleteLoading(true);
    setError(null);
    try {
      await deleteVehicle(deleting.id);
      setDeleting(null);
      await load();
    } catch (err) {
      setDeleting(null);
      setError(err instanceof Error ? err.message : 'Failed to delete vehicle.');
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Vehicles"
        description="Manage your vehicles and their details."
        action={
          <Button onClick={openAdd}>
            <Plus className="h-4 w-4" />
            Add Vehicle
          </Button>
        }
      />

      {error && (
        <div className="mb-4">
          <Alert>{error}</Alert>
        </div>
      )}

      {loading ? (
        <Spinner label="Loading vehicles…" />
      ) : vehicles.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Car className="h-6 w-6" />}
            title="No vehicles yet"
            description="Add your first vehicle to start tracking services and expenses."
            action={
              <Button onClick={openAdd}>
                <Plus className="h-4 w-4" />
                Add Vehicle
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          {/* Mobile cards */}
          <div className="space-y-3 md:hidden">
            {vehicles.map((v) => (
              <Card key={v.id} className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {v.brand} {v.model}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">{v.registration_number}</p>
                  </div>
                  <Badge tone="blue">{v.fuel_type}</Badge>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                  <div>
                    <dt className="text-slate-400">Purchased</dt>
                    <dd className="font-medium text-slate-700">{formatDate(v.purchase_date)}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Odometer</dt>
                    <dd className="font-medium text-slate-700">{formatOdometer(v.current_odometer)}</dd>
                  </div>
                </dl>
                <div className="mt-4 flex gap-2">
                  <Link
                    to={`/vehicles/${v.id}`}
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-center text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    View details
                  </Link>
                  <Button variant="secondary" onClick={() => openEdit(v)} className="!px-3">
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button variant="secondary" onClick={() => setDeleting(v)} className="!px-3 !text-red-600">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </Card>
            ))}
          </div>

          {/* Desktop table */}
          <Card className="hidden overflow-hidden md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Vehicle</th>
                  <th className="px-5 py-3 font-medium">Registration</th>
                  <th className="px-5 py-3 font-medium">Fuel</th>
                  <th className="px-5 py-3 font-medium">Purchased</th>
                  <th className="px-5 py-3 font-medium">Odometer</th>
                  <th className="px-5 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {vehicles.map((v) => (
                  <tr key={v.id} className="transition-colors hover:bg-slate-50">
                    <td className="px-5 py-3.5">
                      <Link to={`/vehicles/${v.id}`} className="font-medium text-blue-600 hover:text-blue-700">
                        {v.brand} {v.model}
                      </Link>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-700">{v.registration_number}</td>
                    <td className="px-5 py-3.5">
                      <Badge tone="slate">{v.fuel_type}</Badge>
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">{formatDate(v.purchase_date)}</td>
                    <td className="px-5 py-3.5 text-slate-600">{formatOdometer(v.current_odometer)}</td>
                    <td className="px-5 py-3.5">
                      <div className="flex justify-end gap-1.5">
                        <Button variant="ghost" onClick={() => openEdit(v)} title="Edit vehicle" className="!p-2">
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          onClick={() => setDeleting(v)}
                          title="Delete vehicle"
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
        </>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Vehicle' : 'Add Vehicle'} wide>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {serverError && <Alert>{serverError}</Alert>}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Registration number" required error={formErrors.registration_number}>
              <Input
                value={form.registration_number}
                onChange={(e) => setField('registration_number', e.target.value)}
                placeholder="e.g. AB-1234"
                hasError={!!formErrors.registration_number}
              />
            </Field>
            <Field label="Fuel type" required error={formErrors.fuel_type}>
              <Select
                value={form.fuel_type}
                onChange={(e) => setField('fuel_type', e.target.value)}
                hasError={!!formErrors.fuel_type}
              >
                <option value="">Select fuel type…</option>
                {FUEL_TYPES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Brand" required error={formErrors.brand}>
              <Input
                value={form.brand}
                onChange={(e) => setField('brand', e.target.value)}
                placeholder="e.g. Toyota"
                hasError={!!formErrors.brand}
              />
            </Field>
            <Field label="Model" required error={formErrors.model}>
              <Input
                value={form.model}
                onChange={(e) => setField('model', e.target.value)}
                placeholder="e.g. Corolla"
                hasError={!!formErrors.model}
              />
            </Field>
            <Field label="Purchase date" required error={formErrors.purchase_date}>
              <Input
                type="date"
                value={form.purchase_date}
                max={todayISO()}
                onChange={(e) => setField('purchase_date', e.target.value)}
                hasError={!!formErrors.purchase_date}
              />
            </Field>
            <Field label="Current odometer (km)" required error={formErrors.current_odometer}>
              <Input
                type="number"
                min={0}
                step={1}
                value={form.current_odometer}
                onChange={(e) => setField('current_odometer', e.target.value)}
                placeholder="e.g. 45000"
                hasError={!!formErrors.current_odometer}
              />
            </Field>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? 'Save Changes' : 'Add Vehicle'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        title="Delete vehicle"
        message={`Delete ${deleting?.brand ?? ''} ${deleting?.model ?? ''} (${deleting?.registration_number ?? ''})? All of its service records will be permanently removed. This cannot be undone.`}
        loading={deleteLoading}
        onConfirm={handleDelete}
        onCancel={() => setDeleting(null)}
      />
    </>
  );
}
