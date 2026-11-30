import Can from '@/components/ui/can/Can.jsx';
import AccessDenied from '@/components/ui/accessDenied';
import FornecedoresClient from './FornecedoresClient.jsx';

export const metadata = { title: 'Fornecedores | Admin' };
export default function FornecedoresPage() {
    return (
        <Can perform="fornecedores.listar" fallback={<AccessDenied />}>
            <div className="page-container"><FornecedoresClient /></div>
        </Can>
    );
}
