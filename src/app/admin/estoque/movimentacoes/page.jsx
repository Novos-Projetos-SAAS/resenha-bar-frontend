import Can from '@/components/ui/can/Can.jsx';
import AccessDenied from '@/components/ui/accessDenied';
import MovimentacoesClient from './MovimentacoesClient.jsx';

export const metadata = { title: 'Movimentações de estoque | Admin' };
export default async function Page({ searchParams }) {
    const params = await searchParams;
    const item = typeof params?.item === 'string' && /^\d{1,10}$/.test(params.item) ? params.item : '';
    return <Can perform="estoque.listar" fallback={<AccessDenied />}><div className="page-container"><MovimentacoesClient key={item} itemInicial={item} /></div></Can>;
}
