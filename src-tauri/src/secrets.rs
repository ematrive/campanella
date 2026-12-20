//! The OpenRouter key in the system keychain (Portachiavi on the Mac, Credential Manager on
//! Windows, Secret Service on Linux), read once and kept in memory. For development, without a
//! key in the keychain, the `OPENROUTER_API_KEY` variable (e.g. from `.env`) is used.
use std::sync::Mutex;

use campanella_app::ai::Secrets;
use campanella_app::err;
use campanella_app::error::Result;
use keyring::Entry;

const SERVICE: &str = "app.campanella.desktop";
const ACCOUNT: &str = "openrouter";

#[derive(Default)]
pub struct Keychain {
    cache: Mutex<Option<Option<String>>>,
}

fn entry() -> Result<Entry> {
    Entry::new(SERVICE, ACCOUNT).map_err(|e| err!("portachiavi non disponibile: {}", "keychain not available: {}", e))
}

impl Secrets for Keychain {
    fn get(&self) -> Result<Option<String>> {
        let mut cache = self.cache.lock().unwrap();
        if let Some(k) = cache.as_ref() {
            return Ok(k.clone());
        }
        // No keychain at all (a Linux without Secret Service): only the variable is left.
        let stored = match entry().map(|e| e.get_password()) {
            Ok(Ok(k)) => Some(k),
            Ok(Err(keyring::Error::NoEntry)) | Err(_) => None,
            Ok(Err(e)) => return Err(err!("lettura della chiave dal portachiavi: {}", "reading the key from the keychain: {}", e)),
        };
        let k = stored.or_else(|| std::env::var("OPENROUTER_API_KEY").ok()).filter(|k| !k.trim().is_empty());
        *cache = Some(k.clone());
        Ok(k)
    }

    fn set(&self, key: Option<&str>) -> Result<()> {
        let e = entry()?;
        match key {
            Some(k) => e.set_password(k).map_err(|e| err!("salvataggio della chiave nel portachiavi: {}", "saving the key in the keychain: {}", e))?,
            None => match e.delete_credential() {
                Ok(()) | Err(keyring::Error::NoEntry) => {}
                Err(e) => return Err(err!("eliminazione della chiave dal portachiavi: {}", "deleting the key from the keychain: {}", e)),
            },
        }
        *self.cache.lock().unwrap() = Some(key.map(str::to_string));
        Ok(())
    }
}
