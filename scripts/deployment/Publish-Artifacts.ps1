[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string]$OutputDirectory,
    [Parameter(Mandatory = $true)][string]$ApiBaseUrl,
    [Parameter(Mandatory = $true)][string]$GoogleClientId,
    [Parameter(Mandatory = $true)][string]$EcpayMerchantId,
    [ValidateSet('stage', 'production')][string]$EcpayEnvironment = 'production'
)

$ErrorActionPreference = 'Stop'
$repoRoot = Resolve-Path (Join-Path $PSScriptRoot '..\..')
$apiOutput = Join-Path $OutputDirectory 'api'
$frontendOutput = Join-Path $OutputDirectory 'frontend'

if (Test-Path $OutputDirectory) { Remove-Item -Recurse -Force $OutputDirectory }
New-Item -ItemType Directory -Force -Path $apiOutput, $frontendOutput | Out-Null

dotnet publish (Join-Path $repoRoot 'Backend\ECommerce.API\ECommerce.API.csproj') -c Release -o $apiOutput --no-restore
if ($LASTEXITCODE -ne 0) { throw 'Backend publish failed.' }

Push-Location (Join-Path $repoRoot 'frontend')
try {
    $env:NEXT_PUBLIC_API_BASE_URL = $ApiBaseUrl
    $env:NEXT_PUBLIC_GOOGLE_CLIENT_ID = $GoogleClientId
    $env:NEXT_PUBLIC_ECPAY_LOGISTICS_MERCHANT_ID = $EcpayMerchantId
    $env:NEXT_PUBLIC_ECPAY_LOGISTICS_ENV = $EcpayEnvironment
    npm ci
    if ($LASTEXITCODE -ne 0) { throw 'Frontend npm ci failed.' }
    npm run build
    if ($LASTEXITCODE -ne 0) { throw 'Frontend build failed.' }

    Copy-Item -Recurse -Force '.next\standalone\*' $frontendOutput
    New-Item -ItemType Directory -Force -Path (Join-Path $frontendOutput '.next') | Out-Null
    Copy-Item -Recurse -Force '.next\static' (Join-Path $frontendOutput '.next\static')
    Copy-Item -Recurse -Force 'public' (Join-Path $frontendOutput 'public')
} finally {
    Pop-Location
}
