"use client";

import { FieldConfig } from "@generator/shared";

interface Props {
  field: FieldConfig;
  value: unknown;
  onChange: (value: unknown) => void;
  label: string;
}

const baseClass = "rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-mint";

export function FieldRenderer({ field, value, onChange, label }: Props) {
  const common = {
    id: field.name,
    name: field.name,
    className: baseClass,
    placeholder: field.placeholder
  };

  if ((field.type === "dropdown" || field.type === "unknown") && field.options.length > 0) {
    return (
      <select {...common} value={String(value ?? "")} onChange={(event) => onChange(event.target.value)}>
        <option value="">Select {label}</option>
        {field.options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
    );
  }

  switch (field.type) {
    case "textarea":
      return <textarea {...common} rows={4} value={String(value ?? "")} onChange={(event) => onChange(event.target.value)} />;
    case "number":
      return <input {...common} type="number" value={String(value ?? "")} onChange={(event) => onChange(event.target.value)} />;
    case "boolean":
      return (
        <label className="inline-flex items-center gap-2 text-sm">
          <input
            className="h-4 w-4 accent-mint"
            type="checkbox"
            checked={Boolean(value)}
            onChange={(event) => onChange(event.target.checked)}
          />
          {label}
        </label>
      );
    case "date":
      return <input {...common} type="date" value={String(value ?? "")} onChange={(event) => onChange(event.target.value)} />;
    case "email":
      return <input {...common} type="email" value={String(value ?? "")} onChange={(event) => onChange(event.target.value)} />;
    case "multiselect":
      return (
        <select
          {...common}
          multiple
          value={Array.isArray(value) ? value.map(String) : []}
          onChange={(event) => onChange(Array.from(event.target.selectedOptions).map((option) => option.value))}
        >
          {field.options.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
      );
    default:
      return <input {...common} type="text" value={String(value ?? "")} onChange={(event) => onChange(event.target.value)} />;
  }
}
