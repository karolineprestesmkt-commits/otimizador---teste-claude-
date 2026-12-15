# Skills do RankUp (Code Tools do n8n)

Versão de 14/12/2026. Cada Skill tem três partes para colar no n8n: a descrição da ferramenta, o esquema de entrada (ative "Specify Input Schema" e escolha o modo manual) e o código.

| Skill | O que faz | Arquivo |
|---|---|---|
| definir_palavras_chave | Escolhe a principal e até 4 secundárias a partir de uma base de buscas reais, filtrada pela ficha | definir_palavras_chave.js |
| validar_regras | Barra o texto fora das regras do marketplace, inclusive os termos de pesquisa da Amazon | validar_regras.js |
| calcular_nota_seo | Dá a nota de 0 a 100 com a rubrica SEO-v4 | calcular_nota_seo.js |

O papel do prompt orienta o agente. As Skills garantem as regras: nota, limites e palavras-chave saem do código, nunca da IA.

---

## definir_palavras_chave

**Descrição da ferramenta**

```
Define a palavra-chave principal e até 4 secundárias de um anúncio, a partir de uma base de termos de busca reais, e descarta os termos que não têm apoio na ficha técnica. Use só quando a coluna Palavras_Chave estiver vazia (anúncio novo, linha criada no outro marketplace ou linha sem coleta). Envie marketplace ("Mercado Livre" ou "Amazon"), categoria, titulo (título atual) e ficha_tecnica. Devolve tipo_produto, principal, secundarias, palavras_chave (texto separado por vírgula, a principal primeiro), descartadas (termo e motivo), fonte e avisos. Mostre os avisos para a analista.
```

**Esquema de entrada**

```json
{
  "type": "object",
  "properties": {
    "marketplace": { "type": "string", "enum": ["Mercado Livre", "Amazon"] },
    "categoria": { "type": "string" },
    "titulo": { "type": "string" },
    "ficha_tecnica": { "type": "string" }
  },
  "required": ["marketplace", "titulo", "ficha_tecnica"]
}
```

**Exemplo** (RANK-018, Mercado Livre)

Entrada: título "Jogo De Panelas + Frigideira De Ferro Santana Cor Preto", ficha com "Materiais: Ferro", "Adequado para fogão de indução: Sim", "Com revestimento antiaderente: Não", "Quantidade de peças: 4".

Saída:

```json
{
  "tipo_produto": "jogo de panelas",
  "principal": "jogo de panelas de ferro",
  "secundarias": ["jogo de panelas indução", "conjunto de panelas", "jogo de panelas santana", "panela de ferro"],
  "palavras_chave": "jogo de panelas de ferro, jogo de panelas indução, conjunto de panelas, jogo de panelas santana, panela de ferro",
  "descartadas": [
    { "termo": "jogo de panelas 12 peças", "motivo": "não está na ficha: 12" },
    { "termo": "jogo de panelas antiaderente", "motivo": "não está na ficha: antiaderente" },
    { "termo": "jogo de panelas cerâmica", "motivo": "não está na ficha: ceramica" }
  ],
  "fonte": "Autocomplete da busca do Mercado Livre, coletado em 14/12/2026",
  "avisos": []
}
```

"Antiaderente" aparece na ficha, mas marcado como "Não". Por isso a Skill descarta o termo.

**Limites conhecidos**
- A base foi coletada só no Mercado Livre. A Amazon bloqueou o acesso na coleta. Para anúncios da Amazon, a Skill avisa para conferir na busca da Amazon.
- Produto fora dos 14 tipos da base volta sem principal. Aí a analista informa as palavras-chave.
- A Skill compara palavras, não significados. "1000 ml" não vira "1 litro", e uma ficha com erro de digitação ("Margerita") derruba o termo certo.

---

## validar_regras

**Descrição da ferramenta**

```
Confere se título, bullets, descrição e termos de pesquisa seguem as regras do marketplace. Use sempre depois de reescrever um anúncio e antes de calcular a nota DEPOIS. Envie marketplace ("Mercado Livre" ou "Amazon"), titulo, bullets (lista, vazia no Mercado Livre), descricao e termos_pesquisa (só Amazon; vazio no Mercado Livre). Devolve aprovado (verdadeiro ou falso), violacoes (lista do que corrigir), caracteres_titulo e bytes_termos_pesquisa (use esses números na resposta).
```

**Esquema de entrada**

```json
{
  "type": "object",
  "properties": {
    "marketplace": { "type": "string", "enum": ["Mercado Livre", "Amazon"] },
    "categoria": { "type": "string" },
    "titulo": { "type": "string" },
    "bullets": { "type": "array", "items": { "type": "string" } },
    "descricao": { "type": "string" },
    "termos_pesquisa": { "type": "string" }
  },
  "required": ["marketplace", "titulo", "descricao"]
}
```

**Exemplo**: Amazon, título "Pote Hermético de Vidro 1 L com Tampa", termos "porta mantimentos recipiente cozinha vidro". Saída: reprovado, violação "Palavra dos termos de pesquisa que já está no título ou nos bullets: vidro", bytes_termos_pesquisa 42.

---

## calcular_nota_seo

**Descrição da ferramenta**

```
Calcula a nota SEO de 0 a 100 de um anúncio. Use para a nota ANTES (com o texto atual) e para a nota DEPOIS (com o texto novo), sempre com as mesmas palavras_chave. Envie marketplace, categoria, titulo, bullets, descricao, ficha_tecnica e palavras_chave (texto separado por vírgula, a principal primeiro). Devolve nota, marketplace, rubrica_id, pontuação obtida e máxima, os pontos de cada critério com a justificativa, e alertas para conferir na revisão.
```

**Esquema de entrada**

```json
{
  "type": "object",
  "properties": {
    "marketplace": { "type": "string", "enum": ["Mercado Livre", "Amazon"] },
    "categoria": { "type": "string" },
    "titulo": { "type": "string" },
    "bullets": { "type": "array", "items": { "type": "string" } },
    "descricao": { "type": "string" },
    "ficha_tecnica": { "type": "string" },
    "palavras_chave": { "type": "string" }
  },
  "required": ["marketplace", "titulo", "descricao", "ficha_tecnica", "palavras_chave"]
}
```

**Mudança de 14/12**: modelo, código, referência, SKU, EAN e linha não contam pontos. Com uma ficha que tem "Modelo: PH-1500", o título sem o código tira 96 e o título com o código tira 92, porque o código ocupa o lugar de um atributo útil.
