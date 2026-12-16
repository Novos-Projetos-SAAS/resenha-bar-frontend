import Swal from 'sweetalert2';

// null cancela toda a operação; sem permissão, cancelar não movimenta estoque.
export async function confirmarReposicao({permitido, comanda = false}) {
    if (!permitido) return {repor_estoque:false};
    const escolha = await Swal.fire({
        title:'Devolver ao estoque?',
        text:comanda ? 'Só os itens ainda pendentes serão repostos. Confirme apenas se todos os itens pendentes voltaram fisicamente ao estoque.' : 'Devolva apenas mercadorias intactas e insumos realmente disponíveis para reutilização.',
        customClass:{popup:'reposicao-modal',input:'reposicao-radio',htmlContainer:'reposicao-texto'},
        input:'radio',inputOptions:{nao:'Não devolver — manter a baixa original',sim:'Sim — confirmar devolução física'},
        inputValue:'nao',background:'var(--bg-surface)',color:'var(--text-primary)',confirmButtonColor:'#b9470b',showCancelButton:true,confirmButtonText:'Continuar',cancelButtonText:'Voltar',
        inputValidator:v=>!v?'Selecione uma opção.':undefined
    });
    if(!escolha.isConfirmed)return null;
    if(escolha.value!=='sim')return {repor_estoque:false};
    const motivo=await Swal.fire({
        title:'Motivo da devolução',input:'textarea',inputAttributes:{maxlength:'2000'},
        background:'var(--bg-surface)',color:'var(--text-primary)',confirmButtonColor:'#b9470b',showCancelButton:true,confirmButtonText:'Confirmar devolução',cancelButtonText:'Voltar',
        inputValidator:v=>!v?.trim()?'Informe o motivo da devolução física.':undefined
    });
    if(!motivo.isConfirmed)return null;
    return {repor_estoque:true,motivo:motivo.value.trim()};
}
