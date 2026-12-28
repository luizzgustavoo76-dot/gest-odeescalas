-- Build 360: nível "admin da loja" (papel = 'admin_loja').
-- Vê e edita as escalas e os links das contas da MESMA cidade, e lê o perfil delas. Não cria nem muda contas.
-- Ninguém fica com esse nível sozinho: só quem o administrador geral escolher no Painel ADM.
-- o nível novo precisa caber na regra da tabela de perfis
alter table public.perfis drop constraint perfis_papel_check;
alter table public.perfis add constraint perfis_papel_check check (papel = any (array['admin'::text, 'admin_loja'::text, 'usuario'::text]));

create or replace function public.admin_loja_de(d uuid) returns boolean
language sql stable security definer set search_path = 'public' as $$
  select exists (
    select 1 from public.perfis me join public.perfis o on o.id = d
    where me.id = auth.uid() and me.papel = 'admin_loja' and me.cidade is not null and me.cidade = o.cidade);
$$;
revoke all on function public.admin_loja_de(uuid) from public, anon;
grant execute on function public.admin_loja_de(uuid) to authenticated;

create or replace function public.setor_permitido(s text) returns boolean
language sql stable security definer set search_path to 'public' as $function$
  select s = '_config' or coalesce((select p.setor is null or p.setor = s or p.papel in ('admin','admin_loja') from public.perfis p where p.id = auth.uid()), true);
$function$;

alter policy escalas_ler     on public.escalas using ((((dono = (select auth.uid())) and (select setor_permitido(escalas.setor))) or (select sou_admin()) or (select admin_loja_de(escalas.dono))));
alter policy escalas_alterar on public.escalas using ((((dono = (select auth.uid())) and (select setor_permitido(escalas.setor))) or (select sou_admin()) or (select admin_loja_de(escalas.dono))))
  with check ((((dono = (select auth.uid())) and (select setor_permitido(escalas.setor))) or (select sou_admin()) or (select admin_loja_de(escalas.dono))));
alter policy escalas_inserir on public.escalas with check ((((dono = (select auth.uid())) and (select setor_permitido(escalas.setor))) or (select sou_admin()) or (select admin_loja_de(escalas.dono))));
alter policy escalas_apagar  on public.escalas using ((((dono = (select auth.uid())) and (select setor_permitido(escalas.setor))) or (select sou_admin()) or (select admin_loja_de(escalas.dono))));
alter policy links_ler     on public.links_escala using ((((dono = (select auth.uid())) and (select setor_permitido(links_escala.setor))) or (select sou_admin()) or (select admin_loja_de(links_escala.dono))));
alter policy links_alterar on public.links_escala using ((((dono = (select auth.uid())) and (select setor_permitido(links_escala.setor))) or (select sou_admin()) or (select admin_loja_de(links_escala.dono))))
  with check ((((dono = (select auth.uid())) and (select setor_permitido(links_escala.setor))) or (select sou_admin()) or (select admin_loja_de(links_escala.dono))));
alter policy links_inserir on public.links_escala with check ((((dono = (select auth.uid())) and (select setor_permitido(links_escala.setor))) or (select sou_admin()) or (select admin_loja_de(links_escala.dono))));
alter policy links_apagar  on public.links_escala using ((((dono = (select auth.uid())) and (select setor_permitido(links_escala.setor))) or (select sou_admin()) or (select admin_loja_de(links_escala.dono))));
alter policy historico_ler on public.escalas_historico using (((dono = (select auth.uid())) or (select sou_admin()) or (select admin_loja_de(escalas_historico.dono))));
alter policy perfis_ler    on public.perfis using (((id = (select auth.uid())) or (select sou_admin()) or (select admin_loja_de(perfis.id))));
