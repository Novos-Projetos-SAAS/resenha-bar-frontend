import { useEffect } from 'react';
import Swal from 'sweetalert2';

export async function confirmarEstoque(texto) {
    const resultado = await Swal.fire({
        icon: 'warning', title: 'Confirmar operação', text: texto,
        showCancelButton: true, confirmButtonText: 'Confirmar', cancelButtonText: 'Voltar',
        confirmButtonColor: '#b9470b', focusCancel: true
    });
    return resultado.isConfirmed;
}
export function erroEstoque(texto) {
    return Swal.fire({icon:'error',title:'Não foi possível concluir',text:String(texto),confirmButtonText:'Entendi',confirmButtonColor:'#b9470b'});
}
// Exibe erros de ação sem apagar os dados que o usuário digitou.
export function useErroEstoque(...erros) {
    const mensagem = erros.filter(Boolean).join('\n');
    useEffect(() => { if (mensagem) void erroEstoque(mensagem); }, [mensagem]);
}
