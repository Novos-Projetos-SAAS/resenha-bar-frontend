import api from '@/lib/api';

export async function listarFornecedores(params, signal) {
    const { data } = await api.get('/fornecedores', { params, signal });
    return data.data;
}
export async function consultarCnpj(cnpj, signal) {
    const documento = cnpj.trim().toUpperCase().replace(/[.\/-]/g, '');
    const { data } = await api.get('/fornecedores/cnpj/' + encodeURIComponent(documento), { signal });
    return data.data.fornecedor;
}
export async function salvarFornecedor(id, dados) {
    const { data } = id ? await api.patch('/fornecedores/' + id, dados) : await api.post('/fornecedores', dados);
    return data.data.fornecedor;
}
export async function alterarStatusFornecedor(id, ativo) {
    const { data } = await api.patch('/fornecedores/' + id + '/status', { ativo });
    return data.data.fornecedor;
}
