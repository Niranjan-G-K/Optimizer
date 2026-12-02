# SmartCart – Project Status

Last Updated: 2026-12-02

## Final Implementation Status
- **Frontend (`frontend/`)**: React 19 + Vite + TypeScript + Tailwind CSS v4 with Landing Page, Catalogue (search, category/brand/sort/stock filters, SVG product visuals, 4-store sample price badges), 4-Platform Comparison Page, Unified Cart Drawer, Sign-In/Register Modal (JWT), **AI Meal & List-to-Cart Copilot Modal** (`AiCopilotModal.tsx`), and **Smart Shopping Strategy Dashboard** (`OptimizerPage.tsx` with Pareto mode switcher for Cheapest / Express / Eco, KPI summary, complete cost breakdown, visual comparison chart, strategy explanation, MOV intelligence, AI substitution accept/reject, and loading/empty/error/no-valid-plan states).
- **Backend API (`backend/`)**: Node.js + Express + TypeScript + Prisma ORM with JWT + `bcryptjs` authentication (`/api/auth/register`, `/api/auth/login`, `/api/auth/me`), Zod input validation, `helmet` security headers, allowlisted `CORS_ORIGINS`, `express-rate-limit`, `/api/copilot/plan`, `/api/cart/bulk-add`, `/api/optimize` (`mode: cheapest|express|eco`), and `/api/substitutions`.
- **Database (`backend/prisma/`)**: PostgreSQL schema (`User`, `Platform`, `Product`, `PlatformListing`, `ProductAlternative`, `Cart`, `CartItem`) + sample seed script (`39` products, `4` platforms, `12` alternative mappings, starter cart).
- **Cart Optimization Engine (`optimizer/`)**: Python + FastAPI + Google OR-Tools CP-SAT (`port 8001`) supporting **Multi-Objective Pareto Modes** (`cheapest`, `express`, `eco`) alongside delivery fees, free-delivery thresholds, handling charges, item discounts, promo discounts, MOV constraints, and Minimum Order Intelligence (`ADD_ON` vs. `SWITCH_PLATFORM`).
- **AI Product Substitution & Copilot Service (`substitution/`)**: Modular Python + FastAPI (`port 8002`) using open-source FastEmbed (`BAAI/bge-small-en-v1.5`) ONNX embeddings (with TF-IDF offline fallback) for 4-tier attribute-guarded product substitution (`POST /substitute`) and natural-language Meal/List-to-Cart semantic matching with budget awareness (`POST /copilot`).
- **Docker & Environment Config**: Dockerfiles for `frontend/`, `backend/`, `optimizer/`, `substitution/`, `.dockerignore` files, root `.env.example`, `backend/.env.example`, and complete `docker-compose.yml`.

## Test Results
- **Optimizer Unit Tests (`optimizer/tests/test_solver.py`)**: **13/13 passed** (`pytest tests -v`, `2.70s`).
- **Substitution & Copilot Unit Tests (`substitution/tests/`)**: **10/10 passed** (`pytest tests -v`, `3.64s` — 5 substitution + 5 AI Copilot tests including single-dish companion expansion).
- **Backend Integration Tests (`backend/tests/api.test.ts`)**: **7/7 passed** (`vitest run`, `6.59s`) covering platforms, catalogue filters, product comparison, full MOV + AI substitution + Pareto optimization lifecycle, AI Copilot meal planning + bulk-add, JWT/bcrypt auth, and input/CORS/404 edge cases.
- **Builds**: `backend` `tsc` and `frontend` `tsc -b && vite build` (`6.04s`) both succeeded cleanly.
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
- **No Automated Browser UI Suite**: API, solver, substitution, copilot, and build checks are automated; Playwright browser E2E tests remain a future addition.
