#!/usr/bin/env bash
# ==============================================================================
# Skrip Pengerasan Sistem Operasi (OS Hardening) — JagaMedis Host VM
# Standar: Sub-CPMK 3 KKS (Tugas 2 Penanda sec-0.2, Rujukan Risiko RSK-04)
# Target: Ubuntu 22.04 LTS VM (Multipass / VPS Linux)
# Catatan: Murni pengerasan OS nyata tanpa skip-test palsu pada Lynis.
# ==============================================================================

set -euo pipefail

if [ "$EUID" -ne 0 ]; then
  echo "[-] Skrip ini harus dijalankan dengan hak akses root (sudo)."
  exit 1
fi

export DEBIAN_FRONTEND=noninteractive

echo "========================================================"
echo " [1/7] MEMPERBARUI REPOSITORI & MEMASANG PAKET KEAMANAN"
echo "========================================================"
apt-get update -qq
apt-get install -y -qq \
  openssh-server ufw lynis \
  libpam-pwquality libpam-tmpdir \
  auditd audispd-plugins acct sysstat fail2ban \
  debsums apt-show-versions apt-listchanges needrestart rkhunter > /dev/null 2>&1

echo "[+] [2/7] Mengonfigurasi SSH Server (Key-Only & Root Login Ditolak)..."
mkdir -p /etc/ssh/sshd_config.d

# Bersihkan potensi override cloud-init (OpenSSH menerapkan aturan first-match)
for f in /etc/ssh/sshd_config.d/*.conf; do
  if [ -f "$f" ] && [ "$f" != "/etc/ssh/sshd_config.d/00-jagamedis-hardening.conf" ]; then
    sed -i -E 's/^[[:space:]]*PasswordAuthentication[[:space:]]+yes/PasswordAuthentication no/I' "$f" || true
    sed -i -E 's/^[[:space:]]*PermitRootLogin[[:space:]]+yes/PermitRootLogin no/I' "$f" || true
  fi
done

cat << 'EOF' > /etc/ssh/sshd_config.d/00-jagamedis-hardening.conf
# JagaMedis Host VM SSH Hardening (Sub-CPMK 3 KKS — RSK-04)
PermitRootLogin no
PasswordAuthentication no
PubkeyAuthentication yes
KbdInteractiveAuthentication no
ChallengeResponseAuthentication no
PermitEmptyPasswords no
UsePAM yes
X11Forwarding no
AllowAgentForwarding no
TCPKeepAlive no
Compression no
MaxAuthTries 3
MaxSessions 10
ClientAliveInterval 300
ClientAliveCountMax 2
LogLevel VERBOSE
Banner /etc/issue.net
EOF

chmod 600 /etc/ssh/sshd_config
chmod 600 /etc/ssh/sshd_config.d/00-jagamedis-hardening.conf

# Pastikan konfigurasi sshd valid sebelum restart
sshd -t
if systemctl is-active --quiet ssh; then
  systemctl restart ssh
elif systemctl is-active --quiet sshd; then
  systemctl restart sshd
else
  systemctl enable --now ssh || systemctl enable --now sshd || true
fi

echo "[+] [3/7] Memasang Banner Peringatan Hukum UU PDP No. 27/2022..."
cat << 'EOF' > /etc/issue
**********************************************************************
*                       JAGAMEDIS HIS HOST VM                        *
*  Authorized personnel only. All sessions and activities are logged *
*  and monitored in compliance with UU PDP No. 27/2022.              *
**********************************************************************
EOF
cp /etc/issue /etc/issue.net
chmod 644 /etc/issue /etc/issue.net

echo "[+] [4/7] Mengonfigurasi Firewall UFW (Default Incoming DENY)..."
ufw --force reset > /dev/null 2>&1 || true
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp comment 'SSH Key-Only'
ufw allow 80/tcp comment 'HTTP Reverse Proxy'
ufw allow 443/tcp comment 'HTTPS Reverse Proxy'
# Port 3000 (app) dan 5432 (db) sengaja TIDAK dibuka ke antarmuka eksternal
ufw --force enable > /dev/null 2>&1

echo "[+] [5/7] Menerapkan Pengerasan Kernel (/etc/sysctl.d/99-jagamedis-hardening.conf)..."
cat << 'EOF' > /etc/sysctl.d/99-jagamedis-hardening.conf
# JagaMedis Kernel Security Hardening (CIS Ubuntu & Lynis KRNL)
kernel.kptr_restrict = 2
kernel.dmesg_restrict = 1
kernel.yama.ptrace_scope = 1
kernel.sysrq = 0
kernel.core_uses_pid = 1
kernel.unprivileged_bpf_disabled = 1
net.core.bpf_jit_harden = 2
dev.tty.ldisc_autoload = 0
fs.suid_dumpable = 0
fs.protected_fifos = 2
fs.protected_regular = 2
net.ipv4.conf.all.rp_filter = 1
net.ipv4.conf.default.rp_filter = 1
net.ipv4.conf.all.accept_redirects = 0
net.ipv4.conf.default.accept_redirects = 0
net.ipv4.conf.all.send_redirects = 0
net.ipv4.conf.default.send_redirects = 0
net.ipv4.conf.all.accept_source_route = 0
net.ipv4.conf.default.accept_source_route = 0
net.ipv4.conf.all.log_martians = 1
net.ipv4.conf.default.log_martians = 1
net.ipv4.icmp_echo_ignore_broadcasts = 1
net.ipv4.tcp_syncookies = 1
net.ipv6.conf.all.accept_redirects = 0
net.ipv6.conf.default.accept_redirects = 0
EOF

sysctl --system > /dev/null 2>&1 || true

echo "[+] [6/7] Memperkeras Kebijakan Login, Umask, Cron, Limits, & Modul Kernel..."
sed -i 's/^UMASK.*/UMASK           027/' /etc/login.defs
sed -i 's/^PASS_MAX_DAYS.*/PASS_MAX_DAYS   90/' /etc/login.defs
sed -i 's/^PASS_MIN_DAYS.*/PASS_MIN_DAYS   1/' /etc/login.defs
sed -i 's/^PASS_WARN_AGE.*/PASS_WARN_AGE   7/' /etc/login.defs
if ! grep -q '^SHA_CRYPT_MIN_ROUNDS' /etc/login.defs; then
  echo "SHA_CRYPT_MIN_ROUNDS 5000" >> /etc/login.defs
fi
if ! grep -q '^SHA_CRYPT_MAX_ROUNDS' /etc/login.defs; then
  echo "SHA_CRYPT_MAX_ROUNDS 10000" >> /etc/login.defs
fi

cat << 'EOF' > /etc/profile.d/99-jagamedis-security.sh
umask 027
export TMOUT=900
EOF
chmod 644 /etc/profile.d/99-jagamedis-security.sh

if ! grep -q '^\* hard core 0' /etc/security/limits.conf; then
  echo "* hard core 0" >> /etc/security/limits.conf
fi

chmod 600 /etc/crontab || true
chmod 700 /etc/cron.d /etc/cron.daily /etc/cron.hourly /etc/cron.monthly /etc/cron.weekly || true

cat << 'EOF' > /etc/modprobe.d/jagamedis-blacklist.conf
install cramfs /bin/true
install freevxfs /bin/true
install jffs2 /bin/true
install hfs /bin/true
install hfsplus /bin/true
install udf /bin/true
install dccp /bin/true
install sctp /bin/true
install rds /bin/true
install tipc /bin/true
install usb-storage /bin/true
EOF

# Aktifkan sysstat, auditd, acct, dan fail2ban sshd
if [ -f /etc/default/sysstat ]; then
  sed -i 's/ENABLED="false"/ENABLED="true"/' /etc/default/sysstat
fi
cat << 'EOF' > /etc/fail2ban/jail.local
[sshd]
enabled = true
port = ssh
maxretry = 3
bantime = 3600
EOF

systemctl enable --now auditd sysstat acct fail2ban > /dev/null 2>&1 || true

echo "[+] [7/7] Verifikasi Konfigurasi SSH & Firewall Aktif:"
sshd -T | grep -E 'passwordauthentication|permitrootlogin'
ufw status
echo "========================================================"
echo " [OK] HARDENING VM JAGAMEDIS SELESAI."
echo "========================================================"
