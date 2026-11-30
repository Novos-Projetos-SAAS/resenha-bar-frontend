export const unidadesEstoque = { UN: 'Unidade', KG: 'Quilograma', G: 'Grama', L: 'Litro', ML: 'Mililitro' };
const campos = ['nome', 'unidade', 'categoria_id', 'fornecedor_preferencial_id', 'codigo', 'codigo_barras', 'estoque_minimo', 'estoque_ideal', 'custo_unitario'];
export function formularioMercadoria(registro = {}) {
    return Object.fromEntries(campos.map(c => [c, String(registro[c] ?? (c === 'unidade' ? 'UN' : c === 'estoque_minimo' ? '0' : ''))]));
}
export function payloadMercadoria(form, edicao = false) {
    const dados = {};
    for (const c of campos) {
        if (edicao && c === 'unidade') continue;
        const valor = String(form[c] ?? '').trim();
        if (['estoque_minimo', 'estoque_ideal', 'custo_unitario'].includes(c)) dados[c] = valor ? valor.replace(',', '.') : c === 'estoque_minimo' ? '0' : null;
        else dados[c] = valor || null;
    }
    return dados;
}
export function formatarQuantidade(valor) {
    const texto = String(valor ?? '');
    if (!/^\d+(?:\.\d+)?$/.test(texto)) return '—';
    const [inteiro, decimal = ''] = texto.split('.');
    const fracao = decimal.replace(/0+$/, '');
    return inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (fracao ? ',' + fracao : '');
}
