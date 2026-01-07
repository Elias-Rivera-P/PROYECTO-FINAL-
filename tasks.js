const express = require('express');
const db = require('../models/db');
const router = express.Router();

function ensureAuthenticated(req, res, next) {
    if (!req.session.userId) {
        return res.redirect('/auth/login');
    }
    next();
}


router.get('/dashboard', ensureAuthenticated, async (req, res) => {
    try {
        let query = 'SELECT * FROM tareas WHERE usuario_id = ?';
        let params = [req.session.userId];
        const { buscar, prioridad, fecha } = req.query;

        if (buscar) {
            query += ' AND titulo LIKE ?';
            params.push(`%${buscar}%`);
        }
        if (prioridad) {
            query += ' AND prioridad = ?';
            params.push(prioridad);
        }
        if (fecha) {
            query += ' AND fecha = ?';
            params.push(fecha);
        }

        query += ' ORDER BY fecha DESC, hora ASC';

        const [tareas] = await db.execute(query, params);
        res.render('dashboard', { 
            tareas, 
            nombre: req.session.nombre,
            error: null,
            req
        });
    } catch (err) {
        console.error(err);
        res.render('dashboard', { 
            tareas: [], 
            nombre: req.session.nombre,
            error: 'Error al cargar tareas',
            req
        });
    }
});


router.get('/create', ensureAuthenticated, (req, res) => {
    res.render('create', { error: null, nombre: req.session.nombre });
});


router.post('/create', ensureAuthenticated, async (req, res) => {
    const { titulo, descripcion, fecha, hora, prioridad } = req.body;
    try {
        await db.execute(
            'INSERT INTO tareas (usuario_id, titulo, descripcion, fecha, hora, prioridad) VALUES (?, ?, ?, ?, ?, ?)',
            [req.session.userId, titulo, descripcion, fecha, hora || null, prioridad || 'media']
        );
        res.redirect('/tasks/dashboard');
    } catch (err) {
        console.error(err);
        res.render('create', { error: 'Error al crear tarea', nombre: req.session.nombre });
    }
});


router.get('/edit/:id', ensureAuthenticated, async (req, res) => {
    const { id } = req.params;
    try {
        const [rows] = await db.execute('SELECT * FROM tareas WHERE id = ? AND usuario_id = ?', [id, req.session.userId]);
        if (rows.length === 0) {
            return res.redirect('/tasks/dashboard');
        }
        res.render('edit', { 
            tarea: rows[0], 
            nombre: req.session.nombre,
            error: null 
        });
    } catch (err) {
        console.error(err);
        res.redirect('/tasks/dashboard');
    }
});

router.post('/edit/:id', ensureAuthenticated, async (req, res) => {
    const { id } = req.params;
    const { titulo, descripcion, fecha, hora, prioridad } = req.body;
    try {
        await db.execute(
            'UPDATE tareas SET titulo = ?, descripcion = ?, fecha = ?, hora = ?, prioridad = ? WHERE id = ? AND usuario_id = ?',
            [titulo, descripcion, fecha, hora || null, prioridad, id, req.session.userId]
        );
        res.redirect('/tasks/dashboard');
    } catch (err) {
        console.error(err);
        try {
            const [rows] = await db.execute('SELECT * FROM tareas WHERE id = ? AND usuario_id = ?', [id, req.session.userId]);
            if (rows.length === 0) {
                return res.redirect('/tasks/dashboard');
            }
            res.render('edit', { 
                tarea: rows[0], 
                nombre: req.session.nombre,
                error: 'Error al actualizar tarea' 
            });
        } catch (e) {
            res.redirect('/tasks/dashboard');
        }
    }
});

router.get('/delete/:id', ensureAuthenticated, async (req, res) => {
    const { id } = req.params;
    try {
        await db.execute('DELETE FROM tareas WHERE id = ? AND usuario_id = ?', [id, req.session.userId]);
        res.redirect('/tasks/dashboard');
    } catch (err) {
        console.error(err);
        res.redirect('/tasks/dashboard');
    }
});


router.get('/toggle/:id', ensureAuthenticated, async (req, res) => {
    const { id } = req.params;
    try {
        const [rows] = await db.execute('SELECT completada FROM tareas WHERE id = ? AND usuario_id = ?', [id, req.session.userId]);
        if (rows.length === 0) return res.redirect('/tasks/dashboard');

        const nuevoEstado = !rows[0].completada;
        await db.execute('UPDATE tareas SET completada = ? WHERE id = ? AND usuario_id = ?', [nuevoEstado, id, req.session.userId]);
        res.redirect('/tasks/dashboard');
    } catch (err) {
        console.error(err);
        res.redirect('/tasks/dashboard');
    }
});


router.get('/export', ensureAuthenticated, async (req, res) => {
    try {
        const [tareas] = await db.execute(
            'SELECT titulo, descripcion, fecha, hora, prioridad, completada FROM tareas WHERE usuario_id = ? ORDER BY fecha, hora',
            [req.session.userId]
        );

        const headers = ['Título','Descripción','Fecha','Hora','Prioridad','Completada'];
        const csvContent = [
            headers.join(','),
            ...tareas.map(t => [
                `"${(t.titulo || '').replace(/"/g, '""')}"`,
                `"${(t.descripcion || '').replace(/"/g, '""')}"`,
                t.fecha,
                t.hora || '',
                t.prioridad,
                t.completada ? 'Sí' : 'No'
            ].join(','))
        ].join('\n');

        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', 'attachment; filename=tareas.csv');
        res.send(csvContent);
    } catch (err) {
        console.error(err);
        res.redirect('/tasks/dashboard?error=Error al exportar');
    }
});

module.exports = router;