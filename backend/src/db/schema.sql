CREATE TABLE IF NOT EXISTS documents (
  id INT AUTO_INCREMENT PRIMARY KEY,
  original_name VARCHAR(255) NOT NULL,
  stored_name VARCHAR(255) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  size_bytes INT NOT NULL,
  extracted_text LONGTEXT,
  status ENUM('processing', 'ready', 'failed') NOT NULL DEFAULT 'processing',
  error_message VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS overviews (
  id INT AUTO_INCREMENT PRIMARY KEY,
  document_id INT NOT NULL UNIQUE,
  parties TEXT NULL,
  effective_date VARCHAR(50) NULL,
  end_date VARCHAR(50) NULL,
  base_monthly_cost DECIMAL(14,2) NULL,
  currency VARCHAR(10) NULL,
  annual_escalation_percent DECIMAL(6,2) NULL,
  renewal_terms TEXT NULL,
  summary TEXT NULL,
  is_edited TINYINT(1) NOT NULL DEFAULT 0,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_overviews_document
    FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS chat_messages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  document_id INT NOT NULL,
  role ENUM('user', 'assistant') NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_chat_document (document_id, id),
  CONSTRAINT fk_chat_document
    FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
