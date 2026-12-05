-- /newsletter allows phone-only (SMS) sign-ups: email becomes optional on the consent ledger.
ALTER TABLE marketing_consents ALTER COLUMN email DROP NOT NULL;
CREATE INDEX IF NOT EXISTS marketing_consents_phone_idx ON marketing_consents (phone);
