create table if not exists scans (
  id bigserial primary key,
  network text not null,
  address text not null,
  name text,
  symbol text,
  score integer not null,
  inkproof_launched boolean not null default false,
  verified_source boolean not null default false,
  zero_bundle_flags boolean not null default false,
  wallet_age_days integer,
  payload jsonb not null,
  scanned_at timestamptz not null default now(),
  unique (network, address)
);

create table if not exists launches (
  id bigserial primary key,
  network text not null,
  address text not null,
  creator text not null,
  name text not null,
  symbol text not null,
  description text,
  github_url text,
  website_url text,
  x_handle text,
  manifest_hash text,
  artwork_mime text,
  artwork_bytes bytea,
  created_at timestamptz not null default now(),
  unique (network, address)
);

create index if not exists scans_score_idx on scans (score desc, scanned_at desc);
create index if not exists launches_created_idx on launches (created_at desc);
