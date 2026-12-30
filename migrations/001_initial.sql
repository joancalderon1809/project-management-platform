create table users (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 80),
  email text not null unique check (email = lower(email)),
  password_hash text not null,
  created_at timestamptz not null default now()
);

create table sessions (
  token_hash text primary key,
  user_id uuid not null references users on delete cascade,
  expires_at timestamptz not null
);

create table login_attempts (
  email text not null,
  attempted_at timestamptz not null default now()
);
create index login_attempts_email on login_attempts (email, attempted_at);

create table organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 80),
  created_at timestamptz not null default now()
);

create table memberships (
  org_id uuid not null references organizations on delete cascade,
  user_id uuid not null references users on delete cascade,
  role text not null check (role in ('admin', 'manager', 'member', 'viewer')),
  primary key (org_id, user_id)
);

create table invitations (
  token_hash text primary key,
  org_id uuid not null references organizations on delete cascade,
  email text not null,
  role text not null check (role in ('admin', 'manager', 'member', 'viewer')),
  expires_at timestamptz not null,
  accepted_at timestamptz
);

create table projects (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations on delete cascade,
  code text not null check (code ~ '^[A-Z][A-Z0-9]{1,7}$'),
  name text not null check (length(name) between 1 and 120),
  description text not null default '',
  status text not null default 'active' check (status in ('active', 'paused', 'closed')),
  manager_id uuid references users on delete set null,
  start_date date not null,
  end_date date not null,
  budget numeric(12, 2) not null check (budget >= 0),
  next_task_number integer not null default 1,
  created_at timestamptz not null default now(),
  unique (org_id, code),
  check (end_date >= start_date)
);

create table tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects on delete cascade,
  number integer not null,
  title text not null check (length(title) between 1 and 160),
  description text not null default '',
  status text not null default 'todo' check (status in ('todo', 'doing', 'review', 'done')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  assignee_id uuid references users on delete set null,
  start_date date not null,
  due_date date not null,
  planned_cost numeric(12, 2) not null default 0 check (planned_cost >= 0),
  progress integer not null default 0 check (progress between 0 and 100),
  position double precision not null default 0,
  completed_at timestamptz,
  version integer not null default 1,
  unique (project_id, number),
  check (due_date >= start_date)
);
create index tasks_assignee on tasks (assignee_id) where status <> 'done';

create table task_dependencies (
  task_id uuid not null references tasks on delete cascade,
  depends_on_id uuid not null references tasks on delete cascade,
  primary key (task_id, depends_on_id),
  check (task_id <> depends_on_id)
);

create table comments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references tasks on delete cascade,
  user_id uuid references users on delete set null,
  body text not null check (length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index comments_task on comments (task_id, created_at);

create table expenses (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects on delete cascade,
  description text not null check (length(description) between 1 and 160),
  category text not null check (category in ('people', 'software', 'hardware', 'services', 'other')),
  amount numeric(12, 2) not null check (amount > 0),
  spent_on date not null,
  created_by uuid references users on delete set null
);
create index expenses_project on expenses (project_id, spent_on);

create table risks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects on delete cascade,
  title text not null check (length(title) between 1 and 160),
  probability integer not null check (probability between 1 and 5),
  impact integer not null check (impact between 1 and 5),
  response text not null default '',
  owner_id uuid references users on delete set null,
  status text not null default 'open' check (status in ('open', 'closed'))
);
create index risks_project on risks (project_id);

create table activity (
  id bigint generated always as identity primary key,
  org_id uuid not null references organizations on delete cascade,
  project_id uuid references projects on delete cascade,
  user_id uuid references users on delete set null,
  action text not null,
  detail text not null default '',
  created_at timestamptz not null default now()
);
create index activity_org on activity (org_id, id desc);
create index activity_project on activity (project_id, id desc);
