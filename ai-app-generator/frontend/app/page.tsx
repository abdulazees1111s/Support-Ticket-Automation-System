"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Plus, Upload } from "lucide-react";
import { parseConfig } from "@generator/shared";
import { api, GeneratedApp } from "@/lib/api";
import { NotificationsBell } from "@/components/NotificationsBell";

const starterConfig = JSON.stringify({
  appName: "Task Manager",
  fields: [
    { name: "title", type: "text", required: true },
    { name: "status", type: "dropdown", options: ["todo", "done"] }
  ],
  features: { csvImport: true, i18n: true, notifications: true }
}, null, 2);

export default function HomePage() {
  const [apps, setApps] = useState<GeneratedApp[]>([]);
  const [configText, setConfigText] = useState(starterConfig);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function loadApps() {
    setLoading(true);
    try {
      setApps(await api<GeneratedApp[]>("/apps"));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load apps. Sign in first.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadApps();
  }, []);

  async function createApp() {
    try {
      const parsed = JSON.parse(configText);
      await api<GeneratedApp>("/apps", { method: "POST", body: JSON.stringify(parsed) });
      await loadApps();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid JSON config.");
    }
  }

  const preview = (() => {
    try {
      return parseConfig(JSON.parse(configText));
    } catch {
      return null;
    }
  })();

  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold">AI App Generator</h1>
          <p className="text-sm text-slate-600">Paste a JSON config, get a dynamic app runtime.</p>
        </div>
        <div className="flex items-center gap-2">
          <NotificationsBell />
          <Link className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm" href="/login">Login</Link>
        </div>
      </header>

      <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Config input</h2>
            <button onClick={createApp} className="inline-flex items-center gap-2 rounded-md bg-ink px-3 py-2 text-sm font-semibold text-white">
              <Plus size={16} /> Generate app
            </button>
          </div>
          <textarea className="h-[420px] rounded-md border border-slate-300 bg-white p-3 font-mono text-sm" value={configText} onChange={(event) => setConfigText(event.target.value)} />
          {preview?.warnings.length ? <p className="text-sm text-amber">{preview.warnings.length} config warning(s) will be handled with fallbacks.</p> : null}
          {error && <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        </div>

        <div className="space-y-3">
          <h2 className="text-lg font-semibold">Generated apps</h2>
          {loading && <div className="rounded-md bg-white p-4 text-sm">Loading apps...</div>}
          {!loading && apps.length === 0 && <div className="rounded-md bg-white p-4 text-sm text-slate-600">No apps generated yet.</div>}
          {apps.map((app) => (
            <Link key={app.id} href={`/apps/${app.id}`} className="block rounded-md border border-slate-200 bg-white p-4 hover:border-mint">
              <div className="flex items-center gap-2 text-lg font-semibold"><Upload size={18} /> {app.name}</div>
              <p className="text-sm text-slate-500">Resource: {app.resource}</p>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
