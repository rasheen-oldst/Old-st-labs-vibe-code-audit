CREATE TABLE IF NOT EXISTS certifications (
  id SERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  issuer TEXT NOT NULL,
  certification_number TEXT,
  expiry_date DATE NOT NULL,
  certificate_file TEXT,
  status TEXT NOT NULL DEFAULT 'current',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  created_by INTEGER REFERENCES users(id),
  updated_by INTEGER REFERENCES users(id)
);