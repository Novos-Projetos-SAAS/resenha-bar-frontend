import Can from "@/components/ui/can/Can";
import AccessDenied from "@/components/ui/accessDenied";
import CozinhaClient from "./CozinhaClient";

export const metadata = { title: "Cozinha | Admin" };

export default function CozinhaPage() {
    return (
        <Can perform="cozinha.fila" fallback={<AccessDenied mensagem="Para acessar a cozinha, solicite ao administrador a permissão cozinha.fila (Visualizar a fila de preparo da cozinha)." />}>
            <CozinhaClient />
        </Can>
    );
}