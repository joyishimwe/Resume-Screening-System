const mysql = require('mysql2/promise')
require('dotenv').config()

// Create a connection pool — reuses connections efficiently
const pool = mysql.createPool({
  host:     process.env.DB_HOST,
  port:     process.env.DB_PORT,
  user:     process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
})

// Test connection on startup
pool.getConnection()
  .then(conn => {
    console.log('✅ MySQL connected to:', process.env.DB_NAME)
    conn.release()
  })
  .catch(err => {
    console.error('❌ MySQL connection failed:', err.message)
  })

module.exports = pool
