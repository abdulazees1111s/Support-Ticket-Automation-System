"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { parseConfig, NormalizedAppConfig } from "@generator/shared";
import { api, AppRecord, GeneratedApp } from "@/lib/api";
import { DynamicForm } from "@/components/DynamicForm";
import { DynamicTable } from "@/components/DynamicTable";
import { useLocale } from "@/components/LocaleProvider";

export default function AppRuntimePage() {
  const params = useParams<{ appId: string }>();
  const { locale, setLocale } = useLocale();
  const [app, setApp] = useState<GeneratedApp | null>(null);
  const [config, setConfig] = useState<NormalizedAppConfig | null>(null);
  const [records, setRecords] = useState<AppRecord[]>([]);
  const [csv, setCsv] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [importResult, setImportResult] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    try {
      const nextApp = await api<GeneratedApp>(`/apps/${params.appId}`);
      const nextConfig = parseConfig(nextApp.config);
      setApp(nextApp);
      setConfig(nextConfig);
      setRecords(await api<AppRecord[]>(`/api/${nextConfig.resource}`));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load app.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [params.appId]);

  async function createRecord(data: Record<string, unknown>) {
    if (!config) return;
    await api(`/api/${config.resource}`, { method: "POST", body: JSON.stringify(data) });
    setRecords(await api<AppRecord[]>(`/api/${config.resource}`));
  }

  async function deleteRecord(id: string) {
    if (!config) return;
    await api(`/api/${config.resource}/${id}`, { method: "DELETE" });
    setRecords((current) => current.filter((record) => record.id !== id));
  }

  async function importCsv() {
    if (!config || !app) return;
    const result = await api<{ accepted: number; rejected: unknown[] }>(`/apps/${app.id}/import/csv`, {
      method: "POST",
      body: JSON.stringify({ csv })
    });
    setImportResult(`${result.accepted} rows imported, ${result.rejected.length} rejected.`);
    setRecords(await api<AppRecord[]>(`/api/${config.resource}`));
  }

  if (loading) return <main className="mx-auto max-w-6xl px-4 py-6">Loading app...</main>;
  if (error || !config) return <main className="mx-auto max-w-6xl px-4 py-6 text-red-700">{error ?? "Invalid app config."}</main>;

  const locales = Object.keys(config.locales);

  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <Link href="/" className="text-sm text-mint">Back to generator</Link>
      <header className="mb-6 mt-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold">{config.appName}</h1>
          <p className="text-sm text-slate-600">Dynamic resource: {config.resource}</p>
        </div>
        {config.features.i18n && locales.length > 0 && (
          <select className="max-w-40 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm" value={locale} onChange={(event) => setLocale(event.target.value)}>
            {["en", ...locales.filter((item) => item !== "en")].map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        )}
      </header>

      {config.warnings.length > 0 && (
        <div className="mb-4 rounded-md border border-amber/30 bg-white p-3 text-sm text-amber">
          {config.warnings.map((warning) => <div key={`${warning.code}-${warning.path}`}>{warning.message}</div>)}
        </div>
      )}

      <section className="grid gap-6 lg:grid-cols-[360px_1fr]">
        <div className="space-y-6">
          <div className="rounded-md border border-slate-200 bg-white p-4">
            <h2 className="mb-4 text-lg font-semibold">Create record</h2>
            <DynamicForm config={config} onSubmit={createRecord} />
          </div>

          {config.features.csvImport && (
            <div className="rounded-md border border-slate-200 bg-white p-4">
              <h2 className="mb-4 text-lg font-semibold">CSV import</h2>
              <textarea className="h-36 rounded-md border border-slate-300 p-3 font-mono text-sm" value={csv} onChange={(event) => setCsv(event.target.value)} placeholder={config.fields.map((field) => field.name).join(",")} />
              <button onClick={importCsv} className="mt-3 rounded-md bg-mint px-3 py-2 text-sm font-semibold text-white">Import CSV</button>
              {importResult && <p className="mt-2 text-sm text-slate-600">{importResult}</p>}
            </div>
          )}
        </div>

        <DynamicTable config={config} records={records} loading={false} error={null} onDelete={deleteRecord} />
      </section>
    </main>
  );
}
