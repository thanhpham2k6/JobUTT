#!/usr/bin/env bash
# ==============================================================================
# JobUTT — Sao lưu nóng (Hot Backup) MongoDB 7.0 Replica Set rs0 (mongodump --oplog)
# Cách chạy: bash scripts/backup-mongo.sh
# ==============================================================================
set -euo pipefail

CONTAINER_NAME="${MONGO_CONTAINER_NAME:-jobutt-mongo-rs0}"
ADMIN_USER="${MONGO_ADMIN_USER:-admin}"
ADMIN_PASSWORD="${MONGO_ADMIN_PASSWORD:?Thieu MONGO_ADMIN_PASSWORD}"
umask 077

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
OUTPUT_DIR="${1:-${REPO_ROOT}/backups}"

mkdir -p "${OUTPUT_DIR}"

TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
ARCHIVE_NAME="jobutt_backup_${TIMESTAMP}.archive.gz"
CONTAINER_ARCHIVE="/tmp/${ARCHIVE_NAME}"
HOST_ARCHIVE="${OUTPUT_DIR}/${ARCHIVE_NAME}"
if [[ -e "${HOST_ARCHIVE}" ]]; then
  echo "File sao luu da ton tai. Khong ghi de." >&2
  exit 1
fi

echo "============================================================"
echo " JobUTT — Sao luu nong MongoDB Replica Set (mongodump --oplog)"
echo "============================================================"
echo "Container : ${CONTAINER_NAME}"
echo "Dich luu  : ${HOST_ARCHIVE}"

if [[ "$(docker inspect -f '{{.State.Running}}' "${CONTAINER_NAME}" 2>/dev/null || echo false)" != "true" ]]; then
  echo "ERROR: Container '${CONTAINER_NAME}' chua chay." >&2
  exit 1
fi

now_ms() {
  if command -v node >/dev/null 2>&1; then
    node -e 'console.log(Date.now())'
  elif command -v python3 >/dev/null 2>&1 && python3 -c 'import time; print(int(time.time() * 1000))' 2>/dev/null; then
    return 0
  else
    echo "$(( $(date +%s) * 1000 ))"
  fi
}

sha256_file() {
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum < "$1" | awk '{print $1}'
  elif command -v shasum >/dev/null 2>&1; then
    shasum -a 256 < "$1" | awk '{print $1}'
  else
    echo "ERROR: Khong tim thay sha256sum hoac shasum." >&2
    return 1
  fi
}

START_MS="$(now_ms)"
BACKUP_SUCCEEDED=0
cleanup() {
  echo ""
  echo "[3/3] Dang don dep file tam ${CONTAINER_ARCHIVE} trong container..."
  docker exec "${CONTAINER_NAME}" rm -f "${CONTAINER_ARCHIVE}" >/dev/null 2>&1 || true
  if [[ "${BACKUP_SUCCEEDED}" -ne 1 && -f "${HOST_ARCHIVE}" ]]; then
    rm -f "${HOST_ARCHIVE}" "${HOST_ARCHIVE}.sha256" || true
  fi
}
trap cleanup EXIT

# Không truyền --db khi dùng --oplog để đảm bảo tương thích local.oplog.rs
# Đẩy mật khẩu qua stdin vào tệp YAML 0600 (--config), không lộ trên argv/env của tiến trình.
echo ""
echo "[1/3] Dang chay mongodump --oplog --gzip trong container..."
ESCAPED_PW="${ADMIN_PASSWORD//\\/\\\\}"
ESCAPED_PW="${ESCAPED_PW//\"/\\\"}"
printf 'password: "%s"\n' "${ESCAPED_PW}" | docker exec -i \
  -e "MONGO_ADMIN_USER=${ADMIN_USER}" \
  -e "CONTAINER_ARCHIVE=${CONTAINER_ARCHIVE}" \
  "${CONTAINER_NAME}" bash -ec 'umask 077; CFG=$(mktemp /tmp/jobutt_auth.XXXXXX.yaml); trap "rm -f \"$CFG\"" EXIT; cat > "$CFG"; mongodump --username="$MONGO_ADMIN_USER" --config="$CFG" --authenticationDatabase=admin --oplog --gzip --archive="$CONTAINER_ARCHIVE"'

echo ""
echo "[2/3] Dang sao chep file archive ra thu muc backups/..."
docker cp "${CONTAINER_NAME}:${CONTAINER_ARCHIVE}" "${HOST_ARCHIVE}"
[[ -s "${HOST_ARCHIVE}" ]] || { echo "File sao luu rong." >&2; exit 1; }
sha256_file "${HOST_ARCHIVE}" > "${HOST_ARCHIVE}.sha256"
BACKUP_SUCCEEDED=1

END_MS="$(now_ms)"
ELAPSED_SEC="$(awk "BEGIN { printf \"%.2f\", (${END_MS} - ${START_MS}) / 1000 }")"
SIZE_BYTES="$(wc -c < "${HOST_ARCHIVE}")"
SIZE_MB="$(awk "BEGIN { printf \"%.2f\", ${SIZE_BYTES} / 1048576 }")"

echo ""
echo "============================================================"
echo " SAO LUU NONG THANH CONG"
echo "============================================================"
echo "File archive : ${HOST_ARCHIVE}"
echo "Dung luong   : ${SIZE_MB} MB (${SIZE_BYTES} bytes)"
echo "Thoi gian    : ${ELAPSED_SEC} giay"
