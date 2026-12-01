import Can from '@/components/ui/can/Can.jsx';
import AccessDenied from '@/components/ui/accessDenied';
import InventarioClient from './InventarioClient.jsx';

export const metadata={title:'Inventário | Admin'};
export default function Page(){
    return <Can perform="estoque.listar" fallback={<AccessDenied/>}><Can perform="estoque.inventario" fallback={<AccessDenied/>}><div className="page-container"><InventarioClient/></div></Can></Can>;
}
