export function criarUsuariosStatusService(cliente) {
    return {
        async inativarUsuario(id) {
            const response = await cliente.patch(`/usuarios/${id}/inativar`);
            return response.data;
        },
        async reativarUsuario(id) {
            const response = await cliente.patch(`/usuarios/${id}/reativar`);
            return response.data;
        }
    };
}
