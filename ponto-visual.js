/* Visual da conferência do ponto: copiado do Metas da Loja (estilo.css), só as regras que a tela usa.
   A tela vive num "shadow root" (ver ponto.js), então este estilo não muda o resto do app e o resto do app não muda a tela. */
window.PONTO_CSS = `:host{
  --bg:#f4f2ee; --card:#ffffff; --ink:#1b1a18; --ink2:#55524c; --muted:#8a867e; --line:#e4e0d8;
  --red:#d42127; --red-d:#a8161b; --yellow:#ffc928; --dark:#161514;
  --good:#1f8a4c; --good-bg:#e5f4ea; --warn:#b26b00; --warn-bg:#fff3d6; --bad:#c62828; --bad-bg:#fde7e7;
  --series:#2f5d8a; --meta:#a39e94;
  --radius:14px;
  position:fixed;inset:0;z-index:8000;display:flex;align-items:flex-start;justify-content:center;padding:20px 12px;background:rgba(15,23,42,.55);color:var(--ink);font-family:'Barlow',system-ui,sans-serif;font-size:15px;line-height:normal;text-align:left;touch-action:manipulation}
*{box-sizing:border-box}
.num,.kpi .v,td.n,th.n{font-family:'Barlow Condensed','Barlow',sans-serif;font-variant-numeric:tabular-nums}
button,input,select{font:inherit}
header{background:var(--dark);color:#fff;position:sticky;top:0;z-index:20;box-shadow:0 2px 0 var(--red)}
.hwrap{max-width:1280px;margin:0 auto;padding:10px 16px;display:flex;align-items:center;gap:14px;flex-wrap:wrap}
.brand{display:flex;align-items:center;gap:10px;margin-right:auto}
.logo{width:42px;height:42px;border-radius:10px;display:block;object-fit:cover;box-shadow:0 0 0 2px rgba(255,255,255,.85);background:var(--red)}
.brand b{display:block;font-size:17px;letter-spacing:.2px}
.brand small{color:#bdb8ae;font-size:12px}
main{max-width:1280px;margin:0 auto;padding:18px 16px 60px}
h1{font-size:24px;margin:2px 0 4px}
h2{font-size:18px;margin:0 0 12px}
.sub{color:var(--ink2);margin:0 0 16px}
.card{background:var(--card);border:1px solid var(--line);border-radius:var(--radius);padding:16px}
.grid{display:grid;gap:12px}
.kpis{grid-template-columns:repeat(auto-fit,minmax(170px,1fr))}
.kpi{background:var(--card);border:1px solid var(--line);border-radius:var(--radius);padding:12px 14px}
.kpi .l{font-size:12px;color:var(--ink2);text-transform:uppercase;letter-spacing:.4px;font-weight:600}
.kpi .v{font-size:28px;font-weight:700;margin-top:2px;line-height:1.1}
.kpi .d{font-size:12.5px;color:var(--muted);margin-top:3px}
.kpi.hero{background:var(--dark);color:#fff;border-color:var(--dark)}
.kpi.hero .l{color:#cfc9bd}
.kpi.hero .d{color:#aaa49a}
.kpi.hero .v{font-size:38px;color:var(--yellow)}
.two{grid-template-columns:1.6fr 1fr}
@media(max-width:900px){.two{grid-template-columns:1fr}}
table{width:100%;border-collapse:collapse}
th,td{padding:9px 8px;border-bottom:1px solid var(--line);text-align:left;vertical-align:middle}
th{font-size:12px;text-transform:uppercase;letter-spacing:.3px;color:var(--ink2);font-weight:700;background:#faf9f6;position:sticky;top:0;cursor:default}
td.n,th.n{text-align:right;font-size:16px;white-space:nowrap}
th.n{font-size:12px;font-family:'Barlow',system-ui,sans-serif}
.btn{text-decoration:none;border:1px solid var(--line);background:#fff;color:var(--ink);padding:9px 14px;border-radius:10px;font-weight:600;cursor:pointer;display:inline-flex;gap:6px;align-items:center}
.btn:hover{border-color:#cfc9bd}
.btn.p{background:var(--red);border-color:var(--red);color:#fff}
.btn.p:hover{background:var(--red-d)}
.btn:disabled{opacity:.5;cursor:not-allowed}
.row{display:flex;gap:10px;flex-wrap:wrap;align-items:center}
.sp{flex:1}
label.f{display:flex;flex-direction:column;gap:4px;font-size:13px;color:var(--ink2);font-weight:600}
label.f input,label.f select{border:1px solid var(--line);border-radius:9px;padding:8px 10px;background:#fff}
.note{background:#fff8e1;border:1px solid #f1d98a;border-radius:10px;padding:10px 12px;font-size:13.5px;color:#5b4700}
.note.err{background:var(--bad-bg);border-color:#f3b8b8;color:#7a1414}
.note.ok{background:var(--good-bg);border-color:#b7e0c4;color:#11512b}
.muted{color:var(--muted)}
.small{font-size:12.5px}
.toast{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);background:var(--dark);color:#fff;padding:11px 16px;border-radius:12px;z-index:100;box-shadow:0 8px 30px #0004;font-weight:600;max-width:90vw}
.modal-bg{position:fixed;inset:0;background:#0007;z-index:90;display:flex;align-items:flex-start;justify-content:center;padding:30px 12px;overflow:auto}
.modal{background:#fff;border-radius:16px;max-width:860px;width:100%;padding:18px;box-shadow:0 20px 60px #0005}
.modal h2{display:flex;align-items:center;gap:8px}
.spin{width:18px;height:18px;border:3px solid #ddd;border-top-color:var(--red);border-radius:50%;animation:sp 1s linear infinite;display:inline-block;vertical-align:middle}
@keyframes sp{to{transform:rotate(360deg)}}
.hide{display:none!important}
@media(max-width:720px){.kpi .v{font-size:24px}
.kpi.hero .v{font-size:30px}
.hwrap{gap:8px}
main{padding:14px 10px 60px}}
.empty{padding:40px;text-align:center;color:var(--ink2)}
.modal h3{font-size:15px}
textarea{width:100%}
@media(max-width:760px){.hwrap{flex-wrap:nowrap;padding:8px 10px;gap:8px}
.logo{width:34px;height:34px;border-radius:8px}
.brand{gap:8px;min-width:0}
.brand b{font-size:15px;white-space:nowrap}
main{padding:12px 10px 96px}
.toast{bottom:84px}
h1{font-size:21px}
.sub{font-size:13.5px;margin-bottom:10px}
.card{padding:12px;border-radius:14px}
h2{font-size:16.5px}
.kpis{grid-template-columns:1fr 1fr!important;gap:8px}
.kpi{padding:10px 11px}
.kpi .l{font-size:10.5px;line-height:1.2;letter-spacing:.2px}
.kpi .v{font-size:22px}
.kpi.hero .v{font-size:28px}
.kpi .d{font-size:11.5px;line-height:1.3;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
select,input[type=date]{font-size:16px}
.f{flex:1 1 140px}
.modal-bg{padding:16px 0 0;align-items:flex-end}
.modal{border-radius:18px 18px 0 0;max-height:92vh;overflow:auto;padding:14px}}
.fc-wrap{overflow-x:auto;-webkit-overflow-scrolling:touch}
.fc-t{width:100%;border-collapse:collapse;font-size:14px}
.fc-t th{text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:.03em;color:var(--ink2);background:#f6f4ef;padding:8px;white-space:nowrap}
.fc-t td{padding:8px;border-bottom:1px solid var(--line);white-space:nowrap}
.fc-t .n{text-align:right}
@media (max-width:760px){.fc-t{font-size:13px}
.fc-t th,.fc-t td{padding:6px}
.fc-t td:first-child,.fc-t th:first-child{position:sticky;left:0;background:#fff;z-index:1}
.fc-t th:first-child{background:#f6f4ef}}
.tl-chips .chip{border:1px solid var(--line);background:#fff;border-radius:20px;padding:5px 12px;font:inherit;font-size:13px;cursor:pointer;color:var(--ink)}
.tl-chips .chip.on{background:var(--ink);color:#fff;border-color:var(--ink);font-weight:600}
@media (max-width:760px){.tl-chips{flex-wrap:nowrap!important;overflow-x:auto;-webkit-overflow-scrolling:touch;padding-bottom:4px}
.tl-chips .chip{white-space:nowrap}}
.pp-l{display:flex;flex-direction:column}
.pp-i{display:grid;grid-template-columns:1fr auto;gap:10px;padding:8px 0;border-bottom:1px solid var(--line)}
.pp-n{display:flex;flex-direction:column;align-items:flex-end;text-align:right;white-space:nowrap}
.pp-v{display:inline-block;font-size:12px;margin-top:3px;border-radius:8px;padding:2px 8px}
.pp-v.good{background:var(--good-bg);color:#1f6b3a}
.pp-v.warn{background:#fff1cc;color:#7a5200}
.pp-v.bad{background:var(--bad-bg);color:var(--bad)}
.pp-promo{font-size:10.5px;font-weight:700;color:#7a5200;background:#fff1cc;border-radius:6px;padding:1px 5px}
.tl-chips .chip{border:1px solid var(--line);background:#fff;border-radius:20px;padding:5px 12px;font:inherit;font-size:13px;cursor:pointer;color:var(--ink)}
table.ord thead th{cursor:pointer;user-select:none;white-space:nowrap}
table.ord thead th:hover{color:var(--red,#c00)}
.pt-tab td,.pt-tab th{white-space:nowrap}
.pt-tab td:first-child{white-space:normal;min-width:170px}
.pt-tab td .pp-v{white-space:nowrap}
.pt-tab td:first-child,.pt-tab th:first-child{position:sticky;left:0;background:var(--card,#fff);z-index:1}
.pt-tab th:first-child{background:#f6f4ef;z-index:2}
@media(max-width:700px){.pt-tab td:first-child{min-width:130px;max-width:150px}}
table.ord thead th:not([data-ord]):not(:empty)::after{content:' ⇅';opacity:.35;font-size:.85em}
.janela{width:100%;max-width:1240px;max-height:100%;overflow:auto;background:var(--bg);border-radius:14px;box-shadow:0 20px 60px #0006}
.janela .hwrap{padding:6px 16px}.janela .logo{width:32px;height:32px;border-radius:8px}.janela main{padding-bottom:20px}
@media(max-width:760px){:host{padding:8px 6px}.janela .hwrap{padding:6px 10px}}
.pt-quadros{display:block;columns:2;column-gap:12px;margin-top:12px}.pt-quadros .card{break-inside:avoid;margin-bottom:12px}
@media(max-width:900px){.pt-quadros{columns:1}}
.pt-dob>summary{cursor:pointer;display:flex;align-items:center;gap:8px;list-style:none}.pt-dob>summary::-webkit-details-marker{display:none}
.pt-dob>summary h2{margin:0}.pt-dob>summary::after{content:'▾';margin-left:auto;color:var(--muted)}.pt-dob[open]>summary::after{content:'▴'}.pt-dob>summary+p{margin:6px 0 4px}
.pt-dia td[data-l="Saída"] .small{white-space:normal;max-width:250px;margin-left:auto}
.pt-nada{margin-top:12px;padding:10px 16px}.pt-nada p{margin:0;line-height:1.7}.pt-nada p b{font-weight:600}.pt-nada p+.pt-folga{margin-top:6px}.pt-nada summary{cursor:pointer}
@media(max-width:760px){.pt-dob{padding:12px 14px}.pt-quadros .card{margin-bottom:8px}.pt-nada{margin-top:4px}
.pt-dia,.pt-dia tbody{display:block}.pt-dia thead{display:none}
.pt-dia tbody tr{display:flex;flex-wrap:wrap;align-items:center;gap:4px 14px;padding:9px 0;border-bottom:1px solid var(--line)}
.pt-dia tbody td,.pt-dia tbody td.n{display:block;border:0;padding:0;text-align:left;white-space:normal;min-width:0;max-width:none;order:3}
.pt-dia tbody td:first-child{position:static;flex:1 1 60%;min-width:0;max-width:none;order:1}.pt-dia tbody td:last-child{order:1}
.pt-dia tbody td:nth-child(9){flex:1 0 100%;order:2}.pt-dia tbody td[data-l]::before{content:attr(data-l) ' ';font:500 12px/1.3 'Barlow',system-ui,sans-serif;color:var(--muted)}
.pt-dia tbody td[data-l="Saída"]{flex:1 0 100%;order:4}.pt-dia tbody td[data-l="Saída"] .small{display:inline;margin-left:6px;max-width:none}
.pt-dia tbody td[data-l]:empty{display:none}.pt-dia tbody td[colspan]{flex-basis:100%}.so-pc{display:none}}
.volta{background:#26241f;color:#fff;border:1px solid #3a3731;border-radius:9px;padding:8px 12px;cursor:pointer;font-weight:600}`;
/* folha impressa ("Quem estoura"): fica fora do shadow root, só durante a impressão */
window.PONTO_CSS_FOLHA = `#folhaImp{display:none}
@media print{@page{size:A4 portrait;margin:11mm}html,body.imprimindo{background:#fff!important}body.imprimindo>*:not(#folhaImp){display:none!important}body.imprimindo #folhaImp{display:block}}
.fi{font-family:'Barlow',system-ui,sans-serif;color:#111;font-size:11.5pt}
.fi-h{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #d71f26;padding-bottom:6px}
.fi-h img{height:52px}.fi-loja{font-size:10pt;color:#555}.fi h1{font-size:18pt;margin:2px 0}.fi-sub{font-size:10pt;color:#555}
.fi-k{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:10px 0}
.fi-k>div{border:1px solid #bbb;border-radius:6px;padding:5px 8px;display:flex;flex-direction:column}
.fi-k span{font-size:9pt;color:#555}.fi-k b{font-size:15pt}.fi-k small{font-size:9pt;color:#555}
.fi h2{font-size:12.5pt;margin:12px 0 4px}
.fi table{width:100%;border-collapse:collapse;font-size:10pt}
.fi th{text-align:left;border-bottom:1.5px solid #333;padding:3px 4px;font-size:9pt}
.fi td{border-bottom:1px solid #ccc;padding:3px 4px;vertical-align:top}.fi .n{text-align:right}
.fi td small{color:#777}.fi-box{font-size:14pt;text-align:center}
.fi-vazio{font-size:10pt;color:#555;margin:2px 0}
.fi-lin>div{border-bottom:1px solid #aaa;height:24px}
.fi-ass{display:grid;grid-template-columns:1fr 1fr;gap:40px;margin-top:34px}.fi-ass>div{border-top:1px solid #333;text-align:center;padding-top:3px;font-size:10pt}
.fi-alta td{vertical-align:middle;padding:5px 4px}.fi-alta td.fi-g{font-size:17pt;font-weight:700;line-height:1.1;white-space:nowrap}
.fi-cx i{display:block;width:16px;height:16px;border:1.5px solid #111;margin-left:12px}
@media print{#folhaImp .fi+.fi{break-before:page}.fi tr{break-inside:avoid}}
#folhaImp th{background:none;color:#111;text-transform:none;letter-spacing:0}`;
