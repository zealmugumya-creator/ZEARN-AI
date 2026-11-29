-- Add owner-scoped file identity, context associations, and extracted content.
-- Existing project artifacts and notebook/browser state are not rewritten.

BEGIN;

CREATE TABLE IF NOT EXISTS public.zearn_files (
  id TEXT PRIMARY KEY,
  owner_key TEXT NOT NULL,
  sha256 CHAR(64) NOT NULL CHECK (sha256 ~ '^[a-f0-9]{64}$'),
  original_name TEXT NOT NULL CHECK (char_length(original_name) BETWEEN 1 AND 240),
  detected_kind TEXT NOT NULL CHECK (detected_kind IN ('text', 'pdf', 'docx', 'legacy-doc', 'archive')),
  media_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL CHECK (size_bytes BETWEEN 1 AND 12582912),
  content BYTEA NOT NULL,
  processing_status TEXT NOT NULL CHECK (processing_status IN ('ready', 'no_text', 'ocr_required', 'inventory_only', 'unsupported')),
  processing_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '24 hours'),
  CONSTRAINT zearn_files_owner_sha256_unique UNIQUE (owner_key, sha256),
  CONSTRAINT zearn_files_id_owner_unique UNIQUE (id, owner_key),
  CONSTRAINT zearn_files_size_matches_content CHECK (octet_length(content) = size_bytes)
);

CREATE TABLE IF NOT EXISTS public.zearn_file_associations (
  id TEXT PRIMARY KEY,
  file_id TEXT NOT NULL,
  owner_key TEXT NOT NULL,
  context_type TEXT NOT NULL CHECK (context_type IN ('conversation', 'project', 'task', 'notebook', 'knowledge_library')),
  context_id TEXT NOT NULL CHECK (char_length(context_id) BETWEEN 1 AND 160),
  relative_path TEXT CHECK (relative_path IS NULL OR char_length(relative_path) BETWEEN 1 AND 240),
  purpose TEXT NOT NULL CHECK (purpose IN ('attachment', 'project_file', 'notebook_source', 'knowledge_source')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT zearn_file_associations_owner_fk
    FOREIGN KEY (file_id, owner_key) REFERENCES public.zearn_files(id, owner_key) ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_zearn_file_association_context
  ON public.zearn_file_associations(file_id, context_type, context_id, COALESCE(relative_path, ''));
CREATE INDEX IF NOT EXISTS idx_zearn_files_owner_created
  ON public.zearn_files(owner_key, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_zearn_file_associations_context
  ON public.zearn_file_associations(owner_key, context_type, context_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.zearn_file_extractions (
  id TEXT PRIMARY KEY,
  file_id TEXT NOT NULL,
  owner_key TEXT NOT NULL,
  processor TEXT NOT NULL CHECK (char_length(processor) BETWEEN 1 AND 80),
  status TEXT NOT NULL CHECK (status IN ('ready', 'no_text', 'ocr_required', 'inventory_only', 'unsupported')),
  extracted_text TEXT NOT NULL DEFAULT '',
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT zearn_file_extractions_owner_fk
    FOREIGN KEY (file_id, owner_key) REFERENCES public.zearn_files(id, owner_key) ON DELETE CASCADE,
  CONSTRAINT zearn_file_extractions_file_processor_unique UNIQUE (file_id, processor)
);
CREATE INDEX IF NOT EXISTS idx_zearn_file_extractions_owner_file
  ON public.zearn_file_extractions(owner_key, file_id);

ALTER TABLE public.zearn_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zearn_file_associations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zearn_file_extractions ENABLE ROW LEVEL SECURITY;

-- The application uses a server-side PostgreSQL connection and enforces owner
-- predicates. Do not grant these private payload tables to browser API roles.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL PRIVILEGES ON public.zearn_files, public.zearn_file_associations, public.zearn_file_extractions FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL PRIVILEGES ON public.zearn_files, public.zearn_file_associations, public.zearn_file_extractions FROM authenticated';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON public.zearn_files, public.zearn_file_associations, public.zearn_file_extractions TO service_role';
  END IF;
END $$;

COMMIT;
