/** Generic backend API envelope used by PADP Digital backend. */
export interface ApiSuccessResponse<T> {
  success: true;
  message: string;
  data: T;
  meta?: PaginationMeta;
}

export interface ApiErrorResponse {
  success: false;
  message: string;
  error: {
    code: string;
    details?: Array<{ field?: string; message: string }>;
    [key: string]: unknown;
  };
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

export interface PaginationMeta {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface PaginationQuery {
  page?: number;
  pageSize?: number;
}

export interface ApiRequestError extends Error {
  status?: number;
  code?: string;
  details?: Array<{ field?: string; message: string }>;
  isNetworkError?: boolean;
  isTimeout?: boolean;
}
