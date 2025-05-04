-- Add provider column to contract_analyses table
ALTER TABLE contract_analyses ADD COLUMN IF NOT EXISTS provider TEXT DEFAULT 'xai';