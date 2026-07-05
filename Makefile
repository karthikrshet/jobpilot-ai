.PHONY: help dev build up down setup seed logs restart ingest score shell psql

help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-18s\033[0m %s\n", $$1, $$2}'

# ── Development ───────────────────────────────────────────────
dev: ## Start local dev server (requires local Postgres + Redis)
	npm run dev

dev-worker: ## Start background worker locally
	npx tsx src/lib/queue/worker.ts

# ── Docker ────────────────────────────────────────────────────
build: ## Build all Docker images
	docker compose build --no-cache

up: ## Start all services in background
	docker compose up -d

down: ## Stop all services
	docker compose down

restart: ## Restart app + worker only
	docker compose restart app worker

# ── First-time setup ──────────────────────────────────────────
setup: ## Run migrations + seed (first time only)
	docker compose --profile setup run --rm migrate

seed: ## Seed database (creates default user)
	docker compose exec app npx tsx prisma/seed.ts

# ── Operations ────────────────────────────────────────────────
ingest: ## Trigger manual job ingestion now
	docker compose exec app npx tsx src/lib/ingestion/run.ts

score: ## Trigger match scoring for unscored jobs
	docker compose exec worker npx tsx -e "require('./src/lib/scoring/matchScore')"

logs: ## Tail app + worker logs
	docker compose logs -f app worker

logs-all: ## Tail all service logs
	docker compose logs -f

# ── Database ──────────────────────────────────────────────────
migrate: ## Run pending database migrations
	docker compose exec app npx prisma migrate deploy

migrate-dev: ## Create new migration (dev only)
	npx prisma migrate dev

# ── Debugging ─────────────────────────────────────────────────
shell: ## Open shell in app container
	docker compose exec app sh

psql: ## Open Postgres shell
	docker compose exec postgres psql -U jobpilot -d jobpilot

redis-cli: ## Open Redis CLI
	docker compose exec redis redis-cli

# ── Maintenance ───────────────────────────────────────────────
clean: ## Remove all containers and volumes (WARNING: destroys data)
	docker compose down -v --remove-orphans

update: ## Pull latest code and rebuild
	git pull origin main && make build && make up
