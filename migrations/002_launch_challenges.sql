create table if not exists launch_challenges (
  nonce text primary key,
  network text not null,
  address text not null,
  issued_at bigint not null,
  expires_at timestamptz not null,
  used_at timestamptz
);

create index if not exists launch_challenges_expiry_idx on launch_challenges (expires_at);
