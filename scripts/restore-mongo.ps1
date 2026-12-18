<#
.SYNOPSIS
  Khôi phục nguyên trạng cơ sở dữ liệu jobutt_db từ bản sao lưu nóng .archive.gz.
.DESCRIPTION
  Copy file archive vào /tmp của container jobutt-mongo-rs0 và chạy mongorestore:
  - Mặc định (Point-in-Time Hot Restore): dùng --oplogReplay --drop --gzip --archive=...
    (MongoDB tự động bỏ qua local.*, config.* và không ghi đè admin.system.users/roles
    khi không bật --restoreDbUsersAndRoles, nên an toàn tuyệt đối cho Replica Set rs0).
  - Tùy chọn -Namespace (vd: "jobutt_db.jobs"): dùng --drop --nsInclude=... (lưu ý
    mongorestore không cho phép kết hợp --oplogReplay chung với --nsInclude).
.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts/restore-mongo.ps1 -ArchivePath backups/jobutt_backup_20261215_182852.archive.gz
#>
param(
  [Parameter(Mandatory = $true, Position = 0)]
  [string]$ArchivePath,
  [string]$Namespace = "",
  [string]$ContainerName = "jobutt-mongo-rs0",
  [string]$AdminUser = $(if ($env:MONGO_ADMIN_USER) { $env:MONGO_ADMIN_USER } else { "admin" }),
  [string]$AdminPassword = $(if ($env:MONGO_ADMIN_PASSWORD) { $env:MONGO_ADMIN_PASSWORD } else { "AdminPassword123" })
)

if (-not (Test-Path -LiteralPath $ArchivePath)) {
  Write-Error "Khong tim thay file sao luu: $ArchivePath"
  exit 1
}

$ResolvedArchive = (Resolve-Path -LiteralPath $ArchivePath).Path
$FileInfo = Get-Item -LiteralPath $ResolvedArchive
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

  if ([string]::IsNullOrWhiteSpace($Namespace)) {
    Write-Host "`n[2/3] Dang chay mongorestore --oplogReplay --drop --gzip..." -ForegroundColor Yellow
    & docker exec $ContainerName mongorestore `
      "--username=$AdminUser" `
      "--password=$AdminPassword" `
      "--authenticationDatabase=admin" `
      "--oplogReplay" `
      "--drop" `
      "--gzip" `
      "--archive=$ContainerArchive"
  }
  else {
    Write-Host "`n[2/3] Dang chay mongorestore --drop --nsInclude=$Namespace --gzip..." -ForegroundColor Yellow
    & docker exec $ContainerName mongorestore `
      "--username=$AdminUser" `
      "--password=$AdminPassword" `
      "--authenticationDatabase=admin" `
      "--drop" `
      "--nsInclude=$Namespace" `
      "--gzip" `
      "--archive=$ContainerArchive"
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
Write-Host " KHOI PHUC NGUYEN TRANG jobutt_db THANH CONG" -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Green
Write-Host ("File nguon               : {0}" -f $FileInfo.Name)
Write-Host ("Che do khoi phuc         : {0}" -f $(if ([string]::IsNullOrWhiteSpace($Namespace)) { "Point-in-Time (--oplogReplay --drop)" } else { "Namespace (--drop --nsInclude=$Namespace)" }))
Write-Host ("Thoi gian phuc hoi (RTO) : {0} giay" -f $RtoSec)
Write-Host "Buoc tiep theo           : npm --prefix backend run db:verify"
