import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

export type { Database, Json } from "./database.types";

export const DB_SCHEMA = "dreampulse" as const;

type Schema = Database[typeof DB_SCHEMA];
export type TableName = keyof Schema["Tables"];
export type Row<T extends TableName> = Schema["Tables"][T]["Row"];
export type Insert<T extends TableName> = Schema["Tables"][T]["Insert"];
export type Update<T extends TableName> = Schema["Tables"][T]["Update"];
export type FunctionName = keyof Schema["Functions"];
export type FnArgs<F extends FunctionName> = Schema["Functions"][F]["Args"];
export type FnReturns<F extends FunctionName> = Schema["Functions"][F]["Returns"];

export type DreamPulseClient = SupabaseClient<Database, typeof DB_SCHEMA>;

export const CAPTURES_BUCKET = "captures";

/** Storage path for a capture: {company}/{user}/{yyyy-mm-dd}/{uuid}.webp */
export function capturePath(companyId: string, userId: string, capturedAt: Date, id: string): string {
  const day = capturedAt.toISOString().slice(0, 10);
  return `${companyId}/${userId}/${day}/${id}.webp`;
}

export type MembershipContext = {
  company_id: string;
  company_name: string;
  company_slug: string;
  timezone: string;
  plan_id: "basic" | "pro" | "enterprise";
  seat_limit: number;
  company_status: string;
  require_mfa: boolean;
  role: "admin" | "employee";
  is_owner: boolean;
  title: string | null;
  username: string;
  department: string | null;
  /** Absent on databases older than the consent step. */
  monitoring_consent_at?: string | null;
};

export type SessionContext = {
  user_id: string | null;
  is_super_admin: boolean;
  profile: Row<"profiles"> | null;
  memberships: MembershipContext[];
};

/**
 * Business-rule errors from Postgres functions are raised with SQLSTATE P0001, a user-facing
 * message and the machine code in `hint`. Everything else becomes a generic message.
 */
export class ActionError extends Error {
  constructor(
    message: string,
    public readonly code: string,
  ) {
    super(message);
    this.name = "ActionError";
  }
}

export function toActionError(error: PostgrestError | { message: string; code?: string; hint?: string } | null): ActionError | null {
  if (!error) return null;
  if (error.code === "P0001") return new ActionError(error.message, error.hint ?? "rule");
  if (error.code === "42501") return new ActionError("You do not have permission to do that.", "forbidden");
  if (error.code === "23505") return new ActionError("That already exists.", "duplicate");
  if (error.code === "23514") return new ActionError("Some values are outside the allowed range.", "invalid");
  if (error.code === "23503") return new ActionError("That item is in use or no longer exists.", "reference");
  return new ActionError("Something went wrong. Try again in a moment.", error.code ?? "unknown");
}
