#!/usr/bin/env bash
# ==============================================================================
# JobUTT — --drop thay thế các collection trùng tên trong mọi DB có trong archive.
# Đặt CONFIRM_RESTORE_CONTAINER đúng tên container đích trước khi chạy.
# Cách chạy:
#   Mặc định (Point-in-Time): bash scripts/restore-mongo.sh backups/jobutt_backup_<ts>.archive.gz
#   Lọc riêng namespace     : bash scripts/restore-mongo.sh backups/jobutt_backup_<ts>.archive.gz "jobutt_db.*"
# ==============================================================================
set -euo pipefail

ALLOW_MISSING_CHECKSUM=0
POSITIONAL=()
for arg in "$@"; do
  if [[ "$arg" == "--allow-missing-checksum" ]]; then
    ALLOW_MISSING_CHECKSUM=1
  else
    POSITIONAL+=("$arg")
  fi
done

if [[ ${#POSITIONAL[@]} -lt 1 || ${#POSITIONAL[@]} -gt 2 ]]; then
  echo "Usage: bash scripts/restore-mongo.sh [--allow-missing-checksum] <path-to-archive.gz> [namespace]" >&2
  exit 1
fi

ARCHIVE_PATH="${POSITIONAL[0]}"
NAMESPACE="${POSITIONAL[1]:-}"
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

if [[ -f "${ARCHIVE_PATH}.sha256" ]]; then
  EXPECTED="$(tr -d '\r\n' < "${ARCHIVE_PATH}.sha256")"
  ACTUAL="$(sha256_file "${ARCHIVE_PATH}")"
  if [[ "${EXPECTED}" != "${ACTUAL}" ]]; then
    echo "SHA-256 khong khop. Dung truoc khi ghi du lieu." >&2
    exit 1
  fi
elif [[ "${ALLOW_MISSING_CHECKSUM}" -ne 1 ]]; then
  echo "Thieu tep checksum .sha256. Chi bo qua cho ban sao cu khi truyen --allow-missing-checksum." >&2
  exit 1
else
  echo "Bo qua kiem tra SHA-256 theo co --allow-missing-checksum." >&2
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

START_MS="$(now_ms)"
cleanup() {
  echo ""
  echo "[3/3] Dang don dep file tam ${CONTAINER_ARCHIVE} trong container..."
  docker exec "${CONTAINER_NAME}" rm -f "${CONTAINER_ARCHIVE}" >/dev/null 2>&1 || true
}
trap cleanup EXIT

echo ""
echo "[1/3] Dang sao chep file archive vao container (${CONTAINER_ARCHIVE})..."
docker cp "${ARCHIVE_PATH}" "${CONTAINER_NAME}:${CONTAINER_ARCHIVE}"

ESCAPED_PW="${ADMIN_PASSWORD//\\/\\\\}"
ESCAPED_PW="${ESCAPED_PW//\"/\\\"}"

if [[ -z "${NAMESPACE}" ]]; then
  echo ""
  echo "[2/3] Dang chay mongorestore --oplogReplay --drop --gzip..."
  printf 'password: "%s"\n' "${ESCAPED_PW}" | docker exec -i \
    -e "MONGO_ADMIN_USER=${ADMIN_USER}" \
    -e "CONTAINER_ARCHIVE=${CONTAINER_ARCHIVE}" \
    "${CONTAINER_NAME}" bash -ec 'umask 077; CFG=$(mktemp /tmp/jobutt_auth.XXXXXX.yaml); trap "rm -f \"$CFG\"" EXIT; cat > "$CFG"; mongorestore --username="$MONGO_ADMIN_USER" --config="$CFG" --authenticationDatabase=admin --oplogReplay --drop --gzip --archive="$CONTAINER_ARCHIVE"'
else
  echo ""
  echo "[2/3] Dang chay mongorestore --drop --nsInclude=${NAMESPACE} --gzip..."
  printf 'password: "%s"\n' "${ESCAPED_PW}" | docker exec -i \
    -e "MONGO_ADMIN_USER=${ADMIN_USER}" \
    -e "CONTAINER_ARCHIVE=${CONTAINER_ARCHIVE}" \
    -e "RESTORE_NAMESPACE=${NAMESPACE}" \
    "${CONTAINER_NAME}" bash -ec 'umask 077; CFG=$(mktemp /tmp/jobutt_auth.XXXXXX.yaml); trap "rm -f \"$CFG\"" EXIT; cat > "$CFG"; mongorestore --username="$MONGO_ADMIN_USER" --config="$CFG" --authenticationDatabase=admin --drop --nsInclude="$RESTORE_NAMESPACE" --gzip --archive="$CONTAINER_ARCHIVE"'
fi

END_MS="$(now_ms)"
RTO_SEC="$(awk "BEGIN { printf \"%.2f\", (${END_MS} - ${START_MS}) / 1000 }")"

echo ""
echo "============================================================"
echo " MONGORESTORE DA HOAN TAT. CAN DOI CHIEU DU LIEU."
echo "============================================================"
echo "Thoi gian phuc hoi (RTO) : ${RTO_SEC} giay"
echo "Buoc tiep theo           : npm --prefix backend run db:verify"
