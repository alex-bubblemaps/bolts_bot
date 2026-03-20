# 📊 Telegram Bot – Solana Transaction Tracker (V1)

## 🎯 Objectif

Créer un bot Telegram qui :

- Surveille un smart contract sur Solana
- Détecte les transactions entrantes
- Envoie des alertes en temps réel (ou quasi)
- Calcule :
  - le total mensuel
  - le total annuel

---

## 🧱 Stack technique

- Node.js + TypeScript
- Helius API (pour Solana)
- Supabase (PostgreSQL)
- Telegram Bot (telegraf ou équivalent)
- Cron job (toutes les heures)

---

## 🔄 Fonctionnement global

1. Script interroge Helius API toutes les heures
2. Récupère les nouvelles transactions
3. Ignore celles déjà en base
4. Stocke les nouvelles transactions
5. Envoie une alerte Telegram
6. Met à jour les stats (mois / année)

---

## 🟣 Solana – Source des données

- Utilisation de Helius API (transactions déjà parsées)
- Pas de parsing manuel des instructions
- Filtrage sur une adresse spécifique (smart contract)

---

## 🧠 Backfill (historique)

Un script doit :

- récupérer toutes les transactions passées
- paginer jusqu’à épuisement
- stocker en base

Ce script est exécuté une seule fois au début.

---

## ⏱️ Mode live (cron)

Toutes les heures :

- récupérer les transactions récentes
- utiliser un curseur (dernière signature traitée)
- insérer uniquement les nouvelles

---

## 🗄️ Base de données

### Table `transactions`

- id
- signature (UNIQUE)
- amount
- timestamp
- created_at

### Table `cursor` (optionnel)

- id
- last_signature

---

## 🚨 Alertes Telegram

Pour chaque nouvelle transaction :

Exemple :

💰 Nouvelle transaction

Montant: 12.5 SOL
Date: 2026-03-20

📊 Mois: 120 SOL
📊 Année: 980 SOL

---

## 📊 Calculs

- Mois en cours :

  - SUM(amount) WHERE date >= début du mois

- Année :
  - SUM(amount) WHERE date >= 1er janvier

---

## ⚠️ Points importants

- Déduplication via `signature UNIQUE`
- Stockage du curseur obligatoire
- Gestion pagination Helius
- Attention aux décimales

---

## 🚀 Évolutions futures (V2)

- Support Ethereum (ERC20)
- Multi-tokens
- Dashboard web
- Notifications avancées
