/* Cidades atendidas e a convenção coletiva (CCT) de cada uma.
   Base confirmada na pesquisa: Sindiempresarial de Campo Mourão e Região (Campo Mourão, Araruna, Engenheiro Beltrão, Peabiru).
   São Pedro do Ivaí: CCT dos Comerciários de Ivaiporã e Região 2026/2027 (regra 'ivaipora').
   Terra Boa: CCT ainda a confirmar — até lá valem as regras de Campo Mourão, avisando na tela. */
(function(){
  const LISTA=[
    {id:'campo-mourao',nome:'Campo Mourão',cct:'CCT Comerciários – Campo Mourão e Região',ok:true,regra:'cm'},
    {id:'araruna',nome:'Araruna',cct:'CCT Comerciários – Campo Mourão e Região',ok:true,regra:'cm'},
    {id:'engenheiro-beltrao',nome:'Engenheiro Beltrão',cct:'CCT Comerciários – Campo Mourão e Região',ok:true,regra:'cm'},
    {id:'peabiru',nome:'Peabiru',cct:'CCT Comerciários – Campo Mourão e Região',ok:true,regra:'cm'},
    {id:'sao-pedro-do-ivai',nome:'São Pedro do Ivaí',cct:'CCT Comerciários – Ivaiporã e Região 2026/2027',ok:true,regra:'ivaipora'},
    {id:'terra-boa',nome:'Terra Boa',cct:'CCT a confirmar (usando regras de Campo Mourão)',ok:false,regra:'cm'}
  ];
  window.CIDADES=LISTA;
  window.cidadeInfo=id=>LISTA.find(c=>c.id===id)||null;
  window.cidadeOpcoes=sel=>'<option value=""'+(!sel?' selected':'')+'>Não informada</option>'+LISTA.map(c=>'<option value="'+c.id+'"'+(c.id===sel?' selected':'')+'>'+c.nome+'</option>').join('');
  /* mostra a cidade/CCT da conta aberta ao lado do nome */
  window.defineCidade=function(id){
    const mudou=(window.cidadeConta||null)!==(id||null);
    window.cidadeConta=id||null;
    /* a CCT muda regras da escala (feriados, avisos): redesenha */
    if(mudou&&typeof window.render==='function'){try{window.render()}catch(e){}}
    let el=document.getElementById('cidadeTag');
    if(!el){const w=document.getElementById('userWho');if(!w)return;el=document.createElement('span');el.id='cidadeTag';el.className='cidade-tag';w.insertAdjacentElement('afterend',el)}
    const c=window.cidadeInfo(id);
    el.hidden=!c;if(c){el.textContent='📍 '+c.nome+(c.ok?'':' · CCT a confirmar');el.title=c.cct;el.classList.toggle('pend',!c.ok)}
  };
})();
