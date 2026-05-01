# PF GUI — Personal Finance Dashboard

Applicazione web full-stack per la gestione delle finanze personali. Permette di importare estratti conto, analizzare le spese per categoria, pianificare budget mensili e monitorare i risparmi nel tempo.

---

## Stack tecnologico

| Layer | Tecnologia |
|-------|-----------|
| Frontend | Angular 18 · Angular Material · ECharts |
| Backend | FastAPI · SQLAlchemy (async) · Alembic |
| Database | PostgreSQL 16 |
| Infrastruttura | Docker · Docker Compose · Nginx |

---

## Funzionalità

### 📊 Dashboard
- KPI in evidenza: entrate, uscite, saldo netto del periodo selezionato
- Grafico a barre mensile entrate/uscite
- Grafico a torta spese per categoria
- Filtro temporale globale (anno, mese, intervallo date)

### 💳 Transazioni
- Lista paginata di tutte le transazioni importate
- Ricerca full-text per titolo e nota
- Ordinamento per data, titolo e importo
- Filtri rapidi: anno, mese, conto, tipo (entrate/uscite/trasferimenti)
- Pannello laterale con dettaglio completo della transazione
- **Barra totali fissa** sempre visibile: entrate · uscite · saldo

### 🏷️ Categorie
- Vista a fisarmonica per categoria con elenco delle singole transazioni
- Filtro per tipo (Spese / Entrate / Tutte) e ricerca per nome
- Badge delle sottocategorie
- Rispetta i filtri temporali globali

### 💰 Risparmi
- KPI: risparmio totale, tasso medio, miglior mese, mese più costoso
- Grafico combinato: barre risparmio + linea tasso percentuale (doppio asse Y)
- Tabella mese per mese con mini barra del tasso di risparmio
- Riga totali con font ingrandito

### 📅 Pianificazione
- Selettore mese/anno indipendente dal filtro globale
- Budget mensile per categoria con importo pianificato e nota
- Confronto automatico con la spesa effettiva importata
- Colonne ordinabili (categoria, budget, spesa effettiva, scostamento) — il riordino avviene solo all'uscita dal campo
- **Copia da mese precedente** con un click: importa i budget già pianificati
- **Barra totali fissa** sempre visibile: budget · spesa effettiva · scostamento
- Salvataggio persistente su database

### 📥 Importa
- Caricamento file CSV (formato Cashew)
- Storico delle importazioni con data e numero di transazioni
- **Zona pericolosa**: eliminazione di tutti i dati importati (con doppia conferma), preservando la pianificazione

### ⚙️ Interfaccia
- **Navigazione a schede** riordinabile via drag-and-drop con persistenza in localStorage
- **Selettore tema** con 4 opzioni:
  - *Classico* — Indigo / Pink (predefinito)
  - *Moderno* — Deep Purple / Amber
  - *Teal* — Teal / Orange
  - *Scuro* — Blue Grey / Cyan su sfondo scuro
- Tema persistente in localStorage

---

## Avvio rapido

### Prerequisiti
- [Docker Desktop](https://www.docker.com/products/docker-desktop)

### 1 — Configurazione

```bash
# Copia il file di esempio e imposta la password del database
cp .env.example .env
```

Il file `.env` contiene una sola variabile:

```env
DB_PASSWORD=la_tua_password
```

### 2 — Build e avvio

```bash
docker compose up --build -d
```

L'applicazione sarà disponibile su **http://localhost:4260**

### 3 — Primo utilizzo

1. Vai alla scheda **Importa**
2. Carica un file CSV esportato da [Cashew](https://cashewapp.web.app/)
3. Esplora le schede Dashboard, Transazioni e Categorie
4. Configura i budget mensili nella scheda **Pianificazione**

---

## Struttura del progetto

```
pf_gui/
├── backend/
│   ├── app/
│   │   ├── models/          # SQLAlchemy ORM models
│   │   ├── routers/         # FastAPI endpoints
│   │   ├── schemas/         # Pydantic schemas
│   │   └── main.py
│   ├── alembic/             # Migrazioni database
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── src/app/
│   │   ├── core/            # Services, models
│   │   ├── pages/           # Dashboard, Transactions, Savings, Planning, Categories, Import
│   │   └── shared/          # Componenti riutilizzabili (FilterBar, KpiCard, …)
│   ├── Dockerfile
│   └── nginx.conf
├── db/
│   └── init/                # Script SQL di inizializzazione
├── docker-compose.yml
└── .env.example
```

---

## API Backend

La documentazione interattiva delle API è disponibile su **http://localhost:8000/docs** (Swagger UI) una volta avviata l'applicazione.

---

## Variabili d'ambiente

| Variabile | Default | Descrizione |
|-----------|---------|-------------|
| `DB_PASSWORD` | `devpassword` | Password PostgreSQL |

---

## Licenza

Progetto ad uso personale.
