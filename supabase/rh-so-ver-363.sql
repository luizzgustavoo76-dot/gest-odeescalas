-- Build 363: nível "RH, só visualização" (papel = 'rh').
-- Lê as escalas (o ponto fica dentro delas) e o cadastro das contas de todas as lojas. Não grava nada: nem escala, nem link, nem na própria conta.
-- Ninguém fica com esse nível sozinho: só quem o administrador geral escolher no Painel ADM. Quem já existe não muda.
alter table public.perfis drop constraint perfis_papel_check;
alter table public.perfis add constraint perfis_papel_check check (papel = any (array['admin'::text, 'admin_loja'::text, 'usuario'::text, 'rh'::text]));

create or replace function public.sou_rh() returns boolean
language sql stable security definer set search_path = 'public' as $$
  select exists (select 1 from public.perfis where id = auth.uid() and papel = 'rh');
$$;
revoke all on function public.sou_rh() from public, anon;
grant execute on function public.sou_rh() to authenticated;

-- leitura: regras novas, somadas às que já existem
create policy escalas_rh_ler on public.escalas for select to authenticated using ((select public.sou_rh()));
create policy perfis_rh_ler  on public.perfis  for select to authenticated using ((select public.sou_rh()));

-- gravação: "restrictive" vale por cima de todas as outras regras. O RH nunca passa.
create policy escalas_rh_nao_insere on public.escalas as restrictive for insert to authenticated with check (not (select public.sou_rh()));
create policy escalas_rh_nao_altera on public.escalas as restrictive for update to authenticated using (not (select public.sou_rh())) with check (not (select public.sou_rh()));
create policy escalas_rh_nao_apaga  on public.escalas as restrictive for delete to authenticated using (not (select public.sou_rh()));
create policy links_rh_nao_insere on public.links_escala as restrictive for insert to authenticated with check (not (select public.sou_rh()));
create policy links_rh_nao_altera on public.links_escala as restrictive for update to authenticated using (not (select public.sou_rh())) with check (not (select public.sou_rh()));
create policy links_rh_nao_apaga  on public.links_escala as restrictive for delete to authenticated using (not (select public.sou_rh()));
