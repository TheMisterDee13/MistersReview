const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');
const app = express();

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Configuración de PostgreSQL
const pool = new Pool({
    user: 'postgres',
    host: 'localhost',
    database: 'cine_diario',
    password: 'LKRW0013',
    port: 5433,
});

// ============================================
// ¡IMPORTANTE! Endpoints específicos PRIMERO
// ============================================

// 1. Obtener TODOS los registros (DEBE IR ANTES que /:año)
app.get('/api/registros/todos', async (req, res) => {
    try {
        console.log('📥 GET /api/registros/todos');
        const result = await pool.query(
            `SELECT id, fecha, titulo, tipo, episodio, temporada, calificacion, 
                    comentario, plataforma, deporte, competicion, 
                    equipo_local, equipo_visitante, resultado 
             FROM registros_diarios 
             ORDER BY fecha DESC`
        );
        console.log(`✅ Enviando ${result.rows.length} registros`);
        res.json(result.rows);
    } catch (err) {
        console.error('❌ Error en /todos:', err.message);
        res.status(500).json({ error: err.message });
    }
});

// 1.5 Obtener lista de series existentes (DEBE IR ANTES que /estadisticas)
app.get('/api/series/lista', async (req, res) => {
    try {
        console.log('📺 GET /api/series/lista');
        const result = await pool.query(
            `SELECT DISTINCT titulo, 
                    MAX(temporada) as ultima_temporada,
                    COUNT(*) as total_episodios
             FROM registros_diarios 
             WHERE tipo = 'serie'
             GROUP BY titulo
             ORDER BY titulo ASC`
        );
        console.log(`✅ ${result.rows.length} series encontradas`);
        res.json(result.rows);
    } catch (err) {
        console.error('❌ Error en /series/lista:', err.message);
        res.status(500).json({ error: err.message });
    }
});

// 2. Estadísticas (DEBE IR ANTES que /:año)
app.get('/api/estadisticas/:año', async (req, res) => {
    try {
        const año = parseInt(req.params.año);
        console.log('📊 GET /api/estadisticas/' + año);
        
        const stats = await pool.query(
            `SELECT 
                COUNT(*) as total,
                COUNT(CASE WHEN tipo = 'pelicula' THEN 1 END) as peliculas,
                COUNT(CASE WHEN tipo = 'serie' THEN 1 END) as series,
                COUNT(CASE WHEN tipo = 'deporte' THEN 1 END) as deportes,
                ROUND(AVG(calificacion), 1) as promedio
             FROM registros_diarios 
             WHERE EXTRACT(YEAR FROM fecha) = $1`,
            [año]
        );
        res.json(stats.rows[0]);
    } catch (err) {
        console.error('❌ Error en estadísticas:', err.message);
        res.status(500).json({ error: err.message });
    }
});

// 3. Obtener registros por año (DEBE IR DESPUÉS de las rutas específicas)
app.get('/api/registros/:año', async (req, res) => {
    try {
        const año = parseInt(req.params.año);
        console.log('📥 GET /api/registros/' + año);
        
        const result = await pool.query(
            `SELECT id, fecha, titulo, tipo, episodio, temporada, calificacion, 
                    comentario, plataforma, deporte, competicion, 
                    equipo_local, equipo_visitante, resultado 
             FROM registros_diarios 
             WHERE EXTRACT(YEAR FROM fecha) = $1 
             ORDER BY fecha DESC`,
            [año]
        );
        console.log(`✅ Enviando ${result.rows.length} registros del año ${año}`);
        res.json(result.rows);
    } catch (err) {
        console.error('❌ Error en /registros/:año:', err.message);
        res.status(500).json({ error: err.message });
    }
});

// 4. Agregar nuevo registro
app.post('/api/registros', async (req, res) => {
    try {
        const { 
            fecha, titulo, tipo, episodio, temporada, calificacion, 
            comentario, plataforma, deporte, competicion, 
            equipo_local, equipo_visitante, resultado 
        } = req.body;
        
        console.log('💾 POST /api/registros -', titulo);
        
        const result = await pool.query(
            `INSERT INTO registros_diarios 
             (fecha, titulo, tipo, episodio, temporada, calificacion, 
              comentario, plataforma, deporte, competicion, 
              equipo_local, equipo_visitante, resultado) 
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13) 
             RETURNING *`,
            [fecha, titulo, tipo, episodio, temporada, calificacion, 
             comentario, plataforma, deporte, competicion, 
             equipo_local, equipo_visitante, resultado]
        );
        
        console.log('✅ Registro guardado, ID:', result.rows[0].id);
        res.json(result.rows[0]);
    } catch (err) {
        console.error('❌ Error en POST:', err.message);
        res.status(500).json({ error: err.message });
    }
});

// 5. Eliminar registro
app.delete('/api/registros/:id', async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        console.log('🗑️ DELETE /api/registros/' + id);
        
        await pool.query('DELETE FROM registros_diarios WHERE id = $1', [id]);
        console.log('✅ Registro eliminado');
        res.json({ message: 'Registro eliminado' });
    } catch (err) {
        console.error('❌ Error en DELETE:', err.message);
        res.status(500).json({ error: err.message });
    }
});

// 6. Actualizar registro (PUT)
app.put('/api/registros/:id', async (req, res) => {
    try {
        const id = parseInt(req.params.id);
        const { 
            fecha, titulo, tipo, episodio, temporada, calificacion, 
            comentario, plataforma, deporte, competicion, 
            equipo_local, equipo_visitante, resultado 
        } = req.body;
        
        console.log(`✏️ PUT /api/registros/${id} -`, titulo);
        
        const result = await pool.query(
            `UPDATE registros_diarios 
             SET fecha = $1, titulo = $2, tipo = $3, episodio = $4, 
                 temporada = $5, calificacion = $6, comentario = $7, 
                 plataforma = $8, deporte = $9, competicion = $10, 
                 equipo_local = $11, equipo_visitante = $12, resultado = $13
             WHERE id = $14
             RETURNING *`,
            [fecha, titulo, tipo, episodio, temporada, calificacion, 
             comentario, plataforma, deporte, competicion, 
             equipo_local, equipo_visitante, resultado, id]
        );
        
        if (result.rows.length === 0) {
            console.log(`❌ Registro ${id} no encontrado`);
            return res.status(404).json({ error: 'Registro no encontrado' });
        }
        
        console.log(`✅ Registro ${id} actualizado`);
        res.json(result.rows[0]);
    } catch (err) {
        console.error('❌ Error en PUT:', err.message);
        res.status(500).json({ error: err.message });
    }
});

// Iniciar servidor
app.listen(3000, () => {
    console.log('🚀 Servidor corriendo en http://localhost:3000');
    console.log('📊 PostgreSQL en puerto 5433, base de datos: cine_diario');
});