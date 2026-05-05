export type FieldType =
  | "text"
  | "textarea"
  | "number"
  | "boolean"
  | "date"
  | "email"
  | "dropdown"
  | "multiselect"
  | "unknown";

export type TranslationMap = Record<string, Record<string, string>>;

export interface RawFieldConfig {
  name?: unknown;
  type?: unknown;
  label?: unknown;
  required?: unknown;
  options?: unknown;
  defaultValue?: unknown;
  placeholder?: unknown;
  validations?: unknown;
}

export interface FieldConfig {
  name: string;
  type: FieldType;
  originalType?: string;
  label: string;
  required: boolean;
  options: string[];
  defaultValue?: unknown;
  placeholder?: string;
  validations: {
    min?: number;
    max?: number;
    pattern?: string;
  };
}

export interface RawAppConfig {
  appName?: unknown;
  resource?: unknown;
  locale?: unknown;
  locales?: unknown;
  fields?: unknown;
  features?: unknown;
  notifications?: unknown;
}

export interface NormalizedAppConfig {
  appName: string;
  resource: string;
  defaultLocale: string;
  locales: TranslationMap;
  fields: FieldConfig[];
  features: {
    csvImport: boolean;
    i18n: boolean;
    notifications: boolean;
  };
  notifications: {
    onCreate: boolean;
    onUpdate: boolean;
    onDelete: boolean;
    onImport: boolean;
  };
  warnings: ConfigWarning[];
}

export interface ConfigWarning {
  code: string;
  path: string;
  message: string;
}

export interface ValidationIssue {
  field: string;
  code: string;
  message: string;
}

export interface ValidationResult {
  ok: boolean;
  data: Record<string, unknown>;
  issues: ValidationIssue[];
}
