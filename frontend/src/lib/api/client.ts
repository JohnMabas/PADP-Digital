import { env } from '@/config/env';
import type { ApiErrorResponse, ApiRequestError, ApiSuccessResponse, PaginationQuery } from '@/types';

type QueryValue = string | number | boolean | undefined | null;
type QueryParams = Record<string, QueryValue | QueryValue[]>;

export interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  query?: QueryParams;
  timeoutMs?: number;
  /** Include browser cookies (needed for session-authenticated requests). Defaults to true. */
  withCredentials?: boolean;
  /** Skip JSON content-type for FormData bodies. */
  isMultipart?: boolean;
}

const DEFAULT_TIMEOUT_MS = 15000;

function buildUrl(path: string, query?: QueryParams): string {
  const normalizedPath = path.startsWith('http')
    ? path
    : `${env.apiBaseUrl}${path.startsWith('/') ? path : `/${path}`}`;
  const url = new URL(normalizedPath);

  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === '') continue;
      if (Array.isArray(value)) {
        for (const item of value) {
          if (item !== undefined && item !== null && item !== '') url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
  }

  return url.toString();
}

function toApiError(message: string, init?: Partial<ApiRequestError>): ApiRequestError {
  const err = new Error(message) as ApiRequestError;
  Object.assign(err, init);
  return err;
}

async function parseResponseBody(response: Response): Promise<unknown> {
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    return response.json() as Promise<unknown>;
  }
  const text = await response.text();
  return text ? { success: response.ok, message: text, data: text } : null;
}

function isApiErrorResponse(value: unknown): value is ApiErrorResponse {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return v.success === false && typeof v.message === 'string';
}

function isApiSuccessResponse<T>(value: unknown): value is ApiSuccessResponse<T> {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return v.success === true && 'data' in v;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<ApiSuccessResponse<T>> {
  const {
    body,
    query,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    withCredentials = true,
    isMultipart = false,
    headers,
    ...rest
  } = options;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
    const finalHeaders = new Headers(headers);

    if (!isFormData && !isMultipart && body !== undefined && !finalHeaders.has('Content-Type')) {
      finalHeaders.set('Content-Type', 'application/json');
    }
    if (!finalHeaders.has('Accept')) {
      finalHeaders.set('Accept', 'application/json');
    }

    const response = await fetch(buildUrl(path, query), {
      ...rest,
      method: rest.method ?? (body !== undefined ? 'POST' : 'GET'),
      headers: finalHeaders,
      body:
        body === undefined
          ? undefined
          : isFormData || isMultipart
            ? (body as BodyInit)
            : JSON.stringify(body),
      credentials: withCredentials ? 'include' : 'same-origin',
      signal: controller.signal,
      cache: rest.cache ?? 'no-store',
    });

    const payload = await parseResponseBody(response);

    if (!response.ok) {
      if (isApiErrorResponse(payload)) {
        throw toApiError(payload.message || 'Request failed.', {
          status: response.status,
          code: payload.error?.code,
          details: payload.error?.details,
        });
      }
      throw toApiError(`Request failed (${response.status}).`, {
        status: response.status,
        code: 'HTTP_ERROR',
      });
    }

    if (isApiSuccessResponse<T>(payload)) return payload;

    // Handle non-envelope success responses defensively.
    return {
      success: true,
      message: 'Success.',
      data: payload as T,
    };
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw toApiError('The request took too long. Please check your connection and try again.', {
        code: 'TIMEOUT',
        isTimeout: true,
      });
    }
    if (error instanceof TypeError) {
      throw toApiError('Unable to connect to the server. Please check your internet connection.', {
        code: 'NETWORK_ERROR',
        isNetworkError: true,
      });
    }
    if (error instanceof Error) throw error;
    throw toApiError('An unexpected error occurred.');
  } finally {
    clearTimeout(timeout);
  }
}

export function get<T>(path: string, options?: RequestOptions): Promise<ApiSuccessResponse<T>> {
  return apiRequest<T>(path, { ...options, method: 'GET' });
}

export function post<T>(path: string, body?: unknown, options?: RequestOptions): Promise<ApiSuccessResponse<T>> {
  return apiRequest<T>(path, { ...options, method: 'POST', body });
}

export function patch<T>(path: string, body?: unknown, options?: RequestOptions): Promise<ApiSuccessResponse<T>> {
  return apiRequest<T>(path, { ...options, method: 'PATCH', body });
}

export function put<T>(path: string, body?: unknown, options?: RequestOptions): Promise<ApiSuccessResponse<T>> {
  return apiRequest<T>(path, { ...options, method: 'PUT', body });
}

export function del<T>(path: string, options?: RequestOptions): Promise<ApiSuccessResponse<T>> {
  return apiRequest<T>(path, { ...options, method: 'DELETE' });
}

export function withPagination(query: PaginationQuery = {}): PaginationQuery {
  return {
    page: query.page ?? 1,
    pageSize: query.pageSize ?? 20,
  };
}

export function getErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (!error) return fallback;
  if (typeof error === 'string') return error;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
