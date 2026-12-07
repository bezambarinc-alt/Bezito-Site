-- Record the outcome of the double opt-in confirm email per consent row, so a
-- pending signup can be told apart from "email never went out".
-- Values: 'sent' | 'failed: <zoho detail>' | 'skipped: <reason>' | NULL (pre-027 rows / single opt-in).
ALTER TABLE marketing_consents ADD COLUMN IF NOT EXISTS confirm_email_status TEXT;
