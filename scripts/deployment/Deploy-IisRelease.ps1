[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][ValidateSet('Test', 'Production')][string]$Environment,
    [Parameter(Mandatory = $true)][ValidatePattern('^[A-Za-z0-9._-]+$')][string]$ReleaseId,
    [Parameter(Mandatory = $true)][string]$ArtifactDirectory,
    [Parameter(Mandatory = $true)][string]$DeployRoot,
    [Parameter(Mandatory = $true)][string]$ApiSiteName,
    [Parameter(Mandatory = $true)][string]$FrontendServiceName,
    [Parameter(Mandatory = $true)][uri]$ReadyUrl,
    [Parameter(Mandatory = $true)][uri]$FrontendUrl
)

$ErrorActionPreference = 'Stop'
Import-Module WebAdministration

$apiAppPoolName = (Get-Item "IIS:\Sites\$ApiSiteName").applicationPool
if ([string]::IsNullOrWhiteSpace($apiAppPoolName)) {
    throw "IIS API Site does not have an Application Pool: $ApiSiteName"
}

$releaseRoot = Join-Path $DeployRoot "releases\$ReleaseId"
$apiRelease = Join-Path $releaseRoot 'api'
$frontendRelease = Join-Path $releaseRoot 'frontend'
$apiCurrent = Join-Path $DeployRoot 'api-current'
$frontendCurrent = Join-Path $DeployRoot 'frontend-current'
$previousApiTarget = if (Test-Path $apiCurrent) { (Get-Item $apiCurrent).Target } else { $null }
$previousFrontendTarget = if (Test-Path $frontendCurrent) { (Get-Item $frontendCurrent).Target } else { $null }
$artifactApi = Join-Path $ArtifactDirectory 'api'
$artifactFrontend = Join-Path $ArtifactDirectory 'frontend'

foreach ($requiredPath in @(
    $artifactApi,
    $artifactFrontend,
    (Join-Path $artifactApi 'web.config'),
    (Join-Path $artifactFrontend 'server.js')
)) {
    if (-not (Test-Path $requiredPath)) {
        throw "Deployment artifact is incomplete: $requiredPath"
    }
}

New-Item -ItemType Directory -Force -Path $releaseRoot | Out-Null
Copy-Item -Recurse -Force $artifactApi $releaseRoot
Copy-Item -Recurse -Force $artifactFrontend $releaseRoot

function Set-ReleaseJunction([string]$Path, [string]$Target) {
    $existingPath = Get-Item -LiteralPath $Path -Force -ErrorAction SilentlyContinue
    if ($null -ne $existingPath) {
        if (-not $existingPath.PSIsContainer) {
            throw "Release junction path is not a directory: $Path"
        }

        [System.IO.Directory]::Delete($Path, $false)
    }

    New-Item -ItemType Junction -Path $Path -Target $Target | Out-Null
}

function Test-Endpoint([uri]$Url) {
    for ($attempt = 1; $attempt -le 12; $attempt++) {
        try {
            $response = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 10
            if ($response.StatusCode -eq 200) { return $true }
        } catch {
            Write-Verbose "Health check attempt $attempt failed for $Url"
        }
        Start-Sleep -Seconds 5
    }

    return $false
}

try {
    Stop-WebSite -Name $ApiSiteName
    Stop-WebAppPool -Name $apiAppPoolName -ErrorAction SilentlyContinue
    Stop-Service -Name $FrontendServiceName -ErrorAction Stop
    Set-ReleaseJunction $apiCurrent $apiRelease
    Set-ReleaseJunction $frontendCurrent $frontendRelease
    Set-ItemProperty "IIS:\Sites\$ApiSiteName" -Name physicalPath -Value $apiCurrent
    Start-WebAppPool -Name $apiAppPoolName
    Start-WebSite -Name $ApiSiteName
    Start-Service -Name $FrontendServiceName

    if (-not (Test-Endpoint -Url $ReadyUrl)) {
        throw "$Environment API health check failed: $ReadyUrl"
    }
    if (-not (Test-Endpoint -Url $FrontendUrl)) {
        throw "$Environment frontend health check failed: $FrontendUrl"
    }
} catch {
    Stop-WebSite -Name $ApiSiteName -ErrorAction SilentlyContinue
    Stop-WebAppPool -Name $apiAppPoolName -ErrorAction SilentlyContinue
    Stop-Service -Name $FrontendServiceName -ErrorAction SilentlyContinue
    if ($previousApiTarget -and $previousFrontendTarget) {
        Set-ReleaseJunction $apiCurrent $previousApiTarget
        Set-ReleaseJunction $frontendCurrent $previousFrontendTarget
        Start-WebAppPool -Name $apiAppPoolName
        Start-WebSite -Name $ApiSiteName -ErrorAction SilentlyContinue
        Start-Service -Name $FrontendServiceName -ErrorAction SilentlyContinue
    } else {
        Write-Warning 'No complete previous release exists; services remain stopped.'
    }
    throw
}
