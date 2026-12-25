import type { TraceKind } from "@repo/trace/types";
import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { type AppName, record } from "./record";
import {
  cookieOptions,
  createSession,
  isEnabled,
  readSession,
  SESSION_COOKIE,
} from "./session";
import { clearTraces, dropExpiredTraces, listTraces } from "./store";

export const createRecorder = (app: AppName) => {
  const recordAs =
    (kind: TraceKind) =>
    <Args extends unknown[], T>(
      name: string,
      fn: (...args: Args) => Promise<T>,
    ) =>
    async (...args: Args) => {
      const session = readSession((await cookies()).get(SESSION_COOKIE)?.value);
      return record({ app, session, kind, name }, () => fn(...args));
    };
  return { recordAction: recordAs("action"), recordPage: recordAs("page") };
};

const empty = (status: number) => new NextResponse(null, { status });

export const createInspectorRoute = (appUrl: string | undefined) => {
  const sessionOf = (request: NextRequest) =>
    readSession(request.cookies.get(SESSION_COOKIE)?.value);

  return {
    GET: async (request: NextRequest) => {
      const session = sessionOf(request);
      if (!session) return empty(404);
      const version = request.nextUrl.searchParams.get("version");
      const list = await listTraces(session, version);
      return list ? NextResponse.json(list) : empty(204);
    },
    POST: async (request: NextRequest) => {
      if (!isEnabled()) return empty(404);
      const response = empty(204);
      if (!sessionOf(request)) {
        response.cookies.set(
          SESSION_COOKIE,
          createSession(),
          cookieOptions(appUrl),
        );
        await dropExpiredTraces();
      }
      return response;
    },
    DELETE: async (request: NextRequest) => {
      const session = sessionOf(request);
      if (session) await clearTraces(session);
      return empty(204);
    },
  };
};
