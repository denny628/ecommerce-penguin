SET XACT_ABORT ON;

IF DB_NAME() <> 'ECommerceDB_Test'
    THROW 51000, 'TestSeed.sql may only run against ECommerceDB_Test.', 1;

BEGIN TRANSACTION;

IF NOT EXISTS (SELECT 1 FROM dbo.Users WHERE Email = 'seller@example.invalid')
    INSERT dbo.Users (Email, Role, FullName, CreatedAt)
    VALUES ('seller@example.invalid', 'Seller', N'測試賣家', SYSUTCDATETIME());

IF NOT EXISTS (SELECT 1 FROM dbo.Users WHERE Email = 'buyer@example.invalid')
    INSERT dbo.Users (Email, Role, FullName, CreatedAt)
    VALUES ('buyer@example.invalid', 'Buyer', N'測試買家', SYSUTCDATETIME());

IF NOT EXISTS (SELECT 1 FROM dbo.Categories WHERE Name = N'測試分類')
    INSERT dbo.Categories (Name, SortOrder, IsActive, ParentCategoryID)
    VALUES (N'測試分類', 999, 1, NULL);

DECLARE @SellerID int = (SELECT UserID FROM dbo.Users WHERE Email = 'seller@example.invalid');
DECLARE @BuyerID int = (SELECT UserID FROM dbo.Users WHERE Email = 'buyer@example.invalid');
DECLARE @CategoryID int = (SELECT CategoryID FROM dbo.Categories WHERE Name = N'測試分類');

IF NOT EXISTS (SELECT 1 FROM dbo.Products WHERE Name = N'測試商品（不可出貨）')
BEGIN
    INSERT dbo.Products
        (CategoryID, SellerID, Name, Description, Price, JpyPrice, SalesType, Notes, IsActive, CreatedAt, TagID, AutoUnpublishAt)
    VALUES
        (@CategoryID, @SellerID, N'測試商品（不可出貨）', N'僅供 Test 環境驗證', 100, NULL, 'InStock', NULL, 1, SYSUTCDATETIME(), NULL, DATEADD(year, 1, SYSUTCDATETIME()));
END;

DECLARE @ProductID int = (SELECT ProductID FROM dbo.Products WHERE Name = N'測試商品（不可出貨）');
IF NOT EXISTS (SELECT 1 FROM dbo.ProductVariants WHERE ProductID = @ProductID AND Size = N'M' AND Color = N'測試色')
    INSERT dbo.ProductVariants (ProductID, Size, Color, Stock, Price, VariantImageUrl)
    VALUES (@ProductID, N'M', N'測試色', 20, 100, NULL);

DECLARE @VariantID int = (SELECT VariantID FROM dbo.ProductVariants WHERE ProductID = @ProductID AND Size = N'M' AND Color = N'測試色');
IF NOT EXISTS (SELECT 1 FROM dbo.Orders WHERE OrderID = 'TEST-ORDER-0001')
BEGIN
    INSERT dbo.Orders
        (OrderID, UserID, TotalAmount, Status, ReceiverName, ReceiverPhone, LogisticsType, StoreId, StoreName, CreatedAt, ShippingAddress, Instagram, ReceiverEmail)
    VALUES
        ('TEST-ORDER-0001', @BuyerID, 160, N'待付款', N'測試收件人', '0900000000', '711', '000000', N'測試門市', SYSUTCDATETIME(), N'測試地址', N'test_account', 'buyer@example.invalid');

    INSERT dbo.OrderDetails
        (OrderID, Quantity, UnitPrice, VariantID, ProductName, VariantSize, VariantColor)
    VALUES
        ('TEST-ORDER-0001', 1, 100, @VariantID, N'測試商品（不可出貨）', N'M', N'測試色');
END;

COMMIT TRANSACTION;
