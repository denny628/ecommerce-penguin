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

IF NOT EXISTS (SELECT 1 FROM dbo.__SchemaVersions WHERE Version = 'V004')
BEGIN
    IF OBJECT_ID(N'dbo.Products', N'U') IS NULL OR
       OBJECT_ID(N'dbo.ProductVariants', N'U') IS NULL
    BEGIN
        THROW 51010, 'V004 requires Products and ProductVariants.', 1;
    END;

    IF EXISTS
    (
        SELECT 1
        FROM dbo.Products
        WHERE LEN(LTRIM(RTRIM(Name))) = 0
           OR Price < 0
           OR JpyPrice < 0
    )
    BEGIN
        THROW 51011, 'Products contains blank names or negative prices. Correct the data before applying V004.', 1;
    END;

    IF EXISTS
    (
        SELECT 1
        FROM dbo.ProductVariants
        WHERE LEN(LTRIM(RTRIM(Size))) = 0
           OR DATALENGTH(Size) <> DATALENGTH(LTRIM(RTRIM(Size)))
           OR LEN(LTRIM(RTRIM(Color))) = 0
           OR DATALENGTH(Color) <> DATALENGTH(LTRIM(RTRIM(Color)))
           OR Stock < 0
           OR Price < 0
    )
    BEGIN
        THROW 51012, 'ProductVariants contains blank, untrimmed, or negative values. Correct the data before applying V004.', 1;
    END;

    IF EXISTS
    (
        SELECT 1
        FROM dbo.ProductVariants
        GROUP BY ProductID, Size, Color
        HAVING COUNT(*) > 1
    )
    BEGIN
        THROW 51013, 'ProductVariants contains duplicate ProductID, Size, and Color combinations. Resolve them before applying V004.', 1;
    END;

    IF OBJECT_ID(N'dbo.CK_Products_Name_NotBlank', N'C') IS NULL
        ALTER TABLE dbo.Products WITH CHECK
            ADD CONSTRAINT CK_Products_Name_NotBlank
            CHECK (LEN(LTRIM(RTRIM(Name))) > 0);

    IF OBJECT_ID(N'dbo.CK_Products_Price_NonNegative', N'C') IS NULL
        ALTER TABLE dbo.Products WITH CHECK
            ADD CONSTRAINT CK_Products_Price_NonNegative
            CHECK (Price >= 0);

    IF OBJECT_ID(N'dbo.CK_Products_JpyPrice_NonNegative', N'C') IS NULL
        ALTER TABLE dbo.Products WITH CHECK
            ADD CONSTRAINT CK_Products_JpyPrice_NonNegative
            CHECK (JpyPrice IS NULL OR JpyPrice >= 0);

    IF OBJECT_ID(N'dbo.CK_ProductVariants_Size_NotBlank', N'C') IS NULL
        ALTER TABLE dbo.ProductVariants WITH CHECK
            ADD CONSTRAINT CK_ProductVariants_Size_NotBlank
            CHECK (LEN(LTRIM(RTRIM(Size))) > 0 AND DATALENGTH(Size) = DATALENGTH(LTRIM(RTRIM(Size))));

    IF OBJECT_ID(N'dbo.CK_ProductVariants_Color_NotBlank', N'C') IS NULL
        ALTER TABLE dbo.ProductVariants WITH CHECK
            ADD CONSTRAINT CK_ProductVariants_Color_NotBlank
            CHECK (LEN(LTRIM(RTRIM(Color))) > 0 AND DATALENGTH(Color) = DATALENGTH(LTRIM(RTRIM(Color))));

    IF OBJECT_ID(N'dbo.CK_ProductVariants_Stock_NonNegative', N'C') IS NULL
        ALTER TABLE dbo.ProductVariants WITH CHECK
            ADD CONSTRAINT CK_ProductVariants_Stock_NonNegative
            CHECK (Stock >= 0);

    IF OBJECT_ID(N'dbo.CK_ProductVariants_Price_NonNegative', N'C') IS NULL
        ALTER TABLE dbo.ProductVariants WITH CHECK
            ADD CONSTRAINT CK_ProductVariants_Price_NonNegative
            CHECK (Price >= 0);

    ALTER TABLE dbo.Products WITH CHECK CHECK CONSTRAINT CK_Products_Name_NotBlank;
    ALTER TABLE dbo.Products WITH CHECK CHECK CONSTRAINT CK_Products_Price_NonNegative;
    ALTER TABLE dbo.Products WITH CHECK CHECK CONSTRAINT CK_Products_JpyPrice_NonNegative;
    ALTER TABLE dbo.ProductVariants WITH CHECK CHECK CONSTRAINT CK_ProductVariants_Size_NotBlank;
    ALTER TABLE dbo.ProductVariants WITH CHECK CHECK CONSTRAINT CK_ProductVariants_Color_NotBlank;
    ALTER TABLE dbo.ProductVariants WITH CHECK CHECK CONSTRAINT CK_ProductVariants_Stock_NonNegative;
    ALTER TABLE dbo.ProductVariants WITH CHECK CHECK CONSTRAINT CK_ProductVariants_Price_NonNegative;

    IF NOT EXISTS
    (
        SELECT 1
        FROM sys.indexes
        WHERE object_id = OBJECT_ID(N'dbo.ProductVariants')
          AND name = N'UX_ProductVariants_ProductID_Size_Color'
    )
    BEGIN
        CREATE UNIQUE INDEX UX_ProductVariants_ProductID_Size_Color
            ON dbo.ProductVariants (ProductID, Size, Color);
    END;

    INSERT INTO dbo.__SchemaVersions (Version) VALUES ('V004');
END;

IF
(
    SELECT COUNT(*)
    FROM sys.check_constraints
    WHERE parent_object_id IN (OBJECT_ID(N'dbo.Products'), OBJECT_ID(N'dbo.ProductVariants'))
      AND name IN
    (
        N'CK_Products_Name_NotBlank',
        N'CK_Products_Price_NonNegative',
        N'CK_Products_JpyPrice_NonNegative',
        N'CK_ProductVariants_Size_NotBlank',
        N'CK_ProductVariants_Color_NotBlank',
        N'CK_ProductVariants_Stock_NonNegative',
        N'CK_ProductVariants_Price_NonNegative'
    )
      AND is_disabled = 0
      AND is_not_trusted = 0
) <> 7
BEGIN
    THROW 51014, 'V004 product check constraints are missing, disabled, or untrusted.', 1;
END;

IF NOT EXISTS
(
    SELECT 1
    FROM sys.indexes
    WHERE object_id = OBJECT_ID(N'dbo.ProductVariants')
      AND name = N'UX_ProductVariants_ProductID_Size_Color'
      AND is_unique = 1
      AND is_disabled = 0
)
BEGIN
    THROW 51015, 'V004 product variant unique index is missing, disabled, or not unique.', 1;
END;

COMMIT TRANSACTION;
