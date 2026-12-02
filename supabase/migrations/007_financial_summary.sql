begin;
-- Aggregate all RLS-visible payments without loading the ledger into the browser.
create function public.payment_summary(p_month text) returns jsonb language sql stable security invoker set search_path=public as $$
 select jsonb_build_object(
  'all_total',coalesce(sum(amount),0),
  'day_total',coalesce(sum(amount) filter(where (created_at at time zone 'Asia/Gaza')::date=(now() at time zone 'Asia/Gaza')::date),0),
  'month_total',coalesce(sum(amount) filter(where to_char(created_at at time zone 'Asia/Gaza','YYYY-MM')=p_month),0)
 ) from public.payments
$$;
revoke all on function public.payment_summary(text) from public,anon;
grant execute on function public.payment_summary(text) to authenticated;
commit;
