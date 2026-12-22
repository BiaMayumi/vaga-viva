"""Treina o modelo de risco de falta e exporta para site/js/modelo.js.

Os dados são 100% SINTÉTICOS. As regras de geração abaixo são hipóteses nossas,
inspiradas em estudos sobre faltas no SUS (trabalho como motivo frequente) e
ajustadas para uma taxa média perto de 20%. As métricas medem se o modelo
recuperou essas regras; não medem desempenho com pacientes reais.

Uso:  pip install scikit-learn numpy  &&  python ml/treinar.py
"""
import json
from pathlib import Path

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import brier_score_loss, roc_auc_score
from sklearn.model_selection import train_test_split

N, SEMENTE = 20_000, 42
VINCULOS = ["aposentado", "clt", "autonomo", "estudante", "sem_trabalho"]
TURNOS = ["comercial", "alternativo"]  # alternativo = depois das 17h  (noite)
TIPOS = ["retorno", "primeira", "exame"]
MEDIO, ALTO = 0.20, 0.35

rng = np.random.default_rng(SEMENTE)
vinculo = rng.choice(VINCULOS, N, p=[.24, .36, .16, .10, .14])
turno = rng.choice(TURNOS, N, p=[.85, .15])
tipo = rng.choice(TIPOS, N, p=[.35, .30, .35])
antecedencia = np.clip(rng.gamma(2.0, 18, N), 1, 120).round()
anteriores = rng.poisson(4, N)
propensao = rng.beta(2, 8, N)
faltas = rng.binomial(anteriores, propensao)
trabalha = np.isin(vinculo, ["clt", "autonomo"])

# Suavização: quem tem pouco histórico fica perto da média, e não em 0% ou 100%.
historico = (faltas + 1) / (anteriores + 5)

logito = (
    -3.22
    + np.select([vinculo == v for v in VINCULOS], [0.0, 1.15, 0.8, 0.35, 0.2])
    + 0.013 * antecedencia
    + 3.2 * propensao
    + np.where(tipo == "primeira", 0.25, np.where(tipo == "exame", 0.1, 0.0))
    - np.where((turno == "alternativo") & trabalha, 0.95, 0.0)
)
faltou = rng.random(N) < 1 / (1 + np.exp(-logito))

NOMES = ["vinculo_clt", "vinculo_autonomo", "vinculo_estudante", "vinculo_sem_trabalho",
         "antecedencia", "historico", "tipo_primeira", "tipo_exame", "trabalha_em_turno_alternativo"]
X = np.column_stack([
    vinculo == "clt", vinculo == "autonomo", vinculo == "estudante", vinculo == "sem_trabalho",
    antecedencia / 30, historico, tipo == "primeira", tipo == "exame",
    (turno == "alternativo") & trabalha,
]).astype(float)

Xtr, Xte, ytr, yte, _, vte = train_test_split(
    X, faltou, vinculo, test_size=.25, random_state=SEMENTE, stratify=faltou)
modelo = LogisticRegression(max_iter=1000).fit(Xtr, ytr)
p = modelo.predict_proba(Xte)[:, 1]


def grupo(mascara):
    return {"n": int(mascara.sum()), "faltaram": round(float(yte[mascara].mean()), 3),
            "previsto": round(float(p[mascara].mean()), 3)}


saida = {
    "intercepto": round(float(modelo.intercept_[0]), 5),
    "pesos": {n: round(float(c), 5) for n, c in zip(NOMES, modelo.coef_[0])},
    "limiares": {"medio": MEDIO, "alto": ALTO},
    "metricas": {
        "treino": len(ytr), "teste": len(yte), "taxa_falta": round(float(yte.mean()), 3),
        "auc": round(float(roc_auc_score(yte, p)), 3), "brier": round(float(brier_score_loss(yte, p)), 3),
        "faixas": {"baixo": grupo(p < MEDIO), "medio": grupo((p >= MEDIO) & (p < ALTO)), "alto": grupo(p >= ALTO)},
        "por_vinculo": {v: grupo(vte == v) for v in VINCULOS},
    },
}
raiz = Path(__file__).resolve().parents[1]
texto = json.dumps(saida, ensure_ascii=False, indent=2)
(raiz / "site/js/modelo.js").write_text(
    "// Gerado por ml/treinar.py. Não edite à mão.\nvar MODELO = " + texto + ";\nif (typeof module !== \"undefined\") module.exports = MODELO;\n", encoding="utf-8")

# Casos de conferência: o JavaScript precisa chegar às mesmas probabilidades.
casos = [{"x": dict(zip(NOMES, map(float, linha))), "p": float(prob)} for linha, prob in zip(Xte[:200], p[:200])]
(raiz / "testes/casos.json").write_text(json.dumps(casos), encoding="utf-8")
print(texto)
