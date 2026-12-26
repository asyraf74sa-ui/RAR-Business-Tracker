-- Private, device-independent state for the office game. No permissions or data
-- on existing tracker tables are changed. Each avatar, note, experiment and
-- achievement has its own slot, so edits on other devices don't replace the file.
create table public.mr_rar_office_entries (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  slot text not null check (slot ~ '^[a-z][a-z0-9_-]{0,20}:[a-zA-Z0-9_-]{1,64}$'),
  value jsonb not null check (jsonb_typeof(value) = 'object' and octet_length(value::text) <= 16384),
  primary key (user_id,slot)
);
alter table public.mr_rar_office_entries enable row level security;
revoke all on table public.mr_rar_office_entries from public,anon,authenticated;
grant select,insert,update on table public.mr_rar_office_entries to authenticated;
create policy "Read own office" on public.mr_rar_office_entries
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Save own office" on public.mr_rar_office_entries
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Edit own office" on public.mr_rar_office_entries
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- One MVCC snapshot per check, not seven requests with different timestamps.
-- SECURITY INVOKER keeps each table's RLS in effect. No notes, buyer references,
-- account information, or free-text transaction details are returned.
create function public.office_read_brief(p_stamp text default '')
returns jsonb language sql stable security invoker set search_path = ''
as $$
  with args as (
    select (select auth.uid()) as uid, now() - interval '60 days' as since
  ), r as (
    select id, platform, sold_at, net_credit, currency, platform_fee, inventory_applied
    from public.rar_sales, args where user_id = uid and sold_at >= since and sold_at <= now()
  ), m as (
    select id, platform, sold_at, net_credit, currency, platform_fee, inventory_applied
    from public.mr_sales, args where user_id = uid and sold_at >= since and sold_at <= now()
  ), payload as materialized (
    select jsonb_build_object(
      'items', coalesce((select jsonb_agg(i order by id) from (
        select id, name, kind, stock, active from public.rar_items, args
        where user_id = uid and active
      ) i), '[]'::jsonb),
      'sales', coalesce((select jsonb_agg(r order by id) from r), '[]'::jsonb),
      'saleItems', coalesce((select jsonb_agg(i order by id) from (
        select id, sale_id, item_id, quantity from public.rar_sale_items, args
        where user_id = uid and sale_id in (select id from r)
      ) i), '[]'::jsonb),
      'mr', jsonb_build_object(
        'items', coalesce((select jsonb_agg(i order by id) from (
          select id, name, category, current_quantity, low_stock_threshold, is_archived
          from public.mr_items, args where user_id = uid and not is_archived
        ) i), '[]'::jsonb),
        'sales', coalesce((select jsonb_agg(m order by id) from m), '[]'::jsonb),
        'saleItems', coalesce((select jsonb_agg(i order by id) from (
          select id, sale_id, item_id, quantity from public.mr_sale_items, args
          where user_id = uid and sale_id in (select id from m)
        ) i), '[]'::jsonb)
      ),
      'businessExpenses', coalesce((select jsonb_agg(e order by id) from (
        select id, workspace, currency, amount, incurred_at from public.business_expenses, args
        where user_id = uid and incurred_at >= since and incurred_at <= now() and voided_at is null
      ) e), '[]'::jsonb),
      'entries', coalesce((select jsonb_object_agg(slot,value) from public.mr_rar_office_entries, args
        where user_id = uid), '{}'::jsonb)
    ) as body
  ), packed as (
    select body, md5(body::text) as stamp from payload
  )
  select jsonb_build_object(
    'checkedAt', now(), 'stamp', stamp,
    'data', case when p_stamp is distinct from stamp then body else null end
  ) from packed where (select uid from args) is not null;
$$;
revoke all on function public.office_read_brief(text) from public,anon,authenticated;
grant execute on function public.office_read_brief(text) to authenticated;
