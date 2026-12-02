# SmartCart – Smart Grocery Price Comparison & Cart Optimizer

SmartCart is a full-stack grocery price comparison and mathematical cart optimization platform. Shoppers build a single unified grocery cart, compare prices and availability across **Blinkit**, **Zepto**, **Swiggy Instamart**, and **BigBasket**, receive **Google OR-Tools** cost-minimized purchase allocations, **Minimum Order Intelligence**, and **AI-powered product substitutions**—all gated on explicit user approval.

> **Important Sample-Data Notice:** All product prices, stock levels, delivery fees, handling charges, promo thresholds, and minimum order values in the initial seed are **realistic sample data** (`isSampleData: true`, `sourceLabel: "sample_data"`). SmartCart never scrapes third-party sites, fabricates live pricing, or places automated checkout orders.

---

## System Architecture

```mermaid
flowchart LR
    U["Web Browser (React + Vite + Tailwind)"] -->|/api/*| B["Express + TypeScript API (:4000)\nJWT/bcrypt • Zod • Helmet • Rate Limit"]
    B -->|Prisma ORM| DB[("PostgreSQL (:5433)")]
    B -->|POST /optimize| OPT["FastAPI + Google OR-Tools CP-SAT (:8001)\nCart Split + MOV Intelligence"]
    B -->|POST /substitute| SUB["FastAPI + FastEmbed BGE-small (:8002)\nSemantic + Attribute Substitution"]
```

---

## Key Features
1. **Product Catalogue & 4-Store Comparison**: Search, category pills, brand filter, sort options (`popular`, `price_asc`, `price_desc`, `savings_desc`), in-stock filter, category-themed SVG product visuals, and side-by-side 4-platform comparison cards.
2. **Unified PostgreSQL Cart**: Persistent cart with quantity steppers, guest demo sessions (`x-session-id`), and JWT + `bcrypt` authenticated user carts.
3. **Mathematical Cart Optimization (Google OR-Tools CP-SAT)**:
   - Converts all prices and fees to exact integer paise (`1 INR = 100 paise`) to prevent floating-point rounding drift.
   - Decision variables: integer units $x_{i,p} \in [0, q_i]$ of item $i$ allocated to platform $p$, platform activation $y_p \in \{0,1\}$, free-delivery threshold indicator $f_p \in \{0,1\}$, and promo threshold indicator $d_p \in \{0,1\}$.
   - Constraints: demand satisfaction $\sum_p x_{i,p} = q_i$ across in-stock platforms, and Minimum Order Value enforcement $\text{subtotal}_p \ge \text{MOV}_p \cdot y_p$.
   - Objective: minimize $\sum_p (\text{subtotal}_p + H_p y_p + D_p(y_p - f_p) - P_p d_p) \times 100 + \sum_p y_p$ (breaking exact cost ties in favor of fewer platform orders).
   - Generates both **Cheapest Valid Multi-Platform Plan** and **Cheapest Valid Single-Platform Plan** with exact rupee & percentage savings.
4. **Minimum Order Intelligence**:
   - Detects MOV shortfalls, computes exact gaps, and ranks reasonably priced category-relevant staples from the PostgreSQL catalog.
   - Filters out unnecessarily expensive fillers (`price <= shortfall + max(60, 1.25 * shortfall)`).
   - Recalculates the complete OR-Tools plan with candidate add-ons and compares **Before vs. After Add-On vs. Switch Platform**, recommending the lowest payable option while requiring explicit user approval.
5. **AI-Powered Product Substitution**:
   - Modular Python service (`substitution/`) separated from the optimization engine.
   - Encodes product attributes & descriptions with open-source **FastEmbed (`BAAI/bge-small-en-v1.5`)** ONNX dense embeddings (with deterministic TF-IDF word + character n-gram fallback when offline; zero paid LLM API calls).
   - Combines semantic similarity (`40%`) with deterministic attribute scoring (`60%`: core product type, normalized quantity/unit, brand, category, and specification compatibility) and strict variant guards (e.g., toned milk is never classified as an exact equivalent of full-cream milk).
   - Prioritizes strictly across 4 tiers:
     1. Exact product available on another platform (`CROSS_PLATFORM_EXACT`)
     2. Same brand & equivalent product with matching quantity (`SAME_BRAND_EQUIVALENT`)
     3. Equivalent product from another brand (`CROSS_BRAND_EQUIVALENT`)
     4. Similar product in the same category (`CATEGORY_SIMILAR`)
   - Users can **Accept** or **Reject** each suggestion individually; accepting updates the PostgreSQL cart and reruns OR-Tools optimization.
6. **Smart Shopping Strategy Dashboard**: Unified results page with KPI summary, complete cost breakdown (MRP, item discounts, subtotal, delivery charges, handling fees, promo discounts, final payable), visual single vs. multi-platform comparison chart, strategy selection explanation, and explicit loading, empty, error, and no-valid-plan states.

---

## Tech Stack
- **Frontend**: React 19, Vite 6, TypeScript, Tailwind CSS v4, React Router v7, Lucide Icons
- **Backend**: Node.js 22/24, Express 4, TypeScript, Zod, Prisma ORM, `bcryptjs`, `jsonwebtoken`, `helmet`, `express-rate-limit`
- **Database**: PostgreSQL 16/18
- **Optimization**: Python 3.12/3.13, FastAPI, Google OR-Tools (`cp_model` CP-SAT)
- **AI Substitution**: Python 3.12/3.13, FastAPI, FastEmbed (`BAAI/bge-small-en-v1.5`), `scikit-learn`, `numpy`

---

## Setup Instructions

### Option A: Local Development
1. **Configure Environment**:
   Copy `backend/.env.example` to `backend/.env` and set `DATABASE_URL`, `JWT_SECRET`, and `CORS_ORIGINS`.
2. **PostgreSQL + Prisma**:
   ```bash
   cd backend
   npm install
   npx prisma generate
   npx prisma db push
   npm run prisma:seed
   ```
3. **Python Optimization Service (`:8001`)**:
   ```bash
   cd optimizer
   python -m venv .venv
   .venv\Scripts\pip install -r requirements.txt
   .venv\Scripts\uvicorn app.main:app --host 127.0.0.1 --port 8001
   ```
4. **Python AI Substitution Service (`:8002`)**:
   ```bash
   cd substitution
   python -m venv .venv
   .venv\Scripts\pip install -r requirements.txt
   .venv\Scripts\uvicorn app.main:app --host 127.0.0.1 --port 8002
   ```
5. **Express Backend (`:4000`) & React Frontend (`:5173`)**:
   ```bash
   cd backend && npm run dev
   # in another terminal:
   cd frontend && npm install && npm run dev
   ```
   Open `http://127.0.0.1:5173`.

### Option B: Docker Compose
Copy `.env.example` to `.env`, set strong secrets, and run:
```bash
docker compose up --build
```
Services exposed: Frontend (`:5173`), Backend (`:4000`), Optimizer (`:8001`), Substitution (`:8002`), PostgreSQL (`:5433`).

---

## API Documentation

### Authentication (`/api/auth`)
- `POST /api/auth/register` — `{ name, email, password }` → `201` `{ token, user }` (bcrypt hashed, JWT signed)
- `POST /api/auth/login` — `{ email, password }` → `200` `{ token, user }`
- `GET /api/auth/me` — Requires `Authorization: Bearer <token>` → `200` `{ user }`

### Catalogue & Platforms
- `GET /api/platforms` — Returns 4 platforms with delivery fees, handling charges, MOV, promo rules, and `isSampleData: true`
- `GET /api/products` — Supports `?search=&category=&brand=&inStockOnly=true&sort=popular|price_asc|price_desc|savings_desc`
- `GET /api/products/:idOrSlug` — Product detail with 4-platform listings and mapped alternatives

### Unified Cart (`/api/cart`)
Supports guest sessions via `x-session-id` or authenticated users via `Authorization: Bearer <token>`:
- `GET /api/cart` — Fetch/create active cart
- `POST /api/cart/items` — `{ productId, quantity }` (`1..50`)
- `PATCH /api/cart/items/:productId` — `{ quantity }` (`0..50`; `0` removes item)
- `DELETE /api/cart/items/:productId` — Remove item
- `POST /api/cart/replace` — `{ oldProductId, newProductId, quantity? }` (user-approved swap)
- `POST /api/cart/bulk-add` — `{ items: [{ productId, quantity }] }` (bulk add approved AI Copilot items)
- `DELETE /api/cart` — Clear cart

### Optimization, AI Copilot & Substitution
- `POST /api/optimize` — `{ mode?: "cheapest" | "express" | "eco" }`; calls FastAPI OR-Tools (`8001`); returns `multi_platform`, `pareto_modes`, `single_platform_comparison`, `comparison_summary`, `mov_intelligence`, `missing_items`, `has_valid_plan`
- `POST /api/substitutions` — Calls FastAPI FastEmbed (`8002`); returns 4-tier prioritized alternatives with `match_score`, `reason`, `spec_warning`, `price_difference`, and `available_platforms`
- `POST /api/copilot/plan` — `{ prompt, budget? }`; matches natural-language meals or shopping lists semantically against the catalog with optional budget cap and explicit approval requirement

---

## Sample-Data Limitations & Future Live Integrations
- Initial prices, stock flags, and platform fee schedules are **sample datasets** stored in PostgreSQL.
- In production, replace `backend/prisma/seed.ts` ingestion with **authorized merchant catalog & pricing API adapters** (or official partner feeds) updating `PlatformListing.price`, `inStock`, `stockQty`, and `lastSyncedAt` on a scheduled worker, and configure managed PostgreSQL, HTTPS reverse proxy, and secret rotation.
