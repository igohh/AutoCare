import { useCallback, useEffect, useState } from 'react';
import { Car, Wrench, AlertTriangle, IndianRupee, Plus, ArrowRight } from 'lucide-react';
import { Link, useRouter } from '@/lib/router';
import { Badge, Button, Card, CardHeader, EmptyState, PageHeader, Spinner } from '@/components/ui';
import { fetchServiceRecords, fetchVehicles } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { Alert } from '@/components/ui';
import type { Reminder, ServiceRecordWithVehicle, Vehicle } from '@/lib/types';
import {
  computeReminder,
  formatCurrency,
  formatDate,
  formatOdometer,
  summarizeReminders,
} from '@/lib/utils';

interface Data {
  vehicles: Vehicle[];
  records: ServiceRecordWithVehicle[];
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { navigate } = useRouter();
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [vehicles, records] = await Promise.all([fetchVehicles(), fetchServiceRecords()]);
      setData({ vehicles, records });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) void load();
  }, [user, load]);

  if (loading) return <Spinner label="Loading dashboard…" />;
  if (error) return <Alert>{error}</Alert>;
  if (!data) return null;

  const reminders: Reminder[] = data.vehicles
    .map((v) => {
      const vehicleRecords = data.records.filter((r) => r.vehicle_id === v.id);
      return computeReminder(v, vehicleRecords);
    })
    .filter((r): r is Reminder => r !== null);

  const { overdue, dueSoon } = summarizeReminders(reminders);
  const totalVehicles = data.vehicles.length;
  const totalCost = data.records.reduce((sum, r) => sum + Number(r.cost), 0);
  const recentRecords = [...data.records]
    .sort(
      (a, b) =>
        b.service_date.localeCompare(a.service_date) ||
        (b.created_at ?? '').localeCompare(a.created_at ?? ''),
    )
    .slice(0, 6);

  const stats = [
    { label: 'Total Vehicles', value: String(totalVehicles), icon: Car, tone: 'bg-blue-50 text-blue-600', to: '/vehicles' },
    { label: 'Upcoming Services', value: String(dueSoon), icon: Wrench, tone: 'bg-amber-50 text-amber-600', to: '/reminders' },
    { label: 'Overdue Services', value: String(overdue), icon: AlertTriangle, tone: 'bg-red-50 text-red-600', to: '/reminders' },
    { label: 'Total Expenses', value: formatCurrency(totalCost), icon: IndianRupee, tone: 'bg-emerald-50 text-emerald-600', to: '/reports' },
  ];

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="An overview of your fleet's maintenance health."
        action={
          <Button onClick={() => navigate('/vehicles')}>
            <Plus className="h-4 w-4" />
            Manage Vehicles
          </Button>
        }
      />

      {totalVehicles === 0 ? (
        <Card>
          <EmptyState
            icon={<Car className="h-6 w-6" />}
            title="No vehicles yet"
            description="Add your first vehicle to start tracking services, expenses, and reminders."
            action={
              <Button onClick={() => navigate('/vehicles')}>
                <Plus className="h-4 w-4" />
                Add Vehicle
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map((s) => {
              const Icon = s.icon;
              return (
                <button key={s.label} onClick={() => navigate(s.to)} className="text-left">
                  <Card className="h-full transition-shadow hover:shadow-md">
                    <div className="flex items-center gap-4 p-5">
                      <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${s.tone}`}>
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium uppercase tracking-wide text-slate-500">{s.label}</p>
                        <p className="mt-0.5 truncate text-2xl font-bold text-slate-900">{s.value}</p>
                      </div>
                    </div>
                  </Card>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader
                title="Attention Needed"
                subtitle="Overdue and upcoming services"
                action={
                  <Link to="/reminders" className="text-xs font-medium text-blue-600 hover:text-blue-700">
                    View all
                  </Link>
                }
              />
              {overdue + dueSoon === 0 ? (
                <EmptyState
                  icon={<Wrench className="h-6 w-6" />}
                  title="All caught up"
                  description="No services are overdue or due within the next 30 days."
                />
              ) : (
                <ul className="divide-y divide-slate-100">
                  {reminders
                    .filter((r) => r.status === 'overdue' || r.status === 'due_soon')
                    .sort((a, b) => priority(a) - priority(b))
                    .slice(0, 4)
                    .map((r) => (
                      <li key={r.vehicle.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900">
                            {r.vehicle.brand} {r.vehicle.model}
                          </p>
                          <p className="truncate text-xs text-slate-500">{r.label}</p>
                        </div>
                        <Badge tone={r.status === 'overdue' ? 'red' : 'amber'}>
                          {r.status === 'overdue' ? 'Overdue' : 'Due soon'}
                        </Badge>
                      </li>
                    ))}
                </ul>
              )}
            </Card>

            <Card>
              <CardHeader
                title="Recent Activity"
                subtitle="Latest maintenance across your vehicles"
                action={
                  <Link to="/services" className="text-xs font-medium text-blue-600 hover:text-blue-700">
                    View all
                  </Link>
                }
              />
              {recentRecords.length === 0 ? (
                <EmptyState
                  icon={<Wrench className="h-6 w-6" />}
                  title="No service records yet"
                  description="Log a maintenance visit to see recent activity here."
                />
              ) : (
                <ul className="divide-y divide-slate-100">
                  {recentRecords.map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">{r.service_type}</p>
                        <p className="truncate text-xs text-slate-500">
                          {r.vehicle ? `${r.vehicle.brand} ${r.vehicle.model} · ` : ''}
                          {formatDate(r.service_date)} · {formatOdometer(r.odometer_reading)}
                        </p>
                      </div>
                      <span className="shrink-0 text-sm font-semibold text-slate-900">{formatCurrency(Number(r.cost))}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <Card>
            <CardHeader
              title="Your Vehicles"
              subtitle={`${totalVehicles} vehicle${totalVehicles === 1 ? '' : 's'} tracked`}
            />
            <ul className="divide-y divide-slate-100">
              {data.vehicles.map((v) => {
                const vehicleCost = data.records
                  .filter((r) => r.vehicle_id === v.id)
                  .reduce((sum, r) => sum + Number(r.cost), 0);
                return (
                  <li key={v.id}>
                    <Link
                      to={`/vehicles/${v.id}`}
                      className="flex items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                          <Car className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900">
                            {v.brand} {v.model}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {v.registration_number} · {formatOdometer(v.current_odometer)}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <span className="text-sm font-semibold text-slate-900">{formatCurrency(vehicleCost)}</span>
                        <ArrowRight className="h-4 w-4 text-slate-400" />
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Card>
        </div>
      )}
    </>
  );
}

function priority(r: Reminder): number {
  return r.status === 'overdue' ? 0 : 1;
}
