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

export const get = <T>(path: string) => request<T>(path);

export const post = <T = void>(path: string, body: object = {}) =>
  request<T>(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

export const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong. Try again.";
