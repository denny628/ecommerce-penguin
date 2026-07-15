IF COL_LENGTH('dbo.Users', 'Instagram') IS NULL
BEGIN
    ALTER TABLE dbo.Users
    ADD Instagram nvarchar(100) NULL;
END;
