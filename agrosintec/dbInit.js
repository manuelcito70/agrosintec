// dbInit.js - Conexión e inicialización de tablas en PostgreSQL con auto-creación de BD
import pg from 'pg';

const { Client, Pool } = pg;

const configBase = {
  host: process.env.PGHOST || 'localhost',
  port: parseInt(process.env.PGPORT || '5432', 10),
  user: process.env.PGUSER || 'postgres',
  password: process.env.PGPASSWORD || '1234',
};

// Intentar asegurar que la base de datos exista
async function asegurarBaseDatos() {
  const dbName = process.env.PGDATABASE || 'agrosintec';
  const clienteTemp = new Client({
    ...configBase,
    database: 'postgres', // Nos conectamos a la BD por defecto de sistema
  });

  try {
    await clienteTemp.connect();
    
    // Verificamos si la base de datos ya existe
    const res = await clienteTemp.query(
      "SELECT 1 FROM pg_database WHERE datname = $1",
      [dbName]
    );

    if (res.rows.length === 0) {
      console.log(`[db] Creando la base de datos "${dbName}"...`);
      // CREATE DATABASE no se puede parametrizar de la forma convencional.
      // Como dbName es controlado desde .env, interpolamos de forma segura.
      await clienteTemp.query(`CREATE DATABASE ${dbName};`);
      console.log(`[db] Base de datos "${dbName}" creada con éxito.`);
    } else {
      console.log(`[db] La base de datos "${dbName}" ya existe.`);
    }
  } catch (error) {
    console.error('[db] Error al verificar/crear la base de datos:', error.message);
  } finally {
    try {
      await clienteTemp.end();
    } catch (e) {
      // Ignorar errores al cerrar
    }
  }
}

// Creamos el Pool principal apuntando a la base de datos de la aplicación
const pool = new Pool({
  ...configBase,
  database: process.env.PGDATABASE || 'agrosintec',
});

let inicializado = false;

export async function initDatabase() {
  if (inicializado) return pool;

  // 1) Aseguramos que la BD física existe conectándonos a 'postgres' primero
  await asegurarBaseDatos();

  console.log('[db] Conectando a PostgreSQL e inicializando tablas...');
  
  // 2) Crear tabla de suelos si no existe
  await pool.query(`
    CREATE TABLE IF NOT EXISTS suelos (
      agricultor_id VARCHAR(255) PRIMARY KEY,
      datos_suelo JSONB NOT NULL,
      creado_en TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // 3) Crear tabla de diagnósticos si no existe
  await pool.query(`
    CREATE TABLE IF NOT EXISTS diagnosticos (
      id SERIAL PRIMARY KEY,
      agricultor_id VARCHAR(255) NOT NULL REFERENCES suelos(agricultor_id) ON DELETE CASCADE,
      cultivo VARCHAR(255) NOT NULL,
      clima VARCHAR(255) NOT NULL,
      datos_diagnostico JSONB NOT NULL,
      fecha TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );
  `);

  console.log('[db] Tablas de PostgreSQL listas y verificadas.');
  inicializado = true;
  return pool;
}

export { pool };
