// ================== index.js ==================
'use strict';

// Configura variables de entorno
require('dotenv').config({ silent: true });

const express = require('express');
const passport = require('./config/passport'); // 🔐 Passport configurado (Local + JWT)
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const db = require('./models'); // importa modelos User, Author, Post
const posts = require('./posts'); // array temporal de posts

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(passport.initialize());

// ================== RUTA BASE ==================
app.get('/', (req, res) => {
    res.json({ message: 'Bienvenido a la API de Blog Posts' });
});

// ================== AUTENTICACIÓN ==================

// POST - Registro de usuario (signup)
app.post('/api/signup', async (req, res) => {
    try {
        const { name, email, password } = req.body;
        if (!name || !email || !password)
            return res.status(400).json({ error: 'Todos los campos son requeridos' });

        const existingUser = await db.User.findOne({ where: { email } });
        if (existingUser)
            return res.status(400).json({ error: 'El email ya está registrado' });

        const hash = await bcrypt.hash(password, 10);
        const user = await db.User.create({ name, email, password: hash });

        res.status(201).json({ id: user.id, email: user.email });
    } catch (e) {
        res.status(400).json({ error: e.message });
    }
});

// POST - Login → genera token JWT usando Passport Local
app.post(
    '/api/login',
    passport.authenticate('local', { session: false }),
    (req, res) => {
        const payload = { id: req.user.id };
        const token = jwt.sign(payload, process.env.JWT_SECRET || 'secret_key', { expiresIn: '1h' });
        res.json({ token, token_type: 'Bearer' });
    }
);

// GET - Ruta protegida (requiere token JWT)
app.get(
    '/api/profile',
    passport.authenticate('jwt', { session: false }),
    (req, res) => {
        res.json({ id: req.user.id, email: req.user.email, msg: 'Acceso concedido 👋' });
    }
);

// ================== POSTS ==================
app.get('/api/posts', async (req, res) => {
    try {
        const postsDB = await db.Post.findAll();
        res.json(postsDB);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/posts', (req, res) => {
    const { title, content, author } = req.body;

    if (!title || !content || !author)
        return res.status(400).json({ error: 'Todos los campos son requeridos' });

    const newPost = { id: posts.length + 1, title, content, author, date: new Date() };
    posts.push(newPost);
    res.status(201).json(newPost);
});

app.delete('/api/posts', (req, res) => {
    const { id } = req.body;
    if (!id) return res.status(400).json({ error: 'El id es requerido' });

    const index = posts.findIndex(post => post.id === id);
    if (index === -1) return res.status(404).json({ error: 'Publicación no encontrada' });

    posts.splice(index, 1);
    res.sendStatus(204);
});

// ================== AUTHORS ==================
app.get('/api/authors', async (req, res) => {
    try {
        const authors = await db.Author.findAll();
        res.json(authors);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/authors/:id', async (req, res) => {
    try {
        const author = await db.Author.findByPk(req.params.id);
        if (!author) return res.status(404).json({ error: 'Autor no encontrado' });
        res.json(author);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/authors', async (req, res) => {
    try {
        const { name } = req.body;
        if (!name) return res.status(400).json({ error: 'El campo name es requerido' });

        const author = await db.Author.create({ name });
        res.status(201).json(author);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.patch('/api/authors/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { name } = req.body;

        const author = await db.Author.findByPk(id);
        if (!author) return res.status(404).json({ error: 'Autor no encontrado' });

        if (name) author.name = name;
        await author.save();
        res.json(author);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.delete('/api/authors/:id', async (req, res) => {
    try {
        const author = await db.Author.findByPk(req.params.id);
        if (!author) return res.status(404).json({ error: 'Autor no encontrado' });

        await author.destroy();
        res.json({ message: 'Autor eliminado correctamente' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ================== USERS ==================
app.get('/api/users', async (req, res) => {
    try {
        const users = await db.User.findAll();
        res.json(users);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/users/:id', async (req, res) => {
    try {
        const user = await db.User.findByPk(req.params.id);
        if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });

        res.json(user);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.patch('/api/users/:id', async (req, res) => {
    try {
        const { name, email, password } = req.body;
        const user = await db.User.findByPk(req.params.id);
        if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });

        if (name) user.name = name;
        if (email) user.email = email;
        if (password) user.password = await bcrypt.hash(password, 10);

        await user.save();
        res.json(user);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.delete('/api/users/:id', async (req, res) => {
    try {
        const user = await db.User.findByPk(req.params.id);
        if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });

        await user.destroy();
        res.json({ message: 'Usuario eliminado correctamente' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ================== INICIAR SERVIDOR ==================
app.listen(PORT, () => {
    console.log(`Servidor corriendo en http://localhost:${PORT}`);
});
