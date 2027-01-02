# Kebijakan Firewall, Segmentasi Jaringan & Enkripsi Transit (TLS 1.2/1.3) — JagaMedis (`sec-0.3`)

## 1. Aturan Firewall Host VM (`jagamedis-vm` — UFW Default Deny)

Diterapkan secara deklaratif melalui [`scripts/harden-os.sh`](../scripts/harden-os.sh):

| Arah | Port / Protokol | Sumber | Aksi | Tujuan Operasional |
| :--- | :--- | :--- | :--- | :--- |
| Incoming (default) | Semua port | Any | **DENY** | Prinsip *Zero-Trust Network Perimeter* |
| Outgoing (default) | Semua port | Host | **ALLOW** | Pembaruan paket keamanan & image container |
| Incoming | `22/tcp` | SSH Key-Only (`passwordauthentication no`, `permitrootlogin no`) | **LIMIT / ALLOW** | Administrasi VM terbatas via kunci publik |
| Incoming | `8443/tcp` (atau `443/tcp` prod) | Loopback / Reverse Proxy | **ALLOW** | HTTPS TLS 1.2/1.3 + HSTS melalui `gateway` |
| Incoming | `3000/tcp` & `5432/tcp` | Eksternal | **DENY (Tidak Dipublikasikan)** | `app` & `db` hanya memakai `expose:` pada bridge `resilio_internal_net` |

## 2. Segmentasi Kontainer & Enkripsi Data-in-Transit (`docker-compose.yml` + `docker/nginx-unprivileged.conf`)

- **Reverse Proxy Non-Root (`gateway`, UID 101)**:
  - Port `127.0.0.1:8080`: melayani `GET /api/health` untuk probe lokal dan mengalihkan (`301 Moved Permanently`) seluruh permintaan HTTP lain ke `https://$host:8443$request_uri`.
  - Port `127.0.0.1:8443`: menegakkan `ssl_protocols TLSv1.2 TLSv1.3`, cipher ECDHE AEAD (`AES-GCM` & `CHACHA20-POLY1305`), `Strict-Transport-Security: max-age=31536000; includeSubDomains`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `proxy_hide_header` (mencegah duplikasi header dari upstream Next.js — penutupan `VULN-04` pada `v1.0`), `server_tokens off`, dan `client_max_body_size 10m`.
- **Aplikasi (`app`, UID 1000)** & **PostgreSQL 17 (`db`, UID 70)**:
  - Terisolasi penuh di jaringan bridge internal `resilio_internal_net` tanpa `ports:` ke host.
  - Seluruh 3 container menerapkan `cap_drop: [ALL]`, `security_opt: [no-new-privileges:true]`, batas sumber daya (`mem_limit`, `cpus`, `pids_limit`), serta rotasi log `json-file` (`max-size: 10m`, `max-file: 3`).

## 3. Bukti Verifikasi Lokal (Host Pengguna)

- **Sertifikat TLS Lokal (17 Desember 2026)**: Berhasil dibangkitkan melalui `./scripts/generate-local-tls.sh` ke `.certs/server.{crt,key}` (`CN=localhost`, SAN `DNS:localhost, IP:127.0.0.1`, berlaku `Dec 17 2026 - Dec 17 2027 GMT`, dikecualikan dari Git & Docker context).
- **Port Scan Mode Pengembangan Lokal (`security/port-scan-check.txt`, `2026-12-17T14:29:51Z`)**: Saat `nmap -sT -p 3000,5432,8080,8443 127.0.0.1` dijalankan ketika Docker Desktop belum aktif, port dev host `3000` (`next dev`) dan `5432` (PostgreSQL lokal) terdeteksi terbuka, sementara `8080`/`8443` tertutup.
- **Verifikasi Mode Container Hardened (TLS 1.2/1.3 + HSTS & Isolasi Port)**: Nyalakan **Docker Desktop**, hentikan server dev lokal bila perlu, lalu jalankan `docker compose up -d --build && ./scripts/collect-kks-tugas3-evidence.sh` untuk mengisi `security/tls-check.txt` dan memverifikasi `127.0.0.1:8443 OPEN` sementara kontainer `app`/`db` tidak mempublikasikan port ke host.
