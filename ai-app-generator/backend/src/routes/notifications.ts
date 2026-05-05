import { Router } from "express";
import { prisma } from "../db/prisma";
import { AuthenticatedRequest } from "../middleware/auth";
import { asyncHandler } from "../utils/errors";

export const notificationsRouter = Router();

notificationsRouter.get("/", asyncHandler(async (req, res) => {
  const ownerId = (req as AuthenticatedRequest).user.id;
  res.json(await prisma.notification.findMany({
    where: { ownerId },
    orderBy: { createdAt: "desc" },
    take: 50
  }));
}));

notificationsRouter.patch("/:id/read", asyncHandler(async (req, res) => {
  const ownerId = (req as AuthenticatedRequest).user.id;
  const updated = await prisma.notification.updateMany({
    where: { id: req.params.id, ownerId },
    data: { read: true }
  });
  res.json({ updated: updated.count });
}));
