import { parse } from "csv-parse/sync";
import { sanitizeRecord } from "@generator/shared";
import { prisma } from "../db/prisma";
import { appConfig, getApp } from "./appService";
import { notify } from "./notificationService";
import { AppError } from "../utils/errors";

export async function importCsv(ownerId: string, appId: string, csvText: unknown) {
  if (typeof csvText !== "string" || csvText.trim() === "") {
    throw new AppError(400, "CSV_EMPTY", "CSV content is required.");
  }

  const app = await getApp(ownerId, appId);
  const config = appConfig(app);
  if (!config.features.csvImport) throw new AppError(403, "CSV_DISABLED", "CSV import is disabled for this app.");

  const rows = parse(csvText, {
    columns: true,
    skip_empty_lines: true,
    trim: true
  }) as Record<string, unknown>[];

  const accepted: Record<string, unknown>[] = [];
  const rejected: Array<{ row: number; issues: unknown }> = [];

  rows.forEach((row, index) => {
    const sanitized = sanitizeRecord(config, row);
    if (sanitized.ok) accepted.push(sanitized.data);
    else rejected.push({ row: index + 2, issues: sanitized.issues });
  });

  if (accepted.length) {
    await prisma.dynamicRecord.createMany({
      data: accepted.map((data) => ({ ownerId, appId: app.id, data }))
    });
  }

  if (config.features.notifications && config.notifications.onImport) {
    await notify({
      ownerId,
      appId: app.id,
      type: "csv.imported",
      title: `${config.appName}: CSV import complete`,
      message: `${accepted.length} rows imported, ${rejected.length} rows rejected.`,
      payload: { accepted: accepted.length, rejected: rejected.length }
    });
  }

  return { accepted: accepted.length, rejected };
}
