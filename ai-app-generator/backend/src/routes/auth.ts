import { Router } from "express";
import { asyncHandler } from "../utils/errors";
import { login, register } from "../services/authService";

export const authRouter = Router();

authRouter.post("/register", asyncHandler(async (req, res) => {
  res.status(201).json(await register(req.body));
}));

authRouter.post("/login", asyncHandler(async (req, res) => {
  res.json(await login(req.body));
}));
