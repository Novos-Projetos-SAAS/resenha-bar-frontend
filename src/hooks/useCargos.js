"use client";

import { useState, useEffect, useCallback } from "react";
import { listarCargos as listarCargosApi } from "@/services/cargos.service";
import { useAuth } from "@/hooks/useAuth";

function extrairCargos(data) {
    const payload = data?.data?.cargos || data?.data || data?.cargos || data;
    return Array.isArray(payload) ? payload : [];
}

export function useCargos() {
    const { isReady, hasPermission } = useAuth();
    const autorizado = Boolean(isReady && hasPermission("cargos.listar"));
    const [cargos, setCargos] = useState([]);
    const [loading, setLoading] = useState(true);

    const fetchCargos = useCallback(async () => {
        if (!autorizado) {
            setCargos([]);
            setLoading(false);
            return [];
        }
        setLoading(true);
        try {
            const lista = extrairCargos(await listarCargosApi());
            setCargos(lista);
            return lista;
        } catch (error) {
            setCargos([]);
            if ([401, 403].includes(error.response?.status)) return [];
            throw error;
        } finally {
            setLoading(false);
        }
    }, [autorizado]);

    useEffect(() => {
        let ativo = true;
        if (!autorizado) {
            setCargos([]);
            setLoading(false);
            return () => { ativo = false; };
        }

        setLoading(true);
        listarCargosApi().then(data => {
            if (ativo) setCargos(extrairCargos(data));
        }).catch(error => {
            if (!ativo) return;
            setCargos([]);
            // 401/403 são respostas esperadas de autorização. Não serializar AxiosError.
            if (![401, 403].includes(error.response?.status)) {
                console.warn("Não foi possível carregar os cargos.", error.response?.status || error.message);
            }
        }).finally(() => {
            if (ativo) setLoading(false);
        });

        return () => { ativo = false; };
    }, [autorizado]);

    return {
        cargos: autorizado ? cargos : [],
        loading: autorizado ? loading : false,
        listarCargos: fetchCargos
    };
}
