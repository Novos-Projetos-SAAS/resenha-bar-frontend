import Can from '@/components/ui/can/Can.jsx';
import AccessDenied from '@/components/ui/accessDenied';
import ReposicaoClient from './ReposicaoClient.jsx';
export const metadata={title:'Lista de compras | Admin'};
export default function Page(){
    return <Can perform="estoque.listar" fallback={<AccessDenied/>}><div className="page-container"><ReposicaoClient/></div></Can>;
}
