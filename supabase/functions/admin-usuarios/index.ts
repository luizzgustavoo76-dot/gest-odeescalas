// Edge Function: administração de usuários (só administradores).
// Usa a chave de serviço (guardada no servidor do Supabase, nunca no app) para criar/editar/excluir usuários.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const NIVEIS = ["admin", "admin_loja", "usuario", "rh"];
const SETORES = ["frente-caixa", "acougue-frios", "loja-deposito", "padaria", "horti-fruit"];
/* cidade em que a pessoa trabalha (define a convenção coletiva aplicada); vazio = não informada */
const CIDADES = ["araruna", "sao-pedro-do-ivai", "peabiru", "campo-mourao", "engenheiro-beltrao", "terra-boa"];
const cidadeDe = (c: unknown) => (c && CIDADES.includes(String(c)) ? String(c) : null);
const json = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...cors, "Content-Type": "application/json" } });
const falha = (msg: string, status = 400) => json({ erro: msg }, status);

export async function tratar(req: Request, admin: any): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return falha("Método não permitido.", 405);

  // 1) quem está chamando?
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return falha("Faça login.", 401);
  const { data: quem, error: eAuth } = await admin.auth.getUser(token);
  if (eAuth || !quem?.user) return falha("Sessão inválida. Entre novamente.", 401);
  const eu = quem.user.id;
  const { data: meu } = await admin.from("perfis").select("papel,cidade").eq("id", eu).maybeSingle();
  /* build 360: "admin da loja" só lista as contas da própria cidade (para abrir as escalas delas); o resto é do admin geral */
  const lojaSo: string | null = meu?.papel === "admin_loja" && meu.cidade ? String(meu.cidade) : null;
  if (!meu || (meu.papel !== "admin" && !lojaSo)) return falha("Só administradores podem fazer isso.", 403);

  let b: any;
  try { b = await req.json(); } catch { return falha("Pedido inválido."); }
  const acao = String(b.acao || "");
  if (lojaSo && acao !== "listar") return falha("O admin da loja só vê as contas da própria loja. Peça ao administrador geral.", 403);

  const nivelOk = (n: unknown) => NIVEIS.includes(String(n));
  /* setor de trabalho: só vale para "usuario"; vazio = todos os setores */
  const setorDe = (papel: unknown, s: unknown) => (["admin", "admin_loja", "rh"].includes(String(papel)) || !s ? null : String(s));
  const setorOk = (s: unknown) => !s || SETORES.includes(String(s));
  const cidadeOk = (c: unknown) => !c || CIDADES.includes(String(c));
  const totalAdmins = async () => {
    const { count } = await admin.from("perfis").select("id", { count: "exact", head: true }).eq("papel", "admin");
    return count || 0;
  };

  const emailEu: string = quem.user.email || "";
  const log = async (acaoLog: string, alvo: string | null, detalhes: unknown = null) => {
    await admin.from("auditoria").insert({ ator: eu, ator_email: emailEu, acao: acaoLog, alvo, detalhes });
  };
  const emailDe = async (id: string) => {
    const { data } = await admin.from("perfis").select("email").eq("id", id).maybeSingle();
    return data?.email || id;
  };

  if (acao === "auditoria") {
    let q = admin.from("auditoria").select("*").order("id", { ascending: false }).limit(Math.min(Number(b.limite) || 100, 500));
    if (b.filtro && typeof b.filtro === "string") q = q.like("acao", b.filtro + "%");
    const { data, error } = await q;
    if (error) return falha(error.message, 500);
    return json({ eventos: data });
  }

  if (acao === "historico") {
    const setor = String(b.setor || "");
    if (!SETORES.includes(setor)) return falha("Setor inválido.");
    const { data, error } = await admin.from("escalas_historico").select("id,setor,resumo,versao_em,versao_por,salvo_em")
      .eq("dono", String(b.dono || "")).eq("setor", setor).order("id", { ascending: false }).limit(30);
    if (error) return falha(error.message, 500);
    const ids = [...new Set((data || []).map((r: any) => r.versao_por).filter(Boolean))];
    const { data: ps } = ids.length ? await admin.from("perfis").select("id,email,nome").in("id", ids) : { data: [] };
    const nomes = new Map((ps || []).map((p: any) => [p.id, p.nome || p.email]));
    return json({ versoes: (data || []).map((r: any) => ({ ...r, por: nomes.get(r.versao_por) || null })) });
  }

  if (acao === "restaurar") {
    const { data: v } = await admin.from("escalas_historico").select("*").eq("id", Number(b.id)).maybeSingle();
    if (!v) return falha("Versão não encontrada.", 404);
    const { error } = await admin.from("escalas").update({ dados: v.dados }).eq("dono", v.dono).eq("setor", v.setor);
    if (error) return falha(error.message, 500);
    await log("escala_restaurada", v.setor, { versao_em: v.versao_em, resumo: v.resumo, dono: v.dono, dono_email: await emailDe(v.dono) });
    return json({ ok: true });
  }

  if (acao === "lote") {
    const ids: string[] = Array.isArray(b.ids) ? b.ids.map(String) : [];
    if (!ids.length) return falha("Nenhum usuário marcado.");
    const op = String(b.op || "");
    let feitos = 0; const pulados: string[] = [];
    for (const alvoId of ids) {
      const em = await emailDe(alvoId);
      if (op === "papel") {
        if (!nivelOk(b.papel)) return falha("Nível de acesso inválido.");
        if (alvoId === eu && b.papel !== "admin") { pulados.push(em + " (você mesmo)"); continue; }
        const { data: atual } = await admin.from("perfis").select("papel").eq("id", alvoId).maybeSingle();
        if (atual?.papel === "admin" && b.papel !== "admin" && (await totalAdmins()) <= 1) { pulados.push(em + " (único admin)"); continue; }
        await admin.from("perfis").update({ papel: String(b.papel), ...(["admin", "rh"].includes(String(b.papel)) ? { setor: null } : {}) }).eq("id", alvoId);
        await log("usuario_nivel", em, { papel: b.papel });
      } else if (op === "bloquear" || op === "desbloquear") {
        if (op === "bloquear" && alvoId === eu) { pulados.push(em + " (você mesmo)"); continue; }
        const { error } = await admin.auth.admin.updateUserById(alvoId, { ban_duration: op === "bloquear" ? "876000h" : "none" });
        if (error) { pulados.push(em); continue; }
        await log("usuario_" + op, em);
      } else return falha("Operação desconhecida.");
      feitos++;
    }
    return json({ ok: true, feitos, pulados });
  }

  if (acao === "backup") {
    const { data: esc, error } = await admin.from("escalas").select("dono,setor,dados,atualizado_em").order("dono").order("setor");
    if (error) return falha(error.message, 500);
    const { data: perfis } = await admin.from("perfis").select("id,email,nome,papel,setor,cidade,criado_em");
    const mail = new Map((perfis || []).map((p: any) => [p.id, p.email]));
    await log("backup_baixado", null, { linhas: (esc || []).length, contas: (perfis || []).length });
    return json({
      sistema: "bom-dia-gestao-escalas", versao: 1, gerado_em: new Date().toISOString(),
      perfis: perfis || [],
      escalas: (esc || []).map((e: any) => ({ dono: e.dono, dono_email: mail.get(e.dono) || null, setor: e.setor, dados: e.dados, atualizado_em: e.atualizado_em })),
    });
  }

  if (acao === "restaurar_backup") {
    const bk = b.backup;
    if (!bk || bk.sistema !== "bom-dia-gestao-escalas" || !Array.isArray(bk.escalas)) return falha("Este arquivo não é um backup válido do app.");
    const { data: perfis } = await admin.from("perfis").select("id,email");
    const porId = new Set((perfis || []).map((p: any) => p.id));
    const porEmail = new Map((perfis || []).map((p: any) => [String(p.email || "").toLowerCase(), p.id]));
    let restauradas = 0; const semConta = new Set<string>();
    for (const e of bk.escalas) {
      if (!e || typeof e.setor !== "string" || typeof e.dados !== "object" || e.dados === null) continue;
      if (e.setor !== "_config" && !SETORES.includes(e.setor)) continue;
      const dono = porId.has(e.dono) ? e.dono : porEmail.get(String(e.dono_email || "").toLowerCase());
      if (!dono) { semConta.add(String(e.dono_email || e.dono)); continue; }
      const { error } = await admin.from("escalas").upsert({ dono, setor: e.setor, dados: e.dados }, { onConflict: "dono,setor" });
      if (error) return falha(error.message, 500);
      restauradas++;
    }
    await log("backup_restaurado", null, { linhas: restauradas, sem_conta: [...semConta] });
    return json({ ok: true, restauradas, sem_conta: [...semConta] });
  }

  if (acao === "listar") {
    const { data: lista, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
    if (error) return falha(error.message, 500);
    const { data: perfis } = await admin.from("perfis").select("*");
    const mapa = new Map((perfis || []).map((p: any) => [p.id, p]));
    const { data: esc } = await admin.from("escalas").select("dono,setor,atualizado_em").neq("setor", "_config");
    const dados = new Map<string, { n: number; ult: string | null }>();
    for (const e of esc || []) { const d = dados.get(e.dono) || { n: 0, ult: null }; d.n++; if (!d.ult || e.atualizado_em > d.ult) d.ult = e.atualizado_em; dados.set(e.dono, d); }
    const usuarios = lista.users.map((u: any) => {
      const p: any = mapa.get(u.id) || {};
      return {
        id: u.id, email: u.email, nome: p.nome || "", papel: p.papel || "usuario", setor: p.setor || null, cidade: p.cidade || null, setores_salvos: dados.get(u.id)?.n || 0, ultima_edicao: dados.get(u.id)?.ult || null,
        ultimo_login: u.last_sign_in_at || null, criado_em: u.created_at, confirmado: !!u.email_confirmed_at,
        bloqueado: !!(u.banned_until && new Date(u.banned_until) > new Date()),
      };
    }).filter((u: any) => !lojaSo || u.cidade === lojaSo).sort((a: any, b: any) => (a.nome || a.email).localeCompare(b.nome || b.email));
    const { data: ub } = await admin.from("auditoria").select("quando").eq("acao", "backup_baixado").order("id", { ascending: false }).limit(1);
    const { count: erros } = await admin.from("auditoria").select("id", { count: "exact", head: true })
      .eq("acao", "erro_app").gt("quando", new Date(Date.now() - 864e5).toISOString());
    return json({ usuarios, ultimo_backup: ub?.[0]?.quando || null, erros_24h: erros || 0 });
  }

  if (acao === "criar") {
    const email = String(b.email || "").trim().toLowerCase();
    const senha = String(b.senha || "");
    const nome = String(b.nome || "").trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return falha("E-mail inválido.");
    if (senha.length < 6) return falha("A senha precisa ter pelo menos 6 caracteres.");
    if (!nivelOk(b.papel)) return falha("Nível de acesso inválido.");
    if (!setorOk(b.setor)) return falha("Setor inválido.");
    if (!cidadeOk(b.cidade)) return falha("Cidade inválida.");
    const { data, error } = await admin.auth.admin.createUser({
      email, password: senha, email_confirm: true, user_metadata: { nome },
    });
    if (error) return falha(/already|registered|exists/i.test(error.message) ? "Já existe um usuário com esse e-mail." : error.message);
    const { error: eP } = await admin.from("perfis").upsert({
      id: data.user.id, email, nome, papel: String(b.papel), setor: setorDe(b.papel, b.setor), cidade: cidadeDe(b.cidade),
    });
    if (eP) return falha(eP.message, 500);
    await log("usuario_criado", email, { papel: b.papel });
    return json({ ok: true, id: data.user.id });
  }

  const id = String(b.id || "");
  if (!id) return falha("Usuário não informado.");

  if (acao === "atualizar") {
    if (!nivelOk(b.papel)) return falha("Nível de acesso inválido.");
    if (!setorOk(b.setor)) return falha("Setor inválido.");
    if (!cidadeOk(b.cidade)) return falha("Cidade inválida.");
    if (id === eu && b.papel !== "admin" && (await totalAdmins()) <= 1) return falha("Você é o único administrador. Torne outra pessoa administradora antes.");
    /* e-mail (opcional): troca o login no Auth e na tabela de perfis; a senha continua a mesma */
    const emailAntigo = await emailDe(id);
    const emailNovo = b.email === undefined || b.email === null ? "" : String(b.email).trim().toLowerCase();
    const trocaEmail = emailNovo !== "" && emailNovo !== String(emailAntigo).toLowerCase();
    if (trocaEmail) {
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(emailNovo)) return falha("E-mail inválido.");
      const { error: eE } = await admin.auth.admin.updateUserById(id, { email: emailNovo, email_confirm: true });
      if (eE) return falha(/already|registered|exists|duplicate/i.test(eE.message) ? "Já existe um usuário com esse e-mail." : eE.message);
    }
    const { error } = await admin.from("perfis").update({
      nome: String(b.nome || "").trim(), papel: String(b.papel), setor: setorDe(b.papel, b.setor), cidade: cidadeDe(b.cidade),
      ...(trocaEmail ? { email: emailNovo } : {}),
    }).eq("id", id);
    if (error) return falha(error.message, 500);
    await log("usuario_editado", trocaEmail ? emailNovo : emailAntigo, { papel: b.papel, ...(trocaEmail ? { email_antigo: emailAntigo } : {}) });
    return json({ ok: true });
  }

  if (acao === "senha") {
    const senha = String(b.senha || "");
    if (senha.length < 6) return falha("A senha precisa ter pelo menos 6 caracteres.");
    const { error } = await admin.auth.admin.updateUserById(id, { password: senha });
    if (error) return falha(error.message);
    await log("usuario_senha", await emailDe(id));
    return json({ ok: true });
  }

  if (acao === "bloquear" || acao === "desbloquear") {
    if (acao === "bloquear" && id === eu) return falha("Você não pode bloquear a si mesmo.");
    const { error } = await admin.auth.admin.updateUserById(id, { ban_duration: acao === "bloquear" ? "876000h" : "none" });
    if (error) return falha(error.message);
    await log("usuario_" + acao, await emailDe(id));
    return json({ ok: true });
  }

  if (acao === "excluir") {
    if (id === eu) return falha("Você não pode excluir a si mesmo.");
    const { data: alvo } = await admin.from("perfis").select("papel").eq("id", id).maybeSingle();
    if (alvo?.papel === "admin" && (await totalAdmins()) <= 1) return falha("Não dá para excluir o único administrador.");
    const emailAlvo = await emailDe(id);
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) return falha(error.message);
    await log("usuario_excluido", emailAlvo);
    return json({ ok: true });
  }

  return falha("Ação desconhecida.");
}

if (typeof Deno !== "undefined" && (Deno as any).serve) {
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  Deno.serve((req: Request) => tratar(req, admin).catch((e) => falha(String(e?.message || e), 500)));
}
