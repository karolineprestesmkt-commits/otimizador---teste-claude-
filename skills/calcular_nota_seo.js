// ============================================================
// Skill calcular_nota_seo (Code Tool do n8n)
// Calcula a nota SEO de 0 a 100. Quem dá a nota é este código, nunca a IA.
// Rubrica SEO-v4: uma matriz por marketplace (bloco <pontuacao_seo> do prompt).
//   Mercado Livre: título 25, principal 20, secundárias 10, descrição 20, ficha 15, conformidade 10.
//   Amazon:        título 20, principal 15, secundárias 10, descrição 15, bullets 15, ficha 15, conformidade 10.
// Regras de normalização aplicadas no código:
//   - Nada ganha ponto por tamanho: o título só é avaliado até o limite (60 ML, 75 Amazon); o que passa disso não conta.
//   - Palavra repetida no título e palavra-chave repetida demais na descrição tiram pontos.
//   - Mercado Livre não tem bullets: não existe critério de bullets e não há penalidade.
//   - Título já no limite sem espaço para secundária: a secundária pode estar nos outros campos, sem penalidade.
//   - Versão 14/12: modelo, código, referência e linha não contam pontos (utilidades domésticas não são buscadas por código).
// Entrada (JSON): { marketplace, categoria, titulo, bullets, descricao, ficha_tecnica, palavras_chave }
//   palavras_chave: texto separado por vírgula ou lista. A primeira é a principal. categoria só é registrada.
// Saída (texto JSON): { nota, marketplace, rubrica_id, pontuacao_obtida, pontuacao_maxima,
//                       criterios: [{ criterio, pontos, maximo, justificativa }], alertas }
// ============================================================

// 1. Lê a entrada.
const entrada = typeof query === 'string' ? JSON.parse(query) : query;
const mkBruto = String(entrada.marketplace || '').trim().toLowerCase().replace(/\s+/g, ' ');
const marketplace = mkBruto === 'mercado livre' || mkBruto === 'mercadolivre' ? 'Mercado Livre' : mkBruto === 'amazon' ? 'Amazon' : String(entrada.marketplace || '').trim();
const titulo = String(entrada.titulo || '').trim();
const descricao = String(entrada.descricao || '').trim();
const ficha = String(entrada.ficha_tecnica || '').trim();
let bullets = entrada.bullets || [];
if (typeof bullets === 'string') bullets = bullets.split('\n');
bullets = bullets.map(b => String(b).replace(/^[-•*]\s*/, '').trim()).filter(b => b);
let palavras = entrada.palavras_chave || [];
if (typeof palavras === 'string') palavras = palavras.split(',');
palavras = palavras.map(p => p.trim()).filter(p => p);
const principal = palavras[0] || '';
const secundarias = palavras.slice(1);

// 2. Configuração.
const RUBRICA = 'SEO-v4';
const MATRIZ = {
  'Mercado Livre': { titulo: 25, principal: 20, secundarias: 10, descricao: 20, bullets: 0, ficha: 15, conformidade: 10 },
  'Amazon':        { titulo: 20, principal: 15, secundarias: 10, descricao: 15, bullets: 15, ficha: 15, conformidade: 10 },
};
const LIMITE_TITULO = { 'Mercado Livre': 60, 'Amazon': 75 };
const SECUNDARIAS_NO_TITULO = { 'Mercado Livre': 1, 'Amazon': 2 };
const DESCRICAO_MINIMA = 300;      // caracteres; abaixo disso a descrição perde esse item. Acima, não ganha nada a mais.
const MAX_REPETICAO_PRINCIPAL = 3; // vezes na descrição; acima disso é repetição artificial.
const TERMOS_PROIBIDOS = [
  'frete gratis', 'promocao', 'oferta', 'imperdivel', 'melhor preco', '% off', 'nº 1', 'n 1', 'numero 1',
  'best seller', 'garantido', 'ultimas unidades', 'so hoje', 'corra', 'acaba logo',
  'barato', 'top', 'otima qualidade', 'incrivel', 'perfeito',
];
// Palavras de chamada: título é nome de produto, não frase de venda.
const CHAMADAS = ['possui', 'garanta', 'decore', 'confira', 'aproveite', 'compre', 'leve', 'transforme', 'deixe', 'mantenha', 'ideal para'];
const STOPWORDS = ['de', 'da', 'do', 'das', 'dos', 'e', 'com', 'para', 'em', 'a', 'o', 'as', 'os', 'ao', 'no', 'na', 'sem', 'por', 'vai', 'livre'];

// 3. Funções de apoio.
const normalizar = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const contar = s => Array.from(s).length;
const arred = n => Math.round(n * 10) / 10;
const temTermo = (texto, termo) => {
  const t = termo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z0-9])${t}($|[^a-z0-9])`).test(texto);
};
const ocorrencias = (texto, termo) => {
  if (!termo) return 0;
  const t = normalizar(termo).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return (normalizar(texto).match(new RegExp(`(^|[^a-z0-9])${t}(?=$|[^a-z0-9])`, 'g')) || []).length;
};
const tokens = s => normalizar(s)
  .replace(/(\d)\s+(ml|l|g|kg|cm|mm|m|pecas|unidades)\b/g, '$1$2')
  .split(/[^a-z0-9,]+/)
  .map(t => t.replace(/^,+|,+$/g, ''))
  .filter(t => t.length >= 3 && !STOPWORDS.includes(t));
const aparece = (token, lista) => lista.some(t => t === token || (token.length >= 4 && (t.startsWith(token) || token.startsWith(t))));
// Uma palavra-chave está num trecho se todas as palavras importantes dela estiverem lá.
const keywordEm = (kw, lista) => { const ts = tokens(kw); return ts.length > 0 && ts.every(t => aparece(t, lista)); };

if (!MATRIZ[marketplace]) {
  return JSON.stringify({ nota: 0, marketplace, rubrica_id: RUBRICA, pontuacao_obtida: 0, pontuacao_maxima: 100, criterios: [], alertas: [`Marketplace "${marketplace}" não atendido.`] });
}
const M = MATRIZ[marketplace];
const limite = LIMITE_TITULO[marketplace];
// Só o trecho do título que cabe no limite conta para SEO: o resto o marketplace corta ou recusa.
const tituloUtil = Array.from(titulo).slice(0, limite).join('');
const tit = normalizar(tituloUtil);
const tokensTitulo = tokens(tituloUtil);
const outrosCampos = marketplace === 'Amazon' ? [...bullets, descricao].join('\n') : descricao;
const tokensOutros = tokens(outrosCampos);
const tokensDescricao = tokens(descricao);
const tokensTexto = tokens([tituloUtil, ...bullets, descricao].join('\n'));
const criterios = [];
const alertas = [];
const add = (criterio, maximo, fracao, justificativa) => criterios.push({ criterio, pontos: arred(maximo * Math.max(0, Math.min(1, fracao))), maximo, justificativa });
if (contar(titulo) > limite) alertas.push(`Título com ${contar(titulo)} caracteres: só os primeiros ${limite} contam na nota.`);

// 4. Leitura da ficha técnica.
// As fichas chegam em vários formatos: "Marca: Nadir", "- Marca: Nadir", "Marca<TAB>Nadir",
// "Nome da marca     Mimo Style" ou uma linha com o rótulo e a linha seguinte com o valor.
// Este bloco transforma tudo em pares { chave, valor }.
const CABECALHOS = ['caracteristicas do produto', 'caracteristicas principais', 'outros', 'dimensoes', 'caracteristicas de venda',
  'especificacoes tecnicas', 'detalhes do produto', 'medidas', 'estilo', 'materiais e cuidados', 'caracteristicas e especificacoes',
  'observacoes', 'cuidados e conservacao', 'dimensoes do produto', 'conteudo da embalagem'];
const ROTULOS = ['marca', 'nome da marca', 'linha', 'modelo', 'numero do modelo', 'cor', 'material', 'capacidade', 'tamanho',
  'tipo de produto', 'nome do tipo de produto', 'quantidade de pecas', 'numero de pecas', 'voltagem', 'forma', 'estilo'];
// Dados que não descrevem o produto para o comprador: não entram na conta.
// Versão 14/12: modelo, código, referência e linha também saem. Em utilidades domésticas o comprador
// busca pelo tipo de produto e pelos atributos, não pelo código. Eles vão só na lista de atributos do agente.
const RUIDO = ['ranking dos mais vendidos', 'asin', 'avaliacoes de clientes', 'pais de origem', 'fabricante', 'numero da peca',
  'numero de pacotes', 'quantidade de itens', 'ano de fabricacao', 'descricao da garantia', 'contagem de unidades', 'formato de venda',
  'tipo de embalagem', 'quantidade de embalagens',
  'modelo', 'numero do modelo', 'nome do modelo', 'codigo', 'referencia', 'sku', 'ean', 'gtin', 'linha'];
const semAcento = s => normalizar(String(s)).replace(/[^a-z0-9/ ]/g, ' ').replace(/\s+/g, ' ').trim();
const lerFicha = texto => {
  const linhas = String(texto).split(/\r?\n/).map(l => l.replace(/^[-•*]\s*/, '').trim()).filter(l => l);
  const pares = [];
  let rotuloPendente = null;
  for (const linha of linhas) {
    const l = semAcento(linha);
    if (CABECALHOS.includes(l) || /^n[ºo]?\s?\d/.test(l) || /de 5 estrelas/.test(l)) { rotuloPendente = null; continue; }
    const m = linha.match(/^(.{2,60}?)(?::\s*|\t+|\s{2,})(.+)$/);
    if (m && !rotuloPendente) { pares.push({ chave: semAcento(m[1]), valor: m[2].trim() }); continue; }
    // "Marca Instare": rótulo e valor na mesma linha, separados por um espaço. "Capacidade de pratos" é rótulo, não valor.
    const r = ROTULOS.find(x => l.startsWith(x + ' ') && !/^(de|do|da|dos|das|em|por) /.test(l.slice(x.length + 1)));
    if (r && !rotuloPendente) { pares.push({ chave: r, valor: linha.slice(r.length).trim() }); continue; }
    if (rotuloPendente) { pares.push({ chave: rotuloPendente, valor: linha }); rotuloPendente = null; continue; }
    if (linha.length <= 45 && !/\d/.test(linha)) { rotuloPendente = l; continue; }
    pares.push({ chave: '', valor: linha });
  }
  return pares.filter(p => p.valor && !RUIDO.some(x => p.chave.startsWith(x)) && p.valor !== ':');
};

let pares = ficha ? lerFicha(ficha) : [];
// Ficha em texto corrido (sem rótulos): separa por ";" ou por ", " sem quebrar "1,5L".
if (ficha && pares.filter(p => p.chave).length < 2) {
  pares = (ficha.includes(';') ? ficha.split(';') : ficha.split(/,\s+/)).map(v => ({ chave: '', valor: v.trim() })).filter(p => p.valor);
  // Em texto corrido, "Modelo XT-450" ou "Ref. 123" também sai da conta.
  pares = pares.filter(p => !/^(modelo|cod(igo)?|ref(erencia)?|sku|ean|gtin|linha)\b/.test(semAcento(p.valor)));
}
// Valor "Sim" vira o próprio rótulo ("apto para lava-louças"); valor "Não" sai da conta.
const atributos = pares
  .filter(p => !/^nao$/.test(semAcento(p.valor)))
  .map(p => ({ chave: p.chave, texto: /^sim$/.test(semAcento(p.valor)) ? p.chave.replace(/^e /, '') : p.valor }))
  .filter(a => tokens(a.texto).length > 0);
// Um atributo aparece num texto se metade das palavras importantes dele estiver lá (no máximo 3, para listas longas).
const atributoEm = (a, lista) => {
  const ts = tokens(a.texto);
  const achadas = ts.filter(t => aparece(t, lista)).length;
  return achadas >= Math.min(3, Math.ceil(ts.length / 2));
};

const parMarca = pares.find(p => p.chave === 'marca' || p.chave === 'nome da marca');
const marca = parMarca && !/^(generico|generica|generic|outras|outra|sem marca)$/.test(semAcento(parMarca.valor)) ? parMarca.valor : '';
const outrosAtributos = atributos.filter(a => a.chave !== 'marca' && a.chave !== 'nome da marca' && tokens(a.texto).length <= 6);
const atributoNoTitulo = a => { const ts = tokens(a.texto); return ts.filter(t => aparece(t, tokensTitulo)).length >= Math.max(1, Math.floor(ts.length / 2)); };

// 5. Estrutura e qualidade do título (ML 25, Amazon 20).
// Marca da ficha 25% | atributos da ficha 35% (2 ou mais: cheio; 1: metade) | sem palavra repetida 20% | nome de produto, não frase 20%.
{
  const partes = [];
  let f = 0;
  if (!titulo) { add('Estrutura e qualidade do título', M.titulo, 0, 'Sem título.'); }
  else {
    const nAtr = outrosAtributos.filter(atributoNoTitulo).length;
    const fAtr = nAtr >= 2 ? 1 : nAtr === 1 ? 0.5 : 0;
    if (marca) {
      const marcaOk = atributoEm({ texto: marca }, tokensTitulo);
      f += marcaOk ? 0.25 : 0; partes.push(marcaOk ? 'marca no título' : `marca "${marca}" fora do título`);
      f += 0.35 * fAtr;
    } else {
      f += 0.6 * fAtr; partes.push('ficha sem marca');
    }
    partes.push(`${nAtr} atributo(s) da ficha no título`);
    const pal = tit.split(/[^a-z0-9]+/).filter(p => p.length >= 3 && !STOPWORDS.includes(p));
    const rep = [...new Set(pal.filter((p, i) => pal.indexOf(p) !== i))];
    f += rep.length ? 0 : 0.2; partes.push(rep.length ? `palavra repetida: ${rep.join(', ')}` : 'sem repetição');
    const chamada = CHAMADAS.find(c => temTermo(tit, c));
    const virgulas = (tituloUtil.match(/,/g) || []).length;
    const frase = chamada || /[.!]\s*\S/.test(tituloUtil) || /[.!]$/.test(tituloUtil) || virgulas > 2;
    f += frase ? 0 : 0.2; partes.push(frase ? `parece frase${chamada ? ` ("${chamada}")` : ''}, não nome de produto` : 'nome de produto direto');
    if (!ficha) partes.push('sem ficha técnica para conferir marca e atributos');
    add('Estrutura e qualidade do título', M.titulo, f, partes.join('; ') + '.');
  }
}

// 6. Palavra-chave principal (ML 20, Amazon 15). Obrigatória no título para a nota máxima.
// Primeiro terço do título: cheio | resto do título: 60% | só fora do título: 20% | ausente: zero.
{
  let f = 0, j = 'Sem palavra-chave principal.';
  if (principal) {
    const pos = tit.indexOf(normalizar(principal));
    if (pos !== -1 && pos <= tit.length / 3) { f = 1; j = `"${principal}" no começo do título.`; }
    else if (pos !== -1) { f = 0.6; j = `"${principal}" no título, mas longe do começo.`; }
    else if (keywordEm(principal, tokensOutros)) { f = 0.2; j = `"${principal}" fora do título (só nos outros campos).`; }
    else j = `"${principal}" não aparece no texto.`;
  }
  add('Palavra-chave principal', M.principal, f, j);
}

// 7. Cobertura de palavras-chave secundárias (10).
// Metade: secundárias no título (ML: 1 basta; Amazon: 2 bastam). Mais do que isso não soma.
// Metade: parte das secundárias que aparece nos outros campos (ML: descrição; Amazon: bullets e descrição).
// Título já no limite (85% ou mais) sem espaço para secundária: vale a presença nos outros campos, sem penalidade.
{
  if (!secundarias.length) add('Cobertura de palavras-chave secundárias', M.secundarias, 0, 'Sem palavras-chave secundárias.');
  else {
    const exigidas = Math.min(SECUNDARIAS_NO_TITULO[marketplace], secundarias.length);
    const noTitulo = secundarias.filter(k => keywordEm(k, tokensTitulo)).length;
    const noOutros = secundarias.filter(k => keywordEm(k, tokensOutros)).length;
    let fTit = Math.min(noTitulo, exigidas) / exigidas;
    let obs = '';
    if (fTit < 1 && contar(tituloUtil) >= 0.85 * limite && noOutros > 0) { fTit = 1; obs = ' Título já no limite: secundárias aceitas nos outros campos.'; }
    const fOut = noOutros / secundarias.length;
    add('Cobertura de palavras-chave secundárias', M.secundarias, fTit / 2 + fOut / 2,
      `${noTitulo} no título (bastam ${exigidas}); ${noOutros} de ${secundarias.length} nos outros campos.${obs}`);
  }
}

// 8. Qualidade e relevância da descrição (ML 20, Amazon 15).
// Mínimo de 300 caracteres 20% | 2 a 6 parágrafos 20% | principal na descrição 20% | 2 ou mais atributos da ficha 20% | sem repetição artificial 20%.
{
  if (!descricao) add('Qualidade e relevância da descrição', M.descricao, 0, 'Sem descrição.');
  else {
    const partes = []; let f = 0;
    const n = contar(descricao);
    f += n >= DESCRICAO_MINIMA ? 0.2 : 0; partes.push(`${n} caracteres${n >= DESCRICAO_MINIMA ? '' : ` (mínimo ${DESCRICAO_MINIMA})`}`);
    const par = descricao.split(/\n\s*\n|\n/).filter(p => p.trim().length >= 40).length;
    f += par >= 2 && par <= 6 ? 0.2 : 0; partes.push(`${par} parágrafo(s)`);
    const temPrincipal = principal && keywordEm(principal, tokensDescricao);
    f += temPrincipal ? 0.2 : 0; partes.push(temPrincipal ? 'tem a palavra-chave principal' : 'sem a palavra-chave principal');
    const nAtr = atributos.filter(a => atributoEm(a, tokensDescricao)).length;
    f += nAtr >= 2 ? 0.2 : nAtr === 1 ? 0.1 : 0; partes.push(`${nAtr} atributo(s) da ficha`);
    const rep = ocorrencias(descricao, principal);
    f += rep <= MAX_REPETICAO_PRINCIPAL ? 0.2 : 0; partes.push(rep <= MAX_REPETICAO_PRINCIPAL ? 'sem repetição artificial' : `principal repetida ${rep} vezes`);
    add('Qualidade e relevância da descrição', M.descricao, f, partes.join('; ') + '.');
  }
}

// 9. Qualidade e relevância dos bullets (só Amazon, 15). Sem bullets: zero.
// 3 a 5 bullets 30% | todos com 10 a 255 caracteres 20% | sem bullet repetido 15% | bullets com atributo da ficha 35% (proporcional).
if (M.bullets) {
  if (!bullets.length) add('Qualidade e relevância dos bullets', M.bullets, 0, 'Sem bullets (a Amazon pede de 3 a 5).');
  else {
    const partes = []; let f = 0;
    const qtdOk = bullets.length >= 3 && bullets.length <= 5;
    f += qtdOk ? 0.3 : 0; partes.push(`${bullets.length} bullet(s)${qtdOk ? '' : ' (o certo é de 3 a 5)'}`);
    const tamOk = bullets.every(b => contar(b) >= 10 && contar(b) <= 255);
    f += tamOk ? 0.2 : 0; partes.push(tamOk ? 'tamanho certo' : 'bullet fora de 10 a 255 caracteres');
    const inicio = bullets.map(b => tokens(b).slice(0, 3).join(' '));
    const repetido = inicio.some((x, i) => x && inicio.indexOf(x) !== i);
    f += repetido ? 0 : 0.15; partes.push(repetido ? 'bullets repetidos' : 'sem repetição');
    const comAtr = bullets.filter(b => atributos.some(a => atributoEm(a, tokens(b)))).length;
    f += 0.35 * (comAtr / bullets.length); partes.push(`${comAtr} de ${bullets.length} com atributo da ficha`);
    add('Qualidade e relevância dos bullets', M.bullets, f, partes.join('; ') + '.');
  }
}

// 10. Aproveitamento da ficha técnica (15). Parte dos atributos da ficha que aparece no texto avaliado.
{
  let f = 0, j = 'Sem ficha técnica.';
  if (atributos.length) {
    const presentes = atributos.filter(a => atributoEm(a, tokensTexto));
    f = presentes.length / atributos.length;
    j = `${presentes.length} de ${atributos.length} atributos da ficha aparecem no texto.`;
    const medida = /\d+(?:[.,]\d+)?\s?(?:ml|l|g|kg|cm|mm|m|pecas|unidades)\b/g;
    const daFicha = (normalizar(ficha).match(medida) || []).map(m => m.replace(/\s/g, ''));
    const doTexto = (normalizar([titulo, ...bullets, descricao].join('\n')).match(medida) || []).map(m => m.replace(/\s/g, ''));
    const fora = [...new Set(doTexto.filter(m => !daFicha.includes(m)))];
    if (fora.length) alertas.push(`Medida no texto que não está na ficha: ${fora.join(', ')}. Conferir na revisão.`);
  }
  add('Aproveitamento da ficha técnica', M.ficha, f, j);
}

// 11. Conformidade com as regras do marketplace (10). Tudo ou nada, com o título inteiro.
// Mesmas regras da validar_regras: o anúncio original também é conferido.
{
  const REGRAS = {
    'Mercado Livre': { limite: 60, minBullets: 0, maxBullets: 0, outro: ['amazon'] },
    'Amazon':        { limite: 75, minBullets: 3, maxBullets: 5, outro: ['mercado livre', 'mercadolivre'] },
  };
  const STOP_REGRAS = ['de', 'da', 'do', 'das', 'dos', 'e', 'com', 'para', 'em', 'a', 'o', 'as', 'os', 'p', 'c'];
  const regra = REGRAS[marketplace];
  const violacoes = [];
  const nTitulo = contar(titulo);
  if (!titulo) violacoes.push('título vazio');
  if (nTitulo > regra.limite) violacoes.push(`título com ${nTitulo} caracteres (limite ${regra.limite})`);
  if (/[~!*$?_{}#<>|;^]/.test(titulo)) violacoes.push('símbolo no título');
  const letras = titulo.replace(/[^A-Za-zÀ-ÿ]/g, '');
  if (letras.length > 5 && letras === letras.toUpperCase()) violacoes.push('título inteiro em maiúsculas');
  const palTit = normalizar(titulo).split(/[^a-z0-9]+/).filter(p => p.length >= 3 && !STOP_REGRAS.includes(p));
  const repetidas = palTit.filter((p, i) => palTit.indexOf(p) !== i);
  if (repetidas.length) violacoes.push(`palavra repetida no título: ${[...new Set(repetidas)].join(', ')}`);
  const partes = { 'no título': titulo, 'nos bullets': bullets.join('\n'), 'na descrição': descricao };
  for (const [nome, texto] of Object.entries(partes)) {
    if (!texto) continue;
    const n = normalizar(texto);
    const achados = TERMOS_PROIBIDOS.filter(t => temTermo(n, t));
    if (achados.length) violacoes.push(`termo proibido ${nome}: ${achados.join(', ')}`);
    const outroMk = regra.outro.filter(t => temTermo(n, t));
    if (outroMk.length) violacoes.push(`nome de outro marketplace ${nome}`);
    if (/\p{Extended_Pictographic}/u.test(texto)) violacoes.push(`emoji ${nome}`);
    if (/<[^>]+>/.test(texto)) violacoes.push(`HTML ${nome}`);
    if (/(https?:\/\/|www\.|\.com\b|\.br\b)/i.test(texto)) violacoes.push(`link ${nome}`);
    if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(texto)) violacoes.push(`e-mail ${nome}`);
    if (/(?<!\d)\d{4,5}[-\s]?\d{4}(?!\d)/.test(texto)) violacoes.push(`possível telefone ${nome}`);
    if (/R\$\s?\d/.test(texto)) violacoes.push(`preço ${nome}`);
  }
  if (regra.maxBullets === 0 && bullets.length > 0) violacoes.push(`${marketplace} não usa bullets`);
  if (regra.maxBullets > 0) {
    if (bullets.length < regra.minBullets || bullets.length > regra.maxBullets) violacoes.push(`${bullets.length} bullets (o certo é de ${regra.minBullets} a ${regra.maxBullets})`);
    bullets.forEach((b, i) => { const c = contar(b); if (c < 10 || c > 255) violacoes.push(`bullet ${i + 1} com ${c} caracteres (o certo é de 10 a 255)`); });
  }
  if (!descricao) violacoes.push('descrição vazia');
  add('Conformidade com as regras do marketplace', M.conformidade, violacoes.length ? 0 : 1,
    violacoes.length ? `Fora da regra: ${violacoes.join('; ')}.` : 'Dentro de todas as regras do marketplace.');
  if (violacoes.length) alertas.push('Texto fora das regras do marketplace: não pode ser publicado assim.');
}

// 12. Soma.
const obtida = arred(criterios.reduce((s, k) => s + k.pontos, 0));
const maxima = criterios.reduce((s, k) => s + k.maximo, 0);
const nota = Math.round(obtida / maxima * 100);
return JSON.stringify({ nota, marketplace, rubrica_id: RUBRICA, pontuacao_obtida: obtida, pontuacao_maxima: maxima, criterios, alertas });
