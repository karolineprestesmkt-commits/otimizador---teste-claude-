// ============================================================
// Skill definir_palavras_chave (Code Tool do n8n)
// Define a palavra-chave principal e até 4 secundárias de um anúncio.
// Quem escolhe é este código, a partir de uma base de termos de busca reais, nunca a IA.
//
// De onde vem a base: autocomplete da barra de busca do Mercado Livre, coletado em 14/12/2026.
// A Amazon não foi coletada (acesso bloqueado na coleta). Para anúncios da Amazon,
// a Skill usa a mesma base e devolve um aviso para a equipe conferir na busca da Amazon.
//
// Como funciona:
//   1. Descobre o tipo de produto pelo título, pela categoria e pela ficha.
//   2. Percorre os termos da base daquele tipo, na ordem (o primeiro que passa é a principal).
//   3. Um termo só passa se cada palavra dele, fora o tipo de produto, estiver na ficha técnica
//      ou na categoria. Atributo marcado como "Não" na ficha não conta.
//   4. "jogo", "kit" e "conjunto" só passam se a ficha tiver 2 peças ou mais.
//
// Entrada (JSON): { marketplace, categoria, titulo, ficha_tecnica }
// Saída (texto JSON): { tipo_produto, principal, secundarias, palavras_chave, descartadas, fonte, avisos }
//   palavras_chave: texto separado por vírgula, a principal primeiro. É o formato que a
//   calcular_nota_seo e a coluna Palavras_Chave usam.
// ============================================================

// 1. Lê a entrada.
const entrada = typeof query === 'string' ? JSON.parse(query) : query;
const mkBruto = String(entrada.marketplace || '').trim().toLowerCase().replace(/\s+/g, ' ');
const marketplace = mkBruto === 'mercado livre' || mkBruto === 'mercadolivre' ? 'Mercado Livre' : mkBruto === 'amazon' ? 'Amazon' : String(entrada.marketplace || '').trim();
const categoria = String(entrada.categoria || '');
const titulo = String(entrada.titulo || '');
const ficha = String(entrada.ficha_tecnica || '');

// 2. Base de termos (autocomplete do Mercado Livre, 14/12/2026).
// tipo: palavras que identificam o tipo de produto (todas precisam estar no título, categoria ou ficha).
// termos: em ordem de prioridade. O primeiro que passar na ficha vira a principal.
const FONTE = 'Autocomplete da busca do Mercado Livre, coletado em 14/12/2026';
const MAX_SECUNDARIAS = 4;
const BASE = [
  { nome: 'aparelho de jantar', tipo: ['aparelho', 'jantar'], termos: [
    'aparelho de jantar 20 peças', 'aparelho de jantar 30 peças', 'aparelho de jantar oxford', 'aparelho de jantar cerâmica',
    'aparelho de jantar porcelana', 'aparelho de jantar branco', 'aparelho de jantar de vidro', 'aparelho de jantar e chá', 'jogo de pratos'] },
  { nome: 'descanso de talheres', tipo: ['descanso', 'talher'], termos: [
    'descanso de talheres', 'descanso de talheres mármore', 'descanso de talher de pedra', 'descanso de talheres para cozinha',
    'descanso de talheres mesa posta'] },
  { nome: 'porta talheres', tipo: ['porta', 'talher'], termos: [
    'porta talheres', 'porta talher de fibra natural', 'organizador de talheres', 'porta talheres de mesa', 'porta talheres mdf',
    'organizador de talheres plástico', 'cesto porta talheres', 'porta talheres de gaveta', 'porta talheres bambu'] },
  { nome: 'utensílios de cozinha', tipo: ['utensilio'], termos: [
    'kit utensílios de cozinha inox', 'utensílios de cozinha inox', 'kit utensílios de cozinha', 'utensílios de cozinha'] },
  { nome: 'jogo de panelas', tipo: ['jogo', 'panela'], termos: [
    'jogo de panelas 12 peças', 'jogo de panelas de ferro', 'jogo de panelas antiaderente', 'jogo de panelas cerâmica',
    'jogo de panelas indução', 'conjunto de panelas', 'jogo de panelas santana', 'panela de ferro', 'frigideira de ferro'] },
  { nome: 'panela', tipo: ['panela'], termos: [
    'panela de alumínio', 'panela polida', 'panela 20 cm', 'panela 20 cm com tampa', 'panela de ferro', 'panela cerâmica'] },
  { nome: 'escorredor', tipo: ['escorredor'], termos: [
    'escorredor de louça suspenso', 'escorredor de louça 2 andares', 'escorredor de louça plástico', 'escorredor de louça aramado',
    'escorredor de louça', 'escorredor de pratos', 'escorredor de parede', 'escorredor duplo', 'escorredor 16 pratos',
    'escorredor dobrável', 'escorredor cromado', 'escorredor de louça sanremo', 'escorredor de pratos inox'] },
  { nome: 'espremedor de alho', tipo: ['espremedor', 'alho'], termos: [
    'espremedor de alho inox', 'espremedor de alho', 'triturador de alho', 'triturador de alho manual'] },
  { nome: 'amassador de batata', tipo: ['amassador', 'batata'], termos: [
    'amassador de batata inox', 'amassador de batata', 'espremedor de batata inox', 'espremedor de batata'] },
  { nome: 'ralador', tipo: ['ralador'], termos: [
    'ralador inox', 'mini ralador inox', 'ralador com cabo', 'ralador 4 faces', 'ralador de queijo'] },
  { nome: 'garrafa', tipo: ['garrafa'], termos: [
    'garrafa caixa de leite', 'garrafa de vidro 1 litro', 'garrafa de vidro', 'garrafa plástica 1 litro', 'garrafa plástica',
    'garrafa acrílica 1 litro', 'garrafa de acrílico transparente', 'garrafa de geladeira', 'garrafa de água',
    'garrafa plasutil', 'garrafa tuut'] },
  { nome: 'taça', tipo: ['taca'], termos: [
    'taça de champanhe cristal', 'taça margarita', 'taça de cristal', 'taça flute', 'jogo de taças de cristal',
    'taça de cristal para espumante', 'taça de vidro', 'conjunto taça margarita'] },
  { nome: 'copo', tipo: ['copo'], termos: [
    'jogo de copos de vidro', 'copo de vidro 190 ml', 'jogo de copos de vidro para suco', 'copo de whisky de vidro',
    'jogo 6 copos de vidro', 'copo de vidro para água'] },
  { nome: 'talheres', tipo: ['talher'], termos: [
    'jogo de talheres 24 peças', 'jogo de talheres 60 peças', 'faqueiro inox', 'faqueiro 24 peças', 'faqueiro preto',
    'jogo de talheres inox', 'kit talheres inox', 'talheres inox', 'talheres dourados'] },
];
// Palavras que não precisam estar na ficha (ligação e unidades).
const LIVRES = ['de', 'da', 'do', 'das', 'dos', 'e', 'com', 'para', 'em', 'a', 'o', 'as', 'os', 'ml', 'cm', 'pecas'];
// Só passam quando a ficha tem 2 peças ou mais.
const DE_CONJUNTO = ['jogo', 'kit', 'conjunto'];
// Grafias diferentes da mesma coisa.
const SINONIMOS = { champagne: 'champanhe', inoxidavel: 'inox', pcs: 'pecas', litros: 'litro' };

// 3. Funções de apoio.
const normalizar = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
// Palavras de um texto. A vírgula fica dentro do número ("6,7" não vira "6" e "7").
const palavras = s => normalizar(s)
  .split(/[^a-z0-9,]+/)
  .map(p => p.replace(/^,+|,+$/g, ''))
  .filter(p => p)
  .map(p => SINONIMOS[p] || p);
// Mesma palavra no singular, plural, masculino ou feminino (copo/copos, plástico/plástica).
const igual = (a, b) => a === b
  || (a.length >= 4 && b.length >= 4 && (a.startsWith(b) || b.startsWith(a)))
  || (a.length >= 5 && b.length >= 5 && a.slice(0, -1) === b.slice(0, -1));
const tem = (p, lista) => lista.some(x => igual(p, x));

// 4. Tira da ficha o que está marcado como "Não" ("Com revestimento antiaderente: Não").
const linhas = ficha.split(/\r?\n/).map(l => l.trim());
const limpas = [];
for (const l of linhas) {
  if (/^n[aã]o\.?$/i.test(l)) { limpas.pop(); continue; }                       // rótulo numa linha, "Não" na seguinte
  limpas.push(l.replace(/[^:\t\/]*(?::|\t+|\s{2,})\s*n[aã]o\b\.?/gi, ' '));     // "Rótulo: Não" na mesma linha
}
const palavrasFicha = palavras(limpas.join(' ') + ' ' + categoria);

// Peças: procura números ao lado de "peças", "unidades", "copos" etc.
const nf = normalizar(ficha);
const qtds = [];
for (const m of nf.matchAll(/(\d+)\s*(?:pecas|pcs|unidades|copos|tacas|itens|pc)\b/g)) qtds.push(Number(m[1]));
for (const m of nf.matchAll(/(?:pecas|unidades por embalagem|quantidade de embalagens|quantidade)\D{0,6}(\d+)\b/g)) qtds.push(Number(m[1]));
const conjunto = qtds.some(n => n >= 2);

// 5. Descobre o tipo de produto pelo título: vale o tipo que aparece primeiro no título
// ("Jogo de Panelas ... com Utensílios" é jogo de panelas). Sem tipo no título, procura na ficha e na categoria.
const palavrasTitulo = palavras(titulo);
const tipoDe = lista => {
  const achados = BASE
    .filter(b => b.tipo.every(t => tem(t, lista)))
    .map(b => ({ b, pos: Math.min(...b.tipo.map(t => lista.findIndex(x => igual(t, x)))) }))
    .sort((a, c) => a.pos - c.pos || c.b.tipo.length - a.b.tipo.length);
  return achados.length ? achados[0].b : null;
};
const tipo = tipoDe(palavrasTitulo) || tipoDe(palavrasFicha);
const avisos = [];
if (marketplace === 'Amazon') avisos.push('Base coletada no Mercado Livre. Conferir os termos na busca da Amazon antes de usar.');

if (!tipo) {
  return JSON.stringify({
    tipo_produto: null, principal: '', secundarias: [], palavras_chave: '', descartadas: [], fonte: FONTE,
    avisos: [...avisos, 'Tipo de produto fora da base. A analista precisa informar as palavras-chave.'],
  });
}

// 6. Filtra os termos pela ficha.
const aprovados = [];
const descartadas = [];
for (const termo of tipo.termos) {
  const ps = palavras(termo).filter(p => !LIVRES.includes(p));
  const faltam = ps.filter(p => {
    if (tipo.tipo.some(t => igual(p, t))) return false;               // o tipo de produto já foi confirmado
    if (DE_CONJUNTO.includes(p)) return !conjunto;                     // jogo, kit e conjunto pedem 2 peças ou mais
    return !tem(p, palavrasFicha);
  });
  if (faltam.length) descartadas.push({ termo, motivo: `não está na ficha: ${faltam.join(', ')}` });
  else aprovados.push(termo);
}

const principal = aprovados[0] || '';
const secundarias = aprovados.slice(1, 1 + MAX_SECUNDARIAS);
if (!principal) avisos.push('Nenhum termo da base tem apoio na ficha. Conferir a ficha ou pedir as palavras-chave à analista.');
if (secundarias.length === 0 && principal) avisos.push('Só a principal passou. Sem secundárias, o critério de cobertura fica zerado.');

return JSON.stringify({
  tipo_produto: tipo.nome,
  principal,
  secundarias,
  palavras_chave: [principal, ...secundarias].filter(Boolean).join(', '),
  descartadas,
  fonte: FONTE,
  avisos,
});
