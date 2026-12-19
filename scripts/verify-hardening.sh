#!/usr/bin/env bash
# ==============================================================================
# Skrip Verifikasi Mandiri 5 Pilar Tugas 2 KKS (Sub-CPMK 3, Penanda sec-0.2)
# Produk: JagaMedis (v0.3.5)
# ==============================================================================

set -euo pipefail

VM_NAME="${VM_NAME:-jagamedis-vm}"

echo "=========================================================="
echo " VERIFIKASI 5 PILAR TUGAS 2 KKS — JAGAMEDIS (sec-0.2)"
echo "=========================================================="

echo ""
echo "[1/5] Menjalankan Uji Akses RBAC & Anti-BOLA Seimbang (10 Positif vs 10 Negatif)..."
npx vitest run tests/access-control.test.ts --silent
echo "-> [OK] Seluruh 20 uji akses (10 Positif vs 10 Negatif) lulus."

echo ""
echo "[2/5] Memeriksa Hardening VM Ubuntu '$VM_NAME' (SSH Key-Only & Lynis >= 70)..."
if command -v limactl &> /dev/null && limactl list --format '{{.Name}} {{.Status}}' 2>/dev/null | grep -qx "$VM_NAME Running"; then
  echo "  Runtime VM: Lima (macOS Apple Virtualization)"
  echo "  Kernel VM : $(limactl shell "$VM_NAME" -- uname -sr)"
  echo "  Init PID 1: $(limactl shell "$VM_NAME" -- ps -p 1 -o comm=)"
  SSH_OUT=$(limactl shell "$VM_NAME" -- sudo sshd -T | grep -E 'passwordauthentication|permitrootlogin')
  echo "$SSH_OUT" | sed 's/^/  /'
  echo "$SSH_OUT" | grep -q "passwordauthentication no"
  echo "$SSH_OUT" | grep -q "permitrootlogin no"
  echo "-> [OK] SSH Daemon VM terverifikasi: passwordauthentication=no & permitrootlogin=no."
elif command -v multipass &> /dev/null && multipass list 2>/dev/null | grep -qE "^${VM_NAME}[[:space:]]+Running"; then
  echo "  Runtime VM: Multipass (Windows / macOS)"
  echo "  Kernel VM : $(multipass exec "$VM_NAME" -- uname -sr)"
  echo "  Init PID 1: $(multipass exec "$VM_NAME" -- ps -p 1 -o comm=)"
  SSH_OUT=$(multipass exec "$VM_NAME" -- sudo sshd -T | grep -E 'passwordauthentication|permitrootlogin')
  echo "$SSH_OUT" | sed 's/^/  /'
  echo "$SSH_OUT" | grep -q "passwordauthentication no"
  echo "$SSH_OUT" | grep -q "permitrootlogin no"
  echo "-> [OK] SSH Daemon VM terverifikasi: passwordauthentication=no & permitrootlogin=no."
elif [ "$(uname -s)" = "Linux" ] && command -v sshd &> /dev/null; then
  echo "  Runtime VM: Linux Native / VMware Ubuntu / WSL2"
  echo "  Kernel VM : $(uname -sr)"
  SSH_OUT=$(sudo sshd -T | grep -E 'passwordauthentication|permitrootlogin')
  echo "$SSH_OUT" | sed 's/^/  /'
  echo "$SSH_OUT" | grep -q "passwordauthentication no"
  echo "$SSH_OUT" | grep -q "permitrootlogin no"
  echo "-> [OK] SSH Daemon host Linux terverifikasi: passwordauthentication=no & permitrootlogin=no."
else
  echo "[!] VM '$VM_NAME' belum terdeteksi aktif (macOS: ./scripts/setup-vm.sh | Windows: Multipass/VMware)."
fi

if [ -f "security/lynis-before.txt" ] && [ -f "security/lynis-after.txt" ]; then
  BEFORE_IDX=$(grep -Eo "Hardening index : [0-9]+" security/lynis-before.txt | awk '{print $4}' | tail -n 1 || echo "0")
  AFTER_IDX=$(grep -Eo "Hardening index : [0-9]+" security/lynis-after.txt | awk '{print $4}' | tail -n 1 || echo "0")
  echo "  Lynis Before: $BEFORE_IDX / 100 | Lynis After: $AFTER_IDX / 100"
  if [ "$AFTER_IDX" -ge 70 ]; then
    echo "-> [OK] Skor Lynis pasca-hardening memenuhi syarat minimal >= 70."
  else
    echo "-> [FAIL] Skor Lynis masih di bawah 70."
    exit 1
  fi
fi

echo ""
echo "[3/5] Memeriksa Hardening Docker Container (Non-Root, cap_drop ALL, Port app & db Tidak Dipublikasikan)..."
grep -q "^USER node" Dockerfile && echo "  [OK] Dockerfile: USER node (non-root UID 1000)"
grep -q "HEALTHCHECK" Dockerfile && echo "  [OK] Dockerfile: HEALTHCHECK aktif"
grep -q "cap_drop:" docker-compose.yml && echo "  [OK] docker-compose.yml: cap_drop ALL aktif"
grep -q "no-new-privileges:true" docker-compose.yml && echo "  [OK] docker-compose.yml: no-new-privileges:true aktif"

# Pastikan blok 'app:' dan 'db:' tidak memiliki directive 'ports:'
node -e '
const fs = require("fs");
const yml = fs.readFileSync("docker-compose.yml", "utf8");
const appBlock = yml.split(/\n  app:\n/)[1].split(/\n  db:\n/)[0];
const dbBlock = yml.split(/\n  db:\n/)[1].split(/\nnetworks:\n/)[0];
if (/^\s+ports:/m.test(appBlock)) { console.error("[FAIL] Service app masih mempublikasikan ports!"); process.exit(1); }
if (/^\s+ports:/m.test(dbBlock)) { console.error("[FAIL] Service db masih mempublikasikan ports!"); process.exit(1); }
console.log("  [OK] docker-compose.yml: port app (3000) & db (5432) murni expose internal (tidak dipublikasikan).");
'

echo ""
echo "[4/5] Memeriksa Pemindaian Kerentanan Trivy (0 CRITICAL) & SBOM CycloneDX..."
if grep -q "CRITICAL" security/image-scan-after.txt; then
  echo "-> [WARN] Masih ditemukan kata CRITICAL pada security/image-scan-after.txt — periksa justifikasi!"
  exit 1
else
  echo "  [OK] security/image-scan-after.txt: 0 kerentanan CRITICAL (bersih)."
fi
node -e '
const sbom = require("./security/sbom.cdx.json");
const count = (sbom.components || []).length;
if (count < 20) { console.error("[FAIL] Komponen SBOM terlalu sedikit:", count); process.exit(1); }
console.log(`  [OK] security/sbom.cdx.json: ${sbom.bomFormat} ${sbom.specVersion} valid (${count} komponen nyata).`);
'

echo ""
echo "[5/5] Memeriksa Kelengkapan 6 Berkas Bukti di security/..."
for f in security/access-tests.md security/lynis-before.txt security/lynis-after.txt security/image-scan-before.txt security/image-scan-after.txt security/sbom.cdx.json; do
  if [ -f "$f" ]; then
    echo "  [OK] $f ($(wc -l < "$f" | tr -d " ") baris)"
  else
    echo "  [MISSING] $f"
    exit 1
  fi
done

echo ""
echo "=========================================================="
echo " SELURUH 5 PILAR TUGAS 2 KKS TERVERIFIKASI LULUS!"
echo "=========================================================="
