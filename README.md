# RankUp

**Agente de IA que audita e otimiza anúncios de utilidades domésticas no Mercado Livre e na Amazon, com revisão humana antes de qualquer publicação.**

n8n · Gemini · Google Sheets · Trello · JavaScript

## Links do projeto

| O quê | Link |
| --- | --- |
| Planilha de anúncios (antes e depois) | [Abrir no Google Sheets](https://docs.google.com/spreadsheets/d/1RV8P4FwnouX7nL63dvLkt5f5KAEd1AC0Kn8GTXuMfSk/edit?gid=57593998#gid=57593998) |
| Quadro do Trello | [Abrir no Trello](https://trello.com/b/1Y2s6rpi/rankup-otimizador-de-anuncios) |
| Chat do agente | [Abrir o chat](https://rankup.app.n8n.cloud/webhook/478d7e69-562c-4321-946f-c6fefe70ea6e/chat) |
| Landing page | [Abrir a landing page](https://rankup-ai-otimizador.netlify.app/)  |
| Vídeo da demo | [inserir link] |
| Slides | [inserir link] |

![Fluxograma do RankUp](imagens/fluxograma-rankup.png)

---

## O problema

Uma loja de utilidades domésticas tem muitos anúncios com títulos fracos, sem palavra-chave e fora das regras de cada marketplace. Reescrever um a um leva semanas, e um anúncio fora da regra pode ser pausado.

![Canvas de marketing do RankUp: problema, persona, dor, objetivo e métricas de sucesso](imagens/canvas-marketing.png)

## Como funciona

1. A analista de e-commerce manda o SKU ou o nome do produto no chat.
2. O RankUp localiza o anúncio, define as palavras-chave a partir de buscas reais e calcula a nota SEO atual, de 0 a 100.
3. Com o ok da analista, reescreve título, bullets e descrição usando só os dados da ficha técnica.
4. Valida o texto contra as regras do marketplace, calcula a nota nova e grava o antes e o depois na planilha.
5. Move o card no Trello para Em revisão, já com o título novo e o antes e depois na descrição. O anúncio só vai para Aprovado quando a analista digita `APROVAR [sku]`.
6. Quando a analista escreve "sincroniza o Trello", o agente deixa o quadro igual à planilha: cria os cards que faltam e move cada um para a coluna do status.

![Quadro do Trello com as colunas A otimizar, Em revisão e Aprovado](imagens/trello-quadro.png)

## O workflow no n8n

![Workflow do RankUp no n8n: o agente com 13 ferramentas, a busca e a sincronização com o Trello](imagens/workflow-n8n.png)

## Resultados

| Indicador | Antes | Com o RankUp | Meta |
| --- | --- | --- | --- |
| Nota SEO média | 58,6 | **85,8** (+27,2 pontos) | +30 pontos |
| Títulos dentro do limite | 17 de 28 | **28 de 28** | 100% |
| Anúncios otimizados | | 28 (14 no Mercado Livre, 14 na Amazon) | 20 em 2 marketplaces |

A meta de +30 pontos de média não foi atingida: anúncios que já começaram com nota alta tinham pouco espaço para subir. Notas medidas pela Skill `calcular_nota_seo` (rubrica SEO-v4), com as mesmas palavras-chave antes e depois, na planilha de 15/12/2026. O resultado de cada anúncio está em [docs/resultados.md](docs/resultados.md).

## Decisões de projeto

- **O prompt orienta, o código garante.** Nota, contagem de caracteres e palavras-chave saem de Skills em JavaScript, nunca da IA.
- **Palavras-chave de buscas reais.** Os termos vêm do autocomplete da busca do Mercado Livre e só entram se a ficha técnica sustentar. O agente não escolhe a palavra pela qual vai ser avaliado.
- **A ficha técnica é a única fonte de verdade.** Nenhuma característica entra no texto se não estiver na ficha.
- **Revisão humana em dois pontos.** A analista autoriza a reescrita e confirma a aprovação por escrito.
- **Uma régua por marketplace.** A nota usa pesos diferentes para o Mercado Livre (sem bullets) e para a Amazon, e os dois podem chegar a 100.

## Stack

| Peça | Uso |
| --- | --- |
| n8n | Workflow, Chat Trigger e nó AI Agent |
| Gemini | Modelo do agente, com memória da conversa |
| Google Sheets | Anúncios, fichas técnicas, notas e palavras-chave |
| Trello | Quadro de revisão: A Otimizar, Em revisão, Aprovado |
| JavaScript | Skills `definir_palavras_chave`, `calcular_nota_seo` e `validar_regras` (Code Tool) |

## Como rodar

1. **Importe o workflow** de `n8n/rankup-workflow.json` no n8n (menu Import from File). Para atualizar um workflow que já existe, siga a seção 4 da [documentação técnica](docs/documentacao-tecnica.md).
2. **Crie as credenciais:** Google Sheets OAuth2, Google Gemini e Trello.
3. **Planilha:** suba `dados/planilha-rankup.xlsx` no Google Drive, abra como Google Sheets e troque o ID da planilha nos nós do Google Sheets.
4. **Trello:** crie um quadro com as listas A Otimizar, Em revisão e Aprovado. Troque os IDs das listas nos nós `criar_card`, `mover_card`, `aprovar_card` e no código do nó `Planejar sincronização`.
5. **Busca e sincronização:** nos nós `buscar_anuncio` e `sincronizar_trello`, aponte o campo Workflow para o ID do workflow importado. Os dois chamam o próprio workflow.
6. **Cards iniciais:** no chat, escreva "sincroniza o Trello". O agente cria os cards das linhas que já existem.
7. **Ative o workflow** e abra a URL pública do Chat Trigger.

## Estrutura do repositório

```
.
├── README.md
├── n8n/
│   ├── rankup-workflow.json      workflow completo, pronto para importar
│   └── nos-separados/            nós das Skills e da busca, para colar um a um
├── skills/                       código das 3 Skills, com exemplos de entrada e saída
├── prompt/
│   ├── prompt-sistema-rankup.md  prompt final do agente
│   └── versoes-anteriores/       prompt da rodada de 10/12
├── dados/
│   ├── planilha-rankup.xlsx      anúncios (antes e depois) e coleta de palavras-chave
│   ├── anuncios.csv
│   └── coleta-palavras-chave.csv
├── testes/
│   ├── tabela-de-testes.md       40 cenários planejados
│   └── rodada-10-12.md           resultado da rodada de testes de 10/12
├── docs/
│   ├── documento-do-projeto.md   documento entregue à professora
│   ├── documentacao-tecnica.md   guia técnico do grupo: nós, Skills e passo a passo
│   ├── resultados.md             nota antes e depois de cada anúncio
│   ├── regras-marketplaces.md    limites, termos proibidos e fórmula da nota
│   └── roteiro-slides.md         roteiro dos 14 slides e respostas para a banca
├── imagens/                      fluxograma, workflow do n8n, canvas e quadro do Trello
└── landing/                      landing page com o chat do agente
```

## Documentação

| Documento | O que tem |
| --- | --- |
| [Documento do projeto](docs/documento-do-projeto.md) | Problema, arquitetura, testes, segurança e resultados |
| [Resultados](docs/resultados.md) | Nota antes e depois de cada anúncio |
| [Prompt de sistema](prompt/prompt-sistema-rankup.md) | Papel, regras, o que pode e o que nunca faz, formato de saída |
| [Skills](skills/README.md) | Código e exemplos de entrada e saída |
| [Regras dos marketplaces](docs/regras-marketplaces.md) | Limites, termos proibidos, fórmula da nota e fontes |
| [Tabela de testes](testes/tabela-de-testes.md) | 40 cenários, incluindo tentativas de burlar o prompt |
| [Rodada de testes de 10/12](testes/rodada-10-12.md) | 18 cenários executados e o que falhou |
| [Documentação técnica](docs/documentacao-tecnica.md) | Guia do grupo para montar e ajustar o workflow |

## Limitações

- A sincronização vai só da planilha para o Trello: mover um card à mão não muda a planilha.
- Os termos de pesquisa da Amazon só passaram a ser gravados no fim: 12 dos 14 anúncios da Amazon ainda estão sem eles.
- A nota mede a qualidade do conteúdo, não a posição na busca, que também depende de preço, avaliações, fotos e frete.

## O que a versão 2 faria

1. **Anúncio a partir da foto do produto:** menos digitação da ficha técnica (ideia da Jessica)
2. **Publicar direto no marketplace:** depois do APROVAR, sem copiar e colar o texto
3. **Medir o efeito real:** visitas e vendas depois de publicado, não só a nota

## Equipe

Projeto final do bootcamp de Martech e IA da SoulCode, grupo 8, dezembro de 2026.

- Fernanda Maximiano de Souza · [LinkedIn](https://www.linkedin.com/in/fernanda-maximiano-de-souza-/)
- Jessica Saccol · [LinkedIn](https://www.linkedin.com/in/jessica-saccol/)
- Kety Karoline Prestes · [LinkedIn](https://www.linkedin.com/in/kety-karoline-prestes/)
- Maria Brenda · [LinkedIn](https://www.linkedin.com/in/mariabrcsilva/)

Os anúncios usados são um estudo de caso anônimo: sem nome da loja, links, SKUs originais ou dados pessoais.
