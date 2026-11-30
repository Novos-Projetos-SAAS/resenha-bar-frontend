import Can from '@/components/ui/can/Can.jsx';
import AccessDenied from '@/components/ui/accessDenied';
import EstoqueClient from './EstoqueClient.jsx';

export const metadata = { title: 'Estoque | Admin' };

export default function EstoquePage() {
    return (
        <Can perform="estoque.listar" fallback={<AccessDenied />}>
            <div className="page-container"><EstoqueClient /></div>
        </Can>
    );
}
