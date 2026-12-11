-- Uno Miente: schema
-- Public case data is readable by anyone. Secrets (culprit, traitor, private briefs)
-- live in case_secrets with RLS on and NO policies: only Edge Functions (service role) can read them.

create table public.cases (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  title text not null,
  setting text not null,
  intro text not null,
  victim jsonb not null,        -- { name, description, cause_of_death, found_at }
  suspects jsonb not null,      -- [{ id, name, role, description, alibi }]
  evidence jsonb not null,      -- [{ id, title, description, found_at }]
  teammates jsonb not null,     -- [{ id, name, persona, color, emoji }]
  status text not null default 'ready' check (status in ('ready', 'retired'))
);

create table public.case_secrets (
  case_id uuid primary key references public.cases(id) on delete cascade,
  culprit_suspect_id text not null,
  traitor_teammate_id text not null,
  solution text not null,       -- narrated explanation shown at the reveal
  briefs jsonb not null         -- { [teammate_id]: private knowledge + instructions }
);

create table public.games (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id),
  player_id uuid not null default auth.uid(),
  player_name text,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  accused_suspect_id text,
  accused_traitor_id text,
  solved_culprit boolean,
  caught_traitor boolean,
  score int
);

create table public.messages (
  id bigint generated always as identity primary key,
  game_id uuid not null references public.games(id) on delete cascade,
  author text not null,         -- 'player' | 'narrator' | teammate id
  content text not null,
  created_at timestamptz not null default now()
);

create index on public.messages (game_id, id);
create index on public.games (case_id);

alter table public.cases enable row level security;
alter table public.case_secrets enable row level security;
alter table public.games enable row level security;
alter table public.messages enable row level security;

-- cases: public read
create policy "cases are public" on public.cases
  for select to anon, authenticated using (true);

-- case_secrets: no policies on purpose (service role only)

-- games: anyone can read finished games (leaderboard); players read their own
create policy "read own or finished games" on public.games
  for select to anon, authenticated
  using (player_id = (select auth.uid()) or ended_at is not null);

-- messages: only the game's player can read; writes happen in Edge Functions
create policy "read messages of own game" on public.messages
  for select to authenticated
  using (exists (
    select 1 from public.games g
    where g.id = messages.game_id and g.player_id = (select auth.uid())
  ));

-- Leaderboard view (no secrets)
create view public.leaderboard with (security_invoker = true) as
select g.id, g.player_name, g.score, g.solved_culprit, g.caught_traitor,
       extract(epoch from (g.ended_at - g.started_at))::int as seconds,
       c.title as case_title, g.ended_at
from public.games g join public.cases c on c.id = g.case_id
where g.ended_at is not null
order by g.score desc nulls last, seconds asc
limit 50;

grant select on public.leaderboard to anon, authenticated;

-- Realtime: stream new chat messages to the player
alter publication supabase_realtime add table public.messages;
