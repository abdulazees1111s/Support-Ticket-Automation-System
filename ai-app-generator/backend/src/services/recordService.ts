import { sanitizeRecord } from "@generator/shared";
import { prisma } from "../db/prisma";
import { appConfig, getAppByResource } from "./appService";
import { notify } from "./notificationService";
import { AppError } from "../utils/errors";

function asObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

export async function createRecord(ownerId: string, resource: string, body: unknown) {
  const app = await getAppByResource(ownerId, resource);
  const config = appConfig(app);
  const sanitized = sanitizeRecord(config, body);
  if (!sanitized.ok) throw new AppError(400, "VALIDATION_FAILED", "Record validation failed.", sanitized.issues);

  const record = await prisma.dynamicRecord.create({
    data: { ownerId, appId: app.id, data: sanitized.data }
  });

  if (config.features.notifications && config.notifications.onCreate) {
    await notify({
      ownerId,
      appId: app.id,
      type: "record.created",
      title: `${config.appName}: record created`,
      message: `A new ${config.resource} record was created.`,
      payload: { recordId: record.id }
    });
  }

  return record;
}

export async function listRecords(ownerId: string, resource: string) {
  const app = await getAppByResource(ownerId, resource);
  return prisma.dynamicRecord.findMany({
    where: { ownerId, appId: app.id },
    orderBy: { createdAt: "desc" }
  });
}

export async function updateRecord(ownerId: string, resource: string, id: string, body: unknown) {
  const app = await getAppByResource(ownerId, resource);
  const config = appConfig(app);
  const existing = await prisma.dynamicRecord.findFirst({ where: { id, ownerId, appId: app.id } });
  if (!existing) throw new AppError(404, "RECORD_NOT_FOUND", "Record not found.");

  const sanitized = sanitizeRecord(config, { ...asObject(existing.data), ...asObject(body) });
  if (!sanitized.ok) throw new AppError(400, "VALIDATION_FAILED", "Record validation failed.", sanitized.issues);

  const record = await prisma.dynamicRecord.update({ where: { id }, data: { data: sanitized.data } });

  if (config.features.notifications && config.notifications.onUpdate) {
    await notify({
      ownerId,
      appId: app.id,
      type: "record.updated",
      title: `${config.appName}: record updated`,
      message: `A ${config.resource} record was updated.`,
      payload: { recordId: record.id }
    });
  }

  return record;
}

export async function deleteRecord(ownerId: string, resource: string, id: string) {
  const app = await getAppByResource(ownerId, resource);
  const config = appConfig(app);
  const existing = await prisma.dynamicRecord.findFirst({ where: { id, ownerId, appId: app.id } });
  if (!existing) throw new AppError(404, "RECORD_NOT_FOUND", "Record not found.");

  await prisma.dynamicRecord.delete({ where: { id } });

  if (config.features.notifications && config.notifications.onDelete) {
    await notify({
      ownerId,
      appId: app.id,
      type: "record.deleted",
      title: `${config.appName}: record deleted`,
      message: `A ${config.resource} record was deleted.`,
      payload: { recordId: id }
    });
  }

  return { id, deleted: true };
}
