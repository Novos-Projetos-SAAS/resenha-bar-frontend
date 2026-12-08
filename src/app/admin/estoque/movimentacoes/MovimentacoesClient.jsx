"use client";
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/hooks/useAuth';
import { listarMercadorias, opcoesEstoque, registrarMovimentacao, listarMovimentacoes, detalharOperacao, listarEmbalagens } from '@/services/estoque.service';
import { tiposManuais, tiposHistorico, origens, montarMovimentacao, chaveNova, formatarData } from '@/lib/estoque-movimentacoes.mjs';
import { converterEmbalagens } from '@/lib/estoque-fichas.mjs';
import { formatarQuantidade } from '@/lib/estoque-cadastro.mjs';
import { confirmarEstoque, useErroEstoque, validarCampoEstoque } from '@/lib/estoque-feedback';
import { useBuscaEstoque } from '@/hooks/useBuscaEstoque';
import styles from '../Estoque.module.css';

const vazio = tipo => ({ tipo, fornecedor_id:'', origem_tipo:'', origem_referencia:'', motivo:'', ocorrido_em:'', itens:[] });
const erro = e => e?.response?.data?.message || e.message || 'Não foi possível concluir.';
const filtrosVazios = { termo:'', tipo:'', inicio:'', fim:'', item_estoque_id:'', fornecedor_id:'', pagina:1, limite:20 };
const quantidade = q => String(q).startsWith('-') ? '−'+formatarQuantidade(String(q).slice(1)) : '+'+formatarQuantidade(q);

export default function MovimentacoesClient({ itemInicial = '' }) {
    const { user, hasPermission } = useAuth();
    const tipos = Object.entries(tiposManuais).filter(([,v]) => hasPermission(v[1]));
    const podeHistorico = hasPermission('estoque.historico');
    const podeListar = hasPermission('estoque.listar');
    const storageKey = 'resenha:estoque:pendente:' + user?.id;
    const [form,setForm] = useState(() => vazio(''));
    const [pendente,setPendente] = useState(null);
    const [pronto,setPronto] = useState(false);
    const [ocupado,setOcupado] = useState(false);
    const [erroForm,setErroForm] = useState('');
    const [aviso,setAviso] = useState('');
    const [busca,setBusca] = useState('');
    const [consulta,setConsulta] = useState('');
    const [paginaBusca,setPaginaBusca] = useState(1);
    const [paginasBusca,setPaginasBusca] = useState(1);
    const [encontrados,setEncontrados] = useState([]);
    const [fornecedores,setFornecedores] = useState([]);
    const [erroBusca,setErroBusca] = useState('');
    const [filtros,setFiltros] = useState(() => ({...filtrosVazios,item_estoque_id:itemInicial}));
    const [rascunhoFiltro,setRascunhoFiltro] = useState(() => ({...filtrosVazios,item_estoque_id:itemInicial}));
    const [historico,setHistorico] = useState([]);
    const [paginas,setPaginas] = useState(1);
    const [carregando,setCarregando] = useState(true);
    const [erroHistorico,setErroHistorico] = useState('');
    const [revisao,setRevisao] = useState(0);
    const [detalhe,setDetalhe] = useState(null);
    const [erroDetalhe,setErroDetalhe] = useState('');
    const [idDetalhe,setIdDetalhe] = useState(null);
    const lock = useRef(false);
    const dialogo = useRef(null);
    const [aba,setAba] = useState(itemInicial ? 'historico' : 'registro');
    useBuscaEstoque(busca, valor=>{if(valor.trim()!==consulta){setConsulta(valor.trim());setPaginaBusca(1);}});
    useBuscaEstoque(rascunhoFiltro, valor=>{
        if(Object.keys(valor).some(k=>k!=='pagina'&&valor[k]!==filtros[k])){
            setCarregando(true);setErroHistorico('');setFiltros({...valor,pagina:1});
        }
    });
    useErroEstoque(erroForm,erroBusca,erroHistorico);
    useEffect(()=>{
        if(idDetalhe&&podeHistorico&&dialogo.current&&!dialogo.current.open)dialogo.current.showModal();
    },[idDetalhe,podeHistorico]);

    useEffect(() => {
        if (!user?.id) return;
        try {
            const salvo = localStorage.getItem(storageKey);
            setPendente(salvo ? JSON.parse(salvo) : null);
            setPronto(true);
        } catch { setErroForm('Não foi possível recuperar o registro pendente. Verifique o armazenamento do navegador.'); }
    },[storageKey,user?.id]);
    useEffect(() => {
        if (!podeListar) return;
        const c = new AbortController();
        listarMercadorias({termo:consulta,ativo:'true',pagina:paginaBusca,limite:10},c.signal).then(d => {
            if (!c.signal.aborted) {setEncontrados(d.itens);setPaginasBusca(d.paginacao.total_paginas);setErroBusca('');}
        }).catch(e => {if(!c.signal.aborted) setErroBusca(erro(e));});
        return () => c.abort();
    },[consulta,paginaBusca,podeListar,revisao]);
    useEffect(() => {
        if (!podeListar) return;
        const c = new AbortController();
        opcoesEstoque(c.signal).then(d => {if(!c.signal.aborted) setFornecedores(d.fornecedores.filter(f=>f.ativo));}).catch(e=>{if(!c.signal.aborted) setErroBusca(erro(e));});
        return () => c.abort();
    },[podeListar,revisao]);
    useEffect(() => {
        if (!podeHistorico) return;
        const c = new AbortController();
        listarMovimentacoes(filtros,c.signal).then(d => {
            if (!c.signal.aborted) {setHistorico(d.movimentacoes);setPaginas(d.paginacao.total_paginas);setErroHistorico('');}
        }).catch(e=>{if(!c.signal.aborted)setErroHistorico(erro(e));}).finally(()=>{if(!c.signal.aborted)setCarregando(false);});
        return () => c.abort();
    },[filtros,revisao,podeHistorico]);
    useEffect(() => {
        if (!idDetalhe || !podeHistorico) return;
        const c = new AbortController();
        detalharOperacao(idDetalhe,c.signal).then(d=>{if(!c.signal.aborted)setDetalhe(d);}).catch(e=>{if(!c.signal.aborted)setErroDetalhe(erro(e));});
        return ()=>c.abort();
    },[idDetalhe,podeHistorico]);
    function editar(k,v) {setForm(f=>({...f,[k]:v}));}
    async function incluir(i) {
        setForm(f=>f.itens.some(x=>x.id===i.id)||f.itens.length>=200?f:{...f,itens:[...f.itens,{id:i.id,nome:i.nome,unidade:i.unidade,saldo:i.saldo,quantidade:'',direcao:'entrada',embalagens:[],embalagem_id:''}]});
        try {
            const embalagens=(await listarEmbalagens(i.id)).filter(b=>b.ativo);
            setForm(f=>({...f,itens:f.itens.map(x=>x.id===i.id?{...x,embalagens}:x)}));
        } catch(e){setErroBusca('Não foi possível consultar embalagens. Utilize a unidade base. '+erro(e));}
    }
    function editarLinha(id,k,v) {setForm(f=>({...f,itens:f.itens.map(i=>i.id===id?{...i,[k]:v}:i)}));}
    async function enviar(payload) {
        if(lock.current)return;
        lock.current=true;setOcupado(true);setErroForm('');setAviso('');
        try {
            // Persistir antes do POST; se o navegador falhar, o próximo envio usa a mesma chave e o mesmo conteúdo.
            const salvo=JSON.parse(localStorage.getItem(storageKey)||'null');
            if(salvo && salvo.chave_idempotencia!==payload.chave_idempotencia){
                setPendente(salvo);throw new Error('Existe outra operação pendente neste navegador. Resolva-a antes de continuar.');
            }
            localStorage.setItem(storageKey,JSON.stringify(payload));setPendente(payload);
            const r=await registrarMovimentacao(payload);
            const atual=JSON.parse(localStorage.getItem(storageKey)||'null');
            if(atual?.chave_idempotencia===payload.chave_idempotencia)localStorage.removeItem(storageKey);
            setPendente(atual&&atual.chave_idempotencia!==payload.chave_idempotencia?atual:null);setForm(vazio(payload.tipo));
            setAviso('Operação #'+r.operacao.id+' confirmada'+(r.repetida?' (já registrada anteriormente).':'.'));
            setRevisao(n=>n+1);
        } catch(e) {
            setErroForm(erro(e)+' Confira o histórico antes de descartar uma tentativa não confirmada.');
        } finally {lock.current=false;setOcupado(false);}
    }
    async function salvar(e) {
        e.preventDefault();setErroForm('');
        if(!pronto||pendente||lock.current)return;
        try {
            const payload=montarMovimentacao(form,chaveNova());
            if(await confirmarEstoque('Confirmar esta movimentação? O histórico não poderá ser editado.')) void enviar(payload);
        } catch(e){setErroForm(erro(e));}
    }
    async function descartar(){
        if(!await confirmarEstoque('Descarte apenas se tiver confirmado que a operação não foi registrada. Continuar?'))return;
        try{
            const atual=JSON.parse(localStorage.getItem(storageKey)||'null');
            if(atual?.chave_idempotencia===pendente?.chave_idempotencia)localStorage.removeItem(storageKey);
            setPendente(atual&&atual.chave_idempotencia!==pendente?.chave_idempotencia?atual:null);setErroForm('');
        }catch(e){setErroForm(erro(e));}
    }
    const tiposPermitidos = tipos.map(([k])=>k);
    const ativo = tiposPermitidos.includes(form.tipo);
    return <section className={styles.container} onInvalidCapture={validarCampoEstoque}>
        <header className={styles.header}><div><h1>Movimentações de estoque</h1><p>Entradas, saídas, ajustes e rastreabilidade.</p></div><Link href="/admin/estoque">Voltar ao estoque</Link></header>
        {!!tipos.length&&podeListar&&podeHistorico&&<nav className={styles.tabs} aria-label="Movimentações">
            <button type="button" className={aba==='registro'?styles.primary:styles.secondary} aria-pressed={aba==='registro'} onClick={()=>setAba('registro')}>Registrar movimentação</button>
            <button type="button" className={aba==='historico'?styles.primary:styles.secondary} aria-pressed={aba==='historico'} onClick={()=>setAba('historico')}>Histórico de movimentações</button>
        </nav>}
        {aviso&&<p role="status">{aviso}</p>}
        {pendente&&<section className={styles.panel}><h2>Operação pendente de confirmação</h2><p>{tiposHistorico[pendente.tipo]} · {pendente.itens?.length} mercadorias. Reenviar usa a mesma chave para evitar duplicidade.</p>
            <div className={styles.actions}><button className={styles.primary} disabled={ocupado||!tiposPermitidos.includes(pendente.tipo)} onClick={()=>enviar(pendente)}>Reenviar operação</button><button className={styles.secondary} disabled={ocupado} onClick={descartar}>Descartar tentativa</button></div></section>}
        {!!tipos.length&&podeListar&&!pendente&&(aba==='registro'||!podeHistorico)&&<form className={styles.panel} onSubmit={salvar}>
            <h2>Registrar movimentação</h2>
            <label>Tipo de movimentação<select required value={form.tipo} disabled={ocupado} onChange={e=>setForm(vazio(e.target.value))}><option value="">Selecione</option>{tipos.map(([k,v])=><option key={k} value={k}>{v[0]}</option>)}</select></label>
            {ativo&&<>
                <fieldset className={styles.fields} disabled={ocupado}>
                    {['COMPRA','INICIAL','DEVOLUCAO_FORNECEDOR'].includes(form.tipo)&&<label>Fornecedor (opcional)<select value={form.fornecedor_id} onChange={e=>editar('fornecedor_id',e.target.value)}><option value="">Não informado</option>{fornecedores.map(f=><option key={f.id} value={f.id}>{f.nome}</option>)}</select></label>}
                    <label>Data e hora da ocorrência (opcional, Brasília)<input type="datetime-local" value={form.ocorrido_em} onChange={e=>editar('ocorrido_em',e.target.value)}/></label>
                    <label>Tipo de origem (opcional)<select value={form.origem_tipo} onChange={e=>setForm(f=>({...f,origem_tipo:e.target.value,origem_referencia:''}))}><option value="">Não informado</option>{Object.entries(origens).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
                    {form.origem_tipo&&<label>Referência / número do documento<input maxLength={160} value={form.origem_referencia} onChange={e=>editar('origem_referencia',e.target.value)}/></label>}
                </fieldset>
                <label>Motivo / observações {tiposManuais[form.tipo][2]<=0?'*':'(opcional)'}<textarea maxLength={2000} required={tiposManuais[form.tipo][2]<=0} value={form.motivo} onChange={e=>editar('motivo',e.target.value)}/></label>
                <h3>Adicionar mercadorias</h3>
                <div className={styles.filters}><label>Buscar por nome ou código<input value={busca} onChange={e=>setBusca(e.target.value)} maxLength={160}/></label></div>
                {erroBusca&&<p role="alert" className={styles.error}>{erroBusca}</p>}
                {encontrados.map(i=><div className={styles.categoryRow} key={i.id}><span>{i.nome} · {formatarQuantidade(i.saldo)} {i.unidade}</span><button type="button" className={styles.secondary} disabled={ocupado||form.itens.some(x=>x.id===i.id)||form.itens.length>=200} onClick={()=>incluir(i)}>Adicionar</button></div>)}
                <div className={styles.pagination}><button type="button" className={styles.secondary} disabled={paginaBusca<=1} onClick={()=>setPaginaBusca(p=>p-1)}>Anterior</button><span>{paginaBusca} de {paginasBusca}</span><button type="button" className={styles.secondary} disabled={paginaBusca>=paginasBusca} onClick={()=>setPaginaBusca(p=>p+1)}>Próxima</button></div>
                <h3>Mercadorias selecionadas ({form.itens.length})</h3>
                {form.itens.map(i=><fieldset className={styles.fields} key={i.id} disabled={ocupado}><div><strong>{i.nome}</strong><p>Saldo consultado: {formatarQuantidade(i.saldo)} {i.unidade}</p></div>
                    {form.tipo==='AJUSTE'&&<label>Direção<select value={i.direcao} onChange={e=>editarLinha(i.id,'direcao',e.target.value)}><option value="entrada">Adicionar</option><option value="saida">Retirar</option></select></label>}
                    {i.embalagens?.length>0&&<label>Forma de lançamento<select value={i.embalagem_id||''} onChange={e=>setForm(f=>({...f,itens:f.itens.map(x=>x.id===i.id?{...x,embalagem_id:e.target.value,quantidade:''}:x)}))}><option value="">Unidade base ({i.unidade})</option>{i.embalagens.map(b=><option key={b.id} value={b.id}>{b.nome} ({formatarQuantidade(b.fator)} {i.unidade})</option>)}</select></label>}
                    <label>Quantidade ({i.embalagem_id?'embalagens':i.unidade})<input required inputMode={i.embalagem_id?'numeric':'decimal'} maxLength={16} value={i.quantidade} onChange={e=>editarLinha(i.id,'quantidade',e.target.value)}/></label>
                    {i.embalagem_id&&i.quantidade&&<small>{(()=>{try{const b=i.embalagens.find(b=>String(b.id)===i.embalagem_id);return 'Total: '+formatarQuantidade(converterEmbalagens(i.quantidade,b.fator))+' '+i.unidade;}catch{return 'Informe um número inteiro positivo de embalagens.';}})()}</small>}
                    <button type="button" className={styles.secondary} onClick={()=>setForm(f=>({...f,itens:f.itens.filter(x=>x.id!==i.id)}))}>Remover</button></fieldset>)}
                <button className={styles.primary} disabled={ocupado||!pronto||!form.itens.length}>{ocupado?'Registrando...':'Confirmar movimentação'}</button>
            </>}
        </form>}
        {erroForm&&<p role="alert" className={styles.error}>{erroForm}</p>}
        {podeHistorico&&(aba==='historico'||!tipos.length||!podeListar)&&<section className={styles.panel}>
            <div className={styles.header}><h2>Histórico de movimentações</h2><button type="button" className={styles.secondary} disabled={carregando} onClick={()=>{setCarregando(true);setErroHistorico('');setRevisao(n=>n+1);}}>Atualizar movimentações</button></div><p>Ordem de registro, da mais recente à mais antiga. As datas filtram a ocorrência.</p>
            <form className={styles.filters} onSubmit={e=>e.preventDefault()}>
                <label>Buscar<input value={rascunhoFiltro.termo} maxLength={160} placeholder="Mercadoria, fornecedor ou documento" onChange={e=>setRascunhoFiltro(f=>({...f,termo:e.target.value}))}/></label>
                <label>Tipo<select value={rascunhoFiltro.tipo} onChange={e=>setRascunhoFiltro(f=>({...f,tipo:e.target.value}))}><option value="">Todos</option>{Object.entries(tiposHistorico).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
                <label>De<input type="date" value={rascunhoFiltro.inicio} onChange={e=>setRascunhoFiltro(f=>({...f,inicio:e.target.value}))}/></label>
                <label>Até<input type="date" value={rascunhoFiltro.fim} onChange={e=>setRascunhoFiltro(f=>({...f,fim:e.target.value}))}/></label>
                <label>ID da mercadoria<input inputMode="numeric" value={rascunhoFiltro.item_estoque_id} onChange={e=>setRascunhoFiltro(f=>({...f,item_estoque_id:e.target.value}))}/></label>
                <button type="button" className={styles.secondary} onClick={()=>{setRascunhoFiltro({...filtrosVazios});setFiltros({...filtrosVazios});setCarregando(true);}}>Limpar</button>
            </form>
            {erroHistorico&&<p role="alert" className={styles.error}>{erroHistorico}</p>}
            {carregando?<p role="status">Carregando...</p>:!historico.length?<p>Nenhuma movimentação encontrada.</p>:<div className={styles.tableWrap}><table><thead><tr><th>Mercadoria / operação</th><th>Anterior</th><th>Movimento</th><th>Posterior</th><th>Ocorrência</th><th>Responsável / origem</th></tr></thead><tbody>
                {historico.map(m=><tr key={m.id}><td><strong>{m.nome_item_snapshot}</strong><small>{tiposHistorico[m.tipo]||m.tipo} · {m.unidade_snapshot}</small><button className={styles.secondary} onClick={()=>{setDetalhe(null);setErroDetalhe('');setIdDetalhe(m.operacao_id);}}>#{m.operacao_id} Detalhes</button></td><td>{formatarQuantidade(m.saldo_anterior)}</td><td>{quantidade(m.quantidade)}</td><td>{formatarQuantidade(m.saldo_posterior)}</td><td>{formatarData(m.ocorrido_em)}</td><td>{m.usuario_nome||'Sistema / QR'}<small>{m.fornecedor_nome||''} {m.origem_referencia||''}</small></td></tr>)}
            </tbody></table></div>}
            <div className={styles.pagination}><button className={styles.secondary} disabled={carregando||filtros.pagina<=1} onClick={()=>{setCarregando(true);setFiltros(f=>({...f,pagina:f.pagina-1}));}}>Anterior</button><span>Página {filtros.pagina} de {paginas}</span><button className={styles.secondary} disabled={carregando||filtros.pagina>=paginas} onClick={()=>{setCarregando(true);setFiltros(f=>({...f,pagina:f.pagina+1}));}}>Próxima</button></div>
        </section>}
        {idDetalhe&&podeHistorico&&<dialog ref={dialogo} className={styles.detailDialog} aria-labelledby="titulo-operacao" onClose={()=>{setIdDetalhe(null);setDetalhe(null);}}><section className={styles.panel}><div className={styles.header}><h2 id="titulo-operacao">Operação #{idDetalhe}</h2><button type="button" className={styles.secondary} onClick={()=>dialogo.current?.close()}>Fechar detalhes</button></div>
            {erroDetalhe?<p role="alert">{erroDetalhe}</p>:!detalhe?<p role="status">Carregando detalhes...</p>:<>
                <p>{tiposHistorico[detalhe.operacao.tipo]} · {detalhe.operacao.usuario_nome||'Sistema / QR'}</p>
                <p>Ocorrência: {formatarData(detalhe.operacao.ocorrido_em)} · Registro: {formatarData(detalhe.operacao.registrado_em)}</p>
                <p>Fornecedor: {detalhe.operacao.fornecedor_nome||'Não informado'} · Origem: {origens[detalhe.operacao.origem_tipo]||detalhe.operacao.origem_tipo||'Não informada'} {detalhe.operacao.origem_referencia||''}</p>
                <p>Motivo: {detalhe.operacao.motivo||'Não informado'}</p>
                {detalhe.movimentacoes.map(m=><div key={m.id} className={styles.categoryRow}><strong>{m.nome_item_snapshot}</strong><span>{formatarQuantidade(m.saldo_anterior)} → {quantidade(m.quantidade)} → {formatarQuantidade(m.saldo_posterior)} {m.unidade_snapshot}</span></div>)}
            </>}
        </section></dialog>}
    </section>;
}
