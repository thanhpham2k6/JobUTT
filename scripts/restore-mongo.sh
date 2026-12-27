#!/usr/bin/env bash
# ==============================================================================
# JobUTT — --drop thay thế các collection trùng tên trong mọi DB có trong archive.
# Đặt CONFIRM_RESTORE_CONTAINER đúng tên container đích trước khi chạy.
# Cách chạy:
#   Mặc định (Point-in-Time): bash scripts/restore-mongo.sh backups/jobutt_backup_<ts>.archive.gz
#   Lọc riêng namespace     : bash scripts/restore-mongo.sh backups/jobutt_backup_<ts>.archive.gz "jobutt_db.*"
# ==============================================================================
set -euo pipefail

if [[ $# -lt 1 || $# -gt 2 ]]; then
  echo "Usage: bash scripts/restore-mongo.sh <path-to-archive.gz> [namespace]" >&2
  exit 1
fi

ARCHIVE_PATH="$1"
NAMESPACE="${2:-}"
CONTAINER_NAME="${MONGO_CONTAINER_NAME:-jobutt-mongo-rs0}"
ADMIN_USER="${MONGO_ADMIN_USER:-admin}"
if [[ "${CONFIRM_RESTORE_CONTAINER:-}" != "${CONTAINER_NAME}" ]]; then
  echo "Restore --drop thay the du lieu. Can dat CONFIRM_RESTORE_CONTAINER=<ten-container-dich>." >&2
  exit 1
fi
ADMIN_PASSWORD="${MONGO_ADMIN_PASSWORD:?Thieu MONGO_ADMIN_PASSWORD}"

if [[ ! -f "${ARCHIVE_PATH}" || ! -s "${ARCHIVE_PATH}" ]]; then
  echo "ERROR: Khong tim thay file sao luu: ${ARCHIVE_PATH}" >&2
  exit 1
fi

if [[ -f "${ARCHIVE_PATH}.sha256" ]]; then
  EXPECTED="$(tr -d '\r\n' < "${ARCHIVE_PATH}.sha256")"
  ACTUAL="$(sha256sum < "${ARCHIVE_PATH}" | awk '{print $1}')"
  if [[ "${EXPECTED}" != "${ACTUAL}" ]]; then
    echo "SHA-256 khong khop. Dung truoc khi ghi du lieu." >&2
    exit 1
  fi
else
  echo "Ban sao luu cu thieu tep .sha256. Khong the doi chieu checksum." >&2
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
echo " MONGORESTORE DA HOAN TAT. CAN DOI CHIEU DU LIEU."
echo "============================================================"
echo "Thoi gian phuc hoi (RTO) : ${RTO_SEC} giay"
echo "Buoc tiep theo           : npm --prefix backend run db:verify"
