"use client";

import { useMemo, useState } from "react";
import { NormalizedAppConfig } from "@generator/shared";
import { FieldRenderer } from "./FieldRenderer";
import { useLocale } from "./LocaleProvider";

interface Props {
  config: NormalizedAppConfig;
  onSubmit: (data: Record<string, unknown>) => Promise<void>;
}

export function DynamicForm({ config, onSubmit }: Props) {
  const { t } = useLocale();
  const initialData = useMemo(() => Object.fromEntries(config.fields.map((field) => [field.name, field.defaultValue ?? ""])), [config.fields]);
  const [data, setData] = useState<Record<string, unknown>>(initialData);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await onSubmit(data);
      setData(initialData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save record.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {config.fields.map((field) => {
        const label = t(config.locales, field.name, field.label);
        return (
          <div key={field.name} className="space-y-1">
            {field.type !== "boolean" && (
              <label className="text-sm font-medium text-slate-700" htmlFor={field.name}>
                {label}{field.required ? " *" : ""}
              </label>
            )}
            <FieldRenderer field={field} value={data[field.name]} label={label} onChange={(value) => setData((current) => ({ ...current, [field.name]: value }))} />
            {field.type === "unknown" && (
              <p className="text-xs text-amber">Unknown type {field.originalType}; using a safe text fallback.</p>
            )}
          </div>
        );
      })}

      {error && <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}

      <button disabled={loading} className="rounded-md bg-ink px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
        {loading ? "Saving..." : "Save record"}
      </button>
    </form>
  );
}
