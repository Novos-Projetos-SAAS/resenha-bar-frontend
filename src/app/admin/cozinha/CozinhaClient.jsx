"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
    CheckCircle2,
    ChefHat,
    Clock,
    Loader2,
    RefreshCw,
    Utensils
} from "lucide-react";
import Swal from "sweetalert2";
import AccessDenied from "@/components/ui/accessDenied";
import { listarFilaCozinha, atualizarStatusItem } from "@/services/itens-comanda.service";
import { useAuth } from "@/hooks/useAuth";
import { conectarSocket } from "@/lib/socket";
import styles from "./page.module.css";

const formatarHora = data => new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit"
}).format(new Date(data));

const tempoEspera = data => {
    const minutos = Math.max(0, Math.floor((Date.now() - new Date(data).getTime()) / 60000));
    if (minutos < 1) return "Agora";
    if (minutos < 60) return `${minutos} min`;
    return `${Math.floor(minutos / 60)}h ${minutos % 60}min`;
};

const proximoStatus = status => {
    if (status === "Pendente") return "Preparando";
    if (status === "Preparando") return "Pronto";
    if (status === "Pronto") return "Entregue";
    return null;
};

const textoAcao = status => {
    if (status === "Pendente") return "Iniciar preparo";
    if (status === "Preparando") return "Marcar pronto";
    return "Marcar entregue";
};

const IconeAcao = ({ status }) => {
    if (status === "Pendente") return <ChefHat size={17} />;
    if (status === "Preparando") return <CheckCircle2 size={17} />;
    return <Utensils size={17} />;
};

export default function CozinhaClient() {
    const { hasPermission } = useAuth();
    const [fila, setFila] = useState([]);
    const [loading, setLoading] = useState(true);
    const [bloqueio, setBloqueio] = useState(null);
    const [actionLoading, setActionLoading] = useState(null);
    const versaoFila = useRef(0);
    const acaoEmCurso = useRef(false);

    const podeAlterar = hasPermission("cozinha.status");

    const carregarFila = async (silencioso = false) => {
        const versao = ++versaoFila.current;
        try {
            if (!silencioso) setLoading(true);

            const response = await listarFilaCozinha();
            if (versao === versaoFila.current) {
                setFila(response?.data?.fila || []);
                setBloqueio(null);
            }
        } catch (error) {
            if (versao !== versaoFila.current) return;
            const status = error.response?.status;
            if (status === 401 || status === 403) {
                setFila([]);
                setBloqueio(status === 403
                    ? "Para acessar a cozinha, solicite ao administrador a permissão cozinha.fila (Visualizar a fila de preparo da cozinha)."
                    : "Sua sessão não está autorizada. Entre novamente ou solicite ajuda ao administrador.");
                return;
            }
            if (!silencioso) {
                await Swal.fire({
                    title: "Erro ao carregar cozinha",
                    text: error.response?.data?.message || "Não foi possível carregar os pedidos.",
                    icon: "error",
                    confirmButtonColor: "var(--brand-red)"
                });
            }
        } finally {
            if (versao === versaoFila.current) setLoading(false);
        }
    };

    useEffect(() => {
        carregarFila();

        const socket = conectarSocket();
        if (!socket) return undefined;

        const entrarNaSala = () => { socket.emit("entrar_sala", "cozinha"); void carregarFila(true); };
        const atualizarFila = () => carregarFila(true);

        socket.on("connect", entrarNaSala);
        socket.on("novo_pedido_cozinha", atualizarFila);
        socket.on("pedido_cozinha_atualizado", atualizarFila);

        if (socket.connected) entrarNaSala();

        const intervalo = window.setInterval(() => {
            carregarFila(true);
        }, 45000);

        return () => {
            ++versaoFila.current;
            window.clearInterval(intervalo);
            socket.off("connect", entrarNaSala);
            socket.off("novo_pedido_cozinha", atualizarFila);
            socket.off("pedido_cozinha_atualizado", atualizarFila);
            socket.emit("sair_sala", "cozinha");
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const pendentes = useMemo(() => fila.filter(item => item.status_pedido === "Pendente"), [fila]);
    const preparando = useMemo(() => fila.filter(item => item.status_pedido === "Preparando"), [fila]);
    const prontos = useMemo(() => fila.filter(item => item.status_pedido === "Pronto"), [fila]);

    const alterarStatus = async item => {
        const status = proximoStatus(item.status_pedido);
        if (!status || acaoEmCurso.current) return;
        acaoEmCurso.current = true;

        try {
            setActionLoading(item.item_id);
            await atualizarStatusItem(item.item_id, status);
            // Atualiza imediatamente após confirmação do servidor, sem depender do socket.
            ++versaoFila.current;
            setFila(atual => status === 'Entregue' ? atual.filter(i => i.item_id !== item.item_id) : atual.map(i => i.item_id === item.item_id ? {...i, status_pedido:status} : i));
            void carregarFila(true);
        } catch (error) {
            await Swal.fire({
                title: "Não foi possível atualizar",
                text: error.response?.data?.message || "Erro ao alterar o status.",
                icon: "error",
                confirmButtonColor: "var(--brand-red)"
            });
        } finally {
            acaoEmCurso.current = false;
            setActionLoading(null);
        }
    };

    const renderPedido = item => (
        <article className={styles.orderCard} key={item.item_id}>
            <div className={styles.cardHeader}>
                <div>
                    <strong>Mesa {item.numero_mesa}</strong>
                    <span>
                        {item.pedido_id ? `Pedido #${item.pedido_id}` : `Comanda #${item.comanda_id}`}
                    </span>
                </div>
                <span className={styles.time}><Clock size={14} /> {tempoEspera(item.criado_em)}</span>
            </div>

            <div className={styles.requester}>
                Solicitante: <strong>{item.solicitante_nome || item.cliente_nome || "Atendimento"}</strong>
            </div>

            <div className={styles.product}>
                <span className={styles.quantity}>{item.quantidade}x</span>
                <div>
                    <strong>{item.produto_nome}</strong>
                    {item.observacao && <p>{item.observacao}</p>}
                </div>
            </div>

            <div className={styles.meta}>
                <span>{item.origem}</span>
                <span>{formatarHora(item.criado_em)}</span>
            </div>

            {podeAlterar && (
                <button
                    type="button"
                    disabled={actionLoading !== null}
                    onClick={() => alterarStatus(item)}
                >
                    {actionLoading === item.item_id
                        ? <Loader2 size={17} className={styles.spinner} />
                        : <IconeAcao status={item.status_pedido} />}
                    {textoAcao(item.status_pedido)}
                </button>
            )}
        </article>
    );

    if (bloqueio) return <AccessDenied mensagem={bloqueio} />;

    if (loading) {
        return <div className={styles.loading}><Loader2 className={styles.spinner} /> Carregando cozinha...</div>;
    }

    return (
        <div className={styles.container}>
            <div className={styles.header}>
                <div>
                    <h1>Cozinha</h1>
                    <p>Pedidos ativos para produção em tempo real.</p>
                </div>
                <button type="button" className={styles.refresh} onClick={() => carregarFila()}>
                    <RefreshCw size={18} /> Atualizar
                </button>
            </div>

            <div className={styles.board}>
                <section className={styles.column}>
                    <div className={styles.columnHeader}>
                        <span>Pendentes</span>
                        <strong>{pendentes.length}</strong>
                    </div>
                    <div className={styles.cards}>
                        {pendentes.length
                            ? pendentes.map(renderPedido)
                            : <div className={styles.empty}>Nenhum pedido pendente.</div>}
                    </div>
                </section>

                <section className={styles.column}>
                    <div className={styles.columnHeader}>
                        <span>Em preparo</span>
                        <strong>{preparando.length}</strong>
                    </div>
                    <div className={styles.cards}>
                        {preparando.length
                            ? preparando.map(renderPedido)
                            : <div className={styles.empty}>Nenhum pedido em preparo.</div>}
                    </div>
                </section>

                <section className={styles.column}>
                    <div className={styles.columnHeader}>
                        <span>Prontos</span>
                        <strong>{prontos.length}</strong>
                    </div>
                    <div className={styles.cards}>
                        {prontos.length
                            ? prontos.map(renderPedido)
                            : <div className={styles.empty}>Nenhum pedido pronto.</div>}
                    </div>
                </section>
            </div>
        </div>
    );
}
