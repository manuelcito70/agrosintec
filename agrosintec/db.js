// db.js - Adaptador PostgreSQL para el almacenamiento en Agrosintec
import { pool, initDatabase } from './dbInit.js';

// Inicializar de forma asíncrona al cargar el módulo
initDatabase().catch(err => {
  console.error('[db] Error crítico al inicializar PostgreSQL:', err.message);
});

/**
 * Guarda o actualiza el análisis de suelo de un agricultor.
 * @param {string} agricultor_id
 * @param {object} analisisSuelo - JSON { agricultor_id, parametros, textura }
 */
export async function guardarSuelo(agricultor_id, analisisSuelo) {
  const query = `
    INSERT INTO suelos (agricultor_id, datos_suelo, creado_en)
    VALUES ($1, $2, NOW())
    ON CONFLICT (agricultor_id) 
    DO UPDATE SET 
      datos_suelo = EXCLUDED.datos_suelo, 
      creado_en = NOW();
  `;
  await pool.query(query, [agricultor_id, JSON.stringify(analisisSuelo)]);
  return analisisSuelo;
}

/**
 * Lee el análisis de suelo guardado de un agricultor.
 * @param {string} agricultor_id
 * @returns {Promise<object|null>}
 */
export async function leerSuelo(agricultor_id) {
  const query = 'SELECT datos_suelo FROM suelos WHERE agricultor_id = $1;';
  const res = await pool.query(query, [agricultor_id]);
  if (res.rows.length === 0) return null;
  
  // En pg, las columnas de tipo JSONB se devuelven automáticamente como objetos JS
  return res.rows[0].datos_suelo;
}

/**
 * Guarda un diagnóstico de hoja en el historial del agricultor.
 * @param {string} agricultor_id
 * @param {object} diagnostico - resultado de la Fase 2 (se le agrega `fecha`).
 * @returns {Promise<object>} el diagnostico guardado (con fecha).
 */
export async function guardarDiagnostico(agricultor_id, diagnostico) {
  const query = `
    INSERT INTO diagnosticos (agricultor_id, cultivo, clima, datos_diagnostico, fecha)
    VALUES ($1, $2, $3, $4, NOW())
    RETURNING fecha;
  `;
  const res = await pool.query(query, [
    agricultor_id,
    diagnostico.cultivo || 'No especificado',
    diagnostico.clima || 'No especificado',
    JSON.stringify(diagnostico)
  ]);
  const fechaGuardada = res.rows[0].fecha;
  return { ...diagnostico, fecha: fechaGuardada };
}

/**
 * Lee el historial de diagnósticos de hoja de un agricultor (máximo los últimos 20).
 * @param {string} agricultor_id
 * @returns {Promise<object[]>}
 */
export async function leerDiagnosticos(agricultor_id) {
  const query = `
    SELECT cultivo, clima, datos_diagnostico, fecha 
    FROM diagnosticos 
    WHERE agricultor_id = $1 
    ORDER BY fecha DESC 
    LIMIT 20;
  `;
  const res = await pool.query(query, [agricultor_id]);
  return res.rows.map(f => {
    // Almacenamos el JSONB, que ya viene parseado como objeto por pg
    const diag = f.datos_diagnostico;
    return {
      ...diag,
      cultivo: f.cultivo,
      clima: f.clima,
      fecha: f.fecha
    };
  });
}
