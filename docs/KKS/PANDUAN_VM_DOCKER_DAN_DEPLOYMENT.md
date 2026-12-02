# Panduan Memahami VM vs Docker & Alur Deployment Staging / Rilis — JagaMedis

Dokumen ini menjadi referensi mandiri untuk memahami **perbedaan fungsi Virtual Machine (VM) dan Docker Container**, mengapa keduanya digunakan bersama pada **JagaMedis (`v0.3.5`)**, serta **langkah nyata menjalankan aplikasi dari server kosong (*staging* maupun *rilis/production*) hingga siap dipakai pengguna**.

---

## 1. Memahami Fungsi VM vs Docker (Analogi Gedung vs Ruangan Steril)

Bayangkan Anda sedang membangun rumah sakit fisik:
- **Virtual Machine (VM)** adalah **gedung server utuh** (mesin Linux mandiri).
- **Docker Container** adalah **ruangan-ruangan steril terisolasi di dalam gedung tersebut** tempat tiap layanan berjalan.

### 1.1 Perbandingan Teknis

| Aspek | Virtual Machine (VM — Ubuntu 22.04/24.04 LTS / VPS Cloud) | Docker Container (`gateway`, `app`, `db`) |
| :--- | :--- | :--- |
| **Apa yang Dijalankan** | Sistem operasi & kernel Linux lengkap (`systemd` PID 1, alamat IP server, firewall `ufw`, parameter kernel `sysctl`, daemon `sshd`). | Proses aplikasi & dependensinya (`Nginx`, `Node.js 24 + Next.js`, `PostgreSQL 17`) terisolasi lewat *Linux namespaces* & *cgroups* di atas kernel milik VM. |
| **Kapan Kita Mendapatkannya** | Ketika menyewa **VPS** di penyedia cloud (DigitalOcean, AWS EC2, GCP Compute Engine, IDCloudHost) untuk *staging* atau *rilis*. | Ketika kita membangun citra dari `Dockerfile` dan menjalankan `docker compose up -d` di dalam VM tersebut. |
| **Fokus Keamanan** | Mengunci pintu luar gedung server: SSH hanya kunci publik (`PasswordAuthentication no`), login `root` mati (`PermitRootLogin no`), firewall `ufw` (*default deny*), `fail2ban`, `auditd`, dan audit **Lynis ($\ge 70$)**. | Mengunci tiap ruangan layanan: berjalan non-root (`USER node` UID 1000, `postgres` UID 70, `nginx` UID 101), membuang hak kernel (`cap_drop: ALL`, `no-new-privileges`), menyembunyikan port `app` (`3000`) & `db` (`5432`) dari publik, serta bebas CVE (**Trivy 0 Critical**) & terdokumentasi di **SBOM CycloneDX**. |

### 1.2 Mengapa Butuh Keduanya Sekaligus?
1. **Tanpa Docker (hanya VM)**: Anda harus menginstal Node.js, PostgreSQL, dan Nginx secara manual langsung di OS VM. Risiko *"di laptop jalan, di server error"* sangat tinggi, dan bila aplikasi web ditembus celah keamanan, penyerang langsung masuk ke sistem operasi utama.
2. **Dengan VM + Docker**:
   - **Konsistensi lingkungan 100%**: Versi `Node 24 Alpine` dan `PostgreSQL 17` di laptop sama persis dengan yang berjalan di server *staging* maupun *rilis*.
   - **Pembatasan dampak (*Blast Radius*)**: Jika satu container bermasalah, penyerang tetap terkurung pada user non-root tanpa *capabilities* dan tanpa akses langsung ke host VM maupun jaringan database.

### 1.3 Mengapa di Laptop macOS Lokal Tampak Terpisah (`Lima VM` vs `Docker Desktop`)?
- Sistem operasi **macOS bukan Linux**, sehingga **Docker Desktop** sebenarnya sudah menjalankan mini-VM Linux ringan di belakang layar.
- Menjalankan Docker lagi di dalam VM Lima pada laptop pengembangan akan menimbulkan *nested virtualization* yang berat di RAM. Oleh karena itu:
  - **Di Laptop Lokal (Pengembangan & Demo KKS)**: **Lima (`jagamedis-vm`)** dipakai untuk membuktikan pengerasan OS Server Linux (SSH, UFW, Sysctl, Lynis $\ge 70$), sementara **Docker Desktop** dipakai untuk membangun, memindai Trivy/SBOM, dan menguji isolasi container.
  - **Di Server *Staging* / *Rilis* (VPS Cloud)**: Anda cukup menyewa **1 VM Ubuntu**, memperkeras OS-nya, lalu menginstal **Docker Engine langsung di dalam VM tersebut** untuk menjalankan `gateway`, `app`, dan `db`.

---

## 2. Alur Nyata Setup *Staging* & *Rilis (Production)* dari Nol hingga Siap Pakai

```mermaid
flowchart LR
    S1["1. Sewa VM (VPS Ubuntu)\n& Arahkan DNS Domain"] --> S2["2. Hardening OS VM\n(harden-os.sh + Docker Engine)"]
    S2 --> S3["3. Clone Repo &\nAtur Rahasia .env"]
    S3 --> S4["4. Build & Jalankan Stack\n(docker compose up -d)"]
    S4 --> S5["5. Migrasi Skema DB\n(prisma migrate deploy)"]
    S5 --> S6["6. Pasang HTTPS (TLS)\n& Cek /api/health"]
```

### Langkah 1 — Siapkan Server VM (VPS) & Domain
1. Buat 1 VM **Ubuntu 22.04 atau 24.04 LTS** di penyedia cloud (spesifikasi awal memadai: `2 vCPU`, `2–4 GB RAM`, `25 GB SSD`).
2. Masukkan **SSH Public Key** laptop Anda (`~/.ssh/id_ed25519.pub`) saat pembuatan VM agar login tidak memakai kata sandi.
3. Arahkan *DNS A Record* domain Anda ke IP publik VM:
   - *Staging*: `staging.jagamedis.id` $\rightarrow$ `<IP_PUBLIK_VM>`
   - *Rilis*: `app.jagamedis.id` $\rightarrow$ `<IP_PUBLIK_VM>`

### Langkah 2 — Perkeras OS VM & Pasang Docker Engine
Masuk ke VM lewat SSH (`ssh ubuntu@<IP_PUBLIK_VM>`), lalu jalankan pengerasan OS server menggunakan [scripts/harden-os.sh](../../scripts/harden-os.sh) dan pasang Docker Engine:

```bash
# 1. Jalankan hardening OS (SSH key-only, no root login, UFW 22/80/443, sysctl, fail2ban, auditd)
sudo bash harden-os.sh

# Verifikasi SSH sudah terkunci (wajib keduanya 'no')
sudo sshd -T | grep -E 'passwordauthentication|permitrootlogin'

# 2. Pasang Docker Engine & Docker Compose plugin di dalam VM
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker "$USER"

# Keluar dan masuk ulang SSH agar grup docker aktif
exit
```

### Langkah 3 — Tarik Kode Proyek & Konfigurasi `.env`
Login kembali ke VM, kloning repositori, lalu salin [.env.example](../../.env.example) menjadi `.env`:

```bash
git clone https://github.com/Axcelion017/<nama-repo-jagamedis>.git jagamedis
cd jagamedis
cp .env.example .env
nano .env
```

Perbedaan pengaturan `.env` antara **Staging** dan **Rilis (Production)**:

| Variabel `.env` | Nilai di *Staging* (Server Uji Tim/Dosen) | Nilai di *Rilis / Production* |
| :--- | :--- | :--- |
| `POSTGRES_USER` | `jagamedis_staging` | `jagamedis_prod` |
| `POSTGRES_PASSWORD` | Password acak kuat (`openssl rand -hex 24`) | Password acak kuat berbeda (`openssl rand -hex 32`) |
| `POSTGRES_DB` | `jagamedis_staging` | `jagamedis_prod` |
| `NEXT_PUBLIC_ENABLE_DEMO_LOGIN` | `"true"` *(tombol Quick Demo 4 peran aktif untuk QA)* | `"false"` *(tombol demo dimatikan demi keamanan)* |

### Langkah 4 — Bangun & Jalankan Stack Container (`gateway`, `app`, `db`)
Jalankan komposisi [docker-compose.yml](../../docker-compose.yml) dan [Dockerfile](../../Dockerfile):

```bash
docker compose up -d --build
```

Yang berjalan otomatis di dalam VM:
1. **`db` (`postgres:17-alpine`, UID 70)**: Menyala pada jaringan internal `resilio_internal_net`, port `5432` **tidak** dipublikasikan ke internet.
2. **`app` (`jagamedis:sec-0.2`, UID 1000 `node`)**: Dibangun multi-stage, terhubung ke `db:5432`, memverifikasi kesehatan via `GET /api/health`, dan port `3000` **tidak** dipublikasikan ke internet.
3. **`gateway` (`nginxinc/nginx-unprivileged:alpine`, UID 101)**: Mendengarkan hanya di `127.0.0.1:8080` pada host VM dan meneruskan trafik ke `http://app:3000`.

### Langkah 5 — Inisialisasi Skema Database (`Prisma Migrate`)
Terapkan seluruh 17 tabel & relasi `onDelete: Restrict` dari [prisma/schema.prisma](../../prisma/schema.prisma) ke database PostgreSQL di dalam container:

```bash
# Wajib di Staging maupun Rilis: menerapkan seluruh berkas migrasi SQL
docker compose exec app node node_modules/prisma/build/index.js migrate deploy
```

- **Khusus Staging (bila butuh data uji 4 peran)**: jalankan seeder sekali dari mesin builder atau container ber-`tsx` untuk mengisi akun uji sintetis (`budi`, `suster_maya`, `dr_andi`, `admin`).
- **Khusus Rilis Nyata**: **JANGAN** menjalankan data dummy seed; buat hanya 1 akun Admin Regulator resmi pertama lalu aktifkan pendaftaran e-KYC/e-KYD nyata.

### Langkah 6 — Pasang HTTPS (TLS) & Verifikasi Siap Pakai (*Smoke Test*)
Browser mewajibkan **HTTPS (`443`)** agar **W3C Web Crypto API** (`window.crypto.subtle`) dan **PWA Service Worker** (`public/sw.js`) berfungsi pada domain publik. Cara paling praktis di VM Ubuntu adalah memakai **Caddy** (sertifikat TLS Let's Encrypt otomatis & diperbarui sendiri):

```bash
# Pasang Caddy di host VM
sudo apt-get update && sudo apt-get install -y caddy

# Arahkan domain HTTPS ke gateway Docker lokal (127.0.0.1:8080)
sudo tee /etc/caddy/Caddyfile > /dev/null << 'EOF'
staging.jagamedis.id {
    reverse_proxy 127.0.0.1:8080
}
EOF

sudo systemctl reload caddy
```

Lakukan pengecekan akhir:
```bash
# 1. Pastikan ketiga container berstatus Up / healthy
docker compose ps

# 2. Pastikan endpoint healthcheck merespons 200 OK via HTTPS
curl -i https://staging.jagamedis.id/api/health
```
Jika respons mengembalikan `HTTP/2 200` dengan `database: connected`, maka **JagaMedis** resmi siap digunakan.

---

## 3. Simulasi Server Mandiri di VMware Fusion (macOS) & VMware Workstation (Windows)

Jika ingin menyimulasikan 1:1 seperti server VPS sungguhan di **VMware**, seluruh stack (OS Linux + Docker Engine + `gateway`/`app`/`db`) dijalankan langsung di dalam 1 VM Ubuntu:

1. **Pilih ISO Ubuntu Server Sesuai Arsitektur CPU Host**:
   - **macOS Apple Silicon (M1/M2/M3/M4 — VMware Fusion)**: wajib memakai ISO **Ubuntu Server 22.04/24.04 LTS `ARM64`** (`aarch64`).
   - **Windows / macOS Intel (VMware Workstation / Fusion)**: memakai ISO **Ubuntu Server 22.04/24.04 LTS `AMD64`** (`x86_64`).
2. **Spesifikasi & Jaringan VM**: Atur **2 vCPU, 4 GB RAM, 20 GB Disk**, jaringan **NAT (*Share with my Mac/Host*)**, dan centang **`Install OpenSSH server`** saat instalasi Ubuntu.
3. **Salin SSH Key Sebelum Hardening** (agar tidak terkunci setelah password SSH dimatikan):
   ```bash
   # Cek IP di layar VMware: ip -4 addr show (mis. 192.168.105.130)
   # Dari Terminal macOS atau Git Bash / PowerShell Windows:
   ssh-keygen -t ed25519
   ssh-copy-id <user_vm>@192.168.105.130
   ```
4. **Hardening OS & Jalankan Docker di Dalam VMware**: Masuk via `ssh <user_vm>@192.168.105.130`, kloning repo, jalankan `sudo bash scripts/harden-os.sh`, pasang Docker Engine (`curl -fsSL https://get.docker.com | sudo sh`), salin `.env`, lalu jalankan `docker compose up -d --build` dan migrasi Prisma.
5. **Membuka Aplikasi dari Browser Host (Aturan *Secure Context* Web Crypto API)**:
   - Browser modern hanya mengaktifkan `window.crypto.subtle` (enkripsi AES-256-GCM) dan Service Worker PWA pada **`http://localhost`**, **`http://127.0.0.1`**, atau **`https://`** — bukan pada alamat IP `http://192.168.x.x` biasa.
   - Cara teraman tanpa mengubah `127.0.0.1:8080` di `docker-compose.yml` dan tanpa membuka port tambahan di UFW adalah memakai **SSH Local Port Forwarding** dari Terminal macOS atau PowerShell Windows:
     ```bash
     ssh -N -L 8080:127.0.0.1:8080 <user_vm>@192.168.105.130
     ```
   - Setelah terhubung, buka **`http://localhost:8080`** di browser host — seluruh enkripsi AES-256-GCM berjalan 100% dan port server VMware tetap tertutup rapat.

---

## 4. Cheat Sheet Operasional Harian (Update Rilis, Log, & Backup DB)

```bash
# 1. Memperbarui aplikasi saat ada kode/rilis baru di Git
cd ~/jagamedis
git pull origin main
docker compose up -d --build
docker compose exec app node node_modules/prisma/build/index.js migrate deploy

# 2. Memantau status & log aplikasi secara langsung
docker compose ps
docker compose logs -f --tail=100 app

# 3. Backup harian database PostgreSQL dari container 'db'
mkdir -p ~/backups
docker compose exec -T db pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB" | gzip > ~/backups/jagamedis_$(date +%Y%m%d_%H%M).sql.gz

# 4. Memeriksa keamanan berkala pada VM & citra Docker
sudo lynis audit system --quick | grep -E "Hardening index|Tests performed"
trivy image --severity CRITICAL,HIGH jagamedis:sec-0.2
```
