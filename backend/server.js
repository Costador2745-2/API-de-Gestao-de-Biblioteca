const http = require("http");
const { schema, createRoot, graphql } = require("./graphql");
const prisma = require("./prismaClient");
const {
    hashPassword,
    verifyPassword,
    createToken,
    authenticate,
    requireAdmin
} = require("./auth");

const PORT = 3000;

const allowedBookStatus = [
    "disponivel",
    "emprestado",
    "danificado"
];

const MAX_BODY_SIZE = 1024 * 1024; // 1 MB

const allowedOrigins = new Set([
    "http://localhost:5173",
    "http://127.0.0.1:5173"
]);

// Limites simples por endereço IP
const rateLimits = new Map();

function rateLimit(req, res, limit, windowMs) {
    const ip = req.socket.remoteAddress || "unknown";
    const now = Date.now();

    let entry = rateLimits.get(ip);

    if (!entry || now > entry.resetAt) {
        entry = {
            count: 0,
            resetAt: now + windowMs
        };
    }

    entry.count++;
    rateLimits.set(ip, entry);

    if (entry.count > limit) {
        res.statusCode = 429;
        res.end(JSON.stringify({
            error: "Demasiados pedidos. Tenta novamente mais tarde."
        }));
        return false;
    }

    return true;
}

function readRequestBody(req) {
    return new Promise((resolve, reject) => {
        let body = "";
        let bodySize = 0;
        let rejected = false;

        req.on("data", chunk => {
            if (rejected) return;

            bodySize += chunk.length;

            if (bodySize > MAX_BODY_SIZE) {
                rejected = true;
                reject(Object.assign(
                    new Error("Pedido demasiado grande."),
                    { statusCode: 413 }
                ));
                return;
            }

            body += chunk;
        });

        req.on("end", () => {
            if (!rejected) resolve(body);
        });

        req.on("error", error => {
            if (!rejected) reject(error);
        });
    });
}

const server = http.createServer(async (req, res) => {
    res.setHeader("Content-Type", "application/json; charset=utf-8");

    // Headers de segurança
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("Cache-Control", "no-store");

    // CORS
    const origin = req.headers.origin;

    if (origin && allowedOrigins.has(origin)) {
        res.setHeader("Access-Control-Allow-Origin", origin);
        res.setHeader("Vary", "Origin");
        res.setHeader(
            "Access-Control-Allow-Headers",
            "Content-Type, Authorization"
        );
        res.setHeader(
            "Access-Control-Allow-Methods",
            "GET, POST, PUT, DELETE, OPTIONS"
        );
    } else if (origin) {
        res.statusCode = 403;
        res.end(JSON.stringify({
            error: "Origem não autorizada."
        }));
        return;
    }

    if (req.method === "OPTIONS") {
        res.statusCode = 204;
        res.end();
        return;
    }

    // Rate limiting para autenticação
    if (
        req.url === "/api/auth/login" ||
        req.url === "/api/auth/register"
    ) {
        if (!rateLimit(req, res, 10, 15 * 60 * 1000)) {
            return;
        }
    }

    // POST /api/auth/register
    if (req.method === "POST" && req.url === "/api/auth/register") {
        try {
            const body = await readRequestBody(req);
            const data = JSON.parse(body);

            if (
                !data ||
                typeof data.email !== "string" ||
                typeof data.password !== "string" ||
                !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim()) ||
                data.password.length < 8 ||
                data.password.length > 72
            ) {
                res.statusCode = 400;
                res.end(JSON.stringify({
                    error: "Email ou password inválidos."
                }));
                return;
            }

            const email = data.email.trim().toLowerCase();

            const existingUser = await prisma.user.findUnique({
                where: { emailNormalized: email }
            });

            if (existingUser) {
                res.statusCode = 409;
                res.end(JSON.stringify({
                    error: "Não foi possível criar a conta com esses dados."
                }));
                return;
            }

            const passwordHash = await hashPassword(data.password);

            const user = await prisma.user.create({
                data: {
                    email: data.email.trim(),
                    emailNormalized: email,
                    passwordHash,
                    role: "USER"
                },
                select: {
                    id: true,
                    email: true,
                    role: true
                }
            });

            const token = createToken(user);

            res.statusCode = 201;
            res.end(JSON.stringify({ user, token }));
        } catch (error) {
            if (error.code === "P2002") {
                res.statusCode = 409;
                res.end(JSON.stringify({
                    error: "Não foi possível criar a conta com esses dados."
                }));
                return;
            }

            const status = error.statusCode ||
                (error instanceof SyntaxError ? 400 : 500);

            res.statusCode = status;
            res.end(JSON.stringify({
                error: status === 413
                    ? "Pedido demasiado grande."
                    : status === 400
                        ? "Pedido inválido."
                        : "Erro interno do servidor."
            }));
        }

        return;
    }
    // POST /api/auth/login
    if (req.method === "POST" && req.url === "/api/auth/login") {
    try {
        const body = await readRequestBody(req);
        const data = JSON.parse(body);

        if (
            !data ||
            typeof data.email !== "string" ||
            typeof data.password !== "string"
        ) {
            res.statusCode = 400;
            res.end(JSON.stringify({
                error: "Credenciais inválidas."
            }));
            return;
        }

        const email = data.email.trim().toLowerCase();

        const user = await prisma.user.findUnique({
            where: { emailNormalized: email }
        });

        if (
            !user ||
            !(await verifyPassword(data.password, user.passwordHash))
        ) {
            res.statusCode = 401;
            res.end(JSON.stringify({
                error: "Email ou password incorretos."
            }));
            return;
        }

        const token = createToken(user);

        res.statusCode = 200;
        res.end(JSON.stringify({
            user: {
                id: user.id,
                email: user.email,
                role: user.role
            },
            token
        }));

    } catch (error) {
        const status = error.statusCode || (
            error instanceof SyntaxError ? 400 : 500
        );

        if (status === 500) {
            console.error("Erro interno no login.");
        }

        res.statusCode = status;
        res.end(JSON.stringify({
            error: status === 413
                ? "Pedido demasiado grande."
                : status === 400
                    ? "Pedido inválido."
                    : "Erro interno do servidor."
        }));
    }

    return;
}
    // POST /api/auth/logout
    if (req.method === "POST" && req.url === "/api/auth/logout") {
        res.statusCode = 200;
        res.end(JSON.stringify({
            message: "Logout efetuado. Elimina o token no cliente."
        }));
        return;
    }


    // POST /graphql
if (req.method === "POST" && req.url === "/graphql") {
    const user = authenticate(req, res);
    if (!user) return;

    try {
        const body = await readRequestBody(req);
        const data = JSON.parse(body);

        if (
            !data ||
            typeof data.query !== "string" ||
            !data.query.trim()
        ) {
            res.statusCode = 400;
            res.end(JSON.stringify({
                errors: [{ message: "Pedido inválido ou query em falta." }]
            }));
            return;
        }

        const result = await graphql({
            schema,
            source: data.query,
            rootValue: createRoot(prisma),
            variableValues: data.variables
        });

        // Não devolver detalhes internos dos erros GraphQL.
        if (result.errors) {
            console.error("Erro ao executar operação GraphQL.");

            res.statusCode = 400;
            res.end(JSON.stringify({
                errors: [{ message: "Não foi possível executar a operação GraphQL." }]
            }));
            return;
        }

        res.statusCode = 200;
        res.end(JSON.stringify(result));

    } catch (error) {
        const status = error.statusCode || (
            error instanceof SyntaxError ? 400 : 500
        );

        if (status === 500) {
            console.error("Erro interno no GraphQL.");
        }

        res.statusCode = status;
        res.end(JSON.stringify({
            errors: [{
                message: status === 413
                    ? "Pedido demasiado grande."
                    : status === 400
                        ? "Pedido inválido."
                        : "Erro interno do servidor."
            }]
        }));
    }

    return;
}

    // GET /api/admin/users - exclusivo para administradores
    if (req.method === "GET" && req.url === "/api/admin/users") {
        const user = requireAdmin(req, res);
        if (!user) return;

        try {
            const users = await prisma.user.findMany({
                select: {
                    id: true,
                    email: true,
                    role: true
                }
            });

            res.statusCode = 200;
            res.end(JSON.stringify(users));
        } catch {
            res.statusCode = 500;
            res.end(JSON.stringify({
                error: "Erro interno do servidor."
            }));
        }

        return;
    }

    // GET /api/items
    if (req.method === "GET" && (req.url === "/api/items" || req.url.startsWith("/api/items?"))) {
        const user = authenticate(req, res);
        if (!user) return;

        const url = new URL(req.url, `http://${req.headers.host}`);

        if (url.pathname !== "/api/items") return;

        const name = url.searchParams.get("name");
        const where = {
            userId: user.id
        };

        if (name && name.trim() !== "") {
            where.name = {
                contains: name.trim(),
                mode: "insensitive"
            };
        }

        try {
            const items = await prisma.item.findMany({
                where,
                select: {
                    id: true,
                    name: true,
                    userId: true
                }
            });

            res.statusCode = 200;
            res.end(JSON.stringify(items));
        } catch {
            res.statusCode = 500;
            res.end(JSON.stringify({
                error: "Não foi possível consultar os itens."
            }));
        }

        return;
    }

    // GET /api/items/:id
    if (req.method === "GET" && req.url.startsWith("/api/items/")) {
        const user = authenticate(req, res);
        if (!user) return;

        const idText = req.url.split("/")[3];

        if (!/^[1-9]\d*$/.test(idText)) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: "ID inválido." }));
            return;
        }

        try {
            const item = await prisma.item.findFirst({
                where: {
                    id: Number(idText),
                    userId: user.id
                },
                select: {
                    id: true,
                    name: true,
                    userId: true
                }
            });

            if (!item) {
                res.statusCode = 404;
                res.end(JSON.stringify({ error: "Item não encontrado." }));
                return;
            }
            res.statusCode = 200;
            res.end(JSON.stringify(item));
        } catch {
            res.statusCode = 500;
            res.end(JSON.stringify({ error: "Erro interno." }));
        }

        return;
    }

    // POST /api/items
    if (req.method === "POST" && req.url === "/api/items") {
    const user = authenticate(req, res);
    if (!user) return;

    try {
        const body = await readRequestBody(req);
        const data = JSON.parse(body);

        if (
            !data ||
            typeof data.name !== "string" ||
            data.name.trim() === "" ||
            data.name.trim().length > 200
        ) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: "Nome inválido." }));
            return;
        }

        const item = await prisma.item.create({
            data: {
                name: data.name.trim(),
                userId: user.id
            },
            select: {
                id: true,
                name: true,
                userId: true
            }
        });

        res.statusCode = 201;
        res.setHeader("Location", `/api/items/${item.id}`);
        res.end(JSON.stringify(item));

    } catch (error) {
        const status = error.statusCode || (
            error instanceof SyntaxError ? 400 : 500
        );

        if (status === 500) {
            console.error("Erro interno ao criar item.");
        }

        res.statusCode = status;
        res.end(JSON.stringify({
            error: status === 413
                ? "Pedido demasiado grande."
                : status === 400
                    ? "Pedido inválido."
                    : "Erro interno do servidor."
        }));
    }

    return;
}

    // PUT /api/items/:id
    if (req.method === "PUT" && req.url.startsWith("/api/items/")) {
        const user = authenticate(req, res);
        if (!user) return;

        const idText = req.url.split("/")[3];

        if (!/^[1-9]\d*$/.test(idText)) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: "ID inválido." }));
            return;
        }

        try {
            const body = await readRequestBody(req);
            const data = JSON.parse(body);

            if (
                !data ||
                typeof data.name !== "string" ||
                data.name.trim() === "" ||
                data.name.trim().length > 200
            ) {
                res.statusCode = 400;
                res.end(JSON.stringify({ error: "Nome inválido." }));
                return;
            }

            const result = await prisma.item.updateMany({
                where: {
                    id: Number(idText),
                    userId: user.id
                },
                data: {
                    name: data.name.trim()
                }
            });

            if (result.count === 0) {
                res.statusCode = 404;
                res.end(JSON.stringify({ error: "Item não encontrado." }));
                return;
            }

            const item = await prisma.item.findFirst({
                where: {
                    id: Number(idText),
                    userId: user.id
                },
                select: {
                    id: true,
                    name: true,
                    userId: true
                }
            });

            res.statusCode = 200;
            res.end(JSON.stringify(item));

        } catch (error) {
            const status = error.statusCode || (
                error instanceof SyntaxError ? 400 : 500
            );

            if (status === 500) {
                console.error("Erro interno ao atualizar item.");
            }

            res.statusCode = status;
            res.end(JSON.stringify({
                error: status === 413
                    ? "Pedido demasiado grande."
                    : status === 400
                        ? "Pedido inválido."
                        : "Erro interno do servidor."
            }));
        }

        return;
    }

    // DELETE /api/items/:id
    if (req.method === "DELETE" && req.url.startsWith("/api/items/")) {
        const user = authenticate(req, res);
        if (!user) return;

        const idText = req.url.split("/")[3];

        if (!/^[1-9]\d*$/.test(idText)) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: "ID inválido." }));
            return;
        }

        try {
            const result = await prisma.item.deleteMany({
                where: {
                    id: Number(idText),
                    userId: user.id
                }
            });

            if (result.count === 0) {
                res.statusCode = 404;
                res.end(JSON.stringify({ error: "Item não encontrado." }));
                return;
            }

            res.statusCode = 204;
            res.end();
        } catch {
            res.statusCode = 500;
            res.end(JSON.stringify({ error: "Erro interno." }));
        }

        return;
    }

    // GET /api/books
    if (req.method === "GET" && req.url === "/api/books") {
        const user = authenticate(req, res);
        if (!user) return;
        try {
            const books = await prisma.book.findMany({
                include: {
                    author: true
                }
            });

            const result = books.map(book => ({
                id: book.id,
                name: book.name,
                author: book.author.name,
                status: book.status,
                createdAt: book.createdAt.toISOString()
            }));

            res.statusCode = 200;
            res.end(JSON.stringify(result));

        } catch (error) {
            console.error("Erro ao consultar livros:", error);

            res.statusCode = 500;
            res.end(JSON.stringify({
                status: 500,
                title: "Erro interno",
                detail: "Não foi possível consultar os livros"
            }));
        }

        return;
    }

    // GET /api/books/:id
    if (req.method === "GET" && req.url.startsWith("/api/books/")) {
        const user = authenticate(req, res);
        if (!user) return;
        const idText = req.url.split("/")[3];

        if (!/^[1-9]\d*$/.test(idText)) {
            res.statusCode = 400;
            res.end(JSON.stringify({
                status: 400,
                title: "Pedido inválido",
                detail: "O id deve ser um inteiro positivo"
            }));
            return;
        }

        const id = Number(idText);

        try {
            const book = await prisma.book.findUnique({
                where: { id: id },
                include: {
                    author: true
                }
            });

            if (!book) {
                res.statusCode = 404;
                res.end(JSON.stringify({
                    status: 404,
                    title: "Não encontrado",
                    detail: `Não existe livro com id ${id}`
                }));
                return;
            }

            const result = {
                id: book.id,
                name: book.name,
                author: book.author.name,
                status: book.status,
                createdAt: book.createdAt.toISOString()
            };

            res.statusCode = 200;
            res.end(JSON.stringify(result));

        } catch (error) {
            console.error("Erro ao consultar livro:", error);

            res.statusCode = 500;
            res.end(JSON.stringify({
                status: 500,
                title: "Erro interno",
                detail: "Não foi possível consultar o livro"
            }));
        }

        return;
    }


// POST /api/books
if (req.method === "POST" && req.url === "/api/books") {
    const user = authenticate(req, res);
    if (!user) return;

    let data;

    try {
        const body = await readRequestBody(req);
        data = JSON.parse(body);
    } catch (error) {
        const status = error.statusCode || 400;
        res.statusCode = status;
        res.end(JSON.stringify({
            status,
            title: status === 413 ? "Pedido demasiado grande" : "Pedido inválido",
            detail: status === 413 ? "O tamanho máximo é 1 MB" : "JSON malformado"
        }));
        return;
    }

    if (
        !data ||
        typeof data.name !== "string" ||
        data.name.trim() === "" ||
        data.name.trim().length > 120
    ) {
        res.statusCode = 400;
        res.end(JSON.stringify({
            status: 400,
            title: "Pedido inválido",
            detail: "O campo name é obrigatório e deve ser texto válido"
        }));
        return;
    }

    if (
        typeof data.author !== "string" ||
        data.author.trim() === "" ||
        data.author.trim().length > 120
    ) {
        res.statusCode = 400;
        res.end(JSON.stringify({
            status: 400,
            title: "Pedido inválido",
            detail: "O campo author é obrigatório e deve ser texto válido"
        }));
        return;
    }

    if (
        typeof data.status !== "string" ||
        !allowedBookStatus.includes(data.status)
    ) {
        res.statusCode = 400;
        res.end(JSON.stringify({
            status: 400,
            title: "Pedido inválido",
            detail: "Status inválido"
        }));
        return;
    }

    if (data.id !== undefined || data.createdAt !== undefined) {
        res.statusCode = 400;
        res.end(JSON.stringify({
            status: 400,
            title: "Pedido inválido",
            detail: "Os campos id e createdAt são gerados pelo servidor"
        }));
        return;
    }

    const name = data.name.trim();
    const authorName = data.author.trim();

    const nameNormalized = name.toLowerCase();
    const authorNormalized = authorName.toLowerCase();

    try {
        const book = await prisma.$transaction(async (tx) => {
            const author = await tx.author.upsert({
                where: {
                    nameNormalized: authorNormalized
                },
                update: {},
                create: {
                    name: authorName,
                    nameNormalized: authorNormalized
                }
            });

            return await tx.book.create({
                data: {
                    name,
                    nameNormalized,
                    status: data.status,
                    authorId: author.id
                },
                include: {
                    author: true
                }
            });
        });

        const result = {
            id: book.id,
            name: book.name,
            author: book.author.name,
            status: book.status,
            createdAt: book.createdAt.toISOString()
        };

        res.statusCode = 201;
        res.setHeader("Location", `/api/books/${book.id}`);
        res.end(JSON.stringify(result));

    } catch (error) {
        if (error.code === "P2002") {
            res.statusCode = 409;
            res.end(JSON.stringify({
                status: 409,
                title: "Conflito",
                detail: "Já existe um livro com esse nome"
            }));
            return;
        }

        console.error("Erro interno ao criar livro.");

        res.statusCode = 500;
        res.end(JSON.stringify({
            status: 500,
            title: "Erro interno",
            detail: "Não foi possível criar o livro"
        }));
    }

    return;
}

// PUT /api/books/:id
if (req.method === "PUT" && req.url.startsWith("/api/books/")) {
    const user = authenticate(req, res);
    if (!user) return;

    const idText = req.url.split("/")[3];

    if (!/^[1-9]\d*$/.test(idText)) {
        res.statusCode = 400;
        res.end(JSON.stringify({
            status: 400,
            title: "Pedido inválido",
            detail: "O id deve ser um inteiro positivo"
        }));
        return;
    }

    const id = Number(idText);

    let data;

    try {
        const body = await readRequestBody(req);
        data = JSON.parse(body);
    } catch (error) {
        const status = error.statusCode || 400;
        res.statusCode = status;
        res.end(JSON.stringify({
            status,
            title: status === 413 ? "Pedido demasiado grande" : "Pedido inválido",
            detail: status === 413 ? "O tamanho máximo é 1 MB" : "JSON malformado"
        }));
        return;
    }

    if (
        !data ||
        typeof data.name !== "string" ||
        data.name.trim() === "" ||
        data.name.trim().length > 120
    ) {
        res.statusCode = 400;
        res.end(JSON.stringify({
            status: 400,
            title: "Pedido inválido",
            detail: "O campo name é obrigatório e deve ser texto válido"
        }));
        return;
    }

    if (
        typeof data.author !== "string" ||
        data.author.trim() === "" ||
        data.author.trim().length > 120
    ) {
        res.statusCode = 400;
        res.end(JSON.stringify({
            status: 400,
            title: "Pedido inválido",
            detail: "O campo author é obrigatório e deve ser texto válido"
        }));
        return;
    }

    if (
        typeof data.status !== "string" ||
        !allowedBookStatus.includes(data.status)
    ) {
        res.statusCode = 400;
        res.end(JSON.stringify({
            status: 400,
            title: "Pedido inválido",
            detail: "Status inválido"
        }));
        return;
    }

    if (data.id !== undefined || data.createdAt !== undefined) {
        res.statusCode = 400;
        res.end(JSON.stringify({
            status: 400,
            title: "Pedido inválido",
            detail: "Os campos id e createdAt são gerados pelo servidor"
        }));
        return;
    }

    const name = data.name.trim();
    const authorName = data.author.trim();

    const nameNormalized = name.toLowerCase();
    const authorNormalized = authorName.toLowerCase();

    try {
        const book = await prisma.$transaction(async (tx) => {
            const existingBook = await tx.book.findUnique({
                where: { id }
            });

            if (!existingBook) {
                return null;
            }

            const author = await tx.author.upsert({
                where: {
                    nameNormalized: authorNormalized
                },
                update: {},
                create: {
                    name: authorName,
                    nameNormalized: authorNormalized
                }
            });

            return await tx.book.update({
                where: { id },
                data: {
                    name,
                    nameNormalized,
                    status: data.status,
                    authorId: author.id
                },
                include: {
                    author: true
                }
            });
        });

        if (!book) {
            res.statusCode = 404;
            res.end(JSON.stringify({
                status: 404,
                title: "Não encontrado",
                detail: `Não existe livro com id ${id}`
            }));
            return;
        }

        const result = {
            id: book.id,
            name: book.name,
            author: book.author.name,
            status: book.status,
            createdAt: book.createdAt.toISOString()
        };

        res.statusCode = 200;
        res.end(JSON.stringify(result));

    } catch (error) {
        if (error.code === "P2002") {
            res.statusCode = 409;
            res.end(JSON.stringify({
                status: 409,
                title: "Conflito",
                detail: "Já existe um livro com esse nome"
            }));
            return;
        }

        console.error("Erro interno ao atualizar livro.");

        res.statusCode = 500;
        res.end(JSON.stringify({
            status: 500,
            title: "Erro interno",
            detail: "Não foi possível atualizar o livro"
        }));
    }

    return;
}
// DELETE /api/books/:id
if (req.method === "DELETE" && req.url.startsWith("/api/books/")) {
    const user = authenticate(req, res);
    if (!user) return;
    const idText = req.url.split("/")[3];

    if (!/^[1-9]\d*$/.test(idText)) {
        res.statusCode = 400;
        res.end(JSON.stringify({
            status: 400,
            title: "Pedido inválido",
            detail: "O id deve ser um inteiro positivo"
        }));
        return;
    }

    const id = Number(idText);

    try {
        await prisma.book.delete({
            where: { id }
        });

        res.statusCode = 204;
        res.end();

    } catch (error) {
    if (error.code === "P2025") {
        res.statusCode = 404;
        res.end(JSON.stringify({
            status: 404,
            title: "Não encontrado",
            detail: "Livro não encontrado."
        }));
        return;
    }

    console.error("Erro interno ao eliminar livro.");
    res.statusCode = 500;
    res.end(JSON.stringify({
        status: 500,
        title: "Erro interno",
        detail: "Não foi possível eliminar o livro."
    }));
}

return;
}
});

server.listen(PORT, () => {
    console.log(`Servidor a correr em http://localhost:${PORT}`);
});