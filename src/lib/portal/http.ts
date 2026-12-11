import { z, type ZodType } from "zod";

export type FieldErrors = Record<string, string[]>;

export interface ErrorBody {
  error: { code: string; message: string; fields?: FieldErrors };
}

export function jsonOk<T>(data: T, init?: ResponseInit): Response {
  return Response.json(data, init);
}

export function jsonError(
  code: string,
  message: string,
  status: number,
  fields?: FieldErrors,
): Response {
  const body: ErrorBody = { error: { code, message, ...(fields ? { fields } : {}) } };
  return Response.json(body, { status });
}

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly fields?: FieldErrors,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

function fieldErrors(error: z.ZodError): FieldErrors {
  return z.flattenError(error).fieldErrors as FieldErrors;
}

function validationResponse(error: z.ZodError): Response {
  return jsonError("validation_error", "Invalid input", 400, fieldErrors(error));
}

export async function parseJson<S extends ZodType>(
  request: Request,
  schema: S,
): Promise<{ data: z.output<S> } | { response: Response }> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return { response: jsonError("invalid_json", "Request body must be valid JSON", 400) };
  }
  const result = schema.safeParse(raw);
  if (!result.success) return { response: validationResponse(result.error) };
  return { data: result.data };
}

export interface ListParams {
  page: number;
  pageSize: number;
  q: string;
  sort: { key: string; dir: "asc" | "desc" };
}

export function parseListParams(
  searchParams: URLSearchParams,
  opts: { sortKeys: readonly string[]; defaultSort: string },
): ListParams {
  const toInt = (v: string | null, fallback: number) => {
    const n = Number.parseInt(v ?? "", 10);
    return Number.isFinite(n) ? n : fallback;
  };
  const page = Math.max(1, toInt(searchParams.get("page"), 1));
  const pageSize = Math.min(100, Math.max(1, toInt(searchParams.get("pageSize"), 20)));
  const q = (searchParams.get("q") ?? "").trim();

  const allowed = opts.sortKeys.flatMap((k) => [k, `-${k}`]) as [string, ...string[]];
  const sortSchema = z.enum(allowed);
  const parsed = sortSchema.safeParse(searchParams.get("sort"));
  const sortValue = parsed.success ? parsed.data : opts.defaultSort;
  const desc = sortValue.startsWith("-");
  return { page, pageSize, q, sort: { key: desc ? sortValue.slice(1) : sortValue, dir: desc ? "desc" : "asc" } };
}

export function listResponse<T>(items: T[], page: number, pageSize: number, total: number): Response {
  return jsonOk({ items, page, pageSize, total });
}

type Handler<A extends unknown[]> = (...args: A) => Promise<Response> | Response;

/** Wraps a route handler: HttpError / ZodError become jsonError, anything else is a logged 500. */
export function handleRoute<A extends unknown[]>(fn: Handler<A>): (...args: A) => Promise<Response> {
  return async (...args: A) => {
    try {
      return await fn(...args);
    } catch (err) {
      if (err instanceof HttpError) return jsonError(err.code, err.message, err.status, err.fields);
      if (err instanceof z.ZodError) return validationResponse(err);
      console.error("Unhandled route error", err);
      return jsonError("internal_error", "Something went wrong", 500);
    }
  };
}
