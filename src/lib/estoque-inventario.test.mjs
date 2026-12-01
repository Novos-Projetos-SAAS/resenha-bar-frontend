import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizarContagem,diferencaContagem } from './estoque-inventario.mjs';
test('zero não é ausência e aceita quantidade fracionária para peso',()=>{
    assert.equal(normalizarContagem('0','UN'),'0.000');
    assert.equal(normalizarContagem('1,125','KG'),'1.125');
    assert.throws(()=>normalizarContagem('','UN'));
    assert.throws(()=>normalizarContagem('0,5','UN'));
});
test('diferença exata com sinal, zero e contagem não preenchida',()=>{
    assert.equal(diferencaContagem('46','48','UN'),'-2.000');
    assert.equal(diferencaContagem('0,3','0,1','KG'),'+0.200');
    assert.equal(diferencaContagem('48','48','UN'),'0.000');
    assert.equal(diferencaContagem('','48','UN'),null);
});
