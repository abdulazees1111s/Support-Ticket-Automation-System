import { Router } from "express";
import { AuthenticatedRequest } from "../middleware/auth";
import { asyncHandler } from "../utils/errors";
import { createRecord, deleteRecord, listRecords, updateRecord } from "../services/recordService";

export const recordsRouter = Router();

recordsRouter.post("/:resource", asyncHandler(async (req, res) => {
  const userId = (req as AuthenticatedRequest).user.id;
  res.status(201).json(await createRecord(userId, req.params.resource, req.body));
}));

recordsRouter.get("/:resource", asyncHandler(async (req, res) => {
  const userId = (req as AuthenticatedRequest).user.id;
  res.json(await listRecords(userId, req.params.resource));
}));

recordsRouter.put("/:resource/:id", asyncHandler(async (req, res) => {
  const userId = (req as AuthenticatedRequest).user.id;
  res.json(await updateRecord(userId, req.params.resource, req.params.id, req.body));
}));

recordsRouter.delete("/:resource/:id", asyncHandler(async (req, res) => {
  const userId = (req as AuthenticatedRequest).user.id;
  res.json(await deleteRecord(userId, req.params.resource, req.params.id));
}));
