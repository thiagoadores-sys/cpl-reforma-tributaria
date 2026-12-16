-- Funções security definer: nenhum acesso para visitante (anon) nem para PUBLIC.
-- As funções auxiliares do RLS continuam liberadas para usuários logados, porque as políticas precisam delas.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.is_member(uuid) from public, anon;
revoke execute on function public.is_org_admin(uuid) from public, anon;
revoke execute on function public.org_has_tier(uuid, public.plan_tier) from public, anon;
revoke execute on function public.can_add_company(uuid) from public, anon;
grant execute on function public.is_member(uuid) to authenticated;
grant execute on function public.is_org_admin(uuid) to authenticated;
grant execute on function public.org_has_tier(uuid, public.plan_tier) to authenticated;
grant execute on function public.can_add_company(uuid) to authenticated;
