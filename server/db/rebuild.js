const mysql = require('mysql2/promise')
const bcrypt = require('bcryptjs')
require('dotenv').config()

async function rebuild() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    multipleStatements: true,
  })

  console.log('Dropping and recreating database...')
  await conn.query('DROP DATABASE IF EXISTS resume_screening_syatem')
  await conn.query('CREATE DATABASE resume_screening_syatem')
  await conn.query('USE resume_screening_syatem')

  console.log('Creating tables...')
  await conn.query(`
    CREATE TABLE users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      full_name VARCHAR(100) NOT NULL,
      email VARCHAR(100) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      phone VARCHAR(20),
      role ENUM('admin','recruiter') DEFAULT 'recruiter',
      department VARCHAR(100),
      is_active TINYINT(1) DEFAULT 1,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `)

  await conn.query(`
    CREATE TABLE candidates (
      id INT AUTO_INCREMENT PRIMARY KEY,
      full_name VARCHAR(100) NOT NULL,
      email VARCHAR(100) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      phone VARCHAR(20),
      address VARCHAR(255),
      date_of_birth DATE,
      gender ENUM('male','female','other'),
      education ENUM('high_school','diploma','bachelor','master','phd'),
      skills TEXT,
      experience INT DEFAULT 0,
      resume_path VARCHAR(255),
      resume_text LONGTEXT,
      is_active TINYINT(1) DEFAULT 1,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `)

  await conn.query(`
    CREATE TABLE jobs (
      id INT AUTO_INCREMENT PRIMARY KEY,
      title VARCHAR(150) NOT NULL,
      description TEXT NOT NULL,
      required_skills TEXT NOT NULL,
      required_experience INT DEFAULT 0,
      required_education VARCHAR(100),
      location VARCHAR(100),
      job_type ENUM('full_time','part_time','contract','internship') DEFAULT 'full_time',
      deadline DATE NOT NULL,
      status ENUM('open','closed') DEFAULT 'open',
      created_by INT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (created_by) REFERENCES users(id)
    )
  `)

  await conn.query(`
    CREATE TABLE applications (
      id INT AUTO_INCREMENT PRIMARY KEY,
      candidate_id INT NOT NULL,
      job_id INT NOT NULL,
      resume_path VARCHAR(255),
      resume_text LONGTEXT,
      status ENUM('pending','shortlisted','not_shortlisted') DEFAULT 'pending',
      auto_applied TINYINT(1) DEFAULT 0,
      match_score DECIMAL(5,2) DEFAULT 0,
      screened_at TIMESTAMP NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (candidate_id) REFERENCES candidates(id),
      FOREIGN KEY (job_id) REFERENCES jobs(id),
      UNIQUE KEY unique_app (candidate_id, job_id)
    )
  `)

  await conn.query(`
    CREATE TABLE resume_features (
      id INT AUTO_INCREMENT PRIMARY KEY,
      application_id INT NOT NULL UNIQUE,
      extracted_skills TEXT,
      extracted_experience INT DEFAULT 0,
      extracted_education VARCHAR(150),
      matched_skills TEXT,
      match_confidence DECIMAL(5,2),
      predicted_role VARCHAR(100),
      FOREIGN KEY (application_id) REFERENCES applications(id)
    )
  `)

  await conn.query(`
    CREATE TABLE notifications (
      id INT AUTO_INCREMENT PRIMARY KEY,
      candidate_id INT NOT NULL,
      type ENUM('auto_applied','shortlisted','not_shortlisted','info') NOT NULL,
      title VARCHAR(200) NOT NULL,
      message TEXT NOT NULL,
      job_id INT,
      is_read TINYINT(1) DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (candidate_id) REFERENCES candidates(id),
      FOREIGN KEY (job_id) REFERENCES jobs(id)
    )
  `)

  await conn.query(`
    CREATE TABLE screening_logs (
      id INT AUTO_INCREMENT PRIMARY KEY,
      application_id INT NOT NULL,
      action ENUM('auto_applied','screened','shortlisted','rejected','reviewed') NOT NULL,
      performed_by INT,
      note TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (application_id) REFERENCES applications(id)
    )
  `)

  console.log('Seeding users...')
  const hash = await bcrypt.hash('123456', 10)

  await conn.query(
    "INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, 'admin')",
    ['Ishimwe Rene', 'ishimwerene77@gmail.com', hash]
  )

  await conn.query(
    "INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, 'recruiter')",
    ['Joy Ishimwe', 'joyishimwe@ines.ac.rw', hash]
  )

  console.log('Seeding jobs...')
  await conn.query(`
    INSERT INTO jobs (title, description, required_skills, required_experience, required_education, location, job_type, deadline, status, created_by)
    VALUES
      ('Software Engineer', 'Develop and maintain web applications using modern technologies.', 'JavaScript, Node.js, React, MySQL', 2, 'bachelor', 'Kigali, Rwanda', 'full_time', '2026-09-01', 'open', 1),
      ('Data Analyst', 'Analyze data and generate insights to support business decisions.', 'Python, SQL, Excel, Power BI, Statistics', 1, 'bachelor', 'Kigali, Rwanda', 'full_time', '2026-09-15', 'open', 1),
      ('IT Support Specialist', 'Provide technical support and maintain IT infrastructure.', 'Networking, Windows Server, Linux, Troubleshooting', 1, 'diploma', 'Musanze, Rwanda', 'full_time', '2026-10-01', 'open', 1)
  `)

  await conn.end()
  console.log('Database rebuilt successfully!')
}

rebuild().catch(err => {
  console.error('Rebuild failed:', err.message)
  process.exit(1)
})
