-- IRS Database Schema
CREATE DATABASE IF NOT EXISTS resume_screening_syatem;
USE resume_screening_syatem;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(100) NOT NULL,
  email VARCHAR(100) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  phone VARCHAR(20),
  role ENUM('admin','recruiter') DEFAULT 'recruiter',
  department VARCHAR(100),
  is_active TINYINT(1) DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS candidates (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(100) NOT NULL,
  email VARCHAR(100) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  phone VARCHAR(20),
  address VARCHAR(255),
  date_of_birth DATE,
  gender ENUM('male','female','other'),
  education ENUM('high_school','a2','diploma','bachelor','master','phd'),
  field_of_study VARCHAR(100),
  skills TEXT,
  experience INT DEFAULT 0,
  resume_path VARCHAR(255),
  resume_text LONGTEXT,
  is_active TINYINT(1) DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS jobs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(150) NOT NULL,
  description TEXT NOT NULL,
  required_skills TEXT NOT NULL,
  required_experience INT DEFAULT 0,
  required_education VARCHAR(100),
  required_field_of_study VARCHAR(100),
  location VARCHAR(100),
  job_type ENUM('full_time','part_time','contract','internship') DEFAULT 'full_time',
  deadline DATETIME NOT NULL,
  status ENUM('open','closed') DEFAULT 'open',
  created_by INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (created_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS applications (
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
);

CREATE TABLE IF NOT EXISTS resume_features (
  id INT AUTO_INCREMENT PRIMARY KEY,
  application_id INT NOT NULL UNIQUE,
  extracted_skills TEXT,
  extracted_experience INT DEFAULT 0,
  extracted_education VARCHAR(150),
  matched_skills TEXT,
  match_confidence DECIMAL(5,2),
  predicted_role VARCHAR(100),
  FOREIGN KEY (application_id) REFERENCES applications(id)
);

CREATE TABLE IF NOT EXISTS notifications (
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
);

CREATE TABLE IF NOT EXISTS screening_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  application_id INT NOT NULL,
  action ENUM('auto_applied','screened','shortlisted','rejected','reviewed') NOT NULL,
  performed_by INT,
  note TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (application_id) REFERENCES applications(id)
);
