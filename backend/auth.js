
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

const SALT_ROUNDS = 12;

function getJwtSecret() {
    const secret = process.env.JWT_SECRET;

    if (!secret || secret.length < 32) {
        throw new Error("JWT_SECRET não configurado ou demasiado curto.");
    }

    return secret;
}

async function hashPassword(password) {
    return bcrypt.hash(password, SALT_ROUNDS);
}

async function verifyPassword(password, passwordHash) {
    return bcrypt.compare(password, passwordHash);
}

function createToken(user) {
    return jwt.sign(
        {
            role: user.role
        },
        getJwtSecret(),
        {
            subject: String(user.id),
            algorithm: "HS256",
            expiresIn: "1h"
        }
    );
}

function authenticate(req, res) {
    const authorization = req.headers.authorization;

    if (!authorization || !authorization.startsWith("Bearer ")) {
        res.statusCode = 401;
        res.end(JSON.stringify({
            error: "Autenticação necessária."
        }));
        return null;
    }

    const token = authorization.slice(7);

    try {
        const payload = jwt.verify(token, getJwtSecret(), {
            algorithms: ["HS256"]
        });

        if (!payload.sub || !payload.role) {
            throw new Error("Token inválido");
        }

        return {
            id: Number(payload.sub),
            role: payload.role
        };
    } catch {
        res.statusCode = 401;
        res.end(JSON.stringify({
            error: "Token inválido ou expirado."
        }));
        return null;
    }
}

function requireAdmin(req, res) {
    const user = authenticate(req, res);

    if (!user) return null;

    if (user.role !== "ADMIN") {
        res.statusCode = 403;
        res.end(JSON.stringify({
            error: "Acesso não autorizado."
        }));
        return null;
    }

    return user;
}

module.exports = {
    hashPassword,
    verifyPassword,
    createToken,
    authenticate,
    requireAdmin
};
