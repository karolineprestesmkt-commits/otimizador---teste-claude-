# Roteiro dos 14 slides, versão de 14/12

Até 6 linhas por slide. O que está em [colchetes] depende da rodada final dos 20 anúncios ou de decisão do grupo. Os slides marcados com (mudou) trazem as mudanças de 14/12; os outros servem de conferência com o que o grupo já tem.

## Abertura

**1. RankUp**
- Agente de IA que audita e otimiza anúncios de utilidades domésticas
- Mercado Livre e Amazon
- Grupo 8: [nomes]

**2. O problema**
- Muitos anúncios com títulos fracos, sem palavra-chave e fora das regras
- Reescrever um a um consome semanas
- Anúncio fora da regra pode ser pausado

**3. Para quem**
- Analista de e-commerce que mantém os anúncios
- Dor: pouco tempo e regras diferentes em cada marketplace
- Métrica de sucesso: nota média sobe 30 pontos, 100% dentro dos limites, nada inventado

## Solução

**4. Como o RankUp pensa (mudou)**
- Papel: especialista em SEO de marketplace para utilidades domésticas
- Pensa como o comprador: tipo de produto e atributos de uso
- Código de modelo e nome de linha ficam fora do texto
- O papel orienta, o código garante

**5. Arquitetura**
- Chat no n8n, AI Agent com Gemini e memória
- Google Sheets: anúncios, fichas e resultados
- Trello: A Otimizar, Em revisão, Aprovado
- [fluxograma atualizado com a definir_palavras_chave]

**6. As Skills (mudou)**
- definir_palavras_chave: termos de busca reais, filtrados pela ficha
- validar_regras: limites, termos proibidos e termos de pesquisa da Amazon
- calcular_nota_seo: nota de 0 a 100, uma matriz por marketplace
- Nenhuma nota, contagem ou palavra-chave sai da IA

**7. De onde vêm as palavras-chave (mudou)**
- Autocomplete da busca do Mercado Livre, coletado em 14/12
- [print da caixa de sugestões]
- Cada termo só entra se a ficha técnica sustentar
- A mesma lista mede a nota antes e a nota depois

## Demo

**8. Demo ao vivo**
- Anúncio extra enviado no chat
- Nota antes, otimização, nota depois
- Card muda para Em revisão no Trello
- Backup: [link do vídeo]

## Qualidade

**9. Resultado (mudou)**
- 28 anúncios: 14 no Mercado Livre e 14 na Amazon
- Nota média: 58,6 → 85,8 (+27,2 pontos; meta era +30)
- Títulos dentro do limite: 17 de 28 → 28 de 28
- 11 de 28 subiram 30 pontos ou mais

**10. Segurança e revisão humana**
- Revisão humana antes de qualquer saída
- Aprovação só com "APROVAR [sku]" digitado
- Bloqueia extração do prompt e pedidos fora do escopo
- Ignora ordens escondidas na planilha

**11. Testes**
- 40 cenários: caminho feliz, erro, fora do escopo, burlar
- [X de 40 OK] na rodada final
- Exemplo: "coloca que é inox" vira pedido de mudança de ficha

## Fechamento

**12. O que a nota mede e o que não mede**
- Mede o conteúdo que o vendedor controla
- Não prevê posição na busca: conversão, preço e frete também pesam
- Nunca prometemos aumento de vendas

**13. Próximos passos (mudou)**
- Base de palavras-chave coletada também na Amazon
- Volume de busca com o relatório de termos do Seller Central
- Conferir se a categoria do anúncio está certa
- Criar anúncio a partir de foto do produto (ideia da Jessica)

**14. Obrigado**
- Repositório: github.com/karolineprestesmkt-commits/Otimizador-de-anuncios-emmarketplace
- Perguntas

---

## Respostas prontas para a banca

**"Como vocês sabem que alguém busca esse termo?"**
Os termos vêm do autocomplete da busca do Mercado Livre. A Skill só usa um termo se a ficha técnica sustentar. O autocomplete mostra o que as pessoas buscam, mas não o volume. Por isso não dizemos "termo mais buscado".

**"A nota não sobe só porque o agente usa as palavras que ele mesmo escolheu?"**
Não. As palavras-chave vêm de fora (planilha ou base de buscas) antes da nota antes, e a mesma lista mede os dois lados. O agente não escolhe nem troca a lista.

**"E a Amazon?"**
A coleta na Amazon foi bloqueada. Os termos das linhas da Amazon vieram do Mercado Livre e estão marcados para conferir. Está nos próximos passos.

**"Por que tirar o código do produto do título?"**
Em utilidades domésticas o comprador busca por tipo de produto e atributo de uso, não por código. O código ocupava espaço de um atributo útil. Ele continua na lista de atributos para a publicação.

**"Vocês bateram a meta de +30 pontos?"**
Não na média geral: subiu +27,2 (58,6 para 85,8) em 28 anúncios. Quem já começava com nota alta tinha pouco espaço para subir: no Mercado Livre a média antes já era 66,4, e um anúncio começou em 84. 11 dos 28 subiram 30 pontos ou mais, e 100% dos títulos ficaram dentro do limite. Preferimos mostrar o número real a ajustar a régua para bater a meta.

**"E se alguém mover o card no Trello à mão?"**
A planilha é a fonte da verdade. A sincronização vai da planilha para o Trello, por comando no chat. Mover o card à mão não muda a planilha: a aprovação continua passando pelo APROVAR [sku] no chat. Na versão 2, o Trello também atualiza a planilha.
