-- KleioVault Demo Schema
-- À exécuter dans Supabase SQL Editor

create extension if not exists vector;
create extension if not exists pgcrypto;

create table if not exists organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique not null,
  created_at timestamptz not null default now()
);

create table if not exists documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  title text not null,
  source_type text not null default 'text',
  created_at timestamptz not null default now()
);

create table if not exists chunks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  document_id uuid not null references documents(id) on delete cascade,
  content text not null,
  embedding vector(1536) not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists conversations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  visitor_id text,
  created_at timestamptz not null default now()
);

create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references conversations(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists chunks_organization_id_idx on chunks(organization_id);
create index if not exists documents_organization_id_idx on documents(organization_id);

-- Pour une petite démo, cet index n'est pas obligatoire.
-- Pour plus de volume, il accélère les recherches vectorielles.
create index if not exists chunks_embedding_hnsw_idx
on chunks
using hnsw (embedding vector_cosine_ops);

create or replace function match_chunks(
  query_embedding vector(1536),
  match_count int,
  org_id uuid
)
returns table (
  id uuid,
  document_id uuid,
  content text,
  similarity float
)
language sql
stable
as $$
  select
    chunks.id,
    chunks.document_id,
    chunks.content,
    1 - (chunks.embedding <=> query_embedding) as similarity
  from chunks
  where chunks.organization_id = org_id
  order by chunks.embedding <=> query_embedding
  limit match_count;
$$;

-- Organisation de démonstration
insert into organizations (id, name, slug)
values ('00000000-0000-0000-0000-000000000001', 'CoachingJD Demo', 'coachingjd-demo')
on conflict (id) do nothing;

-- Sécurité : active RLS même si la démo utilise une clé service côté serveur.
alter table organizations enable row level security;
alter table documents enable row level security;
alter table chunks enable row level security;
alter table conversations enable row level security;
alter table messages enable row level security;
