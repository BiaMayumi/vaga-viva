// node --test testes/*.test.js
const { test } = require("node:test");
const assert = require("node:assert/strict");
const R = require("../site/js/regras.js");
const dados = require("../site/js/dados.js");
const casos = require("./casos.json");

const novo = () => R.criar(dados(), v => `[${v.dia} ${v.hora}]`);
const ultima = (a, p) => a.s.conversas[p].at(-1);
const pedirNoite = a => { a.lembrar("a1"); a.responder("rafael", "Não vou conseguir, tenho trabalho"); a.responder("rafael", "Depois das 17h"); };
// Ninguém pode ficar com duas vagas, sumir da agenda ou estar na agenda e na fila do mesmo serviço.
const integra = a => {
  const donos = a.s.vagas.filter(v => v.pessoa).map(v => v.pessoa);
  assert.equal(new Set(donos).size, donos.length);
  for (const f of a.s.fila) assert.ok(!donos.includes(f.pessoa));
};

test("JavaScript chega às mesmas probabilidades do scikit-learn", () => {
  for (const c of casos) assert.ok(Math.abs(R.probabilidade(c.x) - c.p) < 1e-4);
});
test("entende respostas livres", () => {
  const esperado = {
    "1": "1", "Sim, confirmo": "1", "vou sim": "1", "quero remarcar": "2", "dá pra mudar o dia?": "2", "pode cancelar": "3", "não preciso mais": "3",
    "Não vou conseguir, tenho trabalho": "naoposso", "não vou confirmar": "naoposso", "quero falar com atendente": "4", "não quero cancelar, confirmo": "duvida",
    "não vou, estou com falta de ar": "urgencia", "SAIR": "sair", "banana": "duvida", "não aceito": "naoposso"
  };
  for (const [t, e] of Object.entries(esperado)) assert.equal(R.entender(t), e, t);
  assert.equal(R.periodoPreferido("não posso, só consigo depois das 17h"), "noite");
  assert.equal(R.periodoPreferido("não posso de manhã"), null);
});
test("troca: os dois mudam de horário e nenhuma vaga fica vazia", () => {
  const a = novo(); pedirNoite(a);
  assert.equal(a.vaga("a1").pessoa, "rafael", "nada muda antes do aceite"); assert.equal(a.s.contexto.nair.modo, "troca");
  a.responder("nair", "aceito");
  assert.equal(a.vaga("a1").pessoa, "nair"); assert.equal(a.vaga("a6").pessoa, "rafael");
  assert.equal(a.vaga("a6").tipo, "primeira"); assert.equal(a.s.trocas, 1);
  assert.ok(a.s.vagas.every(v => !["livre", "oferecida"].includes(v.status))); integra(a);
});
test("quem ajuda nunca passa a esperar mais, e só entra quem aceitou", () => {
  const a = novo(); const ids = R.candidatosTroca(a.s, a.vaga("a1"), "noite").map(v => v.id);
  assert.deepEqual(ids, ["a6", "a8"]);                                   // Júlia (a4) não aceita trocas
  assert.deepEqual(R.candidatosTroca(a.s, a.vaga("a8"), "manha"), []);   // todos teriam de esperar mais
  a.vaga("a6").prioridade = true; assert.deepEqual(R.candidatosTroca(a.s, a.vaga("a1"), "noite").map(v => v.id), ["a8"]);
});
test("recusas passam adiante e terminam em horário livre, sem perder o atual", () => {
  const a = novo(); pedirNoite(a); a.responder("nair", "prefiro manter"); assert.equal(a.vaga("a6").pessoa, "nair");
  assert.equal(a.s.contexto.lia.modo, "troca"); a.registrar("a1", false);
  assert.equal(a.s.contexto.rafael.modo, "escolher"); assert.equal(a.vaga("a1").pessoa, "rafael");
  assert.equal(a.s.contexto.rafael.opcoes[0], "r1", "o período pedido vem primeiro");
  a.responder("rafael", "1"); assert.equal(a.vaga("r1").pessoa, "rafael"); assert.equal(a.vaga("a1").oferta, "marcos"); integra(a);
});
test("desistir durante a espera libera quem recebeu o pedido", () => {
  const a = novo(); pedirNoite(a); a.responder("rafael", "3");
  assert.equal(a.s.contexto.nair.modo, "lembrete"); assert.equal(a.vaga("a6").pessoa, "nair"); assert.equal(a.vaga("a1").oferta, "marcos");
  const b = novo(); pedirNoite(b); b.responder("rafael", "vou sim"); assert.equal(b.vaga("a1").status, "confirmado"); assert.equal(b.s.contexto.nair.modo, "lembrete"); integra(b);
});
test("fila anda por ordem de chegada e quem recusa mantém o lugar", () => {
  const a = novo(); a.lembrar("a1"); a.responder("rafael", "3"); assert.equal(a.vaga("a1").oferta, "marcos");
  a.responder("marcos", "não posso"); assert.equal(a.vaga("a1").oferta, "sonia"); assert.ok(a.s.fila.some(f => f.pessoa === "marcos"));
  a.responder("sonia", "quero"); assert.equal(a.vaga("a1").pessoa, "sonia"); integra(a);
});
test("sem ninguém na fila, a vaga fica para encaixe", () => {
  const a = novo(); a.lembrar("a3"); a.responder("bruno", "3"); a.registrar("a3", false); a.registrar("a3", false);
  assert.equal(a.vaga("a3").status, "livre");
});
test("quem não usa celular participa pelo agente de saúde", () => {
  const a = novo(); assert.equal(a.lembrar("a5"), false); a.registrar("a5", true);
  assert.equal(a.vaga("a5").status, "confirmado"); assert.equal(a.s.conversas.ivo, undefined);
});
test("SAIR mantém atendimento e fila", () => {
  const a = novo(); pedirNoite(a); a.responder("nair", "sair");
  assert.equal(a.vaga("a6").pessoa, "nair"); assert.ok(a.pessoa("nair").semMensagem); assert.match(ultima(a, "nair").t, /não envio mais/);
  assert.equal(a.s.contexto.lia.modo, "troca");
});
test("urgência orienta SAMU e não mexe na agenda", () => {
  const a = novo(); a.lembrar("a2"); a.responder("cida", "estou com dor no peito, cancela");
  assert.match(ultima(a, "cida").t, /192/); assert.equal(a.vaga("a2").pessoa, "cida");
});
test("mensagens não revelam atendimento, risco nem o nome da outra pessoa", () => {
  const a = novo(); for (const v of a.s.vagas) if (v.status === "aguardando") a.lembrar(v.id);
  a.responder("rafael", "só posso depois das 17h"); a.responder("nair", "1");
  for (const [id, c] of Object.entries(a.s.conversas)) for (const m of c) {
    assert.doesNotMatch(m.t, /exame|consulta|retorno|risco/i);
    if (id === "nair") assert.doesNotMatch(m.t, /Rafael/); if (id === "rafael") assert.doesNotMatch(m.t, /Nair/);
  }
});
test("mil sequências aleatórias não quebram a agenda", () => {
  let x = 7; const sorte = n => (x = (x * 48271) % 2147483647) % n;
  const falas = ["1", "2", "3", "4", "9", "não posso", "só posso de manhã", "depois das 17h", "aceito", "sair", "oi"];
  for (let i = 0; i < 1000; i++) {
    const a = novo(), ids = Object.keys(a.s.pessoas);
    for (let k = 0; k < 40; k++) {
      const v = a.s.vagas[sorte(a.s.vagas.length)];
      if (sorte(4) === 0 && v.status === "aguardando") a.lembrar(v.id);
      else if (sorte(6) === 0 && ["oferecida", "trocando"].includes(v.status)) a.registrar(v.id, !!sorte(2));
      else a.responder(ids[sorte(ids.length)], falas[sorte(falas.length)]);
      integra(a);
      for (const o of a.s.vagas) assert.equal(o.status === "trocando", !!o.troca, "pedido de troca coerente");
    }
  }
});
test("conta da cidade fecha", () => {
  const r = R.cidade({ agendados: 10000, taxa: .2, avisam: .3, trocam: .4, reaproveitam: .5 });
  assert.deepEqual([r.faltas, r.trocas, r.fila, r.salvas, r.vazias, r.semAviso].map(Math.round), [2000, 240, 180, 420, 180, 1400]);
});
