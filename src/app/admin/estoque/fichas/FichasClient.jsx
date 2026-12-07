'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/hooks/useAuth';
import { listarMercadorias, listarFichas, obterFicha, salvarFicha, listarEmbalagens, criarEmbalagem, statusEmbalagem } from '@/services/estoque.service';
import { formatarQuantidade } from '@/lib/estoque-cadastro.mjs';
import { normalizarConsumo } from '@/lib/estoque-fichas.mjs';
import { confirmarEstoque, useErroEstoque, validarCampoEstoque } from '@/lib/estoque-feedback';
import { useBuscaEstoque } from '@/hooks/useBuscaEstoque';
import styles from '../Estoque.module.css';

const mensagem=e=>e?.response?.data?.message||e.message||'Falha na operação.';
function Busca({titulo,consulta,selecionar,revisao=0}) {
    const [termo,setTermo]=useState('');
    const [filtro,setFiltro]=useState('');
    const [pagina,setPagina]=useState(1);
    const [total,setTotal]=useState(1);
    const [lista,setLista]=useState([]);
    const [erro,setErro]=useState('');
    const [carregando,setCarregando]=useState(true);
    useBuscaEstoque(termo, valor=>{if(valor.trim()!==filtro){setCarregando(true);setFiltro(valor.trim());setPagina(1);}});
    useErroEstoque(erro);
    useEffect(()=>{
        const c=new AbortController();
        consulta({termo:filtro,ativo:'true',pagina,limite:10},c.signal).then(d=>{
            if(!c.signal.aborted){setLista(d.itens||d.produtos);setTotal(d.paginacao.total_paginas);setErro('');}
        }).catch(e=>{if(!c.signal.aborted)setErro(mensagem(e));}).finally(()=>{if(!c.signal.aborted)setCarregando(false);});
        return ()=>c.abort();
    },[consulta,filtro,pagina,revisao]);
    return <section className={styles.panel}>
        <h3>{titulo}</h3>
        <form className={styles.filters} onSubmit={e=>e.preventDefault()}>
            <label>Buscar pelo nome<input maxLength={160} value={termo} onChange={e=>setTermo(e.target.value)}/></label>
        </form>
        {erro&&<p role="alert">{erro}</p>}
        {carregando?<p role="status">Carregando...</p>:!lista.length?<p>Nenhum registro encontrado.</p>:lista.map(i=><div className={styles.categoryRow} key={i.id}><div><strong>{i.nome}</strong><p>{i.unidade?formatarQuantidade(i.saldo)+' '+i.unidade:i.controlado?'Disponível: '+formatarQuantidade(i.disponibilidade):'Sem controle de estoque'}</p></div><button type="button" className={styles.secondary} onClick={()=>selecionar(i)}>Selecionar</button></div>)}
        <div className={styles.pagination}><button className={styles.secondary} disabled={pagina<=1||carregando} onClick={()=>{setCarregando(true);setPagina(p=>p-1);}}>Anterior</button><span>{pagina} de {total}</span><button className={styles.secondary} disabled={pagina>=total||carregando} onClick={()=>{setCarregando(true);setPagina(p=>p+1);}}>Próxima</button></div>
    </section>;
}
export default function FichasClient(){
    const {hasPermission}=useAuth();
    const editar=hasPermission('estoque.configurar');
    const [aba,setAba]=useState('fichas');
    const [produto,setProduto]=useState(null);
    const [mercadoria,setMercadoria]=useState(null);
    const [ficha,setFicha]=useState(null);
    const [embalagens,setEmbalagens]=useState([]);
    const [nome,setNome]=useState('');
    const [fator,setFator]=useState('');
    const [revisao,setRevisao]=useState(0);
    const [erro,setErro]=useState('');
    const [aviso,setAviso]=useState('');
    const [ocupado,setOcupado]=useState(false);
    const [alterado,setAlterado]=useState(false);
    useErroEstoque(erro);
    const lock=useRef(false);
    useEffect(()=>{
        if(!produto)return;
        const c=new AbortController();
        obterFicha(produto.id,c.signal).then(d=>{if(!c.signal.aborted){setFicha(d);setAlterado(false);}}).catch(e=>{if(!c.signal.aborted)setErro(mensagem(e));});
        return ()=>c.abort();
    },[produto,revisao]);
    useEffect(()=>{
        if(!mercadoria)return;
        const c=new AbortController();
        listarEmbalagens(mercadoria.id,c.signal).then(d=>{if(!c.signal.aborted)setEmbalagens(d);}).catch(e=>{if(!c.signal.aborted)setErro(mensagem(e));});
        return ()=>c.abort();
    },[mercadoria,revisao]);
    async function mudarAba(proxima){
        if(proxima===aba||ocupado)return;
        if(alterado&&!await confirmarEstoque('Descartar alterações não salvas da ficha?'))return;
        if(alterado){setProduto(null);setFicha(null);setAlterado(false);}
        setErro('');setAviso('');setAba(proxima);
    }
    async function escolherProduto(p){
        if(ocupado||(alterado&&!await confirmarEstoque('Descartar alterações não salvas da ficha?')))return;
        setProduto(p);setFicha(null);setAlterado(false);setErro('');setAviso('');
    }
    function escolherMercadoria(i){
        if(ocupado)return;
        setMercadoria(i);setEmbalagens([]);setNome('');setFator('');setErro('');setAviso('');
    }
    function incluir(i){
        if(!editar||!ficha||ocupado||ficha.itens.some(x=>x.item_estoque_id===i.id)||ficha.itens.length>=100)return;
        setFicha(f=>({...f,itens:[...f.itens,{item_estoque_id:i.id,nome:i.nome,unidade:i.unidade,quantidade:'1',saldo:i.saldo,ativo:i.ativo}]}));setAlterado(true);
    }
    async function executar(fn){
        if(lock.current)return;
        lock.current=true;setOcupado(true);setErro('');setAviso('');
        try{await fn();setRevisao(n=>n+1);}catch(e){setErro(mensagem(e));}finally{lock.current=false;setOcupado(false);}
    }
    async function salvar(e){
        e.preventDefault();
        if(!ficha||!produto||!editar)return;
        if(!ficha.itens.length&&!await confirmarEstoque('Salvar ficha vazia? O produto ficará sem controle de estoque.'))return;
        void executar(async()=>{
            const itens=ficha.itens.map(i=>({item_estoque_id:i.item_estoque_id,quantidade:normalizarConsumo(i.quantidade,i.unidade)}));
            await salvarFicha(produto.id,itens);setAlterado(false);setAviso('Ficha técnica salva.');
        });
    }
    return <section className={styles.container} onInvalidCapture={validarCampoEstoque}>
        <header className={styles.header}><div><h1>Embalagens e fichas técnicas</h1><p>Configure unidades de compra e consumo por produto vendido.</p></div><Link href="/admin/estoque">Voltar ao estoque</Link></header>
        <nav className={styles.tabs} aria-label="Configuração de estoque">
            <button className={aba==='fichas'?styles.primary:styles.secondary} aria-pressed={aba==='fichas'} disabled={ocupado} onClick={()=>mudarAba('fichas')}>Fichas técnicas</button>
            <button className={aba==='embalagens'?styles.primary:styles.secondary} aria-pressed={aba==='embalagens'} disabled={ocupado} onClick={()=>mudarAba('embalagens')}>Embalagens</button>
        </nav>
        {erro&&<p role="alert" className={styles.error}>{erro}</p>}{aviso&&<p role="status">{aviso}</p>}
        {aba==='fichas'?<>
            <Busca titulo="Produtos comercializados" consulta={listarFichas} selecionar={escolherProduto} revisao={revisao}/>
            {produto&&<section className={styles.panel}><h2>{produto.nome}</h2>
                {!ficha?<p role="status">Carregando ficha...</p>:<>
                    <p>{alterado?'Alterações não salvas.':ficha.controlado?'Disponibilidade estimada: '+formatarQuantidade(ficha.disponibilidade)+' porções.':'Produto sem controle de estoque.'}</p>
                    {editar&&<Busca titulo="Adicionar mercadoria ou ingrediente" consulta={listarMercadorias} selecionar={incluir}/>}
                    <form onSubmit={salvar} className={styles.panel}>
                        <h3>Consumo por unidade vendida</h3>
                        {!ficha.itens.length&&<p>Nenhum insumo vinculado.</p>}
                        {ficha.itens.map(i=><div key={i.item_estoque_id} className={styles.categoryRow}><div><strong>{i.nome}</strong><p>Saldo: {formatarQuantidade(i.saldo)} {i.unidade}</p></div><label>Quantidade ({i.unidade})<input required disabled={!editar||ocupado} inputMode="decimal" maxLength={16} value={i.quantidade} onChange={e=>{const v=e.target.value;setFicha(f=>({...f,itens:f.itens.map(x=>x.item_estoque_id===i.item_estoque_id?{...x,quantidade:v}:x)}));setAlterado(true);}}/></label>{editar&&<button type="button" className={styles.secondary} disabled={ocupado} onClick={()=>{setFicha(f=>({...f,itens:f.itens.filter(x=>x.item_estoque_id!==i.item_estoque_id)}));setAlterado(true);}}>Remover</button>}</div>)}
                        {editar&&<button className={styles.primary} disabled={ocupado||!alterado}>Salvar ficha técnica</button>}
                    </form>
                </>}
            </section>}
        </>:<>
            <Busca titulo="Mercadorias do estoque" consulta={listarMercadorias} selecionar={escolherMercadoria} revisao={revisao}/>
            {mercadoria&&<section className={styles.panel}><h2>Embalagens — {mercadoria.nome}</h2><p>Unidade base: {mercadoria.unidade}. Exemplo: caixa com 24 unidades = fator 24.</p>
                {editar&&<form className={styles.filters} onSubmit={e=>{e.preventDefault();void executar(async()=>{await criarEmbalagem(mercadoria.id,{nome,fator:normalizarConsumo(fator,mercadoria.unidade)});setNome('');setFator('');setAviso('Embalagem cadastrada.');});}}>
                    <label>Nome<input required maxLength={100} value={nome} disabled={ocupado} onChange={e=>setNome(e.target.value)}/></label>
                    <label>Quantidade por embalagem<input required inputMode="decimal" value={fator} disabled={ocupado} onChange={e=>setFator(e.target.value)}/></label><button className={styles.primary} disabled={ocupado}>Cadastrar embalagem</button>
                </form>}
                {!embalagens.length&&<p>Nenhuma embalagem cadastrada.</p>}
                {embalagens.map(b=><div className={styles.categoryRow} key={b.id}><span>{b.nome} — {formatarQuantidade(b.fator)} {mercadoria.unidade} · {b.ativo?'Ativa':'Inativa'}</span>{editar&&<button className={styles.secondary} disabled={ocupado} onClick={()=>executar(async()=>{await statusEmbalagem(b.id,!b.ativo);setAviso('Situação atualizada.');})}>{b.ativo?'Inativar':'Reativar'}</button>}</div>)}
                <small>Para corrigir um fator, inative a embalagem anterior e cadastre uma nova com nome distinto.</small>
            </section>}
        </>}
    </section>;
}
