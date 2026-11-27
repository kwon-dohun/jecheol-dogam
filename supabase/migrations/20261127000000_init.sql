-- 제철도감 첫 스키마. 설계 원본: docs/DATA.md 1-2(표), 2장(RLS), 3-1(commit_record).
-- 모든 사용자 데이터는 auth.users 삭제 시 CASCADE로 함께 지워진다 (P-DEL-01).

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  created_at timestamptz not null default now(),
  age_confirmed boolean not null check (age_confirmed),
  favorites text[] not null default '{}',
  hidden_categories text[] not null default '{}',
  last_record_week text,
  streak_weeks int not null default 0
);

create table public.records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  food_id text not null,
  route text not null check (route in ('mart', 'restaurant', 'online', 'visit')),
  method text not null check (method in ('receipt', 'photo')),
  store_name text,
  region text,
  paid_at timestamptz,
  album_year int not null,
  app_month text not null,
  gained text[] not null default '{}',
  simulated boolean not null default false,
  created_at timestamptz not null default now()
);
create index records_user_created on public.records (user_id, created_at desc);

create table public.album_cells (
  user_id uuid not null references auth.users (id) on delete cascade,
  album_year int not null,
  food_id text not null,
  normal boolean not null default false,
  holo boolean not null default false,
  gold boolean not null default false,
  stamps jsonb not null default '{}'::jsonb, -- {route: {record_id, at}} 최초 도장만
  updated_at timestamptz not null default now(),
  primary key (user_id, album_year, food_id)
);

create table public.badges (
  user_id uuid not null references auth.users (id) on delete cascade,
  badge_id text not null,
  count int not null default 1,
  earned_at timestamptz not null default now(),
  primary key (user_id, badge_id)
);

create table public.receipt_hashes (
  hash text primary key check (hash ~ '^[0-9a-f]{64}$'),
  owner_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.launch_waitlist (
  email text primary key check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  created_at timestamptz not null default now()
);

-- RLS: 모든 표에 켠다. 정책이 없는 동작은 전부 거부된다.
alter table public.profiles enable row level security;
alter table public.records enable row level security;
alter table public.album_cells enable row level security;
alter table public.badges enable row level security;
alter table public.receipt_hashes enable row level security;
alter table public.launch_waitlist enable row level security;

create policy profiles_select on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy profiles_insert on public.profiles for insert to authenticated
  with check (id = (select auth.uid()) and age_confirmed);
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
-- 클라이언트는 이 세 칸만 바꾼다. 연속 주는 commit_record만 바꾼다.
revoke update on public.profiles from anon, authenticated;
grant update (display_name, favorites, hidden_categories) on public.profiles to authenticated;

create policy records_select on public.records for select to authenticated using (user_id = (select auth.uid()));
create policy album_cells_select on public.album_cells for select to authenticated using (user_id = (select auth.uid()));
create policy badges_select on public.badges for select to authenticated using (user_id = (select auth.uid()));
-- receipt_hashes: 정책 없음 = 클라이언트 접근 전부 거부 (중복 확인은 commit_record 안에서)

create policy waitlist_insert on public.launch_waitlist for insert to anon, authenticated
  with check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$');

-- 인증 확정: 한 트랜잭션. 씰 계산은 클라이언트가 하고(본인 앨범에만 영향, ADR-0006) 여기서는 저장과 최소 검증만 한다.
create function public.commit_record(
  p_food_id text,
  p_route text,
  p_method text,
  p_album_year int,
  p_app_month text,
  p_gained text[],
  p_record_week text,
  p_streak_weeks int,
  p_store_name text default null,
  p_region text default null,
  p_paid_at timestamptz default null,
  p_receipt_hash text default null,
  p_simulated boolean default false,
  p_badges jsonb default '[]'::jsonb -- [{badge_id, count}]
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  rid uuid;
begin
  if uid is null then
    raise exception 'UNAUTHENTICATED';
  end if;
  -- 사진은 일반 씰까지만, 산지 방문 불가 (P-SEAL-01, P-REC-01)
  if p_method = 'photo' and (p_route = 'visit' or exists (select 1 from unnest(p_gained) g where g <> 'normal')) then
    raise exception 'ROUTE_NOT_ALLOWED';
  end if;
  if p_method = 'receipt' then
    if p_receipt_hash is null or p_paid_at is null then
      raise exception 'OCR_UNREADABLE';
    end if;
    -- 서버 시각으로 다시 확인한다 (T7). 시연 플래그는 믿지 않는다. 시간대 여유 1일.
    if p_paid_at > now() + interval '1 day' or p_paid_at < now() - interval '31 days' then
      raise exception 'DATE_EXPIRED';
    end if;
    begin
      insert into public.receipt_hashes (hash, owner_id) values (p_receipt_hash, uid);
    exception when unique_violation then
      raise exception 'DUPLICATE_RECEIPT';
    end;
  end if;

  insert into public.records (user_id, food_id, route, method, store_name, region, paid_at, album_year, app_month, gained, simulated)
  values (uid, p_food_id, p_route, p_method, p_store_name, p_region, p_paid_at, p_album_year, p_app_month, p_gained, p_simulated)
  returning id into rid;

  insert into public.album_cells as c (user_id, album_year, food_id, normal, holo, gold, stamps)
  values (
    uid, p_album_year, p_food_id,
    'normal' = any (p_gained), 'holo' = any (p_gained), 'gold' = any (p_gained),
    coalesce((select jsonb_object_agg(substr(g, 7), jsonb_build_object('record_id', rid, 'at', now()))
              from unnest(p_gained) g where g like 'stamp:%'), '{}'::jsonb)
  )
  on conflict (user_id, album_year, food_id) do update set
    normal = c.normal or excluded.normal, -- 단계는 켜지기만 한다
    holo = c.holo or excluded.holo,
    gold = c.gold or excluded.gold,
    stamps = excluded.stamps || c.stamps, -- 기존 도장이 이긴다 (최초 기록 유지)
    updated_at = now();

  update public.profiles set last_record_week = p_record_week, streak_weeks = p_streak_weeks where id = uid;

  insert into public.badges as b (user_id, badge_id, count)
  select uid, x.badge_id, x.count from jsonb_to_recordset(p_badges) as x (badge_id text, count int)
  on conflict (user_id, badge_id) do update set count = greatest(b.count, excluded.count); -- 증가만

  return rid;
end;
$$;

revoke execute on function public.commit_record from public, anon;
grant execute on function public.commit_record to authenticated;
