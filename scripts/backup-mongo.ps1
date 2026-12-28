<#
.SYNOPSIS
  Sao lưu nóng (Hot Backup) MongoDB 7.0 Replica Set rs0 của JobUTT bằng mongodump --oplog.
.DESCRIPTION
  Chạy mongodump bên trong container Docker jobutt-mongo-rs0 với tài khoản quản trị
  (có quyền đọc local.oplog.rs), nén gzip thành 1 file archive duy nhất, copy ra
  thư mục backups/ ở gốc repo và xóa file tạm trong container.
.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts/backup-mongo.ps1
#>
param(
  [string]$ContainerName = "jobutt-mongo-rs0",
  [string]$AdminUser = $(if ($env:MONGO_ADMIN_USER) { $env:MONGO_ADMIN_USER } else { "admin" }),
  [string]$AdminPassword = $env:MONGO_ADMIN_PASSWORD,
  [string]$OutputDir = ""
)

$ErrorActionPreference = "Stop"
if ([string]::IsNullOrWhiteSpace($AdminPassword)) {
  throw "Can cau hinh MONGO_ADMIN_PASSWORD truoc khi sao luu."
}
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
if ([string]::IsNullOrWhiteSpace($OutputDir)) {
  $OutputDir = Join-Path $RepoRoot "backups"
}

if (-not (Test-Path -LiteralPath $OutputDir)) {
  New-Item -ItemType Directory -Path $OutputDir -Force | Out-Null
}

$Timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$ArchiveName = "jobutt_backup_$Timestamp.archive.gz"
$ContainerArchive = "/tmp/$ArchiveName"
$HostArchive = Join-Path $OutputDir $ArchiveName
if (Test-Path -LiteralPath $HostArchive) {
  throw "File sao luu da ton tai. Khong ghi de."
}

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host " JobUTT — Sao luu nong MongoDB Replica Set (mongodump --oplog)" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "Container : $ContainerName"
Write-Host "Dich luu  : $HostArchive"

# Kiểm tra container đang chạy
$Running = & docker inspect -f "{{.State.Running}}" $ContainerName 2>$null
if ($LASTEXITCODE -ne 0 -or $Running.Trim() -ne "true") {
  Write-Error "Container '$ContainerName' chua chay. Hay khoi dong: docker compose -f docker/docker-compose.yml up -d"
  exit 1
}

$Stopwatch = [System.Diagnostics.Stopwatch]::StartNew()

$BackupSucceeded = $false

try {
  # Lưu ý: KHÔNG truyền --db khi dùng --oplog (mongodump yêu cầu full dump để nhất quán với local.oplog.rs)
  # Mật khẩu được đẩy qua stdin vào file YAML tạm (0600) và đọc bằng --config, tuyệt đối không xuất hiện trong argv/env.
  Write-Host "`n[1/3] Dang chay mongodump --oplog --gzip trong container..." -ForegroundColor Yellow
  $EscapedPw = $AdminPassword.Replace('\', '\\').Replace('"', '\"')
  $AuthYaml = "password: `"$EscapedPw`"`n"
  $DumpCmd = "umask 077; CFG=`$(mktemp /tmp/jobutt_auth.XXXXXX.yaml); trap 'rm -f `$CFG' EXIT INT TERM; cat > `$CFG; mongodump --username=`$MONGO_ADMIN_USER --config=`$CFG --authenticationDatabase=admin --oplog --gzip --archive=`$CONTAINER_ARCHIVE"
  $AuthYaml | & docker exec -i `
    -e "MONGO_ADMIN_USER=$AdminUser" `
    -e "CONTAINER_ARCHIVE=$ContainerArchive" `
    $ContainerName bash -ec $DumpCmd

  if ($LASTEXITCODE -ne 0) {
    throw "mongodump that bai voi ma loi $LASTEXITCODE"
  }

  Write-Host "`n[2/3] Dang sao chep file archive ra thu muc backups/..." -ForegroundColor Yellow
  & docker cp "${ContainerName}:${ContainerArchive}" $HostArchive
  if ($LASTEXITCODE -ne 0) {
    throw "docker cp that bai voi ma loi $LASTEXITCODE"
  }

  $FileInfo = Get-Item -LiteralPath $HostArchive
  if ($FileInfo.Length -eq 0) { throw "File sao luu rong." }
  $BackupSucceeded = $true
}
finally {
  Write-Host "`n[3/3] Dang don dep file tam $ContainerArchive trong container..." -ForegroundColor Yellow
  & docker exec $ContainerName rm -f $ContainerArchive | Out-Null
  if (-not $BackupSucceeded -and (Test-Path -LiteralPath $HostArchive)) {
    Remove-Item -LiteralPath $HostArchive -Force -ErrorAction SilentlyContinue
  }
}

$Stopwatch.Stop()
$FileInfo = Get-Item -LiteralPath $HostArchive
$Digest = (Get-FileHash -LiteralPath $HostArchive -Algorithm SHA256).Hash.ToLowerInvariant()
Set-Content -LiteralPath "$HostArchive.sha256" -Value $Digest -Encoding ASCII
$SizeMB = [Math]::Round($FileInfo.Length / 1MB, 2)
$ElapsedSec = [Math]::Round($Stopwatch.Elapsed.TotalSeconds, 2)

Write-Host "`n============================================================" -ForegroundColor Green
Write-Host " SAO LUU NONG THANH CONG" -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Green
Write-Host ("File archive : {0}" -f $FileInfo.FullName)
Write-Host ("Ten file     : {0}" -f $FileInfo.Name)
Write-Host ("Dung luong   : {0} MB ({1:N0} bytes)" -f $SizeMB, $FileInfo.Length)
Write-Host ("Thoi gian    : {0} giay" -f $ElapsedSec)
