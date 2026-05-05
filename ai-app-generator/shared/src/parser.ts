import { fieldDefaultValue, normalizeFieldType } from "./fieldRegistry";
import {
  ConfigWarning,
  FieldConfig,
  NormalizedAppConfig,
  RawAppConfig,
  RawFieldConfig,
  TranslationMap
} from "./types";

function slugify(value: string): string {
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "records";
}

function toBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string").map((item) => item.trim()).filter(Boolean);
}

function normalizeTranslations(value: unknown): TranslationMap {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const output: TranslationMap = {};
  for (const [locale, labels] of Object.entries(value as Record<string, unknown>)) {
    if (!labels || typeof labels !== "object" || Array.isArray(labels)) continue;
    output[locale] = {};
    for (const [key, label] of Object.entries(labels as Record<string, unknown>)) {
      if (typeof label === "string") output[locale][key] = label;
    }
  }
  return output;
}

function normalizeField(field: RawFieldConfig, index: number, warnings: ConfigWarning[]): FieldConfig {
  const fallbackName = `field_${index + 1}`;
  const rawName = typeof field.name === "string" && field.name.trim() ? field.name.trim() : fallbackName;
  if (rawName === fallbackName && field.name !== fallbackName) {
    warnings.push({
      code: "FIELD_NAME_MISSING",
      path: `fields.${index}.name`,
      message: `Field ${index + 1} is missing a usable name; using ${fallbackName}.`
    });
  }

  const name = slugify(rawName).replace(/-/g, "_");
  const normalizedType = normalizeFieldType(field.type);
  if (normalizedType.type === "unknown") {
    warnings.push({
      code: "UNKNOWN_FIELD_TYPE",
      path: `fields.${index}.type`,
      message: `Unknown field type "${normalizedType.originalType}" will render as a text input and be stored as-is.`
    });
  }

  const options = toStringArray(field.options);
  if ((normalizedType.type === "dropdown" || normalizedType.type === "multiselect") && options.length === 0) {
    warnings.push({
      code: "OPTIONS_MISSING",
      path: `fields.${index}.options`,
      message: `${name} is option-based but has no options; free text fallback will be allowed.`
    });
  }

  const validations: FieldConfig["validations"] = !field.validations || typeof field.validations !== "object" || Array.isArray(field.validations)
    ? {}
    : field.validations as FieldConfig["validations"];

  return {
    name,
    type: normalizedType.type,
    originalType: normalizedType.originalType,
    label: typeof field.label === "string" && field.label.trim() ? field.label.trim() : rawName,
    required: toBoolean(field.required, false),
    options,
    defaultValue: field.defaultValue ?? fieldDefaultValue(normalizedType.type),
    placeholder: typeof field.placeholder === "string" ? field.placeholder : undefined,
    validations: {
      min: typeof validations.min === "number" ? validations.min : undefined,
      max: typeof validations.max === "number" ? validations.max : undefined,
      pattern: typeof validations.pattern === "string" ? validations.pattern : undefined
    }
  };
}

export function parseConfig(input: unknown): NormalizedAppConfig {
  const warnings: ConfigWarning[] = [];
  const raw: RawAppConfig = input && typeof input === "object" && !Array.isArray(input) ? input as RawAppConfig : {};

  if (raw !== input) {
    warnings.push({
      code: "INVALID_CONFIG_ROOT",
      path: "$",
      message: "Config root must be an object; using a default application config."
    });
  }

  const appName = typeof raw.appName === "string" && raw.appName.trim() ? raw.appName.trim() : "Untitled App";
  if (appName === "Untitled App") {
    warnings.push({
      code: "APP_NAME_MISSING",
      path: "appName",
      message: "Missing appName; using Untitled App."
    });
  }

  const resource = typeof raw.resource === "string" && raw.resource.trim() ? slugify(raw.resource) : slugify(appName);
  const fieldsInput = Array.isArray(raw.fields) ? raw.fields : [];
  if (!Array.isArray(raw.fields)) {
    warnings.push({
      code: "FIELDS_MISSING",
      path: "fields",
      message: "Missing or invalid fields array; a fallback name field was added."
    });
  }

  const fields = fieldsInput
    .filter((field): field is RawFieldConfig => !!field && typeof field === "object" && !Array.isArray(field))
    .map((field, index) => normalizeField(field, index, warnings));

  if (fields.length === 0) {
    fields.push(normalizeField({ name: "name", type: "text", required: true }, 0, warnings));
  }

  const features = raw.features && typeof raw.features === "object" && !Array.isArray(raw.features)
    ? raw.features as Record<string, unknown>
    : {};

  const notificationConfig = raw.notifications && typeof raw.notifications === "object" && !Array.isArray(raw.notifications)
    ? raw.notifications as Record<string, unknown>
    : {};

  return {
    appName,
    resource,
    defaultLocale: typeof raw.locale === "string" && raw.locale.trim() ? raw.locale : "en",
    locales: normalizeTranslations(raw.locales),
    fields,
    features: {
      csvImport: toBoolean(features.csvImport, true),
      i18n: toBoolean(features.i18n, true),
      notifications: toBoolean(features.notifications, true)
    },
    notifications: {
      onCreate: toBoolean(notificationConfig.onCreate, true),
      onUpdate: toBoolean(notificationConfig.onUpdate, true),
      onDelete: toBoolean(notificationConfig.onDelete, true),
      onImport: toBoolean(notificationConfig.onImport, true)
    },
    warnings
  };
}
