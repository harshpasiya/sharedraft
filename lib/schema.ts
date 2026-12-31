/** Open to everyone, without a password, so the app can be tried quickly. */
export const DEMO_USERS = [
  { id: "asha", name: "Asha Rao", email: "asha@sharedraft.test" },
  { id: "ben", name: "Ben Carter", email: "ben@sharedraft.test" },
  { id: "chen", name: "Chen Li", email: "chen@sharedraft.test" },
] as const;

export const isDemo = (userId: string) => DEMO_USERS.some((u) => u.id === userId);

/** Safe to run more than once. The lock stops two cold starts from creating tables at the same time. */
export const SETUP_SQL = `
begin;
select pg_advisory_xact_lock(727001);
create table if not exists users (
  id text primary key,
  name text not null,
  email text not null unique
);
create table if not exists documents (
  id uuid primary key default gen_random_uuid(),
  owner_id text not null references users(id),
  title text not null,
  content jsonb not null,
  version integer not null default 1,
  updated_by text not null references users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists documents_owner_idx on documents(owner_id);
create table if not exists shares (
  document_id uuid not null references documents(id) on delete cascade,
  user_id text not null references users(id),
  role text not null check (role in ('viewer', 'editor')),
  created_at timestamptz not null default now(),
  primary key (document_id, user_id)
);
create index if not exists shares_user_idx on shares(user_id);
-- Demo people have no password, so the password form can never open them.
alter table users add column if not exists password_hash text;
alter table documents add column if not exists link_token text unique;
alter table documents add column if not exists link_role text check (link_role in ('viewer', 'editor'));
create table if not exists login_failures (key text not null, at timestamptz not null default now());
create index if not exists login_failures_idx on login_failures(key, at);
insert into users (id, name, email) values
  ${DEMO_USERS.map((u) => `('${u.id}', '${u.name}', '${u.email}')`).join(",\n  ")}
on conflict (id) do nothing;
commit;
`;
