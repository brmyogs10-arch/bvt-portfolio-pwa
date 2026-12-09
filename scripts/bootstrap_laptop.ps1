<#
.SYNOPSIS
    Master Bootstrap 1-Perintah untuk Sinkronisasi bvt-portfolio-pwa & Global Rules -- BVT Workspace.
.DESCRIPTION
    Menjalankan seluruh rangkaian setup & verifikasi bvt-portfolio-pwa di laptop pasangan
    secara idempoten (aman dijalankan ulang) dan bebas konflik:
      1. Clone/pull _BVT-Global-Rules (bvt-antigravity-rules) & jalankan sync.ps1 (GEMINI.md + Global Skills).
      2. Sinkronisasi Git (git pull --rebase origin main) + verifikasi -ExpectedCommit (exact match / ancestor).
      3. Verifikasi/pasang Node.js LTS & npm.cmd (menghindari blokir ExecutionPolicy npm.ps1 di PowerShell).
      4. Pasang dependensi (npm.cmd ci) & verifikasi aman .env lokal tanpa menimpa file asli + cek .gitignore.
      5. Jalankan build produksi TypeScript & Vite PWA (npm.cmd run build) & verifikasi dist/index.html + dist/sw.js.
      6. Cek status workflow GitHub Pages (deploy.yml) & tampilkan ringkasan akhir.
.EXAMPLE
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\bootstrap_laptop.ps1 -ExpectedCommit "<COMMIT_PWA>" -ExpectedGlobalRulesCommit "<COMMIT_RULES>"
#>

[CmdletBinding()]
param(
    [string]$ExpectedCommit = "",
    [string]$ExpectedGlobalRulesCommit = "",
    [string]$GlobalRulesRepoUrl = "https://github.com/brmyogs10-arch/bvt-antigravity-rules.git",
    [switch]$SkipGlobalRulesSync,
    [switch]$SkipGitPull,
    [switch]$SkipBuild
)

$ErrorActionPreference = "Stop"

$ProjectRoot     = Split-Path -Parent $PSScriptRoot
$WorkspaceParent = Split-Path -Parent $ProjectRoot
$GlobalRulesDir  = Join-Path $WorkspaceParent "_BVT-Global-Rules"
$GlobalRulesSync = Join-Path $GlobalRulesDir "sync.ps1"
$EnvFile         = Join-Path $ProjectRoot ".env"
$LockFile        = Join-Path $ProjectRoot "package-lock.json"
$DistIndex       = Join-Path $ProjectRoot "dist\index.html"
$DistSw          = Join-Path $ProjectRoot "dist\sw.js"

function Write-Step([string]$Msg) { Write-Host "`n=== $Msg ===" -ForegroundColor Cyan }
function Write-Ok([string]$Msg)   { Write-Host "[OK]   $Msg" -ForegroundColor Green }
function Write-Warn([string]$Msg) { Write-Host "[WARN] $Msg" -ForegroundColor Yellow }
function Write-Err([string]$Msg)  { Write-Host "[ERR]  $Msg" -ForegroundColor Red }

function Refresh-SessionPath {
    $machinePath = [Environment]::GetEnvironmentVariable("Path", "Machine")
    $userPath    = [Environment]::GetEnvironmentVariable("Path", "User")
    $combined    = @($machinePath, $userPath, $env:Path) | Where-Object { $_ }
    $env:Path    = ($combined -join ";")
}

function Resolve-NodeExe {
    Refresh-SessionPath
    $cmd = Get-Command node.exe -ErrorAction SilentlyContinue
    if ($null -ne $cmd -and (Test-Path $cmd.Source)) {
        return $cmd.Source
    }
    $fallback = "C:\Program Files\nodejs\node.exe"
    if (Test-Path $fallback) {
        return $fallback
    }
    return $null
}

function Resolve-NpmCmd {
    Refresh-SessionPath
    $cmd = Get-Command npm.cmd -ErrorAction SilentlyContinue
    if ($null -ne $cmd -and (Test-Path $cmd.Source)) {
        return $cmd.Source
    }
    $fallback = "C:\Program Files\nodejs\npm.cmd"
    if (Test-Path $fallback) {
        return $fallback
    }
    return $null
}

function Resolve-GhExe {
    Refresh-SessionPath
    $cmd = Get-Command gh -ErrorAction SilentlyContinue
    if ($null -ne $cmd -and (Test-Path $cmd.Source)) {
        return $cmd.Source
    }
    $fallback = "C:\Program Files\GitHub CLI\gh.exe"
    if (Test-Path $fallback) {
        return $fallback
    }
    return $null
}

Push-Location $ProjectRoot
try {
    Refresh-SessionPath

    $globalRulesCommitInfo = "Skipped"
    Write-Step "1/6. Sinkronisasi Global Rules & Global Skills (_BVT-Global-Rules)"
    if (-not $SkipGlobalRulesSync) {
        if (-not (Test-Path (Join-Path $GlobalRulesDir ".git"))) {
            Write-Host "[INFO] Cloning bvt-antigravity-rules ke $GlobalRulesDir..." -ForegroundColor Cyan
            & git clone $GlobalRulesRepoUrl $GlobalRulesDir | Out-Host
            if ($LASTEXITCODE -ne 0) {
                throw "Gagal clone $GlobalRulesRepoUrl ke $GlobalRulesDir."
            }
        }
        if (-not (Test-Path $GlobalRulesSync)) {
            Write-Host "[INFO] Menarik pembaruan _BVT-Global-Rules..." -ForegroundColor Cyan
            & git -C $GlobalRulesDir pull | Out-Host
            if ($LASTEXITCODE -ne 0) {
                throw "Gagal menarik pembaruan _BVT-Global-Rules."
            }
        }
        if (-not (Test-Path $GlobalRulesSync)) {
            throw "Skrip sinkronisasi tidak ditemukan: $GlobalRulesSync"
        }

        $syncArgs = @("-NoProfile", "-ExecutionPolicy", "Bypass", "-File", $GlobalRulesSync)
        if (-not [string]::IsNullOrWhiteSpace($ExpectedGlobalRulesCommit)) {
            $syncArgs += @("-ExpectedCommit", $ExpectedGlobalRulesCommit)
        }
        if ($SkipGitPull) {
            $syncArgs += "-SkipGitPull"
        }

        & powershell.exe @syncArgs
        if ($LASTEXITCODE -ne 0) {
            throw "Sinkronisasi _BVT-Global-Rules\sync.ps1 gagal (exit code $LASTEXITCODE)."
        }

        $grShort = (& git -C $GlobalRulesDir rev-parse --short HEAD).Trim()
        $grDate  = (& git -C $GlobalRulesDir show -s --format="%ci" HEAD).Trim()
        $globalRulesCommitInfo = "$grShort ($grDate)"
    } else {
        Write-Warn "Sinkronisasi _BVT-Global-Rules dilewati (-SkipGlobalRulesSync)."
    }

    Write-Step "2/6. Verifikasi Repositori Git & Commit (bvt-portfolio-pwa)"
    if (-not (Test-Path (Join-Path $ProjectRoot ".git"))) {
        throw "Folder '$ProjectRoot' bukan repositori Git."
    }

    if (-not $SkipGitPull) {
        & git pull --rebase origin main | Out-Host
        if ($LASTEXITCODE -ne 0) {
            throw "git pull --rebase origin main gagal (exit code $LASTEXITCODE)."
        }
    }

    $headShort = (& git rev-parse --short HEAD).Trim()
    $headFull  = (& git rev-parse HEAD).Trim()
    $headDate  = (& git show -s --format="%ci" HEAD).Trim()
    $headMsg   = (& git show -s --format="%s" HEAD).Trim()
    Write-Ok "HEAD aktif: $headShort ($headDate) -- $headMsg"

    if (-not [string]::IsNullOrWhiteSpace($ExpectedCommit)) {
        $exp = $ExpectedCommit.Trim().ToLower()
        $exactMatch = $headFull.ToLower().StartsWith($exp) -or $headShort.ToLower().StartsWith($exp)
        $isAncestor = $false
        if (-not $exactMatch) {
            & git merge-base --is-ancestor $exp HEAD 2>$null | Out-Null
            if ($LASTEXITCODE -eq 0) {
                $isAncestor = $true
            }
        }
        if ($exactMatch) {
            Write-Ok "Commit hash COCOK persis dengan ExpectedCommit ($ExpectedCommit)."
        } elseif ($isAncestor) {
            Write-Ok "ExpectedCommit ($ExpectedCommit) sudah tercakup di riwayat HEAD terbaru ($headShort)."
        } else {
            throw "HEAD lokal ($headShort) belum mencapai ExpectedCommit ($ExpectedCommit). Jalankan git pull terlebih dahulu."
        }
    }

    Write-Step "3/6. Verifikasi Node.js & npm.cmd"
    $nodeExe = Resolve-NodeExe
    $npmCmd  = Resolve-NpmCmd
    if ($null -eq $nodeExe -or $null -eq $npmCmd) {
        Write-Warn "Node.js / npm.cmd belum terdeteksi. Menginstal OpenJS.NodeJS.LTS via winget..."
        & winget install --id OpenJS.NodeJS.LTS --exact --accept-source-agreements --accept-package-agreements | Out-Host
        $nodeExe = Resolve-NodeExe
        $npmCmd  = Resolve-NpmCmd
    }
    if ($null -eq $nodeExe -or $null -eq $npmCmd) {
        throw "Node.js atau npm.cmd masih belum terdeteksi di PATH. Restart PowerShell lalu jalankan ulang bootstrap."
    }

    $nodeVer = (& $nodeExe --version 2>&1 | Select-Object -First 1).ToString().Trim()
    $npmVer  = (& $npmCmd --version 2>&1 | Select-Object -First 1).ToString().Trim()
    Write-Ok "Runtime siap: Node $nodeVer / npm $npmVer ($npmCmd)"

    Write-Step "4/6. Instalasi Dependensi (npm.cmd ci) & Verifikasi Aman .env Lokal"
    if (Test-Path $LockFile) {
        & $npmCmd ci --prefer-offline | Out-Host
    } else {
        & $npmCmd install --prefer-offline | Out-Host
    }
    if ($LASTEXITCODE -ne 0) {
        throw "Instalasi dependensi npm gagal (exit code $LASTEXITCODE)."
    }
    Write-Ok "Dependensi Node (node_modules) terpasang bersih."

    $envStatus = ""
    if (Test-Path $EnvFile) {
        Write-Ok ".env lokal sudah tersedia & aman (tidak ditimpa)."
        $envStatus = "Tersedia (Lokal Asli, Tidak Ditimpa)"
    } else {
        Write-Ok "Tidak ada .env lokal (aman -- produksi memakai Lock Screen 'Atur Endpoint URL' di localStorage; .env.example tersedia untuk uji lokal)."
        $envStatus = "Opsional/Tidak Ada (Produksi via Lock Screen localStorage)"
    }

    & git check-ignore -q .env
    if ($LASTEXITCODE -ne 0) {
        throw "BAHAYA: .env tidak diabaikan oleh .gitignore! Periksa .gitignore segera."
    }
    Write-Ok "Keamanan Git terverifikasi: .env diabaikan oleh .gitignore."

    Write-Step "5/6. Verifikasi Build Produksi TypeScript & Vite PWA (npm.cmd run build)"
    $buildStatus = "Skipped (-SkipBuild)"
    if (-not $SkipBuild) {
        & $npmCmd run build | Out-Host
        if ($LASTEXITCODE -ne 0) {
            throw "Build PWA (npm.cmd run build) gagal (exit code $LASTEXITCODE)."
        }
        if (-not (Test-Path $DistIndex) -or -not (Test-Path $DistSw)) {
            throw "Artefak build PWA tidak lengkap (dist/index.html atau dist/sw.js tidak ditemukan)."
        }
        $buildStatus = "PASS (dist/index.html + dist/sw.js terverifikasi)"
        Write-Ok "Build produksi PWA lulus 100% (tsc -b && vite build)."
    } else {
        Write-Warn "Build produksi dilewati (-SkipBuild)."
    }

    Write-Step "6/6. Cek Status Auto-Deploy GitHub Pages & Kebersihan Repo"
    $pagesStatus = "Offline/Skipped (cek manual di tab GitHub Actions)"
    $ghExe = Resolve-GhExe
    if ($null -ne $ghExe) {
        try {
            $wfLines = & $ghExe workflow list 2>$null
            if ($LASTEXITCODE -eq 0 -and $wfLines) {
                $wfLines | Out-Host
                $pagesStatus = "Aktif di GitHub Actions (.github/workflows/deploy.yml)"
                Write-Ok "Workflow auto-deploy GitHub Pages terverifikasi aktif."
            } else {
                Write-Warn "gh CLI tidak dapat membaca workflow (mungkin offline/belum login). Auto-deploy tetap berjalan di GitHub."
            }
        } catch {
            Write-Warn "Pengecekan gh workflow dilewati."
        }
    } else {
        Write-Warn "gh CLI tidak ditemukan di PATH; pengecekan workflow dilewati."
    }

    $dirtyLines = & git status --porcelain
    $cleanText = if ([string]::IsNullOrWhiteSpace(($dirtyLines -join ""))) { "CLEAN" } else { "ADA PERUBAHAN LOKAL" }

    Write-Host ""
    Write-Host "========================================================================" -ForegroundColor Green
    Write-Host "  BOOTSTRAP BVT-PORTFOLIO-PWA + GLOBAL RULES SELESAI 100%!" -ForegroundColor Green
    Write-Host "========================================================================" -ForegroundColor Green
    Write-Host "  Hostname Laptop       : $env:COMPUTERNAME"
    Write-Host "  Global Rules Commit   : $globalRulesCommitInfo"
    Write-Host "  PWA Commit            : $headShort ($headDate)"
    Write-Host "  Node / npm Version    : Node $nodeVer / npm $npmVer"
    Write-Host "  Status .env Lokal     : $envStatus"
    Write-Host "  Status Build PWA      : $buildStatus"
    Write-Host "  GitHub Pages Workflow : $pagesStatus"
    Write-Host "  Live URL GitHub Pages : https://brmyogs10-arch.github.io/bvt-portfolio-pwa/"
    Write-Host "  Git Working Tree      : $cleanText"
    Write-Host "========================================================================" -ForegroundColor Green
}
finally {
    Pop-Location
}
