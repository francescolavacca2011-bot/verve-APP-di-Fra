
Verve · attivazione account, catalogo e sicurezza
1. Schema Supabase
Esegui supabase/schema.sql nel SQL Editor del progetto (una sola volta). Crea:

profiles, library_items con RLS (ogni utente vede e modifica solo i propri dati);
login_attempts con RLS senza policy (accesso solo da Edge Function con service role);
catalog_items con lettura pubblica e scrittura revocata dal client (solo service role);
bucket avatars con policy per cartella utente.
2. Edge Functions
Richiedono i Secrets del progetto Supabase (di solito già presenti: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY). Imposta anche l'origine del sito per CORS:


Shell
Copy
supabase secrets set APP_ORIGIN="https://tuosito.it"
supabase functions deploy auth-login --no-verify-jwt
supabase functions deploy delete-account
auth-login: verifica email/password, blocca dopo 5 errori per 5 minuti (login_attempts).
delete-account: richiede token utente valido; elimina avatar, libreria, profilo e utente auth.
3. Catalogo automatico (GitHub Actions)
Aggiungi in GitHub → Settings → Secrets and variables → Actions:

Obbligatori per aggiornare i dati:

TMDB_API_KEY
RAWG_API_KEY
Opzionali (sync Supabase):

SUPABASE_URL
SUPABASE_SERVICE_ROLE_KEY
Il workflow .github/workflows/update-catalog.yml gira ogni giorno (0 0 * * *) o a mano da Actions → Daily Catalog Update → Run workflow. Lo script update-catalog.mjs:

usa i dati esistenti se una chiave manca o una API fallisce;
non scrive il file se i dati non sono cambiati;
non fa commit se data/catalog.json non cambia;
non svuota il catalogo: senza dati validi termina con errore.
4. Frontend
verve-config.js contiene solo URL del progetto e chiave pubblica (sb_publishable_...). Non inserire mai la service role key nel frontend.

