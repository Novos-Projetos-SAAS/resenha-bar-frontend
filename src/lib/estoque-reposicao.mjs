import { formatarQuantidade } from './estoque-cadastro.mjs';
export function textoListaCompras(itens){
    const grupos=new Map();
    for(const i of itens){
        const grupo=i.fornecedor_ativo&&i.fornecedor_nome?i.fornecedor_nome:'Fornecedor a definir';
        if(!grupos.has(grupo))grupos.set(grupo,[]);
        grupos.get(grupo).push(i);
    }
    return ['LISTA DE COMPRAS — RESENHA BAR',...[...grupos].flatMap(([grupo,lista])=>['',grupo,...lista.map(i=>'- '+i.nome+' — '+(i.quantidade_sugerida==null?'definir quantidade':formatarQuantidade(i.quantidade_sugerida)+' '+i.unidade)+' (saldo: '+formatarQuantidade(i.saldo)+' '+i.unidade+')')])].join('\n');
}
