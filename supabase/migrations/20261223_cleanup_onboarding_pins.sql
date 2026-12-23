-- Removes PINs that older onboarding drafts stored in plain text (draft is jsonb).
UPDATE public.onboarding_codes
SET draft = draft - 'pin' - 'pinConfirm'
WHERE jsonb_typeof(draft) = 'object'
  AND (draft ? 'pin' OR draft ? 'pinConfirm');
