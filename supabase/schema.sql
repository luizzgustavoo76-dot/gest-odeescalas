-- Bom Dia · Gestão de Escalas — banco de dados no Supabase
-- Este arquivo é a cópia fiel do banco em uso (conferido em 19/12/2026).
-- Cole TODO este arquivo em: Supabase → SQL Editor → New query → Run.
-- Pode rodar de novo sem medo: ele só cria o que falta e atualiza funções e regras (não apaga dados).
-- Modelo: CADA CONTA TEM OS PRÓPRIOS DADOS. O administrador pode abrir e editar os de qualquer conta.

-- 0) Extensões usadas
create extension if not exists pgcrypto with schema extensions;  -- gera o token dos links da equipe
create extension if not exists pg_cron;                          -- backup semanal e limpeza do histórico

-- 1) Perfis: nível de cada conta (admin ou usuario), setor e cidade
create table if not exists public.perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  nome text,
  papel text not null default 'usuario' check (papel in ('admin','usuario')),
  criado_em timestamptz not null default now()
);
-- setor de trabalho (vazio = todos os setores; admin sempre vê tudo)
alter table public.perfis add column if not exists setor text;
alter table public.perfis drop constraint if exists perfis_setor_check;
alter table public.perfis add constraint perfis_setor_check
  check (setor is null or setor in ('frente-caixa','acougue-frios','loja-deposito','padaria','horti-fruit'));
-- cidade em que a pessoa trabalha (define a convenção coletiva); quem valida é a Edge Function admin-usuarios
alter table public.perfis add column if not exists cidade text;

create or replace function public.novo_perfil() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.perfis (id, email) values (new.id, new.email) on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists ao_criar_usuario on auth.users;
create trigger ao_criar_usuario after insert on auth.users for each row execute function public.novo_perfil();
insert into public.perfis (id, email) select id, email from auth.users on conflict (id) do nothing;

-- 2) Escalas: uma linha por conta (dono) e setor, + "_config" (data e regras gerais)
create table if not exists public.escalas (
  dono uuid not null references auth.users(id) on delete cascade,
  setor text not null,
  dados jsonb not null,
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid references auth.users(id) on delete set null,
  primary key (dono, setor)
);
create index if not exists escalas_atualizado_por_idx on public.escalas (atualizado_por);

create or replace function public.carimbo() returns trigger
language plpgsql set search_path = public as $$
begin
  new.atualizado_em := now();
  new.atualizado_por := auth.uid();
  return new;
end $$;
drop trigger if exists carimbar_escala on public.escalas;
create trigger carimbar_escala before insert or update on public.escalas for each row execute function public.carimbo();

-- 3) Funções de apoio para as regras de segurança
create or replace function public.sou_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfis where id = auth.uid() and papel = 'admin');
$$;

create or replace function public.setor_permitido(s text) returns boolean
language sql stable security definer set search_path = public as $$
  select s = '_config' or coalesce((select p.setor is null or p.setor = s or p.papel = 'admin' from public.perfis p where p.id = auth.uid()), true);
$$;

-- nome para mostrar no aviso "Fulano mexeu nesta escala" (só para quem está logado)
create or replace function public.nome_usuario(p_id uuid) returns text
language sql stable security definer set search_path = public as $$
  select case when auth.uid() is null then null else coalesce(nullif(nome,''), split_part(email,'@',1)) end from perfis where id = p_id
$$;

-- 4) Segurança (RLS): cada um só lê/grava o que é seu (e do seu setor); o admin lê/grava tudo
alter table public.perfis  enable row level security;
alter table public.escalas enable row level security;

drop policy if exists perfis_ler on public.perfis;
drop policy if exists perfis_admin on public.perfis;
drop policy if exists perfis_admin_inserir on public.perfis;
drop policy if exists perfis_admin_alterar on public.perfis;
drop policy if exists perfis_admin_apagar on public.perfis;
create policy perfis_ler on public.perfis for select to authenticated using (id = (select auth.uid()) or (select public.sou_admin()));
create policy perfis_admin_inserir on public.perfis for insert to authenticated with check ((select public.sou_admin()));
create policy perfis_admin_alterar on public.perfis for update to authenticated using ((select public.sou_admin())) with check ((select public.sou_admin()));
create policy perfis_admin_apagar on public.perfis for delete to authenticated using ((select public.sou_admin()));

drop policy if exists escalas_ler on public.escalas;
drop policy if exists escalas_inserir on public.escalas;
drop policy if exists escalas_alterar on public.escalas;
drop policy if exists escalas_apagar on public.escalas;
create policy escalas_ler on public.escalas for select to authenticated
  using ((dono = (select auth.uid()) and (select public.setor_permitido(setor))) or (select public.sou_admin()));
create policy escalas_inserir on public.escalas for insert to authenticated
  with check ((dono = (select auth.uid()) and (select public.setor_permitido(setor))) or (select public.sou_admin()));
create policy escalas_alterar on public.escalas for update to authenticated
  using ((dono = (select auth.uid()) and (select public.setor_permitido(setor))) or (select public.sou_admin()))
  with check ((dono = (select auth.uid()) and (select public.setor_permitido(setor))) or (select public.sou_admin()));
create policy escalas_apagar on public.escalas for delete to authenticated
  using ((dono = (select auth.uid()) and (select public.setor_permitido(setor))) or (select public.sou_admin()));

-- 5) Atualização em tempo real entre aparelhos
do $$ begin
  alter publication supabase_realtime add table public.escalas;
exception when duplicate_object then null; end $$;

-- 6) Registro de atividades (aba Atividade do painel ADM)
create table if not exists public.auditoria (
  id bigint generated always as identity primary key,
  quando timestamptz not null default now(),
  ultima_em timestamptz not null default now(),
  ator uuid, ator_email text, acao text not null, alvo text, detalhes jsonb,
  qtd int not null default 1
);
create index if not exists auditoria_quando_idx on public.auditoria (quando desc);
alter table public.auditoria enable row level security;
drop policy if exists auditoria_admin_ler on public.auditoria;
create policy auditoria_admin_ler on public.auditoria for select to authenticated using ((select public.sou_admin()));

create or replace function public.resumo_setor(d jsonb) returns jsonb
language sql immutable set search_path = public as $$
  select jsonb_build_object(
    'colaboradoras', coalesce(jsonb_array_length(d->'weeks'->0->'employees'), 0),
    'semanas', coalesce(jsonb_array_length(d->'weeks'), 0),
    'primeiros', (select coalesce(jsonb_agg(e->>'name'), '[]'::jsonb) from (select e from jsonb_array_elements(coalesce(d->'weeks'->0->'employees','[]'::jsonb)) e limit 3) q)
  );
$$;

create or replace function public.audita_escala() returns trigger
language plpgsql security definer set search_path = public as $$
declare ult record; mail text; dmail text; det jsonb;
begin
  select email into mail from auth.users where id = auth.uid();
  select email into dmail from auth.users where id = new.dono;
  det := public.resumo_setor(new.dados) || jsonb_build_object('dono', new.dono, 'dono_email', dmail);
  select id, ator, ultima_em into ult from public.auditoria
   where acao = 'escala_salva' and alvo = new.setor and detalhes->>'dono' = new.dono::text order by id desc limit 1;
  if found and ult.ator is not distinct from auth.uid() and ult.ultima_em > now() - interval '10 minutes' then
    update public.auditoria set qtd = qtd + 1, ultima_em = now(), detalhes = det where id = ult.id;
  else
    insert into public.auditoria (ator, ator_email, acao, alvo, detalhes) values (auth.uid(), mail, 'escala_salva', new.setor, det);
  end if;
  return new;
end $$;
drop trigger if exists auditar_escala on public.escalas;
create trigger auditar_escala after insert or update on public.escalas for each row execute function public.audita_escala();

-- erros do app (limite: 20 por conta por hora)
create or replace function public.registrar_erro(mensagem text, onde text default null) returns void
language plpgsql security definer set search_path = public as $$
declare mail text; n int;
begin
  if auth.uid() is null then return; end if;
  select count(*) into n from public.auditoria
   where acao = 'erro_app' and ator = auth.uid() and quando > now() - interval '1 hour';
  if n >= 20 then return; end if;
  select email into mail from auth.users where id = auth.uid();
  insert into public.auditoria (ator, ator_email, acao, alvo, detalhes)
  values (auth.uid(), mail, 'erro_app', left(coalesce(onde, ''), 80), jsonb_build_object('mensagem', left(coalesce(mensagem, ''), 500)));
end $$;

-- 7) Histórico de escalas (versões anteriores de cada setor; botão "Histórico de mudanças")
create table if not exists public.escalas_historico (
  id bigint generated always as identity primary key,
  dono uuid references auth.users(id) on delete cascade,
  setor text not null, dados jsonb not null, resumo jsonb,
  versao_em timestamptz, versao_por uuid references auth.users(id) on delete set null,
  salvo_em timestamptz not null default now()
);
create index if not exists escalas_historico_dono_idx on public.escalas_historico (dono, setor, id desc);
create index if not exists escalas_historico_versao_por_idx on public.escalas_historico (versao_por);
alter table public.escalas_historico enable row level security;
drop policy if exists historico_admin_ler on public.escalas_historico;
drop policy if exists historico_ler on public.escalas_historico;
create policy historico_ler on public.escalas_historico for select to authenticated
  using (dono = (select auth.uid()) or (select public.sou_admin()));

-- guarda a versão anterior a cada mudança (no máximo 1 a cada 2 minutos; até 60 por setor)
create or replace function public.guarda_historico() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.dados is distinct from new.dados and new.setor <> '_config' then
    if not exists (select 1 from public.escalas_historico h where h.dono = old.dono and h.setor = old.setor and h.salvo_em > now() - interval '2 minutes') then
      insert into public.escalas_historico (dono, setor, dados, resumo, versao_em, versao_por)
      values (old.dono, old.setor, old.dados, public.resumo_setor(old.dados), old.atualizado_em, old.atualizado_por);
      delete from public.escalas_historico
       where dono = old.dono and setor = old.setor
         and id not in (select id from public.escalas_historico where dono = old.dono and setor = old.setor order by id desc limit 60);
    end if;
  end if;
  return new;
end $$;
drop trigger if exists historico_escala on public.escalas;
create trigger historico_escala before update on public.escalas for each row execute function public.guarda_historico();

-- afina o histórico (roda todo dia pelo pg_cron, item 10):
--   últimos 3 dias: guarda todas as versões;
--   de 3 a 30 dias: guarda só a última versão de cada dia (horário de Brasília);
--   mais de 30 dias: apaga (o backup semanal, item 9, cobre as 8 últimas semanas).
-- Só mexe em versões antigas do histórico; a escala atual (tabela escalas) e as semanas travadas não mudam.
create or replace function public.limpa_historico_antigo() returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  delete from public.escalas_historico h
   where h.salvo_em < now() - interval '3 days'
     and (h.salvo_em < now() - interval '30 days'
          or exists (select 1 from public.escalas_historico o
                      where o.dono is not distinct from h.dono and o.setor = h.setor and o.id > h.id
                        and (o.salvo_em at time zone 'America/Sao_Paulo')::date = (h.salvo_em at time zone 'America/Sao_Paulo')::date));
  get diagnostics n = row_count;
  return n;
end $$;

-- texto legível do que mudou entre duas versões de um setor
create or replace function public.diff_setor(a jsonb, b jsonb) returns text[]
language plpgsql immutable set search_path = public as $$
declare
  out text[] := '{}';
  nw int; k int; wa jsonb; wb jsonb;
  na text[]; nb text[]; x text;
  folg text[]; dom text[]; tur text[]; pst text[];
  ea jsonb; eb jsonb;
  ra jsonb; rb jsonb; aus text[];
begin
  if a is null or b is null then return out; end if;
  na := array(select distinct r->>'name' from jsonb_array_elements(coalesce(a->'_roster','[]')) r);
  nb := array(select distinct r->>'name' from jsonb_array_elements(coalesce(b->'_roster','[]')) r);
  x := array_to_string(array(select unnest(nb) except select unnest(na)), ', ');
  if x <> '' then out := out || ('Entrou no cadastro: ' || x); end if;
  x := array_to_string(array(select unnest(na) except select unnest(nb)), ', ');
  if x <> '' then out := out || ('Saiu do cadastro: ' || x); end if;
  -- férias / atestado / saídas
  aus := array(
    select rb2->>'name' from jsonb_array_elements(coalesce(b->'_roster','[]')) rb2
    join jsonb_array_elements(coalesce(a->'_roster','[]')) ra2 on ra2->>'name' = rb2->>'name'
    where coalesce(ra2->'aus','[]'::jsonb) is distinct from coalesce(rb2->'aus','[]'::jsonb));
  if array_length(aus,1) > 0 then out := out || ('Férias/atestado/saída mudou: ' || array_to_string(aus, ', ')); end if;
  nw := greatest(jsonb_array_length(coalesce(a->'weeks','[]')), jsonb_array_length(coalesce(b->'weeks','[]')));
  for k in 0..nw-1 loop
    wa := a->'weeks'->k; wb := b->'weeks'->k;
    if wa is null or wb is null then continue; end if;
    if (coalesce(wa->'travada','null'::jsonb) = 'null'::jsonb) <> (coalesce(wb->'travada','null'::jsonb) = 'null'::jsonb) then
      out := out || ('Semana ' || (k+1) || ': ' || case when coalesce(wb->'travada','null'::jsonb) = 'null'::jsonb then 'destravada' else 'travada' end);
    end if;
    if coalesce(wa->'shifts','[]') is distinct from coalesce(wb->'shifts','[]') then
      out := out || ('Semana ' || (k+1) || ': horários dos turnos mudaram');
    end if;
    folg := '{}'; dom := '{}'; tur := '{}'; pst := '{}';
    for eb in select * from jsonb_array_elements(coalesce(wb->'employees','[]')) loop
      select e into ea from jsonb_array_elements(coalesce(wa->'employees','[]')) e where e->>'name' = eb->>'name' limit 1;
      if ea is null then continue; end if;
      if (select coalesce(array_agg(v order by v),'{}') from jsonb_array_elements_text(coalesce(ea->'offDays','[]')) v)
         is distinct from (select coalesce(array_agg(v order by v),'{}') from jsonb_array_elements_text(coalesce(eb->'offDays','[]')) v)
        then folg := folg || split_part(eb->>'name',' ',1); end if;
      if coalesce(ea->>'sundayWork','false') <> coalesce(eb->>'sundayWork','false') then dom := dom || split_part(eb->>'name',' ',1); end if;
      if coalesce(ea->>'shift','') <> coalesce(eb->>'shift','') then tur := tur || split_part(eb->>'name',' ',1); end if;
      if coalesce(ea->>'pdv','') <> coalesce(eb->>'pdv','') or coalesce(ea->>'station','') <> coalesce(eb->>'station','') then pst := pst || split_part(eb->>'name',' ',1); end if;
    end loop;
    if array_length(folg,1) > 0 then out := out || ('Semana ' || (k+1) || ': folgas de ' || array_length(folg,1) || ' (' || array_to_string(folg[1:6], ', ') || case when array_length(folg,1) > 6 then '…' else '' end || ')'); end if;
    if array_length(dom,1) > 0 then out := out || ('Semana ' || (k+1) || ': domingo de ' || array_length(dom,1) || ' (' || array_to_string(dom[1:6], ', ') || case when array_length(dom,1) > 6 then '…' else '' end || ')'); end if;
    if array_length(tur,1) > 0 then out := out || ('Semana ' || (k+1) || ': turno de ' || array_length(tur,1) || ' (' || array_to_string(tur[1:6], ', ') || case when array_length(tur,1) > 6 then '…' else '' end || ')'); end if;
    if array_length(pst,1) > 0 then out := out || ('Semana ' || (k+1) || ': posto/PDV de ' || array_length(pst,1) || ' (' || array_to_string(pst[1:6], ', ') || case when array_length(pst,1) > 6 then '…' else '' end || ')'); end if;
  end loop;
  return out;
end $$;

create or replace function public.historico_mudancas(p_dono uuid, p_setor text, p_lim integer default 30)
returns table(id bigint, versao_em timestamptz, mudou_em timestamptz, quem text, mudancas text[])
language plpgsql stable security definer set search_path = public as $$
begin
  if not (p_dono = auth.uid() or sou_admin()) then raise exception 'sem permissão'; end if;
  return query
  with v as (
    select h.id, h.versao_em, h.versao_por, h.dados from escalas_historico h
     where h.dono = p_dono and h.setor = p_setor order by h.id desc limit greatest(1, least(p_lim, 60))
  ), cur as (select e.dados, e.atualizado_em, e.atualizado_por from escalas e where e.dono = p_dono and e.setor = p_setor),
  seq as (
    select v.id, v.versao_em, v.dados,
      lag(v.dados) over (order by v.id desc) as prox_dados,
      lag(v.versao_por) over (order by v.id desc) as prox_por,
      lag(v.versao_em) over (order by v.id desc) as prox_em
    from v
  )
  select s.id, s.versao_em, coalesce(s.prox_em, (select atualizado_em from cur)),
    coalesce(nullif(p.nome,''), split_part(p.email,'@',1), '—'),
    diff_setor(s.dados, coalesce(s.prox_dados, (select dados from cur)))
  from seq s
  left join perfis p on p.id = coalesce(s.prox_por, (select atualizado_por from cur))
  order by s.id desc;
end $$;

-- 8) Link da escala para a equipe (página escala.html, só leitura, sem login)
create table if not exists public.links_escala (
  token text primary key default encode(extensions.gen_random_bytes(12), 'hex'),
  dono uuid not null references auth.users(id) on delete cascade,
  setor text not null,
  dados jsonb,
  atualizado_em timestamptz not null default now(),
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  unique (dono, setor)
);
alter table public.links_escala enable row level security;
drop policy if exists links_ler on public.links_escala;
drop policy if exists links_inserir on public.links_escala;
drop policy if exists links_alterar on public.links_escala;
drop policy if exists links_apagar on public.links_escala;
create policy links_ler on public.links_escala for select to authenticated
  using ((dono = (select auth.uid()) and (select public.setor_permitido(setor))) or (select public.sou_admin()));
create policy links_inserir on public.links_escala for insert to authenticated
  with check ((dono = (select auth.uid()) and (select public.setor_permitido(setor))) or (select public.sou_admin()));
create policy links_alterar on public.links_escala for update to authenticated
  using ((dono = (select auth.uid()) and (select public.setor_permitido(setor))) or (select public.sou_admin()))
  with check ((dono = (select auth.uid()) and (select public.setor_permitido(setor))) or (select public.sou_admin()));
create policy links_apagar on public.links_escala for delete to authenticated
  using ((dono = (select auth.uid()) and (select public.setor_permitido(setor))) or (select public.sou_admin()));

-- quem tem o link (token de 24 letras) lê só aquela escala; sem o token não dá para listar nada
create or replace function public.escala_publica(p_token text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('dados', l.dados, 'atualizado_em', l.atualizado_em)
  from links_escala l where l.token = p_token and length(p_token) >= 16
$$;

-- 9) Backup semanal automático no próprio banco (guarda as 8 últimas semanas; só o admin lê)
create table if not exists public.backups_semanais (
  id bigint generated always as identity primary key,
  criado_em timestamptz not null default now(),
  linhas int not null,
  contas int not null,
  tamanho_kb int not null,
  dados jsonb not null
);
alter table public.backups_semanais enable row level security;
drop policy if exists "admin le backups" on public.backups_semanais;
create policy "admin le backups" on public.backups_semanais for select to authenticated using (public.sou_admin());

create or replace function public.gera_backup_semanal() returns bigint
language plpgsql security definer set search_path = public as $$
declare j jsonb; novo bigint;
begin
  select jsonb_build_object(
    'sistema','bom-dia-gestao-escalas','versao',1,'gerado_em',now(),'origem','backup_semanal_automatico',
    'perfis', coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'email',p.email,'nome',p.nome,'papel',p.papel,'setor',p.setor,'cidade',p.cidade,'criado_em',p.criado_em)) from public.perfis p),'[]'::jsonb),
    'escalas', coalesce((select jsonb_agg(jsonb_build_object('dono',e.dono,'dono_email',p.email,'setor',e.setor,'dados',e.dados,'atualizado_em',e.atualizado_em) order by e.dono,e.setor)
                         from public.escalas e left join public.perfis p on p.id=e.dono),'[]'::jsonb)
  ) into j;
  insert into public.backups_semanais(linhas,contas,tamanho_kb,dados)
  values (jsonb_array_length(j->'escalas'), jsonb_array_length(j->'perfis'), ceil(octet_length(j::text)/1024.0)::int, j)
  returning id into novo;
  -- guarda só as 8 últimas semanas
  delete from public.backups_semanais where id not in (select id from public.backups_semanais order by id desc limit 8);
  return novo;
end $$;

-- 10) Tarefas agendadas (horário UTC: 06:10 = 03:10 em Brasília)
select cron.schedule('limpa-historico-90-dias', '10 6 * * *', 'select public.limpa_historico_antigo()');
select cron.schedule('backup-semanal', '20 6 * * 0', 'select public.gera_backup_semanal()');

-- 11) Endurecimento: cada função só pode ser chamada por quem precisa
revoke execute on function public.novo_perfil() from public, anon, authenticated;
revoke execute on function public.guarda_historico() from public, anon, authenticated;
revoke execute on function public.audita_escala() from public, anon, authenticated;
revoke execute on function public.limpa_historico_antigo() from public, anon, authenticated;
revoke execute on function public.gera_backup_semanal() from public, anon, authenticated;
revoke execute on function public.sou_admin() from public, anon;
grant  execute on function public.sou_admin() to authenticated;
revoke execute on function public.setor_permitido(text) from public, anon;
grant  execute on function public.setor_permitido(text) to authenticated;
revoke execute on function public.nome_usuario(uuid) from public, anon;
grant  execute on function public.nome_usuario(uuid) to authenticated;
revoke execute on function public.registrar_erro(text, text) from public, anon;
grant  execute on function public.registrar_erro(text, text) to authenticated;
revoke execute on function public.historico_mudancas(uuid, text, integer) from public, anon;
grant  execute on function public.historico_mudancas(uuid, text, integer) to authenticated;
revoke execute on function public.escala_publica(text) from public;
grant  execute on function public.escala_publica(text) to anon, authenticated;  -- a página da equipe abre sem login

-- 12) DEPOIS de criar seu usuário em Authentication → Users, rode UMA vez
--     (troque pelo seu e-mail) para virar administrador:
--
--   update public.perfis set papel = 'admin' where email = 'SEU_EMAIL_AQUI';
--
--     (Depois, contas são criadas e gerenciadas pelo botão "Administração" do app.)

-- ===== Build 322: código do relógio no lugar do PIS/CPF =====
-- Build 322: código do relógio no lugar do PIS/CPF.
-- A chave fica no cofre do Supabase (vault), criada aqui com bytes aleatórios; ninguém precisa digitá-la.
-- codigos_ponto devolve, para cada número do relógio, um código embaralhado (HMAC-SHA256) que não dá para desfazer sem a chave.
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'codigo_ponto') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'codigo_ponto', 'Chave para trocar o PIS/CPF do relógio por um código (build 322)');
  end if;
end $$;

create or replace function public.codigos_ponto(p_pis text[])
returns table(pis text, codigo text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare k text;
begin
  if auth.uid() is null then raise exception 'precisa entrar na conta'; end if;
  if coalesce(cardinality(p_pis), 0) > 5000 then raise exception 'lista grande demais'; end if;
  select decrypted_secret into k from vault.decrypted_secrets where name = 'codigo_ponto';
  if k is null then raise exception 'chave do ponto não encontrada'; end if;
  return query
    select x, 'c' || left(encode(extensions.hmac(ltrim(regexp_replace(x, '\D', '', 'g'), '0'), k, 'sha256'), 'hex'), 15)
    from (select distinct unnest(p_pis) as x) u
    where x ~ '^\s*[0-9]{11,14}\s*$';
end $$;

revoke all on function public.codigos_ponto(text[]) from public, anon;
grant execute on function public.codigos_ponto(text[]) to authenticated;
