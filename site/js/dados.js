/* Dados FICTÍCIOS da demonstração. Nenhuma pessoa, unidade ou agenda daqui existe. */
(function (raiz) {
  "use strict";
  var TUDO = ["manha", "tarde", "noite"];
  function p(id, nome, vinculo, faltas, anteriores, pode, aceitaTroca, canal) {
    return { id: id, nome: nome + " Exemplo", vinculo: vinculo, faltas: faltas, anteriores: anteriores, pode: pode, aceitaTroca: !!aceitaTroca, canal: canal || "WhatsApp", semMensagem: canal === "agente" };
  }
  function v(id, pessoa, dia, hora, tipo, antecedencia, unidade, status) {
    return { id: id, pessoa: pessoa, dia: dia, hora: hora, tipo: tipo, antecedencia: antecedencia, unidade: unidade, status: status || "aguardando" };
  }
  var N = "UBS Jardim Modelo", C = "Policlínica Modelo Centro";
  raiz.dadosIniciais = function () {
    var pessoas = {};
    [
      p("rafael", "Rafael", "clt", 2, 5, ["noite"]), p("cida", "Cida", "aposentado", 1, 9, ["manha"], true, "SMS"),
      p("julia", "Júlia", "estudante", 0, 2, ["noite"]), p("tereza", "Tereza", "clt", 1, 3, ["manha", "noite"], true),
      p("ivo", "Ivo", "autonomo", 2, 6, TUDO, false, "agente"), p("nair", "Nair", "aposentado", 0, 12, TUDO, true),
      p("bruno", "Bruno", "clt", 3, 4, ["noite"]), p("lia", "Lia", "sem_trabalho", 0, 3, TUDO, true, "SMS"),
      p("marcos", "Marcos", "autonomo", 0, 6, TUDO), p("sonia", "Sônia", "sem_trabalho", 0, 4, TUDO, false, "SMS"),
      p("davi", "Davi", "clt", 1, 5, ["noite"]), p("elza", "Elza", "aposentado", 0, 7, TUDO), p("caio", "Caio", "estudante", 1, 2, TUDO)
    ].forEach(function (x) { pessoas[x.id] = x; });
    // "dia" conta dias úteis a partir de hoje (a tela pula fins de semana e feriados).
    return {
      pessoas: pessoas,
      vagas: [
        v("a1", "rafael", 2, "10:00", "primeira", 45, N), v("a2", "cida", 2, "08:30", "retorno", 20, N),
        v("a3", "bruno", 3, "14:00", "exame", 60, C), v("a4", "julia", 3, "18:00", "primeira", 25, N),
        v("a5", "ivo", 4, "09:30", "retorno", 30, N), v("a6", "nair", 4, "17:30", "retorno", 28, N),
        v("a7", "tereza", 5, "07:30", "exame", 15, C), v("a8", "lia", 6, "18:00", "retorno", 40, N),
        v("r1", null, 9, "18:30", "retorno", 9, N, "reserva"), v("r2", null, 8, "09:00", "retorno", 8, N, "reserva"),
        v("r3", null, 9, "13:30", "retorno", 9, N, "reserva"), v("r4", null, 8, "18:00", "exame", 8, C, "reserva"), v("r5", null, 9, "08:00", "exame", 9, C, "reserva")
      ],
      fila: [
        { pessoa: "marcos", tipo: "consulta", dias: 74 }, { pessoa: "sonia", tipo: "consulta", dias: 61 }, { pessoa: "davi", tipo: "consulta", dias: 48 },
        { pessoa: "elza", tipo: "exame", dias: 92 }, { pessoa: "caio", tipo: "exame", dias: 85 }
      ],
      conversas: {}, contexto: {}, novas: {}, registro: [], trocas: 0, criado: new Date().toDateString()
    };
  };
  if (typeof module !== "undefined" && module.exports) module.exports = raiz.dadosIniciais;
})(typeof window !== "undefined" ? window : globalThis);
