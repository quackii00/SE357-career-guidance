import type { SupabaseClient } from "@supabase/supabase-js";
import { client as defaultClient } from "./service";
import { AdminApiError, normalizeSupabaseError } from "./supabaseErrors";

export interface RegionRow {
  id: string;
  name: string;
}

export interface DatasetVersionRow {
  version: number | string;
  updated_at: string;
}

export interface MajorRow {
  id: string;
  code: string;
  name: string;
  description: string;
  careers: string;
  source_url: string;
  checked_at: string;
  is_active: boolean;
}

export type MajorCreateInput = Omit<MajorRow, "id">;
export type MajorUpdateInput = Partial<MajorCreateInput>;

export interface UniversityRow {
  id: string;
  code: string;
  name: string;
  address: string;
  region_id: string;
  website: string;
  is_active: boolean;
}

export type UniversityCreateInput = Omit<UniversityRow, "id">;
export type UniversityUpdateInput = Partial<UniversityCreateInput>;

export interface SubjectRow {
  id: string;
  code: string;
  name: string;
  is_active: boolean;
}

export type SubjectCreateInput = Omit<SubjectRow, "id">;
export type SubjectUpdateInput = Partial<SubjectCreateInput>;

export interface InterestRow {
  id: string;
  code: string;
  name: string;
  is_active: boolean;
}

export type InterestCreateInput = Omit<InterestRow, "id">;
export type InterestUpdateInput = Partial<InterestCreateInput>;

export interface MajorSubjectRow {
  major_id: string;
  subject_id: string;
  rationale: string;
  source_url: string;
  checked_at: string;
  version: number;
  is_active: boolean;
}

export type MajorSubjectCreateInput = Omit<MajorSubjectRow, "version">;
export type MajorSubjectUpdateInput = Partial<
  Omit<MajorSubjectRow, "major_id" | "subject_id" | "version">
>;

export interface MajorInterestRow {
  major_id: string;
  interest_id: string;
  rationale: string;
  source_url: string;
  checked_at: string;
  version: number;
  is_active: boolean;
}

export type MajorInterestCreateInput = Omit<MajorInterestRow, "version">;
export type MajorInterestUpdateInput = Partial<
  Omit<MajorInterestRow, "major_id" | "interest_id" | "version">
>;

export interface ProgramRow {
  id: string;
  major_id: string;
  university_id: string;
  code: string;
  year: number;
  is_active: boolean;
}

export interface AdmissionInfoRow {
  id: string;
  program_id: string;
  combinations: string[] | null;
  method: string | null;
  tuition: number | null;
  tuition_unit: string | null;
  source_url: string;
  checked_at: string;
}

export interface SaveProgramInput {
  id?: string | null;
  major_id: string;
  university_id: string;
  code: string;
  year: number;
  is_active: boolean;
}

export interface SaveAdmissionInput {
  id?: string | null;
  combinations: string[] | null;
  method: string | null;
  tuition: number | null;
  tuition_unit: string | null;
  source_url: string;
  checked_at: string;
}

export interface SaveProgramResult {
  dataset_version: string;
  program: ProgramRow;
  admissions: AdmissionInfoRow[];
}

export interface PageParams {
  limit?: number;
  offset?: number;
}

export interface PageResult<T> {
  items: T[];
  total: number;
}

export interface MutationResult<T> {
  data: T;
  datasetVersion: string | null;
  versionRefreshError?: AdminApiError;
}

const MAJOR_COLS = "id,code,name,description,careers,source_url,checked_at,is_active";
const UNIVERSITY_COLS = "id,code,name,address,region_id,website,is_active";
const SUBJECT_COLS = "id,code,name,is_active";
const INTEREST_COLS = "id,code,name,is_active";
const MAJOR_SUBJECT_COLS = "major_id,subject_id,rationale,source_url,checked_at,version,is_active";
const MAJOR_INTEREST_COLS = "major_id,interest_id,rationale,source_url,checked_at,version,is_active";
const PROGRAM_COLS = "id,major_id,university_id,code,year,is_active";
const ADMISSION_COLS = "id,program_id,combinations,method,tuition,tuition_unit,source_url,checked_at";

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

function escapeIlike(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

function pageRange(params?: PageParams): { from: number; to: number } {
  const limit = Math.max(1, Math.min(params?.limit ?? 50, 200));
  const offset = Math.max(0, params?.offset ?? 0);
  return { from: offset, to: offset + limit - 1 };
}

export function parseDatasetVersion(raw: number | string): string {
  if (typeof raw === "number") {
    if (!Number.isSafeInteger(raw) || raw <= 0) {
      throw new AdminApiError({
        code: "INVALID_INPUT",
        userMessage: "Phiên bản dữ liệu không hợp lệ.",
        retryable: false,
      });
    }
    return String(raw);
  }
  if (typeof raw === "string" && /^[1-9]\d*$/.test(raw)) {
    return raw;
  }
  throw new AdminApiError({
    code: "INVALID_INPUT",
    userMessage: "Phiên bản dữ liệu không hợp lệ.",
    retryable: false,
  });
}

export async function getCurrentDatasetVersion(
  sb: SupabaseClient | null = defaultClient,
): Promise<string> {
  const db = requireClient(sb);
  const { data, error, status } = await db
    .from("dataset_version")
    .select("version,updated_at")
    .order("version", { ascending: false })
    .limit(1)
    .single();

  if (error) {
    throw new AdminApiError(normalizeSupabaseError(error, { endpoint: "dataset_version", httpStatus: status }));
  }
  return parseDatasetVersion((data as DatasetVersionRow).version);
}

async function attachVersion<T>(data: T, sb: SupabaseClient): Promise<MutationResult<T>> {
  try {
    const datasetVersion = await getCurrentDatasetVersion(sb);
    return { data, datasetVersion };
  } catch (err) {
    const normalized =
      err instanceof AdminApiError
        ? err
        : new AdminApiError(normalizeSupabaseError(err, { endpoint: "dataset_version" }));
    return { data, datasetVersion: null, versionRefreshError: normalized };
  }
}

export async function listRegions(sb: SupabaseClient | null = defaultClient): Promise<RegionRow[]> {
  const db = requireClient(sb);
  const { data, error, status } = await db
    .from("region")
    .select("id,name")
    .order("name", { ascending: true })
    .order("id", { ascending: true });
  if (error) {
    throw new AdminApiError(normalizeSupabaseError(error, { endpoint: "region", httpStatus: status }));
  }
  return (data ?? []) as RegionRow[];
}

export async function listMajors(
  filter?: { search?: string; isActive?: boolean } & PageParams,
  sb: SupabaseClient | null = defaultClient,
): Promise<PageResult<MajorRow>> {
  const db = requireClient(sb);
  const { from, to } = pageRange(filter);
  let query = db
    .from("major")
    .select(MAJOR_COLS, { count: "exact" })
    .order("code", { ascending: true })
    .order("id", { ascending: true })
    .range(from, to);

  if (typeof filter?.isActive === "boolean") {
    query = query.eq("is_active", filter.isActive);
  }
  if (filter?.search?.trim()) {
    const pat = `%${escapeIlike(filter.search.trim())}%`;
    query = query.or(`code.ilike.${pat},name.ilike.${pat}`);
  }

  const { data, count, error, status } = await query;
  if (error) {
    throw new AdminApiError(normalizeSupabaseError(error, { endpoint: "major", httpStatus: status }));
  }
  return { items: (data ?? []) as MajorRow[], total: count ?? 0 };
}

export async function createMajor(
  input: MajorCreateInput,
  sb: SupabaseClient | null = defaultClient,
): Promise<MutationResult<MajorRow>> {
  const db = requireClient(sb);
  const { data, error, status } = await db
    .from("major")
    .insert(input)
    .select(MAJOR_COLS)
    .single();
  if (error) {
    throw new AdminApiError(normalizeSupabaseError(error, { endpoint: "major", httpStatus: status }));
  }
  return attachVersion(data as MajorRow, db);
}

export async function updateMajor(
  id: string,
  patch: MajorUpdateInput,
  sb: SupabaseClient | null = defaultClient,
): Promise<MutationResult<MajorRow>> {
  const db = requireClient(sb);
  const { data, error, status } = await db
    .from("major")
    .update(patch)
    .eq("id", id)
    .select(MAJOR_COLS);
  if (error) {
    throw new AdminApiError(normalizeSupabaseError(error, { endpoint: "major", httpStatus: status }));
  }
  if (!data || data.length === 0) {
    throw new AdminApiError({
      code: "ROW_NOT_AVAILABLE",
      userMessage: "Không thể hoàn tất thao tác. Vui lòng thử lại.",
      httpStatus: 200,
      retryable: false,
    });
  }
  return attachVersion(data[0] as MajorRow, db);
}

export async function listUniversities(
  filter?: { search?: string; regionId?: string; isActive?: boolean } & PageParams,
  sb: SupabaseClient | null = defaultClient,
): Promise<PageResult<UniversityRow>> {
  const db = requireClient(sb);
  const { from, to } = pageRange(filter);
  let query = db
    .from("university")
    .select(UNIVERSITY_COLS, { count: "exact" })
    .order("code", { ascending: true })
    .order("id", { ascending: true })
    .range(from, to);

  if (typeof filter?.isActive === "boolean") {
    query = query.eq("is_active", filter.isActive);
  }
  if (filter?.regionId) {
    query = query.eq("region_id", filter.regionId);
  }
  if (filter?.search?.trim()) {
    const pat = `%${escapeIlike(filter.search.trim())}%`;
    query = query.or(`code.ilike.${pat},name.ilike.${pat}`);
  }

  const { data, count, error, status } = await query;
  if (error) {
    throw new AdminApiError(normalizeSupabaseError(error, { endpoint: "university", httpStatus: status }));
  }
  return { items: (data ?? []) as UniversityRow[], total: count ?? 0 };
}

export async function createUniversity(
  input: UniversityCreateInput,
  sb: SupabaseClient | null = defaultClient,
): Promise<MutationResult<UniversityRow>> {
  const db = requireClient(sb);
  const { data, error, status } = await db
    .from("university")
    .insert(input)
    .select(UNIVERSITY_COLS)
    .single();
  if (error) {
    throw new AdminApiError(normalizeSupabaseError(error, { endpoint: "university", httpStatus: status }));
  }
  return attachVersion(data as UniversityRow, db);
}

export async function updateUniversity(
  id: string,
  patch: UniversityUpdateInput,
  sb: SupabaseClient | null = defaultClient,
): Promise<MutationResult<UniversityRow>> {
  const db = requireClient(sb);
  const { data, error, status } = await db
    .from("university")
    .update(patch)
    .eq("id", id)
    .select(UNIVERSITY_COLS);
  if (error) {
    throw new AdminApiError(normalizeSupabaseError(error, { endpoint: "university", httpStatus: status }));
  }
  if (!data || data.length === 0) {
    throw new AdminApiError({
      code: "ROW_NOT_AVAILABLE",
      userMessage: "Không thể hoàn tất thao tác. Vui lòng thử lại.",
      httpStatus: 200,
      retryable: false,
    });
  }
  return attachVersion(data[0] as UniversityRow, db);
}

export async function listSubjects(
  filter?: { search?: string; isActive?: boolean } & PageParams,
  sb: SupabaseClient | null = defaultClient,
): Promise<PageResult<SubjectRow>> {
  const db = requireClient(sb);
  const { from, to } = pageRange(filter);
  let query = db
    .from("subject")
    .select(SUBJECT_COLS, { count: "exact" })
    .order("code", { ascending: true })
    .order("id", { ascending: true })
    .range(from, to);

  if (typeof filter?.isActive === "boolean") {
    query = query.eq("is_active", filter.isActive);
  }
  if (filter?.search?.trim()) {
    const pat = `%${escapeIlike(filter.search.trim())}%`;
    query = query.or(`code.ilike.${pat},name.ilike.${pat}`);
  }

  const { data, count, error, status } = await query;
  if (error) {
    throw new AdminApiError(normalizeSupabaseError(error, { endpoint: "subject", httpStatus: status }));
  }
  return { items: (data ?? []) as SubjectRow[], total: count ?? 0 };
}

export async function createSubject(
  input: SubjectCreateInput,
  sb: SupabaseClient | null = defaultClient,
): Promise<MutationResult<SubjectRow>> {
  const db = requireClient(sb);
  const { data, error, status } = await db
    .from("subject")
    .insert(input)
    .select(SUBJECT_COLS)
    .single();
  if (error) {
    throw new AdminApiError(normalizeSupabaseError(error, { endpoint: "subject", httpStatus: status }));
  }
  return attachVersion(data as SubjectRow, db);
}

export async function updateSubject(
  id: string,
  patch: SubjectUpdateInput,
  sb: SupabaseClient | null = defaultClient,
): Promise<MutationResult<SubjectRow>> {
  const db = requireClient(sb);
  const { data, error, status } = await db
    .from("subject")
    .update(patch)
    .eq("id", id)
    .select(SUBJECT_COLS);
  if (error) {
    throw new AdminApiError(normalizeSupabaseError(error, { endpoint: "subject", httpStatus: status }));
  }
  if (!data || data.length === 0) {
    throw new AdminApiError({
      code: "ROW_NOT_AVAILABLE",
      userMessage: "Không thể hoàn tất thao tác. Vui lòng thử lại.",
      httpStatus: 200,
      retryable: false,
    });
  }
  return attachVersion(data[0] as SubjectRow, db);
}

export async function listInterests(
  filter?: { search?: string; isActive?: boolean } & PageParams,
  sb: SupabaseClient | null = defaultClient,
): Promise<PageResult<InterestRow>> {
  const db = requireClient(sb);
  const { from, to } = pageRange(filter);
  let query = db
    .from("interest")
    .select(INTEREST_COLS, { count: "exact" })
    .order("code", { ascending: true })
    .order("id", { ascending: true })
    .range(from, to);

  if (typeof filter?.isActive === "boolean") {
    query = query.eq("is_active", filter.isActive);
  }
  if (filter?.search?.trim()) {
    const pat = `%${escapeIlike(filter.search.trim())}%`;
    query = query.or(`code.ilike.${pat},name.ilike.${pat}`);
  }

  const { data, count, error, status } = await query;
  if (error) {
    throw new AdminApiError(normalizeSupabaseError(error, { endpoint: "interest", httpStatus: status }));
  }
  return { items: (data ?? []) as InterestRow[], total: count ?? 0 };
}

export async function createInterest(
  input: InterestCreateInput,
  sb: SupabaseClient | null = defaultClient,
): Promise<MutationResult<InterestRow>> {
  const db = requireClient(sb);
  const { data, error, status } = await db
    .from("interest")
    .insert(input)
    .select(INTEREST_COLS)
    .single();
  if (error) {
    throw new AdminApiError(normalizeSupabaseError(error, { endpoint: "interest", httpStatus: status }));
  }
  return attachVersion(data as InterestRow, db);
}

export async function updateInterest(
  id: string,
  patch: InterestUpdateInput,
  sb: SupabaseClient | null = defaultClient,
): Promise<MutationResult<InterestRow>> {
  const db = requireClient(sb);
  const { data, error, status } = await db
    .from("interest")
    .update(patch)
    .eq("id", id)
    .select(INTEREST_COLS);
  if (error) {
    throw new AdminApiError(normalizeSupabaseError(error, { endpoint: "interest", httpStatus: status }));
  }
  if (!data || data.length === 0) {
    throw new AdminApiError({
      code: "ROW_NOT_AVAILABLE",
      userMessage: "Không thể hoàn tất thao tác. Vui lòng thử lại.",
      httpStatus: 200,
      retryable: false,
    });
  }
  return attachVersion(data[0] as InterestRow, db);
}

export async function listMajorSubjects(
  filter?: { majorId?: string; subjectId?: string; isActive?: boolean } & PageParams,
  sb: SupabaseClient | null = defaultClient,
): Promise<PageResult<MajorSubjectRow>> {
  const db = requireClient(sb);
  const { from, to } = pageRange(filter);
  let query = db
    .from("major_subject")
    .select(MAJOR_SUBJECT_COLS, { count: "exact" })
    .order("major_id", { ascending: true })
    .order("subject_id", { ascending: true })
    .range(from, to);

  if (filter?.majorId) query = query.eq("major_id", filter.majorId);
  if (filter?.subjectId) query = query.eq("subject_id", filter.subjectId);
  if (typeof filter?.isActive === "boolean") query = query.eq("is_active", filter.isActive);

  const { data, count, error, status } = await query;
  if (error) {
    throw new AdminApiError(normalizeSupabaseError(error, { endpoint: "major_subject", httpStatus: status }));
  }
  return { items: (data ?? []) as MajorSubjectRow[], total: count ?? 0 };
}

export async function createMajorSubject(
  input: MajorSubjectCreateInput,
  sb: SupabaseClient | null = defaultClient,
): Promise<MutationResult<MajorSubjectRow>> {
  const db = requireClient(sb);
  const { data, error, status } = await db
    .from("major_subject")
    .insert(input)
    .select(MAJOR_SUBJECT_COLS)
    .single();
  if (error) {
    throw new AdminApiError(normalizeSupabaseError(error, { endpoint: "major_subject", httpStatus: status }));
  }
  return attachVersion(data as MajorSubjectRow, db);
}

export async function updateMajorSubject(
  majorId: string,
  subjectId: string,
  patch: MajorSubjectUpdateInput,
  sb: SupabaseClient | null = defaultClient,
): Promise<MutationResult<MajorSubjectRow>> {
  const db = requireClient(sb);
  const { data, error, status } = await db
    .from("major_subject")
    .update(patch)
    .eq("major_id", majorId)
    .eq("subject_id", subjectId)
    .select(MAJOR_SUBJECT_COLS);
  if (error) {
    throw new AdminApiError(normalizeSupabaseError(error, { endpoint: "major_subject", httpStatus: status }));
  }
  if (!data || data.length === 0) {
    throw new AdminApiError({
      code: "ROW_NOT_AVAILABLE",
      userMessage: "Không thể hoàn tất thao tác. Vui lòng thử lại.",
      httpStatus: 200,
      retryable: false,
    });
  }
  return attachVersion(data[0] as MajorSubjectRow, db);
}

export async function listMajorInterests(
  filter?: { majorId?: string; interestId?: string; isActive?: boolean } & PageParams,
  sb: SupabaseClient | null = defaultClient,
): Promise<PageResult<MajorInterestRow>> {
  const db = requireClient(sb);
  const { from, to } = pageRange(filter);
  let query = db
    .from("major_interest")
    .select(MAJOR_INTEREST_COLS, { count: "exact" })
    .order("major_id", { ascending: true })
    .order("interest_id", { ascending: true })
    .range(from, to);

  if (filter?.majorId) query = query.eq("major_id", filter.majorId);
  if (filter?.interestId) query = query.eq("interest_id", filter.interestId);
  if (typeof filter?.isActive === "boolean") query = query.eq("is_active", filter.isActive);

  const { data, count, error, status } = await query;
  if (error) {
    throw new AdminApiError(normalizeSupabaseError(error, { endpoint: "major_interest", httpStatus: status }));
  }
  return { items: (data ?? []) as MajorInterestRow[], total: count ?? 0 };
}

export async function createMajorInterest(
  input: MajorInterestCreateInput,
  sb: SupabaseClient | null = defaultClient,
): Promise<MutationResult<MajorInterestRow>> {
  const db = requireClient(sb);
  const { data, error, status } = await db
    .from("major_interest")
    .insert(input)
    .select(MAJOR_INTEREST_COLS)
    .single();
  if (error) {
    throw new AdminApiError(normalizeSupabaseError(error, { endpoint: "major_interest", httpStatus: status }));
  }
  return attachVersion(data as MajorInterestRow, db);
}

export async function updateMajorInterest(
  majorId: string,
  interestId: string,
  patch: MajorInterestUpdateInput,
  sb: SupabaseClient | null = defaultClient,
): Promise<MutationResult<MajorInterestRow>> {
  const db = requireClient(sb);
  const { data, error, status } = await db
    .from("major_interest")
    .update(patch)
    .eq("major_id", majorId)
    .eq("interest_id", interestId)
    .select(MAJOR_INTEREST_COLS);
  if (error) {
    throw new AdminApiError(normalizeSupabaseError(error, { endpoint: "major_interest", httpStatus: status }));
  }
  if (!data || data.length === 0) {
    throw new AdminApiError({
      code: "ROW_NOT_AVAILABLE",
      userMessage: "Không thể hoàn tất thao tác. Vui lòng thử lại.",
      httpStatus: 200,
      retryable: false,
    });
  }
  return attachVersion(data[0] as MajorInterestRow, db);
}

export async function listPrograms(
  filter?: { majorId?: string; universityId?: string; year?: number; isActive?: boolean } & PageParams,
  sb: SupabaseClient | null = defaultClient,
): Promise<PageResult<ProgramRow>> {
  const db = requireClient(sb);
  const { from, to } = pageRange(filter);
  let query = db
    .from("program")
    .select(PROGRAM_COLS, { count: "exact" })
    .order("year", { ascending: false })
    .order("code", { ascending: true })
    .order("id", { ascending: true })
    .range(from, to);

  if (filter?.majorId) query = query.eq("major_id", filter.majorId);
  if (filter?.universityId) query = query.eq("university_id", filter.universityId);
  if (typeof filter?.year === "number") query = query.eq("year", filter.year);
  if (typeof filter?.isActive === "boolean") query = query.eq("is_active", filter.isActive);

  const { data, count, error, status } = await query;
  if (error) {
    throw new AdminApiError(normalizeSupabaseError(error, { endpoint: "program", httpStatus: status }));
  }
  return { items: (data ?? []) as ProgramRow[], total: count ?? 0 };
}

export async function listAdmissionsByProgram(
  programId: string,
  sb: SupabaseClient | null = defaultClient,
): Promise<AdmissionInfoRow[]> {
  const db = requireClient(sb);
  const { data, error, status } = await db
    .from("admission_info")
    .select(ADMISSION_COLS)
    .eq("program_id", programId)
    .order("checked_at", { ascending: false })
    .order("id", { ascending: true });

  if (error) {
    throw new AdminApiError(normalizeSupabaseError(error, { endpoint: "admission_info", httpStatus: status }));
  }
  return (data ?? []) as AdmissionInfoRow[];
}

export async function saveProgram(
  program: SaveProgramInput,
  admissions: SaveAdmissionInput[] = [],
  sb: SupabaseClient | null = defaultClient,
): Promise<SaveProgramResult> {
  const db = requireClient(sb);
  const { data, error, status } = await db.rpc("save_program", {
    p_program: program,
    p_admissions: admissions,
  });

  if (error) {
    throw new AdminApiError(normalizeSupabaseError(error, { endpoint: "save_program", httpStatus: status }));
  }

  return data as SaveProgramResult;
}
