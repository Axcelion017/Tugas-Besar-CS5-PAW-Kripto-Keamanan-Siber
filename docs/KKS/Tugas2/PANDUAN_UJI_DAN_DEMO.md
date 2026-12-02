# Panduan Pengujian & Demonstrasi Lintas OS (macOS & Windows) — JagaMedis

Panduan ini disusun agar **pengguna macOS maupun pengguna Windows 10/11** (dosen penguji, asisten lab, rekan tim, atau pengembang baru) dapat menyiapkan, menguji aplikasi **JagaMedis (`v0.3.5`)**, serta memverifikasi seluruh kriteria **Tugas 1 (`sec-0.1`)** dan **Tugas 2 (`sec-0.2`)** dengan mudah tanpa hambatan perbedaan sistem operasi.

---

## 0. Ringkas: Perbedaan Peran VM vs Docker

1. **VM Ubuntu 22.04 LTS (`jagamedis-vm`)** adalah **mesin server (Host OS)** ber-kernel Linux dan `systemd` mandiri. Digunakan untuk membuktikan pengerasan OS server: **SSH hanya kunci publik (`PermitRootLogin no`, `PasswordAuthentication no`), firewall `ufw`, parameter kernel `sysctl`, dan audit Lynis ($\ge 70$)**.
2. **Docker (`gateway`, `app`, `db`)** adalah **pembungkus layanan aplikasi** di atas kernel Linux. Digunakan untuk membuktikan **eksekusi non-root (`USER node` UID 1000, `postgres` UID 70, `nginx` UID 101), pembatasan hak kernel (`cap_drop: ALL`), isolasi port (`app` dan `db` tidak dipublikasikan), pemindaian kerentanan Trivy (`0 CRITICAL`), serta SBOM CycloneDX**.

> Untuk penjelasan mendalam konsep VM vs Docker, simulasi VMware Fusion/Workstation, dan alur deployment *staging/rilis* hingga HTTPS aktif, lihat **[PANDUAN_VM_DOCKER_DAN_DEPLOYMENT.md](../PANDUAN_VM_DOCKER_DAN_DEPLOYMENT.md)**.

---

## 1. Prasyarat & Instalasi Perkakas per Sistem Operasi

### 1.1 Pengguna macOS (Terminal `zsh` + Homebrew)
```bash
# Pasang Node.js 24, PostgreSQL 17, Trivy, dan Lima (VM Linux via Apple Virtualization)
brew install node@24 postgresql@17 trivy lima
brew install --cask docker

# Jalankan layanan PostgreSQL lokal & Docker Desktop
brew services start postgresql@17
open -a Docker
```

### 1.2 Pengguna Windows 10 / 11 (PowerShell Administrator + WSL2 / Git Bash)
```powershell
# 1. Pasang Node.js LTS, Git, PostgreSQL 17, Docker Desktop, Trivy, & Multipass (VM Ubuntu)
winget install OpenJS.NodeJS.LTS Git.Git PostgreSQL.PostgreSQL.17 Docker.DockerDesktop AquaSecurity.Trivy Canonical.Multipass

# 2. (Direkomendasikan) Aktifkan WSL2 agar Docker Desktop berjalan optimal & bisa menjalankan skrip .sh
wsl --install -d Ubuntu-22.04
```
- Buka **Docker Desktop** dari Start Menu dan pastikan statusnya *Engine Running*.
- Saat kloning repositori di Windows, `.gitattributes` di proyek ini otomatis menjaga seluruh berkas `*.sh` tetap berformat `LF` (tidak berubah menjadi `CRLF`).

---

## 2. Verifikasi Cepat Satu Perintah (5 Pilar Tugas 2 KKS)

- **macOS (Terminal)** atau **Windows (Git Bash / WSL2 Ubuntu)**:
  ```bash
  ./scripts/verify-hardening.sh
  ```
- Skrip ini otomatis mendeteksi lingkungan VM (**Lima** di macOS, **Multipass** di Windows/macOS, atau **Linux/VMware/WSL2** langsung) dan memverifikasi sekaligus:
  1. **20/20 uji akses RBAC & Anti-BOLA seimbang** (`10 Positif vs 10 Negatif`);
  2. **Status VM `jagamedis-vm`**, output `sudo sshd -T | grep -E 'passwordauthentication|permitrootlogin'`, dan skor `Lynis >= 70`;
  3. **Konfigurasi `Dockerfile` & `docker-compose.yml`** (`USER node`, `cap_drop: ALL`, `no-new-privileges:true`, serta memastikan `app` & `db` tidak mempublikasikan `ports:`);
  4. **Hasil Trivy (`0 CRITICAL`)** dan validitas **SBOM CycloneDX (`237` komponen)**;
  5. **Kelengkapan 6 berkas bukti** di direktori `security/`.

---

## 3. Alur Pengujian & Demo Langkah-demi-Langkah (macOS & Windows)

### Tahap A — Menjalankan Aplikasi Web & Menguji 4 Peran di Browser

1. **Kloning, pasang dependensi, dan buat berkas `.env`**:
   - **macOS / Linux / WSL2 / Git Bash**:
     ```bash
     npm install
     cp .env.example .env
     ```
   - **Windows PowerShell**:
     ```powershell
     npm install
     Copy-Item .env.example .env
     ```
2. Edit `.env` dan sesuaikan `DATABASE_URL` serta `POSTGRES_PASSWORD` dengan PostgreSQL 17 lokal Anda, lalu jalankan migrasi, seeder, dan server dev (perintah identik di macOS & Windows):
   ```bash
   npx prisma migrate deploy
   npx prisma db seed
   npm run dev
   ```
3. Buka **`http://localhost:3000/login`** di browser dan uji 4 akun sintetis berikut:

| Peran | Username | Kata Sandi | Wilayah yang Diizinkan |
| :--- | :--- | :--- | :--- |
| **Pasien** | `budi` | `patient123` | `/pasien/*` (Booking, RME Terenkripsi, Consent 1-Click Revoke, Audit Inbox) |
| **Staf Nakes** | `suster_maya` | `nurse123` | `/staf/*` (Admisi Check-In, Triase Fisik, Assign DPJP ber-PIN 6-digit) |
| **Dokter DPJP** | `dr_andi` | `doctor123` | `/nakes/*` (Antrean, Pemeriksaan SOAP AEAD, Lookup NIK BOLA Guard, Offline Sync) |
| **Admin Regulator** | `admin` | `admin123` | `/admin/*` (e-KYC/e-KYD, Master Faskes + Kill-Switch, SIEM Monitor) |

4. **Uji Akses Negatif di Browser**:
   - Buka tab *Incognito* tanpa login lalu buka `http://localhost:3000/admin/siem-monitor` $\rightarrow$ ditolak dan dialihkan ke `/login` oleh `proxy.ts`.
   - Login sebagai `budi` (Pasien), lalu coba akses endpoint Admin atau data pasien lain $\rightarrow$ diblokir `403 Forbidden` dan tercatat sebagai `IDOR_BLOCKED` pada `/admin/siem-monitor`.

---

### Tahap B — Demo Kriteria 1 (Uji Akses Seimbang & Bukti Bcrypt)

1. **Jalankan 20 tes akses nyata (`10 Positif vs 10 Negatif`)** — identik di macOS & Windows PowerShell:
   ```bash
   npx vitest run tests/access-control.test.ts --reporter=verbose
   ```
2. **Tunjukkan bukti hash Bcrypt (`$2b$10$`) pada database PostgreSQL (tanpa membuka data nyata)**:
   - **macOS / Linux / Git Bash / WSL2**:
     ```bash
     npx tsx -e 'import "dotenv/config"; import { prisma } from "./lib/db/prisma"; prisma.user.findMany({ where: { id: { in: ["P-101","DOC-01","STF-01","ADM-01"] } }, select: { id: true, username: true, role: true, passwordHash: true } }).then(r => { r.forEach(u => console.log(u.id, u.username, u.role, "len="+u.passwordHash.length, u.passwordHash.slice(0,48)+"************")); return prisma.$disconnect(); });'
     ```
   - **Windows PowerShell**:
     ```powershell
     npx tsx -e "import 'dotenv/config'; import { prisma } from './lib/db/prisma'; prisma.user.findMany({ where: { id: { in: ['P-101','DOC-01','STF-01','ADM-01'] } }, select: { id: true, username: true, role: true, passwordHash: true } }).then(r => { r.forEach(u => console.log(u.id, u.username, u.role, 'len='+u.passwordHash.length, u.passwordHash.slice(0,48)+'************')); return prisma.$disconnect(); });"
     ```

---

### Tahap C — Demo Kriteria 2a (Hardening VM Ubuntu `jagamedis-vm`)

#### Jalur macOS (Lima / Apple Virtualization `vz`)
```bash
# 1. Buat & perkeras VM otomatis (jika belum ada)
./scripts/setup-vm.sh

# 2. Buktikan kernel Linux & systemd PID 1 (VM asli, bukan container)
limactl shell jagamedis-vm -- uname -a
limactl shell jagamedis-vm -- ps -p 1 -o comm=

# 3. Perintah wajib rubrik SSH (keduanya wajib 'no')
limactl shell jagamedis-vm -- sudo sshd -T | grep -E 'passwordauthentication|permitrootlogin'

# 4. Cek Firewall UFW & skor Lynis sebelum vs sesudah
limactl shell jagamedis-vm -- sudo ufw status verbose
grep -E "Hardening index|Tests performed" security/lynis-before.txt security/lynis-after.txt
```

#### Jalur Windows 10/11 (Pilihan A: Multipass for Windows)
```powershell
# 1. Buat VM Ubuntu 22.04 LTS
multipass launch 22.04 --name jagamedis-vm --cpus 2 --memory 2G --disk 8G

# 2. Pasang Lynis & ambil baseline sebelum hardening
multipass exec jagamedis-vm -- sudo bash -c "apt-get update -qq && apt-get install -y -qq lynis openssh-server"
multipass exec jagamedis-vm -- sudo lynis audit system --no-colors --quick | Out-File -Encoding utf8 security/lynis-before.txt

# 3. Salin & jalankan skrip hardening OS
multipass transfer scripts/harden-os.sh jagamedis-vm:/tmp/harden-os.sh
multipass exec jagamedis-vm -- sudo bash /tmp/harden-os.sh

# 4. Verifikasi SSH (wajib keduanya 'no') & ambil hasil Lynis sesudah hardening
multipass exec jagamedis-vm -- sudo sshd -T | Select-String -Pattern "passwordauthentication|permitrootlogin"
multipass exec jagamedis-vm -- sudo lynis audit system --no-colors --quick | Out-File -Encoding utf8 security/lynis-after.txt
Select-String -Path security/lynis-before.txt,security/lynis-after.txt -Pattern "Hardening index"
```
*(Alternatif untuk Windows: gunakan **VMware Workstation** dengan ISO Ubuntu Server 22.04 **AMD64**; panduan lengkapnya tersedia di [PANDUAN_VM_DOCKER_DAN_DEPLOYMENT.md](../PANDUAN_VM_DOCKER_DAN_DEPLOYMENT.md#3-simulasi-server-mandiri-di-vmware-fusion-macos--vmware-workstation-windows)).*

---

### Tahap D — Demo Kriteria 2b (Hardening Container Non-Root & Isolasi Port)

1. **Verifikasi citra berjalan sebagai pengguna non-root (`uid=1000(node)`)** — identik di macOS & Windows:
   ```bash
   docker build -f Dockerfile -t jagamedis:sec-0.2 .
   docker run --rm jagamedis:sec-0.2 id
   ```
2. **Validasi `docker-compose.yml` (port `app` & `db` tidak dipublikasikan, `cap_drop: ALL`)**:
   - **macOS / Linux / Git Bash / WSL2**:
     ```bash
     POSTGRES_PASSWORD=demo_verify_only docker compose config --quiet && echo "OK: docker-compose.yml valid"
     grep -nE "user:|ports:|expose:|cap_drop:|no-new-privileges" docker-compose.yml
     ```
   - **Windows PowerShell**:
     ```powershell
     $env:POSTGRES_PASSWORD="demo_verify_only"; docker compose config --quiet; if ($?) { "OK: docker-compose.yml valid" }
     Select-String -Path docker-compose.yml -Pattern "user:|ports:|expose:|cap_drop:|no-new-privileges"
     ```
3. *(Opsional)* Menjalankan stack container penuh dan mengakses via reverse proxy non-root `gateway`:
   ```bash
   docker compose up -d
   docker compose ps
   curl -i http://127.0.0.1:8080/api/health
   docker compose down
   ```

---

### Tahap E — Demo Kriteria 3 (Pemindaian Trivy Sebelum–Sesudah & SBOM)

- **macOS / Linux / Git Bash / WSL2**:
  ```bash
  grep -E "^Total:|jagamedis:v0.1-before" security/image-scan-before.txt
  trivy image --severity CRITICAL,HIGH jagamedis:sec-0.2
  node -e 'const s=require("./security/sbom.cdx.json"); console.log(s.bomFormat, s.specVersion, "komponen:", s.components.length);'
  ```
- **Windows PowerShell**:
  ```powershell
  Select-String -Path security/image-scan-before.txt -Pattern "^Total:|jagamedis:v0.1-before"
  trivy image --severity CRITICAL,HIGH jagamedis:sec-0.2
  node -e "const s=require('./security/sbom.cdx.json'); console.log(s.bomFormat, s.specVersion, 'komponen:', s.components.length);"
  ```

---

## 4. Troubleshooting Umum Lintas OS (macOS & Windows)

| Kendala yang Sering Ditemui | OS | Penyebab & Solusi Cepat |
| :--- | :---: | :--- |
| Error `$'\r': command not found` saat menjalankan skrip `.sh` | Windows | Akhiran baris `CRLF` dari Git Windows. Pastikan `.gitattributes` aktif lalu jalankan `git checkout -- scripts/` atau konversi dengan `sed -i 's/\r$//' scripts/*.sh` di Git Bash/WSL2. |
| `failed to connect to the docker API` / `dockerDesktopLinuxEngine` | macOS & Windows | Aplikasi **Docker Desktop** belum dinyalakan. Buka Docker Desktop hingga ikon berstatus *Running*, lalu ulangi perintah. |
| `exec failed: ssh connection failed: No route to host` pada Multipass | macOS Sequoia/Tahoe | Kebijakan *macOS Local Network Privacy* memblokir subnet bridge `192.168.x.x`. Gunakan `./scripts/setup-vm.sh` (**Lima `vz`**) yang memakai SSH loopback `127.0.0.1`. |
| Bentrok port `5432` saat PostgreSQL lokal sudah berjalan | Windows & macOS | Pada `docker-compose.yml` kita, container `db` memakai `expose: 5432` (tidak dipublikasikan ke host), sehingga **tidak akan bentrok** dengan PostgreSQL lokal host. |
| Enkripsi Web Crypto API tidak berjalan saat membuka lewat IP VM (`http://192.168.x.x:8080`) | macOS & Windows | Aturan bawaan browser (*W3C Secure Context*): `window.crypto.subtle` hanya aktif di `http://localhost`, `http://127.0.0.1`, atau `https://`. Gunakan *SSH Tunnel* `ssh -N -L 8080:127.0.0.1:8080 user@IP_VM` lalu buka **`http://localhost:8080`**. |

---

## 5. Peta Berkas Penting untuk Pemeriksaan Dosen

| Kebutuhan Evaluasi | Lokasi Berkas |
| :--- | :--- |
| **Tugas 1 (`sec-0.1`) — Inventaris Aset, DFD, STRIDE, Risk Register** | `docs/KKS/Security/{asset-inventory,dfd,threat-model,risk-register}.md` |
| **Tugas 2 (`sec-0.2`) — Bukti Uji Akses, Lynis, Trivy, SBOM** | `security/{access-tests.md,lynis-before.txt,lynis-after.txt,image-scan-before.txt,image-scan-after.txt,sbom.cdx.json}` |
| **Laporan Lengkap & Panduan Demo Lintas OS** | `docs/KKS/Tugas2/LaporanTugas2_KKS.md` & `docs/KKS/Tugas2/PANDUAN_UJI_DAN_DEMO.md` |
| **Konsep VM vs Docker, VMware, & Alur Staging/Rilis** | `docs/KKS/PANDUAN_VM_DOCKER_DAN_DEPLOYMENT.md` |
| **Skrip Otomatisasi VM & Verifikasi 5 Pilar** | `scripts/setup-vm.sh`, `scripts/harden-os.sh`, `scripts/verify-hardening.sh` |
| **Konfigurasi Container Hardened & Baseline** | `Dockerfile`, `docker-compose.yml`, `docker/nginx-unprivileged.conf`, `docker/Dockerfile.before` |
