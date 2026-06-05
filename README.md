# AFL-2 Microservice Development — All About Docker Desktop
## Soal 1 — Aplikasi Web Sederhana (Login & Register)

Aplikasi web microservice sederhana untuk **register, login, dan dashboard** yang
terkoneksi ke database, dijalankan penuh menggunakan Docker.

- **Web app:** Node.js (Express) + EJS
- **Database:** PostgreSQL
- **Load balancer:** Nginx (membagi trafik ke 2 instance web)

---

## Arsitektur

```
                    ┌─────────────────┐
   Browser  ─────►  │  Nginx (LB)     │  :8080
                    │  loadbalancer   │
                    └────────┬────────┘
                             │  (round-robin)
                  ┌──────────┴──────────┐
                  ▼                     ▼
            ┌──────────┐          ┌──────────┐
            │  web1    │          │  web2    │   Node.js/Express
            └────┬─────┘          └────┬─────┘
                 └─────────┬───────────┘
                           ▼
                     ┌──────────┐
                     │   db     │   PostgreSQL
                     └──────────┘
                           │
                     [ db_data volume ]

  Semua container terhubung lewat docker network: app_network
```

---

## Cara Menjalankan

Pastikan **Docker Desktop** sudah berjalan, lalu:

```bash
docker compose up --build
```

Buka browser ke: **http://localhost:8080**

Alur:
1. `/register` — daftar dengan username, password, confirm password
2. `/login` — masuk dengan username & password
3. `/dashboard` — menampilkan username yang sedang login

Hentikan dengan `Ctrl+C`, lalu `docker compose down`.
Untuk menghapus data database: `docker compose down -v`.

---

## Pemetaan ke Kriteria Penilaian

| Kriteria | Score | Implementasi |
|---|---|---|
| Minimal 2 image (web + database) | 20 | `postgres:16-alpine` (db) + image hasil build dari `./app` (web1, web2). Plus `nginx:alpine`. |
| Dockerfile untuk build image | 20 | `app/Dockerfile` (base `node:20-alpine`). |
| Docker volume | 15 | volume `db_data` → `/var/lib/postgresql/data` (data persisten). |
| Docker network | 15 | network `app_network` (driver bridge) untuk semua service. |
| docker-compose.yml | 15 | `docker-compose.yml` menjalankan seluruh stack. |
| Load balancer | 15 | service `loadbalancer` (Nginx) round-robin ke `web1` & `web2`. |

---

## Cara Membuktikan Tiap Komponen (untuk demo / dokumentasi)

**Bukti load balancer bekerja** — refresh halaman beberapa kali, perhatikan teks
*"Dilayani oleh instance: web1 / web2"* di bawah halaman akan berganti-ganti.
Atau lewat terminal:
```bash
for i in 1 2 3 4; do curl -s http://localhost:8080/login | grep instance; done
```

> **Catatan session (penting untuk arsitektur LB):** karena trafik dibagi ke 2
> instance web, session **tidak** disimpan di memory tiap instance (kalau begitu,
> login di `web1` lalu request `/dashboard` jatuh ke `web2` akan dianggap belum
> login). Solusinya session disimpan terpusat di PostgreSQL menggunakan
> `connect-pg-simple` (tabel `session`), sehingga **semua instance berbagi session
> yang sama** dan redirect ke dashboard berfungsi konsisten apa pun instance yang
> melayani.

**Bukti network:**
```bash
docker network ls
docker network inspect afl2-docker_app_network
```

**Bukti volume (data persisten):**
```bash
docker volume ls
# Register user -> docker compose down -> docker compose up -> user masih ada
```

**Bukti image:**
```bash
docker images
docker compose ps
```

---

## Struktur Folder

```
afl2-docker/
├── docker-compose.yml
├── README.md
├── nginx/
│   └── nginx.conf
└── app/
    ├── Dockerfile
    ├── .dockerignore
    ├── package.json
    ├── server.js
    └── views/
        ├── register.ejs
        ├── login.ejs
        └── dashboard.ejs
```
