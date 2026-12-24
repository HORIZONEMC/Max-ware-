-- ZENX AI initial Supabase migration.
-- Auth users are the identity source. Application profile roles are never client-writable.

create type public."Role" as enum ('USER','MODERATOR','ADMIN','OWNER');
create type public."UserStatus" as enum ('ACTIVE','SUSPENDED','DELETED');
create type public."ModelType" as enum ('ZENGPT','BROXY','PROXY');
create type public."MessageRole" as enum ('SYSTEM','USER','ASSISTANT','TOOL');
create type public."SubscriptionStatus" as enum ('ACTIVE','CANCELLED','EXPIRED','PENDING');
create type public."PaymentStatus" as enum ('CREATED','PENDING','SUCCESS','FAILED','REFUNDED');
create type public."RedeemType" as enum ('CREDITS','SUBSCRIPTION','PRO');
create type public."RedeemStatus" as enum ('ACTIVE','DISABLED','EXPIRED');
create type public."DeviceStatus" as enum ('TRUSTED','UNVERIFIED','REVOKED');
create type public."ChallengeType" as enum ('EMAIL','PHONE','PASSWORD_RESET');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text,
  email text unique,
  phone text unique,
  role public."Role" not null default 'USER',
  status public."UserStatus" not null default 'ACTIVE',
  "emailVerified" timestamptz,
  "phoneVerified" timestamptz,
  credits integer not null default 20 check (credits >= 0),
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);

create table public."Device" (
  id text primary key,
  "userId" uuid not null references public.profiles(id) on delete cascade,
  "deviceName" text,
  "publicKey" text,
  "fingerprintHash" text,
  status public."DeviceStatus" not null default 'UNVERIFIED',
  "lastSeenAt" timestamptz,
  "createdAt" timestamptz not null default now()
);

create table public."Session" (
  id text primary key,
  "userId" uuid not null references public.profiles(id) on delete cascade,
  "deviceId" text references public."Device"(id) on delete set null,
  "tokenHash" text not null unique,
  "expiresAt" timestamptz not null,
  "revokedAt" timestamptz,
  "createdAt" timestamptz not null default now()
);

create table public."VerificationChallenge" (
  id text primary key,
  destination text not null,
  type public."ChallengeType" not null,
  "codeHash" text not null,
  attempts integer not null default 0 check (attempts >= 0),
  "expiresAt" timestamptz not null,
  "consumedAt" timestamptz,
  "createdAt" timestamptz not null default now()
);

create table public."Chat" (
  id text primary key,
  "userId" uuid not null references public.profiles(id) on delete cascade,
  title text not null default 'New conversation',
  model public."ModelType" not null default 'ZENGPT',
  archived boolean not null default false,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);

create table public."Message" (
  id text primary key,
  "chatId" text not null references public."Chat"(id) on delete cascade,
  role public."MessageRole" not null,
  content text not null,
  model public."ModelType",
  attachments jsonb,
  metadata jsonb,
  "inputTokens" integer not null default 0,
  "outputTokens" integer not null default 0,
  "createdAt" timestamptz not null default now()
);

create table public."ModelConfig" (
  id text primary key,
  type public."ModelType" not null unique,
  enabled boolean not null default true,
  "displayName" text not null,
  "systemPrompt" text not null,
  temperature double precision not null default 0.7 check (temperature between 0 and 2),
  "maxTokens" integer not null default 4096,
  "contextWindow" integer not null default 8192,
  provider text not null,
  endpoint text not null,
  "modelIdentifier" text not null,
  "apiKeyRef" text,
  "requestsPerMin" integer not null default 30,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);

create table public."Subscription" (
  id text primary key,
  "userId" uuid not null references public.profiles(id) on delete cascade,
  "planName" text not null,
  status public."SubscriptionStatus" not null default 'PENDING',
  "pricePaise" integer not null check ("pricePaise" >= 0),
  currency text not null default 'INR',
  "startsAt" timestamptz,
  "expiresAt" timestamptz,
  "createdAt" timestamptz not null default now()
);

create table public."Payment" (
  id text primary key,
  "userId" uuid not null references public.profiles(id) on delete restrict,
  "subscriptionId" text references public."Subscription"(id) on delete set null,
  "planId" text,
  "creditAmount" integer,
  "durationDays" integer,
  gateway text not null,
  "gatewayOrderId" text unique,
  "gatewayPaymentId" text unique,
  "amountPaise" integer not null check ("amountPaise" >= 0),
  currency text not null default 'INR',
  status public."PaymentStatus" not null default 'CREATED',
  "idempotencyKey" text not null unique,
  "gatewayResponse" jsonb,
  "paidAt" timestamptz,
  "createdAt" timestamptz not null default now()
);

create table public."RedeemCode" (
  id text primary key,
  code text not null unique,
  type public."RedeemType" not null,
  status public."RedeemStatus" not null default 'ACTIVE',
  "creditsAmount" integer,
  "planName" text,
  "durationDays" integer,
  "maxUses" integer,
  "usedCount" integer not null default 0,
  "maxUsesPerUser" integer not null default 1,
  "startsAt" timestamptz,
  "expiresAt" timestamptz,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now(),
  check ("maxUses" is null or "maxUses" > 0),
  check ("maxUsesPerUser" > 0),
  check ("creditsAmount" is null or "creditsAmount" >= 0)
);

create table public."RedeemRedemption" (
  id text primary key,
  "userId" uuid not null references public.profiles(id) on delete restrict,
  "redeemCodeId" text not null references public."RedeemCode"(id) on delete restrict,
  "redeemedAt" timestamptz not null default now(),
  unique ("userId", "redeemCodeId")
);

create table public."CreditTransaction" (
  id text primary key,
  "userId" uuid not null references public.profiles(id) on delete restrict,
  amount integer not null,
  reason text not null,
  "referenceId" text,
  "createdAt" timestamptz not null default now()
);

create table public."UsageEvent" (
  id text primary key,
  "userId" uuid,
  model public."ModelType",
  "inputTokens" integer not null default 0,
  "outputTokens" integer not null default 0,
  "costPaise" integer not null default 0,
  "latencyMs" integer not null default 0,
  success boolean not null default true,
  "createdAt" timestamptz not null default now()
);

create table public."AuditLog" (
  id text primary key,
  "actorUserId" uuid,
  action text not null,
  "targetType" text,
  "targetId" text,
  "ipHash" text,
  metadata jsonb,
  "createdAt" timestamptz not null default now()
);

create index "Device_userId_status_idx" on public."Device"("userId", status);
create index "Session_userId_expiresAt_idx" on public."Session"("userId", "expiresAt");
create index "VerificationChallenge_destination_type_idx" on public."VerificationChallenge"(destination, type);
create index "Chat_userId_updatedAt_idx" on public."Chat"("userId", "updatedAt");
create index "Message_chatId_createdAt_idx" on public."Message"("chatId", "createdAt");
create index "Subscription_userId_status_idx" on public."Subscription"("userId", status);
create index "Payment_userId_status_idx" on public."Payment"("userId", status);
create index "Payment_createdAt_idx" on public."Payment"("createdAt");
create index "RedeemCode_status_expiresAt_idx" on public."RedeemCode"(status, "expiresAt");
create index "RedeemRedemption_code_redeemedAt_idx" on public."RedeemRedemption"("redeemCodeId", "redeemedAt");
create index "CreditTransaction_userId_createdAt_idx" on public."CreditTransaction"("userId", "createdAt");
create index "UsageEvent_model_createdAt_idx" on public."UsageEvent"(model, "createdAt");
create index "UsageEvent_userId_createdAt_idx" on public."UsageEvent"("userId", "createdAt");
create index "AuditLog_actor_createdAt_idx" on public."AuditLog"("actorUserId", "createdAt");
create index "AuditLog_action_createdAt_idx" on public."AuditLog"(action, "createdAt");

-- Create profile rows from verified Supabase Auth identities. Client cannot choose role or credits.
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, name, email, phone, "emailVerified", "phoneVerified")
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', ''),
    new.email,
    new.phone,
    new.email_confirmed_at,
    new.phone_confirmed_at
  )
  on conflict (id) do update set
    email = excluded.email,
    phone = excluded.phone,
    "emailVerified" = excluded."emailVerified",
    "phoneVerified" = excluded."phoneVerified";
  return new;
end;
$$;

create trigger on_auth_user_created
after insert or update of email, phone, email_confirmed_at, phone_confirmed_at
on auth.users
for each row execute procedure public.handle_new_auth_user();

-- RLS: user-owned records are isolated. Sensitive administrative and billing mutations
-- are performed only by trusted server code using the Supabase service role.
alter table public.profiles enable row level security;
alter table public."Device" enable row level security;
alter table public."Session" enable row level security;
alter table public."VerificationChallenge" enable row level security;
alter table public."Chat" enable row level security;
alter table public."Message" enable row level security;
alter table public."ModelConfig" enable row level security;
alter table public."Subscription" enable row level security;
alter table public."Payment" enable row level security;
alter table public."RedeemCode" enable row level security;
alter table public."RedeemRedemption" enable row level security;
alter table public."CreditTransaction" enable row level security;
alter table public."UsageEvent" enable row level security;
alter table public."AuditLog" enable row level security;

create policy "profile_select_self" on public.profiles
for select to authenticated using (id = (select auth.uid()));
create policy "profile_update_name_self" on public.profiles
for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
grant select on public.profiles to authenticated;
grant update (name) on public.profiles to authenticated;

create policy "chat_select_own" on public."Chat"
for select to authenticated using ("userId" = (select auth.uid()));
create policy "chat_insert_own" on public."Chat"
for insert to authenticated with check ("userId" = (select auth.uid()));
create policy "chat_update_own" on public."Chat"
for update to authenticated using ("userId" = (select auth.uid())) with check ("userId" = (select auth.uid()));
create policy "chat_delete_own" on public."Chat"
for delete to authenticated using ("userId" = (select auth.uid()));
grant select, insert, update, delete on public."Chat" to authenticated;

create policy "message_select_own_chat" on public."Message"
for select to authenticated using (exists (
  select 1 from public."Chat" c where c.id = "Message"."chatId" and c."userId" = (select auth.uid())
));
create policy "message_insert_own_chat" on public."Message"
for insert to authenticated with check (exists (
  select 1 from public."Chat" c where c.id = "Message"."chatId" and c."userId" = (select auth.uid())
));
create policy "message_delete_own_chat" on public."Message"
for delete to authenticated using (exists (
  select 1 from public."Chat" c where c.id = "Message"."chatId" and c."userId" = (select auth.uid())
));
grant select, insert, delete on public."Message" to authenticated;

create policy "subscription_select_own" on public."Subscription"
for select to authenticated using ("userId" = (select auth.uid()));
grant select on public."Subscription" to authenticated;
create policy "payment_select_own" on public."Payment"
for select to authenticated using ("userId" = (select auth.uid()));
grant select on public."Payment" to authenticated;
create policy "redemption_select_own" on public."RedeemRedemption"
for select to authenticated using ("userId" = (select auth.uid()));
grant select on public."RedeemRedemption" to authenticated;
create policy "credit_ledger_select_own" on public."CreditTransaction"
for select to authenticated using ("userId" = (select auth.uid()));
grant select on public."CreditTransaction" to authenticated;

-- No authenticated-user policies or grants are intentionally created for device/session
-- security data, verification challenges, model secrets, redeem codes, usage, or audit logs.


-- Atomic redeem operation. RedeemCode rows are locked to prevent concurrent over-redemption.
create or replace function public.redeem_code(input_code text, input_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  current_user_id uuid := input_user_id;
  selected_code public."RedeemCode"%rowtype;
  previous_uses integer;
  granted_credits integer := 0;
  subscription_id text;
begin
  if current_user_id is null then
    raise exception 'authentication_required';
  end if;

  if input_code is null or length(trim(input_code)) < 4 or length(trim(input_code)) > 64 then
    raise exception 'invalid_code';
  end if;

  select * into selected_code
  from public."RedeemCode"
  where code = upper(trim(input_code))
  for update;

  if not found then raise exception 'invalid_code'; end if;
  if selected_code.status <> 'ACTIVE' then raise exception 'code_unavailable'; end if;
  if selected_code."startsAt" is not null and selected_code."startsAt" > now() then raise exception 'code_not_started'; end if;
  if selected_code."expiresAt" is not null and selected_code."expiresAt" <= now() then raise exception 'code_expired'; end if;
  if selected_code."maxUses" is not null and selected_code."usedCount" >= selected_code."maxUses" then raise exception 'code_fully_redeemed'; end if;

  select count(*) into previous_uses
  from public."RedeemRedemption"
  where "userId" = current_user_id and "redeemCodeId" = selected_code.id;

  if previous_uses >= selected_code."maxUsesPerUser" then raise exception 'already_redeemed'; end if;

  insert into public."RedeemRedemption" (id, "userId", "redeemCodeId")
  values (gen_random_uuid()::text, current_user_id, selected_code.id);

  update public."RedeemCode"
  set "usedCount" = "usedCount" + 1, "updatedAt" = now()
  where id = selected_code.id;

  if selected_code.type = 'CREDITS' then
    if coalesce(selected_code."creditsAmount", 0) <= 0 then raise exception 'invalid_reward'; end if;
    granted_credits := selected_code."creditsAmount";
    update public.profiles set credits = credits + granted_credits, "updatedAt" = now()
    where id = current_user_id;
    insert into public."CreditTransaction" (id, "userId", amount, reason, "referenceId")
    values (gen_random_uuid()::text, current_user_id, granted_credits, 'REDEEM_CODE', selected_code.id);
  elsif selected_code.type in ('SUBSCRIPTION', 'PRO') then
    if coalesce(selected_code."durationDays", 0) <= 0 or selected_code."durationDays" > 3660 then
      raise exception 'invalid_reward';
    end if;
    subscription_id := gen_random_uuid()::text;
    insert into public."Subscription" (id, "userId", "planName", status, "pricePaise", currency, "startsAt", "expiresAt")
    values (
      subscription_id,
      current_user_id,
      coalesce(selected_code."planName", case when selected_code.type = 'PRO' then 'PRO' else 'SUBSCRIPTION' end),
      'ACTIVE',
      0,
      'INR',
      now(),
      now() + make_interval(days => selected_code."durationDays")
    );
  else
    raise exception 'invalid_reward';
  end if;

  return jsonb_build_object(
    'success', true,
    'type', selected_code.type,
    'creditsGranted', granted_credits,
    'subscriptionId', subscription_id
  );
end;
$$;

revoke all on function public.redeem_code(text, uuid) from public, anon, authenticated;
grant execute on function public.redeem_code(text, uuid) to service_role;


create table public."RateLimitBucket" (
  id text primary key,
  "userId" uuid not null,
  bucket text not null,
  "windowStart" timestamptz not null,
  "requestCount" integer not null default 0,
  unique ("userId", bucket)
);
create index "RateLimitBucket_windowStart_idx" on public."RateLimitBucket"("windowStart");
alter table public."RateLimitBucket" enable row level security;

-- Atomic fixed-window limiter for authenticated API operations.
create or replace function public.consume_user_rate_limit(
  bucket_name text,
  max_requests integer,
  window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  current_user_id uuid := auth.uid();
  current_count integer;
begin
  if current_user_id is null then raise exception 'authentication_required'; end if;
  if bucket_name is null or length(bucket_name) < 1 or length(bucket_name) > 64
     or max_requests < 1 or max_requests > 1000
     or window_seconds < 1 or window_seconds > 86400 then
    raise exception 'invalid_rate_limit';
  end if;

  insert into public."RateLimitBucket" (id, "userId", bucket, "windowStart", "requestCount")
  values (gen_random_uuid()::text, current_user_id, bucket_name, now(), 1)
  on conflict ("userId", bucket) do update set
    "windowStart" = case
      when public."RateLimitBucket"."windowStart" + make_interval(secs => window_seconds) <= now()
      then now() else public."RateLimitBucket"."windowStart" end,
    "requestCount" = case
      when public."RateLimitBucket"."windowStart" + make_interval(secs => window_seconds) <= now()
      then 1 else public."RateLimitBucket"."requestCount" + 1 end
  returning "requestCount" into current_count;

  return current_count <= max_requests;
end;
$$;

revoke all on function public.consume_user_rate_limit(text, integer, integer) from public;
grant execute on function public.consume_user_rate_limit(text, integer, integer) to authenticated;


-- Private upload bucket. Objects are isolated by the authenticated user's UUID folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'zenx-ai-uploads',
  'zenx-ai-uploads',
  false,
  10485760,
  array['image/jpeg','image/png','image/webp','image/gif','text/plain','text/markdown']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "zenx_upload_insert_own"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'zenx-ai-uploads'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "zenx_upload_select_own"
on storage.objects for select to authenticated
using (
  bucket_id = 'zenx-ai-uploads'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "zenx_upload_delete_own"
on storage.objects for delete to authenticated
using (
  bucket_id = 'zenx-ai-uploads'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);


-- A single owner identity is permitted. The partial unique index closes bootstrap races.
create unique index "profiles_single_owner_idx" on public.profiles (role) where role = 'OWNER';


-- Exact all-time metrics for the owner dashboard; only service_role may execute this function.
create or replace function public.owner_analytics()
returns jsonb
language sql
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'activeUsers', (select count(distinct "userId") from public."Device" where "lastSeenAt" > now() - interval '5 minutes'),
    'conversations', (select count(*) from public."Chat"),
    'paymentRecords', (select count(*) from public."Payment"),
    'usageEvents', (select count(*) from public."UsageEvent"),
    'revenuePaise', (select coalesce(sum("amountPaise"), 0) from public."Payment" where status = 'SUCCESS'),
    'currency', 'INR'
  );
$$;
revoke all on function public.owner_analytics() from public, anon, authenticated;
grant execute on function public.owner_analytics() to service_role;


-- Settle captured Razorpay payments exactly once and apply the configured reward atomically.
create or replace function public.finalize_razorpay_payment(
  input_order_id text,
  input_payment_id text,
  input_amount integer,
  input_currency text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  payment_row public."Payment"%rowtype;
  created_subscription_id text;
begin
  select * into payment_row
  from public."Payment"
  where gateway = 'razorpay' and "gatewayOrderId" = input_order_id
  for update;

  if not found then raise exception 'payment_order_not_found'; end if;
  if payment_row.status = 'SUCCESS' then
    return jsonb_build_object('success', true, 'duplicate', true);
  end if;
  if payment_row.status in ('REFUNDED', 'FAILED') then raise exception 'payment_not_settleable'; end if;
  if payment_row."amountPaise" <> input_amount or payment_row.currency <> upper(input_currency) then
    raise exception 'payment_amount_mismatch';
  end if;

  update public."Payment"
  set status = 'SUCCESS',
      "gatewayPaymentId" = input_payment_id,
      "paidAt" = now()
  where id = payment_row.id;

  if coalesce(payment_row."creditAmount", 0) > 0 then
    update public.profiles
    set credits = credits + payment_row."creditAmount", "updatedAt" = now()
    where id = payment_row."userId";
    insert into public."CreditTransaction" (id, "userId", amount, reason, "referenceId")
    values (gen_random_uuid()::text, payment_row."userId", payment_row."creditAmount", 'PAYMENT_PURCHASE', payment_row.id);
  elsif coalesce(payment_row."durationDays", 0) > 0 then
    created_subscription_id := gen_random_uuid()::text;
    insert into public."Subscription" (id, "userId", "planName", status, "pricePaise", currency, "startsAt", "expiresAt")
    values (
      created_subscription_id,
      payment_row."userId",
      coalesce(payment_row."planId", 'PRO'),
      'ACTIVE',
      payment_row."amountPaise",
      payment_row.currency,
      now(),
      now() + make_interval(days => payment_row."durationDays")
    );
  else
    raise exception 'payment_reward_not_configured';
  end if;

  return jsonb_build_object('success', true, 'duplicate', false, 'subscriptionId', created_subscription_id);
end;
$$;

revoke all on function public.finalize_razorpay_payment(text, text, integer, text) from public, anon, authenticated;
grant execute on function public.finalize_razorpay_payment(text, text, integer, text) to service_role;


-- Each credit mutation has one unique per-user reference for idempotent settlement.
create unique index "CreditTransaction_user_reference_key"
on public."CreditTransaction"("userId", "referenceId")
where "referenceId" is not null;

create or replace function public.reserve_chat_credit(
  input_user_id uuid,
  input_request_id text,
  input_amount integer
)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  current_balance integer;
  ledger_reference text := 'CHAT:' || input_request_id;
begin
  if input_user_id is null or input_request_id is null or length(input_request_id) > 100
     or input_amount < 1 or input_amount > 10 then
    raise exception 'invalid_credit_request';
  end if;

  select credits into current_balance
  from public.profiles where id = input_user_id for update;
  if not found then raise exception 'user_not_found'; end if;

  if exists (
    select 1 from public."CreditTransaction"
    where "userId" = input_user_id and "referenceId" = ledger_reference
  ) then
    return current_balance;
  end if;

  -- An active subscription includes chat usage; paid subscribers do not consume credits.
  if exists (
    select 1 from public."Subscription"
    where "userId" = input_user_id
      and status = 'ACTIVE'
      and ("expiresAt" is null or "expiresAt" > now())
  ) then
    return current_balance;
  end if;

  if current_balance < input_amount then raise exception 'insufficient_credits'; end if;

  update public.profiles set credits = credits - input_amount, "updatedAt" = now()
  where id = input_user_id
  returning credits into current_balance;

  insert into public."CreditTransaction" (id, "userId", amount, reason, "referenceId")
  values (gen_random_uuid()::text, input_user_id, -input_amount, 'AI_CHAT', ledger_reference);

  return current_balance;
end;
$$;

create or replace function public.refund_chat_credit(
  input_user_id uuid,
  input_request_id text,
  input_amount integer
)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  current_balance integer;
  charge_reference text := 'CHAT:' || input_request_id;
  refund_reference text := 'CHAT_REFUND:' || input_request_id;
begin
  if input_user_id is null or input_request_id is null or input_amount < 1 or input_amount > 10 then
    raise exception 'invalid_credit_refund';
  end if;

  if not exists (
    select 1 from public."CreditTransaction"
    where "userId" = input_user_id and "referenceId" = charge_reference and amount = -input_amount
  ) then
    select credits into current_balance from public.profiles where id = input_user_id;
    return coalesce(current_balance, 0);
  end if;

  if exists (
    select 1 from public."CreditTransaction"
    where "userId" = input_user_id and "referenceId" = refund_reference
  ) then
    select credits into current_balance from public.profiles where id = input_user_id;
    return coalesce(current_balance, 0);
  end if;

  update public.profiles set credits = credits + input_amount, "updatedAt" = now()
  where id = input_user_id
  returning credits into current_balance;

  insert into public."CreditTransaction" (id, "userId", amount, reason, "referenceId")
  values (gen_random_uuid()::text, input_user_id, input_amount, 'AI_CHAT_REFUND', refund_reference);

  return current_balance;
end;
$$;

revoke all on function public.reserve_chat_credit(uuid, text, integer) from public, anon, authenticated;
revoke all on function public.refund_chat_credit(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.reserve_chat_credit(uuid, text, integer) to service_role;
grant execute on function public.refund_chat_credit(uuid, text, integer) to service_role;
