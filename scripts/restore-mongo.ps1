<#
.SYNOPSIS
  Khôi phục bản sao lưu nóng .archive.gz trong container được xác nhận.
.DESCRIPTION
  Copy file archive vào /tmp của container jobutt-mongo-rs0 và chạy mongorestore:
  - Mặc định phục hồi toàn bộ archive với --oplogReplay --drop.
    Các collection trùng tên bị thay thế, bao gồm cả các DB khác có trong archive.
  - Tùy chọn -Namespace (vd: "jobutt_db.jobs"): dùng --drop --nsInclude=... (lưu ý
    mongorestore không cho phép kết hợp --oplogReplay chung với --nsInclude).
.EXAMPLE
  powershell -File scripts/restore-mongo.ps1 -ArchivePath backups/jobutt_backup_20261215_182852.archive.gz -ConfirmContainer jobutt-mongo-rs0
#>
param(
  [Parameter(Mandatory = $true, Position = 0)]
  [string]$ArchivePath,
  [string]$Namespace = "",
  [string]$ContainerName = "jobutt-mongo-rs0",
  [string]$AdminUser = $(if ($env:MONGO_ADMIN_USER) { $env:MONGO_ADMIN_USER } else { "admin" }),
  [string]$AdminPassword = $env:MONGO_ADMIN_PASSWORD,
  [string]$ConfirmContainer = "",
  [switch]$AllowMissingChecksum
)

$ErrorActionPreference = "Stop"
if ([string]::IsNullOrWhiteSpace($ContainerName) -or $ConfirmContainer -cne $ContainerName) {
  throw "Restore --drop thay the du lieu. Chi tiep tuc voi -ConfirmContainer <ten-container-dich>."
}
if ([string]::IsNullOrWhiteSpace($AdminPassword)) { throw "Thieu MONGO_ADMIN_PASSWORD." }
if (-not (Test-Path -LiteralPath $ArchivePath -PathType Leaf)) {
  Write-Error "Khong tim thay file sao luu: $ArchivePath"
  exit 1
}

$ResolvedArchive = (Resolve-Path -LiteralPath $ArchivePath).Path
$FileInfo = Get-Item -LiteralPath $ResolvedArchive
if ($FileInfo.Length -eq 0) { throw "File sao luu rong." }
if (Test-Path -LiteralPath "$ResolvedArchive.sha256" -PathType Leaf) {
  $Expected = (Get-Content -LiteralPath "$ResolvedArchive.sha256" -Raw).Trim()
  if ((Get-FileHash -LiteralPath $ResolvedArchive -Algorithm SHA256).Hash -ne $Expected) {
    throw "SHA-256 khong khop. Dung truoc khi ghi du lieu."
  }
} elseif (-not $AllowMissingChecksum) {
  throw "Thieu tep checksum .sha256. Chi bo qua cho ban sao cu khi truyen -AllowMissingChecksum."
} else {
  Write-Warning "Bo qua kiem tra SHA-256 theo co -AllowMissingChecksum."
}
$SizeMB = [Math]::Round($FileInfo.Length / 1MB, 2)
$TempName = "restore_$(Get-Date -Format 'yyyyMMdd_HHmmss').archive.gz"
$ContainerArchive = "/tmp/$TempName"

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host " JobUTT — Khoi phuc CSDL jobutt_db (mongorestore)" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "Container    : $ContainerName"
Write-Host ("File archive : {0} ({1} MB)" -f $ResolvedArchive, $SizeMB)

$Running = & docker inspect -f "{{.State.Running}}" $ContainerName 2>$null
if ($LASTEXITCODE -ne 0 -or $Running.Trim() -ne "true") {
  Write-Error "Container '$ContainerName' chua chay."
  exit 1
}

$Stopwatch = [System.Diagnostics.Stopwatch]::StartNew()

try {
  Write-Host "`n[1/3] Dang sao chep file archive vao container ($ContainerArchive)..." -ForegroundColor Yellow
  & docker cp $ResolvedArchive "${ContainerName}:${ContainerArchive}"
  if ($LASTEXITCODE -ne 0) {
    throw "docker cp vao container that bai voi ma loi $LASTEXITCODE"
  }

  $EscapedPw = $AdminPassword.Replace('\', '\\').Replace('"', '\"')
  $AuthYaml = "password: `"$EscapedPw`"`n"

  if ([string]::IsNullOrWhiteSpace($Namespace)) {
    Write-Host "`n[2/3] Dang chay mongorestore --oplogReplay --drop --gzip..." -ForegroundColor Yellow
    $RestoreCmd = "umask 077; CFG=`$(mktemp /tmp/jobutt_auth.XXXXXX.yaml); trap 'rm -f `$CFG' EXIT INT TERM; cat > `$CFG; mongorestore --username=`$MONGO_ADMIN_USER --config=`$CFG --authenticationDatabase=admin --oplogReplay --drop --gzip --archive=`$CONTAINER_ARCHIVE"
    $AuthYaml | & docker exec -i `
      -e "MONGO_ADMIN_USER=$AdminUser" `
      -e "CONTAINER_ARCHIVE=$ContainerArchive" `
      $ContainerName bash -ec $RestoreCmd
  }
  else {
    Write-Host "`n[2/3] Dang chay mongorestore --drop --nsInclude=$Namespace --gzip..." -ForegroundColor Yellow
    $RestoreCmd = "umask 077; CFG=`$(mktemp /tmp/jobutt_auth.XXXXXX.yaml); trap 'rm -f `$CFG' EXIT INT TERM; cat > `$CFG; mongorestore --username=`$MONGO_ADMIN_USER --config=`$CFG --authenticationDatabase=admin --drop --nsInclude=`$RESTORE_NAMESPACE --gzip --archive=`$CONTAINER_ARCHIVE"
    $AuthYaml | & docker exec -i `
      -e "MONGO_ADMIN_USER=$AdminUser" `
      -e "CONTAINER_ARCHIVE=$ContainerArchive" `
      -e "RESTORE_NAMESPACE=$Namespace" `
      $ContainerName bash -ec $RestoreCmd
  }

  if ($LASTEXITCODE -ne 0) {
    throw "mongorestore that bai voi ma loi $LASTEXITCODE"
  }
}
finally {
  Write-Host "`n[3/3] Dang don dep file tam $ContainerArchive trong container..." -ForegroundColor Yellow
  & docker exec $ContainerName rm -f $ContainerArchive | Out-Null
}

$Stopwatch.Stop()
$RtoSec = [Math]::Round($Stopwatch.Elapsed.TotalSeconds, 2)

Write-Host "`n============================================================" -ForegroundColor Green
Write-Host " MONGORESTORE DA HOAN TAT. CAN DOI CHIEU DU LIEU." -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Green
Write-Host ("File nguon               : {0}" -f $FileInfo.Name)
Write-Host ("Che do khoi phuc         : {0}" -f $(if ([string]::IsNullOrWhiteSpace($Namespace)) { "Point-in-Time (--oplogReplay --drop)" } else { "Namespace (--drop --nsInclude=$Namespace)" }))
Write-Host ("Thoi gian phuc hoi (RTO) : {0} giay" -f $RtoSec)
Write-Host "Buoc tiep theo           : npm --prefix backend run db:verify"
