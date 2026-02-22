import "dotenv/config";
import express from "express";
import cors from "cors";
import morgan from "morgan";
import { createServer, type Server } from "node:http";
import routes from "./routes/index.js";
import { connectDB } from "./config/db.js";
import {
  apiRateLimiter,
  applySecurityHeaders,
  sanitizeRequestInput
} from "./middleware/security.js";

const app = express();
const defaultPort = 4100;
const parsedPort = Number(process.env.PORT ?? defaultPort);
const port =
  Number.isInteger(parsedPort) && parsedPort > 0 && parsedPort <= 65535 ? parsedPort : defaultPort;
const defaultOrigin = "http://localhost:5173";
const allowedOrigins = (process.env.CORS_ORIGIN || defaultOrigin)
  .split(",")
  .map((item: string) => item.trim())
  .filter(Boolean);

app.disable("x-powered-by");

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) return callback(null, true);
      return callback(new Error("Origen no permitido por CORS."));
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    credentials: false
  })
);
app.use(applySecurityHeaders);
app.use(apiRateLimiter);
app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: false, limit: "100kb" }));
app.use(sanitizeRequestInput);
app.use(morgan("dev"));

app.use("/api", routes);

app.use((_req, res) => {
  res.status(404).json({ message: "Ruta no encontrada." });
});

app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const appError = error as { status?: number; message?: string; type?: string };

  if (appError?.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Payload JSON invalido." });
  }

  if (appError?.message === "Origen no permitido por CORS.") {
    return res.status(403).json({ message: appError.message });
  }

  const statusCode = Number(appError?.status) || 500;
  const message = statusCode >= 500 ? "Error interno del servidor." : appError?.message;
  return res.status(statusCode).json({ message: message || "Error de solicitud." });
});

let server: Server | null = null;
let shuttingDown = false;

async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;

  console.log(`Señal ${signal} recibida. Cerrando servidor...`);

  await new Promise<void>((resolve) => {
    if (!server) return resolve();
    server.close(() => resolve());
  });

  console.log("Servidor detenido correctamente.");
  process.exit(0);
}

async function bootstrap() {
  try {
    const dbConnected = await connectDB();
    server = createServer(app);

    server.keepAliveTimeout = 65_000;
    server.headersTimeout = 66_000;
    server.requestTimeout = 30_000;

    server.listen(port, () => {
      const mode = dbConnected ? "mongo" : "demo";
      console.log(`BiTube API corriendo en http://localhost:${port} (modo: ${mode})`);
    });

    server.on("error", (error: NodeJS.ErrnoException) => {
      if (error.code === "EADDRINUSE") {
        console.error(
          `Puerto ${port} en uso. Cierra el proceso actual o inicia con otro puerto (ej: PORT=4101).`
        );
        process.exit(1);
      }

      if (error.code === "EACCES") {
        console.error(`Permisos insuficientes para abrir el puerto ${port}.`);
        process.exit(1);
      }

      console.error("Error del servidor:", error.message);
      process.exit(1);
    });

    process.on("SIGINT", () => {
      void shutdown("SIGINT");
    });
    process.on("SIGTERM", () => {
      void shutdown("SIGTERM");
    });
    process.on("unhandledRejection", (reason) => {
      console.error("Unhandled rejection:", reason);
    });
    process.on("uncaughtException", (error) => {
      console.error("Uncaught exception:", error);
      process.exit(1);
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("Error al iniciar el servidor:", message);
    process.exit(1);
  }
}

bootstrap();
