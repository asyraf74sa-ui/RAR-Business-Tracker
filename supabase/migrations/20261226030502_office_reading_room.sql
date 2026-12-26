-- The collection is commissioned for one person. Manuscripts are provisioned
-- independently from trusted owner-side tooling and never bundled in Vite, the
-- repo, the Office chat context, or the periodic tracker feed.
create table public.mr_rar_office_books (
  user_id uuid not null references auth.users(id) on delete cascade,
  slug text not null check (slug ~ '^[a-z][a-z0-9_-]{0,24}$'),
  edition int not null default 1 check (edition > 0),
  book jsonb not null check (jsonb_typeof(book)='object' and octet_length(book::text)<=262144),
  primary key(user_id,slug)
);
alter table public.mr_rar_office_books enable row level security;
revoke all on table public.mr_rar_office_books from public,anon,authenticated;
grant select on table public.mr_rar_office_books to authenticated;
create policy "Read my own books" on public.mr_rar_office_books
  for select to authenticated using ((select auth.uid())=user_id);
