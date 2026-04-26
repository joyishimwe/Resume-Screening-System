-- Run this once to add the audit_logs table
USE resume_screening_syatem;

CREATE TABLE IF NOT EXISTS audit_logs (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  action           VARCHAR(60)  NOT NULL,
  entity_type      VARCHAR(40)  NOT NULL,
  entity_id        INT          DEFAULT NULL,
  performed_by     INT          DEFAULT NULL,
  performed_by_role ENUM('admin','recruiter','candidate','system') DEFAULT 'system',
  detail           TEXT         DEFAULT NULL,
  ip_address       VARCHAR(45)  DEFAULT NULL,
  created_at       TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_action      (action),
  INDEX idx_entity_type (entity_type),
  INDEX idx_created_at  (created_at),
  INDEX idx_performed_by(performed_by)
);
