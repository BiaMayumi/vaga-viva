// Gerado por ml/treinar.py. Não edite à mão.
var MODELO = {
  "intercepto": -3.00126,
  "pesos": {
    "vinculo_clt": 1.23975,
    "vinculo_autonomo": 0.88269,
    "vinculo_estudante": 0.39492,
    "vinculo_sem_trabalho": 0.25974,
    "antecedencia": 0.38451,
    "historico": 1.83406,
    "tipo_primeira": 0.25366,
    "tipo_exame": 0.08166,
    "trabalha_em_turno_alternativo": -0.82904
  },
  "limiares": {
    "medio": 0.2,
    "alto": 0.35
  },
  "metricas": {
    "treino": 15000,
    "teste": 5000,
    "taxa_falta": 0.203,
    "auc": 0.66,
    "brier": 0.153,
    "faixas": {
      "baixo": {
        "n": 2753,
        "faltaram": 0.134,
        "previsto": 0.128
      },
      "medio": {
        "n": 1819,
        "faltaram": 0.254,
        "previsto": 0.263
      },
      "alto": {
        "n": 428,
        "faltaram": 0.428,
        "previsto": 0.421
      }
    },
    "por_vinculo": {
      "aposentado": {
        "n": 1191,
        "faltaram": 0.129,
        "previsto": 0.117
      },
      "clt": {
        "n": 1839,
        "faltaram": 0.27,
        "previsto": 0.282
      },
      "autonomo": {
        "n": 772,
        "faltaram": 0.225,
        "previsto": 0.218
      },
      "estudante": {
        "n": 503,
        "faltaram": 0.181,
        "previsto": 0.164
      },
      "sem_trabalho": {
        "n": 695,
        "faltaram": 0.142,
        "previsto": 0.147
      }
    }
  }
};
if (typeof module !== "undefined") module.exports = MODELO;
