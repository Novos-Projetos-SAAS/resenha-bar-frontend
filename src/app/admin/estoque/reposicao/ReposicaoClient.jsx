'use client';
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {listarReposicao,opcoesEstoque} from '@/services/estoque.service';
import {formatarQuantidade} from '@/lib/estoque-cadastro.mjs';
import {textoListaCompras} from '@/lib/estoque-reposicao.mjs';
import { confirmarEstoque, useErroEstoque, validarCampoEstoque } from '@/lib/estoque-feedback';
import { useBuscaEstoque } from '@/hooks/useBuscaEstoque';
import styles from '../Estoque.module.css';

const inicial={termo:'',situacao:'',categoria_id:'',fornecedor_id:'',pagina:1,limite:20};
const msg=e=>e?.response?.data?.message||'Não foi possível carregar a lista. Tente novamente.';
export default function ReposicaoClient(){
    const [filtros,setFiltros]=useState(inicial);
    const [termo,setTermo]=useState('');
    const [revisao,setRevisao]=useState(0);
    const [lista,setLista]=useState([]);
    const [total,setTotal]=useState(0);
    const [paginas,setPaginas]=useState(1);
    const [opcoes,setOpcoes]=useState({categorias:[],fornecedores:[]});
    const [carregando,setCarregando]=useState(true);
    const [erro,setErro]=useState('');
    const [erroOpcoes,setErroOpcoes]=useState('');
    const [aviso,setAviso]=useState('');
    const [copiando,setCopiando]=useState(false);
    const [textoManual,setTextoManual]=useState('');
    const requisicao=useRef(null);
    useEffect(()=>{
        const c=new AbortController();
        listarReposicao(filtros,c.signal).then(d=>{
            if(!c.signal.aborted){
                setLista(d.itens);setTotal(d.paginacao.total_registros);setPaginas(d.paginacao.total_paginas);
                if(filtros.pagina>d.paginacao.total_paginas)setFiltros(f=>({...f,pagina:d.paginacao.total_paginas}));
            }
        }).catch(e=>{if(!c.signal.aborted){setLista([]);setErro(msg(e));}}).finally(()=>{if(!c.signal.aborted)setCarregando(false);});
        return ()=>c.abort();
    },[filtros,revisao]);
    useEffect(()=>{
        const c=new AbortController();
        opcoesEstoque(c.signal).then(d=>{if(!c.signal.aborted){setOpcoes(d);setErroOpcoes('');}})
        .catch(e=>{if(!c.signal.aborted)setErroOpcoes(msg(e));});
        return ()=>c.abort();
    },[revisao]);
    useEffect(()=>()=>requisicao.current?.abort(),[]);
    useBuscaEstoque(termo, valor=>{if(valor.trim()!==filtros.termo)alterar('termo',valor.trim());});
    useErroEstoque(erro,erroOpcoes);
    function alterar(k,v){
        requisicao.current?.abort();setCarregando(true);setErro('');setAviso('');setTextoManual('');
        setFiltros(f=>({...f,[k]:v,pagina:k==='pagina'?v:1}));
    }
    function recarregar(){
        requisicao.current?.abort();setCarregando(true);setErro('');setAviso('');setTextoManual('');setRevisao(n=>n+1);
    }
    async function copiar(){
        if(copiando||carregando||!total)return;
        setCopiando(true);setAviso('');setTextoManual('');
        const c=new AbortController();requisicao.current=c;
        try{
            // Limite explícito para exportação textual; filtros continuam valendo.
            const primeira=await listarReposicao({...filtros,pagina:1,limite:100},c.signal);
            if(primeira.paginacao.total_registros>1000)throw new Error('A lista excede 1.000 mercadorias. Use filtros para copiar grupos menores.');
            const itens=[...primeira.itens];
            for(let p=2;p<=primeira.paginacao.total_paginas;p++){
                const d=await listarReposicao({...filtros,pagina:p,limite:100},c.signal);
                itens.push(...d.itens);
            }
            if(c.signal.aborted)return;
            const texto=textoListaCompras([...new Map(itens.map(i=>[i.id,i])).values()]);
            try{await navigator.clipboard.writeText(texto);setAviso('Lista filtrada copiada. Confira as quantidades antes de comprar.');}
            catch{setTextoManual(texto);setAviso('Copie o texto abaixo manualmente.');}
        }catch(e){if(!c.signal.aborted)setAviso(e?.response?.data?.message||e.message||'Falha ao copiar a lista.');}
        finally{setCopiando(false);}
    }
    return <section className={styles.container} onInvalidCapture={validarCampoEstoque}>
        <header className={styles.header}><div><h1>Lista de compras</h1><p>Mercadorias ativas que atingiram o estoque mínimo ou estão esgotadas.</p></div><div className={styles.actions}><Link href="/admin/estoque">Voltar ao estoque</Link><button className={styles.secondary} disabled={carregando||copiando} onClick={recarregar}>Atualizar</button><button className={styles.primary} disabled={!total||carregando||copiando||!!erro} onClick={copiar}>{copiando?'Preparando...':'Copiar lista filtrada'}</button></div></header>
        <section className={styles.panel}>
            <form className={styles.filters} onSubmit={e=>e.preventDefault()}>
                <label>Buscar<input value={termo} maxLength={160} placeholder="Mercadoria ou fornecedor" onChange={e=>setTermo(e.target.value)}/></label>
                <label>Situação<select value={filtros.situacao} onChange={e=>alterar('situacao',e.target.value)}><option value="">Todas</option><option value="ESGOTADO">Esgotado</option><option value="BAIXO">Estoque baixo</option></select></label>
                <label>Categoria<select value={filtros.categoria_id} onChange={e=>alterar('categoria_id',e.target.value)}><option value="">Todas</option>{opcoes.categorias.map(c=><option value={c.id} key={c.id}>{c.nome}</option>)}</select></label>
                <label>Fornecedor<select value={filtros.fornecedor_id} onChange={e=>alterar('fornecedor_id',e.target.value)}><option value="">Todos</option>{opcoes.fornecedores.map(f=><option key={f.id} value={f.id}>{f.nome}{f.ativo?'':' (inativo)'}</option>)}</select></label>
            </form>
            {erroOpcoes&&<p role="alert">{erroOpcoes}</p>}
            {aviso&&<p role="status">{aviso}</p>}
            {textoManual&&<label>Lista para copiar<textarea readOnly rows={10} value={textoManual} onFocus={e=>e.target.select()}/></label>}
            <p>Quantidade sugerida = estoque ideal menos saldo atual. Sem meta definida, a compra deve ser decidida pela cliente. Uma meta igual ao mínimo pode manter o alerta mesmo após a reposição.</p>
            {erro?<p className={styles.error} role="alert">{erro} <button className={styles.secondary} onClick={recarregar}>Tentar novamente</button></p>:carregando?<p role="status">Carregando lista...</p>:!lista.length?<p>Nenhuma mercadoria precisa de reposição com estes filtros.</p>:<>
                <p><strong>{total}</strong> mercadoria(s) para conferir.</p>
                <div className={styles.tableWrap}><table><thead><tr><th>Mercadoria</th><th>Fornecedor preferencial</th><th>Saldo</th><th>Mínimo</th><th>Ideal</th><th>Sugestão de compra</th><th>Situação</th></tr></thead><tbody>
                    {lista.map(i=><tr key={i.id}><td><strong>{i.nome}</strong><small>{i.categoria_nome||'Sem categoria'}</small></td><td>{i.fornecedor_nome||'A definir'}{i.fornecedor_nome&&!i.fornecedor_ativo&&<small>Fornecedor inativo</small>}</td><td>{formatarQuantidade(i.saldo)} {i.unidade}</td><td>{formatarQuantidade(i.estoque_minimo)}</td><td>{formatarQuantidade(i.estoque_ideal)}</td><td><strong>{i.quantidade_sugerida==null?'A definir':formatarQuantidade(i.quantidade_sugerida)+' '+i.unidade}</strong></td><td><span className={styles[i.situacao.toLowerCase()]}>{i.situacao==='ESGOTADO'?'Esgotado':'Baixo'}</span></td></tr>)}
                </tbody></table></div>
            </>}
            <div className={styles.pagination}><button className={styles.secondary} disabled={carregando||copiando||filtros.pagina<=1} onClick={()=>alterar('pagina',filtros.pagina-1)}>Anterior</button><span>Página {filtros.pagina} de {paginas}</span><button className={styles.secondary} disabled={carregando||copiando||filtros.pagina>=paginas} onClick={()=>alterar('pagina',filtros.pagina+1)}>Próxima</button></div>
        </section>
    </section>;
}
