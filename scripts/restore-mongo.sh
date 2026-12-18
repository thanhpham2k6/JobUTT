#!/usr/bin/env bash
# ==============================================================================
# JobUTT — Khôi phục nguyên trạng jobutt_db từ bản sao lưu nóng .archive.gz
# Cách chạy:
#   Mặc định (Point-in-Time): bash scripts/restore-mongo.sh backups/jobutt_backup_<ts>.archive.gz
#   Lọc riêng namespace     : bash scripts/restore-mongo.sh backups/jobutt_backup_<ts>.archive.gz "jobutt_db.*"
# ==============================================================================
set -euo pipefail

if [[ $# -lt 1 ]]; then
  echo "Usage: bash scripts/restore-mongo.sh <path-to-archive.gz> [namespace]" >&2
  exit 1
fi

ARCHIVE_PATH="$1"
NAMESPACE="${2:-}"
CONTAINER_NAME="${MONGO_CONTAINER_NAME:-jobutt-mongo-rs0}"
ADMIN_USER="${MONGO_ADMIN_USER:-admin}"
ADMIN_PASSWORD="${MONGO_ADMIN_PASSWORD:-AdminPassword123}"

if [[ ! -f "${ARCHIVE_PATH}" ]]; then
  echo "ERROR: Khong tim thay file sao luu: ${ARCHIVE_PATH}" >&2
  exit 1
fi

TEMP_NAME="restore_$(date +%Y%m%d_%H%M%S).archive.gz"
CONTAINER_ARCHIVE="/tmp/${TEMP_NAME}"

echo "============================================================"
echo " JobUTT — Khoi phuc CSDL jobutt_db (mongorestore)"
echo "============================================================"
echo "Container    : ${CONTAINER_NAME}"
echo "File archive : ${ARCHIVE_PATH}"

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

echo ""
echo "[1/3] Dang sao chep file archive vao container (${CONTAINER_ARCHIVE})..."
docker cp "${ARCHIVE_PATH}" "${CONTAINER_NAME}:${CONTAINER_ARCHIVE}"

if [[ -z "${NAMESPACE}" ]]; then
  echo ""
  echo "[2/3] Dang chay mongorestore --oplogReplay --drop --gzip..."
  docker exec "${CONTAINER_NAME}" mongorestore \
    "--username=${ADMIN_USER}" \
    "--password=${ADMIN_PASSWORD}" \
    "--authenticationDatabase=admin" \
    "--oplogReplay" \
    "--drop" \
    "--gzip" \
    "--archive=${CONTAINER_ARCHIVE}"
else
  echo ""
  echo "[2/3] Dang chay mongorestore --drop --nsInclude=${NAMESPACE} --gzip..."
  docker exec "${CONTAINER_NAME}" mongorestore \
    "--username=${ADMIN_USER}" \
    "--password=${ADMIN_PASSWORD}" \
    "--authenticationDatabase=admin" \
    "--drop" \
    "--nsInclude=${NAMESPACE}" \
    "--gzip" \
    "--archive=${CONTAINER_ARCHIVE}"
fi

END_NS="$(date +%s%N)"
RTO_SEC="$(awk "BEGIN { printf \"%.2f\", (${END_NS} - ${START_NS}) / 1000000000 }")"

echo ""
echo "============================================================"
echo " KHOI PHUC NGUYEN TRANG jobutt_db THANH CONG"
echo "============================================================"
echo "Thoi gian phuc hoi (RTO) : ${RTO_SEC} giay"
echo "Buoc tiep theo           : npm --prefix backend run db:verify"
