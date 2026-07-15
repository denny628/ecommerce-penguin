SET XACT_ABORT ON;
BEGIN TRANSACTION;

IF OBJECT_ID('dbo.__SchemaVersions', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.__SchemaVersions
    (
        Version nvarchar(100) NOT NULL PRIMARY KEY,
        AppliedAtUtc datetime2 NOT NULL
            CONSTRAINT DF_SchemaVersions_AppliedAtUtc DEFAULT SYSUTCDATETIME()
    );
END;

IF NOT EXISTS (SELECT 1 FROM dbo.__SchemaVersions WHERE Version = 'V001')
BEGIN
    IF COL_LENGTH('dbo.Users', 'Instagram') IS NULL
    BEGIN
        ALTER TABLE dbo.Users ADD Instagram nvarchar(100) NULL;
    END;

    IF COL_LENGTH('dbo.Products', 'AutoUnpublishAt') IS NULL
    BEGIN
        ALTER TABLE dbo.Products ADD AutoUnpublishAt datetime2 NULL;
    END;

    INSERT INTO dbo.__SchemaVersions (Version) VALUES ('V001');
END;

COMMIT TRANSACTION;
