"use client";

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Link from 'next/link';
import { useAuth } from '@/hooks/useAuth';
import { listarMercadorias, resumoEstoque, opcoesEstoque, salvarMercadoria, statusMercadoria, salvarCategoriaEstoque, statusCategoriaEstoque } from '@/services/estoque.service';
import { unidadesEstoque, formularioMercadoria, payloadMercadoria, formatarQuantidade } from '@/lib/estoque-cadastro.mjs';
import styles from './Estoque.module.css';

const rotulos = { ESGOTADO: 'Esgotado', BAIXO: 'Estoque baixo', ADEQUADO: 'Adequado' };
const msg = e => e?.response?.data?.message || 'Não foi possível concluir a operação. Tente novamente.';
const filtroInicial = { termo: '', ativo: 'true', situacao: '', categoria_id: '', pagina: 1, limite: 10 };
const decimal = (valor, casas) => valor === '' || new RegExp('^\\d+(?:[.,]\\d{0,' + casas + '})?$').test(valor);

export default function EstoqueClient() {
    const { hasPermission } = useAuth();
    const podeConfigurar = hasPermission('estoque.configurar');
    const podeMovimentar = ['estoque.entrada','estoque.saida','estoque.ajustar','estoque.historico'].some(p => hasPermission(p));
    const podeHistorico = hasPermission('estoque.historico');
    const podeMovimentar = ['estoque.entrada','estoque.saida','estoque.ajustar'].some(p => hasPermission(p));
    const [filtros, setFiltros] = useState(filtroInicial);
    const [termo, setTermo] = useState('');
    const [revisao, setRevisao] = useState(0);
    const [itens, setItens] = useState([]);
    const [paginas, setPaginas] = useState(1);
    const [resumo, setResumo] = useState(null);
    const [opcoes, setOpcoes] = useState({ categorias: [], fornecedores: [] });
    const [erroLista, setErroLista] = useState('');
    const [erroOpcoes, setErroOpcoes] = useState('');
    const [erroResumo, setErroResumo] = useState('');
    const [carregando, setCarregando] = useState(true);
    const [form, setForm] = useState(null);
    const [itemId, setItemId] = useState(null);
    const [erroForm, setErroForm] = useState('');
    const [aviso, setAviso] = useState('');
    const [ocupado, setOcupado] = useState(false);
    const [categoriasAbertas, setCategoriasAbertas] = useState(false);
    const [catId, setCatId] = useState(null);
    const [catNome, setCatNome] = useState('');
    const [erroCategoria, setErroCategoria] = useState('');
    const lock = useRef(false);
    const focoForm = useRef(null);
    const focoRetorno = useRef(null);

    useEffect(() => {
        const c = new AbortController();
        listarMercadorias(filtros, c.signal).then(d => {
            if (!c.signal.aborted) {
                setItens(d.itens); setPaginas(d.paginacao.total_paginas);
                if (filtros.pagina > d.paginacao.total_paginas) setFiltros(f => ({ ...f, pagina: d.paginacao.total_paginas }));
            }
        }).catch(e => { if (!c.signal.aborted) setErroLista(msg(e)); })
            .finally(() => { if (!c.signal.aborted) setCarregando(false); });
        return () => c.abort();
    }, [filtros, revisao]);

    useEffect(() => {
        const c = new AbortController();
        opcoesEstoque(c.signal).then(d => { if (!c.signal.aborted) { setOpcoes(d); setErroOpcoes(''); } })
            .catch(e => { if (!c.signal.aborted) setErroOpcoes(msg(e)); });
        resumoEstoque(c.signal).then(d => { if (!c.signal.aborted) { setResumo(d); setErroResumo(''); } })
            .catch(e => { if (!c.signal.aborted) setErroResumo(msg(e)); });
        return () => c.abort();
    }, [revisao]);

    function filtrar(chave, valor) {
        setCarregando(true); setErroLista(''); setFiltros(f => ({ ...f, [chave]: valor, pagina: chave === 'pagina' ? valor : 1 }));
    }
    function recarregar() {
        setCarregando(true); setErroLista(''); setRevisao(n => n + 1);
    }
    function abrirForm(item, gatilho) {
        focoRetorno.current = gatilho; setItemId(item?.id ?? null);
        setForm(formularioMercadoria(item ?? {})); setErroForm(''); setAviso('');
        setTimeout(() => focoForm.current?.focus(), 0);
    }
    function fecharForm() {
        setForm(null); setErroForm(''); setItemId(null);
        setTimeout(() => focoRetorno.current?.focus(), 0);
    }
    function editar(chave, valor) { setForm(f => ({ ...f, [chave]: valor })); }
    async function executar(acao, falha) {
        if (lock.current) return;
        lock.current = true; setOcupado(true);
        try { await acao(); }
        catch (e) { falha(msg(e)); }
        finally { lock.current = false; setOcupado(false); }
    }
    async function salvar(e) {
        e.preventDefault(); setErroForm('');
        const casas = form.unidade === 'UN' ? 0 : 3;
        for (const campo of ['estoque_minimo','estoque_ideal','custo_unitario']) {
            const valor = form[campo].trim();
            const max = campo === 'custo_unitario' ? 4 : casas;
            if (!(max === 0 ? valor === '' || /^\d+$/.test(valor) : decimal(valor, max))) { setErroForm('Confira as quantidades e o custo informado.'); return; }
        }
        await executar(async () => {
            await salvarMercadoria(itemId, payloadMercadoria(form, !!itemId));
            fecharForm(); setAviso('Mercadoria salva com sucesso.'); recarregar();
        }, setErroForm);
    }
    async function mudarStatus(item) {
        if (!window.confirm(item.ativo ? 'Inativar esta mercadoria?' : 'Reativar esta mercadoria?')) return;
        setErroLista('');
        await executar(async () => {
            await statusMercadoria(item.id, !item.ativo); setAviso('Situação da mercadoria atualizada.'); recarregar();
        }, setErroLista);
    }
    async function salvarCat(e) {
        e.preventDefault(); setErroCategoria('');
        await executar(async () => { await salvarCategoriaEstoque(catId, catNome); setCatId(null); setCatNome(''); recarregar(); }, setErroCategoria);
    }
    async function mudarCat(c) {
        if (!window.confirm(c.ativo ? 'Inativar esta categoria?' : 'Reativar esta categoria?')) return;
        setErroCategoria('');
        await executar(async () => { await statusCategoriaEstoque(c.id, !c.ativo); recarregar(); }, setErroCategoria);
    }
    const opcoesVisiveis = (lista, id) => lista.filter(o => o.ativo || String(o.id) === id);

    return (
        <section className={styles.container}>
            <header className={styles.header}>
                <div><h1>Estoque</h1><p>Mercadorias, insumos e níveis de reposição.</p></div>
                <Link href="/admin/estoque/fichas">Embalagens e fichas técnicas</Link>
                {podeMovimentar && <Link href="/admin/estoque/movimentacoes">Movimentações e histórico</Link>}
                {podeConfigurar && <div className={styles.actions}>
                    <button className={styles.secondary} disabled={ocupado} aria-expanded={categoriasAbertas} onClick={() => setCategoriasAbertas(v => !v)}>Categorias de estoque</button>
                    <button className={styles.primary} disabled={ocupado || !!erroOpcoes} onClick={e => abrirForm(null, e.currentTarget)}>Nova mercadoria</button>
                </div>}
            </header>
            {(podeHistorico || podeMovimentar) && <div className={styles.actions}><Link href="/admin/estoque/movimentacoes">{podeMovimentar ? 'Registrar entrada, saída ou ajuste' : 'Histórico de movimentações'}</Link></div>}
            <div className={styles.cards} aria-label="Resumo das mercadorias ativas">
                {[['total','Mercadorias ativas',''],['adequado','Estoque adequado','ADEQUADO'],['baixo','Estoque baixo','BAIXO'],['esgotado','Sem estoque','ESGOTADO']].map(([k,t,s]) =>
                    <button key={k} type="button" className={styles.metric} aria-pressed={filtros.situacao === s && filtros.ativo === 'true'} onClick={() => { setCarregando(true); setErroLista(''); setFiltros(f => ({ ...f, ativo: 'true', situacao: s, pagina: 1 })); }}>
                        <span>{t}</span><strong className={styles[k]}>{resumo?.[k] ?? '—'}</strong>
                    </button>)}
            </div>
            {erroResumo && <p role="alert" className={styles.error}>Resumo: {erroResumo} <button className={styles.secondary} onClick={recarregar}>Tentar novamente</button></p>}
            {erroOpcoes && <p role="alert" className={styles.error}>Opções de cadastro: {erroOpcoes} <button className={styles.secondary} onClick={recarregar}>Tentar novamente</button></p>}
            {aviso && <p role="status">{aviso}</p>}
            {categoriasAbertas && podeConfigurar && <section className={styles.panel}>
                <h2>Categorias de estoque</h2>
                <form className={styles.filters} onSubmit={salvarCat}>
                    <label>Nome da categoria<input value={catNome} maxLength={100} required disabled={ocupado} onChange={e => setCatNome(e.target.value)} /></label>
                    <button className={styles.primary} disabled={ocupado}>{catId ? 'Salvar edição' : 'Criar categoria'}</button>
                    {catId && <button type="button" className={styles.secondary} disabled={ocupado} onClick={() => { setCatId(null); setCatNome(''); }}>Cancelar edição</button>}
                </form>
                {erroCategoria && <p role="alert" className={styles.error}>{erroCategoria}</p>}
                {!opcoes.categorias.length && <p>Nenhuma categoria cadastrada.</p>}
                {opcoes.categorias.map(c => <div className={styles.categoryRow} key={c.id}><span>{c.nome} <small>({c.ativo ? 'Ativa' : 'Inativa'})</small></span><div className={styles.actions}>
                    <button className={styles.secondary} disabled={ocupado} onClick={() => { setCatId(c.id); setCatNome(c.nome); setErroCategoria(''); }}>Editar</button>
                    <button className={styles.secondary} disabled={ocupado} onClick={() => mudarCat(c)}>{c.ativo ? 'Inativar' : 'Reativar'}</button>
                </div></div>)}
            </section>}
            {form && podeConfigurar && <form className={styles.panel} onSubmit={salvar}>
                <h2 ref={focoForm} tabIndex={-1}>{itemId ? 'Editar mercadoria' : 'Nova mercadoria'}</h2>
                <p>{itemId ? 'O saldo só pode ser alterado por movimentações.' : 'O saldo inicial será zero. Registre uma entrada para abastecer.'}</p>
                <fieldset className={styles.fields} disabled={ocupado}>
                    <label>Nome *<input value={form.nome} required maxLength={160} onChange={e => editar('nome',e.target.value)} /></label>
                    <label>Unidade de medida *<select value={form.unidade} disabled={!!itemId || ocupado} onChange={e => editar('unidade', e.target.value)}>{Object.entries(unidadesEstoque).map(([k,v]) => <option key={k} value={k}>{v}</option>)}</select></label>
                    <label>Categoria<select value={form.categoria_id} onChange={e => editar('categoria_id',e.target.value)}><option value="">Sem categoria</option>{opcoesVisiveis(opcoes.categorias,form.categoria_id).map(c => <option key={c.id} value={c.id}>{c.nome}{c.ativo ? '' : ' (inativa)'}</option>)}</select></label>
                    <label>Fornecedor preferencial<select value={form.fornecedor_preferencial_id} onChange={e => editar('fornecedor_preferencial_id',e.target.value)}><option value="">Não informado</option>{opcoesVisiveis(opcoes.fornecedores,form.fornecedor_preferencial_id).map(f => <option key={f.id} value={f.id}>{f.nome}{f.ativo ? '' : ' (inativo)'}</option>)}</select></label>
                    {[['codigo','Código interno'],['codigo_barras','Código de barras']].map(([k,l]) => <label key={k}>{l}<input value={form[k]} maxLength={80} onChange={e => editar(k,e.target.value)} /></label>)}
                    {[['estoque_minimo','Estoque mínimo'],['estoque_ideal','Estoque ideal (opcional)'],['custo_unitario','Custo por unidade base (R$)']].map(([k,l]) => <label key={k}>{l}<input inputMode={form.unidade === 'UN' && k !== 'custo_unitario' ? 'numeric' : 'decimal'} maxLength={17} value={form[k]} onChange={e => editar(k,e.target.value)} /></label>)}
                </fieldset>
                {itemId && <small>A unidade de medida não pode ser alterada após o cadastro.</small>}
                {erroForm && <p role="alert" className={styles.error}>{erroForm}</p>}
                <div className={styles.actions}><button className={styles.primary} disabled={ocupado}>{ocupado ? 'Salvando...' : 'Salvar mercadoria'}</button><button type="button" className={styles.secondary} disabled={ocupado} onClick={fecharForm}>Cancelar</button></div>
            </form>}
            <section className={styles.panel}>
                <form className={styles.filters} onSubmit={e => { e.preventDefault(); filtrar('termo',termo.trim()); }}>
                    <label>Buscar<input value={termo} maxLength={160} placeholder="Nome ou código" onChange={e => setTermo(e.target.value)} /></label>
                    <button className={styles.secondary}>Buscar</button>
                    <label>Categoria<select value={filtros.categoria_id} onChange={e => filtrar('categoria_id',e.target.value)}><option value="">Todas</option>{opcoes.categorias.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>
                    <label>Cadastro<select value={filtros.ativo} onChange={e => filtrar('ativo',e.target.value)}><option value="true">Ativos</option><option value="false">Inativos</option><option value="">Todos</option></select></label>
                    <label>Saldo<select value={filtros.situacao} onChange={e => filtrar('situacao',e.target.value)}><option value="">Todos</option>{Object.entries(rotulos).map(([k,v]) => <option key={k} value={k}>{v}</option>)}</select></label>
                </form>
                {erroLista && <p role="alert" className={styles.error}>{erroLista} <button className={styles.secondary} onClick={recarregar}>Tentar novamente</button></p>}
                {carregando ? <p role="status">Carregando mercadorias...</p> : !itens.length ? <p>Nenhuma mercadoria encontrada.</p> :
                    <div className={styles.tableWrap}><table><thead><tr><th>Mercadoria</th><th>Saldo</th><th>Mínimo</th><th>Ideal</th><th>Situação</th>{podeConfigurar && <th>Ações</th>}</tr></thead>
                        <tbody>{itens.map(i => <tr key={i.id}>
                            <td><strong>{i.nome}</strong><small>{i.categoria_nome || 'Sem categoria'}{i.codigo ? ' · ' + i.codigo : ''}</small>{i.fornecedor_nome && <small>{i.fornecedor_nome}</small>}{podeHistorico && <small><Link href={'/admin/estoque/movimentacoes?item=' + i.id}>Ver histórico</Link></small>}</td>
                            <td>{formatarQuantidade(i.saldo)} {i.unidade}</td><td>{formatarQuantidade(i.estoque_minimo)}</td><td>{formatarQuantidade(i.estoque_ideal)}</td>
                            <td><span className={styles[i.situacao.toLowerCase()]}>{rotulos[i.situacao]}</span>{!i.ativo && <small>Inativo</small>}</td>
                            {podeConfigurar && <td><div className={styles.actions}><button className={styles.secondary} disabled={ocupado || !!erroOpcoes} onClick={e => abrirForm(i,e.currentTarget)}>Editar</button><button className={styles.secondary} disabled={ocupado} onClick={() => mudarStatus(i)}>{i.ativo ? 'Inativar' : 'Reativar'}</button></div></td>}
                        </tr>)}</tbody>
                    </table></div>}
                <div className={styles.pagination}><button className={styles.secondary} disabled={filtros.pagina <= 1 || carregando} onClick={() => filtrar('pagina',filtros.pagina-1)}>Anterior</button><span>Página {filtros.pagina} de {paginas}</span><button className={styles.secondary} disabled={filtros.pagina >= paginas || carregando} onClick={() => filtrar('pagina',filtros.pagina+1)}>Próxima</button></div>
            </section>
        </section>
    );
}
