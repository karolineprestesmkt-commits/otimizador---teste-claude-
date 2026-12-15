# Regras dos marketplaces, palavras-chave e nota SEO

Fonte oficial das regras que o RankUp segue. O prompt de sistema e o código das Skills `validar_regras`, `calcular_nota_seo` e `definir_palavras_chave` copiam daqui. Se uma regra mudar, ela muda primeiro neste arquivo.

Grupo 8 · Projeto final do bootcamp de Martech e IA · Atualizado em 14/12/2026

---

## 1. Limites

| Campo | Mercado Livre | Amazon | Origem |
|---|---|---|---|
| Título | até 60 caracteres | até 75 caracteres, contando espaços | ML: limite adotado pelo grupo, com base em consultorias. Amazon: regra global anunciada para todas as categorias exceto mídia, a partir de 27/07/2026 |
| Bullets | não usa | de 3 a 5, cada um com 10 a 255 caracteres | Guias que citam o Seller Central |
| Termos de pesquisa (campo escondido) | não existe | até 250 bytes | Guias que citam o Seller Central |

- Acima do limite, a `validar_regras` reprova e o agente reescreve, em até 3 tentativas.
- Nenhum critério da nota dá pontos por tamanho de texto.

## 2. Termos e formatos proibidos

Valem para título, bullets, descrição e termos de pesquisa, nos dois marketplaces.

- Termos promocionais ou de preço: frete grátis, promoção, oferta, imperdível, melhor preço, % off, nº 1, best seller, garantido
- Preço ou valor em dinheiro
- Urgência ou estoque: últimas unidades, só hoje, corra, acaba logo
- Dados de contato, links, e-mail, telefone ou nome da loja
- Emojis, código HTML e símbolos decorativos: `~ ! * $ ? _ { } # < > | ; ^`
- Adjetivos vagos ou subjetivos: barato, top, ótima qualidade, incrível, perfeito
- Nome de outro marketplace (regra do grupo): "Amazon" num anúncio do Mercado Livre, "Mercado Livre" num anúncio da Amazon
- Marca concorrente (fica no prompt e na revisão humana, porque o código não tem lista de marcas)
- Palavra repetida no título
- Título inteiro em maiúsculas

Pontuação permitida quando ajuda a leitura: hífen, vírgula, barra, ponto e parênteses.

**Só no Mercado Livre**: informação que não bate com ficha, foto ou preço, e título que sugere mais unidades do que o anúncio vende, são motivos citados de anúncio pausado.

**Só na Amazon**: sem prazo de envio, devolução ou garantia do vendedor no título; bullets sem símbolos de marca registrada ou de moeda; sem garantia ilimitada; sem alegação subjetiva, comparativa, ambiental ou de saúde não comprovada.

## 3. Termos de pesquisa da Amazon

Campo escondido do Seller Central. O comprador não vê, mas a busca da Amazon lê.

- Até 250 bytes. Letra sem acento ocupa 1 byte; letra com acento ou ç ocupa 2.
- Palavras separadas só por espaço, sem vírgula e sem ponto e vírgula.
- Sem repetir palavra que já está no título ou nos bullets.
- Sem marca de terceiros, sem código de produto e sem termos subjetivos.
- Conteúdo: sinônimos e secundárias que não couberam no título, outros nomes do tipo de produto, usos da ficha.
- Não entra na nota SEO. A `validar_regras` confere bytes, separadores, repetição e termos proibidos.

## 4. Título

- Mercado Livre: [Produto / palavra-chave principal] + [Marca] + [Atributo principal] + [Especificação: capacidade, medida, quantidade ou cor]
- Amazon: [Tipo de produto] + [Marca] + [Atributo principal] + [Cor, tamanho, capacidade ou quantidade]
- Só entram as partes que estão na ficha.
- Código do produto, número do modelo, referência, SKU, EAN e nome de linha não entram no texto (decisão de 14/12). Em utilidades domésticas o comprador busca pelo tipo de produto e pelos atributos de uso. Esses dados vão só na lista de atributos que o agente entrega para a publicação.

## 5. Palavras-chave

**Fonte**: autocomplete da barra de busca do Mercado Livre, coletado em 14/12/2026 para os 14 tipos de produto da base. O resultado por anúncio está na aba `Coleta_PC` da planilha.

**Ordem de uso pelo agente**
1. Coluna `Palavras_Chave` da planilha, se preenchida. O agente usa exatamente essa lista.
2. Se a coluna estiver vazia, a Skill `definir_palavras_chave` escolhe a lista na base e descarta o que a ficha não sustenta.
3. Produto fora da base: a analista informa as palavras-chave.

**Regras**
- 1 principal e até 4 secundárias, separadas por vírgula, a principal primeiro.
- Todo termo precisa de apoio na ficha técnica ou na categoria. Atributo marcado como "Não" na ficha não conta.
- "Jogo", "kit" e "conjunto" só valem para anúncio com 2 peças ou mais.
- A mesma lista mede a nota antes e a nota depois.

**Limites da coleta**
- A Amazon bloqueou o acesso na coleta. Os termos das linhas da Amazon vieram do Mercado Livre e precisam ser conferidos na busca da Amazon.
- O autocomplete mostra o que as pessoas buscam, mas não mostra volume. A ordem das sugestões não é garantia de que um termo é mais buscado que outro.

## 6. Ficha técnica

A ficha técnica é a **única fonte de verdade** sobre o produto. Se a ficha não tem o dado, o anúncio não tem.

- Fica na coluna `Ficha_Tecnica`. O código lê vários formatos: `Campo: valor`, campo e valor separados por tabulação, ou rótulo numa linha e valor na linha seguinte.
- Só a analista muda a ficha, pelo chat e com confirmação. Cada mudança sobe a `Ficha_Versao`.
- O agente recusa característica pedida que não está na ficha e oferece corrigir a ficha.
- O código não pega toda característica inventada. Por isso a regra também está no prompt, e a conferência final é a revisão humana no Trello.

## 7. Nota SEO, rubrica SEO-v4

Calculada pela Skill `calcular_nota_seo`, nunca pela IA. Uma matriz por marketplace, de 0 a 100.

| Critério | Mercado Livre | Amazon | Como o código mede |
|---|---|---|---|
| Estrutura e qualidade do título | 25 | 20 | Marca da ficha 25%; 2 ou mais atributos da ficha 35%; sem palavra repetida 20%; nome de produto e não frase 20% |
| Palavra-chave principal | 20 | 15 | Primeiro terço do título: cheio. Resto do título: 60%. Só fora do título: 20% |
| Cobertura de secundárias | 10 | 10 | Metade no título (ML: 1 basta; Amazon: 2 bastam). Metade nos outros campos |
| Qualidade da descrição | 20 | 15 | 300 caracteres; 2 a 6 parágrafos; principal presente; 2 ou mais atributos; principal repetida no máximo 3 vezes |
| Qualidade dos bullets | não se aplica | 15 | 3 a 5; 10 a 255 caracteres; sem repetição; atributo da ficha em cada um |
| Aproveitamento da ficha | 15 | 15 | Parte dos atributos da ficha que aparece no texto |
| Conformidade com as regras | 10 | 10 | Mesmas regras da `validar_regras`, tudo ou nada |

- O título só conta até o limite do marketplace.
- Modelo, código, referência, SKU, EAN e linha não contam pontos.
- O Mercado Livre não perde pontos por não ter bullets.

**O que a nota mede e o que não mede**: mede a qualidade do conteúdo, a parte que o vendedor controla. Não prevê a posição na busca, que depende também de conversão, preço, avaliações, reputação, fotos e frete. O agente nunca promete aumento de vendas, e a nota nunca é apresentada como nota oficial do marketplace.

## 8. Fontes

- Seller Labs, regras de título da Amazon: https://www.sellerlabs.com/knowledge-base/amazon-product-title-rules-length-prohibited-characters-and-formatting/
- Tool4seller, regras de bullets da Amazon: https://www.tool4seller.com/blog/updated_bullet_point_requirements_0815.html
- PPC Land, limite de 75 caracteres: https://ppc.land/amazon-cuts-product-title-limit-to-75-characters-on-july-27/
- Lengow, limite de 75 caracteres: https://help.lengow.com/hc/en-us/articles/28740293588508--Amazon-News-8th-July-2026-New-75-character-title-limit-and-Item-Highlights
- GoSmarter, termos de pesquisa da Amazon: https://gosmarter.com.br/amazon-search-terms-palavras-chave-backend-2026/
- SellerSprite, termos de pesquisa da Amazon: https://www.sellersprite.com/en/blog/amazon-backend-search-terms
- GoSmarter, título no Mercado Livre: https://gosmarter.com.br/titulo-anuncio-mercado-livre-2026/
- GoSmarter, anúncio pausado no Mercado Livre: https://gosmarter.com.br/anuncio-pausado-removido-mercado-livre/
- Mercado Livre, documentação para vendedores sobre atributos: https://developers.mercadolivre.com.br/saiba-como-estao-seus-vendedores-em-relacao-carga-de-atributos

As regras do Mercado Livre vêm de consultorias; não foi encontrada página oficial com essa lista. As regras da Amazon vêm de guias em inglês, espanhol e português que citam o Seller Central, sem página específica da Amazon Brasil.
