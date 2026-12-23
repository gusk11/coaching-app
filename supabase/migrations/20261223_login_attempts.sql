-- Failed/counted attempts for rate limiting. Only the service role accesses it.
CREATE TABLE IF NOT EXISTS public.login_attempts (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  key        text        NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS login_attempts_key_created_at_idx
  ON public.login_attempts (key, created_at);

ALTER TABLE public.login_attempts ENABLE ROW LEVEL SECURITY;
