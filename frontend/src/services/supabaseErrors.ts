import messages from "../data/messages.json";

export type ClientErrorCode =
  | "INVALID_CRITERIA"
  | "INVALID_INPUT"
  | "INVALID_FILTER"
  | "INVALID_CATALOG_DATA"
  | "INVALID_FEEDBACK"
  | "FEEDBACK_ALREADY_SUBMITTED"
  | "DUPLICATE_CATALOG_KEY"
  | "INVALID_REFERENCE"
  | "DATASET_CHANGED"
  | "NOT_FOUND"
  | "SESSION_EXPIRED"
  | "FORBIDDEN"
  | "LOGIN_FAILED"
  | "RATE_LIMITED"
  | "PASSWORD_CHANGE_FAILED"
  | "ROW_NOT_AVAILABLE"
  | "TEMPORARY_FAILURE";

export interface NormalizedApiError {
  code: ClientErrorCode;
  userMessage: string;
  httpStatus?: number;
  retryable: boolean;
}

export class AdminApiError extends Error {
  readonly code: ClientErrorCode;
  readonly userMessage: string;
  readonly httpStatus?: number;
  readonly retryable: boolean;

  constructor(normalized: NormalizedApiError) {
    super(normalized.userMessage);
    this.name = "AdminApiError";
    this.code = normalized.code;
    this.userMessage = normalized.userMessage;
    this.httpStatus = normalized.httpStatus;
    this.retryable = normalized.retryable;
  }
}

interface RawPostgrestError {
  code?: string;
  message?: string;
  status?: number;
}

const MSG_GENERIC_FAIL = messages[5] ?? "Không thể hoàn tất thao tác. Vui lòng thử lại.";
const MSG_SESSION_EXPIRED = messages[10] ?? "Phiên quản trị hết hiệu lực. Vui lòng đăng nhập lại.";
const MSG_INVALID_DATA =
  messages[11] ?? "Dữ liệu không hợp lệ, bị trùng hoặc thiếu nguồn bắt buộc. Vui lòng kiểm tra.";

export function normalizeSupabaseError(
  err: unknown,
  context?: { endpoint?: string; httpStatus?: number },
): NormalizedApiError {
  if (err instanceof AdminApiError) {
    return {
      code: err.code,
      userMessage: err.userMessage,
      httpStatus: err.httpStatus,
      retryable: err.retryable,
    };
  }

  const raw = (err ?? {}) as RawPostgrestError;
  const code = typeof raw.code === "string" ? raw.code : "";
  const message = typeof raw.message === "string" ? raw.message : "";
  const status = context?.httpStatus ?? (typeof raw.status === "number" ? raw.status : undefined);

  if (status === 401 || code === "PGRST301") {
    return {
      code: "SESSION_EXPIRED",
      userMessage: MSG_SESSION_EXPIRED,
      httpStatus: 401,
      retryable: false,
    };
  }

  if (status === 403 || code === "42501") {
    return {
      code: "FORBIDDEN",
      userMessage: MSG_SESSION_EXPIRED,
      httpStatus: status ?? 403,
      retryable: false,
    };
  }

  if (status === 429) {
    return {
      code: "RATE_LIMITED",
      userMessage: MSG_GENERIC_FAIL,
      httpStatus: 429,
      retryable: false,
    };
  }

  if (code === "PT409" || message === "DATASET_CHANGED") {
    return {
      code: "DATASET_CHANGED",
      userMessage: MSG_GENERIC_FAIL,
      httpStatus: 409,
      retryable: false,
    };
  }

  if (code === "PT404" || message === "NOT_FOUND" || status === 404) {
    return {
      code: "NOT_FOUND",
      userMessage: MSG_GENERIC_FAIL,
      httpStatus: 404,
      retryable: false,
    };
  }

  if (code === "23505") {
    if (context?.endpoint === "submit_feedback") {
      return {
        code: "FEEDBACK_ALREADY_SUBMITTED",
        userMessage: MSG_GENERIC_FAIL,
        httpStatus: 409,
        retryable: false,
      };
    }
    return {
      code: "DUPLICATE_CATALOG_KEY",
      userMessage: MSG_INVALID_DATA,
      httpStatus: 409,
      retryable: false,
    };
  }

  if (code === "23503") {
    return {
      code: "INVALID_REFERENCE",
      userMessage: MSG_INVALID_DATA,
      httpStatus: 409,
      retryable: false,
    };
  }

  if (code === "PGRST116") {
    return {
      code: "ROW_NOT_AVAILABLE",
      userMessage: MSG_GENERIC_FAIL,
      httpStatus: 406,
      retryable: false,
    };
  }

  if (code === "22P02") {
    return {
      code: "INVALID_INPUT",
      userMessage: MSG_INVALID_DATA,
      httpStatus: 400,
      retryable: false,
    };
  }

  if (code === "PT400") {
    if (message === "INVALID_FILTER") {
      return {
        code: "INVALID_FILTER",
        userMessage: MSG_INVALID_DATA,
        httpStatus: 400,
        retryable: false,
      };
    }
    if (message === "INVALID_CRITERIA") {
      return {
        code: "INVALID_CRITERIA",
        userMessage: MSG_INVALID_DATA,
        httpStatus: 400,
        retryable: false,
      };
    }
    return {
      code: "INVALID_CATALOG_DATA",
      userMessage: MSG_INVALID_DATA,
      httpStatus: 400,
      retryable: false,
    };
  }

  if (code === "23502" || code === "23514") {
    return {
      code: "INVALID_CATALOG_DATA",
      userMessage: MSG_INVALID_DATA,
      httpStatus: 400,
      retryable: false,
    };
  }

  if (code === "22023") {
    if (context?.endpoint === "submit_feedback") {
      return {
        code: "INVALID_FEEDBACK",
        userMessage: MSG_INVALID_DATA,
        httpStatus: 400,
        retryable: false,
      };
    }
    return {
      code: "INVALID_CRITERIA",
      userMessage: MSG_INVALID_DATA,
      httpStatus: 400,
      retryable: false,
    };
  }

  return {
    code: "TEMPORARY_FAILURE",
    userMessage: MSG_GENERIC_FAIL,
    httpStatus: status,
    retryable: status === undefined || status >= 500,
  };
}
