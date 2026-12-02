#!/usr/bin/env bash
# ==============================================================================
# Skrip Otomatisasi Setup & Audit VM Linux Nyata (Lima / Apple Virtualization)
# Membangun VM Ubuntu 22.04 LTS nyata 'jagamedis-vm' (kernel Linux & systemd
# mandiri), mengambil log Lynis asli sebelum hardening (security/lynis-before.txt),
# menjalankan scripts/harden-os.sh, dan mengambil log Lynis sesudah hardening
# (security/lynis-after.txt).
# ==============================================================================

set -euo pipefail

VM_NAME="${VM_NAME:-jagamedis-vm}"
CPUS="${CPUS:-2}"
MEMORY="${MEMORY:-2}"
DISK="${DISK:-8}"

echo "=========================================================="
echo " SETUP VM UBUNTU 22.04 LTS JAGAMEDIS (LIMA / APPLE VZ)"
echo " Standar KKS: Sub-CPMK 3 (Tugas 2 Penanda sec-0.2)"
echo "=========================================================="

if ! command -v limactl &> /dev/null; then
  echo "[-] Alat 'limactl' (Lima) belum terpasang di macOS."
  echo "[*] Pasang via Homebrew: brew install lima"
  exit 1
fi

if limactl list -q | grep -qx "$VM_NAME"; then
  echo "[*] VM '$VM_NAME' sudah tersedia. Memastikan status Running..."
  limactl start "$VM_NAME" > /dev/null 2>&1 || true
else
  TEMPLATE="template:ubuntu-22.04"
  if ! limactl start --list-templates 2>/dev/null | grep -q "ubuntu-22.04"; then
    TEMPLATE="template:ubuntu-lts"
  fi
  echo "[+] Meluncurkan VM nyata '$VM_NAME' ($TEMPLATE, CPU: $CPUS, RAM: ${MEMORY}GiB, Disk: ${DISK}GiB)..."
  limactl start --name="$VM_NAME" --vm-type=vz --cpus="$CPUS" --memory="$MEMORY" --disk="$DISK" --tty=false "$TEMPLATE" \
    || limactl start --name="$VM_NAME" --vm-type=qemu --cpus="$CPUS" --memory="$MEMORY" --disk="$DISK" --tty=false "$TEMPLATE"
fi

echo "[+] Verifikasi Kernel & Init PID 1 VM Linux:"
limactl shell "$VM_NAME" -- uname -a
echo -n "    PID 1: "
limactl shell "$VM_NAME" -- ps -p 1 -o comm=

echo "[+] Memasang Lynis & OpenSSH baseline (belum diperkeras)..."
limactl shell "$VM_NAME" -- sudo bash -c 'export DEBIAN_FRONTEND=noninteractive && apt-get update -qq && apt-get install -y -qq lynis openssh-server > /dev/null 2>&1'

mkdir -p security
if [ ! -f "security/lynis-before.txt" ] || grep -q "CONT-8114" "security/lynis-before.txt"; then
  echo "[+] Mengambil laporan Lynis asli SEBELUM hardening -> security/lynis-before.txt..."
  limactl shell "$VM_NAME" -- sudo lynis audit system --no-colors --quick > security/lynis-before.txt || true
fi

echo "[+] Menyalin dan mengeksekusi scripts/harden-os.sh di dalam VM..."
limactl copy scripts/harden-os.sh "$VM_NAME":/tmp/harden-os.sh
limactl shell "$VM_NAME" -- sudo bash /tmp/harden-os.sh

echo "[+] Mengambil laporan Lynis asli SESUDAH hardening -> security/lynis-after.txt..."
limactl shell "$VM_NAME" -- sudo lynis audit system --no-colors --quick > security/lynis-after.txt || true

echo ""
echo "=========================================================="
echo " RINGKASAN VERIFIKASI VM '$VM_NAME'"
echo "=========================================================="
echo "1. Verifikasi SSH Daemon (wajib 'no'):"
limactl shell "$VM_NAME" -- sudo sshd -T | grep -E 'passwordauthentication|permitrootlogin'
echo ""
echo "2. Skor Lynis Sebelum vs Sesudah:"
echo -n "   Before: "; grep -E "Hardening index" security/lynis-before.txt | tail -n 1 || true
echo -n "   After : "; grep -E "Hardening index" security/lynis-after.txt | tail -n 1 || true
echo "=========================================================="
