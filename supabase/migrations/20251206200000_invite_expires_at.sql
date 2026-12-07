alter table dreampulse.profiles
  add column if not exists invite_expires_at timestamptz;

comment on column dreampulse.profiles.invite_expires_at is
  'Admin invite link deadline (24h). Cleared when onboarding completes.';
