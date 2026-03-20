# Plan d'implémentation — Telegram Bot Solana Transaction Tracker (V1)

## Déploiement : GitHub Actions (gratuit)

- **Cron `'0 * * * *'`** = exécution toutes les heures
- Gratuit pour les repos publics (illimité), 2000 min/mois pour les repos privés (~30 min/mois consommées)
- Pas de serveur à maintenir, très fiable
- Supabase gère toute la persistance (cursor, transactions)
- Chaque exécution : fetch Helius -> insert Supabase -> alerte Telegram

---

## Gestion du backfill

Pas de script de backfill. Table `stats_offsets` pour stocker les valeurs de départ :

| period    | amount_usd |
| --------- | ---------- |
| `2026`    | 7542.92    |
| `2026-03` | 5100.00    |

Calcul des totaux :

- **Mois** = SUM(transactions du mois) + offset du mois (si existe)
- **Année** = SUM(transactions de l'année) + offset de l'année (si existe)

En avril, pas d'offset mensuel -> le total mois repart des seules transactions trackées. L'offset annuel reste valable pour tout 2026.

---

## Phase 1 — Setup du projet

1. Init du projet Node.js + TypeScript
2. Structure des dossiers :
   ```
   src/
     config/          # env vars, constants
     services/
       helius.ts      # fetch & parse transactions
       supabase.ts    # client + queries
       telegram.ts    # envoi des alertes
       price.ts       # Jupiter Price API
     utils/
       formatting.ts  # formatage des messages
     index.ts         # point d'entrée du cron
   ```
3. Dépendances : `grammy`, `@supabase/supabase-js`, `dotenv`
4. Config TypeScript, ESLint basique

---

## Phase 2 — Base de données (Supabase)

5. Créer la table `transactions` :
   - `id` (uuid, PK)
   - `signature` (text, UNIQUE)
   - `token_mint` (text, nullable — null = SOL)
   - `token_symbol` (text)
   - `amount` (numeric)
   - `amount_usd` (numeric)
   - `timestamp` (timestamptz)
   - `created_at` (timestamptz, default now())

6. Créer la table `cursor` :
   - `id` (int, PK, default 1)
   - `last_signature` (text)

7. Créer la table `stats_offsets` :
   - `id` (uuid, PK)
   - `period` (text, UNIQUE — ex: `"2026"`, `"2026-03"`)
   - `amount_usd` (numeric)

8. Seed des offsets initiaux : `2026 -> 7542.92`, `2026-03 -> 5100.00`

---

## Phase 3 — Service Helius

9. Fonction `fetchTransactions(address, before?)` :
   - Appel à `GET /v0/addresses/{address}/transactions`
   - Pagination via paramètre `before`
   - Retourne les transactions parsées

10. Fonction `extractIncomingTransfers(transactions, address)` :
    - Filtre `nativeTransfers` où `destination === address`
    - Filtre `tokenTransfers` où `toUserAccount === address`
    - Retourne une liste normalisée : `{ signature, tokenMint, tokenSymbol, amount, timestamp }`

---

## Phase 4 — Service Prix (Jupiter)

11. Fonction `getUsdPrices(tokenMints[])` :
    - Appel à Jupiter Price API v2 (`GET https://api.jup.ag/price/v2?ids=...`)
    - SOL a un ID spécial (`So11111111111111111111111111111111111111112`)
    - Retourne un map `mint -> priceUSD`

12. Calcul du `amount_usd` pour chaque transfert
13. **Filtrage** : ignore si `amount_usd < 50`

---

## Phase 5 — Service Supabase

14. Fonction `getLastSignature()` — lit le cursor
15. Fonction `saveTransactions(transfers[])` — insert batch avec `ON CONFLICT (signature) DO NOTHING`
16. Fonction `updateCursor(signature)` — met à jour la dernière signature traitée
17. Fonction `getMonthlyTotal()` — SUM des transactions du mois + offset
18. Fonction `getYearlyTotal()` — SUM des transactions de l'année + offset

---

## Phase 6 — Service Telegram

19. Init du bot grammy avec le token
20. Fonction `sendAlert(transfer, monthlyTotal, yearlyTotal)` :
    - Formate le message :
      ```
      💰 Nouveau transfert reçu

      Token: SOL
      Montant: 12.5 SOL (~1,875.00 USD)
      Date: 2026-03-20 14:32

      📊 Total mois: $12,340.50
      📊 Total année: $98,520.00
      ```
    - Envoi vers le `CHAT_ID` configuré

---

## Phase 7 — Orchestration (index.ts)

21. Flow principal :
    1. Lire le cursor (dernière signature)
    2. Fetch les transactions depuis Helius (jusqu'au cursor)
    3. Extraire les transferts entrants
    4. Récupérer les prix USD via Jupiter
    5. Filtrer les transferts < $50
    6. Sauvegarder en base
    7. Mettre à jour le cursor
    8. Pour chaque nouveau transfert : calculer les totaux et envoyer l'alerte Telegram

---

## Phase 8 — GitHub Actions

22. Fichier `.github/workflows/cron.yml` :
    - Schedule : `cron: '0 * * * *'`
    - Job : checkout -> setup Node -> install deps -> run script
    - Secrets GitHub : `HELIUS_API_KEY`, `SUPABASE_URL`, `SUPABASE_KEY`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`

---

## Phase 9 — Tests & validation

23. Test local avec `.env`
24. Vérifier le premier run sur quelques transactions réelles
25. Valider le format des alertes Telegram
26. Activer le workflow GitHub Actions

---

## Résumé des coûts

| Service                | Coût |
| ---------------------- | ---- |
| Supabase (free tier)   | $0   |
| Helius (free tier)     | $0   |
| Jupiter Price API      | $0   |
| Telegram Bot API       | $0   |
| GitHub Actions         | $0   |
| **Total**              | **$0** |
