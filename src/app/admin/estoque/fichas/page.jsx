import Can from '@/components/ui/can/Can.jsx';
import AccessDenied from '@/components/ui/accessDenied';
import FichasClient from './FichasClient.jsx';
export const metadata={title:'Embalagens e fichas técnicas | Admin'};
export default function Page(){
    return <Can perform="estoque.listar" fallback={<AccessDenied/>}><div className="page-container"><FichasClient/></div></Can>;
}
