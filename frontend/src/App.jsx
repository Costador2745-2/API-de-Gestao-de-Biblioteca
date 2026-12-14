
import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from './services/api.js';

const initialForm = {
  name: '',
  author: '',
  status: 'disponivel'
};

export default function App() {
  const [authenticated, setAuthenticated] = useState(api.isAuthenticated());
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loadingLogin, setLoadingLogin] = useState(false);

  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('todos');

  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [showForm, setShowForm] = useState(false);

  const loadBooks = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const data = await api.listBooks();
      setBooks(Array.isArray(data) ? data : data?.books || []);
    } catch (err) {
      setError(err.message || 'Não foi possível carregar os livros.');
      if (err instanceof ApiError && err.status === 401) {
        setAuthenticated(false);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authenticated) loadBooks();
  }, [authenticated, loadBooks]);

  useEffect(() => {
    const handleLogout = () => {
      setAuthenticated(false);
      setBooks([]);
    };

    window.addEventListener('auth:logout', handleLogout);
    return () => window.removeEventListener('auth:logout', handleLogout);
  }, []);

  async function handleLogin(event) {
    event.preventDefault();
    setLoginError('');
    setLoadingLogin(true);

    try {
      await api.login(email.trim(), password);
      setAuthenticated(true);
      setPassword('');
    } catch (err) {
      setLoginError(
        err.message || 'Email ou password incorretos.'
      );
    } finally {
      setLoadingLogin(false);
    }
  }

  async function handleLogout() {
    try {
      await api.logout();
    } catch {
      // A sessão é terminada localmente mesmo que a API falhe.
    }

    setAuthenticated(false);
    setBooks([]);
    setNotice('');
    setError('');
  }

  function openCreateForm() {
    setEditingId(null);
    setForm(initialForm);
    setShowForm(true);
    setError('');
  }

  function openEditForm(book) {
    setEditingId(book.id);
    setForm({
      name: book.name || '',
      author: book.author || '',
      status: book.status || 'disponivel'
    });
    setShowForm(true);
    setError('');
  }

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setForm(initialForm);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setNotice('');

    const payload = {
      name: form.name.trim(),
      author: form.author.trim(),
      status: form.status
    };

    if (!payload.name || !payload.author) {
      setError('Preenche o nome do livro e o autor.');
      return;
    }

    try {
      if (editingId !== null) {
        await api.updateBook(editingId, payload);
        setNotice('Livro atualizado com sucesso.');
      } else {
        await api.createBook(payload);
        setNotice('Livro criado com sucesso.');
      }

      closeForm();
      await loadBooks();
    } catch (err) {
      setError(err.message || 'Não foi possível guardar o livro.');
    }
  }

  async function handleDelete(book) {
    const confirmed = window.confirm(
      `Tens a certeza de que pretendes eliminar "${book.name}"?`
    );

    if (!confirmed) return;

    setError('');
    setNotice('');

    try {
      await api.deleteBook(book.id);
      setNotice('Livro eliminado com sucesso.');
      await loadBooks();
    } catch (err) {
      setError(err.message || 'Não foi possível eliminar o livro.');
    }
  }

  const filteredBooks = books.filter((book) => {
    const searchText = search.trim().toLowerCase();

    const matchesSearch =
      !searchText ||
      book.name?.toLowerCase().includes(searchText) ||
      book.author?.toLowerCase().includes(searchText);

    const matchesStatus =
      statusFilter === 'todos' || book.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  if (!authenticated) {
    return (
      <main style={styles.loginPage}>
        <form onSubmit={handleLogin} style={styles.loginCard}>
          <h1 style={styles.heading}>Biblioteca</h1>
          <p style={styles.subtitle}>Inicia sessão para aceder à biblioteca.</p>

          <label style={styles.label} htmlFor="email">
            Email
          </label>
          <input
            id="email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            style={styles.input}
          />

          <label style={styles.label} htmlFor="password">
            Password
          </label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            style={styles.input}
          />

          {loginError && (
            <p role="alert" style={styles.error}>
              {loginError}
            </p>
          )}

          <button
            type="submit"
            disabled={loadingLogin}
            style={styles.primaryButton}
          >
            {loadingLogin ? 'A entrar...' : 'Iniciar sessão'}
          </button>
        </form>
      </main>
    );
  }

  return (
    <div style={styles.app}>
      <header style={styles.header}>
        <div>
          <h1 style={styles.heading}>Biblioteca</h1>
          <p style={styles.subtitle}>Gestão do catálogo de livros</p>
        </div>

        <button onClick={handleLogout} style={styles.secondaryButton}>
          Terminar sessão
        </button>
      </header>

      <main style={styles.main}>
        <section style={styles.toolbar}>
          <div>
            <h2>Livros</h2>
            <p style={styles.subtitle}>
              {filteredBooks.length} livro(s) encontrado(s)
            </p>
          </div>

          <button onClick={openCreateForm} style={styles.primaryButton}>
            Adicionar livro
          </button>
        </section>

        <section style={styles.filters}>
          <input
            type="search"
            placeholder="Pesquisar por título ou autor..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            style={styles.input}
          />

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            style={styles.input}
          >
            <option value="todos">Todos os estados</option>
            <option value="disponivel">Disponível</option>
            <option value="emprestado">Emprestado</option>
            <option value="danificado">Danificado</option>
          </select>
        </section>

        {notice && (
          <p role="status" style={styles.success}>
            {notice}
          </p>
        )}

        {error && (
          <p role="alert" style={styles.error}>
            {error}
          </p>
        )}

        {loading ? (
          <p style={styles.message}>A carregar livros...</p>
        ) : filteredBooks.length === 0 ? (
          <p style={styles.message}>Não foram encontrados livros.</p>
        ) : (
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Título</th>
                  <th style={styles.th}>Autor</th>
                  <th style={styles.th}>Estado</th>
                  <th style={styles.th}>Ações</th>
                </tr>
              </thead>

              <tbody>
                {filteredBooks.map((book) => (
                  <tr key={book.id}>
                    <td style={styles.td}>{book.name}</td>
                    <td style={styles.td}>{book.author}</td>
                    <td style={styles.td}>
                      {book.status === 'disponivel'
                        ? 'Disponível'
                        : book.status === 'emprestado'
                          ? 'Emprestado'
                          : 'Danificado'}
                    </td>
                    <td style={styles.td}>
                      <div style={styles.actions}>
                        <button
                          onClick={() => openEditForm(book)}
                          style={styles.secondaryButton}
                        >
                          Editar
                        </button>

                        <button
                          onClick={() => handleDelete(book)}
                          style={styles.dangerButton}
                        >
                          Eliminar
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <button onClick={loadBooks} style={styles.secondaryButton}>
          Atualizar lista
        </button>
      </main>

      {showForm && (
        <div style={styles.overlay}>
          <form onSubmit={handleSubmit} style={styles.modal}>
            <h2>{editingId !== null ? 'Editar livro' : 'Adicionar livro'}</h2>

            <label style={styles.label} htmlFor="bookName">
              Título
            </label>
            <input
              id="bookName"
              required
              maxLength={120}
              value={form.name}
              onChange={(event) =>
                setForm({ ...form, name: event.target.value })
              }
              style={styles.input}
            />

            <label style={styles.label} htmlFor="bookAuthor">
              Autor
            </label>
            <input
              id="bookAuthor"
              required
              maxLength={120}
              value={form.author}
              onChange={(event) =>
                setForm({ ...form, author: event.target.value })
              }
              style={styles.input}
            />

            <label style={styles.label} htmlFor="bookStatus">
              Estado
            </label>
            <select
              id="bookStatus"
              value={form.status}
              onChange={(event) =>
                setForm({ ...form, status: event.target.value })
              }
              style={styles.input}
            >
              <option value="disponivel">Disponível</option>
              <option value="emprestado">Emprestado</option>
              <option value="danificado">Danificado</option>
            </select>

            <div style={styles.actions}>
              <button type="submit" style={styles.primaryButton}>
                Guardar
              </button>

              <button
                type="button"
                onClick={closeForm}
                style={styles.secondaryButton}
              >
                Cancelar
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

const styles = {
  app: {
    minHeight: '100vh',
    background: '#f5f6fa',
    color: '#202432',
    fontFamily: 'Arial, sans-serif'
  },
  loginPage: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    background: '#f5f6fa',
    fontFamily: 'Arial, sans-serif'
  },
  loginCard: {
    width: '100%',
    maxWidth: 400,
    padding: 32,
    background: '#fff',
    borderRadius: 12,
    boxShadow: '0 4px 20px rgba(0,0,0,0.08)'
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 20,
    padding: '20px 5%',
    background: '#fff',
    borderBottom: '1px solid #e5e7eb'
  },
  main: {
    maxWidth: 1100,
    margin: '30px auto',
    padding: '0 20px'
  },
  heading: {
    margin: 0,
    fontSize: 28
  },
  subtitle: {
    color: '#687080',
    marginTop: 6
  },
  toolbar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 16,
    marginBottom: 24
  },
  filters: {
    display: 'grid',
    gridTemplateColumns: '2fr 1fr',
    gap: 12,
    marginBottom: 20
  },
  input: {
    boxSizing: 'border-box',
    width: '100%',
    padding: '12px 14px',
    border: '1px solid #d5d9e2',
    borderRadius: 7,
    fontSize: 15,
    background: '#fff',
    marginBottom: 14
  },
  label: {
    display: 'block',
    fontWeight: 600,
    marginBottom: 7,
    marginTop: 12
  },
  primaryButton: {
    border: 0,
    borderRadius: 7,
    padding: '12px 18px',
    background: '#2457c5',
    color: '#fff',
    cursor: 'pointer',
    fontWeight: 600
  },
  secondaryButton: {
    border: '1px solid #cbd1dc',
    borderRadius: 7,
    padding: '10px 14px',
    background: '#fff',
    color: '#303747',
    cursor: 'pointer'
  },
  dangerButton: {
    border: 0,
    borderRadius: 7,
    padding: '10px 14px',
    background: '#b42318',
    color: '#fff',
    cursor: 'pointer'
  },
  tableWrapper: {
    overflowX: 'auto',
    background: '#fff',
    borderRadius: 9,
    marginBottom: 20
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    textAlign: 'left'
  },
  th: {
    padding: 14,
    background: '#edf0f5',
    borderBottom: '1px solid #dfe3eb'
  },
  td: {
    padding: 14,
    borderBottom: '1px solid #e8ebf0'
  },
  actions: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12
  },
  message: {
    padding: 24,
    textAlign: 'center',
    color: '#687080'
  },
  error: {
    padding: 12,
    borderRadius: 7,
    background: '#fde8e7',
    color: '#a11b14'
  },
  success: {
    padding: 12,
    borderRadius: 7,
    background: '#e5f6eb',
    color: '#176b38'
  },
  overlay: {
    position: 'fixed',
    inset: 0,
    zIndex: 10,
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    background: 'rgba(0,0,0,0.45)'
  },
  modal: {
    boxSizing: 'border-box',
    width: '100%',
    maxWidth: 480,
    padding: 28,
    borderRadius: 12,
    background: '#fff',
    boxShadow: '0 8px 30px rgba(0,0,0,0.15)'
  }
};
