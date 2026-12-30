-- Build 363: nível "RH, só visualização" (papel = 'rh').
-- O RH lê as escalas (o ponto fica dentro delas) e as contas de todas as lojas. Não grava nada, nem na própria conta.
-- Nenhuma escala muda. Pode rodar de novo. No fim ele se testa sozinho: se algo falhar, nada fica aplicado.
begin;
alter table public.perfis drop constraint if exists perfis_papel_check;
alter table public.perfis add constraint perfis_papel_check check (papel in ('admin','admin_loja','usuario','rh'));

create or replace function public.sou_rh() returns boolean
language sql stable security definer set search_path = 'public' as $$
  select exists (select 1 from public.perfis where id = auth.uid() and papel = 'rh');
$$;
revoke all on function public.sou_rh() from public, anon;
grant execute on function public.sou_rh() to authenticated;

drop policy if exists escalas_rh_ler on public.escalas;
drop policy if exists perfis_rh_ler on public.perfis;
create policy escalas_rh_ler on public.escalas for select to authenticated using ((select public.sou_rh()));
create policy perfis_rh_ler on public.perfis for select to authenticated using ((select public.sou_rh()));

-- "restrictive" vale por cima das outras regras: o RH nunca grava
do $$
declare t text;
begin
  foreach t in array array['escalas','links_escala'] loop
    execute format('drop policy if exists rh_nao_insere on public.%I', t);
    execute format('drop policy if exists rh_nao_altera on public.%I', t);
    execute format('drop policy if exists rh_nao_apaga on public.%I', t);
    execute format('create policy rh_nao_insere on public.%I as restrictive for insert to authenticated with check (not (select public.sou_rh()))', t);
    execute format('create policy rh_nao_altera on public.%I as restrictive for update to authenticated using (not (select public.sou_rh())) with check (not (select public.sou_rh()))', t);
    execute format('create policy rh_nao_apaga on public.%I as restrictive for delete to authenticated using (not (select public.sou_rh()))', t);
  end loop;
end $$;

-- teste: a conta Demo vira RH só dentro deste bloco, tenta mudar tudo, e o bloco inteiro é desfeito
do $$
declare u uuid; lojas int; total int; mudou int := 0; n int; entrou boolean := false;
begin
  select id into u from public.perfis where nome = 'Demo Escalas';
  if u is null then raise exception 'conta Demo nao encontrada'; end if;
  select count(distinct dono) into total from public.escalas;
  begin
    update public.perfis set papel = 'rh' where id = u;
    perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select count(distinct dono) into lojas from public.escalas;
    begin update public.escalas set setor = setor; get diagnostics n = row_count; mudou := mudou + n;
    exception when insufficient_privilege then null; end;
    begin delete from public.escalas; get diagnostics n = row_count; mudou := mudou + n;
    exception when insufficient_privilege then null; end;
    begin delete from public.links_escala; get diagnostics n = row_count; mudou := mudou + n;
    exception when insufficient_privilege then null; end;
    begin update public.perfis set papel = 'admin'; get diagnostics n = row_count; mudou := mudou + n;
    exception when insufficient_privilege then null; end;
    begin
      insert into public.escalas (dono, setor, dados) values (u, 'teste-rh', '{}');
      entrou := true;
    exception when insufficient_privilege then null;
    end;
    raise exception using errcode = 'RH363';
  exception when sqlstate 'RH363' then null;
  end;
  if lojas is distinct from total or mudou > 0 or entrou then
    raise exception 'TESTE DO RH FALHOU, nada foi aplicado: leu % de %, mudou %, inseriu %', lojas, total, mudou, entrou;
  end if;
end $$;
commit;
select 'Pronto: RH liberado so para visualizar' as resultado;
