import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bell, AlertTriangle, Clock, CheckCircle2, Plus } from 'lucide-react';
import { Link, useRouter } from '@/lib/router';
import { Alert, Badge, Button, Card, EmptyState, PageHeader, Spinner } from '@/components/ui';
import { fetchServiceRecords, fetchVehicles } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import type { Reminder, ServiceRecordWithVehicle, Vehicle } from '@/lib/types';
import { computeReminder, summarizeReminders } from '@/lib/utils';

type Tab = 'all' | 'overdue' | 'due_soon';

export default function RemindersPage() {
  const { user } = useAuth();
  const { navigate } = useRouter();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [records, setRecords] = useState<ServiceRecordWithVehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('all');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [vs, recs] = await Promise.all([fetchVehicles(), fetchServiceRecords()]);
      setVehicles(vs);
      setRecords(recs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load reminders.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) void load();
  }, [user, load]);

  const reminders: Reminder[] = useMemo(
    () =>
      vehicles
        .map((v) => computeReminder(v, records.filter((r) => r.vehicle_id === v.id)))
        .filter((r): r is Reminder => r !== null),
    [vehicles, records],
  );

  const { overdue, dueSoon } = summarizeReminders(reminders);

  const visible = reminders.filter((r) => {
    if (tab === 'overdue') return r.status === 'overdue';
    if (tab === 'due_soon') return r.status === 'due_soon';
    return r.status === 'overdue' || r.status === 'due_soon';
  });

  if (loading) return <Spinner label="Loading reminders…" />;
  if (error) return <Alert>{error}</Alert>;

  const tabs: { key: Tab; label: string; count: number }[] = [
    { key: 'all', label: 'Needs Attention', count: overdue + dueSoon },
    { key: 'overdue', label: 'Overdue', count: overdue },
    { key: 'due_soon', label: 'Due Soon', count: dueSoon },
  ];

  return (
    <>
      <PageHeader
        title="Reminders"
        description="Services that are overdue or coming due, based on dates and odometer readings."
        action={
          vehicles.length > 0 ? (
            <Button variant="secondary" onClick={() => navigate('/services')}>
              <Plus className="h-4 w-4" />
              Log Service
            </Button>
          ) : undefined
        }
      />

      {vehicles.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Bell className="h-6 w-6" />}
            title="No vehicles to remind you about"
            description="Add a vehicle and log its services — reminders appear here automatically."
            action={
              <Button onClick={() => navigate('/vehicles')}>
                <Plus className="h-4 w-4" />
                Add Vehicle
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <div className="mb-5 flex flex-wrap gap-2">
            {tabs.map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                  tab === t.key
                    ? 'bg-slate-900 text-white'
                    : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
                }`}
              >
                {t.label}
                <span
                  className={`rounded-full px-1.5 text-xs ${
                    tab === t.key ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {t.count}
                </span>
              </button>
            ))}
          </div>

          {visible.length === 0 ? (
            <Card>
              <EmptyState
                icon={<CheckCircle2 className="h-6 w-6 text-emerald-500" />}
                title={tab === 'all' ? 'All caught up' : 'Nothing here'}
                description={
                  tab === 'overdue'
                    ? 'No services are overdue. Keep logging services to stay ahead of maintenance.'
                    : 'No services are due within the next 30 days. You are ahead of schedule.'
                }
              />
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {visible
                .sort((a, b) => (a.status === 'overdue' ? -1 : 1) - (b.status === 'overdue' ? -1 : 1))
                .map((r) => (
                  <Card key={r.vehicle.id} className="p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          {r.status === 'overdue' ? (
                            <AlertTriangle className="h-4 w-4 shrink-0 text-red-500" />
                          ) : (
                            <Clock className="h-4 w-4 shrink-0 text-amber-500" />
                          )}
                          <h3 className="truncate text-sm font-semibold text-slate-900">
                            {r.vehicle.brand} {r.vehicle.model}
                          </h3>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {r.vehicle.registration_number} · {r.vehicle.fuel_type}
                        </p>
                      </div>
                      <Badge tone={r.status === 'overdue' ? 'red' : 'amber'}>
                        {r.status === 'overdue' ? 'Overdue' : 'Due soon'}
                      </Badge>
                    </div>

                    <p className="mt-3 text-sm text-slate-700">{r.label}</p>

                    <dl className="mt-4 grid grid-cols-3 gap-3 rounded-lg bg-slate-50 px-3 py-2.5 text-xs">
                      <div>
                        <dt className="text-slate-400">Odometer now</dt>
                        <dd className="font-medium text-slate-700">{r.vehicle.current_odometer.toLocaleString()} km</dd>
                      </div>
                      <div>
                        <dt className="text-slate-400">Last service</dt>
                        <dd className="font-medium text-slate-700">
                          {r.record ? r.record.service_type : 'Never'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-400">Reminder by</dt>
                        <dd className="font-medium text-slate-700">{r.type === 'date' ? 'Date' : 'Mileage'}</dd>
                      </div>
                    </dl>

                    <div className="mt-4 flex gap-2">
                      <Link
                        to={`/vehicles/${r.vehicle.id}`}
                        className="flex-1 rounded-lg bg-blue-600 px-3 py-2 text-center text-xs font-medium text-white transition-colors hover:bg-blue-700"
                      >
                        View Vehicle
                      </Link>
                      <Link
                        to="/services"
                        className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-center text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                      >
                        Log Service
                      </Link>
                    </div>
                  </Card>
                ))}
            </div>
          )}
        </>
      )}
    </>
  );
}
