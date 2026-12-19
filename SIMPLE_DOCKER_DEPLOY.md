# Simple Docker deploy (no CI/CD, no blue-green)

One command stack: **MySQL + Redis + API + Web** from GHCR images.

---

## 1. Server requirements

- Ubuntu EC2 (or any Linux with Docker)
- Ports: **22** (SSH), **80** (website)
- Docker + Docker Compose installed

```bash
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
# log out and back in
```

---

## 2. Get code on server

```bash
sudo mkdir -p /var/www && sudo chown $USER:$USER /var/www
cd /var/www
git clone -b main https://github.com/avinashims/nodeapi.git ecommerce
cd /var/www/ecommerce
```

---

## 3. Create `.env`

```bash
cp .env.example .env
nano .env
```

**Required:**

```env
APP_PORT=80
IMAGE_TAG=latest
GITHUB_REPOSITORY=avinashims/nodeapi

MYSQL_ROOT_PASSWORD=your-strong-root-password
MYSQL_DATABASE=ecommerce_db
MYSQL_USER=ecom_user
MYSQL_PASSWORD=your-strong-db-password

JWT_SECRET=long-random-secret
CLIENT_URL=http://YOUR_EC2_PUBLIC_IP
ADMIN_REGISTRATION_SECRET=your-admin-secret
```

---

## 4. Login to GitHub Container Registry (once)

```bash
echo "ghp_YOUR_TOKEN" | docker login ghcr.io -u YOUR_GITHUB_USERNAME --password-stdin
```

Token needs **read:packages**.

---

## 5. Deploy

```bash
chmod +x scripts/simple-docker-deploy.sh
./scripts/simple-docker-deploy.sh
```

Or manually:

```bash
export IMAGE_TAG=latest
docker compose -f docker-compose.simple.yml pull
docker compose -f docker-compose.simple.yml up -d
```

Check:

```bash
docker compose -f docker-compose.simple.yml ps
curl http://localhost/api/health
```

Open in browser: `http://YOUR_PUBLIC_IP`

---

## 6. Update after you push new images to GHCR

On server:

```bash
cd /var/www/ecommerce
git pull origin main   # optional: get latest compose/scripts
./scripts/simple-docker-deploy.sh
```

---

## 7. Useful commands

```bash
cd /var/www/ecommerce

docker compose -f docker-compose.simple.yml logs api --tail 50
docker compose -f docker-compose.simple.yml logs web --tail 20
docker compose -f docker-compose.simple.yml restart api
docker compose -f docker-compose.simple.yml down
```

---

## 8. Create admin user

```bash
curl -X POST http://localhost/api/auth/register-admin \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Admin",
    "email": "admin@example.com",
    "password": "Password123!",
    "adminSecret": "YOUR_ADMIN_REGISTRATION_SECRET_FROM_ENV"
  }'
```

---

## Files used

| File | Role |
|------|------|
| `docker-compose.simple.yml` | Single stack, GHCR images |
| `scripts/simple-docker-deploy.sh` | pull + up |
| `.env` | Secrets (never commit) |

---

## vs blue-green / CI/CD

| | Simple | Blue-green + CI/CD |
|--|--------|---------------------|
| Downtime on update | Short restart | Minimal |
| Rollback | Pull old `IMAGE_TAG` | `rollback` script |
| Setup | Easiest | GitHub Secrets + Actions |

---

## Build images yourself (no GHCR)

If images are not on GHCR, build on server:

```bash
docker compose -f docker-compose.yml build
docker compose -f docker-compose.yml up -d
```

(`docker-compose.yml` builds locally instead of pulling.)