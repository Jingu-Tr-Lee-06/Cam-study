-- 1. 비밀번호 암호화 및 검증용 확장 활성화
create extension if not exists pgcrypto;

-- 2. 사용자 프로필 테이블 (로그인 유지 후 휴대폰 번호, 활동 상태, 전체 공개 여부 저장)
create table profiles (
  id uuid references auth.users(id) on delete cascade primary key,
  nickname text not null,
  phone_number text,
  activity_status text not null default 'online' check (activity_status in ('online', 'resting', 'developing', 'offline')),
  is_public_cam boolean not null default true,
  sms_alert_enabled boolean not null default true,
  discord_webhook_url text,
  updated_at timestamptz default now()
);

-- 3. 스터디그룹 테이블 (누구나 생성 가능, 가입 시 비밀번호 필요)
create table study_rooms (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  owner_id uuid references auth.users(id) on delete set null,
  password_hash text not null,
  target_checkin_time time not null default '08:30:00',
  created_at timestamptz default now()
);

-- 4. 그룹별 가입 멤버 매핑 (다중 그룹 동시 활동 유지)
create table room_members (
  id uuid default gen_random_uuid() primary key,
  room_id uuid references study_rooms(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  role text not null default 'member' check (role in ('leader', 'member')),
  joined_at timestamptz default now(),
  unique(room_id, user_id)
);

-- 5. 일일 출석부
create table attendance_logs (
  id uuid default gen_random_uuid() primary key,
  room_id uuid references study_rooms(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  study_date date not null default current_date,
  checked_in_at timestamptz not null default now(),
  status text not null default 'present' check (status in ('present', 'late', 'absent')),
  unique(room_id, user_id, study_date)
);

-- 6. 사용자별 공부 과목 (열품타 스타일)
create table study_subjects (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  name text not null,
  color text not null default '#E4E4E7',
  sort_order int default 0,
  created_at timestamptz default now()
);

-- 7. 일일 공부 플래너
create table daily_planners (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  subject_id uuid references study_subjects(id) on delete set null,
  study_date date not null default current_date,
  task_title text not null,
  is_completed boolean not null default false,
  target_minutes int not null default 60,
  created_at timestamptz default now()
);

-- 8. 과목별 일일 순공 시간 기록 (전체 인원 랭킹 및 그룹 공유용)
create table subject_study_logs (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  subject_id uuid references study_subjects(id) on delete cascade not null,
  study_date date not null default current_date,
  total_seconds int not null default 0,
  is_running boolean not null default false,
  last_started_at timestamptz,
  unique(user_id, subject_id, study_date)
);

-- 9. 스터디그룹 실시간 채팅
create table chat_messages (
  id uuid default gen_random_uuid() primary key,
  room_id uuid references study_rooms(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete set null,
  nickname text not null,
  content text not null,
  message_type text not null default 'user' check (message_type in ('user', 'system')),
  created_at timestamptz default now()
);

create index idx_chat_room_created on chat_messages(room_id, created_at desc);

-- 10. 그룹 생성 RPC 함수 (비밀번호 암호화 + 방장 자동 가입)
create or replace function create_study_room(
  p_title text,
  p_password text,
  p_checkin_time time default '08:30:00'
) returns uuid
language plpgsql
security definer
as $$
declare
  v_room_id uuid;
begin
  insert into study_rooms (title, owner_id, password_hash, target_checkin_time)
  values (p_title, auth.uid(), crypt(p_password, gen_salt('bf')), p_checkin_time)
  returning id into v_room_id;

  insert into room_members (room_id, user_id, role)
  values (v_room_id, auth.uid(), 'leader');

  return v_room_id;
end;
$$;

-- 11. 그룹 가입 RPC 함수 (비밀번호 검증 후 가입 처리)
create or replace function join_study_room(
  p_room_id uuid,
  p_password text
) returns boolean
language plpgsql
security definer
as $$
declare
  v_valid boolean;
begin
  select (password_hash = crypt(p_password, password_hash))
  into v_valid
  from study_rooms
  where id = p_room_id;

  if v_valid is true then
    insert into room_members (room_id, user_id, role)
    values (p_room_id, auth.uid(), 'member')
    on conflict (room_id, user_id) do nothing;
    return true;
  else
    return false;
  end if;
end;
$$;

-- 12. 회원가입 시 profiles 및 기본 과목 3개 자동 생성 트리거
create or replace function handle_new_user()
returns trigger
language plpgsql
security definer
as $$
begin
  insert into profiles (id, nickname, phone_number)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'nickname', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'phone_number'
  );

  insert into study_subjects (user_id, name, color, sort_order) values
    (new.id, '교육학', '#FFFFFF', 1),
    (new.id, '전공이론', '#A1A1AA', 2),
    (new.id, '기출분석', '#71717A', 3);

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure handle_new_user();

-- 13. RLS(보안 정책) 활성화 및 기본 정책 설정
alter table profiles enable row level security;
alter table study_rooms enable row level security;
alter table room_members enable row level security;
alter table attendance_logs enable row level security;
alter table study_subjects enable row level security;
alter table daily_planners enable row level security;
alter table subject_study_logs enable row level security;
alter table chat_messages enable row level security;

-- 로그인한 사용자 조회/수정 허용 정책
create policy "Public profiles viewable by authenticated" on profiles for select using (auth.role() = 'authenticated');
create policy "Users update own profile" on profiles for update using (auth.uid() = id);

create policy "Rooms viewable by authenticated" on study_rooms for select using (auth.role() = 'authenticated');

create policy "Members viewable by authenticated" on room_members for select using (auth.role() = 'authenticated');
create policy "Members delete own membership" on room_members for delete using (auth.uid() = user_id);

create policy "Attendance viewable by authenticated" on attendance_logs for select using (auth.role() = 'authenticated');
create policy "Users insert/update own attendance" on attendance_logs for all using (auth.uid() = user_id);

create policy "Users manage own subjects" on study_subjects for all using (auth.uid() = user_id);
create policy "Users manage own planners" on daily_planners for all using (auth.uid() = user_id);

create policy "Study logs viewable by authenticated" on subject_study_logs for select using (auth.role() = 'authenticated');
create policy "Users manage own study logs" on subject_study_logs for all using (auth.uid() = user_id);

create policy "Chat viewable by authenticated" on chat_messages for select using (auth.role() = 'authenticated');
create policy "Users insert own chat" on chat_messages for insert with check (auth.uid() = user_id);