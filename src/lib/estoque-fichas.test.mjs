import test from 'node:test';
import assert from 'node:assert/strict';
import { converterEmbalagens, normalizarConsumo } from './estoque-fichas.mjs';
test('converte caixas e pacotes sem ponto flutuante',()=>{
    assert.equal(converterEmbalagens('3','24'),'72.000');
    assert.equal(converterEmbalagens('3','0,125'),'0.375');
    assert.equal(converterEmbalagens('2','0.001'),'0.002');
});
test('rejeita embalagens fracionadas, fator zero e overflow',()=>{
    for(const [q,f] of [['0','24'],['1.5','24'],['1','0'],['1','0.0001'],['999999999999','24']])assert.throws(()=>converterEmbalagens(q,f));
});
test('normaliza consumo respeitando unidade',()=>{
    assert.equal(normalizarConsumo('0,125','KG'),'0.125');
    assert.equal(normalizarConsumo('2','UN'),'2');
    assert.throws(()=>normalizarConsumo('0.5','UN'));
    assert.throws(()=>normalizarConsumo('0','ML'));
});
