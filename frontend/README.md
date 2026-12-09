# TP4 — Frontend da Biblioteca

Frontend React + Vite para a API REST de Gestão de Biblioteca do TP1.

## Tecnologias

- React 18
- Vite 6
- JavaScript (ES modules)
- Fetch API
- CSS responsivo

## Integração com o backend existente

O frontend consome exclusivamente os endpoints REST já implementados no TP1:

| Recurso | Método | Endpoint |
|---|---|---|
| Items | GET | `/api/items` |
| Items | GET | `/api/items/:id` |
| Items | POST | `/api/items` |
| Items | PUT | `/api/items/:id` |
| Items | DELETE | `/api/items/:id` |
| Books | GET | `/api/books` |
| Books | GET | `/api/books/:id` |
| Books | POST | `/api/books` |
| Books | PUT | `/api/books/:id` |
| Books | DELETE | `/api/books/:id` |

A pesquisa de Items utiliza o parâmetro `name` suportado pela API. A pesquisa de Books é feita no frontend porque o endpoint GET `/api/books` do TP1 não implementa parâmetros de pesquisa. O filtro por estado também é aplicado aos dados recebidos da API.

## Requisitos

- Node.js (versão LTS recomendada)
- npm
- PostgreSQL em execução e configurado para o backend do TP1

## Instalação e execução

1. Iniciar o PostgreSQL e confirmar a configuração `DATABASE_URL` no ficheiro `backend/.env` (não partilhar nem versionar este ficheiro).
2. No terminal, entrar na pasta `backend` e executar:

   ```bash
   npm install
   npx prisma migrate deploy
   npx prisma generate
   node server.js
   ```

3. Abrir outro terminal e entrar na pasta `frontend`.
4. Instalar as dependências:

   ```bash
   npm install
   ```

5. Criar o ficheiro `.env` a partir do exemplo:

   ```bash
   cp .env.example .env
   ```

6. Arrancar o frontend:

   ```bash
   npm run dev
   ```

7. Abrir o endereço indicado pelo Vite (por omissão `http://localhost:5173`).

O Vite encaminha os pedidos `/api` para `http://localhost:3000`, evitando a necessidade de alterar o backend ou configurar CORS durante o desenvolvimento local.

## Configuração

A variável `VITE_API_URL` define o prefixo da API. Em desenvolvimento local, usar `/api`, conforme `.env.example`. O proxy de desenvolvimento está configurado em `vite.config.js` para encaminhar `/api` para `http://localhost:3000`.

## Estrutura

```text
frontend/
├── .env.example
├── index.html
├── package.json
├── vite.config.js
└── src/
    ├── App.jsx
    ├── main.jsx
    ├── styles.css
    ├── components/
    │   ├── Alert.jsx
    │   ├── Modal.jsx
    │   └── Spinner.jsx
    └── services/
        └── api.js
```

- `App.jsx`: navegação, listagens, filtros, formulários, detalhe e operações CRUD.
- `services/api.js`: centraliza pedidos HTTP, interpreta respostas e erros da API.
- `components/`: componentes reutilizáveis de alerta, modal e carregamento.
- `styles.css`: apresentação adaptável a desktop e dispositivos móveis.

## Funcionalidades implementadas

- Listar Items e Books.
- Consultar os detalhes de um registo.
- Criar, editar e eliminar Items e Books.
- Pesquisa de Items através de `?name=`.
- Pesquisa local de Books por título e autor e filtro local por estado, uma vez que esses filtros não estão implementados no endpoint REST de Books do TP1.
- Validação de campos obrigatórios e estados permitidos.
- Mensagens de carregamento, coleção vazia, sucesso e erro.
- Tratamento de falhas de rede e de respostas HTTP.
- Confirmação antes de eliminar.
- Desativação do botão de submissão durante a gravação.
- Layout responsivo.

## Plano de testes manuais / evidências a recolher

Executar estes testes com PostgreSQL e backend ativos e guardar capturas de ecrã na pasta de entrega:

| Teste | Ação | Resultado esperado |
|---|---|---|
| T01 | Abrir a página Livros | Indicador de carregamento e lista da API |
| T02 | Abrir Items | Lista de items |
| T03 | Pesquisar um item pelo nome | Resultados filtrados pela API |
| T04 | Pesquisar título/autor de livro | Resultados filtrados na interface |
| T05 | Filtrar livros por estado | Apenas livros do estado selecionado |
| T06 | Abrir detalhe de um registo | Dados completos do endpoint individual |
| T07 | Criar livro válido | Livro aparece na coleção |
| T08 | Criar item válido | Item aparece na coleção |
| T09 | Submeter nome vazio | Validação impede o envio |
| T10 | Criar livro com nome duplicado | Mensagem de conflito devolvida pela API |
| T11 | Editar um livro e um item | Lista reflete os dados confirmados pela API |
| T12 | Eliminar um livro e um item | Confirmação e remoção da lista |
| T13 | Consultar ID inexistente | Mensagem de não encontrado |
| T14 | Desligar o backend e atualizar | Mensagem de falha de ligação e opção de repetir |
| T15 | Atualizar o browser após criar | Registo continua persistido na base de dados |
| T16 | Testar desktop e largura móvel | Conteúdo e ações continuam utilizáveis |

Os testes acima são um plano de execução. Só devem ser assinalados como realizados depois de serem executados no ambiente local.

## Limitações conhecidas

- O endpoint `/api/books` não aceita filtros de query; a pesquisa por título/autor e o filtro por estado são efetuados no cliente após a consulta da coleção.
- O endpoint REST existente para Items suporta pesquisa por nome.
- Não foi acrescentada autenticação, de acordo com o âmbito do TP4.
- As capturas de ecrã e os resultados dos testes devem ser recolhidos no ambiente real do estudante.

## Utilização de IA

Foi utilizado ChatGPT como apoio à criação da estrutura inicial do frontend React e à preparação desta documentação.
