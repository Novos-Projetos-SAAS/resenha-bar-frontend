"use client";

import { useState } from "react";
import Swal from "sweetalert2";
import ModalVendaRapida from "./index.jsx";
import { registrarVendaRapida } from "@/services/caixas.service";
import { agendarFeedbackVendaConcluida } from "@/lib/venda-rapida-feedback.mjs";

const elevarAlerta = () => {
    const container = Swal.getContainer();
    if (container) container.style.zIndex = "10000000";
};

export default function GlobalVendaRapida({ open, onClose }) {
    const [isLoading, setIsLoading] = useState(false);

    const finalizarVenda = async dados => {
        try {
            setIsLoading(true);
            const resultado=await registrarVendaRapida(dados);

            window.dispatchEvent(new CustomEvent("venda-rapida:concluida"));

            if(resultado?.data?.repetida && resultado.data.venda?.status==="Cancelada"){
                await Swal.fire({icon:"info",title:"Venda já registrada e cancelada",text:"Nenhuma nova cobrança ou baixa foi realizada.",didOpen:elevarAlerta});
                return true;
            }
            agendarFeedbackVendaConcluida({
                mostrar: opcoes => Swal.fire(opcoes),
                opcoes: { didOpen: elevarAlerta }
            });

            return true;
        } catch (error) {
            await Swal.fire({
                icon: "error",
                title: "Não foi possível finalizar a venda",
                text: error.response?.data?.message || "Erro ao registrar a venda rápida.",
                confirmButtonColor: "#ef4444",
                didOpen: elevarAlerta
            });
            return false;
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <ModalVendaRapida
            open={open}
            onClose={onClose}
            onFinalizar={finalizarVenda}
            isLoading={isLoading}
        />
    );
}
