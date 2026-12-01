import api from '@/lib/api';

const base = '/estoque';
export async function listarMercadorias(params, signal) {
    const { data } = await api.get(base + '/itens', { params, signal });
    return data.data;
}
export async function resumoEstoque(signal) {
    const { data } = await api.get(base + '/resumo', { signal });
    return data.data;
}
export async function opcoesEstoque(signal) {
    const { data } = await api.get(base + '/opcoes', { signal });
    return data.data;
}
export async function salvarMercadoria(id, dados) {
    const { data } = id ? await api.patch(base + '/itens/' + id, dados) : await api.post(base + '/itens', dados);
    return data.data.item;
}
export async function statusMercadoria(id, ativo) {
    const { data } = await api.patch(base + '/itens/' + id + '/status', { ativo });
    return data.data.item;
}
export async function salvarCategoriaEstoque(id, nome) {
    const { data } = id ? await api.patch(base + '/categorias/' + id, { nome }) : await api.post(base + '/categorias', { nome });
    return data.data.categoria;
}
export async function statusCategoriaEstoque(id, ativo) {
    const { data } = await api.patch(base + '/categorias/' + id + '/status', { ativo });
    return data.data.categoria;
}

export async function registrarMovimentacao(dados) {
    const { data } = await api.post(base + '/movimentacoes', dados);
    return data.data;
}
export async function listarMovimentacoes(params, signal) {
    const { data } = await api.get(base + '/movimentacoes', { params, signal });
    return data.data;
}
export async function detalharOperacao(id, signal) {
    const { data } = await api.get(base + '/operacoes/' + id, { signal });
    return data.data;
}

export async function listarEmbalagens(id, signal) {
    const {data}=await api.get(base+'/itens/'+id+'/embalagens',{signal});
    return data.data.embalagens;
}
export async function criarEmbalagem(id,dados) {
    const {data}=await api.post(base+'/itens/'+id+'/embalagens',dados);
    return data.data.embalagem;
}
export async function statusEmbalagem(id,ativo) {
    const {data}=await api.patch(base+'/embalagens/'+id+'/status',{ativo});
    return data.data.embalagem;
}
export async function listarFichas(params,signal) {
    const {data}=await api.get(base+'/fichas',{params,signal});
    return data.data;
}
export async function obterFicha(id,signal) {
    const {data}=await api.get(base+'/fichas/'+id,{signal});
    return data.data;
}
export async function salvarFicha(id,itens) {
    const {data}=await api.put(base+'/fichas/'+id,{itens});
    return data.data;
}

export async function listarInventarios(params,signal){
    const {data}=await api.get(base+'/inventarios',{params,signal});return data.data;
}
export async function obterInventario(id,signal){
    const {data}=await api.get(base+'/inventarios/'+id,{signal});return data.data;
}
export async function criarInventario(payload){
    const {data}=await api.post(base+'/inventarios',payload);return data.data;
}
export async function salvarContagens(id,payload){
    const {data}=await api.put(base+'/inventarios/'+id+'/contagens',payload);return data.data;
}
export async function acaoInventario(id,acao,payload){
    const {data}=await api.patch(base+'/inventarios/'+id+'/'+acao,payload);return data.data;
}

export async function listarReposicao(params,signal){
    const {data}=await api.get(base+'/reposicao',{params,signal});return data.data;
}
