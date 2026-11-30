# SmartCart – Project Status

Last Updated: 2026-12-01

## Final Implementation Status
- **Frontend (`frontend/`)**: React 19 + Vite + TypeScript + Tailwind CSS v4 with Landing Page, Catalogue (search, category/brand/sort/stock filters, SVG product visuals, 4-store sample price badges), 4-Platform Comparison Page, Unified Cart Drawer, Sign-In/Register Modal (JWT), and Smart Shopping Strategy Dashboard (KPI summary, complete cost breakdown, visual cost comparison chart, strategy explanation, MOV intelligence, AI substitution accept/reject, and loading/empty/error/no-valid-plan states).
- **Backend API (`backend/`)**: Node.js + Express + TypeScript + Prisma ORM with JWT + `bcryptjs` authentication (`/api/auth/register`, `/api/auth/login`, `/api/auth/me`), Zod input validation across routes, `helmet` security headers, allowlisted `CORS_ORIGINS`, `express-rate-limit` on `/api` and `/api/auth`, and clean 400/401/403/404/500 error handling.
- **Database (`backend/prisma/`)**: PostgreSQL schema (`User`, `Platform`, `Product`, `PlatformListing`, `ProductAlternative`, `Cart`, `CartItem`) + sample seed script (`34` products, `4` platforms, `12` alternative mappings, starter cart).
- **Cart Optimization Engine (`optimizer/`)**: Python + FastAPI + Google OR-Tools CP-SAT (`port 8001`) minimizing total cost across delivery fees, free-delivery thresholds, handling charges, item discounts, promo discounts, and minimum order values, plus Minimum Order Intelligence (`ADD_ON` vs. `SWITCH_PLATFORM`).
- **AI Product Substitution Service (`substitution/`)**: Modular Python + FastAPI (`port 8002`) using open-source FastEmbed (`BAAI/bge-small-en-v1.5`) ONNX embeddings (with TF-IDF offline fallback) combined with deterministic attribute & specification guards across 4 prioritized tiers.
- **Docker & Environment Config**: Created Dockerfiles for `frontend/`, `backend/`, `optimizer/`, `substitution/`, `.dockerignore` files, root `.env.example`, `backend/.env.example`, and complete `docker-compose.yml`.

## Test Results
- **Optimizer Unit Tests (`optimizer/tests/test_solver.py`)**: **12/12 passed** (`pytest tests -v`, `2.09s`).
- **Substitution Unit Tests (`substitution/tests/test_substitution.py`)**: **5/5 passed** (`pytest tests -v`, `2.98s`).
- **Backend Integration Tests (`backend/tests/api.test.ts`)**: **6/6 passed** (`vitest run`, `2.39s`) covering platforms, catalogue filters, product details, full MOV + AI substitution + optimization lifecycle, JWT/bcrypt auth (register, duplicate 409, login, 401/400, `/api/auth/me`, rate-limit headers), and input/CORS/404 edge cases.
- **Builds**: `backend` `tsc` and `frontend` `tsc -b && vite build` (`4.80s`) both succeeded with zero errors.
- **Docker Config Validation**: `docker compose config --quiet` exited with `0`.

## Docker Instructions
Copy `.env.example` to `.env`, set strong secrets, ensure Docker Desktop is running, and start the full stack:
```bash
docker compose up --build
```
Exposed ports: Frontend (`5173`), Backend (`4000`), Optimizer (`8001`), Substitution (`8002`), PostgreSQL (`5433`).

## Known Limitations
- **Sample Data Only**: All platform prices, stock availability, delivery charges, handling charges, and MOV thresholds are realistic **sample data** stored in PostgreSQL. Live merchant pricing requires authorized partner API credentials.
- **Docker Runtime Verification Pending**: `docker-compose.yml` validated cleanly with `docker compose config --quiet`, but `docker compose up` could not be executed in this environment because the host Docker Desktop Linux Engine (`dockerDesktopLinuxEngine`) daemon is not running. Full-stack runtime verification was completed natively against local PostgreSQL (`5433`), FastAPI Optimizer (`8001`), FastAPI Substitution (`8002`), Express (`4000`), and Vite (`5173`).
- **No Automated Browser UI Suite**: API, solver, substitution, and build checks are automated; Playwright browser E2E tests remain a future addition.
