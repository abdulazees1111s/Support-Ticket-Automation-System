import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import helmet from "helmet";
import morgan from "morgan";
import { appsRouter } from "./routes/apps";
import { authRouter } from "./routes/auth";
import { notificationsRouter } from "./routes/notifications";
import { recordsRouter } from "./routes/records";
import { requireAuth } from "./middleware/auth";
import { errorMiddleware } from "./utils/errors";

dotenv.config();

export function createServer() {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: process.env.FRONTEND_ORIGIN ?? "http://localhost:3000" }));
  app.use(express.json({ limit: "2mb" }));
  app.use(morgan("dev"));

  app.get("/health", (_req, res) => res.json({ ok: true }));
  app.use("/auth", authRouter);
  app.use("/apps", requireAuth, appsRouter);
  app.use("/notifications", requireAuth, notificationsRouter);
  app.use("/api", requireAuth, recordsRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: { code: "NOT_FOUND", message: "Route not found.", details: null } });
  });
  app.use(errorMiddleware);

  return app;
}
