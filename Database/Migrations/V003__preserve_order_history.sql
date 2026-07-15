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

IF NOT EXISTS (SELECT 1 FROM dbo.__SchemaVersions WHERE Version = 'V003')
BEGIN
    IF OBJECT_ID(N'dbo.ProductVariants', N'U') IS NULL OR
       OBJECT_ID(N'dbo.OrderDetails', N'U') IS NULL OR
       OBJECT_ID(N'dbo.Orders', N'U') IS NULL OR
       OBJECT_ID(N'dbo.Products', N'U') IS NULL
    BEGIN
        THROW 51000, 'V003 requires Products, ProductVariants, Orders, and OrderDetails.', 1;
    END;

    IF COL_LENGTH(N'dbo.ProductVariants', N'Size') IS NULL OR
       COL_LENGTH(N'dbo.ProductVariants', N'Color') IS NULL OR
       COL_LENGTH(N'dbo.ProductVariants', N'Stock') IS NULL OR
       COL_LENGTH(N'dbo.ProductVariants', N'Price') IS NULL
    BEGIN
        THROW 51004, 'V003 requires the core ProductVariants columns.', 1;
    END;

    IF COL_LENGTH(N'dbo.ProductVariants', N'IsActive') IS NULL
    BEGIN
        ALTER TABLE dbo.ProductVariants ADD IsActive bit NULL;
    END;

    DECLARE @DropProductVariantDefaults nvarchar(max);

    SELECT @DropProductVariantDefaults = STRING_AGG(
        CONVERT(nvarchar(max),
            N'ALTER TABLE dbo.ProductVariants DROP CONSTRAINT ' + QUOTENAME(dc.name) + N';'),
        CHAR(10))
    FROM sys.default_constraints AS dc
    INNER JOIN sys.columns AS c
        ON c.object_id = dc.parent_object_id
       AND c.column_id = dc.parent_column_id
    WHERE dc.parent_object_id = OBJECT_ID(N'dbo.ProductVariants')
      AND c.name IN (N'Size', N'Color', N'Stock', N'IsActive');

    IF COALESCE(@DropProductVariantDefaults, N'') <> N''
        EXEC sys.sp_executesql @DropProductVariantDefaults;

    EXEC sys.sp_executesql N'
        UPDATE dbo.ProductVariants
        SET
            Size = COALESCE(Size, N''M''),
            Color = COALESCE(Color, N''官方原色''),
            Stock = COALESCE(Stock, 0),
            IsActive = COALESCE(IsActive, 1);

        IF EXISTS
        (
            SELECT 1
            FROM dbo.ProductVariants
            WHERE Price IS NULL
               OR Price > CONVERT(decimal(18,2), 99999999.99)
               OR Price < CONVERT(decimal(18,2), -99999999.99)
               OR LEN(Size) > 50
               OR LEN(Color) > 50
        )
        BEGIN
            THROW 51005, ''ProductVariants contains values that cannot fit the synchronized schema.'', 1;
        END;

        ALTER TABLE dbo.ProductVariants
            ALTER COLUMN Size nvarchar(50) NOT NULL;

        ALTER TABLE dbo.ProductVariants
            ALTER COLUMN Color nvarchar(50) NOT NULL;

        ALTER TABLE dbo.ProductVariants
            ALTER COLUMN Stock int NOT NULL;

        ALTER TABLE dbo.ProductVariants
            ALTER COLUMN Price decimal(10,2) NOT NULL;

        ALTER TABLE dbo.ProductVariants
            ALTER COLUMN IsActive bit NOT NULL;
    ';

    ALTER TABLE dbo.ProductVariants
        ADD CONSTRAINT DF_ProductVariants_Size DEFAULT (N'M') FOR Size;

    ALTER TABLE dbo.ProductVariants
        ADD CONSTRAINT DF_ProductVariants_Color DEFAULT (N'官方原色') FOR Color;

    ALTER TABLE dbo.ProductVariants
        ADD CONSTRAINT DF_ProductVariants_Stock DEFAULT (0) FOR Stock;

    ALTER TABLE dbo.ProductVariants
        ADD CONSTRAINT DF_ProductVariants_IsActive DEFAULT (1) FOR IsActive;

    DECLARE @DropProductNameDefault nvarchar(max);

    SELECT @DropProductNameDefault =
        N'ALTER TABLE dbo.OrderDetails DROP CONSTRAINT ' + QUOTENAME(dc.name) + N';'
    FROM sys.default_constraints AS dc
    INNER JOIN sys.columns AS c
        ON c.object_id = dc.parent_object_id
       AND c.column_id = dc.parent_column_id
    WHERE dc.parent_object_id = OBJECT_ID(N'dbo.OrderDetails')
      AND c.name = N'ProductName';

    IF COALESCE(@DropProductNameDefault, N'') <> N''
        EXEC sys.sp_executesql @DropProductNameDefault;

    IF COL_LENGTH(N'dbo.OrderDetails', N'ProductName') IS NULL
        ALTER TABLE dbo.OrderDetails ADD ProductName nvarchar(200) NULL;
    ELSE
        ALTER TABLE dbo.OrderDetails ALTER COLUMN ProductName nvarchar(200) NULL;

    IF COL_LENGTH(N'dbo.OrderDetails', N'VariantSize') IS NULL
        ALTER TABLE dbo.OrderDetails ADD VariantSize nvarchar(100) NULL;
    ELSE
        ALTER TABLE dbo.OrderDetails ALTER COLUMN VariantSize nvarchar(100) NULL;

    IF COL_LENGTH(N'dbo.OrderDetails', N'VariantColor') IS NULL
        ALTER TABLE dbo.OrderDetails ADD VariantColor nvarchar(100) NULL;
    ELSE
        ALTER TABLE dbo.OrderDetails ALTER COLUMN VariantColor nvarchar(100) NULL;

    EXEC sys.sp_executesql N'
        UPDATE od
        SET
            od.ProductName = COALESCE(NULLIF(LTRIM(RTRIM(od.ProductName)), N''''), p.Name),
            od.VariantSize = COALESCE(od.VariantSize, pv.Size),
            od.VariantColor = COALESCE(od.VariantColor, pv.Color)
        FROM dbo.OrderDetails AS od
        LEFT JOIN dbo.ProductVariants AS pv ON pv.VariantID = od.VariantID
        LEFT JOIN dbo.Products AS p ON p.ProductID = pv.ProductID;

        IF EXISTS
        (
            SELECT 1
            FROM dbo.OrderDetails
            WHERE ProductName IS NULL OR LTRIM(RTRIM(ProductName)) = N''''
        )
        BEGIN
            THROW 51001, ''Unable to backfill immutable order-detail product names.'', 1;
        END;

        ALTER TABLE dbo.OrderDetails
            ALTER COLUMN ProductName nvarchar(200) NOT NULL;
    ';

    ALTER TABLE dbo.OrderDetails
        ADD CONSTRAINT DF_OrderDetails_ProductName DEFAULT (N'') FOR ProductName;

    IF EXISTS
    (
        SELECT 1
        FROM dbo.OrderDetails AS od
        LEFT JOIN dbo.Orders AS o ON o.OrderID = od.OrderID
        WHERE o.OrderID IS NULL
    )
        THROW 51002, 'OrderDetails contains an OrderID without a matching order.', 1;

    IF EXISTS
    (
        SELECT 1
        FROM dbo.OrderDetails AS od
        LEFT JOIN dbo.ProductVariants AS pv ON pv.VariantID = od.VariantID
        WHERE pv.VariantID IS NULL
    )
        THROW 51003, 'OrderDetails contains a VariantID without a matching variant.', 1;

    DECLARE @DropForeignKeys nvarchar(max);

    SELECT @DropForeignKeys = STRING_AGG(
        CONVERT(nvarchar(max),
            N'ALTER TABLE dbo.OrderDetails DROP CONSTRAINT ' + QUOTENAME(targetFk.name) + N';'),
        CHAR(10))
    FROM
    (
        SELECT DISTINCT fk.name
        FROM sys.foreign_keys AS fk
        INNER JOIN sys.foreign_key_columns AS fkc
            ON fkc.constraint_object_id = fk.object_id
        INNER JOIN sys.columns AS parentColumn
            ON parentColumn.object_id = fkc.parent_object_id
           AND parentColumn.column_id = fkc.parent_column_id
        INNER JOIN sys.columns AS referencedColumn
            ON referencedColumn.object_id = fkc.referenced_object_id
           AND referencedColumn.column_id = fkc.referenced_column_id
        WHERE fk.parent_object_id = OBJECT_ID(N'dbo.OrderDetails')
          AND 1 =
          (
              SELECT COUNT(*)
              FROM sys.foreign_key_columns AS targetColumns
              WHERE targetColumns.constraint_object_id = fk.object_id
          )
          AND
          (
              (fk.referenced_object_id = OBJECT_ID(N'dbo.Orders')
               AND parentColumn.name = N'OrderID'
               AND referencedColumn.name = N'OrderID')
              OR
              (fk.referenced_object_id = OBJECT_ID(N'dbo.ProductVariants')
               AND parentColumn.name = N'VariantID'
               AND referencedColumn.name = N'VariantID')
          )
    ) AS targetFk;

    IF COALESCE(@DropForeignKeys, N'') <> N''
        EXEC sys.sp_executesql @DropForeignKeys;

    ALTER TABLE dbo.OrderDetails WITH CHECK
        ADD CONSTRAINT FK_OrderDetails_Orders_OrderID
        FOREIGN KEY (OrderID) REFERENCES dbo.Orders (OrderID)
        ON DELETE NO ACTION;

    ALTER TABLE dbo.OrderDetails WITH CHECK
        ADD CONSTRAINT FK_OrderDetails_ProductVariants_VariantID
        FOREIGN KEY (VariantID) REFERENCES dbo.ProductVariants (VariantID)
        ON DELETE NO ACTION;

    ALTER TABLE dbo.OrderDetails CHECK CONSTRAINT FK_OrderDetails_Orders_OrderID;
    ALTER TABLE dbo.OrderDetails CHECK CONSTRAINT FK_OrderDetails_ProductVariants_VariantID;

    INSERT INTO dbo.__SchemaVersions (Version) VALUES ('V003');
END;

COMMIT TRANSACTION;
