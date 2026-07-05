# JobPilot AI — Deployment Guide

## Phase 1 — Local Development

### Prerequisites
- Node.js 18+
- PostgreSQL 16 (local)
- Redis 7 (local)
- A Gemini API key: https://aistudio.google.com/app/apikey

### Steps

```bash
# 1. Clone / unzip project
cd jobpilot

# 2. Install dependencies
npm install

# 3. Configure environment
cp .env.example .env.local
# Edit .env.local — set GEMINI_API_KEY, NEXTAUTH_SECRET, etc.
# For local dev:
#   DATABASE_URL=postgresql://your_user:your_pass@localhost:5432/jobpilot
#   REDIS_URL=redis://localhost:6379

# 4. Run database migrations
npx prisma migrate dev --name init

# 5. Seed initial user + sample data
npx tsx prisma/seed.ts

# 6. Start dev server
npm run dev
```

Open http://localhost:3000
Login: admin@jobpilot.local / jobpilot123

### Run background worker (separate terminal)
```bash
npx tsx src/lib/queue/worker.ts
```

### Trigger manual job ingestion
```bash
npx tsx src/lib/ingestion/run.ts
```

---

## Phase 1 — Docker (Local or VPS)

### 1. Configure environment
```bash
cp .env.example .env
# Set all values in .env:
#   GEMINI_API_KEY=your_key
#   NEXTAUTH_SECRET=$(openssl rand -base64 32)
#   NEXTAUTH_URL=http://YOUR_VPS_IP:3000 (or https://your.domain.com)
#   GREENHOUSE_BOARDS=stripe,vercel   # optional
#   LEVER_SITES=netflix               # optional
#   ASHBY_BOARDS=linear               # optional
```

### 2. Build and start
```bash
docker compose build
docker compose up -d
```

### 3. Run migrations + seed
```bash
docker compose run --rm migrate
docker compose exec app npx tsx prisma/seed.ts
```

### 4. Trigger first job ingestion
```bash
docker compose exec app npx tsx src/lib/ingestion/run.ts
```

Open http://YOUR_VPS_IP:3000

---

## Hetzner VPS Setup (Recommended: CX21 / CPX21)

```bash
# 1. Create a CX21 server (2 vCPU, 4GB RAM, Ubuntu 22.04)
#    at: https://console.hetzner.cloud

# 2. SSH in and install dependencies
ssh root@YOUR_VPS_IP

apt update && apt upgrade -y
curl -fsSL https://get.docker.com | sh
apt install -y make git nginx certbot python3-certbot-nginx

# 3. Clone or upload the project
git clone https://github.com/YOUR_USERNAME/jobpilot.git /opt/jobpilot
cd /opt/jobpilot

# 4. Configure .env
cp .env.example .env
nano .env  # Fill in GEMINI_API_KEY, NEXTAUTH_SECRET, NEXTAUTH_URL

# 5. Build and start
docker compose build
docker compose up -d
docker compose run --rm migrate
docker compose exec app npx tsx prisma/seed.ts

# 6. Setup Nginx reverse proxy (optional, for port 80/443)
cat > /etc/nginx/sites-available/jobpilot << 'EOF'
server {
    listen 80;
    server_name your.domain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_cache_bypass $http_upgrade;
    }
}
EOF

ln -s /etc/nginx/sites-available/jobpilot /etc/nginx/sites-enabled/
nginx -t && systemctl reload nginx

# 7. SSL (if you have a domain)
certbot --nginx -d your.domain.com
```

---

## Hostinger VPS Setup

Same as Hetzner. Hostinger VPS plans that work well:
- KVM 2 (2 vCPU, 8GB RAM) — comfortable headroom
- KVM 1 (1 vCPU, 4GB RAM) — works, swap recommended

```bash
# Enable swap on Hostinger KVM 1
fallocate -l 2G /swapfile
chmod 600 /swapfile
mkswap /swapfile
swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab
```

---

## Adding Company Job Boards

### Greenhouse
Find a company's board token from their careers URL:
`https://boards.greenhouse.io/BOARDTOKEN` → use BOARDTOKEN

```env
GREENHOUSE_BOARDS=stripe,vercel,shopify,airbnb,notion
```

### Lever
From URL: `https://jobs.lever.co/SITETOKEN` → use SITETOKEN

```env
LEVER_SITES=netflix,twitter,coinbase
```

### Ashby
From URL: `https://jobs.ashbyhq.com/BOARDNAME` → use BOARDNAME

```env
ASHBY_BOARDS=linear,retool,loom
```

Then re-run ingestion:
```bash
make ingest
# or
docker compose exec app npx tsx src/lib/ingestion/run.ts
```

---

## Monitoring / Maintenance

```bash
# View logs
make logs

# Restart services
make restart

# Open Postgres
make psql

# Manual ingestion
make ingest

# Update to new version
git pull
docker compose build
docker compose up -d
docker compose run --rm migrate
```

---

## Default Credentials (change these!)

```
Email:    admin@jobpilot.local
Password: jobpilot123
```

Change in .env:
```env
SEED_EMAIL=your@email.com
SEED_PASSWORD=YourSecurePassword123
```
Then re-seed:
```bash
docker compose exec app npx tsx prisma/seed.ts
```
