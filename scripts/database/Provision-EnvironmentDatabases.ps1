[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][ValidatePattern('^[A-Za-z0-9._,\\-]+$')][string]$Server,
    [string]$Username = '',
    [string]$Password = '',
    [switch]$IntegratedSecurity
)

$ErrorActionPreference = 'Stop'

if (-not (Get-Command sqlcmd -ErrorAction SilentlyContinue)) {
    throw 'sqlcmd is required. Install Microsoft SQL Server command-line tools on the IIS server.'
}

$connectionArgs = @('-S', $Server, '-d', 'master', '-b', '-r', '1')
if ($IntegratedSecurity) {
    $connectionArgs += '-E'
} else {
    if ([string]::IsNullOrWhiteSpace($Username) -or [string]::IsNullOrWhiteSpace($Password)) {
        throw 'Provide Username and Password, or use IntegratedSecurity.'
    }
    $env:SQLCMDPASSWORD = $Password
    $connectionArgs += @('-U', $Username)
}

try {
    $query = @"
IF DB_ID(N'ECommerceDB_Test') IS NULL CREATE DATABASE ECommerceDB_Test;
IF DB_ID(N'ECommerceDB_Prod') IS NULL CREATE DATABASE ECommerceDB_Prod;
"@
    & sqlcmd @connectionArgs -Q $query
    if ($LASTEXITCODE -ne 0) { throw "Database provisioning failed with exit code $LASTEXITCODE." }
} finally {
    Remove-Item Env:SQLCMDPASSWORD -ErrorAction SilentlyContinue
}
