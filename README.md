# Projeto — API de Gestão de Biblioteca

**Unidade Curricular:** Laboratório de Desenvolvimento de Software  
**Ano letivo:** 2026/2027  
**Estudante:** Diogo Costa  
**Tecnologias:** Node.js, React, PostgreSQL, Prisma ORM, REST, GraphQL e JWT

---

## 1. Introdução

O objetivo deste projeto é desenvolver uma aplicação de gestão de biblioteca que permita consultar, criar, atualizar e eliminar registos através de uma API REST e de uma interface GraphQL.

A aplicação utiliza PostgreSQL como sistema de gestão de base de dados e Prisma ORM para comunicar com a base de dados.

Adicionalmente, foi desenvolvida uma interface frontend com React, permitindo interagir com as funcionalidades da biblioteca através de uma interface gráfica.

No âmbito do TP5, o projeto foi complementado com mecanismos de autenticação e autorização, controlo de acessos por funções e medidas de proteção contra vulnerabilidades de segurança.

As interfaces REST e GraphQL utilizam os dados armazenados na mesma base de dados PostgreSQL, garantindo a consistência das operações.

## 2. Tecnologias utilizadas

As principais tecnologias utilizadas no projeto são:

| Tecnologia | Finalidade |
|---|---|
| Node.js | Ambiente de execução JavaScript |
| React | Desenvolvimento da interface frontend |
| Vite | Ferramenta de desenvolvimento e compilação do frontend |
| PostgreSQL | Sistema de gestão de base de dados |
| Prisma ORM | Comunicação entre a aplicação e a base de dados |
| GraphQL | Interface alternativa de consulta e criação de livros |
| REST | Interface para operações CRUD |
| bcrypt | Hash e verificação de passwords |
| JSON Web Token (JWT) | Autenticação dos utilizadores |
| Postman | Testes dos endpoints HTTP |

## 3. Estrutura da implementação

O projeto está organizado da seguinte forma:

| Componente | Responsabilidade |
|---|---|
| `backend/server.js` | Servidor HTTP e gestão dos pedidos REST e GraphQL |
| `backend/auth.js` | Funções de autenticação, criação e validação de tokens |
| `backend/graphql.js` | Definição do schema e operações GraphQL |
| `backend/prismaClient.js` | Inicialização e exportação do cliente Prisma |
| `backend/prisma/schema.prisma` | Definição dos modelos e relações da base de dados |
| `backend/prisma/migrations/` | Histórico das migrações da base de dados |
| `frontend/src/App.jsx` | Interface principal da aplicação |
| `frontend/src/services/api.js` | Comunicação entre o frontend e a API |
| `.gitignore` | Definição dos ficheiros excluídos do controlo de versões |

### 3.1. Modelo de dados

A aplicação utiliza os seguintes modelos principais:

**Item**

Representa os itens da aplicação e possui:
- `id`: identificador único.
- `name`: nome do item.
- `userId`: identificador do utilizador proprietário do item.

**Author**

Representa os autores dos livros e possui:
- `id`: identificador único.
- `name`: nome do autor.
- `nameNormalized`: nome normalizado para impedir duplicados.
- `createdAt`: data de criação.
- Relação com os livros associados.

**Book**

Representa os livros da biblioteca e possui:
- `id`: identificador único.
- `name`: nome do livro.
- `nameNormalized`: nome normalizado para impedir duplicados.
- `status`: estado do livro.
- `createdAt`: data de criação.
- `authorId`: identificador do autor associado.
- `author`: relação com o modelo Author.

**User**

Representa os utilizadores registados na aplicação e possui:
- `id`: identificador único.
- `email`: endereço de email.
- `emailNormalized`: email normalizado e único.
- `passwordHash`: hash da password.
- `role`: função do utilizador (`USER` ou `ADMIN`).
- `createdAt`: data de criação.
- Relação com os itens associados.

A relação entre Author e Book é de um para muitos (1:N), permitindo que um autor esteja associado a vários livros.

A relação entre User e Item permite associar cada item ao respetivo proprietário.

### 3.2. Integridade dos dados

Foram implementadas restrições para garantir a integridade da informação:

- Identificadores únicos e gerados automaticamente.
- Nomes de livros sem duplicados.
- Nomes de autores normalizados para evitar registos duplicados.
- Emails normalizados e únicos.
- Passwords armazenadas através de hash.
- Relação entre livros e autores através de uma chave estrangeira.
- Relação entre utilizadores e itens através de uma chave estrangeira.
- Restrição de eliminação de registos relacionados.

A normalização dos nomes e dos emails permite detetar duplicados mesmo quando existem diferenças entre maiúsculas, minúsculas ou espaços exteriores.

## 4. Instalação e execução

### 4.1. Requisitos

Para executar o projeto são necessários:

- Node.js.
- npm.
- PostgreSQL.
- Postman ou outra ferramenta para realizar pedidos HTTP.

### 4.2. Instalação das dependências

Na pasta `backend`, executar:

```bash
npm install
```

Na pasta `frontend`, executar:

```bash
npm install
```

### 4.3. Configuração da base de dados

É necessário criar uma base de dados PostgreSQL com o nome:

```text
biblioteca
```

Na pasta `backend`, criar um ficheiro `.env` com as variáveis de ambiente necessárias:

```env
DATABASE_URL="postgresql://UTILIZADOR:PASSWORD@localhost:5432/biblioteca?schema=public"
JWT_SECRET="CHAVE_ALEATORIA_COM_PELO_MENOS_32_CARACTERES"
```

Substituir `UTILIZADOR` e `PASSWORD` pelas credenciais configuradas no PostgreSQL.

A variável `JWT_SECRET` deve conter uma chave aleatória forte, com pelo menos 32 caracteres.

O ficheiro `.env` contém informação sensível e não deve ser enviado para o repositório GitHub.

### 4.4. Aplicação das migrações

Para aplicar as migrações existentes à base de dados, executar na pasta `backend`:

```bash
npx prisma migrate deploy
```

Para gerar o cliente Prisma:

```bash
npx prisma generate
```

### 4.5. Executar o servidor

Na pasta `backend`, executar:

```bash
node server.js
```

O servidor ficará disponível em:

```text
http://localhost:3000
```

### 4.6. Executar o frontend

Na pasta `frontend`, executar:

```bash
npm run dev
```

A aplicação ficará disponível no endereço indicado pelo Vite, normalmente:

```text
http://localhost:5173
```

## 5. API REST

A API REST permite realizar operações CRUD sobre os recursos da aplicação.

### 5.1. Gestão de Items

| Método | Endpoint | Operação |
|---|---|---|
| GET | `/api/items` | Listar os itens do utilizador autenticado |
| GET | `/api/items/:id` | Consultar um item |
| POST | `/api/items` | Criar um item |
| PUT | `/api/items/:id` | Atualizar um item |
| DELETE | `/api/items/:id` | Eliminar um item |

As operações sobre itens estão protegidas por autenticação e controlo de propriedade. Cada utilizador apenas pode consultar e gerir os seus próprios itens.

### 5.2. Gestão de Books

| Método | Endpoint | Operação |
|---|---|---|
| GET | `/api/books` | Listar os livros |
| GET | `/api/books/:id` | Consultar um livro |
| POST | `/api/books` | Criar um livro |
| PUT | `/api/books/:id` | Atualizar um livro |
| DELETE | `/api/books/:id` | Eliminar um livro |

As operações REST utilizam o Prisma para consultar e modificar os registos armazenados no PostgreSQL.

As operações sobre livros exigem autenticação. Nas respostas relativas aos livros, é também disponibilizada a informação do respetivo autor.

### 5.3. Autenticação e gestão de utilizadores

Foram adicionados endpoints específicos para o registo, login e logout:

| Método | Endpoint | Operação |
|---|---|---|
| POST | `/api/auth/register` | Registar um utilizador |
| POST | `/api/auth/login` | Autenticar um utilizador |
| POST | `/api/auth/logout` | Terminar a sessão no frontend |

Durante o registo, o email é normalizado e a password é convertida num hash através da biblioteca bcrypt.

A função do utilizador é atribuída pelo servidor, sendo definida como `USER` por defeito. O cliente não pode atribuir a si próprio permissões administrativas.

No login, as credenciais são verificadas e, caso sejam válidas, é emitido um token JWT.

### 5.4. Gestão administrativa

Existe um endpoint reservado aos utilizadores com permissões administrativas:

| Método | Endpoint | Operação |
|---|---|---|
| GET | `/api/admin/users` | Consultar os utilizadores registados |

Esta operação exige um token válido e a função `ADMIN`.

Os utilizadores com a função `USER` não têm autorização para aceder a esta funcionalidade.

## 6. API GraphQL

Para além da API REST, a aplicação disponibiliza um endpoint GraphQL:

```text
POST http://localhost:3000/graphql
```

Os pedidos devem ser enviados em formato JSON, utilizando o campo `query`.

A interface GraphQL permite consultar e criar livros através de operações definidas no schema.

### 6.1. Consultar todos os livros

Exemplo de pedido:

```json
{
  "query": "{ books { id name author status createdAt } }"
}
```

### 6.2. Selecionar apenas determinados campos

```json
{
  "query": "{ books { id name } }"
}
```

Neste caso, o servidor devolve apenas o identificador e o nome de cada livro.

### 6.3. Consultar um livro através do ID

```json
{
  "query": "{ book(id: 1) { id name author status createdAt } }"
}
```

### 6.4. Criar um livro

```json
{
  "query": "mutation { createBook(name: \"Os Lusíadas\", author: \"Luís de Camões\", status: \"disponivel\") { id name author status createdAt } }"
}
```

O servidor valida os dados recebidos e, caso sejam válidos, cria o livro na base de dados PostgreSQL.

A criação do autor é assegurada através do Prisma, reutilizando um autor existente quando o nome normalizado corresponde a um registo já existente.

O endpoint GraphQL também está sujeito a autenticação.

## 7. Validação e tratamento de erros

Foram implementadas várias validações para garantir a integridade dos dados e impedir a utilização de valores indevidos.

Entre as principais validações encontram-se:

- Campos obrigatórios não podem estar vazios.
- Os identificadores têm de ser inteiros positivos.
- Os livros têm de utilizar um dos estados permitidos.
- Não são permitidos nomes de livros duplicados.
- Os livros têm de estar associados a um autor válido.
- Os emails são normalizados antes de serem utilizados.
- As passwords são verificadas através de bcrypt.
- Os campos enviados pelo cliente são validados individualmente.
- Os identificadores de propriedade e as funções dos utilizadores são definidos ou verificados no servidor.
- Os pedidos têm um limite máximo de tamanho de 1 MB.

Também são tratados erros provenientes do Prisma, incluindo:

- `P2002`: violação de uma restrição de unicidade.
- `P2025`: registo que não foi encontrado.

### 7.1. Códigos HTTP

A API utiliza códigos HTTP para identificar os resultados dos pedidos:

| Código | Significado |
|---|---|
| 200 | Pedido realizado com sucesso |
| 201 | Recurso criado |
| 204 | Recurso eliminado com sucesso |
| 400 | Dados ou pedido inválidos |
| 401 | Autenticação necessária ou token inválido |
| 403 | Utilizador sem permissões suficientes |
| 404 | Recurso não encontrado ou não acessível |
| 409 | Conflito por duplicação |
| 413 | Pedido demasiado grande |
| 429 | Limite de pedidos excedido |
| 500 | Erro interno do servidor |

## 8. Segurança da aplicação — TP5

No âmbito do TP5, foram implementados mecanismos para proteger a aplicação contra acessos não autorizados, manipulação de dados e outras vulnerabilidades.

### 8.1. Hash de passwords

As passwords dos utilizadores não são armazenadas em texto simples.

É utilizada a biblioteca bcrypt para gerar e verificar hashes de passwords, com um fator de custo configurado na aplicação.

Desta forma, mesmo que a base de dados seja exposta, as passwords originais não ficam diretamente disponíveis.

### 8.2. Autenticação através de JWT

Após um login válido, o servidor gera um token JSON Web Token (JWT).

O token contém informação mínima sobre a identidade e a função do utilizador, sendo assinado com uma chave secreta configurada através da variável de ambiente `JWT_SECRET`.

O token:
- Utiliza o algoritmo HS256.
- Tem validade limitada a uma hora.
- É enviado pelo frontend através do cabeçalho `Authorization: Bearer`.
- É validado pelo servidor antes de permitir o acesso às operações protegidas.

Tokens inválidos ou expirados resultam numa resposta HTTP 401.

### 8.3. Controlo de acessos — RBAC

Foi implementado um sistema de controlo de acessos baseado em funções (*Role-Based Access Control*).

Existem duas funções:

| Função | Permissões |
|---|---|
| USER | Acesso às funcionalidades permitidas a utilizadores autenticados e aos seus próprios itens |
| ADMIN | Acesso às funcionalidades administrativas |

A função é atribuída e controlada pelo servidor. O cliente não pode alterar o seu papel através dos dados enviados nos pedidos.

A rota `/api/admin/users` permite demonstrar esta separação de permissões.

### 8.4. Proteção contra IDOR

A vulnerabilidade IDOR (*Insecure Direct Object Reference*) ocorre quando uma aplicação permite aceder a recursos através de identificadores sem verificar se pertencem ao utilizador autenticado.

Neste projeto, as operações sobre itens verificam a propriedade através do identificador obtido a partir do token JWT.

As consultas e alterações incluem o identificador do utilizador autenticado nas condições de acesso.

**Teste realizado:**

1. Foram criados dois utilizadores diferentes.
2. Um dos utilizadores criou um item.
3. O segundo utilizador tentou consultar esse item através do respetivo ID.
4. A API devolveu HTTP 404, impedindo o acesso ao recurso.

**Correção implementada:** utilização do identificador do utilizador autenticado nas operações de consulta, atualização e eliminação.

### 8.5. Proteção contra Mass Assignment

A vulnerabilidade Mass Assignment ocorre quando a aplicação aceita diretamente todos os campos enviados pelo cliente, permitindo modificar propriedades que deveriam ser controladas exclusivamente pelo servidor.

Neste projeto, os dados recebidos são validados e apenas os campos expressamente permitidos são utilizados nas operações de criação e atualização.

O servidor define o `userId` com base no utilizador autenticado e não permite que o cliente atribua a função `ADMIN` através do pedido de registo.

**Teste realizado:**

Foi enviado um pedido de criação de item com os campos manipulados:

```json
{
  "name": "Item de teste TP5",
  "userId": 999,
  "role": "ADMIN"
}
```

A API ignorou os valores indevidos e associou o item ao utilizador autenticado.

**Correção implementada:** utilização de allowlists de campos e atribuição dos dados sensíveis exclusivamente no servidor.

### 8.6. Proteção contra pedidos excessivos

Foram implementados limites para reduzir o risco de abuso da API.

Entre as medidas aplicadas encontram-se:

- Limite máximo de 1 MB para o corpo dos pedidos.
- Rate limiting nas operações de registo e login.
- Limite de tentativas de autenticação por endereço IP.
- Resposta HTTP 429 quando o limite é excedido.

### 8.7. Configuração de CORS e cabeçalhos de segurança

O servidor utiliza uma lista de origens permitidas para controlar quais as aplicações frontend que podem comunicar com a API.

Foram também configurados cabeçalhos HTTP de segurança, incluindo:

- `X-Content-Type-Options`
- `X-Frame-Options`
- `Referrer-Policy`
- `Cache-Control`

Estas medidas ajudam a reduzir a exposição da aplicação a determinados ataques e a proteger a informação transmitida.

### 8.8. Proteção de informação sensível

As chaves secretas e as credenciais da base de dados são configuradas através de variáveis de ambiente.

O ficheiro `.env` está excluído do controlo de versões através do `.gitignore`.

As respostas de erro não devem expor informação interna, como passwords, tokens, consultas SQL ou detalhes técnicos da base de dados.

## 9. Frontend e integração com a API

A aplicação frontend foi desenvolvida com React e permite interagir com a API através de uma interface gráfica.

Entre as funcionalidades disponibilizadas encontram-se:

- Formulário de login.
- Autenticação de utilizadores.
- Consulta e listagem de livros.
- Pesquisa e filtragem de livros.
- Criação de livros.
- Atualização de livros.
- Eliminação de livros.
- Logout.

O serviço de comunicação com a API gere o envio do token JWT através do cabeçalho `Authorization`.

Quando ocorre uma resposta HTTP 401, a sessão local é terminada e o utilizador é encaminhado novamente para o ecrã de autenticação.

## 10. Testes e evidências

Foram realizados testes através de pedidos HTTP, PowerShell e da interface frontend para verificar o funcionamento da aplicação e os mecanismos de segurança.

Os principais cenários testados incluem:

| Teste | Descrição | Resultado |
|---|---|---|
| 1 | Registo de um utilizador | Sucesso |
| 2 | Login com credenciais válidas | Sucesso |
| 3 | Pedido protegido sem token | HTTP 401 |
| 4 | Acesso de USER à rota administrativa | HTTP 403 |
| 5 | Acesso de ADMIN à rota administrativa | HTTP 200 |
| 6 | Consulta de item pertencente a outro utilizador | HTTP 404 |
| 7 | Tentativa de manipulação de `userId` e `role` | Valores indevidos ignorados |
| 8 | Pedido com corpo superior a 1 MB | HTTP 413 |
| 9 | Excesso de tentativas de autenticação | HTTP 429 |
| 10 | Operações CRUD de livros sem autenticação | Acesso recusado |
| 11 | Operações CRUD de livros com autenticação | Sucesso |
| 12 | Compilação do frontend | Sucesso |

Foi também confirmada a aplicação das migrações através do Prisma e o funcionamento da interface frontend.

## 11. Persistência e integração com PostgreSQL

A aplicação utiliza PostgreSQL para armazenar os dados de forma persistente.

Através do Prisma ORM, as operações de consulta, criação, atualização e eliminação são executadas diretamente na base de dados.

A utilização de migrações permite controlar as alterações efetuadas à estrutura da base de dados e reproduzi-las noutros ambientes.

No TP5, o modelo de dados foi atualizado para incluir os utilizadores, as respetivas funções e a relação entre utilizadores e itens.

A persistência dos dados garante que os registos continuam disponíveis mesmo depois de o servidor ser reiniciado.

## 12. Utilização de Inteligência Artificial

Foi utilizada a ferramenta ChatGPT como apoio à compreensão do projeto.
A sua utilização teve como finalidade esclarecer conceitos relacionados com PostgreSQL, Prisma ORM, GraphQL, REST, autenticação, autorização e segurança de aplicações, bem como auxiliar na preparação da documentação e na análise de testes.

## 13. Conclusão

Com este projeto foi desenvolvida uma aplicação de gestão de biblioteca que utiliza Node.js, React, PostgreSQL e Prisma ORM para gerir e armazenar informação de forma persistente.

A aplicação disponibiliza operações CRUD através de REST e integra também GraphQL como interface alternativa para consultar e criar livros.

No âmbito do TP5, foram acrescentados mecanismos de autenticação através de JWT, armazenamento seguro de passwords com bcrypt, controlo de acessos baseado em funções e proteção dos recursos associados aos utilizadores.

Foram também analisadas e corrigidas vulnerabilidades como IDOR e Mass Assignment, tendo sido realizados testes para verificar o comportamento da aplicação perante tentativas de acesso e manipulação não autorizadas.

Conclui-se que o projeto permitiu aprofundar conhecimentos sobre desenvolvimento full-stack, bases de dados relacionais, APIs, autenticação, autorização e implementação de medidas de segurança em aplicações web.