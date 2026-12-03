'use client';
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {useAuth} from '@/hooks/useAuth';
import {listarMercadorias,listarInventarios,obterInventario,criarInventario,salvarContagens,acaoInventario} from '@/services/estoque.service';
import {gerarIdempotencyKey} from '@/lib/public-session.mjs';
import {normalizarContagem,diferencaContagem} from '@/lib/estoque-inventario.mjs';
import {formatarQuantidade} from '@/lib/estoque-cadastro.mjs';
import { confirmarEstoque, useErroEstoque, validarCampoEstoque } from '@/lib/estoque-feedback';
import { useBuscaEstoque } from '@/hooks/useBuscaEstoque';
import styles from '../Estoque.module.css';

const msg=e=>e?.response?.data?.message||e?.message||'Não foi possível concluir a operação.';
const data=v=>v?new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'}).format(new Date(v)):'—';
const statusLabel={ABERTO:'Em conferência',FINALIZADO:'Finalizado',CANCELADO:'Cancelado'};
function diferenca(i,valor){
    try{return diferencaContagem(valor,i.saldo_referencia,i.unidade_snapshot)??'—';}catch{return 'Inválida';}
}

export default function InventarioClient(){
    const {hasPermission}=useAuth();
    const podeAjustar=hasPermission('estoque.ajustar');
    const [lista,setLista]=useState([]),[pagina,setPagina]=useState(1),[total,setTotal]=useState(1),[status,setStatus]=useState('');
    const [revisao,setRevisao]=useState(0),[carregando,setCarregando]=useState(true);
    const [novo,setNovo]=useState(false),[selecionados,setSelecionados]=useState([]),[obs,setObs]=useState('');
    const [termo,setTermo]=useState(''),[busca,setBusca]=useState(''),[paginaBusca,setPaginaBusca]=useState(1),[totalBusca,setTotalBusca]=useState(1),[mercadorias,setMercadorias]=useState([]);
    const [detalhe,setDetalhe]=useState(null),[valores,setValores]=useState({}),[motivo,setMotivo]=useState('');
    const [erro,setErro]=useState(''),[aviso,setAviso]=useState(''),[ocupado,setOcupado]=useState(false);
    const lock=useRef(false), criacao=useRef(null), req=useRef(null);
    const [criacaoPendente,setCriacaoPendente]=useState(false);
    const [erroLista,setErroLista]=useState(''),[erroBusca,setErroBusca]=useState('');
    useEffect(()=>{
        const c=new AbortController();
        listarInventarios({pagina,limite:10,status},c.signal).then(d=>{
            if(!c.signal.aborted){setLista(d.inventarios);setTotal(d.paginacao.total_paginas);setErroLista('');}
        }).catch(e=>{if(!c.signal.aborted)setErroLista(msg(e));}).finally(()=>{if(!c.signal.aborted)setCarregando(false);});
        return ()=>c.abort();
    },[pagina,status,revisao]);
    useEffect(()=>{
        if(!novo)return;
        const c=new AbortController();
        listarMercadorias({termo:busca,pagina:paginaBusca,limite:20,ativo:'true'},c.signal).then(d=>{
            if(!c.signal.aborted){setMercadorias(d.itens);setTotalBusca(d.paginacao.total_paginas);setErroBusca('');}
        }).catch(e=>{if(!c.signal.aborted)setErroBusca(msg(e));});
        return ()=>c.abort();
    },[novo,busca,paginaBusca]);
    useEffect(()=>()=>req.current?.abort(),[]);
    useBuscaEstoque(termo, valor=>{if(valor.trim()!==busca){setBusca(valor.trim());setPaginaBusca(1);}});
    useErroEstoque(erro,erroBusca,erroLista);
    function aplicar(d){
        setDetalhe(d);setValores(Object.fromEntries(d.itens.map(i=>[i.item_estoque_id,i.contagem??''])));
    }
    const modificado=!!detalhe?.itens.some(i=>String(i.contagem??'')!==String(valores[i.item_estoque_id]??''));
    const sairSeguro=async()=>!modificado||await confirmarEstoque('Descartar contagens ainda não salvas?');
    async function executar(fn){
        if(lock.current)return;
        lock.current=true;setOcupado(true);setErro('');setAviso('');
        try{await fn();}catch(e){setErro(msg(e));}finally{lock.current=false;setOcupado(false);}
    }
    async function abrirNovo(){
        if(!await sairSeguro())return;
        req.current?.abort();setDetalhe(null);setNovo(true);setSelecionados([]);setObs('');setErro('');setAviso('');setMotivo('');
        setBusca('');setTermo('');setPaginaBusca(1);criacao.current=null;setCriacaoPendente(false);
    }
    function alternar(i){
        setSelecionados(a=>a.some(x=>x.id===i.id)?a.filter(x=>x.id!==i.id):a.length<200?[...a,i]:a);
    }
    function criar(e){
        e.preventDefault();
        if(!selecionados.length)return;
        if(!criacao.current)criacao.current={chave:gerarIdempotencyKey(),itens:selecionados.map(i=>i.id),observacao:obs.trim()||null};
        setCriacaoPendente(true);
        void executar(async()=>{
            const d=await criarInventario(criacao.current);
            aplicar(d);setNovo(false);criacao.current=null;setCriacaoPendente(false);setRevisao(n=>n+1);setAviso('Inventário criado. Conte as mercadorias.');
        });
    }
    async function abrir(id){
        if(ocupado||criacaoPendente||!await sairSeguro())return;
        req.current?.abort();const c=new AbortController();req.current=c;
        setErro('');setAviso('');setMotivo('');setNovo(false);setDetalhe(null);
        try{const d=await obterInventario(id,c.signal);if(!c.signal.aborted)aplicar(d);}
        catch(e){if(!c.signal.aborted)setErro(msg(e));}
    }
    function salvar(e){
        e.preventDefault();
        if(!detalhe||!modificado)return;
        void executar(async()=>{
            const itens=detalhe.itens.filter(i=>String(i.contagem??'')!==String(valores[i.item_estoque_id]??'')).map(i=>{
                const v=String(valores[i.item_estoque_id]??'').trim();
                return {item_estoque_id:i.item_estoque_id,contagem:v===''?null:normalizarContagem(v,i.unidade_snapshot)};
            });
            aplicar(await salvarContagens(detalhe.inventario.id,{versao:detalhe.inventario.versao,itens}));setAviso('Contagens salvas.');setRevisao(n=>n+1);
        });
    }
    async function revisar(){
        if(!await sairSeguro()||!await confirmarEstoque('Atualizar os saldos de referência? As contagens das mercadorias movimentadas serão apagadas e deverão ser refeitas.'))return;
        void executar(async()=>{
            aplicar(await acaoInventario(detalhe.inventario.id,'revisar',{versao:detalhe.inventario.versao}));
            setAviso('Referências atualizadas. Reconte os itens sem contagem.');setRevisao(n=>n+1);
        });
    }
    async function encerrar(acao){
        if(!motivo.trim()){setErro('Informe a justificativa.');return;}
        if(acao==='finalizar'&&modificado){setErro('Salve as contagens antes de finalizar.');return;}
        if(acao==='cancelar'&&!await sairSeguro())return;
        if(!await confirmarEstoque(acao==='finalizar'?'Confirmar inventário e aplicar as divergências ao estoque?':'Cancelar a conferência sem ajustar o estoque?'))return;
        void executar(async()=>{
            aplicar(await acaoInventario(detalhe.inventario.id,acao,{versao:detalhe.inventario.versao,motivo:motivo.trim()}));
            setMotivo('');setAviso(acao==='finalizar'?'Inventário finalizado.':'Inventário cancelado sem ajuste.');setRevisao(n=>n+1);
        });
    }
    const inv=detalhe?.inventario,aberto=inv?.status==='ABERTO';
    const desatualizado=detalhe?.itens.some(i=>i.referencia_desatualizada);
    const incompleto=detalhe?.itens.some(i=>i.contagem===null);
    return <section className={styles.container} onInvalidCapture={validarCampoEstoque}>
        <header className={styles.header}><div><h1>Inventário físico</h1><p>Compare a contagem física com o saldo registrado no sistema.</p></div><div className={styles.actions}><Link href="/admin/estoque">Voltar ao estoque</Link><button className={styles.primary} disabled={ocupado||novo} onClick={abrirNovo}>Novo inventário</button></div></header>
        {erro&&<p className={styles.error} role="alert">{erro}</p>}{aviso&&<p role="status">{aviso}</p>}
        {novo&&<section className={styles.panel}>
            <h2>Selecionar mercadorias</h2><p>Selecione até 200 itens. Conte em um período sem movimentação desses itens.</p>
            <form className={styles.filters} onSubmit={e=>e.preventDefault()}>
                <label>Buscar<input value={termo} maxLength={160} disabled={criacaoPendente||ocupado} onChange={e=>setTermo(e.target.value)}/></label>
            </form>
            {erroBusca&&<p role="alert">{erroBusca}</p>}
            <div className={styles.actions}><button className={styles.secondary} disabled={ocupado||criacaoPendente||!mercadorias.length} onClick={()=>setSelecionados(a=>[...new Map([...a,...mercadorias].map(i=>[i.id,i])).values()].slice(0,200))}>Selecionar itens desta página</button><strong>{selecionados.length} selecionados</strong></div>
            {mercadorias.map(i=><div className={styles.categoryRow} key={i.id}><span>{i.nome} · {i.unidade}</span><button className={styles.secondary} disabled={ocupado||criacaoPendente} aria-pressed={selecionados.some(x=>x.id===i.id)} onClick={()=>alternar(i)}>{selecionados.some(x=>x.id===i.id)?'Remover':'Selecionar'}</button></div>)}
            <div className={styles.pagination}><button className={styles.secondary} disabled={paginaBusca<=1||criacaoPendente||ocupado} onClick={()=>setPaginaBusca(p=>p-1)}>Anterior</button><span>{paginaBusca} de {totalBusca}</span><button className={styles.secondary} disabled={paginaBusca>=totalBusca||criacaoPendente||ocupado} onClick={()=>setPaginaBusca(p=>p+1)}>Próxima</button></div>
            <form className={styles.panel} onSubmit={criar}>
                <h3>Selecionados</h3>
                {selecionados.map(i=><div className={styles.categoryRow} key={i.id}><span>{i.nome}</span><button type="button" className={styles.secondary} disabled={ocupado||criacaoPendente} onClick={()=>alternar(i)}>Remover</button></div>)}
                <label>Observação<textarea value={obs} maxLength={2000} disabled={ocupado||criacaoPendente} onChange={e=>setObs(e.target.value)}/></label>
                {criacaoPendente&&<p role="status">A tentativa foi preservada nesta tela. Reenvie com os mesmos dados ou confira a lista antes de descartar.</p>}
                <div className={styles.actions}><button className={styles.primary} disabled={ocupado||!selecionados.length}>{criacaoPendente?'Repetir criação':'Iniciar inventário'}</button><button type="button" className={styles.secondary} disabled={ocupado} onClick={async()=>{if(criacaoPendente&&!await confirmarEstoque('Confira a lista de inventários antes de descartar a tentativa. Continuar?'))return;setNovo(false);setCriacaoPendente(false);criacao.current=null;setRevisao(n=>n+1);}}>Voltar</button></div>
            </form>
        </section>}
        {inv&&<section className={styles.panel}>
            <div className={styles.header}><div><h2>Inventário #{inv.id}</h2><p>{statusLabel[inv.status]} · {data(inv.criado_em)}</p></div><button className={styles.secondary} disabled={ocupado} onClick={()=>abrir(inv.id)}>Recarregar</button></div>
            {inv.observacao&&<p>{inv.observacao}</p>}
            {desatualizado&&<p role="alert" className={styles.error}>Há mercadorias movimentadas depois da referência inicial. Atualize as referências e reconte os itens afetados.</p>}
            <form onSubmit={salvar} className={styles.panel}>
                <div className={styles.tableWrap}><table><thead><tr><th>Mercadoria</th><th>Referência</th><th>Contagem física</th><th>Diferença</th><th>Situação</th></tr></thead><tbody>
                {detalhe.itens.map(i=><tr key={i.item_estoque_id}><td><strong>{i.nome_snapshot}</strong><small>{i.unidade_snapshot}</small></td><td>{formatarQuantidade(i.saldo_referencia)}<small>{data(i.referencia_em)}</small></td><td>{aberto?<input aria-label={'Contagem de '+i.nome_snapshot} inputMode={i.unidade_snapshot==='UN'?'numeric':'decimal'} maxLength={16} disabled={ocupado||i.referencia_desatualizada} value={valores[i.item_estoque_id]??''} onChange={e=>setValores(v=>({...v,[i.item_estoque_id]:e.target.value}))}/>:formatarQuantidade(i.contagem)}</td><td>{diferenca(i,valores[i.item_estoque_id])}</td><td>{i.referencia_desatualizada?'Recontagem necessária':i.contagem===null?'Não contado':'Contado'}{i.referencia_desatualizada&&<small>Saldo atual: {formatarQuantidade(i.saldo_atual)}</small>}{i.contado_em&&<small>{data(i.contado_em)}</small>}</td></tr>)}
                </tbody></table></div>
                {aberto&&<div className={styles.actions}><button className={styles.primary} disabled={ocupado||!modificado}>Salvar contagens</button><button type="button" className={styles.secondary} disabled={ocupado} onClick={revisar}>Atualizar referências</button></div>}
            </form>
            {aberto?<div className={styles.panel}><p>O encerramento registra os ajustes apenas quando todas as contagens estiverem salvas e válidas. Se o estoque mudar, a API bloqueará a aprovação.</p><label>Justificativa<textarea rows={3} maxLength={2000} disabled={ocupado} value={motivo} onChange={e=>setMotivo(e.target.value)}/></label><div className={styles.actions}>{podeAjustar&&<button className={styles.primary} disabled={ocupado||modificado||incompleto||desatualizado||!motivo.trim()} onClick={()=>encerrar('finalizar')}>Finalizar e ajustar</button>}<button className={styles.secondary} disabled={ocupado||!motivo.trim()} onClick={()=>encerrar('cancelar')}>Cancelar inventário</button></div></div>:<p>Encerrado em {data(inv.encerrado_em)}. {inv.motivo_encerramento} {inv.operacao_id?'Operação de ajuste #'+inv.operacao_id:inv.status==='FINALIZADO'?'Sem divergências.':'Sem ajuste.'}</p>}
        </section>}
        <section className={styles.panel}><h2>Conferências registradas</h2><label>Situação<select value={status} onChange={e=>{setStatus(e.target.value);setPagina(1);setCarregando(true);}}><option value="">Todas</option>{Object.entries(statusLabel).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
            {erroLista&&<p role="alert">{erroLista}</p>}
            {carregando?<p role="status">Carregando...</p>:!lista.length?<p>Nenhum inventário registrado.</p>:<div className={styles.tableWrap}><table><thead><tr><th>Número</th><th>Data</th><th>Responsável</th><th>Situação</th><th>Ações</th></tr></thead><tbody>{lista.map(i=><tr key={i.id}><td>#{i.id}</td><td>{data(i.criado_em)}</td><td>{i.usuario_nome||'—'}</td><td>{statusLabel[i.status]}</td><td><button className={styles.secondary} disabled={ocupado||criacaoPendente} onClick={()=>abrir(i.id)}>Consultar</button></td></tr>)}</tbody></table></div>}
            <div className={styles.pagination}><button className={styles.secondary} disabled={pagina<=1||carregando} onClick={()=>{setPagina(p=>p-1);setCarregando(true);}}>Anterior</button><span>{pagina} de {total}</span><button className={styles.secondary} disabled={pagina>=total||carregando} onClick={()=>{setPagina(p=>p+1);setCarregando(true);}}>Próxima</button></div>
        </section>
    </section>;
}
