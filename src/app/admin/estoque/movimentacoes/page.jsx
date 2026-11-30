import Can from '@/components/ui/can/Can.jsx';
import AccessDenied from '@/components/ui/accessDenied';
import MovimentacoesClient from './MovimentacoesClient.jsx';

export const metadata = { title: 'Movimentações de estoque | Admin' };
export default function Page() {
    return <Can perform="estoque.listar" fallback={<AccessDenied />}><div className="page-container"><MovimentacoesClient /></div></Can>;
}
