export const unidadesEstoque = { UN: 'Unidade', KG: 'Quilograma', G: 'Grama', L: 'Litro', ML: 'Mililitro' };
const campos = ['nome', 'unidade', 'categoria_id', 'fornecedor_preferencial_id', 'codigo', 'codigo_barras', 'estoque_minimo', 'estoque_ideal', 'custo_unitario'];
export function formularioMercadoria(registro = {}) {
    return Object.fromEntries(campos.map(c => {
        const valor = String(registro[c] ?? (c === 'unidade' ? 'UN' : c === 'estoque_minimo' ? '0' : ''));
        return [c, ['estoque_minimo','estoque_ideal','custo_unitario'].includes(c) ? valor.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '').replace('.', ',') : valor];
    }));
}
// Sem separador de milhares: ponto ou vírgula decimal. Zeros finais não contam como fração.
export function normalizarDecimal(valor, casas, limiteInteiros = 12) {
    const v = String(valor ?? '').trim().replace(',', '.');
    if (!v) return '';
    if (!/^\d+(?:\.\d*)?$/.test(v)) throw new Error('Informe um número não negativo, sem separador de milhares.');
    const [inteiro, fracao = ''] = v.split('.');
    const i = inteiro.replace(/^0+(?=\d)/, '');
    const f = fracao.replace(/0+$/, '');
    if (i.length > limiteInteiros || f.length > casas) throw new Error(casas === 0 ? 'Para unidades, informe uma quantidade inteira.' : 'Utilize até ' + casas + ' casas decimais.');
    return i + (f ? '.' + f : '');
}
export function payloadMercadoria(form, edicao = false) {
    const dados = {};
    for (const c of campos) {
        if (edicao && c === 'unidade') continue;
        const valor = String(form[c] ?? '').trim();
        if (['estoque_minimo', 'estoque_ideal', 'custo_unitario'].includes(c)) dados[c] = valor ? normalizarDecimal(valor, c === 'custo_unitario' ? 4 : form.unidade === 'UN' ? 0 : 3, c === 'custo_unitario' ? 11 : 12) : c === 'estoque_minimo' ? '0' : null;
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
