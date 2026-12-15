// ============================================================
// buscar_anuncio (parte de baixo do mesmo workflow, chamada pelo agente com "Call n8n Workflow Tool")
// Fluxo: [Quando o agente busca por nome] -> [Ler aba Anuncios] -> [Calcular semelhança (este código)]
// Busca por SKU com tolerância: aceita maiúscula ou minúscula, com ou sem traço,
//   com espaço, ponto ou sublinhado, e com ou sem zeros à esquerda.
//   Ex.: RANK-002, rank-002, rank002, Rank 2, rank_02 e "o rank 2" encontram o mesmo produto.
// Busca por ID do anúncio com a mesma tolerância (AN-002, an2, an 02).
// Busca por nome: devolve até 5 anúncios parecidos, com a semelhança em %.
// Saída: { tipo_busca, encontrados: [{ anuncio_id, sku, marketplace, titulo_atual, status, semelhanca }] }
// ============================================================

// 1. Pega o termo que veio do agente.
const termo = String($('Quando o agente busca por nome').first().json.termo || '').trim();

// 2. Configuração.
const CORTE = 60;     // semelhança mínima em %
const MAXIMO = 5;     // quantos resultados devolver no máximo
const STOPWORDS = ['de', 'da', 'do', 'das', 'dos', 'e', 'com', 'para', 'em', 'a', 'o', 'as', 'os', 'p', 'c'];

// 3. Funções de apoio.
const normalizar = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const palavras = s => normalizar(s).split(/[^a-z0-9]+/).filter(p => p.length >= 2 && !STOPWORDS.includes(p));
// Conta como igual a mesma palavra no singular ou plural (pote / potes).
const bate = (a, b) => a === b || (a.length >= 4 && b.length >= 4 && (a.startsWith(b) || b.startsWith(a)));
// Padroniza o marketplace que vem da planilha (" Amazon", "Mercado livre"...).
const mk = s => {
  const m = String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (m === 'mercado livre' || m === 'mercadolivre') return 'Mercado Livre';
  if (m === 'amazon') return 'Amazon';
  return String(s || '').trim();
};
const saida = (linha, semelhanca) => ({
  anuncio_id: linha.Anuncio_ID,
  sku: String(linha.SKU).trim(),
  marketplace: mk(linha.Marketplace),
  titulo_atual: linha.Titulo_Atual,
  status: linha.Status,
  semelhanca,
});

// Transforma um código em chave padrão: prefixo + número sem zeros à esquerda.
// "RANK-002", "rank 2" e "Rank_02" viram "rank2". "AN-002" e "an2" viram "an2".
const chaveCodigo = s => {
  const m = normalizar(s).replace(/[^a-z0-9]/g, '').match(/^([a-z]+)0*(\d+)$/);
  return m ? m[1] + Number(m[2]) : null;
};
// Procura um código dentro do termo, mesmo no meio de uma frase ("quero o rank 2").
const acharCodigo = (texto, prefixo) => {
  const re = new RegExp('(?:^|[^a-z])(' + prefixo + ')[\\s\\-_.]*0*(\\d{1,5})(?!\\d)', 'i');
  const m = normalizar(texto).match(re);
  return m ? prefixo + Number(m[2]) : null;
};

if (!termo) return [{ json: { tipo_busca: 'vazia', encontrados: [], aviso: 'Busca vazia.' } }];

const linhas = $input.all().map(item => item.json).filter(l => l.SKU);

// 4. Busca por SKU, com tolerância.
const chaveSku = acharCodigo(termo, 'rank');
if (chaveSku) {
  const porSku = linhas.filter(l => chaveCodigo(l.SKU) === chaveSku);
  if (porSku.length) {
    return [{ json: { tipo_busca: 'sku', encontrados: porSku.map(l => saida(l, 100)) } }];
  }
  return [{ json: { tipo_busca: 'sku', encontrados: [], aviso: 'Nenhum anúncio com o SKU ' + chaveSku.toUpperCase().replace(/^RANK/, 'RANK-') + ' na planilha.' } }];
}

// 5. Busca por ID do anúncio, com a mesma tolerância.
const chaveId = acharCodigo(termo, 'an');
if (chaveId) {
  const porId = linhas.filter(l => chaveCodigo(l.Anuncio_ID) === chaveId);
  if (porId.length) {
    return [{ json: { tipo_busca: 'anuncio_id', encontrados: porId.map(l => saida(l, 100)) } }];
  }
}

// 6. Busca por nome: semelhança = quantas palavras da busca aparecem no título, em %.
const busca = palavras(termo);
if (!busca.length) return [{ json: { tipo_busca: 'nome', encontrados: [], aviso: 'Busca vazia.' } }];

const resultados = linhas
  .filter(l => l.Titulo_Atual)
  .map(l => {
    const tituloPalavras = palavras(l.Titulo_Atual);
    const achadas = busca.filter(p => tituloPalavras.some(t => bate(p, t))).length;
    return saida(l, Math.round((achadas / busca.length) * 100));
  })
  .filter(r => r.semelhanca >= CORTE)
  .sort((a, b) => b.semelhanca - a.semelhanca)
  .slice(0, MAXIMO);

return [{ json: { tipo_busca: 'nome', encontrados: resultados } }];
