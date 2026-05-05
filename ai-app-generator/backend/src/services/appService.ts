import { NormalizedAppConfig, parseConfig } from "@generator/shared";
import { prisma } from "../db/prisma";
import { AppError } from "../utils/errors";

export async function createApp(ownerId: string, configInput: unknown) {
  const config = parseConfig(configInput);
  return prisma.app.create({
    data: {
      ownerId,
      name: config.appName,
      resource: config.resource,
      config: config as unknown as object,
      warnings: config.warnings as unknown as object
    }
  });
}

export async function listApps(ownerId: string) {
  return prisma.app.findMany({
    where: { ownerId },
    orderBy: { createdAt: "desc" }
  });
}

export async function getApp(ownerId: string, appId: string) {
  const app = await prisma.app.findFirst({ where: { id: appId, ownerId } });
  if (!app) throw new AppError(404, "APP_NOT_FOUND", "App not found.");
  return app;
}

export async function getAppByResource(ownerId: string, resource: string) {
  const app = await prisma.app.findFirst({ where: { ownerId, resource } });
  if (!app) throw new AppError(404, "RESOURCE_NOT_FOUND", `No app is configured for resource "${resource}".`);
  return app;
}

export function appConfig(app: { config: unknown }): NormalizedAppConfig {
  return parseConfig(app.config);
}
