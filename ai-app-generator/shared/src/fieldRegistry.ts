import { FieldType } from "./types";

export const SUPPORTED_FIELD_TYPES: Set<FieldType> = new Set([
  "text",
  "textarea",
  "number",
  "boolean",
  "date",
  "email",
  "dropdown",
  "multiselect",
  "unknown"
]);

export function normalizeFieldType(input: unknown): { type: FieldType; originalType?: string } {
  if (typeof input !== "string" || input.trim() === "") {
    return { type: "text" };
  }

  const type = input.trim().toLowerCase();
  if (SUPPORTED_FIELD_TYPES.has(type as FieldType) && type !== "unknown") {
    return { type: type as FieldType };
  }

  return { type: "unknown", originalType: input };
}

export function fieldDefaultValue(type: FieldType): unknown {
  switch (type) {
    case "number":
      return 0;
    case "boolean":
      return false;
    case "multiselect":
      return [];
    default:
      return "";
  }
}
