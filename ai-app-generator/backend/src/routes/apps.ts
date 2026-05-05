import { Router } from "express";
import { AuthenticatedRequest } from "../middleware/auth";
import { asyncHandler } from "../utils/errors";
import { createApp, getApp, listApps } from "../services/appService";
import { importCsv } from "../services/csvService";

export const appsRouter = Router();

appsRouter.get("/", asyncHandler(async (req, res) => {
  res.json(await listApps((req as AuthenticatedRequest).user.id));
}));

appsRouter.post("/", asyncHandler(async (req, res) => {
  res.status(201).json(await createApp((req as AuthenticatedRequest).user.id, req.body));
}));

appsRouter.get("/:appId", asyncHandler(async (req, res) => {
  res.json(await getApp((req as AuthenticatedRequest).user.id, req.params.appId));
}));

appsRouter.post("/:appId/import/csv", asyncHandler(async (req, res) => {
  res.json(await importCsv((req as AuthenticatedRequest).user.id, req.params.appId, req.body.csv));
}));
