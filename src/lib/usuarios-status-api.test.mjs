import test from 'node:test';
import assert from 'node:assert/strict';
import { criarUsuariosStatusService } from './usuarios-status-api.mjs';

test('inativação e reativação usam PATCH nas rotas específicas de status', async () => {
    const chamadas = [];
    const api = criarUsuariosStatusService({
        patch: async (...args) => {
            chamadas.push(args);
            return { data: { status: 'success' } };
        }
    });
    assert.deepEqual(await api.inativarUsuario(2), { status: 'success' });
    assert.deepEqual(await api.reativarUsuario(2), { status: 'success' });
    assert.deepEqual(chamadas, [['/usuarios/2/inativar'], ['/usuarios/2/reativar']]);
});

test('erros HTTP são propagados sem simular sucesso', async () => {
    const erro = new Error('Acesso negado');
    const api = criarUsuariosStatusService({ patch: async () => { throw erro; } });
    await assert.rejects(api.inativarUsuario(2), erro);
    await assert.rejects(api.reativarUsuario(2), erro);
});
