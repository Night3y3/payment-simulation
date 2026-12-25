import { type LoaderFunctionArgs, redirect } from "react-router-dom";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const request = async <T>(path: string, init?: RequestInit): Promise<T> => {
  const response = await fetch(`/api${path}`, init);
  const isJson = response.headers.get("content-type")?.includes("json");
  const body = isJson ? await response.json() : undefined;
  if (!response.ok) {
    throw new ApiError(
      response.status,
      body?.message ?? "The bank is not responding. Try again.",
    );
  }
  return body;
};

/** Loads a page's data before the page shows. Signing in comes back to the same page */
export const load = async (
  path: string,
  { request: page }: LoaderFunctionArgs,
) => {
  try {
    return await request(path, { signal: page.signal });
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
    const { pathname, search } = new URL(page.url);
    throw redirect(
      `/login?${new URLSearchParams({ from: pathname + search })}`,
    );
  }
};

export const post = <T = void>(path: string, body: object = {}) =>
  request<T>(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

export const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong. Try again.";
