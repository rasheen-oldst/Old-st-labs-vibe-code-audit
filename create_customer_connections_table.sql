CREATE TABLE IF NOT EXISTS customer_connections (
  id SERIAL PRIMARY KEY,
  supplier_company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  customer_company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending',
  request_message TEXT,
  notes TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP,
  requested_by INTEGER REFERENCES users(id),
  processed_by INTEGER REFERENCES users(id),
  processed_at TIMESTAMP,
  CONSTRAINT unique_connection UNIQUE (supplier_company_id, customer_company_id)
);