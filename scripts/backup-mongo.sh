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

START_NS="$(date +%s%N)"
cleanup() {
  echo ""
  echo "[3/3] Dang don dep file tam ${CONTAINER_ARCHIVE} trong container..."
  docker exec "${CONTAINER_NAME}" rm -f "${CONTAINER_ARCHIVE}" >/dev/null 2>&1 || true
}
trap cleanup EXIT

# Không truyền --db khi dùng --oplog để đảm bảo tương thích local.oplog.rs
echo ""
echo "[1/3] Dang chay mongodump --oplog --gzip trong container..."
docker exec "${CONTAINER_NAME}" mongodump \
  "--username=${ADMIN_USER}" \
  "--password=${ADMIN_PASSWORD}" \
  "--authenticationDatabase=admin" \
  "--oplog" \
  "--gzip" \
  "--archive=${CONTAINER_ARCHIVE}"

echo ""
echo "[2/3] Dang sao chep file archive ra thu muc backups/..."
docker cp "${CONTAINER_NAME}:${CONTAINER_ARCHIVE}" "${HOST_ARCHIVE}"
[[ -s "${HOST_ARCHIVE}" ]] || { echo "File sao luu rong." >&2; exit 1; }
sha256sum < "${HOST_ARCHIVE}" | awk '{print $1}' > "${HOST_ARCHIVE}.sha256"

END_NS="$(date +%s%N)"
ELAPSED_SEC="$(awk "BEGIN { printf \"%.2f\", (${END_NS} - ${START_NS}) / 1000000000 }")"
SIZE_BYTES="$(wc -c < "${HOST_ARCHIVE}")"
SIZE_MB="$(awk "BEGIN { printf \"%.2f\", ${SIZE_BYTES} / 1048576 }")"

echo ""
echo "============================================================"
echo " SAO LUU NONG THANH CONG"
echo "============================================================"
echo "File archive : ${HOST_ARCHIVE}"
echo "Dung luong   : ${SIZE_MB} MB (${SIZE_BYTES} bytes)"
echo "Thoi gian    : ${ELAPSED_SEC} giay"
