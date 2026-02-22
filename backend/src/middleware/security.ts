import type { NextFunction, Request, Response } from "express";

const ONE_MINUTE_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 240;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function clientIp(req: Request) {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.length) {
    return forwarded.split(",")[0].trim();
  }
  return req.ip || req.socket.remoteAddress || "unknown";
}

function sanitizeValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sanitizeValue);
  }

  if (value && typeof value === "object") {
    const input = value as Record<string, unknown>;
    const output: Record<string, unknown> = {};
    for (const [key, current] of Object.entries(input)) {
      // Evita operadores de inyeccion en objetos de entrada.
      if (key.startsWith("$") || key.includes(".")) continue;
      output[key] = sanitizeValue(current);
    }
    return output;
  }

  if (typeof value === "string") {
    return value.replace(/\u0000/g, "").trim();
  }

  return value;
}

export function applySecurityHeaders(req: Request, res: Response, next: NextFunction) {
  const nonce = `${Date.now()}-${Math.random().toString(36).slice(2)}`;

  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  res.setHeader(
    "Content-Security-Policy",
    `default-src 'self'; script-src 'self' 'nonce-${nonce}'; object-src 'none'; frame-ancestors 'none'; base-uri 'self';`
  );
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  res.setHeader("Cross-Origin-Resource-Policy", "same-site");

  if (req.secure || req.headers["x-forwarded-proto"] === "https") {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }

  next();
}

export function sanitizeRequestInput(req: Request, _res: Response, next: NextFunction) {
  req.body = sanitizeValue(req.body);
  req.query = sanitizeValue(req.query) as Request["query"];
  req.params = sanitizeValue(req.params) as Request["params"];
  next();
}

export function apiRateLimiter(req: Request, res: Response, next: NextFunction) {
  const now = Date.now();
  const ip = clientIp(req);
  const current = rateBuckets.get(ip);

  if (!current || now > current.resetAt) {
    rateBuckets.set(ip, { count: 1, resetAt: now + ONE_MINUTE_MS });
    return next();
  }

  if (current.count >= RATE_LIMIT_MAX_REQUESTS) {
    const retryAfter = Math.ceil((current.resetAt - now) / 1000);
    res.setHeader("Retry-After", String(Math.max(retryAfter, 1)));
    return res.status(429).json({
      message: "Demasiadas solicitudes. Intenta nuevamente en unos segundos."
    });
  }

  current.count += 1;
  return next();
}
