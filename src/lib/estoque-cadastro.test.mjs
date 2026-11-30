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
    const form = { ...formularioMercadoria(), estoque_minimo: '0,125', estoque_ideal: '1,500', custo_unitario: '12,3456' };
    const p = payloadMercadoria(form);
    assert.equal(p.estoque_minimo, '0.125');
    assert.equal(p.estoque_ideal, '1.500');
    assert.equal(p.custo_unitario, '12.3456');
    assert.equal(p.fornecedor_preferencial_id, null);
});
test('exibe decimais sem perda de precisão', () => {
    assert.equal(formatarQuantidade('1234.125'), '1.234,125');
    assert.equal(formatarQuantidade('12.000'), '12');
    assert.equal(formatarQuantidade(null), '—');
});
