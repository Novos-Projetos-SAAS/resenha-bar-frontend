import { useEffect, useRef } from 'react';

// Debounce com callback atualizado, sem reiniciar por mudanças de paginação.
export function useBuscaEstoque(valor, aplicar, atraso = 350) {
    const callback = useRef(aplicar);
    useEffect(() => { callback.current = aplicar; }, [aplicar]);
    useEffect(() => {
        const timer = setTimeout(() => callback.current(valor), atraso);
        return () => clearTimeout(timer);
    }, [valor, atraso]);
}
