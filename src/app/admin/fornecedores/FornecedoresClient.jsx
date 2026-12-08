"use client";

import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { listarFornecedores, consultarCnpj, salvarFornecedor, alterarStatusFornecedor } from '@/services/fornecedores.service';
import { confirmarEstoque, useErroEstoque, validarCampoEstoque } from '@/lib/estoque-feedback';
import { useBuscaEstoque } from '@/hooks/useBuscaEstoque';
import { mascaraCpf, mascaraCnpj } from '@/lib/documentos-fornecedor.mjs';
import styles from './Fornecedores.module.css';

const campos = [
    ['nome', 'Nome / razão social', 160], ['nome_fantasia', 'Nome fantasia', 160],
    ['telefone', 'Telefone / WhatsApp', 40], ['email', 'E-mail', 160],
    ['contato', 'Representante / contato', 120], ['inscricao_estadual', 'Inscrição estadual', 40]
];
const camposEndereco = [['logradouro','Logradouro',180],['numero','Número',30],['complemento','Complemento',120],['bairro','Bairro',100],['cidade','Cidade',100],['uf','UF',2],['cep','CEP',10]];
const vazio = () => ({ cnpj: '', cpf: '', nome: '', nome_fantasia: '', telefone: '', email: '', contato: '', inscricao_estadual: '', observacoes: '', endereco: {} });
const mensagem = erro => erro?.response?.data?.message || 'Não foi possível concluir a operação. Tente novamente.';

export default function FornecedoresClient() {
    const { hasPermission } = useAuth();
    const podeGerenciar = hasPermission('fornecedores.gerenciar');
    const podeConsultar = hasPermission('fornecedores.consultar_cnpj');
    const [termo, setTermo] = useState('');
    const [busca, setBusca] = useState('');
    const [ativo, setAtivo] = useState('true');
    const [pagina, setPagina] = useState(1);
    const [revisao, setRevisao] = useState(0);
    const [lista, setLista] = useState([]);
    const [total, setTotal] = useState(1);
    const [carregando, setCarregando] = useState(true);
    const [erroLista, setErroLista] = useState('');
    const [form, setForm] = useState(null);
    const [erroForm, setErroForm] = useState('');
    const [aviso, setAviso] = useState('');
    const [ocupado, setOcupado] = useState(false);
    const [consultando, setConsultando] = useState(false);
    const lock = useRef(false);
    const consulta = useRef(null);
    const tituloForm = useRef(null);

    useEffect(() => {
        const controller = new AbortController();
        listarFornecedores({ termo: busca, ativo, pagina, limite: 10 }, controller.signal)
            .then(d => { if (!controller.signal.aborted) { setLista(d.fornecedores); setTotal(d.paginacao.total_paginas); } })
            .catch(e => { if (!controller.signal.aborted) setErroLista(mensagem(e)); })
            .finally(() => { if (!controller.signal.aborted) setCarregando(false); });
        return () => controller.abort();
    }, [busca, ativo, pagina, revisao]);

    useEffect(() => () => consulta.current?.abort(), []);
    useBuscaEstoque(termo, valor => { if (valor.trim() !== busca) { setCarregando(true); setErroLista(''); setBusca(valor.trim()); setPagina(1); } });
    useErroEstoque(erroForm, erroLista);
    function recarregar() {
        setCarregando(true); setErroLista(''); setRevisao(n => n + 1);
    }
    function abrir(registro) {
        consulta.current?.abort();
        setConsultando(false); setErroForm(''); setAviso('');
        setForm(registro ? { id: registro.id, ...Object.fromEntries(['cnpj', 'cpf', ...campos.map(c => c[0]), 'observacoes'].map(k => [k, k === 'cpf' ? mascaraCpf(registro[k]) : k === 'cnpj' ? mascaraCnpj(registro[k]) : registro[k] ?? ''])), endereco: registro.endereco || {} } : vazio());
        setTimeout(() => tituloForm.current?.focus(), 0);
    }
    function fechar() {
        consulta.current?.abort(); setConsultando(false); setForm(null); setErroForm(''); setAviso('');
    }
    function editar(chave, valor) {
        setErroForm('');
        if (chave === 'cnpj') { consulta.current?.abort(); setConsultando(false); setAviso(''); }
        setForm(f => ({ ...f, [chave]: chave === 'cpf' ? mascaraCpf(valor) : chave === 'cnpj' ? mascaraCnpj(valor) : valor }));
    }
    async function buscarCnpj() {
        if (consultando || ocupado || !form?.cnpj.trim()) return;
        const controller = new AbortController();
        consulta.current = controller; setConsultando(true); setErroForm(''); setAviso('');
        try {
            const resultado = await consultarCnpj(form.cnpj, controller.signal);
            if (controller.signal.aborted) return;
            setForm(f => {
                if (!f) return f;
                const preenchido = { ...f };
                for (const k of ['nome','nome_fantasia','telefone','email']) if (!String(f[k] || '').trim() && resultado[k]) preenchido[k] = resultado[k];
                preenchido.cnpj = mascaraCnpj(resultado.cnpj);
                preenchido.endereco = { ...f.endereco };
                for (const [k] of camposEndereco) if (!f.endereco[k] && resultado.endereco?.[k]) preenchido.endereco[k] = resultado.endereco[k];
                return preenchido;
            });
            setAviso('Dados encontrados via ' + resultado.provedor + '. Confira os campos antes de salvar.');
        } catch (e) { if (!controller.signal.aborted) setErroForm(mensagem(e)); }
        finally { if (!controller.signal.aborted) setConsultando(false); }
    }
    async function salvar(e) {
        e.preventDefault();
        if (lock.current || consultando) return;
        if (!form.cpf.trim() && !form.cnpj.trim()) { setErroForm('Informe CPF ou CNPJ para identificar o fornecedor.'); return; }
        lock.current = true; setOcupado(true); setErroForm('');
        const { id, ...dados } = form;
        try { await salvarFornecedor(id, dados); fechar(); recarregar(); }
        catch (e) { setErroForm(mensagem(e)); }
        finally { lock.current = false; setOcupado(false); }
    }
    async function mudarStatus(registro) {
        if (lock.current || !await confirmarEstoque(registro.ativo ? 'Inativar este fornecedor?' : 'Reativar este fornecedor?')) return;
        lock.current = true; setOcupado(true);
        try { await alterarStatusFornecedor(registro.id, !registro.ativo); recarregar(); }
        catch (e) { setErroLista(mensagem(e)); }
        finally { lock.current = false; setOcupado(false); }
    }
    return (
        <section className={styles.container} onInvalidCapture={validarCampoEstoque}>
            <header className={styles.header}>
                <div><h1>Fornecedores</h1><p>Gerencie os contatos e dados cadastrais de seus fornecedores.</p></div>
                {podeGerenciar && <button className={styles.primary} disabled={ocupado} onClick={() => abrir(null)}>Novo fornecedor</button>}
            </header>
            {form && podeGerenciar && <form className={styles.panel} onSubmit={salvar}>
                <h2 ref={tituloForm} tabIndex={-1}>{form.id ? 'Editar fornecedor' : 'Novo fornecedor'}</h2>
                <p>Informe o nome e pelo menos um documento válido (CPF ou CNPJ). A consulta de CNPJ preenche os campos vazios.</p>
                <fieldset disabled={ocupado} className={styles.fields}>
                    <label>CPF<input value={form.cpf} maxLength={14} inputMode="numeric" placeholder="000.000.000-00" onChange={e => editar('cpf', e.target.value)} autoComplete="off" /></label>
                    <label>CNPJ<input value={form.cnpj} maxLength={18} placeholder="00.AAA.000/0000-00" autoCapitalize="characters" onChange={e => editar('cnpj', e.target.value)} autoComplete="off" /></label>
                    {podeConsultar && <button type="button" className={styles.secondary} disabled={consultando || !form.cnpj.trim()} onClick={buscarCnpj}>{consultando ? 'Consultando...' : 'Consultar CNPJ'}</button>}
                    {campos.map(([k, rotulo, max]) => <label key={k}>{rotulo}{k === 'nome' ? ' *' : ''}<input type={k === 'email' ? 'email' : k === 'telefone' ? 'tel' : 'text'} maxLength={max} required={k === 'nome'} value={form[k]} onChange={e => editar(k, e.target.value)} /></label>)}
                </fieldset>
                <h3>Endereço (opcional)</h3>
                <fieldset disabled={ocupado} className={styles.fields}>
                    {camposEndereco.map(([k, rotulo, max]) => <label key={k}>{rotulo}<input maxLength={max} value={form.endereco[k] || ''} onChange={e => setForm(f => ({ ...f, endereco: { ...f.endereco, [k]: e.target.value } }))} /></label>)}
                </fieldset>
                <label>Observações<textarea maxLength={2000} rows={3} disabled={ocupado} value={form.observacoes} onChange={e => editar('observacoes', e.target.value)} /></label>
                {erroForm && <p role="alert" className={styles.error}>{erroForm}</p>}
                {aviso && <p role="status">{aviso}</p>}
                <div className={styles.actions}><button type="submit" className={styles.primary} disabled={ocupado || consultando}>{ocupado ? 'Salvando...' : 'Salvar fornecedor'}</button><button type="button" className={styles.secondary} disabled={ocupado} onClick={fechar}>Cancelar</button></div>
            </form>}
            <div className={styles.panel}>
                <form className={styles.filters} onSubmit={e => e.preventDefault()}>
                    <label>Buscar fornecedor<input value={termo} maxLength={160} placeholder="Digite nome, CPF ou CNPJ…" onChange={e => setTermo(e.target.value)} /></label>
                    <label>Situação<select value={ativo} onChange={e => { setAtivo(e.target.value); setPagina(1); setCarregando(true); setErroLista(''); }}><option value="true">Ativos</option><option value="false">Inativos</option><option value="">Todos</option></select></label>
                </form>
                {erroLista && <p className={styles.error} role="alert">{erroLista} <button className={styles.secondary} onClick={recarregar}>Tentar novamente</button></p>}
                {carregando ? <p role="status">Carregando fornecedores...</p> : !lista.length ? <p>Nenhum fornecedor encontrado.</p> :
                    <div className={styles.tableWrap}><table><thead><tr><th>Fornecedor</th><th>Documento</th><th>Contato</th><th>Situação</th>{podeGerenciar && <th>Ações</th>}</tr></thead><tbody>
                        {lista.map(f => <tr key={f.id}><td><strong>{f.nome}</strong>{f.nome_fantasia && <small>{f.nome_fantasia}</small>}</td><td>{f.cnpj && <div>CNPJ: {mascaraCnpj(f.cnpj)}</div>}{f.cpf && <div>CPF: {mascaraCpf(f.cpf)}</div>}{!f.cnpj && !f.cpf && <span className={styles.baixo}>Regularizar documento</span>}</td><td>{f.telefone || f.email || '—'}</td><td>{f.ativo ? 'Ativo' : 'Inativo'}</td>{podeGerenciar && <td><div className={styles.actions}><button className={styles.secondary} disabled={ocupado} onClick={() => abrir(f)}>Editar</button><button className={styles.secondary} disabled={ocupado} onClick={() => mudarStatus(f)}>{f.ativo ? 'Inativar' : 'Reativar'}</button></div></td>}</tr>)}
                    </tbody></table></div>}
                <div className={styles.pagination}><button className={styles.secondary} disabled={pagina <= 1 || carregando} onClick={() => { setPagina(p => p - 1); setCarregando(true); setErroLista(''); }}>Anterior</button><span>Página {pagina} de {total}</span><button className={styles.secondary} disabled={pagina >= total || carregando} onClick={() => { setPagina(p => p + 1); setCarregando(true); setErroLista(''); }}>Próxima</button></div>
            </div>
        </section>
    );
}
