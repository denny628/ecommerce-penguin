SET XACT_ABORT ON;

BEGIN TRANSACTION;

IF OBJECT_ID(N'dbo.__SchemaVersions', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.__SchemaVersions
    (
        Version nvarchar(100) NOT NULL PRIMARY KEY,
        AppliedAtUtc datetime2 NOT NULL
            CONSTRAINT DF_SchemaVersions_AppliedAtUtc DEFAULT SYSUTCDATETIME()
    );
END;

IF NOT EXISTS (SELECT 1 FROM dbo.__SchemaVersions WHERE Version = 'V002')
BEGIN
    IF OBJECT_ID(N'dbo.BankAccountSettings', N'U') IS NULL
    BEGIN
        CREATE TABLE dbo.BankAccountSettings
        (
            BankAccountSettingID int NOT NULL,
            BankName nvarchar(100) NOT NULL,
            BankCode char(3) NOT NULL,
            AccountNameEncrypted nvarchar(max) NOT NULL,
            AccountNumberEncrypted nvarchar(max) NOT NULL,
            UpdatedAt datetime2 NOT NULL,
            UpdatedByUserID int NOT NULL,
            CONSTRAINT PK_BankAccountSettings
                PRIMARY KEY (BankAccountSettingID),
            CONSTRAINT CK_BankAccountSettings_Singleton
                CHECK (BankAccountSettingID = 1),
            CONSTRAINT CK_BankAccountSettings_BankCode
                CHECK (BankCode NOT LIKE '%[^0-9]%' AND LEN(BankCode) = 3),
            CONSTRAINT FK_BankAccountSettings_Users_UpdatedByUserID
                FOREIGN KEY (UpdatedByUserID)
                REFERENCES dbo.Users (UserID)
                ON DELETE NO ACTION
        );

        CREATE INDEX IX_BankAccountSettings_UpdatedByUserID
            ON dbo.BankAccountSettings (UpdatedByUserID);
    END;

    INSERT INTO dbo.__SchemaVersions (Version) VALUES ('V002');
END;

COMMIT TRANSACTION;
