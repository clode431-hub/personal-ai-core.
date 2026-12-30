/**
 * JSON API utilities for Personal AI Core.
 * Helpers for building and parsing JSON API responses.
 */

export type JsonApiResponse<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
  meta?: {
    timestamp: number;
    requestId?: string;
  };
};

export type JsonApiError = {
  code: string;
  message: string;
  details?: Record<string, unknown>;
};

export function successResponse<T>(data: T, requestId?: string): JsonApiResponse<T> {
  return {
    success: true,
    data,
    meta: {
      timestamp: Date.now(),
      requestId,
    },
  };
}

export function errorResponse(error: string | JsonApiError, requestId?: string): JsonApiResponse {
  const message = typeof error === "string" ? error : error.message;
  return {
    success: false,
    error: message,
    meta: {
      timestamp: Date.now(),
      requestId,
    },
  };
}

export function parseJsonSafe<T>(json: string): T | null {
  try {
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}

export function stringifyJson(data: unknown, pretty = false): string {
  return pretty ? JSON.stringify(data, null, 2) : JSON.stringify(data);
}

export function validateJsonStructure(data: unknown, requiredFields: string[]): boolean {
  if (typeof data !== "object" || data === null) return false;
  const obj = data as Record<string, unknown>;
  return requiredFields.every(field => field in obj);
}

export type PaginationMeta = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

export function paginatedResponse<T>(items: T[], page: number, pageSize: number, total: number): JsonApiResponse<T[]> & { pagination: PaginationMeta } {
  return {
    success: true,
    data: items,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
    meta: {
      timestamp: Date.now(),
    },
  };
}
