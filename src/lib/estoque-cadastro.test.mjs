import test from 'node:test';
import assert from 'node:assert/strict';
import { formularioMercadoria, payloadMercadoria, formatarQuantidade } from './estoque-cadastro.mjs';

test('novo formulário e edição não enviam saldo nem campos internos', () => {
    const form = formularioMercadoria({ id: 3, saldo: '42.000', nome: 'Bebida', ativo: true, unidade: 'UN' });
    const payload = payloadMercadoria(form, true);
    assert.equal(payload.saldo, undefined);
    assert.equal(payload.id, undefined);
    assert.equal(payload.ativo, undefined);
    assert.equal(payload.unidade, undefined);
    assert.equal(payload.estoque_minimo, '0');
});
test('normaliza números brasileiros sem conversão para ponto flutuante', () => {
    const form = { ...formularioMercadoria({unidade:'ML'}), estoque_minimo: '0,125', estoque_ideal: '1,500', custo_unitario: '12,3456' };
    const p = payloadMercadoria(form);
    assert.equal(p.estoque_minimo, '0.125');
    assert.equal(p.estoque_ideal, '1.5');
    assert.equal(p.custo_unitario, '12.3456');
    assert.equal(p.fornecedor_preferencial_id, null);
});
test('exibe decimais sem perda de precisão', () => {
    assert.equal(formatarQuantidade('1234.125'), '1.234,125');
    assert.equal(formatarQuantidade('12.000'), '12');
    assert.equal(formatarQuantidade(null), '—');
});

test('edição aceita zeros decimais de registros PostgreSQL e custo com vírgula', async () => {
    const { formularioMercadoria, payloadMercadoria, normalizarDecimal } = await import('./estoque-cadastro.mjs');
    const f = formularioMercadoria({nome:'Cerveja',unidade:'UN',estoque_minimo:'4.000',estoque_ideal:'24.000',custo_unitario:'10.0000'});
    assert.equal(f.estoque_minimo,'4');
    assert.equal(payloadMercadoria({...f,estoque_minimo:'4.000',custo_unitario:'10,0000'},true).estoque_minimo,'4');
    assert.equal(payloadMercadoria({...f,custo_unitario:'10,0000'},true).custo_unitario,'10');
    assert.throws(()=>normalizarDecimal('4,001',0));
    assert.throws(()=>normalizarDecimal('1,23456',4));
});
