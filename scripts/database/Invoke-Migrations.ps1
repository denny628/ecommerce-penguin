[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][ValidatePattern('^[A-Za-z0-9._,\\-]+$')][string]$Server,
    [Parameter(Mandatory = $true)][ValidatePattern('^[A-Za-z0-9_]+$')][string]$Database,
    [string]$Username = '',
    [string]$Password = '',
    [switch]$IntegratedSecurity,
    [switch]$BackupBeforeMigrate,
    [string]$BackupDirectory = 'C:\ECommerce\backups',
    [string]$MigrationsPath = (Join-Path $PSScriptRoot '..\..\Database\Migrations'),
    [string]$SeedFile = ''
)

$ErrorActionPreference = 'Stop'

if (-not (Get-Command sqlcmd -ErrorAction SilentlyContinue)) {
    throw 'sqlcmd is required. Install Microsoft SQL Server command-line tools on the IIS server.'
}

if (-not $IntegratedSecurity -and ([string]::IsNullOrWhiteSpace($Username) -or [string]::IsNullOrWhiteSpace($Password))) {
    throw 'Provide Username and Password, or use IntegratedSecurity.'
}

$connectionArgs = @('-S', $Server, '-d', $Database, '-b', '-r', '1')
if ($IntegratedSecurity) {
    $connectionArgs += '-E'
} else {
    $env:SQLCMDPASSWORD = $Password
    $connectionArgs += @('-U', $Username)
}

try {
    if ($BackupBeforeMigrate) {
        New-Item -ItemType Directory -Force -Path $BackupDirectory | Out-Null
        $timestamp = Get-Date -Format 'yyyyMMdd-HHmmss'
        $backupPath = Join-Path $BackupDirectory "$Database-$timestamp.bak"
        $escapedBackupPath = $backupPath.Replace("'", "''")
        $backupQuery = "BACKUP DATABASE [$Database] TO DISK = N'$escapedBackupPath' WITH COPY_ONLY, CHECKSUM, INIT"
        & sqlcmd @connectionArgs -Q $backupQuery
        if ($LASTEXITCODE -ne 0) { throw "Database backup failed with exit code $LASTEXITCODE." }
    }

    $migrationFiles = Get-ChildItem -Path $MigrationsPath -Filter 'V*.sql' | Sort-Object Name
    if ($migrationFiles.Count -eq 0) { throw "No migration files found in $MigrationsPath." }

    foreach ($migration in $migrationFiles) {
        Write-Host "Applying $($migration.Name)..."
        & sqlcmd @connectionArgs -i $migration.FullName
        if ($LASTEXITCODE -ne 0) { throw "Migration $($migration.Name) failed with exit code $LASTEXITCODE." }
    }

    if (-not [string]::IsNullOrWhiteSpace($SeedFile)) {
        & sqlcmd @connectionArgs -i $SeedFile
        if ($LASTEXITCODE -ne 0) { throw "Seed file $SeedFile failed with exit code $LASTEXITCODE." }
    }
} finally {
    Remove-Item Env:SQLCMDPASSWORD -ErrorAction SilentlyContinue
}
