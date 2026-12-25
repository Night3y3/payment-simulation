import { TRACE_HEADER } from "@repo/trace";
import type { TraceKind } from "@repo/trace/types";
import {
  type NextFunction,
  type RequestHandler,
  type Response,
  Router,
} from "express";
import { type AppName, record } from "./record";
import {
  cookieOptions,
  createSession,
  isEnabled,
  readSession,
  readTraceHeader,
  SESSION_COOKIE,
} from "./session";
import { clearTraces, dropExpiredTraces, listTraces } from "./store";

type RecordedRoutes = Record<string, { kind: TraceKind; name: string }>;

const UUID_SEGMENT = /\/[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}(?=\/|$)/g;

const finish = async (res: Response, next: NextFunction) => {
  await new Promise((resolve) => {
    res.once("close", resolve);
    next();
  });
  return { error: res.locals.errorMessage };
};

/** Continues the trace of the service that sent the request. Use it after authentication */
export const recordServiceRequests =
  (app: AppName): RequestHandler =>
  (req, res, next) => {
    const { session, parent } = readTraceHeader(req.get(TRACE_HEADER));
    if (!session) return next();
    const name = `${req.method} ${req.originalUrl.replace(UUID_SEGMENT, "/:id")}`;
    void record({ app, session, parent, kind: "request", name }, () =>
      finish(res, next),
    );
  };

/** Routes are written as "GET /payments/:id" */
export const recordRequests =
  (app: AppName, routes: RecordedRoutes): RequestHandler =>
  (req, res, next) => {
    const route =
      routes[`${req.method} ${req.path.replace(UUID_SEGMENT, "/:id")}`];
    const session = readSession(req.cookies[SESSION_COOKIE]);
    if (!route || !session) return next();
    void record({ app, session, ...route }, () => finish(res, next));
  };

export const createInspectorRouter = (appUrl: string) => {
  const router = Router();

  router.get("/", async (req, res) => {
    const session = readSession(req.cookies[SESSION_COOKIE]);
    if (!session) return void res.sendStatus(404);
    const list = await listTraces(session, req.query.version);
    if (list) res.json(list);
    else res.sendStatus(204);
  });

  router.post("/", async (req, res) => {
    if (!isEnabled()) return void res.sendStatus(404);
    if (!readSession(req.cookies[SESSION_COOKIE])) {
      res.cookie(SESSION_COOKIE, createSession(), cookieOptions(appUrl));
      await dropExpiredTraces();
    }
    res.sendStatus(204);
  });

  router.delete("/", async (req, res) => {
    const session = readSession(req.cookies[SESSION_COOKIE]);
    if (session) await clearTraces(session);
    res.sendStatus(204);
  });

  return router;
};
