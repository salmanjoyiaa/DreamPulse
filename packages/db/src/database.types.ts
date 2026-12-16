
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "dreampulse": {
          Tables: {
            "activity_samples": {
                  Row: {
                    "active_seconds": number,"company_id": string,"device_id": string | null,"id": number,"seconds": number,"seed_batch_id": string | null,"started_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active_seconds": number,"company_id": string,"device_id"?: string | null,"id"?: never,"seconds": number,"seed_batch_id"?: string | null,"started_at": string,"user_id": string
                  }
                  Update: {
                    "active_seconds"?: number,"company_id"?: string,"device_id"?: string | null,"id"?: never,"seconds"?: number,"seed_batch_id"?: string | null,"started_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "activity_samples_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activity_samples_device_id_fkey"
      columns: ["device_id"]
isOneToOne: false
      referencedRelation: "devices"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activity_samples_seed_batch_id_fkey"
      columns: ["seed_batch_id"]
isOneToOne: false
      referencedRelation: "seed_batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activity_samples_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"app_rules": {
                  Row: {
                    "category": string,"company_id": string,"created_at": string,"id": string,"kind": string,"pattern": string,"seed_batch_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "category": string,"company_id": string,"created_at"?: string,"id"?: string,"kind": string,"pattern": string,"seed_batch_id"?: string | null
                  }
                  Update: {
                    "category"?: string,"company_id"?: string,"created_at"?: string,"id"?: string,"kind"?: string,"pattern"?: string,"seed_batch_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "app_rules_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "app_rules_seed_batch_id_fkey"
      columns: ["seed_batch_id"]
isOneToOne: false
      referencedRelation: "seed_batches"
      referencedColumns: ["id"]
    }
                  ]
                },"app_usage": {
                  Row: {
                    "app_name": string,"company_id": string,"day": string,"hour": number,"id": string,"project_id": string | null,"seconds": number,"seed_batch_id": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "app_name": string,"company_id": string,"day": string,"hour": number,"id"?: string,"project_id"?: string | null,"seconds": number,"seed_batch_id"?: string | null,"user_id": string
                  }
                  Update: {
                    "app_name"?: string,"company_id"?: string,"day"?: string,"hour"?: number,"id"?: string,"project_id"?: string | null,"seconds"?: number,"seed_batch_id"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "app_usage_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "app_usage_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "app_usage_seed_batch_id_fkey"
      columns: ["seed_batch_id"]
isOneToOne: false
      referencedRelation: "seed_batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "app_usage_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"attendance_days": {
                  Row: {
                    "break_seconds": number,"company_id": string,"first_in": string | null,"goal_seconds": number,"id": string,"idle_seconds": number,"last_out": string | null,"late_minutes": number,"logged_seconds": number,"scheduled_start": string | null,"seed_batch_id": string | null,"status": string,"updated_at": string,"user_id": string,"work_date": string,"work_seconds": number
                  }
                  ComputedFields: never
                  Insert: {
                    "break_seconds"?: number,"company_id": string,"first_in"?: string | null,"goal_seconds"?: number,"id"?: string,"idle_seconds"?: number,"last_out"?: string | null,"late_minutes"?: number,"logged_seconds"?: number,"scheduled_start"?: string | null,"seed_batch_id"?: string | null,"status"?: string,"updated_at"?: string,"user_id": string,"work_date": string,"work_seconds"?: number
                  }
                  Update: {
                    "break_seconds"?: number,"company_id"?: string,"first_in"?: string | null,"goal_seconds"?: number,"id"?: string,"idle_seconds"?: number,"last_out"?: string | null,"late_minutes"?: number,"logged_seconds"?: number,"scheduled_start"?: string | null,"seed_batch_id"?: string | null,"status"?: string,"updated_at"?: string,"user_id"?: string,"work_date"?: string,"work_seconds"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "attendance_days_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_days_seed_batch_id_fkey"
      columns: ["seed_batch_id"]
isOneToOne: false
      referencedRelation: "seed_batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_days_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_log": {
                  Row: {
                    "action": string,"actor_label": string,"actor_user_id": string | null,"company_id": string | null,"created_at": string,"id": number,"metadata": NonNullable<Json>,"reason": string | null,"seed_batch_id": string | null,"subject_user_id": string | null,"target_id": string | null,"target_type": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_label": string,"actor_user_id"?: string | null,"company_id"?: string | null,"created_at"?: string,"id"?: never,"metadata"?: NonNullable<Json>,"reason"?: string | null,"seed_batch_id"?: string | null,"subject_user_id"?: string | null,"target_id"?: string | null,"target_type"?: string | null
                  }
                  Update: {
                    "action"?: string,"actor_label"?: string,"actor_user_id"?: string | null,"company_id"?: string | null,"created_at"?: string,"id"?: never,"metadata"?: NonNullable<Json>,"reason"?: string | null,"seed_batch_id"?: string | null,"subject_user_id"?: string | null,"target_id"?: string | null,"target_type"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_log_seed_batch_id_fkey"
      columns: ["seed_batch_id"]
isOneToOne: false
      referencedRelation: "seed_batches"
      referencedColumns: ["id"]
    }
                  ]
                },"breaks": {
                  Row: {
                    "company_id": string,"ended_at": string | null,"id": string,"kind": string,"seed_batch_id": string | null,"started_at": string,"time_entry_id": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"ended_at"?: string | null,"id"?: string,"kind": string,"seed_batch_id"?: string | null,"started_at": string,"time_entry_id"?: string | null,"user_id": string
                  }
                  Update: {
                    "company_id"?: string,"ended_at"?: string | null,"id"?: string,"kind"?: string,"seed_batch_id"?: string | null,"started_at"?: string,"time_entry_id"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "breaks_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "breaks_seed_batch_id_fkey"
      columns: ["seed_batch_id"]
isOneToOne: false
      referencedRelation: "seed_batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "breaks_time_entry_id_fkey"
      columns: ["time_entry_id"]
isOneToOne: false
      referencedRelation: "time_entries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "breaks_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"capture_policies": {
                  Row: {
                    "activated_at": string | null,"approved_at": string | null,"approved_by": string | null,"auto_break_seconds": number,"auto_resume": boolean,"backdate_idle": boolean,"blur_by_default": boolean,"capture_interval_minutes": number,"company_id": string,"created_at": string,"created_by": string | null,"id": string,"idle_warning_seconds": number,"notify_on_admin_view": boolean,"pause_on_lock": boolean,"require_acknowledgement": boolean,"retention_days": number,"review_note": string | null,"screenshots_enabled": boolean,"seed_batch_id": string | null,"skip_private_windows": boolean,"status": string,"submitted_at": string | null,"track_apps": boolean,"track_websites": boolean,"version": number,"work_window_only": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "activated_at"?: string | null,"approved_at"?: string | null,"approved_by"?: string | null,"auto_break_seconds"?: number,"auto_resume"?: boolean,"backdate_idle"?: boolean,"blur_by_default"?: boolean,"capture_interval_minutes"?: number,"company_id": string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"idle_warning_seconds"?: number,"notify_on_admin_view"?: boolean,"pause_on_lock"?: boolean,"require_acknowledgement"?: boolean,"retention_days"?: number,"review_note"?: string | null,"screenshots_enabled"?: boolean,"seed_batch_id"?: string | null,"skip_private_windows"?: boolean,"status"?: string,"submitted_at"?: string | null,"track_apps"?: boolean,"track_websites"?: boolean,"version": number,"work_window_only"?: boolean
                  }
                  Update: {
                    "activated_at"?: string | null,"approved_at"?: string | null,"approved_by"?: string | null,"auto_break_seconds"?: number,"auto_resume"?: boolean,"backdate_idle"?: boolean,"blur_by_default"?: boolean,"capture_interval_minutes"?: number,"company_id"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"idle_warning_seconds"?: number,"notify_on_admin_view"?: boolean,"pause_on_lock"?: boolean,"require_acknowledgement"?: boolean,"retention_days"?: number,"review_note"?: string | null,"screenshots_enabled"?: boolean,"seed_batch_id"?: string | null,"skip_private_windows"?: boolean,"status"?: string,"submitted_at"?: string | null,"track_apps"?: boolean,"track_websites"?: boolean,"version"?: number,"work_window_only"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "capture_policies_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "capture_policies_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "capture_policies_seed_batch_id_fkey"
      columns: ["seed_batch_id"]
isOneToOne: false
      referencedRelation: "seed_batches"
      referencedColumns: ["id"]
    }
                  ]
                },"captures": {
                  Row: {
                    "app_name": string | null,"bytes": number | null,"captured_at": string,"company_id": string,"created_at": string,"delete_reason": string | null,"deleted_at": string | null,"device_id": string | null,"domain": string | null,"expires_at": string,"flag_reason": string | null,"flagged": boolean,"flagged_by": string | null,"height": number | null,"id": string,"policy_id": string | null,"project_id": string | null,"seed_batch_id": string | null,"skipped_reason": string | null,"slot": number | null,"storage_path": string | null,"user_id": string,"width": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "app_name"?: string | null,"bytes"?: number | null,"captured_at": string,"company_id": string,"created_at"?: string,"delete_reason"?: string | null,"deleted_at"?: string | null,"device_id"?: string | null,"domain"?: string | null,"expires_at": string,"flag_reason"?: string | null,"flagged"?: boolean,"flagged_by"?: string | null,"height"?: number | null,"id"?: string,"policy_id"?: string | null,"project_id"?: string | null,"seed_batch_id"?: string | null,"skipped_reason"?: string | null,"slot"?: number | null,"storage_path"?: string | null,"user_id": string,"width"?: number | null
                  }
                  Update: {
                    "app_name"?: string | null,"bytes"?: number | null,"captured_at"?: string,"company_id"?: string,"created_at"?: string,"delete_reason"?: string | null,"deleted_at"?: string | null,"device_id"?: string | null,"domain"?: string | null,"expires_at"?: string,"flag_reason"?: string | null,"flagged"?: boolean,"flagged_by"?: string | null,"height"?: number | null,"id"?: string,"policy_id"?: string | null,"project_id"?: string | null,"seed_batch_id"?: string | null,"skipped_reason"?: string | null,"slot"?: number | null,"storage_path"?: string | null,"user_id"?: string,"width"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "captures_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "captures_device_id_fkey"
      columns: ["device_id"]
isOneToOne: false
      referencedRelation: "devices"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "captures_flagged_by_fkey"
      columns: ["flagged_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "captures_policy_id_fkey"
      columns: ["policy_id"]
isOneToOne: false
      referencedRelation: "capture_policies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "captures_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "captures_seed_batch_id_fkey"
      columns: ["seed_batch_id"]
isOneToOne: false
      referencedRelation: "seed_batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "captures_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"companies": {
                  Row: {
                    "billing": string,"created_at": string,"feature_overrides": NonNullable<Json>,"id": string,"name": string,"plan_id": string,"region": string,"require_mfa": boolean,"seat_limit": number,"seed_batch_id": string | null,"slug": string,"status": string,"storage_limit_gb": number,"timezone": string
                  }
                  ComputedFields: never
                  Insert: {
                    "billing"?: string,"created_at"?: string,"feature_overrides"?: NonNullable<Json>,"id"?: string,"name": string,"plan_id"?: string,"region"?: string,"require_mfa"?: boolean,"seat_limit"?: number,"seed_batch_id"?: string | null,"slug": string,"status"?: string,"storage_limit_gb"?: number,"timezone"?: string
                  }
                  Update: {
                    "billing"?: string,"created_at"?: string,"feature_overrides"?: NonNullable<Json>,"id"?: string,"name"?: string,"plan_id"?: string,"region"?: string,"require_mfa"?: boolean,"seat_limit"?: number,"seed_batch_id"?: string | null,"slug"?: string,"status"?: string,"storage_limit_gb"?: number,"timezone"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "companies_plan_id_fkey"
      columns: ["plan_id"]
isOneToOne: false
      referencedRelation: "plans"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "companies_seed_batch_id_fkey"
      columns: ["seed_batch_id"]
isOneToOne: false
      referencedRelation: "seed_batches"
      referencedColumns: ["id"]
    }
                  ]
                },"demo_requests": {
                  Row: {
                    "company": string,"created_at": string,"email": string,"full_name": string,"id": string,"ip_hash": string | null,"message": string | null,"team_size": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company": string,"created_at"?: string,"email": string,"full_name": string,"id"?: string,"ip_hash"?: string | null,"message"?: string | null,"team_size": string
                  }
                  Update: {
                    "company"?: string,"created_at"?: string,"email"?: string,"full_name"?: string,"id"?: string,"ip_hash"?: string | null,"message"?: string | null,"team_size"?: string
                  }
                  Relationships: [
                    
                  ]
                },"departments": {
                  Row: {
                    "company_id": string,"created_at": string,"id": string,"name": string,"seed_batch_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"created_at"?: string,"id"?: string,"name": string,"seed_batch_id"?: string | null
                  }
                  Update: {
                    "company_id"?: string,"created_at"?: string,"id"?: string,"name"?: string,"seed_batch_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "departments_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "departments_seed_batch_id_fkey"
      columns: ["seed_batch_id"]
isOneToOne: false
      referencedRelation: "seed_batches"
      referencedColumns: ["id"]
    }
                  ]
                },"device_heartbeats": {
                  Row: {
                    "app_version": string | null,"at": string,"company_id": string,"device_id": string,"id": number,"queue_depth": number,"seed_batch_id": string | null,"status": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "app_version"?: string | null,"at"?: string,"company_id": string,"device_id": string,"id"?: never,"queue_depth"?: number,"seed_batch_id"?: string | null,"status": string,"user_id": string
                  }
                  Update: {
                    "app_version"?: string | null,"at"?: string,"company_id"?: string,"device_id"?: string,"id"?: never,"queue_depth"?: number,"seed_batch_id"?: string | null,"status"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "device_heartbeats_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "device_heartbeats_device_id_fkey"
      columns: ["device_id"]
isOneToOne: false
      referencedRelation: "devices"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "device_heartbeats_seed_batch_id_fkey"
      columns: ["seed_batch_id"]
isOneToOne: false
      referencedRelation: "seed_batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "device_heartbeats_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"devices": {
                  Row: {
                    "app_version": string | null,"approved_at": string | null,"company_id": string,"enrolled_at": string,"fingerprint": string,"id": string,"last_heartbeat_at": string | null,"name": string,"os": string,"os_version": string | null,"ownership": string,"revoked_at": string | null,"seed_batch_id": string | null,"status": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "app_version"?: string | null,"approved_at"?: string | null,"company_id": string,"enrolled_at"?: string,"fingerprint": string,"id"?: string,"last_heartbeat_at"?: string | null,"name": string,"os": string,"os_version"?: string | null,"ownership"?: string,"revoked_at"?: string | null,"seed_batch_id"?: string | null,"status"?: string,"user_id": string
                  }
                  Update: {
                    "app_version"?: string | null,"approved_at"?: string | null,"company_id"?: string,"enrolled_at"?: string,"fingerprint"?: string,"id"?: string,"last_heartbeat_at"?: string | null,"name"?: string,"os"?: string,"os_version"?: string | null,"ownership"?: string,"revoked_at"?: string | null,"seed_batch_id"?: string | null,"status"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "devices_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "devices_seed_batch_id_fkey"
      columns: ["seed_batch_id"]
isOneToOne: false
      referencedRelation: "seed_batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "devices_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"health_checks": {
                  Row: {
                    "at": string,"component": string,"detail": string | null,"id": number,"latency_ms": number | null,"seed_batch_id": string | null,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "at"?: string,"component": string,"detail"?: string | null,"id"?: never,"latency_ms"?: number | null,"seed_batch_id"?: string | null,"status": string
                  }
                  Update: {
                    "at"?: string,"component"?: string,"detail"?: string | null,"id"?: never,"latency_ms"?: number | null,"seed_batch_id"?: string | null,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "health_checks_seed_batch_id_fkey"
      columns: ["seed_batch_id"]
isOneToOne: false
      referencedRelation: "seed_batches"
      referencedColumns: ["id"]
    }
                  ]
                },"holidays": {
                  Row: {
                    "company_id": string,"id": string,"name": string,"on_date": string,"seed_batch_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"id"?: string,"name": string,"on_date": string,"seed_batch_id"?: string | null
                  }
                  Update: {
                    "company_id"?: string,"id"?: string,"name"?: string,"on_date"?: string,"seed_batch_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "holidays_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "holidays_seed_batch_id_fkey"
      columns: ["seed_batch_id"]
isOneToOne: false
      referencedRelation: "seed_batches"
      referencedColumns: ["id"]
    }
                  ]
                },"invites": {
                  Row: {
                    "accepted_at": string | null,"company_id": string,"created_at": string,"email": string,"expires_at": string,"full_name": string,"id": string,"invited_by": string | null,"revoked_at": string | null,"role": string,"seed_batch_id": string | null,"token_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"company_id": string,"created_at"?: string,"email": string,"expires_at"?: string,"full_name": string,"id"?: string,"invited_by"?: string | null,"revoked_at"?: string | null,"role"?: string,"seed_batch_id"?: string | null,"token_hash": string
                  }
                  Update: {
                    "accepted_at"?: string | null,"company_id"?: string,"created_at"?: string,"email"?: string,"expires_at"?: string,"full_name"?: string,"id"?: string,"invited_by"?: string | null,"revoked_at"?: string | null,"role"?: string,"seed_batch_id"?: string | null,"token_hash"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invites_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invites_seed_batch_id_fkey"
      columns: ["seed_batch_id"]
isOneToOne: false
      referencedRelation: "seed_batches"
      referencedColumns: ["id"]
    }
                  ]
                },"jobs": {
                  Row: {
                    "attempts": number,"description": string,"id": string,"last_error": string | null,"last_run_at": string | null,"last_status": string | null,"next_run_at": string | null,"schedule": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"description": string,"id": string,"last_error"?: string | null,"last_run_at"?: string | null,"last_status"?: string | null,"next_run_at"?: string | null,"schedule": string
                  }
                  Update: {
                    "attempts"?: number,"description"?: string,"id"?: string,"last_error"?: string | null,"last_run_at"?: string | null,"last_status"?: string | null,"next_run_at"?: string | null,"schedule"?: string
                  }
                  Relationships: [
                    
                  ]
                },"leave_balances": {
                  Row: {
                    "company_id": string,"entitled_days": number,"id": string,"leave_type_id": string,"seed_batch_id": string | null,"used_days": number,"user_id": string,"year": number
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"entitled_days"?: number,"id"?: string,"leave_type_id": string,"seed_batch_id"?: string | null,"used_days"?: number,"user_id": string,"year": number
                  }
                  Update: {
                    "company_id"?: string,"entitled_days"?: number,"id"?: string,"leave_type_id"?: string,"seed_batch_id"?: string | null,"used_days"?: number,"user_id"?: string,"year"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "leave_balances_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leave_balances_leave_type_id_fkey"
      columns: ["leave_type_id"]
isOneToOne: false
      referencedRelation: "leave_types"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leave_balances_seed_batch_id_fkey"
      columns: ["seed_batch_id"]
isOneToOne: false
      referencedRelation: "seed_batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leave_balances_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"leave_requests": {
                  Row: {
                    "company_id": string,"created_at": string,"days": number,"ends_on": string,"half_day": boolean,"id": string,"is_emergency": boolean,"leave_type_id": string,"paid": boolean | null,"policy_flags": (string)[],"reason": string,"review_note": string | null,"reviewed_at": string | null,"reviewer_id": string | null,"seed_batch_id": string | null,"starts_on": string,"status": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"created_at"?: string,"days": number,"ends_on": string,"half_day"?: boolean,"id"?: string,"is_emergency"?: boolean,"leave_type_id": string,"paid"?: boolean | null,"policy_flags"?: (string)[],"reason"?: string,"review_note"?: string | null,"reviewed_at"?: string | null,"reviewer_id"?: string | null,"seed_batch_id"?: string | null,"starts_on": string,"status"?: string,"user_id": string
                  }
                  Update: {
                    "company_id"?: string,"created_at"?: string,"days"?: number,"ends_on"?: string,"half_day"?: boolean,"id"?: string,"is_emergency"?: boolean,"leave_type_id"?: string,"paid"?: boolean | null,"policy_flags"?: (string)[],"reason"?: string,"review_note"?: string | null,"reviewed_at"?: string | null,"reviewer_id"?: string | null,"seed_batch_id"?: string | null,"starts_on"?: string,"status"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "leave_requests_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leave_requests_leave_type_id_fkey"
      columns: ["leave_type_id"]
isOneToOne: false
      referencedRelation: "leave_types"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leave_requests_reviewer_id_fkey"
      columns: ["reviewer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leave_requests_seed_batch_id_fkey"
      columns: ["seed_batch_id"]
isOneToOne: false
      referencedRelation: "seed_batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leave_requests_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"leave_types": {
                  Row: {
                    "allow_emergency": boolean,"annual_days": number,"carry_over_days": number,"color": string,"company_id": string,"id": string,"is_active": boolean,"max_days_per_request": number | null,"name": string,"notice_days": number,"paid": boolean,"seed_batch_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "allow_emergency"?: boolean,"annual_days"?: number,"carry_over_days"?: number,"color"?: string,"company_id": string,"id"?: string,"is_active"?: boolean,"max_days_per_request"?: number | null,"name": string,"notice_days"?: number,"paid"?: boolean,"seed_batch_id"?: string | null
                  }
                  Update: {
                    "allow_emergency"?: boolean,"annual_days"?: number,"carry_over_days"?: number,"color"?: string,"company_id"?: string,"id"?: string,"is_active"?: boolean,"max_days_per_request"?: number | null,"name"?: string,"notice_days"?: number,"paid"?: boolean,"seed_batch_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "leave_types_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "leave_types_seed_batch_id_fkey"
      columns: ["seed_batch_id"]
isOneToOne: false
      referencedRelation: "seed_batches"
      referencedColumns: ["id"]
    }
                  ]
                },"live_status": {
                  Row: {
                    "company_id": string,"device_id": string | null,"last_heartbeat_at": string | null,"project_id": string | null,"seed_batch_id": string | null,"since": string,"status": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"device_id"?: string | null,"last_heartbeat_at"?: string | null,"project_id"?: string | null,"seed_batch_id"?: string | null,"since"?: string,"status"?: string,"user_id": string
                  }
                  Update: {
                    "company_id"?: string,"device_id"?: string | null,"last_heartbeat_at"?: string | null,"project_id"?: string | null,"seed_batch_id"?: string | null,"since"?: string,"status"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "live_status_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "live_status_device_id_fkey"
      columns: ["device_id"]
isOneToOne: false
      referencedRelation: "devices"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "live_status_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "live_status_seed_batch_id_fkey"
      columns: ["seed_batch_id"]
isOneToOne: false
      referencedRelation: "seed_batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "live_status_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"meeting_attendees": {
                  Row: {
                    "company_id": string,"joined_at": string | null,"meeting_id": string,"notified_at": string,"seen_at": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"joined_at"?: string | null,"meeting_id": string,"notified_at"?: string,"seen_at"?: string | null,"user_id": string
                  }
                  Update: {
                    "company_id"?: string,"joined_at"?: string | null,"meeting_id"?: string,"notified_at"?: string,"seen_at"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "meeting_attendees_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meeting_attendees_meeting_id_fkey"
      columns: ["meeting_id"]
isOneToOne: false
      referencedRelation: "meetings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meeting_attendees_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"meetings": {
                  Row: {
                    "agenda": string,"company_id": string,"created_at": string,"created_by": string | null,"ends_at": string,"id": string,"join_url": string,"starts_at": string,"status": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agenda"?: string,"company_id": string,"created_at"?: string,"created_by"?: string | null,"ends_at": string,"id"?: string,"join_url": string,"starts_at": string,"status"?: string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "agenda"?: string,"company_id"?: string,"created_at"?: string,"created_by"?: string | null,"ends_at"?: string,"id"?: string,"join_url"?: string,"starts_at"?: string,"status"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "meetings_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meetings_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"memberships": {
                  Row: {
                    "company_id": string,"deactivated_at": string | null,"department_id": string | null,"id": string,"is_owner": boolean,"joined_at": string,"monitoring_consent_at": string | null,"role": string,"seed_batch_id": string | null,"status": string,"title": string | null,"track_apps": boolean,"user_id": string,"username": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"deactivated_at"?: string | null,"department_id"?: string | null,"id"?: string,"is_owner"?: boolean,"joined_at"?: string,"monitoring_consent_at"?: string | null,"role"?: string,"seed_batch_id"?: string | null,"status"?: string,"title"?: string | null,"track_apps"?: boolean,"user_id": string,"username": string
                  }
                  Update: {
                    "company_id"?: string,"deactivated_at"?: string | null,"department_id"?: string | null,"id"?: string,"is_owner"?: boolean,"joined_at"?: string,"monitoring_consent_at"?: string | null,"role"?: string,"seed_batch_id"?: string | null,"status"?: string,"title"?: string | null,"track_apps"?: boolean,"user_id"?: string,"username"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "memberships_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "memberships_department_id_fkey"
      columns: ["department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "memberships_seed_batch_id_fkey"
      columns: ["seed_batch_id"]
isOneToOne: false
      referencedRelation: "seed_batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "memberships_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"pay_rates": {
                  Row: {
                    "amount": number,"company_id": string,"created_at": string,"created_by": string | null,"effective_from": string,"id": string,"pay_type": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"company_id": string,"created_at"?: string,"created_by"?: string | null,"effective_from": string,"id"?: string,"pay_type": string,"user_id": string
                  }
                  Update: {
                    "amount"?: number,"company_id"?: string,"created_at"?: string,"created_by"?: string | null,"effective_from"?: string,"id"?: string,"pay_type"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "pay_rates_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pay_rates_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"payroll_lines": {
                  Row: {
                    "absent_days": number,"base_pay": number,"bonus": number,"company_id": string,"deductions": number,"expected_minutes": number,"fine_details": NonNullable<Json>,"fines": number,"fines_waived": boolean,"gross": number,"id": string,"late_count": number,"late_minutes": number,"leave_deduction": number,"leave_pay": number,"net": number,"note": string | null,"overtime_minutes": number,"overtime_pay": number,"paid_leave_days": number,"pay_type": string,"rate": number,"regular_minutes": number,"run_id": string,"short_minutes": number,"unpaid_leave_days": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "absent_days"?: number,"base_pay"?: number,"bonus"?: number,"company_id": string,"deductions"?: number,"expected_minutes"?: number,"fine_details"?: NonNullable<Json>,"fines"?: number,"fines_waived"?: boolean,"gross"?: number,"id"?: string,"late_count"?: number,"late_minutes"?: number,"leave_deduction"?: number,"leave_pay"?: number,"net"?: number,"note"?: string | null,"overtime_minutes"?: number,"overtime_pay"?: number,"paid_leave_days"?: number,"pay_type": string,"rate": number,"regular_minutes"?: number,"run_id": string,"short_minutes"?: number,"unpaid_leave_days"?: number,"user_id": string
                  }
                  Update: {
                    "absent_days"?: number,"base_pay"?: number,"bonus"?: number,"company_id"?: string,"deductions"?: number,"expected_minutes"?: number,"fine_details"?: NonNullable<Json>,"fines"?: number,"fines_waived"?: boolean,"gross"?: number,"id"?: string,"late_count"?: number,"late_minutes"?: number,"leave_deduction"?: number,"leave_pay"?: number,"net"?: number,"note"?: string | null,"overtime_minutes"?: number,"overtime_pay"?: number,"paid_leave_days"?: number,"pay_type"?: string,"rate"?: number,"regular_minutes"?: number,"run_id"?: string,"short_minutes"?: number,"unpaid_leave_days"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payroll_lines_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payroll_lines_run_id_fkey"
      columns: ["run_id"]
isOneToOne: false
      referencedRelation: "payroll_runs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payroll_lines_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"payroll_policies": {
                  Row: {
                    "active": boolean,"amount": number,"charge": string,"company_id": string,"created_at": string,"created_by": string | null,"every_times": number,"free_times": number,"grace_minutes": number,"id": string,"kind": string,"max_amount": number | null,"name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"amount"?: number,"charge": string,"company_id": string,"created_at"?: string,"created_by"?: string | null,"every_times"?: number,"free_times"?: number,"grace_minutes"?: number,"id"?: string,"kind": string,"max_amount"?: number | null,"name": string,"updated_at"?: string
                  }
                  Update: {
                    "active"?: boolean,"amount"?: number,"charge"?: string,"company_id"?: string,"created_at"?: string,"created_by"?: string | null,"every_times"?: number,"free_times"?: number,"grace_minutes"?: number,"id"?: string,"kind"?: string,"max_amount"?: number | null,"name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payroll_policies_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    }
                  ]
                },"payroll_reminders": {
                  Row: {
                    "active": boolean,"cadence": string,"company_id": string,"created_at": string,"created_by": string | null,"done_through": string | null,"id": string,"month_day": number | null,"title": string,"weekday": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"cadence": string,"company_id": string,"created_at"?: string,"created_by"?: string | null,"done_through"?: string | null,"id"?: string,"month_day"?: number | null,"title": string,"weekday"?: number | null
                  }
                  Update: {
                    "active"?: boolean,"cadence"?: string,"company_id"?: string,"created_at"?: string,"created_by"?: string | null,"done_through"?: string | null,"id"?: string,"month_day"?: number | null,"title"?: string,"weekday"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "payroll_reminders_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    }
                  ]
                },"payroll_runs": {
                  Row: {
                    "approved_at": string | null,"approved_by": string | null,"company_id": string,"created_at": string,"created_by": string | null,"currency": string,"employees": number,"id": string,"note": string | null,"paid_at": string | null,"paid_by": string | null,"period_end": string,"period_start": string,"status": string,"total_fines": number,"total_gross": number,"total_hours": number,"total_net": number
                  }
                  ComputedFields: never
                  Insert: {
                    "approved_at"?: string | null,"approved_by"?: string | null,"company_id": string,"created_at"?: string,"created_by"?: string | null,"currency": string,"employees"?: number,"id"?: string,"note"?: string | null,"paid_at"?: string | null,"paid_by"?: string | null,"period_end": string,"period_start": string,"status"?: string,"total_fines"?: number,"total_gross"?: number,"total_hours"?: number,"total_net"?: number
                  }
                  Update: {
                    "approved_at"?: string | null,"approved_by"?: string | null,"company_id"?: string,"created_at"?: string,"created_by"?: string | null,"currency"?: string,"employees"?: number,"id"?: string,"note"?: string | null,"paid_at"?: string | null,"paid_by"?: string | null,"period_end"?: string,"period_start"?: string,"status"?: string,"total_fines"?: number,"total_gross"?: number,"total_hours"?: number,"total_net"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "payroll_runs_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    }
                  ]
                },"payroll_settings": {
                  Row: {
                    "company_id": string,"currency": string,"leave_hours_per_day": number,"overtime_multiplier": number,"overtime_weekly_hours": number,"pay_frequency": string,"remind_admin": boolean,"remind_days_before": number,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"currency"?: string,"leave_hours_per_day"?: number,"overtime_multiplier"?: number,"overtime_weekly_hours"?: number,"pay_frequency"?: string,"remind_admin"?: boolean,"remind_days_before"?: number,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "company_id"?: string,"currency"?: string,"leave_hours_per_day"?: number,"overtime_multiplier"?: number,"overtime_weekly_hours"?: number,"pay_frequency"?: string,"remind_admin"?: boolean,"remind_days_before"?: number,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "payroll_settings_company_id_fkey"
      columns: ["company_id"]
isOneToOne: true
      referencedRelation: "companies"
      referencedColumns: ["id"]
    }
                  ]
                },"plans": {
                  Row: {
                    "features": (string)[],"id": string,"name": string,"price_per_seat_cents": number,"sort_order": number,"summary": string
                  }
                  ComputedFields: never
                  Insert: {
                    "features"?: (string)[],"id": string,"name": string,"price_per_seat_cents": number,"sort_order"?: number,"summary": string
                  }
                  Update: {
                    "features"?: (string)[],"id"?: string,"name"?: string,"price_per_seat_cents"?: number,"sort_order"?: number,"summary"?: string
                  }
                  Relationships: [
                    
                  ]
                },"platform_admins": {
                  Row: {
                    "created_at": string,"seed_batch_id": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"seed_batch_id"?: string | null,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"seed_batch_id"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "platform_admins_seed_batch_id_fkey"
      columns: ["seed_batch_id"]
isOneToOne: false
      referencedRelation: "seed_batches"
      referencedColumns: ["id"]
    }
                  ]
                },"platform_settings": {
                  Row: {
                    "key": string,"updated_at": string,"updated_by": string | null,"value": string
                  }
                  ComputedFields: never
                  Insert: {
                    "key": string,"updated_at"?: string,"updated_by"?: string | null,"value"?: string
                  }
                  Update: {
                    "key"?: string,"updated_at"?: string,"updated_by"?: string | null,"value"?: string
                  }
                  Relationships: [
                    
                  ]
                },"policy_acknowledgements": {
                  Row: {
                    "acknowledged_at": string,"company_id": string,"id": string,"policy_id": string,"seed_batch_id": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "acknowledged_at"?: string,"company_id": string,"id"?: string,"policy_id": string,"seed_batch_id"?: string | null,"user_id": string
                  }
                  Update: {
                    "acknowledged_at"?: string,"company_id"?: string,"id"?: string,"policy_id"?: string,"seed_batch_id"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "policy_acknowledgements_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "policy_acknowledgements_policy_id_fkey"
      columns: ["policy_id"]
isOneToOne: false
      referencedRelation: "capture_policies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "policy_acknowledgements_seed_batch_id_fkey"
      columns: ["seed_batch_id"]
isOneToOne: false
      referencedRelation: "seed_batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "policy_acknowledgements_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"privacy_requests": {
                  Row: {
                    "capture_id": string | null,"company_id": string,"created_at": string,"handled_at": string | null,"handled_by": string | null,"id": string,"kind": string,"reason": string,"response": string | null,"seed_batch_id": string | null,"status": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "capture_id"?: string | null,"company_id": string,"created_at"?: string,"handled_at"?: string | null,"handled_by"?: string | null,"id"?: string,"kind": string,"reason"?: string,"response"?: string | null,"seed_batch_id"?: string | null,"status"?: string,"user_id": string
                  }
                  Update: {
                    "capture_id"?: string | null,"company_id"?: string,"created_at"?: string,"handled_at"?: string | null,"handled_by"?: string | null,"id"?: string,"kind"?: string,"reason"?: string,"response"?: string | null,"seed_batch_id"?: string | null,"status"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "privacy_requests_capture_id_fkey"
      columns: ["capture_id"]
isOneToOne: false
      referencedRelation: "captures"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "privacy_requests_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "privacy_requests_seed_batch_id_fkey"
      columns: ["seed_batch_id"]
isOneToOne: false
      referencedRelation: "seed_batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "privacy_requests_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "avatar_path": string | null,"avatar_url": string | null,"created_at": string,"date_of_birth": string | null,"email": string | null,"full_name": string,"id": string,"must_change_password": boolean,"onboarded_at": string | null,"phone": string | null,"seed_batch_id": string | null,"timezone": string | null,"updated_at": string,"username": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_path"?: string | null,"avatar_url"?: string | null,"created_at"?: string,"date_of_birth"?: string | null,"email"?: string | null,"full_name": string,"id": string,"must_change_password"?: boolean,"onboarded_at"?: string | null,"phone"?: string | null,"seed_batch_id"?: string | null,"timezone"?: string | null,"updated_at"?: string,"username"?: string | null
                  }
                  Update: {
                    "avatar_path"?: string | null,"avatar_url"?: string | null,"created_at"?: string,"date_of_birth"?: string | null,"email"?: string | null,"full_name"?: string,"id"?: string,"must_change_password"?: boolean,"onboarded_at"?: string | null,"phone"?: string | null,"seed_batch_id"?: string | null,"timezone"?: string | null,"updated_at"?: string,"username"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_seed_batch_id_fkey"
      columns: ["seed_batch_id"]
isOneToOne: false
      referencedRelation: "seed_batches"
      referencedColumns: ["id"]
    }
                  ]
                },"project_assignments": {
                  Row: {
                    "company_id": string,"created_at": string,"id": string,"project_id": string,"seed_batch_id": string | null,"team_id": string | null,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"created_at"?: string,"id"?: string,"project_id": string,"seed_batch_id"?: string | null,"team_id"?: string | null,"user_id"?: string | null
                  }
                  Update: {
                    "company_id"?: string,"created_at"?: string,"id"?: string,"project_id"?: string,"seed_batch_id"?: string | null,"team_id"?: string | null,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "project_assignments_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "project_assignments_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "project_assignments_seed_batch_id_fkey"
      columns: ["seed_batch_id"]
isOneToOne: false
      referencedRelation: "seed_batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "project_assignments_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "project_assignments_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"projects": {
                  Row: {
                    "allow_unassigned": boolean,"billable": boolean,"budget_hours": number | null,"code": string,"color": string,"company_id": string,"created_at": string,"due_on": string | null,"id": string,"name": string,"owner_user_id": string | null,"seed_batch_id": string | null,"status": string,"team_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "allow_unassigned"?: boolean,"billable"?: boolean,"budget_hours"?: number | null,"code": string,"color"?: string,"company_id": string,"created_at"?: string,"due_on"?: string | null,"id"?: string,"name": string,"owner_user_id"?: string | null,"seed_batch_id"?: string | null,"status"?: string,"team_id"?: string | null
                  }
                  Update: {
                    "allow_unassigned"?: boolean,"billable"?: boolean,"budget_hours"?: number | null,"code"?: string,"color"?: string,"company_id"?: string,"created_at"?: string,"due_on"?: string | null,"id"?: string,"name"?: string,"owner_user_id"?: string | null,"seed_batch_id"?: string | null,"status"?: string,"team_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "projects_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "projects_owner_user_id_fkey"
      columns: ["owner_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "projects_seed_batch_id_fkey"
      columns: ["seed_batch_id"]
isOneToOne: false
      referencedRelation: "seed_batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "projects_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    }
                  ]
                },"provisioning_requests": {
                  Row: {
                    "company_id": string | null,"company_name": string,"contact_email": string,"contact_name": string,"created_at": string,"handled_at": string | null,"handled_by": string | null,"id": string,"plan_id": string,"seats": number,"seed_batch_id": string | null,"source": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id"?: string | null,"company_name": string,"contact_email": string,"contact_name": string,"created_at"?: string,"handled_at"?: string | null,"handled_by"?: string | null,"id"?: string,"plan_id"?: string,"seats": number,"seed_batch_id"?: string | null,"source": string,"status"?: string
                  }
                  Update: {
                    "company_id"?: string | null,"company_name"?: string,"contact_email"?: string,"contact_name"?: string,"created_at"?: string,"handled_at"?: string | null,"handled_by"?: string | null,"id"?: string,"plan_id"?: string,"seats"?: number,"seed_batch_id"?: string | null,"source"?: string,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "provisioning_requests_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "provisioning_requests_plan_id_fkey"
      columns: ["plan_id"]
isOneToOne: false
      referencedRelation: "plans"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "provisioning_requests_seed_batch_id_fkey"
      columns: ["seed_batch_id"]
isOneToOne: false
      referencedRelation: "seed_batches"
      referencedColumns: ["id"]
    }
                  ]
                },"quote_requests": {
                  Row: {
                    "billing": string | null,"company": string,"company_id": string | null,"country": string,"created_at": string,"email": string,"employees": number,"full_name": string,"handled_at": string | null,"handled_by": string | null,"id": string,"internal_notes": string | null,"ip_hash": string | null,"job_title": string | null,"message": string | null,"phone": string,"plan": string | null,"quoted_price_cents": number | null,"start_by": string | null,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "billing"?: string | null,"company": string,"company_id"?: string | null,"country": string,"created_at"?: string,"email": string,"employees": number,"full_name": string,"handled_at"?: string | null,"handled_by"?: string | null,"id"?: string,"internal_notes"?: string | null,"ip_hash"?: string | null,"job_title"?: string | null,"message"?: string | null,"phone": string,"plan"?: string | null,"quoted_price_cents"?: number | null,"start_by"?: string | null,"status"?: string
                  }
                  Update: {
                    "billing"?: string | null,"company"?: string,"company_id"?: string | null,"country"?: string,"created_at"?: string,"email"?: string,"employees"?: number,"full_name"?: string,"handled_at"?: string | null,"handled_by"?: string | null,"id"?: string,"internal_notes"?: string | null,"ip_hash"?: string | null,"job_title"?: string | null,"message"?: string | null,"phone"?: string,"plan"?: string | null,"quoted_price_cents"?: number | null,"start_by"?: string | null,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "quote_requests_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    }
                  ]
                },"rate_limits": {
                  Row: {
                    "hits": number,"key": string,"window_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "hits"?: number,"key": string,"window_start": string
                  }
                  Update: {
                    "hits"?: number,"key"?: string,"window_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"retention_runs": {
                  Row: {
                    "bytes_freed": number,"captures_deleted": number,"error": string | null,"finished_at": string | null,"id": string,"objects_deleted": number,"seed_batch_id": string | null,"started_at": string,"status": string,"triggered_by": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bytes_freed"?: number,"captures_deleted"?: number,"error"?: string | null,"finished_at"?: string | null,"id"?: string,"objects_deleted"?: number,"seed_batch_id"?: string | null,"started_at"?: string,"status"?: string,"triggered_by"?: string
                  }
                  Update: {
                    "bytes_freed"?: number,"captures_deleted"?: number,"error"?: string | null,"finished_at"?: string | null,"id"?: string,"objects_deleted"?: number,"seed_batch_id"?: string | null,"started_at"?: string,"status"?: string,"triggered_by"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "retention_runs_seed_batch_id_fkey"
      columns: ["seed_batch_id"]
isOneToOne: false
      referencedRelation: "seed_batches"
      referencedColumns: ["id"]
    }
                  ]
                },"seed_batches": {
                  Row: {
                    "counts": NonNullable<Json>,"created_at": string,"created_by": string | null,"deleted_at": string | null,"id": string,"label": string,"status": string,"storage_paths": (string)[]
                  }
                  ComputedFields: never
                  Insert: {
                    "counts"?: NonNullable<Json>,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"id"?: string,"label": string,"status"?: string,"storage_paths"?: (string)[]
                  }
                  Update: {
                    "counts"?: NonNullable<Json>,"created_at"?: string,"created_by"?: string | null,"deleted_at"?: string | null,"id"?: string,"label"?: string,"status"?: string,"storage_paths"?: (string)[]
                  }
                  Relationships: [
                    
                  ]
                },"shift_assignments": {
                  Row: {
                    "company_id": string,"created_at": string,"effective_from": string,"effective_to": string | null,"id": string,"seed_batch_id": string | null,"shift_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"created_at"?: string,"effective_from"?: string,"effective_to"?: string | null,"id"?: string,"seed_batch_id"?: string | null,"shift_id": string,"user_id": string
                  }
                  Update: {
                    "company_id"?: string,"created_at"?: string,"effective_from"?: string,"effective_to"?: string | null,"id"?: string,"seed_batch_id"?: string | null,"shift_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "shift_assignments_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shift_assignments_seed_batch_id_fkey"
      columns: ["seed_batch_id"]
isOneToOne: false
      referencedRelation: "seed_batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shift_assignments_shift_id_fkey"
      columns: ["shift_id"]
isOneToOne: false
      referencedRelation: "shifts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shift_assignments_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"shift_swaps": {
                  Row: {
                    "company_id": string,"counterpart_user_id": string,"created_at": string,"id": string,"note": string | null,"review_note": string | null,"reviewed_at": string | null,"reviewer_id": string | null,"seed_batch_id": string | null,"shift_date": string,"status": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"counterpart_user_id": string,"created_at"?: string,"id"?: string,"note"?: string | null,"review_note"?: string | null,"reviewed_at"?: string | null,"reviewer_id"?: string | null,"seed_batch_id"?: string | null,"shift_date": string,"status"?: string,"user_id": string
                  }
                  Update: {
                    "company_id"?: string,"counterpart_user_id"?: string,"created_at"?: string,"id"?: string,"note"?: string | null,"review_note"?: string | null,"reviewed_at"?: string | null,"reviewer_id"?: string | null,"seed_batch_id"?: string | null,"shift_date"?: string,"status"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "shift_swaps_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shift_swaps_counterpart_user_id_fkey"
      columns: ["counterpart_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shift_swaps_reviewer_id_fkey"
      columns: ["reviewer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shift_swaps_seed_batch_id_fkey"
      columns: ["seed_batch_id"]
isOneToOne: false
      referencedRelation: "seed_batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shift_swaps_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"shifts": {
                  Row: {
                    "break_minutes": number,"company_id": string,"created_at": string,"department_id": string | null,"ends_at": string,"id": string,"is_active": boolean,"name": string,"personal_for": string | null,"seed_batch_id": string | null,"starts_at": string,"weekdays": (number)[]
                  }
                  ComputedFields: never
                  Insert: {
                    "break_minutes"?: number,"company_id": string,"created_at"?: string,"department_id"?: string | null,"ends_at": string,"id"?: string,"is_active"?: boolean,"name": string,"personal_for"?: string | null,"seed_batch_id"?: string | null,"starts_at": string,"weekdays"?: (number)[]
                  }
                  Update: {
                    "break_minutes"?: number,"company_id"?: string,"created_at"?: string,"department_id"?: string | null,"ends_at"?: string,"id"?: string,"is_active"?: boolean,"name"?: string,"personal_for"?: string | null,"seed_batch_id"?: string | null,"starts_at"?: string,"weekdays"?: (number)[]
                  }
                  Relationships: [
                    {
      foreignKeyName: "shifts_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shifts_department_id_fkey"
      columns: ["department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shifts_personal_for_fkey"
      columns: ["personal_for"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "shifts_seed_batch_id_fkey"
      columns: ["seed_batch_id"]
isOneToOne: false
      referencedRelation: "seed_batches"
      referencedColumns: ["id"]
    }
                  ]
                },"site_usage": {
                  Row: {
                    "company_id": string,"day": string,"domain": string,"hour": number,"id": string,"seconds": number,"seed_batch_id": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"day": string,"domain": string,"hour": number,"id"?: string,"seconds": number,"seed_batch_id"?: string | null,"user_id": string
                  }
                  Update: {
                    "company_id"?: string,"day"?: string,"domain"?: string,"hour"?: number,"id"?: string,"seconds"?: number,"seed_batch_id"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "site_usage_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "site_usage_seed_batch_id_fkey"
      columns: ["seed_batch_id"]
isOneToOne: false
      referencedRelation: "seed_batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "site_usage_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"team_members": {
                  Row: {
                    "company_id": string,"created_at": string,"seed_batch_id": string | null,"team_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"created_at"?: string,"seed_batch_id"?: string | null,"team_id": string,"user_id": string
                  }
                  Update: {
                    "company_id"?: string,"created_at"?: string,"seed_batch_id"?: string | null,"team_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "team_members_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "team_members_seed_batch_id_fkey"
      columns: ["seed_batch_id"]
isOneToOne: false
      referencedRelation: "seed_batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "team_members_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "teams"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "team_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"teams": {
                  Row: {
                    "company_id": string,"created_at": string,"description": string | null,"id": string,"lead_user_id": string | null,"name": string,"seed_batch_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"created_at"?: string,"description"?: string | null,"id"?: string,"lead_user_id"?: string | null,"name": string,"seed_batch_id"?: string | null
                  }
                  Update: {
                    "company_id"?: string,"created_at"?: string,"description"?: string | null,"id"?: string,"lead_user_id"?: string | null,"name"?: string,"seed_batch_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "teams_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teams_lead_user_id_fkey"
      columns: ["lead_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teams_seed_batch_id_fkey"
      columns: ["seed_batch_id"]
isOneToOne: false
      referencedRelation: "seed_batches"
      referencedColumns: ["id"]
    }
                  ]
                },"time_corrections": {
                  Row: {
                    "company_id": string,"created_at": string,"ended_at": string | null,"id": string,"kind": string,"minutes": number | null,"project_id": string | null,"reason": string,"review_note": string | null,"reviewed_at": string | null,"reviewer_id": string | null,"seed_batch_id": string | null,"started_at": string | null,"status": string,"time_entry_id": string | null,"user_id": string,"work_date": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"created_at"?: string,"ended_at"?: string | null,"id"?: string,"kind": string,"minutes"?: number | null,"project_id"?: string | null,"reason": string,"review_note"?: string | null,"reviewed_at"?: string | null,"reviewer_id"?: string | null,"seed_batch_id"?: string | null,"started_at"?: string | null,"status"?: string,"time_entry_id"?: string | null,"user_id": string,"work_date": string
                  }
                  Update: {
                    "company_id"?: string,"created_at"?: string,"ended_at"?: string | null,"id"?: string,"kind"?: string,"minutes"?: number | null,"project_id"?: string | null,"reason"?: string,"review_note"?: string | null,"reviewed_at"?: string | null,"reviewer_id"?: string | null,"seed_batch_id"?: string | null,"started_at"?: string | null,"status"?: string,"time_entry_id"?: string | null,"user_id"?: string,"work_date"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "time_corrections_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "time_corrections_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "time_corrections_reviewer_id_fkey"
      columns: ["reviewer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "time_corrections_seed_batch_id_fkey"
      columns: ["seed_batch_id"]
isOneToOne: false
      referencedRelation: "seed_batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "time_corrections_time_entry_id_fkey"
      columns: ["time_entry_id"]
isOneToOne: false
      referencedRelation: "time_entries"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "time_corrections_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"time_entries": {
                  Row: {
                    "company_id": string,"correction_id": string | null,"created_at": string,"device_id": string | null,"ended_at": string | null,"id": string,"kind": string,"project_id": string | null,"seed_batch_id": string | null,"source": string,"started_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"correction_id"?: string | null,"created_at"?: string,"device_id"?: string | null,"ended_at"?: string | null,"id"?: string,"kind": string,"project_id"?: string | null,"seed_batch_id"?: string | null,"source"?: string,"started_at": string,"user_id": string
                  }
                  Update: {
                    "company_id"?: string,"correction_id"?: string | null,"created_at"?: string,"device_id"?: string | null,"ended_at"?: string | null,"id"?: string,"kind"?: string,"project_id"?: string | null,"seed_batch_id"?: string | null,"source"?: string,"started_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "time_entries_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "time_entries_correction_fk"
      columns: ["correction_id"]
isOneToOne: false
      referencedRelation: "time_corrections"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "time_entries_device_id_fkey"
      columns: ["device_id"]
isOneToOne: false
      referencedRelation: "devices"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "time_entries_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "time_entries_seed_batch_id_fkey"
      columns: ["seed_batch_id"]
isOneToOne: false
      referencedRelation: "seed_batches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "time_entries_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "acknowledge_policy":
{ Args: { "p_policy": string }; Returns: undefined
                           },
"activity_summary":
{ Args: { "p_company": string,"p_from": string,"p_to": string,"p_user"?: string }; Returns: Json
                           },
"adopt_demo_activity":
{ Args: { "p_batch": string }; Returns: number
                           },
"apply_policy":
{ Args: { "p_company": string,"p_settings": Json }; Returns: {
              "activated_at": string | null,
"approved_at": string | null,
"approved_by": string | null,
"auto_break_seconds": number,
"auto_resume": boolean,
"backdate_idle": boolean,
"blur_by_default": boolean,
"capture_interval_minutes": number,
"company_id": string,
"created_at": string,
"created_by": string | null,
"id": string,
"idle_warning_seconds": number,
"notify_on_admin_view": boolean,
"pause_on_lock": boolean,
"require_acknowledgement": boolean,
"retention_days": number,
"review_note": string | null,
"screenshots_enabled": boolean,
"seed_batch_id": string | null,
"skip_private_windows": boolean,
"status": string,
"submitted_at": string | null,
"track_apps": boolean,
"track_websites": boolean,
"version": number,
"work_window_only": boolean
            }
                          SetofOptions: {
        from: "*"
        to: "capture_policies"
        isOneToOne: true
        isSetofReturn: false
      } },
"attendance_daily":
{ Args: { "p_company": string,"p_from": string,"p_to": string }; Returns: {
              "goal_seconds": number,"late": number,"on_leave": number,"people": number,"work_date": string,"work_seconds": number
            }[]
                           },
"attendance_summary":
{ Args: { "p_company": string,"p_from": string,"p_to": string }; Returns: {
              "absent_days": number,"break_seconds": number,"days_worked": number,"goal_seconds": number,"idle_seconds": number,"late_days": number,"late_minutes": number,"leave_days": number,"missing_clock_outs": number,"user_id": string,"work_seconds": number
            }[]
                           },
"cancel_meeting":
{ Args: { "p_meeting": string }; Returns: undefined
                           },
"cancel_request":
{ Args: { "p_id": string,"p_table": string }; Returns: undefined
                           },
"clear_password_flag":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"clock_in":
{ Args: { "p_at"?: string,"p_company": string,"p_device"?: string,"p_project"?: string,"p_source"?: string }; Returns: {
              "company_id": string,
"correction_id": string | null,
"created_at": string,
"device_id": string | null,
"ended_at": string | null,
"id": string,
"kind": string,
"project_id": string | null,
"seed_batch_id": string | null,
"source": string,
"started_at": string,
"user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "time_entries"
        isOneToOne: true
        isSetofReturn: false
      } },
"clock_out":
{ Args: { "p_at"?: string,"p_company": string,"p_device"?: string,"p_source"?: string }; Returns: {
              "company_id": string,
"correction_id": string | null,
"created_at": string,
"device_id": string | null,
"ended_at": string | null,
"id": string,
"kind": string,
"project_id": string | null,
"seed_batch_id": string | null,
"source": string,
"started_at": string,
"user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "time_entries"
        isOneToOne: true
        isSetofReturn: false
      } },
"colleagues":
{ Args: { "p_company": string }; Returns: {
              "full_name": string,"user_id": string
            }[]
                           },
"company_features":
{ Args: { "p_company": string }; Returns: (string)[]
                           },
"company_sender":
{ Args: { "p_company": string }; Returns: string
                           },
"company_slug_available":
{ Args: { "p_slug": string }; Returns: boolean
                           },
"complete_onboarding":
{ Args: { "p_avatar_path"?: string,"p_date_of_birth"?: string,"p_full_name": string,"p_phone": string }; Returns: {
              "avatar_path": string | null,
"avatar_url": string | null,
"created_at": string,
"date_of_birth": string | null,
"email": string | null,
"full_name": string,
"id": string,
"must_change_password": boolean,
"onboarded_at": string | null,
"phone": string | null,
"seed_batch_id": string | null,
"timezone": string | null,
"updated_at": string,
"username": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "profiles"
        isOneToOne: true
        isSetofReturn: false
      } },
"complete_payroll_reminder":
{ Args: { "p_date": string,"p_id": string }; Returns: undefined
                           },
"create_payroll_run":
{ Args: { "p_company": string,"p_end": string,"p_note"?: string,"p_start": string }; Returns: {
              "approved_at": string | null,
"approved_by": string | null,
"company_id": string,
"created_at": string,
"created_by": string | null,
"currency": string,
"employees": number,
"id": string,
"note": string | null,
"paid_at": string | null,
"paid_by": string | null,
"period_end": string,
"period_start": string,
"status": string,
"total_fines": number,
"total_gross": number,
"total_hours": number,
"total_net": number
            }
                          SetofOptions: {
        from: "*"
        to: "payroll_runs"
        isOneToOne: true
        isSetofReturn: false
      } },
"delete_capture":
{ Args: { "p_capture": string,"p_reason": string }; Returns: string
                           },
"delete_member":
{ Args: { "p_company": string,"p_reason": string,"p_user": string }; Returns: Json
                           },
"delete_payroll_policy":
{ Args: { "p_id": string }; Returns: undefined
                           },
"delete_payroll_reminder":
{ Args: { "p_id": string }; Returns: undefined
                           },
"delete_payroll_run":
{ Args: { "p_run": string }; Returns: undefined
                           },
"delete_project":
{ Args: { "p_project": string }; Returns: undefined
                           },
"download_links":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"end_sessions":
{ Args: { "p_user": string }; Returns: number
                           },
"enroll_device":
{ Args: { "p_app_version": string,"p_company": string,"p_fingerprint": string,"p_name": string,"p_os": string,"p_os_version": string,"p_ownership"?: string }; Returns: {
              "app_version": string | null,
"approved_at": string | null,
"company_id": string,
"enrolled_at": string,
"fingerprint": string,
"id": string,
"last_heartbeat_at": string | null,
"name": string,
"os": string,
"os_version": string | null,
"ownership": string,
"revoked_at": string | null,
"seed_batch_id": string | null,
"status": string,
"user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "devices"
        isOneToOne: true
        isSetofReturn: false
      } },
"find_sign_in":
{ Args: { "p_email": string }; Returns: {
              "has_profile": boolean,"user_id": string
            }[]
                           },
"flag_capture":
{ Args: { "p_capture": string,"p_flag": boolean,"p_reason"?: string }; Returns: {
              "app_name": string | null,
"bytes": number | null,
"captured_at": string,
"company_id": string,
"created_at": string,
"delete_reason": string | null,
"deleted_at": string | null,
"device_id": string | null,
"domain": string | null,
"expires_at": string,
"flag_reason": string | null,
"flagged": boolean,
"flagged_by": string | null,
"height": number | null,
"id": string,
"policy_id": string | null,
"project_id": string | null,
"seed_batch_id": string | null,
"skipped_reason": string | null,
"slot": number | null,
"storage_path": string | null,
"user_id": string,
"width": number | null
            }
                          SetofOptions: {
        from: "*"
        to: "captures"
        isOneToOne: true
        isSetofReturn: false
      } },
"give_monitoring_consent":
{ Args: { "p_company": string }; Returns: string
                           },
"heartbeat":
{ Args: { "p_app_version"?: string,"p_company": string,"p_device": string,"p_queue_depth"?: number }; Returns: Json
                           },
"join_meeting":
{ Args: { "p_meeting": string }; Returns: string
                           },
"leave_preview":
{ Args: { "p_company": string,"p_ends_on": string,"p_half_day"?: boolean,"p_leave_type": string,"p_starts_on": string }; Returns: Json
                           },
"mark_meetings_seen":
{ Args: { "p_company": string }; Returns: undefined
                           },
"my_context":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"my_meetings":
{ Args: { "p_company": string,"p_from"?: string,"p_to"?: string }; Returns: {
              "agenda": string,"ends_at": string,"id": string,"join_url": string,"joined_at": string,"notified_at": string,"organizer": string,"people": (string)[],"seen_at": string,"starts_at": string,"status": string,"title": string
            }[]
                           },
"pause_tracking":
{ Args: { "p_at"?: string,"p_company": string,"p_device"?: string,"p_source"?: string }; Returns: {
              "company_id": string,
"correction_id": string | null,
"created_at": string,
"device_id": string | null,
"ended_at": string | null,
"id": string,
"kind": string,
"project_id": string | null,
"seed_batch_id": string | null,
"source": string,
"started_at": string,
"user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "time_entries"
        isOneToOne: true
        isSetofReturn: false
      } },
"pending_policy_reviews":
{ Args: Record<PropertyKey, never>; Returns: {
              "blur_by_default": boolean,"capture_interval_minutes": number,"company_id": string,"company_name": string,"policy_id": string,"retention_days": number,"screenshots_enabled": boolean,"submitted_at": string,"track_apps": boolean,"track_websites": boolean,"version": number
            }[]
                           },
"platform_admins_list":
{ Args: Record<PropertyKey, never>; Returns: {
              "company_id": string,"company_name": string,"email": string,"full_name": string,"is_owner": boolean,"joined_at": string,"last_sign_in_at": string,"mfa": boolean,"user_id": string
            }[]
                           },
"platform_companies":
{ Args: Record<PropertyKey, never>; Returns: {
              "admins_without_mfa": number,"capture_policy": string,"created_at": string,"devices_enrolled": number,"devices_online": number,"id": string,"last_active_at": string,"mrr_cents": number,"name": string,"owner_email": string,"owner_name": string,"plan_id": string,"policy_version": number,"region": string,"require_mfa": boolean,"seat_limit": number,"seats_used": number,"slug": string,"status": string,"storage_bytes": number,"timezone": string
            }[]
                           },
"platform_series":
{ Args: { "p_months"?: number }; Returns: {
              "companies": number,"devices": number,"members": number,"month": string,"mrr_cents": number
            }[]
                           },
"platform_storage":
{ Args: Record<PropertyKey, never>; Returns: {
              "bytes": number,"company_id": string,"objects": number
            }[]
                           },
"project_hours":
{ Args: { "p_company": string,"p_from": string,"p_to": string }; Returns: {
              "people": number,"project_id": string,"seconds": number
            }[]
                           },
"prune_operational":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"public_settings":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"purge_seed_batch":
{ Args: { "p_batch": string }; Returns: Json
                           },
"rate_limit_hit":
{ Args: { "p_key": string,"p_limit": number,"p_window_seconds": number }; Returns: Json
                           },
"recalculate_payroll_run":
{ Args: { "p_run": string }; Returns: {
              "approved_at": string | null,
"approved_by": string | null,
"company_id": string,
"created_at": string,
"created_by": string | null,
"currency": string,
"employees": number,
"id": string,
"note": string | null,
"paid_at": string | null,
"paid_by": string | null,
"period_end": string,
"period_start": string,
"status": string,
"total_fines": number,
"total_gross": number,
"total_hours": number,
"total_net": number
            }
                          SetofOptions: {
        from: "*"
        to: "payroll_runs"
        isOneToOne: true
        isSetofReturn: false
      } },
"recompute_company_range":
{ Args: { "p_company": string,"p_from": string,"p_to": string }; Returns: number
                           },
"record_activity":
{ Args: { "p_apps"?: Json,"p_company": string,"p_device": string,"p_samples"?: Json,"p_sites"?: Json }; Returns: Json
                           },
"record_capture":
{ Args: { "p_app_name"?: string,"p_bytes"?: number,"p_captured_at": string,"p_company": string,"p_device": string,"p_domain"?: string,"p_height"?: number,"p_skipped_reason": string,"p_storage_path": string,"p_width"?: number }; Returns: {
              "app_name": string | null,
"bytes": number | null,
"captured_at": string,
"company_id": string,
"created_at": string,
"delete_reason": string | null,
"deleted_at": string | null,
"device_id": string | null,
"domain": string | null,
"expires_at": string,
"flag_reason": string | null,
"flagged": boolean,
"flagged_by": string | null,
"height": number | null,
"id": string,
"policy_id": string | null,
"project_id": string | null,
"seed_batch_id": string | null,
"skipped_reason": string | null,
"slot": number | null,
"storage_path": string | null,
"user_id": string,
"width": number | null
            }
                          SetofOptions: {
        from: "*"
        to: "captures"
        isOneToOne: true
        isSetofReturn: false
      } },
"refresh_role_claims":
{ Args: { "p_users": (string)[] }; Returns: number
                           },
"request_correction":
{ Args: { "p_company": string,"p_ended_at"?: string,"p_kind": string,"p_minutes"?: number,"p_project"?: string,"p_reason": string,"p_started_at"?: string,"p_time_entry"?: string,"p_work_date": string }; Returns: {
              "company_id": string,
"created_at": string,
"ended_at": string | null,
"id": string,
"kind": string,
"minutes": number | null,
"project_id": string | null,
"reason": string,
"review_note": string | null,
"reviewed_at": string | null,
"reviewer_id": string | null,
"seed_batch_id": string | null,
"started_at": string | null,
"status": string,
"time_entry_id": string | null,
"user_id": string,
"work_date": string
            }
                          SetofOptions: {
        from: "*"
        to: "time_corrections"
        isOneToOne: true
        isSetofReturn: false
      } },
"request_leave":
{ Args: { "p_company": string,"p_emergency"?: boolean,"p_ends_on": string,"p_half_day"?: boolean,"p_leave_type": string,"p_reason"?: string,"p_starts_on": string }; Returns: {
              "company_id": string,
"created_at": string,
"days": number,
"ends_on": string,
"half_day": boolean,
"id": string,
"is_emergency": boolean,
"leave_type_id": string,
"paid": boolean | null,
"policy_flags": (string)[],
"reason": string,
"review_note": string | null,
"reviewed_at": string | null,
"reviewer_id": string | null,
"seed_batch_id": string | null,
"starts_on": string,
"status": string,
"user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "leave_requests"
        isOneToOne: true
        isSetofReturn: false
      } },
"request_privacy":
{ Args: { "p_capture"?: string,"p_company": string,"p_kind": string,"p_reason"?: string }; Returns: {
              "capture_id": string | null,
"company_id": string,
"created_at": string,
"handled_at": string | null,
"handled_by": string | null,
"id": string,
"kind": string,
"reason": string,
"response": string | null,
"seed_batch_id": string | null,
"status": string,
"user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "privacy_requests"
        isOneToOne: true
        isSetofReturn: false
      } },
"request_shift_swap":
{ Args: { "p_company": string,"p_counterpart": string,"p_note"?: string,"p_shift_date": string }; Returns: {
              "company_id": string,
"counterpart_user_id": string,
"created_at": string,
"id": string,
"note": string | null,
"review_note": string | null,
"reviewed_at": string | null,
"reviewer_id": string | null,
"seed_batch_id": string | null,
"shift_date": string,
"status": string,
"user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "shift_swaps"
        isOneToOne: true
        isSetofReturn: false
      } },
"resolve_login":
{ Args: { "p_company_slug": string,"p_username": string }; Returns: string
                           },
"resume_work":
{ Args: { "p_at"?: string,"p_company": string,"p_device"?: string,"p_project"?: string,"p_source"?: string }; Returns: {
              "company_id": string,
"correction_id": string | null,
"created_at": string,
"device_id": string | null,
"ended_at": string | null,
"id": string,
"kind": string,
"project_id": string | null,
"seed_batch_id": string | null,
"source": string,
"started_at": string,
"user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "time_entries"
        isOneToOne: true
        isSetofReturn: false
      } },
"retention_candidates":
{ Args: { "p_limit"?: number }; Returns: {
              "bytes": number,"company_id": string,"id": string,"storage_path": string
            }[]
                           },
"retention_finish":
{ Args: { "p_bytes": number,"p_error"?: string,"p_ids": (string)[],"p_objects": number,"p_run": string }; Returns: undefined
                           },
"reveal_capture":
{ Args: { "p_capture": string,"p_reason"?: string }; Returns: Json
                           },
"review_correction":
{ Args: { "p_approve": boolean,"p_id": string,"p_note"?: string }; Returns: {
              "company_id": string,
"created_at": string,
"ended_at": string | null,
"id": string,
"kind": string,
"minutes": number | null,
"project_id": string | null,
"reason": string,
"review_note": string | null,
"reviewed_at": string | null,
"reviewer_id": string | null,
"seed_batch_id": string | null,
"started_at": string | null,
"status": string,
"time_entry_id": string | null,
"user_id": string,
"work_date": string
            }
                          SetofOptions: {
        from: "*"
        to: "time_corrections"
        isOneToOne: true
        isSetofReturn: false
      } },
"review_leave":
{ Args: { "p_approve": boolean,"p_id": string,"p_note"?: string,"p_paid"?: boolean }; Returns: {
              "company_id": string,
"created_at": string,
"days": number,
"ends_on": string,
"half_day": boolean,
"id": string,
"is_emergency": boolean,
"leave_type_id": string,
"paid": boolean | null,
"policy_flags": (string)[],
"reason": string,
"review_note": string | null,
"reviewed_at": string | null,
"reviewer_id": string | null,
"seed_batch_id": string | null,
"starts_on": string,
"status": string,
"user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "leave_requests"
        isOneToOne: true
        isSetofReturn: false
      } },
"review_policy":
{ Args: { "p_approve": boolean,"p_note"?: string,"p_policy": string }; Returns: {
              "activated_at": string | null,
"approved_at": string | null,
"approved_by": string | null,
"auto_break_seconds": number,
"auto_resume": boolean,
"backdate_idle": boolean,
"blur_by_default": boolean,
"capture_interval_minutes": number,
"company_id": string,
"created_at": string,
"created_by": string | null,
"id": string,
"idle_warning_seconds": number,
"notify_on_admin_view": boolean,
"pause_on_lock": boolean,
"require_acknowledgement": boolean,
"retention_days": number,
"review_note": string | null,
"screenshots_enabled": boolean,
"seed_batch_id": string | null,
"skip_private_windows": boolean,
"status": string,
"submitted_at": string | null,
"track_apps": boolean,
"track_websites": boolean,
"version": number,
"work_window_only": boolean
            }
                          SetofOptions: {
        from: "*"
        to: "capture_policies"
        isOneToOne: true
        isSetofReturn: false
      } },
"review_privacy":
{ Args: { "p_approve": boolean,"p_id": string,"p_response"?: string }; Returns: Json
                           },
"review_shift_swap":
{ Args: { "p_approve": boolean,"p_id": string,"p_note"?: string }; Returns: {
              "company_id": string,
"counterpart_user_id": string,
"created_at": string,
"id": string,
"note": string | null,
"review_note": string | null,
"reviewed_at": string | null,
"reviewer_id": string | null,
"seed_batch_id": string | null,
"shift_date": string,
"status": string,
"user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "shift_swaps"
        isOneToOne: true
        isSetofReturn: false
      } },
"run_attendance_rollup":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"run_stale_devices":
{ Args: { "p_minutes"?: number }; Returns: number
                           },
"save_meeting":
{ Args: { "p_agenda"?: string,"p_attendees": (string)[],"p_company": string,"p_id"?: string,"p_join_url": string,"p_minutes": number,"p_starts_at": string,"p_title": string }; Returns: string
                           },
"save_payroll_policy":
{ Args: { "p_company": string,"p_id"?: string,"p_policy": Json }; Returns: {
              "active": boolean,
"amount": number,
"charge": string,
"company_id": string,
"created_at": string,
"created_by": string | null,
"every_times": number,
"free_times": number,
"grace_minutes": number,
"id": string,
"kind": string,
"max_amount": number | null,
"name": string,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "payroll_policies"
        isOneToOne: true
        isSetofReturn: false
      } },
"save_payroll_reminder":
{ Args: { "p_active"?: boolean,"p_cadence": string,"p_company": string,"p_day": number,"p_id"?: string,"p_title": string }; Returns: {
              "active": boolean,
"cadence": string,
"company_id": string,
"created_at": string,
"created_by": string | null,
"done_through": string | null,
"id": string,
"month_day": number | null,
"title": string,
"weekday": number | null
            }
                          SetofOptions: {
        from: "*"
        to: "payroll_reminders"
        isOneToOne: true
        isSetofReturn: false
      } },
"save_policy_draft":
{ Args: { "p_company": string,"p_settings": Json }; Returns: {
              "activated_at": string | null,
"approved_at": string | null,
"approved_by": string | null,
"auto_break_seconds": number,
"auto_resume": boolean,
"backdate_idle": boolean,
"blur_by_default": boolean,
"capture_interval_minutes": number,
"company_id": string,
"created_at": string,
"created_by": string | null,
"id": string,
"idle_warning_seconds": number,
"notify_on_admin_view": boolean,
"pause_on_lock": boolean,
"require_acknowledgement": boolean,
"retention_days": number,
"review_note": string | null,
"screenshots_enabled": boolean,
"seed_batch_id": string | null,
"skip_private_windows": boolean,
"status": string,
"submitted_at": string | null,
"track_apps": boolean,
"track_websites": boolean,
"version": number,
"work_window_only": boolean
            }
                          SetofOptions: {
        from: "*"
        to: "capture_policies"
        isOneToOne: true
        isSetofReturn: false
      } },
"seed_mfa_factors":
{ Args: { "p_users": (string)[] }; Returns: number
                           },
"set_company_features":
{ Args: { "p_company": string,"p_overrides": Json,"p_reason"?: string }; Returns: (string)[]
                           },
"set_company_plan":
{ Args: { "p_company": string,"p_plan": string,"p_seats": number }; Returns: {
              "billing": string,
"created_at": string,
"feature_overrides": NonNullable<Json>,
"id": string,
"name": string,
"plan_id": string,
"region": string,
"require_mfa": boolean,
"seat_limit": number,
"seed_batch_id": string | null,
"slug": string,
"status": string,
"storage_limit_gb": number,
"timezone": string
            }
                          SetofOptions: {
        from: "*"
        to: "companies"
        isOneToOne: true
        isSetofReturn: false
      } },
"set_company_status":
{ Args: { "p_company": string,"p_reason": string,"p_status": string }; Returns: {
              "billing": string,
"created_at": string,
"feature_overrides": NonNullable<Json>,
"id": string,
"name": string,
"plan_id": string,
"region": string,
"require_mfa": boolean,
"seat_limit": number,
"seed_batch_id": string | null,
"slug": string,
"status": string,
"storage_limit_gb": number,
"timezone": string
            }
                          SetofOptions: {
        from: "*"
        to: "companies"
        isOneToOne: true
        isSetofReturn: false
      } },
"set_device_status":
{ Args: { "p_device": string,"p_status": string }; Returns: {
              "app_version": string | null,
"approved_at": string | null,
"company_id": string,
"enrolled_at": string,
"fingerprint": string,
"id": string,
"last_heartbeat_at": string | null,
"name": string,
"os": string,
"os_version": string | null,
"ownership": string,
"revoked_at": string | null,
"seed_batch_id": string | null,
"status": string,
"user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "devices"
        isOneToOne: true
        isSetofReturn: false
      } },
"set_my_birthday":
{ Args: { "p_date": string }; Returns: string
                           },
"set_pay_rate":
{ Args: { "p_amount": number,"p_company": string,"p_effective_from"?: string,"p_pay_type": string,"p_user": string }; Returns: {
              "amount": number,
"company_id": string,
"created_at": string,
"created_by": string | null,
"effective_from": string,
"id": string,
"pay_type": string,
"user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "pay_rates"
        isOneToOne: true
        isSetofReturn: false
      } },
"set_payroll_settings":
{ Args: { "p_company": string,"p_settings": Json }; Returns: {
              "company_id": string,
"currency": string,
"leave_hours_per_day": number,
"overtime_multiplier": number,
"overtime_weekly_hours": number,
"pay_frequency": string,
"remind_admin": boolean,
"remind_days_before": number,
"updated_at": string,
"updated_by": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "payroll_settings"
        isOneToOne: true
        isSetofReturn: false
      } },
"set_payroll_status":
{ Args: { "p_run": string,"p_status": string }; Returns: {
              "approved_at": string | null,
"approved_by": string | null,
"company_id": string,
"created_at": string,
"created_by": string | null,
"currency": string,
"employees": number,
"id": string,
"note": string | null,
"paid_at": string | null,
"paid_by": string | null,
"period_end": string,
"period_start": string,
"status": string,
"total_fines": number,
"total_gross": number,
"total_hours": number,
"total_net": number
            }
                          SetofOptions: {
        from: "*"
        to: "payroll_runs"
        isOneToOne: true
        isSetofReturn: false
      } },
"set_platform_admin":
{ Args: { "p_grant": boolean,"p_user": string }; Returns: undefined
                           },
"set_platform_settings":
{ Args: { "p_values": Json }; Returns: Json
                           },
"start_break":
{ Args: { "p_at"?: string,"p_auto"?: boolean,"p_company": string,"p_device"?: string,"p_source"?: string }; Returns: {
              "company_id": string,
"correction_id": string | null,
"created_at": string,
"device_id": string | null,
"ended_at": string | null,
"id": string,
"kind": string,
"project_id": string | null,
"seed_batch_id": string | null,
"source": string,
"started_at": string,
"user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "time_entries"
        isOneToOne: true
        isSetofReturn: false
      } },
"submit_policy":
{ Args: { "p_policy": string }; Returns: {
              "activated_at": string | null,
"approved_at": string | null,
"approved_by": string | null,
"auto_break_seconds": number,
"auto_resume": boolean,
"backdate_idle": boolean,
"blur_by_default": boolean,
"capture_interval_minutes": number,
"company_id": string,
"created_at": string,
"created_by": string | null,
"id": string,
"idle_warning_seconds": number,
"notify_on_admin_view": boolean,
"pause_on_lock": boolean,
"require_acknowledgement": boolean,
"retention_days": number,
"review_note": string | null,
"screenshots_enabled": boolean,
"seed_batch_id": string | null,
"skip_private_windows": boolean,
"status": string,
"submitted_at": string | null,
"track_apps": boolean,
"track_websites": boolean,
"version": number,
"work_window_only": boolean
            }
                          SetofOptions: {
        from: "*"
        to: "capture_policies"
        isOneToOne: true
        isSetofReturn: false
      } },
"upcoming_birthdays":
{ Args: { "p_company": string,"p_days"?: number }; Returns: {
              "avatar_path": string,"days_away": number,"full_name": string,"next_birthday": string,"role": string,"user_id": string
            }[]
                           },
"update_payroll_line":
{ Args: { "p_bonus": number,"p_deductions": number,"p_line": string,"p_note"?: string,"p_waive_fines"?: boolean }; Returns: {
              "absent_days": number,
"base_pay": number,
"bonus": number,
"company_id": string,
"deductions": number,
"expected_minutes": number,
"fine_details": NonNullable<Json>,
"fines": number,
"fines_waived": boolean,
"gross": number,
"id": string,
"late_count": number,
"late_minutes": number,
"leave_deduction": number,
"leave_pay": number,
"net": number,
"note": string | null,
"overtime_minutes": number,
"overtime_pay": number,
"paid_leave_days": number,
"pay_type": string,
"rate": number,
"regular_minutes": number,
"run_id": string,
"short_minutes": number,
"unpaid_leave_days": number,
"user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "payroll_lines"
        isOneToOne: true
        isSetofReturn: false
      } },
"update_quote_request":
{ Args: { "p_company"?: string,"p_id": string,"p_notes"?: string,"p_price_cents"?: number,"p_status": string }; Returns: {
              "billing": string | null,
"company": string,
"company_id": string | null,
"country": string,
"created_at": string,
"email": string,
"employees": number,
"full_name": string,
"handled_at": string | null,
"handled_by": string | null,
"id": string,
"internal_notes": string | null,
"ip_hash": string | null,
"job_title": string | null,
"message": string | null,
"phone": string,
"plan": string | null,
"quoted_price_cents": number | null,
"start_by": string | null,
"status": string
            }
                          SetofOptions: {
        from: "*"
        to: "quote_requests"
        isOneToOne: true
        isSetofReturn: false
      } },
"username_available":
{ Args: { "p_company": string,"p_username": string }; Returns: boolean
                           },
"withdraw_policy":
{ Args: { "p_policy": string }; Returns: {
              "activated_at": string | null,
"approved_at": string | null,
"approved_by": string | null,
"auto_break_seconds": number,
"auto_resume": boolean,
"backdate_idle": boolean,
"blur_by_default": boolean,
"capture_interval_minutes": number,
"company_id": string,
"created_at": string,
"created_by": string | null,
"id": string,
"idle_warning_seconds": number,
"notify_on_admin_view": boolean,
"pause_on_lock": boolean,
"require_acknowledgement": boolean,
"retention_days": number,
"review_note": string | null,
"screenshots_enabled": boolean,
"seed_batch_id": string | null,
"skip_private_windows": boolean,
"status": string,
"submitted_at": string | null,
"track_apps": boolean,
"track_websites": boolean,
"version": number,
"work_window_only": boolean
            }
                          SetofOptions: {
        from: "*"
        to: "capture_policies"
        isOneToOne: true
        isSetofReturn: false
      } }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "dreampulse">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "dreampulse": {
          Enums: {
            
          }
        }
} as const
