# Vaga Viva

**Não pode ir? Alguém troca com você.**

Protótipo que conecta pacientes do SUS para trocar horários de consultas e exames entre si. Quem não consegue ir não perde o atendimento, quem ajuda não passa a esperar mais e a vaga não fica vazia.

Projeto para o **1º Hackathon Tech Girls**, tema saúde pública.

> Todos os pacientes, unidades e agendas são fictícios. O protótipo não marca atendimentos reais, não envia mensagens reais e não substitui um profissional de saúde. Emergência: SAMU 192.

## O problema

Balanços de 2026 em cidades como [Cuiabá](https://www.cuiaba.mt.gov.br/noticias/mais-de-21-mil-consultas-deixam-de-ser-realizadas-em-cuiaba-prefeitura-reforca-importancia-da-atualizacao-do-cartao-sus) (38,7% em dois centros de especialidades), [Campo Largo](https://arede.info/curitibaermc/664566/mais-de-1-em-cada-4-pacientes-falta-a-consultas-e-exames-no-sus-em-campo-largo) (26,9%) e [Poços de Caldas](https://pocosdecaldas.mg.gov.br/noticias/secretaria-de-saude-divulga-prestacao-de-contas-do-sus-referente-ao-1o-quadrimestre-de-2026/) (18,2%) mostram quantos pacientes faltam. Cada cidade mede de um jeito, então os números não formam um ranking.

Lembrete ajuda quem esquece, mas nem todos faltam por isso. Em um [estudo na SciELO](https://www.scielo.br/j/csc/a/cq5SKM6wzjp5tT5QJ3bvVPP/?lang=pt) sobre consultas odontológicas em Unidades de Saúde da Família, o motivo mais citado pelos pacientes foi a consulta cair no horário de trabalho (28% das faltas).

## Como funciona

1. **Trocar:** a pessoa diz que não pode e escolhe um período. O sistema procura alguém com o mesmo tipo de atendimento, na mesma unidade, que possa no horário dela.
2. **Remarcar:** se ninguém puder trocar, mostra horários livres.
3. **Repassar:** a vaga que sobrar vai para a próxima pessoa da fila, por ordem de chegada.

### Regras da troca

- Só recebe pedido quem aceitou participar.
- Quem ajuda nunca vai para uma data mais distante.
- As mensagens não revelam nomes, tipo de atendimento nem risco.
- Casos com prioridade clínica ficam fora.
- Dizer não, ou não responder, não muda nada para a pessoa.

O algoritmo está em `candidatosTroca`, no arquivo [`site/js/regras.js`](site/js/regras.js).

## O que dá para testar

- **Demonstração:** agenda da unidade ao lado do celular do paciente, com botões ou texto livre, WhatsApp ou SMS simulados e contato pelo agente de saúde.
- **Previsão:** chance de falta, motivos e lembretes planejados.
- **Na sua cidade:** calculadora com hipóteses ajustáveis para qualquer município.

O site tem letra maior, alto contraste, leitura em voz alta e uso por teclado. Não houve auditoria formal de acessibilidade.

## Tecnologias

HTML, CSS e JavaScript sem framework; Python e scikit-learn para treinar o modelo, exportado para JavaScript. Por isso o site roda em hospedagem compartilhada, sem banco de dados. A demonstração fica salva só no `localStorage` do navegador.

A previsão é uma regressão logística treinada com 15.000 agendamentos **sintéticos** e testada em outros 5.000 (AUC 0,66). Como as regras que geraram os dados foram definidas no projeto, isso não mede acerto com pacientes reais. A idade não entra no cálculo.

## Como rodar

Abra `site/index.html` no navegador. Para publicar, envie o conteúdo de `site/` para a hospedagem.

Testes (Node 22):

```bash
node --test testes/*.test.js
```

Treinar de novo:

```bash
pip install scikit-learn numpy
python ml/treinar.py
```

## Limites e próximos passos

Não há integração com sistemas do SUS nem com serviços de mensagem, e nenhuma redução de faltas foi medida. Antes do uso real, as regras de troca precisam ser validadas com equipes de regulação, com dados protegidos pela LGPD e um piloto comparado.

Código desenvolvido com apoio de IA. Fonte: Figtree (licença OFL em `site/fonts`).
