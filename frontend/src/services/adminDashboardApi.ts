import type { SupabaseClient } from "@supabase/supabase-js";
import { client as defaultClient } from "./service";
import { AdminApiError, normalizeSupabaseError } from "./supabaseErrors";
import type { PageParams, PageResult } from "./adminCatalogApi";

export interface FeedbackListItem {
  feedback_id: string;
  is_helpful: boolean;
  created_at: string;
  comment: string | null;
}

export interface MissingMappingMajor {
  id: string;
  code: string;
  name: string;
  missing_subject: boolean;
  missing_interest: boolean;
}

export interface DashboardResponse {
  dataset_version: string;
  as_of: string;
  catalog: {
    active_majors: number;
    active_universities: number;
    ready_majors: number;
    missing_mapping_majors: MissingMappingMajor[];
    coverage_percent: number | null;
  };
  feedback: {
    from: string | null;
    to: string | null;
    total: number;
    helpful: number;
    not_helpful: number;
    helpful_percent: number | null;
  };
}

function requireClient(sb: SupabaseClient | null): SupabaseClient {
  if (!sb) {
    throw new AdminApiError({
      code: "TEMPORARY_FAILURE",
      userMessage: "Chưa cấu hình kết nối Supabase.",
      retryable: false,
    });
  }
  return sb;
}

/**
 * Converts a UI date string (YYYY-MM-DD) to start of day in Asia/Ho_Chi_Minh (+07:00).
 */
export function toHoChiMinhStartOfDay(dateStr: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    throw new AdminApiError({
      code: "INVALID_FILTER",
      userMessage: "Dữ liệu không hợp lệ, bị trùng hoặc thiếu nguồn bắt buộc. Vui lòng kiểm tra.",
      retryable: false,
    });
  }
  return `${dateStr}T00:00:00+07:00`;
}

/**
 * Converts a UI end date string (YYYY-MM-DD) to the exclusive upper bound
 * (00:00:00+07:00 of the next calendar day).
 */
export function toHoChiMinhNextDayStart(dateStr: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    throw new AdminApiError({
      code: "INVALID_FILTER",
      userMessage: "Dữ liệu không hợp lệ, bị trùng hoặc thiếu nguồn bắt buộc. Vui lòng kiểm tra.",
      retryable: false,
    });
  }
  const [y, m, d] = dateStr.split("-").map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + 1));
  const yyyy = next.getUTCFullYear();
  const mm = String(next.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(next.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}T00:00:00+07:00`;
}

export async function listFeedback(
  filter?: {
    from?: string | null;
    to?: string | null;
    isHelpful?: boolean | null;
  } & PageParams,
  sb: SupabaseClient | null = defaultClient,
): Promise<PageResult<FeedbackListItem>> {
  const db = requireClient(sb);
  const limit = Math.max(1, Math.min(filter?.limit ?? 50, 200));
  const offset = Math.max(0, filter?.offset ?? 0);

  const pFrom = filter?.from ?? null;
  const pTo = filter?.to ?? null;
  const pIsHelpful = filter?.isHelpful ?? null;

  const { data, count, error, status } = await db
    .rpc(
      "list_feedback",
      {
        p_from: pFrom,
        p_to: pTo,
        p_is_helpful: pIsHelpful,
      },
      { count: "exact" },
    )
    .order("created_at", { ascending: false })
    .order("feedback_id", { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) {
    throw new AdminApiError(normalizeSupabaseError(error, { endpoint: "list_feedback", httpStatus: status }));
  }

  return {
    items: (data ?? []) as FeedbackListItem[],
    total: count ?? 0,
  };
}

export async function getDashboard(
  filter?: {
    from?: string | null;
    to?: string | null;
  },
  sb: SupabaseClient | null = defaultClient,
): Promise<DashboardResponse> {
  const db = requireClient(sb);
  const { data, error, status } = await db.rpc("get_dashboard", {
    p_from: filter?.from ?? null,
    p_to: filter?.to ?? null,
  });

  if (error) {
    throw new AdminApiError(normalizeSupabaseError(error, { endpoint: "get_dashboard", httpStatus: status }));
  }

  return data as DashboardResponse;
}
