import { FieldConfig, NormalizedAppConfig, ValidationIssue, ValidationResult } from "./types";

function isEmpty(value: unknown): boolean {
  return value === undefined || value === null || value === "" || (Array.isArray(value) && value.length === 0);
}

function validateField(field: FieldConfig, value: unknown): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (field.required && isEmpty(value)) {
    issues.push({ field: field.name, code: "REQUIRED", message: `${field.label} is required.` });
    return issues;
  }

  if (isEmpty(value)) return issues;

  if (field.type === "number" && Number.isNaN(Number(value))) {
    issues.push({ field: field.name, code: "INVALID_NUMBER", message: `${field.label} must be a number.` });
  }

  if (field.type === "boolean" && typeof value !== "boolean") {
    issues.push({ field: field.name, code: "INVALID_BOOLEAN", message: `${field.label} must be true or false.` });
  }

  if (field.type === "email" && typeof value === "string" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    issues.push({ field: field.name, code: "INVALID_EMAIL", message: `${field.label} must be a valid email.` });
  }

  if (field.options.length > 0 && field.type === "dropdown" && !field.options.includes(String(value))) {
    issues.push({ field: field.name, code: "INVALID_OPTION", message: `${field.label} must be one of: ${field.options.join(", ")}.` });
  }

  if (field.options.length > 0 && field.type === "multiselect") {
    const values = Array.isArray(value) ? value.map(String) : [String(value)];
    const invalid = values.filter((item) => !field.options.includes(item));
    if (invalid.length) {
      issues.push({ field: field.name, code: "INVALID_OPTION", message: `${field.label} has invalid options: ${invalid.join(", ")}.` });
    }
  }

  if (field.validations.min !== undefined && typeof value === "string" && value.length < field.validations.min) {
    issues.push({ field: field.name, code: "MIN_LENGTH", message: `${field.label} must be at least ${field.validations.min} characters.` });
  }

  if (field.validations.max !== undefined && typeof value === "string" && value.length > field.validations.max) {
    issues.push({ field: field.name, code: "MAX_LENGTH", message: `${field.label} must be at most ${field.validations.max} characters.` });
  }

  if (field.validations.pattern && typeof value === "string" && !new RegExp(field.validations.pattern).test(value)) {
    issues.push({ field: field.name, code: "PATTERN", message: `${field.label} has an invalid format.` });
  }

  return issues;
}

export function sanitizeRecord(config: NormalizedAppConfig, body: unknown): ValidationResult {
  const input = body && typeof body === "object" && !Array.isArray(body) ? body as Record<string, unknown> : {};
  const data: Record<string, unknown> = {};
  const issues: ValidationIssue[] = [];

  for (const field of config.fields) {
    const value = input[field.name] ?? field.defaultValue;
    data[field.name] = field.type === "number" && value !== "" ? Number(value) : value;
    issues.push(...validateField(field, data[field.name]));
  }

  return { ok: issues.length === 0, data, issues };
}
