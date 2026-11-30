import api from "@/lib/api";
import { gerarIdempotencyKey } from '@/lib/public-session.mjs';

export async function listarItensComanda(comandaId) {
    const response = await api.get(`/itens-comanda/comanda/${comandaId}`);
    return response.data;
}

export async function adicionarItemComanda({ comanda_id, produto_id, quantidade, observacao, idempotency_key = gerarIdempotencyKey() }) {
    const response = await api.post("/itens-comanda/admin", { comanda_id, produto_id, quantidade, observacao, idempotency_key });
    return response.data;
}

export async function removerItemComanda(itemId, reposicao = {}) {
    const response = await api.delete(`/itens-comanda/${itemId}`, { data: reposicao });
    return response.data;
}

export async function listarFilaCozinha() {
    const response = await api.get("/itens-comanda/fila/cozinha");
    return response.data;
}

export async function atualizarStatusItem(itemId, status_pedido) {
    const response = await api.patch(`/itens-comanda/${itemId}/status`, { status_pedido });
    return response.data;
}