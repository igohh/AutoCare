import { useCallback, useEffect, useMemo, useState } from 'react';
import { BarChart3, Wrench } from 'lucide-react';
import { Link } from '@/lib/router';
import { Alert, Badge, Card, CardHeader, EmptyState, PageHeader, Spinner } from '@/components/ui';
import { fetchServiceRecords, fetchVehicles } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import type { ServiceRecordWithVehicle, Vehicle } from '@/lib/types';
import { costByType, formatCurrency, formatDate, formatOdometer, monthlyExpenses } from '@/lib/utils';

export default function ReportsPage() {
  const { user } = useAuth();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [records, setRecords] = useState<ServiceRecordWithVehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [vs, recs] = await Promise.all([fetchVehicles(), fetchServiceRecords()]);
      setVehicles(vs);
      setRecords(recs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load reports.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) void load();
  }, [user, load]);

  const monthly = useMemo(() => monthlyExpenses(records, 6), [records]);
  const byType = useMemo(() => costByType(records), [records]);
  const totalCost = useMemo(() => records.reduce((s, r) => s + Number(r.cost), 0), [records]);

  const perVehicle = useMemo(
    () =>
      vehicles
        .map((v) => {
          const vr = records.filter((r) => r.vehicle_id === v.id);
          return {
            vehicle: v,
            count: vr.length,
            total: vr.reduce((s, r) => s + Number(r.cost), 0),
            lastService: vr.length > 0 ? vr.map((r) => r.service_date).sort()[vr.length - 1] : null,
          };
        })
        .sort((a, b) => b.total - a.total),
    [vehicles, records],
  );

  if (loading) return <Spinner label="Loading reports…" />;
  if (error) return <Alert>{error}</Alert>;

  if (records.length === 0) {
    return (
      <>
        <PageHeader title="Reports" description="Maintenance expenses and service history." />
        <Card>
          <EmptyState
            icon={<BarChart3 className="h-6 w-6" />}
            title="No data to report yet"
            description="Once you log service records, expense summaries and charts appear here."
            action={
              <Link
                to="/vehicles"
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-blue-700"
              >
                Get Started
              </Link>
            }
          />
        </Card>
      </>
    );
  }

  const maxMonthly = Math.max(...monthly.map((m) => m.total), 1);
  const maxType = Math.max(...byType.map((t) => t.total), 1);

  return (
    <>
      <PageHeader title="Reports" description="Maintenance expenses and service history across your fleet." />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Total Maintenance Spend</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{formatCurrency(totalCost)}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Service Records</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{records.length}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Average per Service</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {formatCurrency(records.length > 0 ? totalCost / records.length : 0)}
          </p>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Monthly Expenses" subtitle="Total service costs over the last 6 months" />
          <div className="px-5 pb-5 pt-4">
            <div className="flex h-48 items-end justify-between gap-2 sm:gap-4">
              {monthly.map((m) => (
                <div key={m.month} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                  <span className="text-[10px] font-semibold text-slate-600">
                    {m.total > 0 ? formatCurrency(m.total) : ''}
                  </span>
                  <div
                    className="w-full max-w-[48px] rounded-t-md bg-blue-500 transition-all hover:bg-blue-600"
                    style={{ height: `${Math.max((m.total / maxMonthly) * 100, m.total > 0 ? 4 : 1)}%` }}
                    title={`${m.label}: ${formatCurrency(m.total)}`}
                  />
                  <span className="text-[10px] text-slate-400">{m.label}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader title="Spending by Service Type" subtitle="Where your maintenance budget goes" />
          <div className="space-y-3 px-5 pb-5 pt-4">
            {byType.map((t) => (
              <div key={t.type}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700">{t.type}</span>
                  <span className="text-slate-500">{formatCurrency(t.total)}</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-blue-500"
                    style={{ width: `${Math.max((t.total / maxType) * 100, 2)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card className="mt-6 overflow-hidden">
        <CardHeader title="Service History" subtitle="Every maintenance record, most recent first" />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3 font-medium">Date</th>
                <th className="px-5 py-3 font-medium">Vehicle</th>
                <th className="px-5 py-3 font-medium">Service</th>
                <th className="px-5 py-3 font-medium">Odometer</th>
                <th className="px-5 py-3 font-medium text-right">Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[...records]
                .sort((a, b) => b.service_date.localeCompare(a.service_date))
                .map((r) => (
                  <tr key={r.id} className="transition-colors hover:bg-slate-50">
                    <td className="px-5 py-3.5 text-slate-600">{formatDate(r.service_date)}</td>
                    <td className="px-5 py-3.5">
                      <Link to={`/vehicles/${r.vehicle_id}`} className="font-medium text-blue-600 hover:text-blue-700">
                        {r.vehicle ? `${r.vehicle.brand} ${r.vehicle.model}` : '—'}
                      </Link>
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge tone="slate">{r.service_type}</Badge>
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">{formatOdometer(r.odometer_reading)}</td>
                    <td className="px-5 py-3.5 text-right font-semibold text-slate-900">
                      {formatCurrency(Number(r.cost))}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="mt-6">
        <CardHeader title="Expenses by Vehicle" subtitle="Lifetime maintenance cost per vehicle" />
        <ul className="divide-y divide-slate-100">
          {perVehicle.map((row) => (
            <li key={row.vehicle.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                  <Wrench className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <Link
                    to={`/vehicles/${row.vehicle.id}`}
                    className="truncate text-sm font-medium text-blue-600 hover:text-blue-700"
                  >
                    {row.vehicle.brand} {row.vehicle.model}
                  </Link>
                  <p className="truncate text-xs text-slate-500">
                    {row.count} service{row.count === 1 ? '' : 's'}
                    {row.lastService ? ` · last on ${formatDate(row.lastService)}` : ''}
                  </p>
                </div>
              </div>
              <span className="shrink-0 text-sm font-semibold text-slate-900">{formatCurrency(row.total)}</span>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
