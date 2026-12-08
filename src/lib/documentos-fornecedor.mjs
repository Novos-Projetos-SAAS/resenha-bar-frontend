// Documentos são texto; o CNPJ aceita letras nas 12 primeiras posições.
function agrupar(valor, tamanhos, separadores) {
    let resultado = '', inicio = 0;
    for (let i = 0; i < tamanhos.length && inicio < valor.length; i++) {
        if (i) resultado += separadores[i - 1];
        resultado += valor.slice(inicio, inicio + tamanhos[i]);
        inicio += tamanhos[i];
    }
    return resultado;
}

export function mascaraCpf(valor) {
    return agrupar(String(valor ?? '').replace(/\D/g, '').slice(0, 11), [3,3,3,2], ['.','.','-']);
}

export function mascaraCnpj(valor) {
    const limpo = String(valor ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const base = limpo.slice(0, 12);
    const dv = limpo.slice(12).replace(/\D/g, '').slice(0, 2);
    return agrupar(base + dv, [2,3,3,4,2], ['.','.','/','-']);
}
