
const { buildSchema, graphql } = require("graphql");

const allowedBookStatus = [
    "disponivel",
    "emprestado",
    "danificado"
];

const schema = buildSchema(`
    type Book {
        id: Int!
        name: String!
        author: String!
        status: String!
        createdAt: String!
    }

    type Query {
        books(limit: Int = 50): [Book!]!
        book(id: Int!): Book
    }

    type Mutation {
        createBook(
            name: String!
            author: String!
            status: String!
        ): Book!
    }
`);

function formatBook(book) {
    return {
        id: book.id,
        name: book.name,
        author: book.author.name,
        status: book.status,
        createdAt: book.createdAt.toISOString()
    };
}

function createRoot(prisma) {
    return {
        books: async ({ limit = 50 }) => {
            if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
                throw new Error("O limite deve estar entre 1 e 100.");
            }

            const books = await prisma.book.findMany({
                take: limit,
                orderBy: { id: "desc" },
                include: { author: true }
            });

            return books.map(formatBook);
        },

        book: async ({ id }) => {
            if (!Number.isSafeInteger(id) || id <= 0) {
                throw new Error("O ID deve ser um inteiro positivo.");
            }

            const book = await prisma.book.findUnique({
                where: { id },
                include: { author: true }
            });

            if (!book) {
                throw new Error("Livro não encontrado.");
            }

            return formatBook(book);
        },

        createBook: async ({ name, author, status }) => {
            if (
                typeof name !== "string" ||
                !name.trim() ||
                name.trim().length > 120
            ) {
                throw new Error("Nome do livro inválido.");
            }

            if (
                typeof author !== "string" ||
                !author.trim() ||
                author.trim().length > 120
            ) {
                throw new Error("Nome do autor inválido.");
            }

            if (!allowedBookStatus.includes(status)) {
                throw new Error("Estado do livro inválido.");
            }

            const bookName = name.trim();
            const authorName = author.trim();

            try {
                const book = await prisma.$transaction(async (tx) => {
                    const foundAuthor = await tx.author.upsert({
                        where: {
                            nameNormalized: authorName.toLowerCase()
                        },
                        update: {},
                        create: {
                            name: authorName,
                            nameNormalized: authorName.toLowerCase()
                        }
                    });

                    return tx.book.create({
                        data: {
                            name: bookName,
                            nameNormalized: bookName.toLowerCase(),
                            status,
                            authorId: foundAuthor.id
                        },
                        include: { author: true }
                    });
                });

                return formatBook(book);
            } catch (error) {
                if (error.code === "P2002") {
                    throw new Error("Já existe um livro com este nome.");
                }

                throw error;
            }
        }
    };
}

module.exports = { schema, createRoot, graphql };
