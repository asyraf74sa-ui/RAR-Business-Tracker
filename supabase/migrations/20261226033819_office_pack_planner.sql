-- Include the active MR set recipes alongside their inventory balances.
-- The planner uses the same owner-scoped snapshot as the rest of the office.
create or replace function public.office_read_brief(p_stamp text default '')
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
        'setFamilies', coalesce((select jsonb_agg(f order by id) from (
          select id, name, table_item_id, chair_item_id, chairs_per_set, active
          from public.mr_set_families, args where user_id = uid and active
        ) f), '[]'::jsonb),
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
