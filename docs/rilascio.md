# Rilascio

## Come si fa un rilascio

1. Aggiorna `CHANGELOG.md` e `CHANGELOG.en.md`, con una sezione `## X.Y.Z — data` in tutti e due:
   sono le novità che l'app mostra (quando propone l'aggiornamento, dopo, e in Impostazioni →
   Novità). Prova: `node scripts/release-notes.mjs X.Y.Z`.
2. Porta la versione in `package.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`.
3. Commit, poi tag `vX.Y.Z` e push del tag: `.github/workflows/release.yml` controlla che tag e
   versioni coincidano, compila l'app per Mac (universale: Apple Silicon e Intel), Windows e Linux
   e pubblica il rilascio su GitHub, con le note prese dai CHANGELOG e il file `latest.json` che le
   app installate leggono per aggiornarsi.

## Il motore di calcolo (`sat_runner`)

CP-SAT di OR-Tools viaggia insieme all'app come programma separato (`externalBin` di Tauri).
`.github/workflows/sat-runner.yml` lo compila dai sorgenti di OR-Tools, senza librerie condivise,
per Linux, Mac (arm64, x86_64 e universale) e Windows, e lo pubblica nel rilascio
`sat-runner-v<versione di OR-Tools>` (segnato come pre-rilascio, così gli aggiornamenti dell'app
non lo confondono con una versione di Campanella). Si rifà solo quando cambia la versione di
OR-Tools (nel workflow e in `scripts/fetch-sat-runner.mjs`).

In sviluppo: `pnpm sat-runner` lo scarica in `src-tauri/binaries/`.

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

## macOS senza firma Apple

L'app non è firmata né notarizzata (servirebbe l'Apple Developer Program, 99 $/anno); la CI la
firma ad-hoc. La prima volta: clic destro sull'app → **Apri** → **Apri**; se macOS dice che l'app
«è danneggiata» o non offre «Apri»: Impostazioni di Sistema → Privacy e sicurezza → in fondo
**Apri comunque**; in alternativa nel Terminale `xattr -cr /Applications/Campanella.app`.
