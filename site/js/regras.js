/* Regras do Vaga Viva: previsão, leitura das respostas, troca de horários e fila.
   Este arquivo não mexe na tela, por isso também roda nos testes (Node). */
(function (raiz) {
  "use strict";
  var MODELO = raiz.MODELO || (typeof require === "function" ? require("./modelo.js") : null);

  /* ---------- 1. Previsão de falta ---------- */
  function trabalha(v) { return v === "clt" || v === "autonomo"; }

  function variaveis(d) {
    return {
      vinculo_clt: +(d.vinculo === "clt"),
      vinculo_autonomo: +(d.vinculo === "autonomo"),
      vinculo_estudante: +(d.vinculo === "estudante"),
      vinculo_sem_trabalho: +(d.vinculo === "sem_trabalho"),
      antecedencia: d.antecedencia / 30,
      historico: (d.faltas + 1) / (d.anteriores + 5),
      tipo_primeira: +(d.tipo === "primeira"),
      tipo_exame: +(d.tipo === "exame"),
      trabalha_em_turno_alternativo: +(d.turno === "alternativo" && trabalha(d.vinculo))
    };
  }
  function probabilidade(x) {
    var z = MODELO.intercepto;
    for (var k in MODELO.pesos) z += MODELO.pesos[k] * x[k];
    return 1 / (1 + Math.exp(-z));
  }
  function faixa(p) {
    return p >= MODELO.limiares.alto ? "alto" : p >= MODELO.limiares.medio ? "medio" : "baixo";
  }
  var LEMBRETES = {
    baixo: ["1 dia antes"],
    medio: ["2 dias antes", "1 dia antes"],
    alto: ["7 dias antes", "2 dias antes", "1 dia antes"]
  };
  /* Quanto cada informação empurra o risco, em comparação com um caso de referência:
     pessoa aposentada, retorno marcado há 7 dias, sem histórico na rede. */
  function motivos(d) {
    var x = variaveis(d), w = MODELO.pesos;
    var lista = [
      { nome: "Situação de trabalho", v: w.vinculo_clt * x.vinculo_clt + w.vinculo_autonomo * x.vinculo_autonomo + w.vinculo_estudante * x.vinculo_estudante + w.vinculo_sem_trabalho * x.vinculo_sem_trabalho },
      { nome: "Tempo de espera até a data", v: w.antecedencia * (x.antecedencia - 7 / 30) },
      { nome: "Histórico de faltas", v: w.historico * (x.historico - 1 / 5) },
      { nome: "Tipo de atendimento", v: w.tipo_primeira * x.tipo_primeira + w.tipo_exame * x.tipo_exame },
      { nome: "Horário fora do expediente", v: w.trabalha_em_turno_alternativo * x.trabalha_em_turno_alternativo }
    ];
    return lista.filter(function (m) { return Math.abs(m.v) > 0.03; })
      .sort(function (a, b) { return Math.abs(b.v) - Math.abs(a.v); });
  }
  function prever(d) {
    var p = probabilidade(variaveis(d)), f = faixa(p);
    return { p: p, faixa: f, lembretes: LEMBRETES[f], motivos: motivos(d) };
  }

  /* ---------- 2. Leitura do que a pessoa escreve ---------- */
  function limpar(t) {
    return t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  }
  function entender(texto) {
    var t = limpar(texto);
    if (/dor (forte )?no peito|falta de ar|desmai|sangr|convuls|infart|\bavc\b|suicid|me matar|emergencia|urgente|urgencia/.test(t)) return "urgencia";
    if (/^(sair|parar)$|nao quero (mais )?receber/.test(t)) return "sair";
    if (/^[1-9]$/.test(t)) return t;
    if (/atendente|falar com|equipe|pessoa de verdade|humano|ajuda/.test(t)) return "4";
    var achou = [];
    if (/remarc|reagend|outr[oa] (dia|data|hora|horario)|mudar|trocar|adiar/.test(t)) achou.push("2");
    if (/cancel|desist|desmarc|nao (preciso|quero) mais/.test(t)) achou.push("3");
    var negou = /\bnao (vou|posso|consigo|da|vai dar|poderei|conseguirei|confirmo|tenho como|irei|aceito|quero trocar)\b|trabalh|imprevisto|\bnao$|^nao\b/.test(t);
    if (!negou && /confirm|\bsim\b|\bvou\b|estarei|pode ser|\bok\b|\bquero\b|aceito|combinado|\birei\b/.test(t) && !achou.length) achou.push("1");
    else if (/confirm/.test(t) && achou.length) achou.push("1");
    if (achou.length > 1) return "duvida";      // pedidos misturados: perguntar é mais seguro
    if (achou.length === 1) return achou[0];
    return negou ? "naoposso" : "duvida";
  }

  /* Período que a pessoa diz preferir. Só vale quando ela afirma, não quando nega
     ("não posso de manhã" não quer dizer que prefere a manhã). */
  function periodoPreferido(texto, direto) {
    var t = limpar(texto);
    if (!direto && !/\bso (posso|consigo|da)\b|prefiro|melhor|pode ser|\bdepois d|\bapos\b/.test(t)) return null;
    if (/noite|depois d[aeo]s? (17|18|5|6|trabalho|expediente|servico)|apos (as )?(17|18|o trabalho|o expediente)|fim do dia/.test(t)) return "noite";
    if (/\bmanha\b|\bcedo\b/.test(t)) return "manha";
    if (/\btarde\b|depois do almoco/.test(t)) return "tarde";
    return null;
  }

  /* ---------- 3. Agenda, conversa, troca e fila ---------- */
  var PERIODOS = { manha: "de manhã", tarde: "à tarde", noite: "depois das 17h" };
  function periodo(hora) { var h = parseInt(hora, 10); return h < 12 ? "manha" : h < 17 ? "tarde" : "noite"; }
  function grupo(tipo) { return tipo === "exame" ? "exame" : "consulta"; }
  var ATIVA = ["aguardando", "avisado", "confirmado"];

  /* Quem pode trocar com a vaga v, para a pessoa ir no período pedido.
     Regras de proteção:
     - mesmo serviço e mesma unidade;
     - só quem aceitou receber pedidos de troca e disse que pode no período;
     - quem ajuda nunca espera mais: a nova data é igual ou anterior à dela;
     - casos com prioridade clínica ficam fora;
     - o risco de falta não entra na conta. */
  function candidatosTroca(s, v, per) {
    return s.vagas.filter(function (o) {
      var p = o.pessoa && s.pessoas[o.pessoa];
      return p && o.id !== v.id && ATIVA.indexOf(o.status) >= 0 && !o.trocada && !o.prioridade && !v.prioridade &&
        grupo(o.tipo) === grupo(v.tipo) && o.unidade === v.unidade && periodo(o.hora) === per && o.dia >= v.dia &&
        p.aceitaTroca && !p.semMensagem && p.pode.indexOf(periodo(v.hora)) >= 0 &&
        (v.recusasTroca || []).indexOf(p.id) < 0 &&
        !s.vagas.some(function (x) { return x.troca === o.id; });
    }).sort(function (a, b) { return a.dia - b.dia || a.hora.localeCompare(b.hora); });
  }

  function criar(dados, formatar) {
    var s = dados;              // estado simples, que pode ser salvo como JSON
    var respondendo = null;     // quem escreveu agora sempre recebe resposta

    function pessoa(id) { return s.pessoas[id]; }
    function nome(id) { return pessoa(id).nome; }
    function vaga(id) { return s.vagas.find(function (v) { return v.id === id; }); }
    function anotar(t) { s.registro.unshift({ q: Date.now(), t: t }); }
    function dizer(pid, texto, opcoes) {
      if (pessoa(pid).semMensagem && respondendo !== pid) return;
      (s.conversas[pid] = s.conversas[pid] || []).push({ de: "sus", t: texto, op: opcoes || [], q: Date.now() });
      s.novas[pid] = true;
    }
    function risco(v) {
      var p = pessoa(v.pessoa);
      return prever({ vinculo: p.vinculo, faltas: p.faltas, anteriores: p.anteriores, antecedencia: v.antecedencia, tipo: v.tipo, turno: periodo(v.hora) === "noite" ? "alternativo" : "comercial" });
    }
    function oi(p) { return "Oi, " + p.nome.split(" ")[0] + "! Aqui é o Vaga Viva, da rede de saúde.\n\n"; }
    var MENU = [["1", "Vou"], ["2", "Preciso de outro horário"], ["3", "Cancelar"], ["4", "Falar com a equipe"]];
    var QUER = [["1", "Sim, eu vou"], ["2", "Não posso"]];
    var TOPA = [["1", "Aceito trocar"], ["2", "Prefiro manter"]];

    function pedidoPara(vid) { return s.vagas.find(function (x) { return x.troca === vid; }); }
    function lembrar(vid) {
      var v = vaga(vid), p = pessoa(v.pessoa);
      if (p.semMensagem || v.status !== "aguardando" || pedidoPara(vid)) return false;
      v.status = "avisado"; s.contexto[p.id] = { modo: "lembrete", vaga: vid };
      dizer(p.id, oi(p) + "Seu atendimento está chegando:\n\n" + formatar(v, "lista") + "\n\nVocê consegue ir? Se não der, eu ajudo a achar outro horário.", MENU);
      anotar("Lembrete enviado para " + p.nome + ".");
      return true;
    }
    function chamarEquipe(p, inicio) {
      p.chamar = true;
      dizer(p.id, (inicio ? inicio + " " : "") + "Pedi para uma pessoa da equipe falar com você. Seu horário continua guardado.");
      anotar(p.nome + " vai receber contato da equipe.");
    }
    function confirmar(v) {
      v.status = "confirmado"; s.contexto[v.pessoa] = { modo: "lembrete", vaga: v.id };
      dizer(v.pessoa, "Presença confirmada! Esperamos você " + formatar(v) + ".\n\nSe algo mudar, é só escrever aqui.");
      anotar(nome(v.pessoa) + " confirmou presença.");
    }

    /* --- Plano A: troca entre pacientes --- */
    function perguntarPeriodo(v, inicio) {
      s.contexto[v.pessoa] = { modo: "periodo", vaga: v.id };
      dizer(v.pessoa, inicio + " Qual período dá certo para você? Seu horário atual só muda quando você tiver outro.",
        [["1", "De manhã"], ["2", "À tarde"], ["3", "Depois das 17h"], ["4", "Falar com a equipe"]]);
    }
    function buscarTroca(v, per, continuando) {
      var o = candidatosTroca(s, v, per)[0], p = pessoa(v.pessoa);
      v.quer = per;
      if (!o) return oferecerDatas(v, per, continuando ? "Ninguém pôde trocar desta vez." : "Não achei uma troca nesse período.");
      var ajuda = pessoa(o.pessoa), dias = o.dia - v.dia;
      if (v.status !== "trocando") v.antes = v.status;
      v.status = "trocando"; v.troca = o.id;
      s.contexto[p.id] = { modo: "espera", vaga: v.id };
      if (!continuando) dizer(p.id, "Achei alguém que talvez possa trocar com você. Já perguntei e aviso assim que tiver resposta.\n\nEnquanto isso, seu horário continua guardado.", [["3", "Desistir e cancelar"]]);
      s.contexto[ajuda.id] = { modo: "troca", vaga: o.id, pedido: v.id };
      dizer(ajuda.id, oi(ajuda) + "Uma pessoa não consegue ir no horário dela e precisa de um horário " + PERIODOS[per] + ", como o seu.\n\nSeu horário: " + formatar(o) + ".\nHorário oferecido: " + formatar(v) + ".\n\n" +
        (dias > 0 ? "Seu atendimento seria mais cedo. " : "") + "Você aceita trocar? Se preferir manter, nada muda para você.", TOPA);
      anotar("Pedido de troca enviado para " + ajuda.nome + ".");
    }
    function soltarAjuda(v) {
      var o = vaga(v.troca); v.troca = null;
      s.contexto[o.pessoa] = { modo: "lembrete", vaga: o.id };
      return o;
    }
    function aceitarTroca(v) {
      var o = soltarAjuda(v), pede = v.pessoa, ajuda = o.pessoa, tipo = v.tipo;
      v.pessoa = ajuda; o.pessoa = pede; v.tipo = o.tipo; o.tipo = tipo;
      [v, o].forEach(function (x) { x.status = "confirmado"; x.trocada = true; s.contexto[x.pessoa] = { modo: "lembrete", vaga: x.id }; });
      s.trocas++;
      dizer(ajuda, "Troca feita, muito obrigado! Seu novo horário é " + formatar(v) + ".\n\nVocê ajudou outra pessoa a não perder o atendimento.");
      dizer(pede, "Deu certo! Alguém trocou com você. Seu novo horário é " + formatar(o) + ".\n\nSe algo mudar, é só escrever aqui.");
      anotar(nome(pede) + " e " + nome(ajuda) + " trocaram de horário. Nenhuma vaga ficou vazia.");
    }
    function recusarTroca(v, semResposta) {
      var o = soltarAjuda(v), id = o.pessoa;
      (v.recusasTroca = v.recusasTroca || []).push(id);
      dizer(id, (semResposta ? "Como não tive resposta, mantive seu horário: " : "Sem problema! Seu horário continua o mesmo: ") + formatar(o) + ".");
      anotar(nome(id) + (semResposta ? " não respondeu ao pedido" : " preferiu manter o horário") + ". Nada muda para essa pessoa.");
      buscarTroca(v, v.quer, true);
    }
    function desfazerPedido(v) {
      var o = soltarAjuda(v); v.status = v.antes || "avisado";
      dizer(o.pessoa, "A troca não é mais necessária. Seu horário continua o mesmo: " + formatar(o) + ".");
    }

    /* --- Plano B: horário livre --- */
    function oferecerDatas(v, per, inicio) {
      var p = pessoa(v.pessoa);
      if (v.status === "trocando") v.status = v.antes || "avisado";
      var ops = s.vagas.filter(function (o) { return o.status === "reserva" && grupo(o.tipo) === grupo(v.tipo) && o.unidade === v.unidade; })
        .sort(function (a, b) { return (periodo(b.hora) === per) - (periodo(a.hora) === per) || a.dia - b.dia || a.hora.localeCompare(b.hora); }).slice(0, 3);
      if (!ops.length) { s.contexto[p.id] = { modo: "lembrete", vaga: v.id }; return chamarEquipe(p, inicio + " Também não há horário livre agora."); }
      s.contexto[p.id] = { modo: "escolher", vaga: v.id, opcoes: ops.map(function (o) { return o.id; }) };
      dizer(p.id, inicio + " Mas há horários livres. Algum serve?", ops.map(function (o, i) { return [String(i + 1), formatar(o, true)]; }).concat([["9", "Nenhum serve"]]));
    }
    function remarcar(v, nova) {
      var p = pessoa(v.pessoa);
      nova.pessoa = p.id; nova.status = "confirmado"; nova.antecedencia = nova.dia; nova.tipo = v.tipo; nova.remarcada = true;
      s.contexto[p.id] = { modo: "lembrete", vaga: nova.id };
      dizer(p.id, "Pronto! Seu novo horário é " + formatar(nova) + ".\n\nA vaga antiga vai para quem está na fila. Obrigado por avisar!");
      anotar(p.nome + " remarcou para " + formatar(nova, true) + "."); liberar(v, "remarcação");
    }

    /* --- Plano C: fila de espera, por ordem de chegada --- */
    function cancelar(v) {
      var p = pessoa(v.pessoa);
      if (v.status === "trocando") desfazerPedido(v);
      s.contexto[p.id] = null;
      dizer(p.id, "Cancelado. Obrigado por avisar: a vaga vai para quem está na fila.\n\nPara marcar de novo, procure sua unidade de saúde.");
      liberar(v, "cancelamento");
    }
    function liberar(v, motivo) {
      v.recusas = [v.pessoa]; v.pessoa = null; v.liberada = true; v.trocada = false; v.remarcada = false; v.reaproveitada = false;
      anotar("Vaga " + formatar(v, true) + " liberada (" + motivo + ")."); proximoDaFila(v);
    }
    function proximoDaFila(v) {
      var item = s.fila.filter(function (f) {
        return f.tipo === grupo(v.tipo) && v.recusas.indexOf(f.pessoa) < 0 && !s.vagas.some(function (o) { return o.oferta === f.pessoa; });
      }).sort(function (a, b) { return b.dias - a.dias; })[0];
      if (!item) { v.status = "livre"; v.oferta = null; anotar("Ninguém mais na fila para esta vaga. Ela fica para encaixe na recepção."); return; }
      var p = pessoa(item.pessoa);
      v.status = "oferecida"; v.oferta = p.id;
      if (p.semMensagem) { anotar("Vaga reservada para " + p.nome + ". O contato é por ligação ou visita."); return; }
      s.contexto[p.id] = { modo: "oferta", vaga: v.id };
      dizer(p.id, oi(p) + "Boa notícia: chegou a sua vez!\n\n" + formatar(v, "lista") + "\n\nVocê consegue ir? Responda com calma, em até 4 horas.\n\nSe não puder, tudo bem. Você continua na fila, no mesmo lugar.", QUER);
      anotar("Mensagem automática para " + p.nome + ", a próxima pessoa da fila.");
    }
    function aceitar(v) {
      var p = pessoa(v.oferta);
      s.fila = s.fila.filter(function (f) { return !(f.pessoa === p.id && f.tipo === grupo(v.tipo)); });
      v.pessoa = p.id; v.oferta = null; v.status = "confirmado"; v.reaproveitada = true; v.antecedencia = v.dia;
      s.contexto[p.id] = { modo: "lembrete", vaga: v.id };
      dizer(p.id, "Combinado! Esperamos você:\n\n" + formatar(v, "lista") + "\n\nLeve um documento com foto e o Cartão SUS.");
      anotar(p.nome + " aceitou a vaga e saiu da fila.");
    }
    function recusar(v, semResposta) {
      var p = pessoa(v.oferta); v.recusas.push(p.id); s.contexto[p.id] = null; v.oferta = null;
      dizer(p.id, semResposta ? "Não recebi sua resposta desta vez, e tudo bem. Você continua na fila, no mesmo lugar. Aviso quando chegar outra oportunidade." : "Tudo bem, obrigado por avisar! Você continua na fila, no mesmo lugar. Aviso quando chegar outra oportunidade.");
      anotar(p.nome + (semResposta ? " não respondeu" : " não pôde") + " e continua na mesma posição da fila.");
      proximoDaFila(v);
    }

    function tratar(pid, texto) {
      var p = pessoa(pid), c = s.contexto[pid], acao = entender(texto), cru = limpar(texto);
      (s.conversas[pid] = s.conversas[pid] || []).push({ de: "eu", t: texto, q: Date.now() });
      if (acao === "urgencia") {
        dizer(pid, "Eu não consigo avaliar sintomas. Se for uma emergência, ligue agora para o SAMU: 192. Você também pode ir à UPA ou ao pronto-socorro mais próximo.\n\nSe estiver em sofrimento emocional, o CVV atende no 188, 24 horas.");
        p.chamar = true; anotar(p.nome + " citou uma possível urgência. Equipe avisada."); return;
      }
      if (acao === "sair") {
        if (c && c.modo === "troca") recusarTroca(vaga(c.pedido), false);
        p.semMensagem = true;
        dizer(pid, "Tudo bem, não envio mais mensagens. Seu atendimento e seu lugar na fila não mudam: a equipe entra em contato quando precisar.");
        anotar(p.nome + " não quer mais mensagens. O contato passa a ser por ligação ou visita."); return;
      }
      if (!c) { dizer(pid, "Não encontrei um atendimento em aberto para você por aqui. Se precisar, procure sua unidade de saúde."); return; }
      var v = vaga(c.vaga), naoPode = acao === "2" || acao === "3" || acao === "naoposso";
      if (acao === "4") return chamarEquipe(p);

      if (c.modo === "troca") {
        var pedido = vaga(c.pedido);
        if (acao === "1" || /troc|topo/.test(cru) && !/\bnao\b/.test(cru)) return aceitarTroca(pedido);
        if (naoPode || /mant|prefiro o meu/.test(cru)) return recusarTroca(pedido, false);
        return dizer(pid, "Não entendi. Você aceita trocar de horário?", TOPA);
      }
      if (c.modo === "oferta") {
        if (acao === "1") return aceitar(v);
        if (naoPode) return recusar(v, false);
        return dizer(pid, "Desculpe, não entendi. Você consegue ir?", QUER);
      }
      if (c.modo === "espera") {
        if (acao === "3") return cancelar(v);
        if (acao === "1") { desfazerPedido(v); return confirmar(v); }
        return dizer(pid, "Ainda estou esperando a resposta da outra pessoa. Seu horário continua guardado.", [["1", "Vou no meu horário"], ["3", "Desistir e cancelar"]]);
      }
      if (c.modo === "periodo") {
        var per = { "1": "manha", "2": "tarde", "3": "noite" }[cru] || periodoPreferido(texto, !/\bnao\b/.test(cru));
        if (per) return buscarTroca(v, per);
        if (acao === "3") return cancelar(v);
        return perguntarPeriodo(v, "Não entendi.");
      }
      if (c.modo === "escolher") {
        var nova = /^[1-3]$/.test(cru) && vaga(c.opcoes[+cru - 1]);
        if (nova && nova.status === "reserva") return remarcar(v, nova);
        if (nova) return oferecerDatas(v, v.quer, "Esse horário acabou de ser ocupado.");
        c.modo = "lembrete";
        if (acao === "9" || acao === "naoposso") return chamarEquipe(p, "Entendi.");
        if (acao === "3") return cancelar(v);
        return dizer(pid, "Não entendi. O que você prefere fazer?", MENU);
      }
      if (acao === "1") return confirmar(v);
      if (acao === "3") return cancelar(v);
      var ja = periodoPreferido(texto);
      if (ja) return buscarTroca(v, ja);
      if (acao === "2") return perguntarPeriodo(v, "Claro!");
      if (acao === "naoposso") return perguntarPeriodo(v, "Sem problema, acontece.");
      dizer(pid, "Não entendi. O que você prefere fazer?", MENU);
    }

    return {
      s: s, pessoa: pessoa, vaga: vaga, risco: risco, lembrar: lembrar, pedidoPara: pedidoPara,
      responder: function (pid, texto) { respondendo = pid; try { tratar(pid, texto); } finally { respondendo = null; } },
      /* Respostas que a equipe registra depois de uma ligação ou visita. */
      registrar: function (vid, sim) {
        var v = vaga(vid);
        if (v.status === "oferecida") return sim ? aceitar(v) : recusar(v, true);
        if (v.status === "trocando") return sim ? aceitarTroca(v) : recusarTroca(v, true);
        return sim ? confirmar(v) : cancelar(v);
      }
    };
  }

  /* ---------- 4. Conta para qualquer cidade ---------- */
  function cidade(e) {
    var faltas = e.agendados * e.taxa, avisam = faltas * e.avisam, trocas = avisam * e.trocam, fila = (avisam - trocas) * e.reaproveitam;
    return { faltas: faltas, avisam: avisam, trocas: trocas, fila: fila, salvas: trocas + fila, vazias: avisam - trocas - fila, semAviso: faltas - avisam };
  }

  var R = { variaveis: variaveis, probabilidade: probabilidade, faixa: faixa, prever: prever, entender: entender, criar: criar, cidade: cidade, trabalha: trabalha, periodo: periodo, periodoPreferido: periodoPreferido, candidatosTroca: candidatosTroca };
  if (typeof module !== "undefined" && module.exports) module.exports = R;
  raiz.REGRAS = R;
})(typeof window !== "undefined" ? window : globalThis);
