-- small things the site remembers for itself (for example the address of the email logo)
CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT NOT NULL);
