import { gerarIdempotencyKey } from './public-session.mjs';
import { converterEmbalagens } from './estoque-fichas.mjs';
export const tiposManuais = {
    INICIAL: ['Estoque inicial','estoque.entrada',1], COMPRA: ['Compra / recebimento','estoque.entrada',1],
    PERDA: ['Perda / quebra','estoque.saida',-1], VENCIMENTO: ['Vencimento','estoque.saida',-1],
    CONSUMO_INTERNO: ['Consumo interno','estoque.saida',-1], CORTESIA: ['Cortesia','estoque.saida',-1],
    DEVOLUCAO_FORNECEDOR: ['Devolução ao fornecedor','estoque.saida',-1], AJUSTE: ['Ajuste de estoque','estoque.ajustar',0]
};
export const tiposHistorico = { ...Object.fromEntries(Object.entries(tiposManuais).map(([k,v]) => [k,v[0]])), VENDA_RAPIDA:'Venda rápida', PEDIDO_COMANDA:'Pedido em comanda', PEDIDO_QR:'Pedido QR Code', ESTORNO:'Estorno' };
export const origens = { NOTA_FISCAL:'Nota fiscal', CUPOM_FISCAL:'Cupom fiscal', RECIBO:'Recibo', SEM_DOCUMENTO:'Sem documento', OUTRA:'Outra origem' };
export function montarMovimentacao(form, chave) {
    const tipo = form.tipo;
    if (!Object.hasOwn(tiposManuais,tipo)) throw new Error('Selecione o tipo de movimentação.');
    if (!form.itens.length || form.itens.length > 200) throw new Error('Informe de 1 a 200 mercadorias.');
    if (tiposManuais[tipo][2] <= 0 && !form.motivo.trim()) throw new Error('Informe o motivo.');
    if (form.origem_referencia.trim() && !form.origem_tipo) throw new Error('Selecione a origem do documento.');
    const itens = form.itens.map(i => {
        const embalagem = i.embalagem_id ? i.embalagens?.find(b=>String(b.id)===String(i.embalagem_id) && b.ativo) : null;
        if(i.embalagem_id&&!embalagem)throw new Error('Embalagem não disponível.');
        const q = embalagem ? converterEmbalagens(i.quantidade,embalagem.fator) : String(i.quantidade).trim().replace(',','.');
        if (!/^\d{1,12}(?:\.\d{1,3})?$/.test(q) || !/[1-9]/.test(q) || (i.unidade === 'UN' && q.includes('.') && /[1-9]/.test(q.split('.')[1]))) throw new Error('Quantidade inválida para ' + i.nome + '.');
        const sinal = tiposManuais[tipo][2] || (i.direcao === 'saida' ? -1 : 1);
        return { item_estoque_id: i.id, quantidade: (sinal < 0 ? '-' : '') + q };
    });
    return {
        tipo, chave_idempotencia: chave, itens,
        fornecedor_id: ['COMPRA','INICIAL','DEVOLUCAO_FORNECEDOR'].includes(tipo) && form.fornecedor_id ? Number(form.fornecedor_id) : null,
        origem_tipo: form.origem_tipo || null,
        origem_referencia: form.origem_tipo ? form.origem_referencia.trim() || null : null,
        motivo: form.motivo.trim() || null,
        ocorrido_em: form.ocorrido_em ? new Date(form.ocorrido_em + ':00-03:00').toISOString() : null
    };
}
export function chaveNova(cryptoImpl = globalThis.crypto) { return gerarIdempotencyKey(cryptoImpl); }
export function formatarData(valor) {
    if (!valor) return '—';
    return new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'}).format(new Date(valor));
}
