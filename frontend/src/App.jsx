import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from './services/api.js';
import Modal from './components/Modal.jsx';
import Alert from './components/Alert.jsx';
import Spinner from './components/Spinner.jsx';

const EMPTY_ITEM = { name: '' };
const EMPTY_BOOK = { name: '', author: '', status: 'disponivel' };
const STATUS_LABELS = { disponivel: 'Disponível', emprestado: 'Emprestado', danificado: 'Danificado' };

export default function App() {
  const [resource, setResource] = useState('books');
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('todos');
  const [modal, setModal] = useState(null);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(EMPTY_BOOK);
  const [fieldError, setFieldError] = useState('');
  const [saving, setSaving] = useState(false);
  const isBooks = resource === 'books';

  const loadRecords = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = isBooks ? await api.listBooks() : await api.listItems(search.trim());
      setRecords(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || 'Ocorreu um erro ao carregar os registos.');
      setRecords([]);
    } finally {
      setLoading(false);
    }
  }, [isBooks, search]);

  useEffect(() => { loadRecords(); }, [loadRecords]);
  useEffect(() => { setSearch(''); setStatusFilter('todos'); setNotice(''); }, [resource]);

  const visibleRecords = useMemo(() => {
    let result = records;
    if (isBooks && search.trim()) {
      const term = search.trim().toLocaleLowerCase('pt-PT');
      result = result.filter((book) => `${book.name} ${book.author}`.toLocaleLowerCase('pt-PT').includes(term));
    }
    if (isBooks && statusFilter !== 'todos') result = result.filter((book) => book.status === statusFilter);
    return result;
  }, [records, search, statusFilter, isBooks]);

  function openCreate() {
    setForm(isBooks ? { ...EMPTY_BOOK } : { ...EMPTY_ITEM });
    setFieldError(''); setModal('create');
  }

  function openEdit(record) {
    setForm(isBooks
      ? { name: record.name || '', author: record.author || '', status: record.status || 'disponivel' }
      : { name: record.name || '' });
    setFieldError(''); setModal('edit'); setSelected(record);
  }

  async function openDetails(record) {
    setSelected(record); setModal('detail'); setFieldError('');
    try {
      const full = isBooks ? await api.getBook(record.id) : await api.getItem(record.id);
      setSelected(full);
    } catch (err) {
      setModal(null); setError(err.message);
    }
  }

  async function submitForm(event) {
    event.preventDefault();
    setFieldError('');
    if (!form.name.trim()) { setFieldError('O nome é obrigatório.'); return; }
    if (isBooks && !form.author.trim()) { setFieldError('O autor é obrigatório.'); return; }
    if (isBooks && !['disponivel', 'emprestado', 'danificado'].includes(form.status)) {
      setFieldError('Seleciona um estado válido.'); return;
    }
    setSaving(true);
    try {
      const payload = isBooks
        ? { name: form.name.trim(), author: form.author.trim(), status: form.status }
        : { name: form.name.trim() };
      if (modal === 'create') {
        if (isBooks) await api.createBook(payload); else await api.createItem(payload);
        setNotice(isBooks ? 'Livro criado com sucesso.' : 'Item criado com sucesso.');
      } else {
        if (isBooks) await api.updateBook(selected.id, payload); else await api.updateItem(selected.id, payload);
        setNotice(isBooks ? 'Livro atualizado com sucesso.' : 'Item atualizado com sucesso.');
      }
      setModal(null); setSelected(null); await loadRecords();
    } catch (err) {
      setFieldError(err.message || 'Não foi possível guardar o registo.');
    } finally { setSaving(false); }
  }

  async function deleteRecord(record) {
    const label = isBooks ? 'o livro' : 'o item';
    if (!window.confirm(`Tens a certeza de que pretendes eliminar ${label} “${record.name}”? Esta ação não pode ser anulada.`)) return;
    setError(''); setNotice('');
    try {
      if (isBooks) await api.deleteBook(record.id); else await api.deleteItem(record.id);
      setNotice(isBooks ? 'Livro eliminado com sucesso.' : 'Item eliminado com sucesso.');
      if (modal === 'detail') setModal(null);
      await loadRecords();
    } catch (err) { setError(err.message); }
  }

  const countLabel = isBooks ? 'livros' : 'items';

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><div className="brand-mark">B</div><div><strong>Biblioteca</strong><small>PAINEL DE GESTÃO</small></div></div>
        <div className="nav-caption">MENU PRINCIPAL</div>
        <button className={`nav-link ${isBooks ? 'active' : ''}`} onClick={() => setResource('books')}><span className="nav-icon">▤</span> Livros</button>
        <button className={`nav-link ${!isBooks ? 'active' : ''}`} onClick={() => setResource('items')}><span className="nav-icon">▦</span> Items</button>
        <div className="sidebar-bottom"><span className="status-dot" /> API REST <span className="api-port">:3000</span></div>
      </aside>

      <main className="main-content">
        <header className="topbar"><div><span className="breadcrumb">Biblioteca</span><span className="crumb-separator">/</span><strong>{isBooks ? 'Livros' : 'Items'}</strong></div><div className="topbar-right"><span className="online-dot" /> Gestão de biblioteca</div></header>
        <section className="page-content">
          <div className="page-heading"><div><div className="eyebrow">CATÁLOGO DA BIBLIOTECA</div><h1>{isBooks ? 'Gestão de livros' : 'Gestão de items'}</h1><p>{isBooks ? 'Consulta e gere os livros e respetivos autores.' : 'Consulta e gere os items da biblioteca.'}</p></div><button className="primary-button" onClick={openCreate}><span>＋</span> Adicionar {isBooks ? 'livro' : 'item'}</button></div>

          <div className="stats-row"><div className="stat-card"><div className="stat-icon">{isBooks ? '▤' : '▦'}</div><div><span>Total de {countLabel}</span><strong>{loading ? '—' : records.length}</strong></div></div>{isBooks && <><div className="stat-card"><div className="stat-icon green">✓</div><div><span>Disponíveis</span><strong>{loading ? '—' : records.filter((r) => r.status === 'disponivel').length}</strong></div></div><div className="stat-card"><div className="stat-icon amber">↗</div><div><span>Emprestados</span><strong>{loading ? '—' : records.filter((r) => r.status === 'emprestado').length}</strong></div></div></>}</div>

          {error && <Alert onClose={() => setError('')}>{error}<button className="retry-link" onClick={loadRecords}> Tentar novamente</button></Alert>}
          {notice && <Alert type="success" onClose={() => setNotice('')}>{notice}</Alert>}

          <section className="table-panel">
            <div className="panel-heading"><div><h2>{isBooks ? 'Todos os livros' : 'Todos os items'}</h2><p>{visibleRecords.length} {countLabel} apresentados</p></div><button className="secondary-button" onClick={loadRecords} disabled={loading}>↻ Atualizar</button></div>
            <div className="filters"><label className="search-box"><span>⌕</span><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={isBooks ? 'Pesquisar por título ou autor...' : 'Pesquisar por nome...'} /></label>{isBooks && <label className="status-select"><span>Estado:</span><select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}><option value="todos">Todos</option><option value="disponivel">Disponível</option><option value="emprestado">Emprestado</option><option value="danificado">Danificado</option></select></label>}</div>
            {loading ? <Spinner label="A carregar registos da API..." /> : visibleRecords.length === 0 ? <div className="empty-state"><div className="empty-icon">⌕</div><h3>{records.length === 0 ? 'Ainda não existem registos' : 'Não foram encontrados resultados'}</h3><p>{records.length === 0 ? `Adiciona o primeiro ${isBooks ? 'livro' : 'item'} para começar.` : 'Experimenta alterar os termos de pesquisa ou os filtros.'}</p>{records.length === 0 && <button className="primary-button" onClick={openCreate}>＋ Adicionar {isBooks ? 'livro' : 'item'}</button>}</div> : (
              <div className="table-scroll"><table><thead><tr><th>ID</th><th>{isBooks ? 'TÍTULO' : 'NOME'}</th>{isBooks && <><th>AUTOR</th><th>ESTADO</th></>}<th className="actions-heading">AÇÕES</th></tr></thead><tbody>{visibleRecords.map((record) => <tr key={record.id}><td className="id-cell">#{record.id}</td><td><button className="record-name" onClick={() => openDetails(record)}>{record.name}</button></td>{isBooks && <><td>{record.author}</td><td><span className={`status-badge status-${record.status}`}>{STATUS_LABELS[record.status] || record.status}</span></td></>}<td><div className="row-actions"><button onClick={() => openDetails(record)} title="Ver detalhes">Ver</button><button onClick={() => openEdit(record)} title="Editar">Editar</button><button className="delete-action" onClick={() => deleteRecord(record)} title="Eliminar">Eliminar</button></div></td></tr>)}</tbody></table></div>
            )}
          </section>
          <footer className="page-footer">Biblioteca · Interface Web integrada com API REST</footer>
        </section>
      </main>

      {(modal === 'create' || modal === 'edit') && <Modal title={`${modal === 'create' ? 'Adicionar' : 'Editar'} ${isBooks ? 'livro' : 'item'}`} onClose={() => setModal(null)}>
        <form className="record-form" onSubmit={submitForm}>
          <p className="form-intro">{modal === 'create' ? 'Preenche os campos para criar um novo registo.' : 'Altera os dados necessários e guarda as modificações.'}</p>
          <label> {isBooks ? 'Título do livro' : 'Nome do item'} <span className="required">*</span><input autoFocus maxLength="120" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={isBooks ? 'Ex.: Os Lusíadas' : 'Nome do item'} /></label>
          {isBooks && <><label>Autor <span className="required">*</span><input maxLength="120" value={form.author} onChange={(e) => setForm({ ...form, author: e.target.value })} placeholder="Nome do autor" /></label><label>Estado <span className="required">*</span><select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}><option value="disponivel">Disponível</option><option value="emprestado">Emprestado</option><option value="danificado">Danificado</option></select></label></>}
          {fieldError && <Alert>{fieldError}</Alert>}
          <div className="form-actions"><button type="button" className="secondary-button" onClick={() => setModal(null)} disabled={saving}>Cancelar</button><button type="submit" className="primary-button" disabled={saving}>{saving ? 'A guardar...' : modal === 'create' ? 'Criar registo' : 'Guardar alterações'}</button></div>
        </form>
      </Modal>}

      {modal === 'detail' && selected && <Modal title={isBooks ? 'Detalhes do livro' : 'Detalhes do item'} onClose={() => setModal(null)}>
        <div className="detail-content"><div className="detail-cover">{isBooks ? '▤' : '▦'}</div><h3>{selected.name}</h3><div className="detail-list"><div><span>Identificador</span><strong>#{selected.id}</strong></div>{isBooks && <><div><span>Autor</span><strong>{selected.author}</strong></div><div><span>Estado</span><strong><span className={`status-badge status-${selected.status}`}>{STATUS_LABELS[selected.status] || selected.status}</span></strong></div></>}<div><span>Data de criação</span><strong>{selected.createdAt ? new Date(selected.createdAt).toLocaleString('pt-PT') : 'Não disponibilizada'}</strong></div></div><div className="form-actions"><button className="secondary-button" onClick={() => openEdit(selected)}>Editar</button><button className="danger-button" onClick={() => deleteRecord(selected)}>Eliminar</button></div></div>
      </Modal>}
    </div>
  );
}
