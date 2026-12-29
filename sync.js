/* ===== Login + dados 100% na nuvem (Supabase) =====
   - A escala é editada só na nuvem: tudo vem e vai para o Supabase.
   - No aparelho ficam as preferências visuais, o login e (build 296) uma CÓPIA SÓ DE CONSULTA da última versão da nuvem
     da própria conta, para abrir sem internet. Ela é apagada ao sair da conta.
   - Sem conexão o app abre só para consulta: qualquer alteração é desfeita na hora e nada é salvo.
   - Antes de salvar, confere a versão: se outra pessoa alterou o setor, recarrega a versão nova em vez de sobrescrever. */
(function(){
  const BUILD='build '+((document.querySelector('meta[name=build]')||{}).content||'?');
  const cfg=window.SUPABASE_CONFIG||{};
  try{document.getElementById('buildTag').textContent=BUILD}catch(e){}
  const $=id=>document.getElementById(id);
  /* usuário com setor definido só enxerga e salva esse setor (o banco também bloqueia os outros) */
  const setorFixo=()=>perfil&&perfil.papel!=='admin'&&perfil.setor&&me&&alvo===me.id&&state.sectors[perfil.setor]?perfil.setor:null;
  const SETORES=()=>{const f=setorFixo();return f?[f]:Object.keys(state.sectors)};
  const travaSetor=()=>{if(typeof window.travaSetor==='function')window.travaSetor(setorFixo())};
  const nomeSetor=s=>(typeof SECTORS!=='undefined'&&SECTORS[s])||(s==='_config'?'configurações gerais':s);
  const hora=()=>new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
  let ultStatus=null;
  const status=(t,cls)=>{ultStatus=[t,cls];const e=$('statusText');if(e){e.textContent=t;e.dataset.sync=cls||''}};
  const warn=m=>{try{toast(m)}catch(e){console.warn(m)}};

  /* ---------- telas de bloqueio: login / carregando / erro ---------- */
  const ov=document.createElement('div');ov.id='loginOverlay';ov.hidden=false;
  ov.innerHTML=`
   <form id="loginForm" class="login-card" autocomplete="on" hidden><img src="logo-web.png" alt="Bom Dia" class="login-logo"><h2>Gestão de Escalas</h2><p>Entre com seu e-mail e senha.</p><label>E-mail<input id="loginEmail" type="email" required autocomplete="username"></label><label>Senha<input id="loginPass" type="password" required autocomplete="current-password"></label><label class="lembrar"><input id="loginLembrar" type="checkbox"> Lembrar meu e-mail neste aparelho</label><p id="loginErr" class="login-err" hidden></p><button class="button" type="submit" id="loginBtn">Entrar</button><button class="link-btn" type="button" id="loginReset">Esqueci minha senha</button></form>
   <form id="passForm" class="login-card" hidden><img src="logo-web.png" alt="Bom Dia" class="login-logo"><h2 id="passTitle">Nova senha</h2><p id="passDesc"></p><label>Nova senha (mín. 6 caracteres)<input id="passNova" type="password" required minlength="6" autocomplete="new-password"></label><label>Repita a nova senha<input id="passRep" type="password" required minlength="6" autocomplete="new-password"></label><p id="passErr" class="login-err" hidden></p><button class="button" type="submit" id="passBtn">Salvar nova senha</button><button class="link-btn" type="button" id="passCancel">Cancelar</button></form>
   <div id="loadCard" class="login-card"><img src="logo-web.png" alt="Bom Dia" class="login-logo"><h2>Carregando…</h2><p id="loadMsg">Buscando as escalas na nuvem.</p></div>
   <div id="errCard" class="login-card" hidden><img src="logo-web.png" alt="Bom Dia" class="login-logo"><h2 id="errTitle">Sem conexão</h2><p id="errMsg"></p><button class="button" type="button" id="errRetry">Tentar de novo</button><button class="link-btn" type="button" id="errOut">Sair</button></div>`;
  document.body.appendChild(ov);document.body.classList.add('need-login');
  let retryFn=()=>location.reload();
  let recuperando=/type=recovery/.test(location.hash);
  const linkRuim=/error_code=|error_description=/.test(location.hash);
  const painel=(n,msg)=>{ // 'login' | 'load' | 'err' | null (libera o app)
    $('loginForm').hidden=n!=='login';$('passForm').hidden=n!=='senha';$('loadCard').hidden=n!=='load';$('errCard').hidden=n!=='err';
    ov.hidden=!n;document.body.classList.toggle('need-login',!!n);
    if(n==='load'&&msg)$('loadMsg').textContent=msg;
  };
  const erro=(titulo,msg,retry)=>{$('errTitle').textContent=titulo;$('errMsg').textContent=msg;retryFn=retry||(()=>location.reload());painel('err')};
  $('errRetry').addEventListener('click',()=>retryFn());
  const loginErr=m=>{const e=$('loginErr');e.textContent=m||'';e.hidden=!m};
  const avisaInat=()=>{try{if(saindoInat)return;if(sessionStorage.getItem('escalas-saiu-inativo')){sessionStorage.removeItem('escalas-saiu-inativo');loginErr('Você foi desconectado por inatividade. Suas alterações foram salvas. Entre de novo para continuar.')}}catch(e){}};

  if(!cfg.url||!cfg.anonKey){erro('Nuvem não configurada','Preencha a URL e a chave em supabase-config.js. Sem a nuvem o app não abre.');$('errOut').hidden=true;return}
  if(!window.supabase||!window.supabase.createClient){erro('Sem conexão','Não foi possível carregar o serviço da nuvem. Verifique a internet e tente de novo.');$('errOut').hidden=true;return}
  const sb=window.supabase.createClient(cfg.url,cfg.anonKey,{auth:{persistSession:true,autoRefreshToken:true}});

  const ver={};              // versão (atualizado_em) de cada setor, como está na nuvem
  const synced={};           // JSON de cada setor, como está na nuvem
  const sent=[];
  /* build 258: o banco (jsonb) devolve as chaves em outra ordem, então o "eco" do que eu salvei nunca era reconhecido pelo texto.
     canon() compara com as chaves em ordem; voando guarda o que está sendo salvo agora (o eco pode chegar antes da resposta). */
  const canon=o=>JSON.stringify(o,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.keys(v).sort().reduce((a,x)=>(a[x]=v[x],a),{}):v);
  const voando={};
  let offline=false,blank=false,me=null,alvo=null,alvoNome='',perfil=null,timer=null,pushing=false,again=false,applying=false,channel=null,pronto=false,uiOk=false;
  window.nomeDaConta=()=>(perfil&&perfil.nome)||''; /* build 339: quem imprimiu, no aviso "mudou depois de impressa" */
  const ehAdmin=()=>!!perfil&&perfil.papel==='admin';
  /* build 360: admin da loja abre as contas da própria cidade (o banco só deixa ver essas) */
  /* build 363: RH só vê: nada do que acontece na tela vai para a nuvem, e o banco também recusa */
  const ehRh=()=>!!perfil&&perfil.papel==='rh';
  const veOutras=()=>ehRh()||(!!perfil&&(perfil.papel==='admin'||(perfil.papel==='admin_loja'&&!!perfil.cidade)));
  window.souAdmin=ehAdmin;
  /* build 323: o banco troca o PIS/CPF do relógio por um código (a chave fica no cofre do banco). Devolve {número: código} ou null. */
  window.codigosPonto=async lista=>{if(!me||!lista||!lista.length)return null;try{const {data,error}=await sb.rpc('codigos_ponto',{p_pis:lista});if(error||!Array.isArray(data))return null;const o={};data.forEach(r=>{if(r&&r.pis&&/^c[0-9a-f]{15}$/.test(r.codigo||''))o[r.pis]=r.codigo});return Object.keys(o).length?o:null}catch(e){return null}};
  // cada conta tem os próprios dados; o administrador pode abrir e editar os de qualquer conta

  const traduz=m=>/invalid login/i.test(m)?'E-mail ou senha incorretos.':/email not confirmed/i.test(m)?'E-mail ainda não confirmado.':/rate limit|too many/i.test(m)?'Muitas tentativas. Aguarde um pouco.':'Não foi possível entrar: '+m;
  /* lembrar o e-mail neste aparelho (só o e-mail; a senha fica por conta do navegador) */
  try{const em=localStorage.getItem('escalas-email-salvo');if(em){$('loginEmail').value=em;$('loginLembrar').checked=true}}catch(e){}
  const lembraEmail=()=>{try{const em=$('loginEmail').value.trim();if($('loginLembrar').checked&&em)localStorage.setItem('escalas-email-salvo',em);else localStorage.removeItem('escalas-email-salvo')}catch(e){}};
  $('loginLembrar').addEventListener('change',lembraEmail);
  $('loginForm').addEventListener('submit',async ev=>{
    ev.preventDefault();loginErr('');lembraEmail();const b=$('loginBtn');b.disabled=true;b.textContent='Entrando…';
    try{localStorage.setItem('escalas-ultimo-uso',String(Date.now()))}catch(e){}
    const {error}=await sb.auth.signInWithPassword({email:$('loginEmail').value.trim(),password:$('loginPass').value});
    b.disabled=false;b.textContent='Entrar';if(error)loginErr(traduz(error.message));
  });
  $('loginReset').addEventListener('click',async()=>{
    const em=$('loginEmail').value.trim();if(!em){loginErr('Digite seu e-mail e clique de novo.');return}
    const {error}=await sb.auth.resetPasswordForEmail(em,{redirectTo:location.href.split('#')[0]});
    loginErr(error?traduz(error.message):'Se esse e-mail tiver conta, enviamos um link para redefinir a senha. Confira também a caixa de spam.');
  });

  /* ---------- trocar senha / recuperar senha ---------- */
  const passErr=m=>{const e=$('passErr');e.textContent=m||'';e.hidden=!m};
  function mostraSenha(recup){
    $('passTitle').textContent=recup?'Defina sua nova senha':'Trocar senha';
    $('passDesc').textContent=recup?'Você entrou pelo link do e-mail. Escolha uma senha nova para continuar.':'Escolha uma nova senha para a sua conta.';
    $('passCancel').hidden=!!recup;$('passNova').value='';$('passRep').value='';passErr('');painel('senha');
  }
  $('passCancel').addEventListener('click',()=>painel(null));
  $('passForm').addEventListener('submit',async ev=>{
    ev.preventDefault();passErr('');
    const a=$('passNova').value,b2=$('passRep').value;
    if(a.length<6){passErr('A senha precisa ter pelo menos 6 caracteres.');return}
    if(a!==b2){passErr('As duas senhas não são iguais.');return}
    const btn=$('passBtn');btn.disabled=true;btn.textContent='Salvando…';
    const {error}=await sb.auth.updateUser({password:a});
    btn.disabled=false;btn.textContent='Salvar nova senha';
    if(error){passErr(/same|different/i.test(error.message)?'Escolha uma senha diferente da atual.':/weak|pwned|leak|compromis/i.test(error.message)?'Essa senha é fraca ou já vazou na internet. Escolha outra.':'Não foi possível trocar: '+error.message);return}
    if(recuperando){recuperando=false;try{history.replaceState(null,'',location.pathname)}catch(e){}location.reload();return}
    painel(null);warn('Senha alterada com sucesso.');
  });

  /* ---------- barra do usuário ---------- */
  const bar=document.createElement('div');bar.id='userBar';bar.hidden=true;
  bar.innerHTML='<button type="button" class="user-chip" id="userMenuBtn" aria-haspopup="true" aria-expanded="false" title="Menu da conta"><span class="user-av" id="userAv" aria-hidden="true"></span><span class="user-txt"><span id="userWho"></span></span><span class="user-car" aria-hidden="true">▾</span></button><div id="userMenu" role="menu" hidden><div class="user-head" id="userMenuWho"></div><button type="button" class="user-item" id="adminBtn" role="menuitem" hidden>🛠 Painel ADM</button><button type="button" class="user-item" id="histBtn" role="menuitem">🕘 Histórico de alterações</button><button type="button" class="user-item" id="linkEqBtn" role="menuitem">📱 Link da escala para a equipe</button><button type="button" class="user-item" id="bkMeuBtn" role="menuitem">💾 Baixar backup da minha conta</button><button type="button" class="user-item" id="pwBtn" role="menuitem">🔑 Trocar senha</button><button type="button" class="user-item sair" id="logoutBtn" role="menuitem">Sair</button></div>';
  const tb=document.querySelector('.top-actions');
  if(tb){const g=document.createElement('span');g.className='top-undo';g.innerHTML='<button type="button" class="button outline undo-main" id="undoBtn" title="Desfazer a última alteração (Ctrl+Z)" disabled>↶ Desfazer</button><button type="button" class="button outline undo-mais" id="undoMais" aria-haspopup="true" aria-expanded="false" title="Ver o que dá para desfazer">▾</button><div class="undo-menu" id="undoMenu" role="menu" hidden><div class="undo-tit">Desfazer</div><div class="undo-lista" id="undoLista"></div><button type="button" class="undo-item" id="redoBtn" role="menuitem" disabled>↷ Refazer o que foi desfeito <small>Ctrl+Y</small></button></div>';tb.insertBefore(g,tb.firstChild);
    /* build 307: um botão de desfazer só; o "Desfazer em lote" vai para a lista */
    const ut=document.getElementById('undoTopBtn');if(ut){ut.classList.remove('button','outline');ut.classList.add('undo-item');ut.setAttribute('role','menuitem');g.querySelector('#undoMenu').insertBefore(ut,g.querySelector('#redoBtn'))}}
  {const fecha=()=>{const m=document.getElementById('userMenu'),bt=document.getElementById('userMenuBtn');if(m){m.hidden=true}if(bt)bt.setAttribute('aria-expanded','false')};
   document.addEventListener('click',ev=>{const bt=ev.target.closest&&ev.target.closest('#userMenuBtn'),m=document.getElementById('userMenu');
     if(bt){const abre=m.hidden;fecha();if(abre){m.hidden=false;bt.setAttribute('aria-expanded','true')}return}
     if(ev.target.closest&&ev.target.closest('#userMenu .user-item'))fecha();else if(!(ev.target.closest&&ev.target.closest('#userMenu')))fecha()},true);
   document.addEventListener('keydown',ev=>{if(ev.key==='Escape')fecha()})}
  const top=document.getElementById('topUser')||document.querySelector('.top-actions');(top||document.body).appendChild(bar);
  // Sair: encerra a sessão, apaga o login guardado no aparelho e recarrega a página (funciona mesmo com sessão antiga/inválida)
  const sair=async()=>{
    /* build 344: tocar em Sair logo depois de mudar algo perdia a mudança (ela só é salva 0,8 s depois) */
    if(me&&pronto){
      try{await salvaAgora()}catch(e){}
      if(pronto&&pendentes().length&&!(await askConfirm('As últimas alterações ainda não foram salvas'+(falhasRede?', porque está sem internet':'')+'.\n\nSair agora perde essas alterações. Sair mesmo assim?')))return;
    }
    clearTimeout(timer);timer=null;pronto=false;
    try{await Promise.race([sb.auth.signOut({scope:'local'}),new Promise(r=>setTimeout(r,2500))])}catch(e){}
    try{Object.keys(localStorage).filter(k=>/^sb-/.test(k)||k.indexOf('supabase')>=0).forEach(k=>localStorage.removeItem(k))}catch(e){}
    try{Object.keys(sessionStorage).filter(k=>/^sb-/.test(k)).forEach(k=>sessionStorage.removeItem(k))}catch(e){}
    location.reload();
  };
  /* ---------- saída automática por inatividade: 15 min (administrador) e 30 min (usuário), com aviso 1 min antes ---------- */
  const CH_USO='escalas-ultimo-uso';
  const inatCfg=()=>Object.assign({admin:15*60e3,usuario:30*60e3,aviso:60e3},window.INATIVIDADE_MS||{});
  const inatLimite=()=>(perfil&&perfil.papel==='admin'?inatCfg().admin:inatCfg().usuario);
  const lsUso=()=>{try{return +localStorage.getItem(CH_USO)||0}catch(e){return 0}};
  let ultimoUso=Date.now(),inatBox=null,saindoInat=false;
  const tiraAvisoInat=()=>{if(inatBox){inatBox.remove();inatBox=null}};
  const marcaUso=()=>{
    if(!me||saindoInat)return;const n=Date.now();
    if(n-ultimoUso<1000&&!inatBox)return;
    ultimoUso=n;try{localStorage.setItem(CH_USO,String(n))}catch(e){}
    tiraAvisoInat();
  };
  ['pointerdown','click','keydown','wheel','touchstart','scroll'].forEach(ev=>window.addEventListener(ev,marcaUso,{capture:true,passive:true}));
  async function sairPorInatividade(){
    if(saindoInat)return;saindoInat=true;tiraAvisoInat();
    try{await salvaAgora()}catch(e){} // salva o que estiver pendente antes de sair
    if(naoSalvo()){saindoInat=false;return} // sem internet: sair agora perderia as alterações; sai quando conseguir salvar
    try{sessionStorage.setItem('escalas-saiu-inativo','1')}catch(e){}
    sair();
  }
  setInterval(()=>{
    if(!me||!pronto||saindoInat)return;
    const parado=Date.now()-Math.max(ultimoUso,lsUso()),lim=inatLimite(),falta=lim-parado;
    if(falta<=0){sairPorInatividade();return}
    if(falta<=inatCfg().aviso){
      if(!inatBox){inatBox=document.createElement('div');inatBox.id='inatAviso';inatBox.className='inat-aviso';inatBox.setAttribute('role','alertdialog');
        inatBox.innerHTML='<div class="inat-box"><b>Você ainda está aí?</b><p>Por segurança, você será desconectado por inatividade em <span id="inatSeg"></span> segundos. Suas alterações serão salvas antes.</p><button type="button" class="button" id="inatFica">Continuar conectado</button></div>';
        document.body.appendChild(inatBox)}
      const s=inatBox.querySelector('#inatSeg');if(s)s.textContent=String(Math.max(1,Math.ceil(falta/1000)));
    }else tiraAvisoInat(); // outra aba foi usada: some o aviso
  },window.INATIVIDADE_MS?200:5000);
  $('logoutBtn').addEventListener('click',sair);$('errOut').addEventListener('click',sair);
  $('pwBtn').addEventListener('click',()=>mostraSenha(false));
  /* build 229: qualquer gerente baixa o backup da própria conta (arquivo vai para a pasta Downloads do computador/celular) */
  $('bkMeuBtn').addEventListener('click',()=>{try{window.exportBackup((perfil&&perfil.nome)||(me&&me.email)||'')}catch(e){status('Não consegui gerar o backup: '+e.message,'err')}});
  $('undoBtn').addEventListener('click',()=>desfazer());$('redoBtn').addEventListener('click',()=>{fechaUndo();refazer()});
  {const ut=$('undoTopBtn');if(ut)ut.addEventListener('click',()=>fechaUndo())}
  $('undoMais').addEventListener('click',ev=>{ev.stopPropagation();const m=$('undoMenu');if(m.hidden){montaUndo();m.hidden=false;$('undoMais').setAttribute('aria-expanded','true')}else fechaUndo()});
  $('undoLista').addEventListener('click',ev=>{const b=ev.target.closest('[data-undo-n]');if(!b)return;const n=+b.dataset.undoN;fechaUndo();for(let i=0;i<=n;i++)if(!desfazer())break});
  document.addEventListener('click',ev=>{const m=$('undoMenu');if(m&&!m.hidden&&!ev.target.closest('#undoMenu,#undoMais'))fechaUndo()});
  document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&$('undoMenu')&&!$('undoMenu').hidden)fechaUndo()});
  $('histBtn').addEventListener('click',()=>abreHistorico());
  $('linkEqBtn').addEventListener('click',()=>{try{$('userMenu').hidden=true}catch(e){}if(typeof window.abreLinkEscala==='function')window.abreLinkEscala()});
  $('adminBtn').addEventListener('click',()=>{if(window.abrirAdmin)window.abrirAdmin({sb,eu:me,abrirComo:trocarAlvo,alvo:()=>alvo,papel:perfil&&perfil.papel})});

  /* ---------- erros do app ---------- */
  // os erros também vão para a aba Atividade do administrador (função registrar_erro, no máx. 20 por hora por conta)
  let errosEnviados=0;
  function registraErro(msg,onde){
    try{if(!me||errosEnviados>=10||!msg)return;errosEnviados++;
      sb.rpc('registrar_erro',{mensagem:String(msg).slice(0,500),onde:String(onde||'').slice(0,80)+' · '+BUILD}).then(()=>{},()=>{})}catch(e){}
  }
  window.addEventListener('error',e=>{status('Erro no app: '+e.message,'err');registraErro(e.message+(e.filename?' ('+String(e.filename).split('/').pop()+':'+e.lineno+')':ondeErro(e.error&&e.error.stack)),'erro na tela')});
  /* onde o erro aconteceu (arquivo:linha), tirado da pilha: sem isso o painel só mostrava a mensagem */
  const ondeErro=st=>{try{const l=String(st||'').split('\n').map(x=>x.match(/([a-z-]+\.js)(?:\?v=\d+)?:(\d+)/i)).find(Boolean);return l?' ('+l[1]+':'+l[2]+')':''}catch(x){return''}};
  window.addEventListener('unhandledrejection',e=>{const m=(e.reason&&e.reason.message)||e.reason;status('Erro: '+m,'err');registraErro(String(m)+ondeErro(e.reason&&e.reason.stack),'erro na tela')});

  /* ---------- dados <-> nuvem ---------- */
  const carga=k=>({...state.sectors[k],_roster:(state.roster&&state.roster[k])||[]});
  const cfgDados=()=>({baseMonday:state.baseMonday,settings:state.settings});
  function aplicar(linhas){
    applying=true;
    try{
      state.roster=state.roster||{};
      for(const l of linhas){
        ver[l.setor]=l.atualizado_em;
        if(l.setor==='_config'){
          if(l.dados.baseMonday)state.baseMonday=l.dados.baseMonday;
          if(l.dados.settings)state.settings={...state.settings,...l.dados.settings};
        }else if(state.sectors[l.setor]!==undefined){
          const d={...l.dados},rs=d._roster;delete d._roster;
          state.sectors[l.setor]=d;
          if(Array.isArray(rs)&&rs.length)state.roster[l.setor]=rs;
          else{const em=(d.weeks&&d.weeks[0]&&d.weeks[0].employees)||[];state.roster[l.setor]=em.map(e=>({name:e.name,restricted:!!e.restricted,station:e.station}))}
        }
      }
      try{normalize()}catch(e){console.warn(e)}
      for(const l of linhas){
        if(l.setor==='_config')synced._config=JSON.stringify(cfgDados());
        else if(state.sectors[l.setor]!==undefined)synced[l.setor]=JSON.stringify(carga(l.setor));
      }
      try{render()}catch(e){console.warn(e);status('Erro ao mostrar os dados da nuvem: '+e.message,'err')}
    }finally{applying=false}
    zeraDesfazer();guardaOffline();if(ehRh())rhBase=rhRetrato();
  }
  /* build 363: RH. Se algo da escala mudar na tela, volta na hora ao que está na nuvem. Trocar de ciclo pelas setas é só para ver.
     O que o app calcula sozinho ao abrir o ponto e o relatório não conta como mudança. */
  let rhBase=null,rhVolta=null;
  const rhRetrato=()=>JSON.stringify([state.baseMonday,Object.keys(state.sectors).map(k=>(state.sectors[k].weeks||[]).map(w=>[w.shifts,(w.employees||[]).map(e=>[e.name,e.shift,e.offDays,!!e.sundayWork,e.station,e.pdv])])),Object.keys(state.roster||{}).map(k=>(state.roster[k]||[]).map(r=>r&&[r.name,r.aus]))]);
  const rhNuvem=()=>Object.keys(synced).filter(k=>typeof synced[k]==='string').map(k=>({setor:k,dados:JSON.parse(synced[k]),atualizado_em:ver[k]}));
  const rhCicloDaNuvem=()=>{try{return JSON.parse(synced._config).baseMonday===state.baseMonday}catch(e){return true}};
  function rhConfere(){
    if(applying||!pronto||rhBase===null||rhVolta)return;
    const agora=rhRetrato();if(agora===rhBase)return;
    if(JSON.parse(agora)[0]!==JSON.parse(rhBase)[0]){rhBase=agora;return}
    rhVolta=setTimeout(()=>{rhVolta=null;if(!pronto||!ehRh())return;aplicar(rhNuvem());warn('Este acesso é só para visualizar. Nada foi alterado.')},0);
  }
  /* a loja salvou enquanto o RH olhava: mostra a versão nova; se ele está vendo outro ciclo, não tira a tela dele */
  let rhNovo=null;
  function rhAtualiza(){
    clearTimeout(rhNovo);
    rhNovo=setTimeout(()=>{if(!me||!pronto||!ehRh())return;
      if(!rhCicloDaNuvem()){status('A loja mudou a escala agora. Escolha a loja de novo para ver.','busy');return}
      carregar(false)},1200);
  }
  /* lojas que o RH pode abrir: a conta mexida por último em cada cidade; as outras contas da cidade ficam separadas */
  let rhLojas=[];
  async function rhBuscaLojas(){
    const [p,e]=await Promise.all([sb.from('perfis').select('id,nome,email,cidade,papel'),sb.from('escalas').select('dono,setor,atualizado_em')]);
    if(p.error||e.error)throw p.error||e.error;
    const ult={};(e.data||[]).forEach(l=>{if(l.setor!=='_config'&&String(l.atualizado_em)>(ult[l.dono]||''))ult[l.dono]=String(l.atualizado_em)});
    const cid=x=>{const c=window.cidadeInfo&&window.cidadeInfo(x.cidade);return c?c.nome:''};
    const l=(p.data||[]).filter(x=>x.papel!=='rh'&&cid(x)&&ult[x.id]).sort((a,b)=>cid(a).localeCompare(cid(b),'pt-BR')||(ult[a.id]<ult[b.id]?1:-1));
    const vista={};
    rhLojas=l.map(x=>{const antiga=!!vista[x.cidade];vista[x.cidade]=1;const d=new Date(ult[x.id]);
      return{id:x.id,antiga,nome:cid(x)+(antiga?' · '+(x.nome||x.email)+(isNaN(d)?'':' (mudou em '+d.toLocaleDateString('pt-BR')+')'):'')}});
    return rhLojas;
  }
  function pendentes(){
    if(ehRh())return[];
    const out=[];
    for(const k of SETORES()){const c=carga(k),j=JSON.stringify(c);if(j!==synced[k])out.push({setor:k,dados:c,j})}
    /* build 336: conta nova grava as configurações junto com o primeiro setor. Sem essa linha, ao reabrir, a conta parecia antiga (semana de segunda a domingo) e as folgas e os domingos eram limpos */
    {const c=cfgDados(),cj=JSON.stringify(c);if(cj!==synced._config||(out.length&&ver._config===undefined))out.push({setor:'_config',dados:c,j:cj})}
    return out;
  }
  const rls=e=>e&&/row-level security|permission/i.test(e.message||'');
  async function gravar(it){
    const v=ver[it.setor];
    if(v===undefined){
      const {data,error}=await sb.from('escalas').insert({dono:alvo,setor:it.setor,dados:it.dados}).select();
      if(error){if(error.code==='23505')return'conflito';if(rls(error))return'negado';throw error}
      ver[it.setor]=data[0].atualizado_em;return'ok';
    }
    const {data,error}=await sb.from('escalas').update({dados:it.dados}).eq('dono',alvo).eq('setor',it.setor).eq('atualizado_em',v).select();
    if(error){if(rls(error))return'negado';throw error}
    if(!data||!data.length)return'conflito';
    ver[it.setor]=data[0].atualizado_em;return'ok';
  }
  /* build 344: a internet que cai por um instante não perde mais o que foi mudado. Antes a tela travava e mandava carregar a
     versão da nuvem, jogando fora as últimas alterações. Agora elas ficam na tela e o app tenta salvar de novo sozinho. */
  let falhasRede=0;
  const semRede=e=>navigator.onLine===false||/failed to fetch|networkerror|network request|load failed|fetch failed|connection|conex/i.test(String((e&&e.message)||e||''));
  /* salva o que falta e espera terminar, também quando já havia um salvamento em andamento */
  async function salvaAgora(){
    const fim=Date.now()+10000;
    while(pushing&&Date.now()<fim)await new Promise(r=>setTimeout(r,100));
    if(pronto&&(timer||pendentes().length)){clearTimeout(timer);timer=null;await enviar()}
  }
  const naoSalvo=()=>falhasRede>0&&pronto&&pendentes().length>0;
  function esperaRede(){
    falhasRede++;clearTimeout(timer);timer=setTimeout(enviar,Math.min(30000,3000*2**(falhasRede-1)));
    let b=document.getElementById('semRedeAviso');
    if(!b){b=document.createElement('div');b.id='semRedeAviso';b.className='outros-aviso';b.setAttribute('role','alert');const m=document.querySelector('main');(m||document.body).insertBefore(b,(m||document.body).firstChild)}
    b.textContent='📴 Sem internet: o que você mudou está nesta tela, mas ainda não foi salvo. Não feche o app. Ele tenta salvar de novo sozinho.';b.hidden=false;
    status('Sem internet · tentando salvar de novo…','err');
  }
  function redeVoltou(){
    if(!falhasRede)return;falhasRede=0;
    const b=document.getElementById('semRedeAviso');if(b)b.hidden=true;
    try{toast('A internet voltou e suas alterações foram salvas.',true)}catch(e){}
  }
  /* depois de ficar sem internet ou com o app em segundo plano, o que outra pessoa salvou nesse tempo não chegava pela atualização
     na hora: confere a versão de cada setor e carrega só os que mudaram. Com alteração ainda por salvar, não mexe. */
  let conferindo=false,sumiu=0;
  async function confereNuvem(){
    if(ehRh()&&!rhCicloDaNuvem())return;
    const livre=()=>me&&pronto&&!offline&&!timer&&!pushing&&!pendentes().length;
    if(conferindo||!livre())return;conferindo=true;
    try{
      const dono=alvo,{data,error}=await sb.from('escalas').select('setor,atualizado_em').eq('dono',dono);
      if(error)return;
      const mud=(data||[]).filter(l=>l.atualizado_em!==ver[l.setor]&&(l.setor==='_config'||state.sectors[l.setor]!==undefined)).map(l=>l.setor);
      if(!mud.length)return;
      if(ehRh()){rhAtualiza();return}
      const r=await sb.from('escalas').select('*').eq('dono',dono).in('setor',mud);
      if(r.error||alvo!==dono||!livre())return;
      const novas=(r.data||[]).filter(l=>{const igual=canon(l.dados)===canon(l.setor==='_config'?cfgDados():carga(l.setor));if(igual)ver[l.setor]=l.atualizado_em;return!igual});
      if(!novas.length)return;
      aplicar(novas);travaSetor();status('Atualizado com o que foi salvo em outro aparelho · '+hora(),'ok');
    }catch(e){}finally{conferindo=false}
  }
  window.addEventListener('online',()=>{if(falhasRede&&me&&pronto){clearTimeout(timer);timer=null;enviar()}else setTimeout(confereNuvem,1000)});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)sumiu=Date.now();else if(sumiu&&Date.now()-sumiu>30000)confereNuvem()});
  async function enviar(){
    timer=null; /* o temporizador já disparou: sem isso ele ficava "ligado" para sempre e travava o botão de nova versão */
    if(!me||!pronto)return;
    if(pushing){again=true;return}
    pushing=true;
    try{
      const lista=pendentes();if(!lista.length){redeVoltou();status('Sincronizado com a nuvem · '+hora(),'ok');return}
      status('Salvando na nuvem…','busy');
      const negado=[],conflito=[];
      for(const it of lista){
        const cj=canon(it.dados);voando[it.setor]=cj;sent.push(cj);if(sent.length>30)sent.shift();
        let r;try{r=await gravar(it)}finally{delete voando[it.setor]}
        if(r==='ok'){synced[it.setor]=it.j;if(it.setor==='_config')Object.keys(links).forEach(linkAtualiza);else linkAtualiza(it.setor)}
        else if(r==='conflito')conflito.push(it.setor);else negado.push(it.setor);
      }
      /* build 258: "conflito" que é só a minha própria gravação anterior (versão local desatualizada): acerta a versão e salva de novo, sem perder nada */
      if(conflito.length){
        const {data:srv,error:e2}=await sb.from('escalas').select('*').eq('dono',alvo).in('setor',conflito);
        if(e2)throw e2;
        (srv||[]).forEach(l=>{if(sent.includes(canon(l.dados))){ver[l.setor]=l.atualizado_em;conflito.splice(conflito.indexOf(l.setor),1);again=true}});
      }
      if(negado.length||conflito.length){
        if(conflito.length)warn('Outra pessoa alterou '+conflito.map(nomeSetor).join(', ')+' antes de você salvar. Carreguei a versão mais recente: refaça sua alteração.');
        else warn('Você não tem permissão para editar: '+negado.map(nomeSetor).join(', ')+'. Recarreguei a versão da nuvem.');
        const {data,error}=await sb.from('escalas').select('*').eq('dono',alvo).in('setor',conflito.concat(negado));
        if(error)throw error;
        aplicar(data);travaSetor();
      }
      redeVoltou();status('Sincronizado com a nuvem · '+hora(),'ok');mostraNova();guardaOffline();
    }catch(e){
      if(semRede(e)&&me&&pronto){esperaRede();return}
      console.warn(e);pronto=false;registraErro((e&&e.message)||e,'ao salvar na nuvem');
      erro('Conexão perdida','Não foi possível salvar na nuvem. As últimas alterações não foram salvas. Reconecte e carregue de novo a versão da nuvem.',()=>carregar(true));
    }finally{pushing=false;if(again){again=false;agendar()}}
  }
  let ondeAntes=null;
  function agendar(){if(ehRh()){rhConfere();return}if(offline&&!applying){desfazOffline();return}if(!me||!pronto||applying)return;clearTimeout(timer);
    /* build 342: só trocar de semana ou de setor não é alteração: não assusta com "Alterações pendentes" (o envio confere do mesmo jeito) */
    const onde=state.selectedSector+'|'+state.selectedWeek,soOlhou=ondeAntes!==null&&onde!==ondeAntes&&!timer;ondeAntes=onde;
    if(soOlhou&&ultStatus)status(...ultStatus);else status('Alterações pendentes…','busy');timer=setTimeout(enviar,800)}
  /* atualização automática: confere se saiu versão nova e recarrega sozinho */
  const meuBuild=(document.querySelector('meta[name=build]')||{}).content;
  let verificando=false,novaVersao=null;
  function mostraNovaVersao(){
    let b=document.getElementById('novaVersao');
    if(!b){b=document.createElement('button');b.id='novaVersao';b.type='button';b.className='nova-versao';b.textContent='Nova versão! Atualizar?';
      b.addEventListener('click',async()=>{
        b.disabled=true;b.textContent='Salvando…';
        try{
          if(pronto&&(timer||pendentes().length)){clearTimeout(timer);timer=null;await enviar()} // salva o que estiver pendente antes de recarregar
          if(pronto&&pendentes().length){b.disabled=false;b.textContent='Nova versão! Atualizar?';warn('Não consegui salvar suas alterações agora. Confira a conexão e tente de novo.');return}
        }catch(e){}
        b.textContent='Atualizando…';location.replace(novaVersao||location.href);
      });document.body.appendChild(b)}
    b.hidden=false;
  }
  async function checaVersao(){
    if(verificando||!meuBuild)return;verificando=true;
    try{
      const u=location.href.split('#')[0].split('?')[0];
      const r=await fetch(u+'?_='+Date.now(),{cache:'no-store'});if(!r.ok)return;
      const m=(await r.text()).match(/<meta name="build" content="([^"]+)"/);
      if(!m||m[1]===meuBuild)return;
      novaVersao=u+'?v='+m[1];mostraNovaVersao();
      /* aba esquecida aberta: se está parada há mais de 30 s e sem nada por salvar, atualiza sozinha para a versão nova */
      if(me&&pronto&&!timer&&!pendentes().length&&Date.now()-Math.max(ultimoUso,lsUso())>30000)location.replace(novaVersao);
    }catch(e){}finally{verificando=false}
  }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)checaVersao()});
  setInterval(checaVersao,60000);setTimeout(checaVersao,4000);
  window.addEventListener('beforeunload',e=>{if(pronto&&(timer||pendentes().length)){e.preventDefault();e.returnValue=''}});

  /* ---------- preferências visuais (único uso do aparelho além do login) ---------- */
  const UIK='bom-dia-ui';
  const diaHoje=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
  const guardaUi=()=>{if(!uiOk)return;try{localStorage.setItem(UIK,JSON.stringify({sector:state.selectedSector,week:state.selectedWeek,dia:diaHoje()}))}catch(e){}};
  const restauraUi=()=>{try{const u=JSON.parse(localStorage.getItem(UIK)||'null');if(u&&state.sectors[u.sector]){state.selectedSector=u.sector;state.selectedWeek=Math.min(3,Math.max(0,+u.week||0))}
    /* primeira abertura do dia: vai para a semana de hoje; no mesmo dia, volta para a semana em que estava */
    if((!navigator.webdriver||window.TESTA_SEMANA_HOJE)&&(!u||u.dia!==diaHoje())){const n=Math.floor((new Date(diaHoje()+'T12:00:00')-new Date(state.baseMonday+'T12:00:00'))/6048e5);if(n>=0&&n<=3)state.selectedWeek=n}}catch(e){}uiOk=true};

  const mainEl=document.querySelector('main');

  /* ---------- buscar da nuvem ---------- */
  async function carregar(primeira){
    painel('load','Buscando as escalas na nuvem.');
    const {data,error}=await sb.from('escalas').select('*').eq('dono',alvo);
    if(error){pronto=false;
      {const snap=primeira!==false&&me&&alvo===me.id?leOffline(me.id):null;if(snap){abreOffline(snap);return false}}
      erro('Sem conexão','Não foi possível buscar as escalas na nuvem. Verifique a internet e tente de novo.',()=>carregar(primeira));return false}
    clearTimeout(timer);timer=null;falhasRede=0;{const b=document.getElementById('semRedeAviso');if(b)b.hidden=true}
    try{if(typeof window.defineCidade==='function'){if(perfil&&alvo===me.id)window.defineCidade(perfil.cidade);else{const {data:pc}=await sb.from('perfis').select('cidade').eq('id',alvo).maybeSingle();window.defineCidade(pc&&pc.cidade)}}}catch(e){}
    for(const k of Object.keys(ver))delete ver[k];
    for(const k of Object.keys(synced))delete synced[k];
    // começa de uma escala em branco para não misturar dados de outra conta
    const sel0=state.selectedSector,sem0=state.selectedWeek;
    state=newState();if(sel0&&state.sectors[sel0]){state.selectedSector=sel0;state.selectedWeek=sem0}
    blank=data.length===0;
    if(blank){ // conta nova: escala em branco (1 colaboradora por semana), nada é salvo até a pessoa mexer
      for(const k of SETORES())state.sectors[k].weeks.forEach(w=>{w.activeCount=1;w.employees=w.employees.slice(0,1);w.rotation=rotation(1,w.shifts.length)});
    }
    aplicar(data);travaSetor();
    // semana de domingo a sábado: conta nova já nasce assim; conta antiga recomeça a escala (nomes e postos ficam)
    try{if(blank){state.settings=state.settings||{};state.settings.semanaDom=true}else if(migraSemanaDomingo())setTimeout(()=>warn('A semana agora vai de domingo a sábado. Domingos e folgas foram limpos: escolha os domingos da Semana 1 e use "Sugerir folgas" ou "Gerar". A versão anterior está em Histórico.'),1200)}catch(e){console.warn(e)}
    if(primeira!==false||!uiOk)restauraUi();
    try{normalize();render()}catch(e){console.warn(e)}
    pronto=true;window.dadosProntos=true;carregaLinks();try{window.dispatchEvent(new Event('dados-prontos'))}catch(e){}
    // setores que ainda não existem na nuvem são criados (só por quem pode editar)
    if(blank){for(const k of SETORES())synced[k]=JSON.stringify(carga(k));synced._config=JSON.stringify(cfgDados())}
    else for(const k of SETORES().concat('_config'))if(!data.some(l=>l.setor===k))synced[k]=undefined;
    mostraNova();
    painel(null);
    await enviar();
    status('Sincronizado com a nuvem · '+hora(),'ok');guardaOffline();
    return true;
  }
  function tempoReal(){
    if(channel)sb.removeChannel(channel);
    channel=sb.channel('escalas-tempo-real').on('postgres_changes',{event:'*',schema:'public',table:'escalas'},p=>{
      const l=p.new;if(!l||!l.setor||!pronto||l.dono!==alvo)return;
      if(l.setor!=='_config'&&state.sectors[l.setor]===undefined)return;
      if(ehRh()){if(l.atualizado_em!==ver[l.setor])rhAtualiza();return}
      const c=canon(l.dados);
      if(l.atualizado_em===ver[l.setor]||voando[l.setor]===c||sent.includes(c))return; // eco do que eu mesmo salvei (mesmo chegando antes da resposta)
      const local=l.setor==='_config'?cfgDados():carga(l.setor);
      if(canon(local)===c){ver[l.setor]=l.atualizado_em;synced[l.setor]=JSON.stringify(local);return} // igual ao que já tenho
      const meu=JSON.stringify(local)!==synced[l.setor];
      const antesJ=JSON.stringify(local);
      aplicar([l]);
      status('Atualizado por outra pessoa · '+hora(),'ok');
      if(l.setor!=='_config')avisoOutro(l,JSON.parse(antesJ),meu);
      else if(meu)warn('Outra pessoa alterou '+nomeSetor(l.setor)+'. Suas alterações pendentes nesse setor foram substituídas pela versão mais nova.');
    }).subscribe();
  }
  /* build 289: quem mexeu, o que mudou e botão para desfazer a mudança da outra pessoa */
  function diffSetor(a,b){
    const out=[],nm=x=>String(x||'').split(' ')[0],lst=v=>v.length>6?v.slice(0,6).join(', ')+'…':v.join(', ');
    const ra=(a._roster||[]).map(r=>r.name),rb=(b._roster||[]).map(r=>r.name);
    const ent=rb.filter(n=>!ra.includes(n)),sai=ra.filter(n=>!rb.includes(n));
    if(ent.length)out.push('Entrou no cadastro: '+lst(ent));if(sai.length)out.push('Saiu do cadastro: '+lst(sai));
    const aus=(b._roster||[]).filter(r=>{const o=(a._roster||[]).find(x=>x.name===r.name);return o&&JSON.stringify(o.aus||[])!==JSON.stringify(r.aus||[])}).map(r=>nm(r.name));
    if(aus.length)out.push('Férias/atestado/saída: '+lst(aus));
    (b.weeks||[]).forEach((wb,k)=>{const wa=(a.weeks||[])[k];if(!wa)return;const S='Semana '+(k+1)+': ';
      if(!!wa.travada!==!!wb.travada)out.push(S+(wb.travada?'travada':'destravada'));
      if(JSON.stringify(wa.shifts)!==JSON.stringify(wb.shifts))out.push(S+'horários dos turnos');
      const f=[],d=[],t=[],p=[];
      (wb.employees||[]).forEach(e=>{const o=(wa.employees||[]).find(x=>x.name===e.name);if(!o)return;
        if([...(o.offDays||[])].sort().join()!==[...(e.offDays||[])].sort().join())f.push(nm(e.name));
        if(!!o.sundayWork!==!!e.sundayWork)d.push(nm(e.name));
        if(o.shift!==e.shift)t.push(nm(e.name));
        if(o.pdv!==e.pdv||o.station!==e.station)p.push(nm(e.name))});
      if(f.length)out.push(S+'folgas de '+lst(f));if(d.length)out.push(S+'domingo de '+lst(d));if(t.length)out.push(S+'turno de '+lst(t));if(p.length)out.push(S+'posto/PDV de '+lst(p))});
    return out;
  }
  window.__diffSetor=diffSetor;
  async function avisoOutro(l,antes,meuPendente){
    const muds=diffSetor(antes,l.dados);
    if(!muds.length&&!meuPendente)return;
    let quem='Outra pessoa';
    if(l.atualizado_por&&me&&l.atualizado_por===me.id)quem='Você (em outro aparelho ou aba)';
    else if(l.atualizado_por){try{const r=await sb.rpc('nome_usuario',{p_id:l.atualizado_por});if(r&&r.data)quem=r.data}catch(e){}}
    let b=document.getElementById('outroMexeu');
    if(!b){b=document.createElement('div');b.id='outroMexeu';b.className='outro-mexeu';b.setAttribute('role','alert');const m=document.querySelector('main');(m||document.body).insertBefore(b,(m||document.body).firstChild)}
    const hh=new Date();const hr=String(hh.getHours()).padStart(2,'0')+':'+String(hh.getMinutes()).padStart(2,'0');
    b.innerHTML='<div><b>🔔 '+escH(quem)+' alterou '+escH(nomeSetor(l.setor))+' às '+hr+'.</b>'+(muds.length?'<ul>'+muds.slice(0,8).map(t=>'<li>'+escH(t)+'</li>').join('')+(muds.length>8?'<li>…</li>':'')+'</ul>':'')+(meuPendente?'<p>⚠️ Você tinha alterações ainda não salvas nesse setor: elas foram substituídas pela versão dele(a). "Desfazer" volta a sua versão.</p>':'')+'</div><div class="om-bt"><button type="button" class="button outline" id="omDesfaz">Desfazer a mudança</button><button type="button" class="button" id="omOk">OK</button></div>';
    b.hidden=false;
    b.querySelector('#omOk').onclick=()=>{b.hidden=true};
    b.querySelector('#omDesfaz').onclick=async()=>{
      const ok=await askConfirm('Voltar '+nomeSetor(l.setor)+' para como estava antes da alteração de '+quem+'?\n\nA versão dele(a) fica guardada no Histórico.');
      if(!ok)return;
      const d={...antes},rs=d._roster;delete d._roster;
      state.sectors[l.setor]=d;state.roster=state.roster||{};if(Array.isArray(rs)&&rs.length)state.roster[l.setor]=rs;
      try{normalize();render();save()}catch(x){console.warn(x)}
      b.hidden=true;toast('Mudança desfeita: '+nomeSetor(l.setor)+' voltou como estava.',true);
    };
  }

  /* ---------- build 292: link da escala para a equipe (só leitura) ---------- */
  let links={};const linkTimers={};
  async function carregaLinks(){links={};if(ehRh())return;try{const {data}=await sb.from('links_escala').select('token,setor').eq('dono',alvo);(data||[]).forEach(l=>{links[l.setor]=l.token});await linksEmDia()}catch(e){}}
  /* build 343: o link só era refeito depois de salvar; ao virar o ciclo (ou fechando o app logo depois de salvar) a equipe via a escala velha.
     Ao abrir o app, confere cada link e refaz só o que estiver diferente. A escala não muda. */
  async function linksEmDia(){
    const dono=alvo;if(!Object.keys(links).length||typeof window.snapshotPublico!=='function')return;
    const {data}=await sb.from('links_escala').select('setor,dados').eq('dono',dono);
    const so=d=>{const {gerado,...r}=d||{};return canon(r)};
    for(const l of data||[]){if(!pronto||alvo!==dono)return;if(links[l.setor]&&state.sectors[l.setor]&&so(JSON.parse(JSON.stringify(window.snapshotPublico(l.setor))))!==so(l.dados))await linkAtualiza(l.setor,true)}
  }
  function linkAtualiza(k,ja){
    if(!links[k]||typeof window.snapshotPublico!=='function')return;
    clearTimeout(linkTimers[k]);
    const vai=async()=>{try{await sb.from('links_escala').update({dados:window.snapshotPublico(k),atualizado_em:new Date().toISOString()}).eq('dono',alvo).eq('setor',k)}catch(e){}};
    if(ja)return vai();
    linkTimers[k]=setTimeout(vai,4000);
  }
  const novoToken=()=>{const a=new Uint8Array(12);crypto.getRandomValues(a);return Array.from(a,b=>b.toString(16).padStart(2,'0')).join('')};
  window.linksEscala={
    get:k=>links[k]||null,
    async cria(k){const token=novoToken();const {error}=await sb.from('links_escala').insert({token,dono:alvo,setor:k,dados:window.snapshotPublico(k)});if(error)throw error;links[k]=token;return token},
    async apaga(k){const {error}=await sb.from('links_escala').delete().eq('dono',alvo).eq('setor',k);if(error)throw error;delete links[k]},
    atualiza:k=>linkAtualiza(k,true)
  };

  /* ---------- quem mais está com o mesmo setor aberto (presença em tempo real) ---------- */
  let pres=null,presKey=null,presSetor=null,presAlvo=null,presDesde=0;
  const abaId=(()=>{try{let d=sessionStorage.getItem('escalas-aba');if(!d){d=Math.random().toString(36).slice(2,10);sessionStorage.setItem('escalas-aba',d)}return d}catch(e){return Math.random().toString(36).slice(2,10)}})();
  const presInfo=()=>({uid:me.id,nome:(perfil&&perfil.nome)||me.email||'Alguém',setor:presSetor,desde:presDesde});
  function presSai(){if(pres){try{pres.untrack&&pres.untrack()}catch(e){}try{sb.removeChannel(pres)}catch(e){}}pres=null;presAlvo=null;mostraOutros([])}
  function presenca(){
    if(!me||!alvo||!pronto||ehRh()){if(pres)presSai();return}
    const setor=state.selectedSector;
    if(pres&&presAlvo===alvo){
      if(presSetor!==setor){presSetor=setor;presDesde=Date.now();try{pres.track(presInfo())}catch(e){}}
      mostraOutros(outrosAqui());return;
    }
    if(pres)presSai();
    presAlvo=alvo;presSetor=setor;presDesde=Date.now();presKey=me.id+':'+abaId;
    try{pres=sb.channel('presenca-'+alvo,{config:{presence:{key:presKey}}})}catch(e){pres=null;return}
    if(!pres||typeof pres.track!=='function'){pres=null;return}
    pres.on('presence',{event:'sync'},()=>mostraOutros(outrosAqui())).subscribe(st=>{if(st==='SUBSCRIBED'&&pres)try{pres.track(presInfo())}catch(e){}});
  }
  function outrosAqui(){
    let st={};try{st=pres&&pres.presenceState?pres.presenceState():{}}catch(e){}
    const out=[],visto={};
    Object.keys(st).forEach(k=>{if(k===presKey)return;(st[k]||[]).forEach(p=>{if(p&&p.setor===state.selectedSector&&!visto[k]){visto[k]=1;out.push(p)}})});
    return out;
  }
  function mostraOutros(l){
    let b=document.getElementById('outrosAviso');
    if(!l.length){if(b)b.hidden=true;return}
    if(!b){b=document.createElement('div');b.id='outrosAviso';b.className='outros-aviso';b.setAttribute('role','status');const m=document.querySelector('main');(m||document.body).insertBefore(b,(m||document.body).firstChild)}
    const hh=t=>{const d=new Date(t||Date.now());return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')};
    const eu=l.filter(p=>p.uid===me.id),outros=l.filter(p=>p.uid!==me.id);
    const nomes=[...new Set(outros.map(p=>p.nome))];
    const partes=[];
    if(nomes.length)partes.push('<b>'+nomes.map(n=>String(n).replace(/[<>&"]/g,'')).join(', ')+'</b> também '+(nomes.length>1?'estão':'está')+' com '+nomeSetor(state.selectedSector)+' aberto agora (desde '+hh(Math.min(...outros.map(p=>p.desde||Date.now())))+').');
    if(eu.length)partes.push('Você também está com '+nomeSetor(state.selectedSector)+' aberto em outro aparelho ou aba.');
    b.innerHTML='⚠️ '+partes.join(' ')+' O que um salvar aparece na hora para o outro. Combinem quem mexe em qual semana para um não desfazer o trabalho do outro.';
    b.hidden=false;
  }
  setInterval(presenca,2000);

  /* ---------- salvar do app → nuvem (nada vai para o aparelho) ---------- */
  save=function(){anotaDesfazer();agendar()};

  /* ---------- desfazer / refazer (Ctrl+Z, Ctrl+Y) ---------- */
  const pilha=[],refaz=[];let ultimo=null,ultimaTela='',desfazendo=false;
  /* build 339: o registro do que foi impresso não é mudança da escala: fica fora do Desfazer */
  const semImpressoes=o=>Object.fromEntries(Object.entries(o).map(([k,s])=>{if(!s||!s.impressoes)return[k,s];const{impressoes,...r}=s;return[k,r]}));
  const retrato=()=>JSON.stringify({sectors:semImpressoes(state.sectors),roster:state.roster||{},baseMonday:state.baseMonday,settings:state.settings});
  const tela=()=>state.selectedSector+'/'+state.selectedWeek;
  /* build 307: o que cada passo da lista mudou (setor, semana e quem) */
  function descreveMudanca(a,b){
    try{const A=JSON.parse(a),B=JSON.parse(b),out=[];
      const ks=[...new Set([...Object.keys(A.sectors||{}),...Object.keys(B.sectors||{})])];
      ks.forEach(k=>{const sa=(A.sectors||{})[k]||{},sb=(B.sectors||{})[k]||{};const ra=JSON.stringify((A.roster||{})[k]||[]),rb=JSON.stringify((B.roster||{})[k]||[]);
        if(JSON.stringify(sa)===JSON.stringify(sb)&&ra===rb)return;
        const wa=sa.weeks||[],wb=sb.weeks||[],sem=[],nomes=new Set();
        for(let i=0;i<Math.max(wa.length,wb.length);i++){const x=wa[i]||{},y=wb[i]||{};if(JSON.stringify(x)===JSON.stringify(y))continue;sem.push(i+1);
          const ea=x.employees||[],eb=y.employees||[];for(let j=0;j<Math.max(ea.length,eb.length);j++)if(JSON.stringify(ea[j])!==JSON.stringify(eb[j]))nomes.add(((eb[j]||ea[j]||{}).name||'').trim().split(/\s+/).slice(0,2).join(' ')||'colaboradora '+(j+1));
          if(JSON.stringify(x.shifts)!==JSON.stringify(y.shifts))nomes.add('turnos')}
        const n=[...nomes];out.push((typeof SECTORS!=='undefined'&&SECTORS[k]||k)+(sem.length?' · '+(sem.length===4?'4 semanas':'Semana '+sem.join(', ')):'')+(n.length?' · '+(n.length>3?n.slice(0,3).join(', ')+' e mais '+(n.length-3):n.join(', ')):''))});
      if(A.baseMonday!==B.baseMonday)out.push('data do ciclo');
      return out.join(' | ')||'ajuste geral';
    }catch(e){return 'alteração'}
  }
  function fechaUndo(){const m=$('undoMenu');if(m)m.hidden=true;const b=$('undoMais');if(b)b.setAttribute('aria-expanded','false')}
  function montaUndo(){
    const l=$('undoLista');if(!l)return;const atual=retrato(),it=[];
    for(let i=pilha.length-1,n=0;i>=0&&n<10;i--,n++){const depois=i===pilha.length-1?atual:pilha[i+1].r;const h=new Date(pilha[i].t);
      it.push('<button type="button" class="undo-item" role="menuitem" data-undo-n="'+n+'"><b>'+String(h.getHours()).padStart(2,'0')+':'+String(h.getMinutes()).padStart(2,'0')+'</b> '+escH(descreveMudanca(pilha[i].r,depois))+(n?' <small>(desfaz '+(n+1)+' passos)</small>':'')+'</button>')}
    l.innerHTML=it.join('')||'<p class="undo-vazio">Nada para desfazer nesta sessão.</p>';
  }
  function botoesDesfazer(){const d=$('undoBtn'),r=$('redoBtn');if(d)d.disabled=!pilha.length;if(r)r.disabled=!refaz.length}
  function zeraDesfazer(){pilha.length=0;refaz.length=0;try{ultimo=retrato();ultimaTela=tela()}catch(e){ultimo=null}botoesDesfazer()}
  function anotaDesfazer(){
    if(!me||!pronto||applying||desfazendo||ehRh())return;
    const agora=retrato();
    if(agora===ultimo){ultimaTela=tela();return}
    const deVerdade=mudancaDeVerdade;mudancaDeVerdade=false;
    // só trocar de setor/semana pode ajustar detalhes internos: isso não conta como alteração a desfazer
    if(ultimo!==null&&(deVerdade||tela()===ultimaTela)){pilha.push({r:ultimo,t:Date.now()});if(pilha.length>40)pilha.shift();refaz.length=0}
    ultimo=agora;ultimaTela=tela();botoesDesfazer();
  }
  /* compara as semanas travadas de agora com o retrato antigo x: devolve as que mudariam ("Padaria 2");
     nas outras, x fica com o cadeado como está agora. Nome não conta: vem da ficha, igual em todas as semanas. */
  function guardaTravas(x){
    const presas=[],semCad=w=>estavel({...w,travada:0,employees:(w.employees||[]).map(e=>({...e,name:''}))});
    const ciclosDe=(sec,base)=>[{inicio:base,semanas:sec.weeks||[],aberto:1},...(sec.ciclos||[])];
    Object.keys(state.sectors).forEach(k=>{
      const la=x.sectors[k]?ciclosDe(x.sectors[k],x.baseMonday):[];
      ciclosDe(state.sectors[k],state.baseMonday).forEach(c=>{
        const v=la.find(o=>o.inicio===c.inicio);
        c.semanas.forEach((w,i)=>{
          const y=v&&v.semanas[i];
          if(!w)return;
          if(!w.travada){if(y)delete y.travada;return}
          if(!y&&!c.aberto)return; /* ciclo guardado que já saiu da lista */
          if(!y||semCad(y)!==semCad(w))presas.push((k===state.selectedSector?'':nomeSetor(k)+' ')+(i+1)+(c.aberto?'':' ('+c.inicio.slice(8)+'/'+c.inicio.slice(5,7)+')'));
          else y.travada=JSON.parse(JSON.stringify(w.travada));
        })})});
    return presas;
  }
  function volta(de,para,msg){
    if(!me||!pronto)return;
    /* build 337: semana travada não muda nem pelo Desfazer. O passo que só travou/destravou é pulado: o cadeado só sai pelo botão dele */
    const agora=retrato();let d=null;
    while(de.length&&!d){
      const x=JSON.parse(de[de.length-1].r),presas=guardaTravas(x);
      if(presas.length){alertaTravada(presas,de===pilha?'desfazer':'refazer');return false}
      de.pop();
      if(JSON.stringify({sectors:x.sectors,roster:x.roster,baseMonday:x.baseMonday,settings:x.settings})!==agora)d=x;
    }
    if(!d){warn(msg);botoesDesfazer();return false}
    para.push({r:agora,t:Date.now()});
    if(d.baseMonday!==state.baseMonday)state.undo={};
    desfazendo=true;
    Object.keys(d.sectors).forEach(k=>{const p=state.sectors[k]&&state.sectors[k].impressoes;if(p&&d.sectors[k])d.sectors[k].impressoes=p});
    try{state.sectors=d.sectors;state.roster=d.roster;state.baseMonday=d.baseMonday;state.settings=d.settings;state.notice='';
      if(!state.sectors[state.selectedSector])state.selectedSector=Object.keys(state.sectors)[0];
      normalize();render()}finally{desfazendo=false}
    ultimo=retrato();ultimaTela=tela();botoesDesfazer();agendar();
    try{toast(de===pilha?'Alteração desfeita.':'Alteração refeita.',true)}catch(e){}
    return true;
  }
  const desfazer=()=>volta(pilha,refaz,'Nada para desfazer.');
  const refazer=()=>volta(refaz,pilha,'Nada para refazer.');
  document.addEventListener('keydown',e=>{
    if(!(e.ctrlKey||e.metaKey)||e.altKey)return;const k=e.key.toLowerCase();
    if(k!=='z'&&k!=='y')return;
    const t=e.target,tag=t&&t.tagName;
    if(tag==='TEXTAREA'||(tag==='INPUT'&&!/^(checkbox|radio|button|range)$/.test(t.type||'')))return; // em campo de texto vale o desfazer do próprio campo
    if(!ov.hidden||document.getElementById('adminOverlay')||document.getElementById('histOverlay'))return;
    e.preventDefault();(k==='y'||e.shiftKey)?refazer():desfazer();
  });
  afterRender.push(()=>{if(me&&pronto){guardaUi();mostraNova()}});

  /* ---------- histórico de versões da própria conta ---------- */
  const quandoFmt=t=>t?new Date(t).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',year:'2-digit',hour:'2-digit',minute:'2-digit'}):'—';
  const escH=t=>String(t==null?'':t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  async function abreHistorico(){
    if(!me||!pronto||document.getElementById('histOverlay'))return;
    const setor=state.selectedSector;
    const h=document.createElement('div');h.id='histOverlay';
    h.innerHTML='<div class="hist-box"><header><div><h2>Histórico · '+escH(nomeSetor(setor))+'</h2><small>Versões anteriores deste setor, guardadas automaticamente enquanto você edita (até 60).</small></div><button type="button" class="button outline" id="histFechar">Fechar</button></header><div id="histLista"><p class="hist-vazio">Carregando…</p></div></div>';
    document.body.appendChild(h);
    const fecha=()=>h.remove();
    h.querySelector('#histFechar').addEventListener('click',fecha);
    h.addEventListener('click',e=>{if(e.target===h)fecha()});
    const L=h.querySelector('#histLista');
    /* build 288: lista de mudanças (o que mudou, quando e quem) com voltar tudo ou só uma semana */
    try{const rr=await sb.rpc('historico_mudancas',{p_dono:alvo,p_setor:setor,p_lim:40});
      if(!rr.error&&Array.isArray(rr.data)){h.querySelector('small').textContent='Cada linha é uma alteração salva: quando, quem fez e o que mudou. "Voltar" põe a escala como estava antes dela (dá para desfazer com Ctrl+Z).';mostraMudancas(L,rr.data,setor,fecha);return}}catch(e){}
    const {data,error}=await sb.from('escalas_historico').select('id,resumo,versao_em,salvo_em').eq('dono',alvo).eq('setor',setor).order('id',{ascending:false}).limit(30);
    if(error){L.innerHTML='<p class="hist-vazio">Não foi possível carregar o histórico. Verifique a internet e tente de novo.</p>';return}
    if(!data.length){L.innerHTML='<p class="hist-vazio">Ainda não há versões anteriores deste setor. Elas aparecem conforme você edita.</p>';return}
    L.innerHTML='<table><thead><tr><th>Versão de</th><th>Conteúdo</th><th></th></tr></thead><tbody>'+data.map(v=>{const r=v.resumo||{};
      return '<tr><td>'+quandoFmt(v.versao_em||v.salvo_em)+'</td><td>'+escH((r.colaboradoras||0)+' colaboradoras'+((r.primeiros||[]).length?' · '+r.primeiros.join(', ')+'…':''))+'</td><td><button type="button" class="button outline" data-ver="'+v.id+'">Restaurar</button></td></tr>'}).join('')+'</tbody></table>';
    L.addEventListener('click',async e=>{
      const b=e.target.closest('button[data-ver]');if(!b)return;
      if(b.dataset.ok!=='1'){b.dataset.ok='1';b.textContent='Confirmar?';setTimeout(()=>{if(b.isConnected){b.dataset.ok='';b.textContent='Restaurar'}},4000);return}
      b.disabled=true;
      const {data:v,error:e2}=await sb.from('escalas_historico').select('dados').eq('id',+b.dataset.ver).maybeSingle();
      if(e2||!v){warn('Não foi possível carregar essa versão.');b.disabled=false;return}
      const d=JSON.parse(JSON.stringify(v.dados)),rs=d._roster;delete d._roster;
      const nao=impedeVersao(d,state.sectors[setor],null);if(nao){fecha();avisaBalao(nao);return}
      state.sectors[setor]=versaoNaTela(d,state.sectors[setor]);state.roster=state.roster||{};
      if(Array.isArray(rs)&&rs.length)state.roster[setor]=rs;
      state.notice='';fecha();
      try{normalize();render()}catch(x){console.warn(x)}
      warn('Versão restaurada. Se não era essa, use Desfazer (Ctrl+Z).');
    });
  }

  /* build 337: de que ciclo são as semanas da versão antiga d? Os ciclos são criados em ordem, então é o mais antigo que ela ainda não tinha guardado */
  function cicloDaVersao(d,sec,base){
    const tinha=(d.ciclos||[]).map(c=>c.inicio);
    return [base,...(sec.ciclos||[]).map(c=>c.inicio)].filter(x=>!tinha.includes(x)).sort()[0];
  }
  /* o que não é a escala do ciclo aberto (ciclos guardados, ponto) fica como está ao voltar uma versão */
  const FORA_DA_VERSAO=['ciclos','planos','realizado','confDia','puxaIgnora','impressoes'];
  function versaoNaTela(d,sec){
    const out={...d};
    [...new Set([...Object.keys(sec),...Object.keys(d)])].filter(c=>FORA_DA_VERSAO.includes(c)||/^ponto/.test(c)).forEach(c=>{if(sec[c]===undefined)delete out[c];else out[c]=sec[c]});
    return out;
  }
  const semCadeado=w=>estavel({...w,travada:0});
  /* devolve o motivo de não poder voltar (outro ciclo ou semana travada que mudaria), ou '' */
  function impedeVersao(d,sec,k,base=state.baseMonday){
    const c=cicloDaVersao(d,sec,base);
    if(c!==base)return 'Essa versão é de quando o ciclo aberto era outro'+(c?' ('+cicloTxt(c)+')':'')+'. Abra esse ciclo pelas setas do topo e tente de novo. Nada mudou.';
    const tr=k===null?sec.weeks.map((w,i)=>w.travada&&(!d.weeks||!d.weeks[i]||semCadeado(d.weeks[i])!==semCadeado(w))?i+1:0).filter(Boolean):[];
    if(tr.length)return 'Isso mudaria semana travada ('+tr.join(', ')+'). Destrave antes, ou volte só a semana que você quer. Nada mudou.';
    if(k===null)d.weeks.forEach((w,i)=>{if(sec.weeks[i]&&sec.weeks[i].travada)w.travada=sec.weeks[i].travada;else delete w.travada});
    return '';
  }
  window.impedeVersao=impedeVersao; /* o Painel ADM usa a mesma conferência */
  function mostraMudancas(L,lista,setor,fecha){
    const vis=lista.filter(v=>(v.mudancas||[]).length);
    if(!vis.length){L.innerHTML='<p class="hist-vazio">Ainda não há alterações guardadas deste setor.</p>';return}
    L.innerHTML='<div class="hist-mud">'+vis.map(v=>{
      const sems=[...new Set((v.mudancas||[]).map(t=>(t.match(/^Semana (\d)/)||[])[1]).filter(Boolean))];
      return '<div class="hist-item"><div class="hist-q"><b>'+quandoFmt(v.mudou_em||v.versao_em)+'</b> · '+escH(v.quem||'—')+'</div><ul>'+v.mudancas.map(t=>'<li>'+escH(t)+'</li>').join('')+'</ul><div class="hist-bt"><button type="button" class="button outline" data-volta="'+v.id+'">Voltar tudo para antes disto</button>'+sems.map(k=>'<button type="button" class="button outline" data-volta="'+v.id+'" data-sem="'+k+'">Só a Semana '+k+'</button>').join('')+'</div></div>'}).join('')+'</div>';
    L.addEventListener('click',async e=>{
      const b=e.target.closest('button[data-volta]');if(!b)return;
      const k=b.dataset.sem?+b.dataset.sem-1:null,sec=state.sectors[setor];
      if(k!==null&&sec.weeks[k]&&sec.weeks[k].travada){warn('A Semana '+(k+1)+' está travada. Destrave a semana antes de voltar a versão dela.');return}
      const ok=await askConfirm(k===null?'Voltar '+nomeSetor(setor)+' inteiro para como estava antes desta alteração?'+'\n\nDá para desfazer com Ctrl+Z (Desfazer).':'Voltar só a Semana '+(k+1)+' de '+nomeSetor(setor)+' para como estava antes desta alteração?\n\nAs outras semanas não mudam. Dá para desfazer (Desfazer).');
      if(!ok)return;
      b.disabled=true;
      const {data:v,error:e2}=await sb.from('escalas_historico').select('dados').eq('id',+b.dataset.volta).maybeSingle();
      if(e2||!v){warn('Não foi possível carregar essa versão.');b.disabled=false;return}
      const d=JSON.parse(JSON.stringify(v.dados)),rs=d._roster;delete d._roster;
      const nao=impedeVersao(d,sec,k);if(nao){fecha();avisaBalao(nao);return}
      if(k!==null){
        const at=(state.roster&&state.roster[setor])||[];
        if(!d.weeks||!d.weeks[k]||d.weeks[k].employees.length!==sec.weeks[k].employees.length||d.weeks[k].employees.some((x,i)=>!at[i]||at[i].name!==x.name)){warn('Nessa versão o cadastro da Semana '+(k+1)+' era diferente (entrou ou saiu gente). Use "Voltar tudo" ou ajuste à mão.');b.disabled=false;return}
        sec.weeks[k]=d.weeks[k];
      }else{state.sectors[setor]=versaoNaTela(d,sec);state.roster=state.roster||{};if(Array.isArray(rs)&&rs.length)state.roster[setor]=rs}
      state.notice='';fecha();
      try{normalize();render();save()}catch(x){console.warn(x)}
      toast(k===null?'Setor voltou para a versão de antes. Se não era essa, use Desfazer.':'Semana '+(k+1)+' voltou para a versão de antes. Se não era essa, use Desfazer.',true);
    });
  }

  /* ---------- aviso de conta nova (em branco) ---------- */
  const cn=document.createElement('div');cn.id='contaNova';cn.hidden=true;
  cn.innerHTML='<b>Conta nova, em branco.</b> <span id="contaNovaTxt"></span> <button type="button" class="link-btn" id="contaNovaOk">Entendi</button>';
  if(mainEl)mainEl.insertBefore(cn,mainEl.firstChild);
  let cnFechado=false;
  function mostraNova(){const quem=alvo&&me&&alvo!==me.id;
    $('contaNovaTxt').textContent=quem?'Esta conta ainda não tem nenhuma escala salva.':'Comece clicando em "Importar planilha…" no alto da página ou cadastre as colaboradoras manualmente.';
    cn.hidden=!(blank&&Object.keys(ver).length===0&&!cnFechado)}
  $('contaNovaOk').addEventListener('click',()=>{cnFechado=true;cn.hidden=true});

  /* ---------- administrador abrindo os dados de outra conta ---------- */
  const vc=document.createElement('div');vc.id='verComo';vc.hidden=true;
  vc.innerHTML='<span id="verComoTxt"></span><button type="button" class="button" id="verComoVolta">Voltar aos meus dados</button>';
  if(mainEl)mainEl.insertBefore(vc,mainEl.firstChild);
  async function trocarAlvo(id,nome){
    if(!veOutras()||!me||!id)return false;
    await salvaAgora();
    if(naoSalvo()){warn('Sem internet: espere salvar as alterações desta conta antes de abrir outra.');return false}
    alvo=id;alvoNome=id===me.id?'':(nome||'outra conta');
    vc.hidden=id===me.id||ehRh();$('verComoTxt').textContent='Você está vendo e editando os dados de '+alvoNome+'.';
    const ok=await carregar(false);return ok;
  }
  $('verComoVolta').addEventListener('click',()=>{if(me)trocarAlvo(me.id)});

  /* ---------- build 296: sem internet = só consulta ---------- */
  const OFF='escalas-offline-v1';
  let offTimer=null,offSnap=null;
  /* guarda a última versão da NUVEM (não o que está sendo editado) da própria conta, para abrir sem internet */
  function guardaOffline(){
    if(offline||!me||alvo!==me.id)return;
    clearTimeout(offTimer);
    offTimer=setTimeout(()=>{
      if(offline||!me||alvo!==me.id)return;
      try{
        const linhas=Object.keys(synced).filter(k=>typeof synced[k]==='string').map(k=>({setor:k,dados:JSON.parse(synced[k]),atualizado_em:ver[k]}));
        if(!linhas.length)return;
        localStorage.setItem(OFF,JSON.stringify({uid:me.id,perfil,linhas,em:Date.now()}));
      }catch(e){/* sem espaço no aparelho: segue sem a cópia */}
    },1500);
  }
  /* usuário do último login guardado pelo Supabase neste aparelho (só para achar a cópia de consulta sem internet) */
  function usuarioGuardado(){try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(/^sb-.*-auth-token$/.test(k)){const o=JSON.parse(localStorage.getItem(k)||'null');const u=o&&(o.user||(o.currentSession&&o.currentSession.user));if(u&&u.id)return{id:u.id,email:u.email}}}}catch(e){}return null}
  function leOffline(uid){try{const o=JSON.parse(localStorage.getItem(OFF)||'null');return o&&o.uid===uid&&Array.isArray(o.linhas)&&o.linhas.length?o:null}catch(e){return null}}
  function apagaOffline(){clearTimeout(offTimer);try{localStorage.removeItem(OFF)}catch(e){}}
  function abreOffline(snap){
    offline=true;offSnap=snap;pronto=false;perfil=snap.perfil||perfil;
    for(const k of Object.keys(ver))delete ver[k];
    for(const k of Object.keys(synced))delete synced[k];
    const sel0=state.selectedSector,sem0=state.selectedWeek;
    state=newState();if(sel0&&state.sectors[sel0]){state.selectedSector=sel0;state.selectedWeek=sem0}
    aplicar(JSON.parse(JSON.stringify(snap.linhas)));travaSetor();restauraUi(); // cópia: a tela não pode mexer na versão guardada
    try{normalize();render()}catch(e){console.warn(e)}
    try{const n=(perfil&&perfil.nome)||(me&&me.email)||'';$('userWho').textContent=n;const av=$('userAv');if(av)av.textContent=(n.trim().charAt(0)||'?').toUpperCase();const mw=$('userMenuWho');if(mw)mw.textContent=n}catch(e){}
    $('adminBtn').hidden=true;bar.hidden=false;
    window.dadosProntos=true;try{window.dispatchEvent(new Event('dados-prontos'))}catch(e){}
    let b=document.getElementById('offlineAviso');
    if(!b){b=document.createElement('div');b.id='offlineAviso';b.className='outros-aviso offline-aviso';b.setAttribute('role','status');(mainEl||document.body).insertBefore(b,(mainEl||document.body).firstChild)}
    const d=new Date(snap.em||Date.now());
    b.textContent='📴 Sem internet: mostrando a escala salva neste aparelho em '+d.toLocaleDateString('pt-BR')+' às '+d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})+'. É só para consulta: nada do que mudar agora é salvo. Quando a internet voltar, o app recarrega sozinho.';
    b.hidden=false;
    painel(null);status('Sem internet · só consulta','err');
  }
  let avisouOff=0;
  function desfazOffline(){
    if(Date.now()-avisouOff>4000){avisouOff=Date.now();warn('Sem internet: não dá para alterar a escala agora. Desfiz a mudança. Tente de novo quando a conexão voltar.')}
    if(offSnap)setTimeout(()=>{try{aplicar(JSON.parse(JSON.stringify(offSnap.linhas)));travaSetor()}catch(e){console.warn(e)}},0);
  }
  window.addEventListener('online',()=>{if(offline)location.reload()});

  /* ---------- sessão ---------- */
  async function entrou(user){
    me=user;painel('load','Entrando…');
    const {data:p,error}=await sb.from('perfis').select('*').eq('id',user.id).maybeSingle();
    if(error){
      const snap=leOffline(user.id);
      if(snap){perfil=snap.perfil;const u=lsUso();if(!(u&&Date.now()-u>inatLimite())){alvo=user.id;alvoNome='';abreOffline(snap);return}perfil=null}
      me=null;erro('Sem conexão','Não foi possível verificar seu acesso. Verifique a internet e tente de novo.',()=>entrou(user));return}
    if(!p){me=null;await sb.auth.signOut();painel('login');loginErr('Esta sessão não é mais válida. Entre novamente com seu e-mail e senha.');return}
    perfil=p;if(!alvo||alvo!==user.id){alvo=user.id;alvoNome=''}
    {const u=lsUso();if(u&&Date.now()-u>inatLimite()){try{sessionStorage.setItem('escalas-saiu-inativo','1')}catch(e){}saindoInat=true;sair();return}
      ultimoUso=Date.now();try{localStorage.setItem(CH_USO,String(ultimoUso))}catch(e){}}
    /* build 345: no botão do topo aparece só o nome (o nível cortava no meio); nome e nível inteiros ficam no menu da conta */
    {const w=$('userWho'),nv=perfil.papel==='admin'?'administrador':perfil.papel==='admin_loja'?'admin da loja':perfil.papel==='rh'?'só visualização':(perfil.setor&&typeof SECTORS!=='undefined'&&SECTORS[perfil.setor])||'';
      w.textContent=perfil.nome||user.email;if(nv){const s=document.createElement('span');s.className='who-nivel';s.textContent=' · '+nv;w.append(s)}}
    {const av=$('userAv'),n=(perfil.nome||user.email||'?').trim();if(av)av.textContent=n.charAt(0).toUpperCase();const mw=$('userMenuWho');if(mw)mw.textContent=$('userWho').textContent}
    const rh=ehRh();window.ligaSoVer(rh);
    $('adminBtn').hidden=!veOutras()||rh;['histBtn','linkEqBtn','bkMeuBtn'].forEach(i=>{$(i).hidden=rh});bar.hidden=false;
    if(rh){
      try{await rhBuscaLojas()}catch(e){erro('Sem conexão','Não foi possível buscar as lojas. Verifique a internet e tente de novo.',()=>entrou(user));return}
      if(!rhLojas.length){erro('Nenhuma loja','Ainda não há escala de nenhuma loja para mostrar.',()=>entrou(user));return}
      if(!rhLojas.some(l=>l.id===alvo))alvo=rhLojas[0].id;
      window.barraLojas(rhLojas,alvo,async id=>{const antes=alvo;if(!(await trocarAlvo(id))&&alvo!==antes)return;window.barraLojas(rhLojas,alvo)});
    }
    if(await carregar(true)){travaSetor();tempoReal();if(ehAdmin())lembraBackup()}
  }
  let lembrou=false;
  async function lembraBackup(){
    if(lembrou)return;lembrou=true;
    try{const {data}=await sb.functions.invoke('admin-usuarios',{body:{acao:'listar'}});
      const u=data&&data.ultimo_backup,dias=u?(Date.now()-new Date(u))/864e5:null;
      /* build 235: lembrete amarelo (não é erro) e no máximo uma vez por dia neste aparelho */
      const hoje=new Date().toISOString().slice(0,10);let ja='';try{ja=localStorage.getItem('bd_lembrete_backup')||''}catch(_){}
      /* build 236: no computador (não no celular), baixa o backup completo sozinho quando passou de 7 dias */
      const computador=!matchMedia('(pointer:coarse)').matches&&innerWidth>=900;
      if(data&&data.usuarios&&(dias===null||dias>7)&&computador&&typeof window.backupCompletoAuto==='function'){
        try{const r=await window.backupCompletoAuto(sb);try{localStorage.setItem('bd_lembrete_backup',hoje)}catch(_){}
          try{toast('Backup semanal baixado automaticamente: '+r.nome+' (pasta Downloads). Guarde em local seguro.',true)}catch(_){}
          return}catch(_){/* se falhar, cai no lembrete abaixo */}}
      if(data&&data.usuarios&&(dias===null||dias>7)&&ja!==hoje){try{localStorage.setItem('bd_lembrete_backup',hoje)}catch(_){}
        const m=dias===null?'Lembrete: você ainda não baixou nenhum backup. Abra Painel ADM → Backup.':'Lembrete: faz '+Math.floor(dias)+' dias que você não baixa o backup. Abra Painel ADM → Backup.';
        try{toast(m,'aviso')}catch(_){warn(m)}}}catch(e){}
  }
  function saiu(){
    apagaOffline();window.ligaSoVer(false);clearTimeout(rhNovo);clearTimeout(rhVolta);rhVolta=null;rhBase=null;
    presSai();    me=null;alvo=null;perfil=null;pronto=false;window.dadosProntos=false;bar.hidden=true;if(typeof window.travaSetor==='function')window.travaSetor(null);clearTimeout(timer);timer=null;
    if(channel){sb.removeChannel(channel);channel=null}
    painel('login');status('Entre para ver as escalas','');
    avisaInat();
  }
  sb.auth.onAuthStateChange((ev,sess)=>{
    if(ev==='PASSWORD_RECOVERY'){recuperando=true;mostraSenha(true);return}
    if(ev==='SIGNED_OUT'||(!sess&&ev!=='INITIAL_SESSION'))saiu();
    else if(sess&&ev==='SIGNED_IN'&&!me&&!recuperando)setTimeout(()=>entrou(sess.user),0);
  });
  (async()=>{
    let s,eSess=null,falhou=false;try{const r=await sb.auth.getSession();s=r.data.session;eSess=r.error}catch(e){eSess=e;falhou=true}
    /* build 296: sem internet o login vencido não renova; se este aparelho tem a cópia de consulta da mesma conta, abre só para consulta */
    if(!s&&(eSess||!navigator.onLine)){
      const u=usuarioGuardado(),snap=u&&leOffline(u.id);
      if(snap){perfil=snap.perfil;const uso=lsUso();if(!(uso&&Date.now()-uso>inatLimite())){me=u;alvo=u.id;alvoNome='';abreOffline(snap);return}perfil=null}
      if(falhou){erro('Sem conexão','Não foi possível verificar o login. Verifique a internet e tente de novo.');return}
    }
    if(s&&recuperando)mostraSenha(true);
    else if(s)await entrou(s.user);
    else{painel('login');avisaInat();if(linkRuim)loginErr('Este link é inválido ou já expirou. Clique em "Esqueci minha senha" para receber outro.')}
  })();
})();

/* sem zoom por gesto de pinça / toque duplo (iOS ignora user-scalable) */
(function(){try{['gesturestart','gesturechange','gestureend'].forEach(function(n){document.addEventListener(n,function(e){e.preventDefault()},{passive:false})});
document.addEventListener('touchmove',function(e){if(e.touches&&e.touches.length>1&&e.scale!==undefined&&e.scale!==1)e.preventDefault()},{passive:false});}catch(e){}})();
