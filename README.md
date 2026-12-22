# Vaga Viva

**Alguém desmarcou? A próxima pessoa da fila já recebe a vaga.**

Protótipo que avisa automaticamente a próxima pessoa da fila quando um paciente do SUS desmarca uma consulta ou exame. Ela aceita com um toque e a vaga não fica vazia.

Projeto para o **1º Hackathon Tech Girls**, tema saúde pública.

> Todos os pacientes, unidades e agendas são fictícios. O protótipo não marca atendimentos reais, não envia mensagens reais e não substitui um profissional de saúde. Emergência: SAMU 192.

## O problema

Balanços de 2026 em cidades como [Cuiabá](https://www.cuiaba.mt.gov.br/noticias/mais-de-21-mil-consultas-deixam-de-ser-realizadas-em-cuiaba-prefeitura-reforca-importancia-da-atualizacao-do-cartao-sus) (38,7% em dois centros de especialidades), [Campo Largo](https://arede.info/curitibaermc/664566/mais-de-1-em-cada-4-pacientes-falta-a-consultas-e-exames-no-sus-em-campo-largo) (26,9%) e [Poços de Caldas](https://pocosdecaldas.mg.gov.br/noticias/secretaria-de-saude-divulga-prestacao-de-contas-do-sus-referente-ao-1o-quadrimestre-de-2026/) (18,2%) mostram quantos pacientes faltam. Cada cidade mede de um jeito, então os números não formam um ranking.

Lembrete ajuda quem esquece, mas nem todos faltam por isso. Em um [estudo na SciELO](https://www.scielo.br/j/csc/a/cq5SKM6wzjp5tT5QJ3bvVPP/?lang=pt) sobre consultas odontológicas em Unidades de Saúde da Família, o motivo mais citado pelos pacientes foi a consulta cair no horário de trabalho (28% das faltas).

## Como funciona

1. **Alguém desmarca** pelo WhatsApp ou por SMS (simulados), ou avisa a equipe.
2. **A próxima pessoa da fila é avisada** automaticamente, por ordem de chegada, e a vaga fica reservada por 2 horas.
3. **A vaga é preenchida** quando ela aceita. Se não puder ou não responder, a vaga segue para a pessoa seguinte.

Quem só precisa de outro horário também pode trocar com outro paciente ou escolher um horário livre. No protótipo, o fim do prazo é simulado por um botão.

### Regras da fila e da troca

- O risco de falta nunca muda a posição na fila.
- Quem recusa uma vaga mantém o lugar.

- Só recebe pedido de troca quem aceitou participar.
- Na troca, quem ajuda nunca vai para uma data mais distante.
- As mensagens não revelam nomes, tipo de atendimento nem risco.
- Casos com prioridade clínica ficam fora.

A fila está em `proximoDaFila` e a troca em `candidatosTroca`, no arquivo [`site/js/regras.js`](site/js/regras.js).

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
