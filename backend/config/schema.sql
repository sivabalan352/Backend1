-- ============================================================
-- AI Requirement Analyzer — Supabase Schema
-- Run this in the Supabase SQL editor to set up your database
-- ============================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─────────────────────────────────────────────
-- Projects table
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS projects (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title         TEXT NOT NULL,
  raw_requirement TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending', 'analyzing', 'completed', 'failed')),
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

-- ─────────────────────────────────────────────
-- Scopes table — AI-generated output per project
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS scopes (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id        UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,

  -- Parsed AI fields
  summary           TEXT,
  complexity        TEXT CHECK (complexity IN ('Low', 'Medium', 'High', 'Very High')),
  estimated_weeks   INTEGER,
  team_size_min     INTEGER,
  team_size_max     INTEGER,

  -- JSON arrays / objects stored as JSONB
  features          JSONB,   -- [{ id, name, description, priority, module }]
  modules           JSONB,   -- [{ name, description, features[], tech_stack[] }]
  tech_recommendations JSONB, -- { frontend, backend, database, ai_layer, devops }
  risks             JSONB,   -- [{ title, description, severity }]
  milestones        JSONB,   -- [{ week, title, deliverables[] }]

  raw_ai_response   TEXT,    -- full Claude response for debugging
  created_at        TIMESTAMPTZ DEFAULT NOW()
);

-- ─────────────────────────────────────────────
-- Reports table — track PDF exports
-- ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS reports (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id  UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  scope_id    UUID NOT NULL REFERENCES scopes(id) ON DELETE CASCADE,
  file_path   TEXT,          -- Supabase Storage path
  format      TEXT DEFAULT 'pdf',
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ─────────────────────────────────────────────
-- Auto-update updated_at on projects
-- ─────────────────────────────────────────────
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON projects
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ─────────────────────────────────────────────
-- Row Level Security (optional — enable if using auth)
-- ─────────────────────────────────────────────
-- ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE scopes   ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE reports  ENABLE ROW LEVEL SECURITY;
