-- 보안 리뷰(2026-11-30, 외부 LLM 리뷰 → 재현 테스트로 확인) 반영.
-- S-02 입력 검증·호출 한도, S-04 profiles INSERT 컬럼 제한, S-05 출시 알림 RPC,
-- S-07·S-08 앨범 연도·월·연속 주를 서버 시각(한국)으로 계산, S-19 불필요 권한 회수.

-- S-04: 가입 때 클라이언트가 정할 수 있는 칸은 세 개뿐 (created_at·연속 주는 서버 값)
revoke insert on public.profiles from anon, authenticated;
grant insert (id, display_name, age_confirmed) on public.profiles to authenticated;
alter table public.profiles
  add constraint profiles_sizes check (
    char_length(display_name) <= 40 and cardinality(favorites) <= 40 and cardinality(hidden_categories) <= 5
  );

-- S-05: 표에 직접 넣지 못하게 하고, 중복이어도 같은 응답을 주는 함수로만 받는다
drop policy waitlist_insert on public.launch_waitlist;
revoke insert on public.launch_waitlist from anon, authenticated;
alter table public.launch_waitlist add constraint waitlist_email_len check (char_length(email) <= 254);

create function public.join_waitlist(p_email text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_email is null or char_length(p_email) > 254 or p_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'INVALID_INPUT';
  end if;
  insert into public.launch_waitlist (email) values (lower(p_email)) on conflict do nothing;
end;
$$;
revoke execute on function public.join_waitlist from public;
grant execute on function public.join_waitlist to anon, authenticated;

-- S-07·S-08: 연도·월·주·연속 주 인자를 없애고 서버가 계산한다
drop function public.commit_record(text, text, text, int, text, text[], text, int, text, text, timestamptz, text, boolean, jsonb);

create function public.commit_record(
  p_food_id text,
  p_route text,
  p_method text,
  p_gained text[],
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
  kst timestamp := now() at time zone 'Asia/Seoul';
  y int := extract(year from kst);
  wk text := to_char(kst, 'IYYY-"W"IW');
  prev_wk text := to_char(kst - interval '7 days', 'IYYY-"W"IW');
  rid uuid;
begin
  if uid is null then
    raise exception 'UNAUTHENTICATED';
  end if;
  -- S-02: 형식·크기 (음식 id 목록은 앱 번들에 있으므로 형식만 본다)
  if p_food_id !~ '^[a-z][a-z0-9_]{1,39}$'
    or p_route not in ('mart', 'restaurant', 'online', 'visit')
    or p_method not in ('receipt', 'photo')
    or p_gained is null or cardinality(p_gained) > 7
    or not (p_gained <@ array['normal', 'holo', 'gold', 'stamp:mart', 'stamp:restaurant', 'stamp:online', 'stamp:visit'])
    or char_length(coalesce(p_store_name, '')) > 100
    or char_length(coalesce(p_region, '')) > 50
    or jsonb_typeof(p_badges) <> 'array' or jsonb_array_length(p_badges) > 10
    or exists (
      select 1 from jsonb_to_recordset(p_badges) as x (badge_id text, count int)
      where x.badge_id !~ '^[a-z0-9-]{1,60}$' or x.count is null or x.count not between 1 and 100
    ) then
    raise exception 'INVALID_INPUT';
  end if;
  -- S-02: 사용자별 하루 50건 (정상 사용은 하루 몇 건). 해시 선점(S-01)도 이 한도에 묶인다.
  if (select count(*) from public.records where user_id = uid and created_at > now() - interval '1 day') >= 50 then
    raise exception 'RATE_LIMITED';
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
  values (uid, p_food_id, p_route, p_method, p_store_name, p_region, p_paid_at, y, to_char(kst, 'YYYY-MM'), p_gained, p_simulated)
  returning id into rid;

  insert into public.album_cells as c (user_id, album_year, food_id, normal, holo, gold, stamps)
  values (
    uid, y, p_food_id,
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

  -- 연속 주 (P-BADGE-01): 같은 주면 그대로, 지난주에 이어지면 +1, 아니면 1
  update public.profiles set
    streak_weeks = case when last_record_week = wk then streak_weeks
                        when last_record_week = prev_wk then streak_weeks + 1
                        else 1 end,
    last_record_week = wk
  where id = uid;

  insert into public.badges as b (user_id, badge_id, count)
  select uid, x.badge_id, x.count from jsonb_to_recordset(p_badges) as x (badge_id text, count int)
  on conflict (user_id, badge_id) do update set count = greatest(b.count, excluded.count); -- 증가만

  return rid;
end;
$$;

revoke execute on function public.commit_record from public, anon;
grant execute on function public.commit_record to authenticated;

-- S-19: PostgREST가 쓰지 않는 권한은 거둔다
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;
