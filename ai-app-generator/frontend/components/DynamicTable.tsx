"use client";

import { NormalizedAppConfig } from "@generator/shared";
import { Trash2 } from "lucide-react";
import { AppRecord } from "@/lib/api";
import { useLocale } from "./LocaleProvider";

interface Props {
  config: NormalizedAppConfig;
  records: AppRecord[];
  loading: boolean;
  error: string | null;
  onDelete: (id: string) => void;
}

export function DynamicTable({ config, records, loading, error, onDelete }: Props) {
  const { t } = useLocale();

  if (loading) return <div className="rounded-md border border-slate-200 bg-white p-4 text-sm">Loading records...</div>;
  if (error) return <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>;

  return (
    <div className="overflow-x-auto rounded-md border border-slate-200 bg-white">
      <table className="min-w-full divide-y divide-slate-200 text-sm">
        <thead className="bg-slate-50">
          <tr>
            {config.fields.map((field) => (
              <th key={field.name} className="px-4 py-3 text-left font-semibold text-slate-700">
                {t(config.locales, field.name, field.label)}
              </th>
            ))}
            <th className="w-14 px-4 py-3" />
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {records.length === 0 && (
            <tr>
              <td className="px-4 py-6 text-slate-500" colSpan={config.fields.length + 1}>No records yet.</td>
            </tr>
          )}
          {records.map((record) => (
            <tr key={record.id}>
              {config.fields.map((field) => (
                <td key={field.name} className="max-w-xs px-4 py-3 text-slate-700">
                  {Array.isArray(record.data[field.name]) ? (record.data[field.name] as unknown[]).join(", ") : String(record.data[field.name] ?? "")}
                </td>
              ))}
              <td className="px-4 py-3">
                <button aria-label="Delete" className="rounded-md p-2 text-slate-500 hover:bg-red-50 hover:text-red-700" onClick={() => onDelete(record.id)}>
                  <Trash2 size={16} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
