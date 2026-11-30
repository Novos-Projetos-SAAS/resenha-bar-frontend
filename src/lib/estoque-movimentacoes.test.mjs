import test from 'node:test';
import assert from 'node:assert/strict';
import { montarMovimentacao } from './estoque-movimentacoes.mjs';
const base = { tipo:'COMPRA', fornecedor_id:'3', origem_tipo:'NOTA_FISCAL', origem_referencia:'000123', motivo:'', ocorrido_em:'2026-11-29T10:00', itens:[{id:1,nome:'Cerveja',unidade:'UN',quantidade:'24'}] };
test('entrada conserva referência fiscal e data no horário de Brasília',()=>{
    const p=montarMovimentacao(base,'chave');
    assert.equal(p.origem_referencia,'000123');
    assert.equal(p.fornecedor_id,3);
    assert.equal(p.ocorrido_em,'2026-11-29T13:00:00.000Z');
    assert.equal(p.itens[0].quantidade,'24');
});
test('saídas e ajustes produzem sinal correto',()=>{
    assert.equal(montarMovimentacao({...base,tipo:'PERDA',motivo:'Quebra'},'chave').itens[0].quantidade,'-24');
    assert.equal(montarMovimentacao({...base,tipo:'AJUSTE',motivo:'Conferência',itens:[{...base.itens[0],direcao:'saida'}]},'chave').itens[0].quantidade,'-24');
});
test('quantidade decimal exata e validação de motivo e unidade',()=>{
    assert.equal(montarMovimentacao({...base,itens:[{...base.itens[0],unidade:'KG',quantidade:'0,125'}]},'chave').itens[0].quantidade,'0.125');
    for(const q of ['0','-1','1.5','0.0001']) assert.throws(()=>montarMovimentacao({...base,itens:[{...base.itens[0],quantidade:q}]},'chave'));
    assert.throws(()=>montarMovimentacao({...base,tipo:'PERDA'},'chave'));
});
test('reenvio com mesma chave conserva o payload',()=>{
    assert.deepEqual(montarMovimentacao(base,'mesma'),montarMovimentacao(base,'mesma'));
});

test('lançamento com embalagem converte para unidade base e mantém payload estável',()=>{
    const form={...base,itens:[{...base.itens[0],quantidade:'3',embalagem_id:'5',embalagens:[{id:5,ativo:true,fator:'24.000'}]}]};
    assert.equal(montarMovimentacao(form,'chave').itens[0].quantidade,'72.000');
    assert.deepEqual(montarMovimentacao(form,'chave'),montarMovimentacao(form,'chave'));
    assert.throws(()=>montarMovimentacao({...form,itens:[{...form.itens[0],embalagem_id:'99'}]},'chave'));
});
