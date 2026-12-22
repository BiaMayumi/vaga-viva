/* Interface. Todo texto entra por textContent, então nada digitado vira HTML. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var CHAVE = "vaga-viva-v2";
  var FAIXA = { alto: "risco alto", medio: "risco médio", baixo: "risco baixo" };
  var guardar = { ler: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, por: function (k, v) { try { localStorage.setItem(k, v); } catch (e) { /* navegação privada */ } } };

  function el(tag, props) {
    var n = document.createElement(tag);
    for (var k in props || {}) {
      if (k === "class") n.className = props[k];
      else if (k === "click") n.addEventListener("click", props[k]);
      else if (k === "largura") n.style.width = props[k] + "%";
      else n.setAttribute(k, props[k]);
    }
    for (var i = 2; i < arguments.length; i++) if (arguments[i] != null) n.append(arguments[i]);
    return n;
  }
  function trocar(alvo, filhos) { alvo.replaceChildren.apply(alvo, filhos); }
  var pct = function (x) { return Math.round(x * 100) + "%"; };
  var pct1 = function (x) { return (x * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "%"; };
  var num = function (x) { return Math.round(x).toLocaleString("pt-BR"); };

  /* Datas: "dia" conta dias úteis a partir de hoje, pulando fins de semana e feriados nacionais de data fixa. */
  var FERIADOS = ["1-1", "21-4", "1-5", "7-9", "12-10", "2-11", "15-11", "20-11", "25-12"];
  function data(dia) {
    var d = new Date(); d.setHours(12, 0, 0, 0);
    while (dia > 0) { d.setDate(d.getDate() + 1); if (d.getDay() % 6 && FERIADOS.indexOf(d.getDate() + "-" + (d.getMonth() + 1)) < 0) dia--; }
    return d;
  }
  function formatar(v, curto) {
    var d = data(v.dia), semana = d.toLocaleDateString("pt-BR", { weekday: curto ? "short" : "long" }).replace(".", "");
    var dm = d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
    var hora = v.hora.replace(/^0/, "").replace(":00", "h").replace(":", "h");
    if (curto === "lista") return "Dia: " + d.toLocaleDateString("pt-BR", { weekday: "long" }) + ", " + dm + "\nHora: " + hora + "\nLocal: " + v.unidade;
    return curto ? semana + " " + dm + ", " + hora : "na " + semana + ", " + dm + ", às " + hora + ", na " + (v.unidade);
  }

  /* Estado salvo só neste navegador; recomeça a cada dia para as datas fazerem sentido. */
  var app, quem;
  function iniciar(limpo) {
    var salvo = null;
    if (!limpo) { try { salvo = JSON.parse(guardar.ler(CHAVE)); } catch (e) { salvo = null; } }
    if (!salvo || !salvo.s || salvo.s.criado !== new Date().toDateString()) salvo = { s: window.dadosIniciais(), quem: "bruno" };
    app = REGRAS.criar(salvo.s, formatar); quem = salvo.quem;
  }

  function botao(id, texto, acao, claro) { return el("button", { type: "button", id: id, class: "botao mini" + (claro ? " claro" : ""), click: acao }, texto); }
  function abrir(pid, rolar) {
    quem = pid; desenhar();
    if (rolar && window.matchMedia("(max-width:1080px)").matches) $("celular").scrollIntoView({ block: "start" });
    var m = $("mensagens"); m.scrollTop = m.scrollHeight;
  }
  function agir(f) { f(); desenhar(); }

  function desenhar() {
    var foco = document.activeElement && document.activeElement.id, s = app.s;
    s.novas[quem] = false;
    passos(s); placar(s); agenda(s); fila(s); celular(s);
    trocar($("registro"), s.registro.length ? s.registro.slice(0, 40).map(function (r) { return el("li", {}, r.t, el("small", {}, new Date(r.q).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }))); }) : [el("li", {}, "Nada ainda. Envie um lembrete para começar.")]);
    guardar.por(CHAVE, JSON.stringify({ s: s, quem: quem }));
    if (foco && document.activeElement !== $(foco)) { if ($(foco)) $(foco).focus({ preventScroll: true }); else if (/^(lem|rap|passo)/.test(foco)) $("texto").focus({ preventScroll: true }); }
  }

  function passos(s) {
    var oferta = s.vagas.find(function (v) { return v.status === "oferecida"; }), quemRecebe = oferta && nome1(oferta.oferta);
    var liberou = s.vagas.some(function (v) { return v.liberada; }), encheu = s.vagas.some(function (v) { return v.reaproveitada; });
    var lista = [
      { ok: liberou, t: "1. Alguém desmarca", d: "Bruno tem um exame de vista e não vai poder ir.", b: function () { return botao("passo-1", "Bruno desmarca", function () { app.lembrar("a3"); app.responder("bruno", "Preciso cancelar"); abrir("bruno", true); }); } },
      { ok: encheu || !!oferta && !s.novas[oferta.oferta], t: "2. A fila é avisada sozinha", d: quemRecebe ? quemRecebe + " é a próxima pessoa da fila e já recebeu a mensagem." : "A próxima pessoa recebe a mensagem na hora.", b: function () { return oferta && botao("passo-2", "Abrir o celular de " + quemRecebe, function () { abrir(oferta.oferta, true); }); } },
      { ok: encheu, t: "3. A vaga é preenchida", d: "Um toque em “Sim, eu vou” e ela entra na agenda. Se não puder, a vaga segue para a próxima.", b: function () { return oferta && botao("passo-3", quemRecebe + " aceita", function () { var id = oferta.oferta; app.responder(id, "1"); abrir(id, true); }); } }
    ];
    var atual = lista.findIndex(function (p) { return !p.ok; });
    trocar($("passos"), lista.map(function (p, i) {
      return el("li", { class: p.ok ? "feito" : i === atual ? "agora" : "" }, el("div", {}, el("b", {}, p.t + (p.ok ? " (feito)" : "")), p.d), i === atual ? p.b() || null : null);
    }));
    var rafael = app.vaga("a1").status === "aguardando";
    trocar($("depois"), encheu ? ["Pronto: a vaga desmarcada já tem dono, sem ninguém da unidade precisar ligar. ", rafael ? "E se a pessoa só precisar de outro horário? " : "Siga pelos botões da agenda para testar outros casos.", rafael ? botao("passo-b", "Ver a troca de horário", function () { app.lembrar("a1"); app.responder("rafael", "Só consigo depois das 17h"); abrir("nair", true); }, true) : ""] : []);
  }
  function nome1(id) { return app.pessoa(id).nome.split(" ")[0]; }

  function placar(s) {
    var conta = function (f) { return s.vagas.filter(f).length; };
    trocar($("placar"), [["Vagas preenchidas pela fila", conta(function (v) { return v.reaproveitada; }), "bom"], ["Trocas de horário", s.trocas, "bom"], ["Presenças confirmadas", conta(function (v) { return v.status === "confirmado"; })], ["Vagas vazias", conta(function (v) { return v.status === "livre"; })]]
      .map(function (x) { return el("div", { class: x[2] || "" }, el("dt", {}, x[0]), el("dd", {}, x[1])); }));
  }

  function agenda(s) {
    var linhas = s.vagas.filter(function (v) { return v.status !== "reserva"; }).sort(function (a, b) { return a.dia - b.dia || a.hora.localeCompare(b.hora); });
    trocar($("agenda"), linhas.map(function (v) {
      var p = v.pessoa && app.pessoa(v.pessoa), meio, acoes = [], pedido = app.pedidoPara(v.id), TIPO = { primeira: "primeira consulta", retorno: "consulta de retorno", exame: "exame de vista" };
      function registrar(sim, texto) { acoes.push(botao((sim ? "sim-" : "nao-") + v.id, texto, function () { app.registrar(v.id, sim); desenhar(); }, true)); }
      if (pedido) meio = el("div", {}, "Recebeu um pedido de troca. Se não aceitar, nada muda.");
      else if (v.status === "trocando") meio = el("div", {}, "Esperando " + app.pessoa(app.vaga(v.troca).pessoa).nome + " responder ao pedido de troca");
      else if (p && v.status !== "confirmado") {
        var r = app.risco(v);
        meio = el("div", { class: "chance " + r.faixa }, pct(r.p) + ", " + FAIXA[r.faixa] + " de falta", el("span", { class: "trilho" }, el("i", { largura: r.p * 100 })), el("small", {}, r.lembretes.length === 1 ? "1 lembrete planejado" : r.lembretes.length + " lembretes planejados"));
      } else meio = el("div", {}, v.trocada ? "Horário trocado com outra pessoa" : v.reaproveitada ? "Vaga preenchida pela fila" : v.remarcada ? "Escolheu um horário livre" : v.status === "confirmado" ? "Vai comparecer" : v.status === "oferecida" ? "Reservada para " + app.pessoa(v.oferta).nome + ", que já recebeu a mensagem" : "Sem interessados na fila");
      if (v.status === "aguardando" && p.semMensagem) { registrar(true, "Confirmou na visita"); registrar(false, "Não pode ir"); }
      else if (pedido) acoes.push("Aguardando resposta");
      else if (v.status === "aguardando") acoes.push(botao("lem-" + v.id, "Enviar lembrete", function () { app.lembrar(v.id); abrir(p.id, true); }, true));
      else if (v.status === "avisado") acoes.push(p.semMensagem || p.chamar ? "Equipe deve ligar" : "Aguardando resposta");
      else if (v.status === "confirmado") acoes.push(el("span", { class: "ok" }, "Confirmado"));
      else if (v.status === "livre") acoes.push("Livre para encaixe");
      else { registrar(true, "Aceitou por telefone"); registrar(false, v.status === "oferecida" ? "4h sem resposta" : "Não respondeu"); }
      return el("li", { class: v.reaproveitada || v.trocada || v.status === "oferecida" ? "salva" : "" }, el("div", {}, el("b", {}, p ? p.nome : "Vaga liberada"), el("small", {}, formatar(v, true) + ", " + TIPO[v.tipo]), p ? el("small", {}, p.semMensagem ? "Contato: agente de saúde" : "Contato: " + p.canal) : null), meio, el("div", { class: "acoes" }, ...acoes));
    }));
  }

  function fila(s) {
    trocar($("fila"), s.fila.slice().sort(function (a, b) { return b.tipo.localeCompare(a.tipo) || b.dias - a.dias; }).map(function (f, i, l) {
      var pos = l.slice(0, i).filter(function (o) { return o.tipo === f.tipo; }).length + 1;
      return el("li", {}, el("b", {}, app.pessoa(f.pessoa).nome), el("small", {}, pos + "º na fila de " + (f.tipo === "exame" ? "exame de vista" : "consulta") + ", espera há " + f.dias + " dias"));
    }));
  }

  function celular(s) {
    trocar($("quem"), Object.values(s.pessoas).filter(function (p) { return p.canal !== "agente"; }).map(function (p) { var o = el("option", { value: p.id }, p.nome + (s.novas[p.id] ? " (mensagem nova)" : "")); o.selected = p.id === quem; return o; }));
    var canal = app.pessoa(quem).canal; $("canal").textContent = canal + " simulado"; $("celular").classList.toggle("sms", canal === "SMS");
    var c = s.conversas[quem] || [], ult = c[c.length - 1];
    var chave = quem + c.length;
    if ($("mensagens").dataset.chave !== chave) {
      trocar($("mensagens"), c.length ? c.map(function (m) { return el("p", { class: m.de }, m.t); }) : [el("p", { class: "vazio" }, "Nenhuma mensagem ainda. Envie um lembrete pela agenda da unidade.")]);
      $("mensagens").dataset.chave = chave; $("mensagens").scrollTop = $("mensagens").scrollHeight;
    }
    trocar($("rapidas"), ult && ult.de === "sus" && s.contexto[quem] ? ult.op.map(function (o) { return el("button", { type: "button", id: "rap-" + o[0], click: function () { enviar(o[0], o[1]); } }, o[0] + ". " + o[1]); }) : []);
    $("bt-ouvir").hidden = !("speechSynthesis" in window) || !c.length;
    $("texto").disabled = !c.length; document.querySelector("#escrever button").disabled = !c.length;
  }
  function enviar(t) { agir(function () { app.responder(quem, t); }); }

  $("quem").addEventListener("change", function () { abrir(this.value); });
  $("escrever").addEventListener("submit", function (e) { e.preventDefault(); var t = $("texto").value.trim(); if (!t) return; $("texto").value = ""; enviar(t); });
  $("bt-reiniciar").addEventListener("click", function () { iniciar(true); $("mensagens").dataset.chave = ""; desenhar(); });
  $("bt-ouvir").addEventListener("click", function () {
    var c = (app.s.conversas[quem] || []).filter(function (m) { return m.de === "sus"; }).pop(); if (!c) return;
    var f = new SpeechSynthesisUtterance(c.t + " " + c.op.map(function (o) { return o[0] + ", " + o[1]; }).join(". ")); f.lang = "pt-BR"; f.rate = 0.95;
    speechSynthesis.cancel(); speechSynthesis.speak(f);
  });

  /* Previsão */
  function lerRisco() {
    var ant = Math.max(0, +$("f-anteriores").value || 0);
    return { vinculo: $("f-vinculo").value, tipo: $("f-tipo").value, turno: $("f-turno").value, antecedencia: +$("f-ant").value, anteriores: ant, faltas: Math.min(ant, Math.max(0, +$("f-faltas").value || 0)) };
  }
  function risco() {
    var d = lerRisco(), r = REGRAS.prever(d), max = Math.max.apply(null, r.motivos.map(function (m) { return Math.abs(m.v); }).concat(0.01));
    $("o-ant").textContent = d.antecedencia + (d.antecedencia === 1 ? " dia" : " dias");
    var nos = [el("p", { class: "grande-n " + r.faixa }, pct(r.p)), el("p", {}, "de chance de faltar: ", el("b", { class: r.faixa }, FAIXA[r.faixa])),
      el("h3", {}, r.lembretes.length === 1 ? "Recebe 1 lembrete" : "Recebe " + r.lembretes.length + " lembretes"), el("p", {}, r.lembretes.join(", ")), el("h3", {}, "O que mais pesou")];
    r.motivos.forEach(function (m) { nos.push(el("div", { class: "motivo" }, m.nome, el("b", { class: m.v > 0 ? "alto" : "baixo" }, m.v > 0 ? "aumenta" : "diminui"), el("span", { class: "trilho " + (m.v > 0 ? "alto" : "baixo") }, el("i", { largura: Math.abs(m.v) / max * 100 })))); });
    if (!r.motivos.length) nos.push(el("p", {}, "Nada se destacou: este é o caso de referência."));
    if (REGRAS.trabalha(d.vinculo) && d.turno === "comercial") {
      var o = REGRAS.prever(Object.assign({}, d, { turno: "alternativo" }));
      nos.push(el("p", { class: "dica" }, "Depois das 17h, a chance de falta estimada cairia de " + pct(r.p) + " para " + pct(o.p) + "."));
    }
    trocar($("resultado"), nos);
  }

  /* Conta da cidade. Médias mensais calculadas a partir dos balanços citados na página. */
  var EXEMPLOS = { campo: [4452, 26.9], pocos: [11895, 18.2], cuiaba: [9432, 38.7] };
  function cidade() {
    var e = { agendados: Math.max(0, +$("c-ag").value || 0), taxa: $("c-taxa").value / 100, avisam: $("c-av").value / 100, trocam: $("c-tr").value / 100, reaproveitam: $("c-re").value / 100 }, r = REGRAS.cidade(e);
    $("o-taxa").textContent = pct1(e.taxa); $("o-av").textContent = pct(e.avisam); $("o-tr").textContent = pct(e.trocam); $("o-re").textContent = pct(e.reaproveitam);
    var partes = [["b1", r.fila, "preenchidas por quem está na fila"], ["b2", r.trocas, "resolvidas com troca de horário"], ["b3", r.vazias, "avisadas, mas ainda vazias"], ["b4", r.semAviso, "perdidas sem aviso"]];
    trocar($("conta"), [el("p", { class: "grande-n" }, num(r.salvas)), el("p", { class: "linha" }, "vagas aproveitadas por mês, das " + num(r.faltas) + " que hoje se perdem"),
      el("div", { class: "barra", "aria-hidden": "true" }, ...partes.map(function (p) { return el("i", { class: p[0], largura: r.faltas ? p[1] / r.faltas * 100 : 0 }); })),
      el("ul", { class: "chaves" }, ...partes.map(function (p) { return el("li", {}, el("i", { class: p[0] }), el("span", {}, el("b", {}, num(p[1])), " " + p[2])); }))]);
    document.querySelectorAll("[data-ex]").forEach(function (b) { var x = EXEMPLOS[b.dataset.ex]; b.setAttribute("aria-pressed", x[0] === e.agendados && x[1] === +$("c-taxa").value); });
  }
  document.querySelectorAll("[data-ex]").forEach(function (b) { b.addEventListener("click", function () { var x = EXEMPLOS[b.dataset.ex]; $("c-ag").value = x[0]; $("c-taxa").value = x[1]; cidade(); }); });
  $("form-risco").addEventListener("input", risco); $("form-cidade").addEventListener("input", cidade);
  ["form-risco", "form-cidade"].forEach(function (f) { $(f).addEventListener("submit", function (e) { e.preventDefault(); }); });

  /* Acessibilidade */
  [["bt-letra", "grande"], ["bt-contraste", "contraste"]].forEach(function (x) {
    function por(v) { document.documentElement.classList.toggle(x[1], v); $(x[0]).setAttribute("aria-pressed", v); guardar.por("vv-" + x[1], v ? "1" : ""); }
    por(guardar.ler("vv-" + x[1]) === "1");
    $(x[0]).addEventListener("click", function () { por(!document.documentElement.classList.contains(x[1])); $("mensagens").scrollTop = $("mensagens").scrollHeight; });
  });

  var m = MODELO.metricas;
  $("m-n").textContent = num(m.treino); $("m-t").textContent = num(m.teste); $("m-auc").textContent = m.auc.toLocaleString("pt-BR");
  iniciar(); desenhar(); risco(); cidade();
})();
