import { prisma } from "../db/prisma";

export async function notify(input: {
  ownerId: string;
  appId?: string;
  type: string;
  title: string;
  message: string;
  payload?: unknown;
}) {
  return prisma.notification.create({
    data: {
      ownerId: input.ownerId,
      appId: input.appId,
      type: input.type,
      title: input.title,
      message: input.message,
      payload: input.payload === undefined ? undefined : input.payload as object
    }
  });
}
