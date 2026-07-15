IF OBJECT_ID(N'[__EFMigrationsHistory]') IS NULL
BEGIN
    CREATE TABLE [__EFMigrationsHistory] (
        [MigrationId] nvarchar(150) NOT NULL,
        [ProductVersion] nvarchar(32) NOT NULL,
        CONSTRAINT [PK___EFMigrationsHistory] PRIMARY KEY ([MigrationId])
    );
END;
GO

BEGIN TRANSACTION;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260711133706_InitialProductionBaseline'
)
BEGIN
    CREATE TABLE [Categories] (
        [CategoryID] int NOT NULL IDENTITY,
        [Name] nvarchar(50) NOT NULL,
        [SortOrder] int NOT NULL,
        [IsActive] bit NOT NULL,
        [ParentCategoryID] int NULL,
        CONSTRAINT [PK_Categories] PRIMARY KEY ([CategoryID]),
        CONSTRAINT [FK_Categories_Categories_ParentCategoryID] FOREIGN KEY ([ParentCategoryID]) REFERENCES [Categories] ([CategoryID])
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260711133706_InitialProductionBaseline'
)
BEGIN
    CREATE TABLE [Tags] (
        [TagID] int NOT NULL IDENTITY,
        [Name] nvarchar(100) NOT NULL,
        [IsActive] bit NOT NULL,
        [CreatedAt] datetime2 NOT NULL,
        CONSTRAINT [PK_Tags] PRIMARY KEY ([TagID])
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260711133706_InitialProductionBaseline'
)
BEGIN
    CREATE TABLE [Users] (
        [UserID] int NOT NULL IDENTITY,
        [Email] varchar(255) NOT NULL,
        [Role] varchar(20) NOT NULL,
        [FullName] nvarchar(50) NULL,
        [Phone] nvarchar(255) NULL,
        [Address] nvarchar(500) NULL,
        [Instagram] nvarchar(100) NULL,
        [CreatedAt] datetime2 NOT NULL,
        CONSTRAINT [PK_Users] PRIMARY KEY ([UserID])
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260711133706_InitialProductionBaseline'
)
BEGIN
    CREATE TABLE [Orders] (
        [OrderID] varchar(30) NOT NULL,
        [UserID] int NOT NULL,
        [TotalAmount] decimal(10,2) NOT NULL,
        [Status] nvarchar(20) NOT NULL,
        [ReceiverName] nvarchar(50) NOT NULL,
        [ReceiverPhone] nvarchar(255) NOT NULL,
        [LogisticsType] varchar(20) NOT NULL,
        [StoreId] varchar(20) NULL,
        [StoreName] nvarchar(100) NULL,
        [CreatedAt] datetime2 NOT NULL,
        [ShippingAddress] nvarchar(255) NOT NULL,
        [Instagram] nvarchar(100) NULL,
        [ReceiverEmail] varchar(255) NULL,
        [BankLastFive] varchar(5) NULL,
        [PaymentProofImageUrl] nvarchar(500) NULL,
        [PaymentSubmittedAt] datetime2 NULL,
        CONSTRAINT [PK_Orders] PRIMARY KEY ([OrderID]),
        CONSTRAINT [FK_Orders_Users_UserID] FOREIGN KEY ([UserID]) REFERENCES [Users] ([UserID]) ON DELETE CASCADE
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260711133706_InitialProductionBaseline'
)
BEGIN
    CREATE TABLE [Products] (
        [ProductID] int NOT NULL IDENTITY,
        [CategoryID] int NOT NULL,
        [SellerID] int NOT NULL,
        [Name] nvarchar(100) NOT NULL,
        [Description] nvarchar(max) NULL,
        [Price] decimal(10,2) NOT NULL,
        [JpyPrice] decimal(10,2) NULL,
        [SalesType] varchar(20) NOT NULL,
        [Notes] nvarchar(max) NULL,
        [IsActive] bit NOT NULL,
        [CreatedAt] datetime2 NOT NULL,
        [TagID] int NULL,
        [AutoUnpublishAt] datetime2 NULL,
        CONSTRAINT [PK_Products] PRIMARY KEY ([ProductID]),
        CONSTRAINT [CK_Products_Name_NotBlank] CHECK (LEN(LTRIM(RTRIM([Name]))) > 0),
        CONSTRAINT [CK_Products_Price_NonNegative] CHECK ([Price] >= 0),
        CONSTRAINT [CK_Products_JpyPrice_NonNegative] CHECK ([JpyPrice] IS NULL OR [JpyPrice] >= 0),
        CONSTRAINT [FK_Products_Categories_CategoryID] FOREIGN KEY ([CategoryID]) REFERENCES [Categories] ([CategoryID]),
        CONSTRAINT [FK_Products_Tags_TagID] FOREIGN KEY ([TagID]) REFERENCES [Tags] ([TagID]) ON DELETE SET NULL,
        CONSTRAINT [FK_Products_Users_SellerID] FOREIGN KEY ([SellerID]) REFERENCES [Users] ([UserID])
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260711133706_InitialProductionBaseline'
)
BEGIN
    CREATE TABLE [ProductImages] (
        [ImageID] int NOT NULL IDENTITY,
        [ProductID] int NOT NULL,
        [ImageUrl] nvarchar(500) NOT NULL,
        [IsPrimary] bit NOT NULL,
        [SortOrder] int NOT NULL,
        [CreatedAt] datetime2 NOT NULL,
        CONSTRAINT [PK_ProductImages] PRIMARY KEY ([ImageID]),
        CONSTRAINT [FK_ProductImages_Products_ProductID] FOREIGN KEY ([ProductID]) REFERENCES [Products] ([ProductID]) ON DELETE CASCADE
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260711133706_InitialProductionBaseline'
)
BEGIN
    CREATE TABLE [ProductVariants] (
        [VariantID] int NOT NULL IDENTITY,
        [ProductID] int NOT NULL,
        [Size] nvarchar(50) NOT NULL DEFAULT N'M',
        [Color] nvarchar(50) NOT NULL DEFAULT N'官方原色',
        [Stock] int NOT NULL DEFAULT 0,
        [Price] decimal(10,2) NOT NULL,
        [VariantImageUrl] nvarchar(500) NULL,
        [IsActive] bit NOT NULL DEFAULT CAST(1 AS bit),
        CONSTRAINT [PK_ProductVariants] PRIMARY KEY ([VariantID]),
        CONSTRAINT [CK_ProductVariants_Size_NotBlank] CHECK (LEN(LTRIM(RTRIM([Size]))) > 0 AND DATALENGTH([Size]) = DATALENGTH(LTRIM(RTRIM([Size])))),
        CONSTRAINT [CK_ProductVariants_Color_NotBlank] CHECK (LEN(LTRIM(RTRIM([Color]))) > 0 AND DATALENGTH([Color]) = DATALENGTH(LTRIM(RTRIM([Color])))),
        CONSTRAINT [CK_ProductVariants_Stock_NonNegative] CHECK ([Stock] >= 0),
        CONSTRAINT [CK_ProductVariants_Price_NonNegative] CHECK ([Price] >= 0),
        CONSTRAINT [FK_ProductVariants_Products_ProductID] FOREIGN KEY ([ProductID]) REFERENCES [Products] ([ProductID]) ON DELETE CASCADE
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260711133706_InitialProductionBaseline'
)
BEGIN
    CREATE TABLE [CartItems] (
        [CartItemID] int NOT NULL IDENTITY,
        [UserID] int NOT NULL,
        [VariantID] int NOT NULL,
        [Quantity] int NOT NULL,
        [AddedAt] datetime2 NOT NULL,
        CONSTRAINT [PK_CartItems] PRIMARY KEY ([CartItemID]),
        CONSTRAINT [FK_CartItems_ProductVariants_VariantID] FOREIGN KEY ([VariantID]) REFERENCES [ProductVariants] ([VariantID]) ON DELETE CASCADE,
        CONSTRAINT [FK_CartItems_Users_UserID] FOREIGN KEY ([UserID]) REFERENCES [Users] ([UserID]) ON DELETE CASCADE
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260711133706_InitialProductionBaseline'
)
BEGIN
    CREATE TABLE [OrderDetails] (
        [DetailID] int NOT NULL IDENTITY,
        [OrderID] varchar(30) NOT NULL,
        [Quantity] int NOT NULL,
        [UnitPrice] decimal(10,2) NOT NULL,
        [VariantID] int NOT NULL,
        [ProductName] nvarchar(200) NOT NULL DEFAULT N'',
        [VariantSize] nvarchar(100) NULL,
        [VariantColor] nvarchar(100) NULL,
        CONSTRAINT [PK_OrderDetails] PRIMARY KEY ([DetailID]),
        CONSTRAINT [FK_OrderDetails_Orders_OrderID] FOREIGN KEY ([OrderID]) REFERENCES [Orders] ([OrderID]) ON DELETE NO ACTION,
        CONSTRAINT [FK_OrderDetails_ProductVariants_VariantID] FOREIGN KEY ([VariantID]) REFERENCES [ProductVariants] ([VariantID]) ON DELETE NO ACTION
    );
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260711133706_InitialProductionBaseline'
)
BEGIN
    CREATE INDEX [IX_CartItems_UserID] ON [CartItems] ([UserID]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260711133706_InitialProductionBaseline'
)
BEGIN
    CREATE INDEX [IX_CartItems_VariantID] ON [CartItems] ([VariantID]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260711133706_InitialProductionBaseline'
)
BEGIN
    CREATE INDEX [IX_Categories_ParentCategoryID] ON [Categories] ([ParentCategoryID]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260711133706_InitialProductionBaseline'
)
BEGIN
    CREATE INDEX [IX_OrderDetails_OrderID] ON [OrderDetails] ([OrderID]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260711133706_InitialProductionBaseline'
)
BEGIN
    CREATE INDEX [IX_OrderDetails_VariantID] ON [OrderDetails] ([VariantID]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260711133706_InitialProductionBaseline'
)
BEGIN
    CREATE INDEX [IX_Orders_UserID] ON [Orders] ([UserID]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260711133706_InitialProductionBaseline'
)
BEGIN
    CREATE INDEX [IX_ProductImages_ProductID] ON [ProductImages] ([ProductID]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260711133706_InitialProductionBaseline'
)
BEGIN
    CREATE INDEX [IX_Products_CategoryID] ON [Products] ([CategoryID]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260711133706_InitialProductionBaseline'
)
BEGIN
    CREATE INDEX [IX_Products_SellerID] ON [Products] ([SellerID]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260711133706_InitialProductionBaseline'
)
BEGIN
    CREATE INDEX [IX_Products_TagID] ON [Products] ([TagID]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260711133706_InitialProductionBaseline'
)
BEGIN
    CREATE INDEX [IX_ProductVariants_ProductID] ON [ProductVariants] ([ProductID]);
    CREATE UNIQUE INDEX [UX_ProductVariants_ProductID_Size_Color]
        ON [ProductVariants] ([ProductID], [Size], [Color]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260711133706_InitialProductionBaseline'
)
BEGIN
    CREATE UNIQUE INDEX [IX_Users_Email] ON [Users] ([Email]);
END;
GO

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20260711133706_InitialProductionBaseline'
)
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20260711133706_InitialProductionBaseline', N'8.0.25');
END;
GO

COMMIT;
GO
