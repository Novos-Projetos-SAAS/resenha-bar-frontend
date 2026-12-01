import test from 'node:test';
import assert from 'node:assert/strict';
import { textoListaCompras } from './estoque-reposicao.mjs';
test('lista agrupa fornecedores e não inventa quantidade sem meta',()=>{
    const texto=textoListaCompras([
        {nome:'Cerveja',saldo:'0',unidade:'UN',quantidade_sugerida:'48.000',fornecedor_ativo:true,fornecedor_nome:'Distribuidora'},
        {nome:'Batata',saldo:'1.250',unidade:'KG',quantidade_sugerida:'3.750',fornecedor_ativo:true,fornecedor_nome:'Distribuidora'},
        {nome:'Gelo',saldo:'0',unidade:'KG',quantidade_sugerida:null,fornecedor_ativo:false,fornecedor_nome:'Antigo'}
    ]);
    assert.match(texto,/Distribuidora\n- Cerveja — 48 UN/);
    assert.match(texto,/Batata — 3,75 KG/);
    assert.match(texto,/Fornecedor a definir\n- Gelo — definir quantidade/);
    assert.doesNotMatch(texto,/Antigo/);
});
