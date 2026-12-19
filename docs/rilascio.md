# Rilascio

## Firma degli aggiornamenti

Gli aggiornamenti sono firmati con una chiave del progetto (non è la firma Apple): l'app accetta
solo aggiornamenti firmati con questa chiave.

- Chiave pubblica: `~/.tauri/campanella.key.pub`, da mettere in `src-tauri/tauri.conf.json`
  (`plugins.updater.pubkey`).
- Chiave privata: **mai nel repository**. Sta in `~/.tauri/campanella.key` sul computer di sviluppo
  e nel segreto `TAURI_SIGNING_PRIVATE_KEY` del repository GitHub (Settings → Secrets and variables
  → Actions). Non ha password.
- Se la chiave privata va persa, le versioni già installate non potranno più aggiornarsi da sole:
  conservane una copia sicura (ad esempio in un gestore di password).
