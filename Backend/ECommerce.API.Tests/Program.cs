using System.Reflection;
using ECommerce.API.Controllers;
using ECommerce.API.Services;
using ECommerce.Data;
using ECommerce.Models.Entities;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Metadata;

var failures = new List<string>();
var repositoryRoot = FindRepositoryRoot(AppContext.BaseDirectory);

var controllerType = typeof(AdminController);
var routeAttribute = controllerType.GetCustomAttribute<RouteAttribute>();

if (routeAttribute?.Template != "api/admin")
{
    failures.Add("AdminController must keep the api/admin route prefix.");
}

var ordersMethod = controllerType
    .GetMethods(BindingFlags.Instance | BindingFlags.Public | BindingFlags.DeclaredOnly)
    .FirstOrDefault(method => method
        .GetCustomAttributes<HttpGetAttribute>(inherit: false)
        .Any(attribute => attribute.Template == "orders"));

if (ordersMethod is null)
{
    failures.Add("AdminController must expose GET api/admin/orders for the admin order ledger.");
}
else
{
    if (ordersMethod.ReturnType != typeof(Task<IActionResult>))
    {
        failures.Add("GET api/admin/orders must return Task<IActionResult>.");
    }

    var parameters = ordersMethod.GetParameters();

    if (!parameters.Any(parameter => parameter.Name == "categoryID" && parameter.ParameterType == typeof(int?)))
    {
        failures.Add("GET api/admin/orders must accept nullable int query parameter categoryID.");
    }

    if (!parameters.Any(parameter => parameter.Name == "productName" && parameter.ParameterType == typeof(string)))
    {
        failures.Add("GET api/admin/orders must accept string query parameter productName.");
    }

    if (!parameters.Any(parameter => parameter.Name == "sellerName" && parameter.ParameterType == typeof(string)))
    {
        failures.Add("GET api/admin/orders must accept string query parameter sellerName.");
    }
}

var statusMethod = controllerType
    .GetMethods(BindingFlags.Instance | BindingFlags.Public | BindingFlags.DeclaredOnly)
    .FirstOrDefault(method => method
        .GetCustomAttributes<HttpPutAttribute>(inherit: false)
        .Any(attribute => attribute.Template == "orders/{orderId}/status"));

if (statusMethod is null)
{
    failures.Add("AdminController must expose PUT api/admin/orders/{orderId}/status for status maintenance.");
}
else
{
    if (statusMethod.ReturnType != typeof(Task<IActionResult>))
    {
        failures.Add("PUT api/admin/orders/{orderId}/status must return Task<IActionResult>.");
    }

    var parameters = statusMethod.GetParameters();

    if (!parameters.Any(parameter => parameter.Name == "orderId" && parameter.ParameterType == typeof(string)))
    {
        failures.Add("PUT api/admin/orders/{orderId}/status must accept string route parameter orderId.");
    }

    if (!parameters.Any(parameter => parameter.ParameterType.Name == "UpdateOrderStatusRequest"))
    {
        failures.Add("PUT api/admin/orders/{orderId}/status must accept UpdateOrderStatusRequest.");
    }
}

var requestType = controllerType
    .GetNestedTypes(BindingFlags.Public | BindingFlags.NonPublic)
    .FirstOrDefault(type => type.Name == "UpdateOrderStatusRequest");

if (requestType is null)
{
    failures.Add("AdminController must define UpdateOrderStatusRequest.");
}
else if (requestType.GetProperty("Status")?.PropertyType != typeof(string))
{
    failures.Add("UpdateOrderStatusRequest must expose string Status.");
}

var allowedStatusesField = controllerType.GetField(
    "AllowedOrderStatuses",
    BindingFlags.Static | BindingFlags.Public | BindingFlags.NonPublic);

if (allowedStatusesField?.GetValue(null) is not IEnumerable<string> allowedStatuses)
{
    failures.Add("AdminController must define AllowedOrderStatuses.");
}
else
{
    var expectedStatuses = new[] { "待付款", "確認中", "已付款", "已出貨", "完成", "退款" };
    var actualStatuses = allowedStatuses.ToArray();

    if (!expectedStatuses.SequenceEqual(actualStatuses))
    {
        failures.Add("AllowedOrderStatuses must exactly match the admin order status dropdown values.");
    }
}

var batchStatusMethod = controllerType
    .GetMethods(BindingFlags.Instance | BindingFlags.Public | BindingFlags.DeclaredOnly)
    .FirstOrDefault(method => method
        .GetCustomAttributes<HttpPutAttribute>(inherit: false)
        .Any(attribute => attribute.Template == "orders/status"));

if (batchStatusMethod is null)
{
    failures.Add("AdminController must expose PUT api/admin/orders/status for batch status maintenance.");
}
else
{
    if (batchStatusMethod.ReturnType != typeof(Task<IActionResult>))
    {
        failures.Add("PUT api/admin/orders/status must return Task<IActionResult>.");
    }

    if (!batchStatusMethod.GetParameters().Any(parameter => parameter.ParameterType.Name == "BatchUpdateOrderStatusRequest"))
    {
        failures.Add("PUT api/admin/orders/status must accept BatchUpdateOrderStatusRequest.");
    }
}

var batchRequestType = controllerType
    .GetNestedTypes(BindingFlags.Public | BindingFlags.NonPublic)
    .FirstOrDefault(type => type.Name == "BatchUpdateOrderStatusRequest");

if (batchRequestType is null)
{
    failures.Add("AdminController must define BatchUpdateOrderStatusRequest.");
}
else
{
    var orderIdsProperty = batchRequestType.GetProperty("OrderIds");
    if (orderIdsProperty?.PropertyType != typeof(List<string>))
    {
        failures.Add("BatchUpdateOrderStatusRequest must expose List<string> OrderIds.");
    }

    if (batchRequestType.GetProperty("Status")?.PropertyType != typeof(string))
    {
        failures.Add("BatchUpdateOrderStatusRequest must expose string Status.");
    }
}

var apiAssembly = typeof(AdminController).Assembly;

var authControllerType = typeof(AuthController);
var googleEmailVerificationMethod = authControllerType.GetMethod(
    "IsGoogleEmailVerified",
    BindingFlags.Static | BindingFlags.Public | BindingFlags.NonPublic);

if (googleEmailVerificationMethod is null || googleEmailVerificationMethod.ReturnType != typeof(bool))
{
    failures.Add("AuthController must centralize Google email_verified checking before auto-registering users.");
}

var authControllerFile = Path.Combine(
    repositoryRoot,
    "Backend",
    "ECommerce.API",
    "Controllers",
    "AuthController.cs");

if (!File.Exists(authControllerFile))
{
    failures.Add("AuthController.cs must be available for Google login verification checks.");
}
else
{
    var authControllerSource = File.ReadAllText(authControllerFile);

    if (!authControllerSource.Contains("IsGoogleEmailVerified(payload)") ||
        !authControllerSource.Contains("Google 信箱尚未完成驗證"))
    {
        failures.Add("Google login must reject users when Google's email_verified claim is false.");
    }
}

var profileControllerType = apiAssembly
    .GetTypes()
    .FirstOrDefault(type => type.Name == "ProfileController");

if (profileControllerType is null)
{
    failures.Add("ProfileController must exist for buyer account maintenance.");
}
else
{
    var profileRouteAttribute = profileControllerType.GetCustomAttribute<RouteAttribute>();
    if (profileRouteAttribute?.Template != "api/profile")
    {
        failures.Add("ProfileController must keep the api/profile route prefix.");
    }

    if (profileControllerType.GetCustomAttribute<Microsoft.AspNetCore.Authorization.AuthorizeAttribute>() is null)
    {
        failures.Add("ProfileController must require authorization.");
    }

    var getProfileMethod = profileControllerType
        .GetMethods(BindingFlags.Instance | BindingFlags.Public | BindingFlags.DeclaredOnly)
        .FirstOrDefault(method => method
            .GetCustomAttributes<HttpGetAttribute>(inherit: false)
            .Any(attribute => attribute.Template is null));

    if (getProfileMethod is null)
    {
        failures.Add("ProfileController must expose GET api/profile.");
    }
    else if (getProfileMethod.ReturnType != typeof(Task<IActionResult>))
    {
        failures.Add("GET api/profile must return Task<IActionResult>.");
    }

    var updateProfileMethod = profileControllerType
        .GetMethods(BindingFlags.Instance | BindingFlags.Public | BindingFlags.DeclaredOnly)
        .FirstOrDefault(method => method
            .GetCustomAttributes<HttpPutAttribute>(inherit: false)
            .Any(attribute => attribute.Template is null));

    if (updateProfileMethod is null)
    {
        failures.Add("ProfileController must expose PUT api/profile.");
    }
    else
    {
        if (updateProfileMethod.ReturnType != typeof(Task<IActionResult>))
        {
            failures.Add("PUT api/profile must return Task<IActionResult>.");
        }

        if (!updateProfileMethod.GetParameters().Any(parameter => parameter.ParameterType.Name == "UpdateProfileRequest"))
        {
            failures.Add("PUT api/profile must accept UpdateProfileRequest.");
        }
    }

    var updateProfileRequestType = profileControllerType
        .GetNestedTypes(BindingFlags.Public | BindingFlags.NonPublic)
        .FirstOrDefault(type => type.Name == "UpdateProfileRequest");

    if (updateProfileRequestType is null)
    {
        failures.Add("ProfileController must define UpdateProfileRequest.");
    }
    else
    {
        if (updateProfileRequestType.GetProperty("FullName")?.PropertyType != typeof(string))
        {
            failures.Add("UpdateProfileRequest must expose string FullName.");
        }

        if (updateProfileRequestType.GetProperty("Phone")?.PropertyType != typeof(string))
        {
            failures.Add("UpdateProfileRequest must expose string Phone.");
        }

        if (updateProfileRequestType.GetProperty("Address")?.PropertyType != typeof(string))
        {
            failures.Add("UpdateProfileRequest must expose string Address.");
        }

        if (updateProfileRequestType.GetProperty("Instagram")?.PropertyType != typeof(string))
        {
            failures.Add("UpdateProfileRequest must expose string Instagram.");
        }
    }
}

if (typeof(User).GetProperty("Instagram")?.PropertyType != typeof(string))
{
    failures.Add("User must expose string Instagram for buyer account maintenance.");
}

var schemaMigrationFile = Path.Combine(
    repositoryRoot,
    "Database",
    "Migrations",
    "V001__profile_and_product_expiry.sql");

if (!File.Exists(schemaMigrationFile))
{
    failures.Add("Versioned SQL migration V001 must replace startup schema patching.");
}
else
{
    var migrationSource = File.ReadAllText(schemaMigrationFile);
    if (!migrationSource.Contains("ADD Instagram nvarchar(100) NULL") ||
        !migrationSource.Contains("ADD AutoUnpublishAt datetime2 NULL"))
    {
        failures.Add("V001 migration must add profile and product expiry columns safely.");
    }
}

var apiProgramFile = Path.Combine(repositoryRoot, "Backend", "ECommerce.API", "Program.cs");

if (!File.Exists(apiProgramFile))
{
    failures.Add("API Program.cs must be available for production startup verification.");
}

var productControllerFile = Path.Combine(
    repositoryRoot,
    "Backend",
    "ECommerce.API",
    "Controllers",
    "ProductController.cs");

if (!File.Exists(productControllerFile))
{
    failures.Add("ProductController.cs must be available for storefront product contract verification.");
}
else if (!File.ReadAllText(productControllerFile).Contains("createdAt = p.CreatedAt"))
{
    failures.Add("GET api/products must include createdAt so the storefront hero can favor newer active product photos.");
}

if (typeof(Product).GetProperty("AutoUnpublishAt")?.PropertyType != typeof(DateTime?))
{
    failures.Add("Product must expose nullable AutoUnpublishAt for scheduled unpublishing.");
}

var productControllerType = typeof(ProductController);
var productsMethod = productControllerType
    .GetMethods(BindingFlags.Instance | BindingFlags.Public | BindingFlags.DeclaredOnly)
    .FirstOrDefault(method => method
        .GetCustomAttributes<HttpGetAttribute>(inherit: false)
        .Any(attribute => attribute.Template is null));

if (productsMethod is null ||
    !productsMethod.GetParameters().Any(parameter => parameter.Name == "tagID" && parameter.ParameterType == typeof(int?)))
{
    failures.Add("GET api/products must accept nullable int query parameter tagID.");
}

var includeInactiveParameter = productsMethod?.GetParameters()
    .FirstOrDefault(parameter => parameter.Name == "includeInactive");

if (includeInactiveParameter?.ParameterType != typeof(bool) ||
    includeInactiveParameter.DefaultValue is not false)
{
    failures.Add("GET api/products must default includeInactive to false.");
}

var updateProductRequestType = productControllerType
    .GetNestedTypes(BindingFlags.Public | BindingFlags.NonPublic)
    .FirstOrDefault(type => type.Name == "UpdateProductFormData");

if (updateProductRequestType?.GetProperty("AutoUnpublishAt")?.PropertyType != typeof(DateTime?))
{
    failures.Add("Product update requests must accept nullable AutoUnpublishAt.");
}

var productControllerSource = File.Exists(productControllerFile)
    ? File.ReadAllText(productControllerFile)
    : string.Empty;

var productInputValidatorType = apiAssembly.GetType("ECommerce.API.Services.ProductInputValidator");
var validateProductInputMethod = productInputValidatorType?.GetMethod(
    "Validate",
    BindingFlags.Static | BindingFlags.Public,
    binder: null,
    types: [typeof(ProductController.UpdateProductFormData)],
    modifiers: null);

if (validateProductInputMethod is null)
{
    failures.Add("Product API must expose one shared validator for create and update requests.");
}
else
{
    ProductController.UpdateProductFormData BuildProductRequest(
        string name = "企鵝外套",
        decimal price = 680m,
        decimal? jpyPrice = 2400m,
        int stock = 0,
        string variantsJson = """
            [{"size":"M","color":"藍色","stock":3}]
            """) => new()
        {
            Name = name,
            Price = price,
            JpyPrice = jpyPrice,
            Stock = stock,
            VariantsJson = variantsJson,
            AutoUnpublishAt = DateTime.Now.AddDays(1)
        };

    object? ValidateProductRequest(ProductController.UpdateProductFormData request) =>
        validateProductInputMethod.Invoke(null, [request]);

    string? ReadValidationError(object? result) =>
        result?.GetType().GetProperty("ErrorMessage")?.GetValue(result) as string;

    var validResult = ValidateProductRequest(BuildProductRequest(name: "  企鵝外套  "));
    var normalizedName = validResult?.GetType().GetProperty("Name")?.GetValue(validResult) as string;
    var normalizedVariants = validResult?.GetType().GetProperty("Variants")?.GetValue(validResult)
        as System.Collections.IEnumerable;

    if (ReadValidationError(validResult) is not null ||
        normalizedName != "企鵝外套" ||
        normalizedVariants?.Cast<object>().Count() != 1)
    {
        failures.Add("Product validation must accept valid input and normalize persisted names and variants.");
    }

    var invalidProductRequests = new[]
    {
        (Label: "blank name", Request: BuildProductRequest(name: "   "), ExpectedMessage: "商品名稱不得空白"),
        (Label: "long name", Request: BuildProductRequest(name: new string('商', 101)), ExpectedMessage: "商品名稱最多 100 個字"),
        (Label: "negative price", Request: BuildProductRequest(price: -1m), ExpectedMessage: "商品售價不可小於 0"),
        (Label: "oversized price", Request: BuildProductRequest(price: 100000000m), ExpectedMessage: "商品售價不可超過 99,999,999.99"),
        (Label: "negative JPY price", Request: BuildProductRequest(jpyPrice: -1m), ExpectedMessage: "日幣價格不可小於 0"),
        (Label: "negative legacy stock", Request: BuildProductRequest(stock: -1), ExpectedMessage: "庫存不可小於 0"),
        (Label: "negative stock", Request: BuildProductRequest(variantsJson: """
            [{"size":"M","color":"藍色","stock":-1}]
            """), ExpectedMessage: "庫存不可小於 0"),
        (Label: "blank size", Request: BuildProductRequest(variantsJson: """
            [{"size":"  ","color":"藍色","stock":1}]
            """), ExpectedMessage: "尺寸不得空白"),
        (Label: "long size", Request: BuildProductRequest(variantsJson: $$"""
            [{"size":"{{new string('M', 51)}}","color":"藍色","stock":1}]
            """), ExpectedMessage: "尺寸最多 50 個字"),
        (Label: "blank color", Request: BuildProductRequest(variantsJson: """
            [{"size":"M","color":"  ","stock":1}]
            """), ExpectedMessage: "顏色不得空白"),
        (Label: "long color", Request: BuildProductRequest(variantsJson: $$"""
            [{"size":"M","color":"{{new string('藍', 51)}}","stock":1}]
            """), ExpectedMessage: "顏色最多 50 個字"),
        (Label: "duplicate variant", Request: BuildProductRequest(variantsJson: """
            [
              {"size":"M","color":"藍色","stock":1},
              {"size":" m ","color":" 藍色 ","stock":2}
            ]
            """), ExpectedMessage: "尺寸與顏色組合不可重複"),
        (Label: "malformed variants", Request: BuildProductRequest(variantsJson: "[{"), ExpectedMessage: "規格資料格式錯誤"),
        (Label: "null variants", Request: BuildProductRequest(variantsJson: "null"), ExpectedMessage: "規格資料格式錯誤")
    };

    foreach (var invalidCase in invalidProductRequests)
    {
        var errorMessage = ReadValidationError(ValidateProductRequest(invalidCase.Request));
        if (errorMessage is null || !errorMessage.Contains(invalidCase.ExpectedMessage, StringComparison.Ordinal))
        {
            failures.Add($"Product validation must reject {invalidCase.Label} with a field-specific message.");
        }
    }
}

if (productControllerSource.Split("ProductInputValidator.Validate(request)", StringSplitOptions.None).Length - 1 != 2 ||
    !productControllerSource.Contains("message = validation.ErrorMessage") ||
    !productControllerSource.Contains("Name = validation.Name") ||
    !productControllerSource.Contains("product.Name = validation.Name"))
{
    failures.Add("Product create and update must run the shared validator before persisting normalized input.");
}

var imageFileNamesMatchMethod = productControllerType.GetMethod(
    "ImageFileNamesMatch",
    BindingFlags.Static | BindingFlags.NonPublic);

if (imageFileNamesMatchMethod is null)
{
    failures.Add("ProductController must normalize legacy and object-storage image references before matching.");
}
else
{
    bool ImageReferencesMatch(string storedValue, string incomingValue) =>
        imageFileNamesMatchMethod.Invoke(null, new object[] { storedValue, incomingValue }) is true;

    if (!ImageReferencesMatch(
            "legacy 圖片.jpg",
            "https://api.example.com/uploads/legacy%20%E5%9C%96%E7%89%87.jpg") ||
        !ImageReferencesMatch(
            "products/new-image.jpg",
            "https://api.example.com/api/media/products/new-image.jpg"))
    {
        failures.Add("Product image matching must support URL-encoded legacy names and products/ object keys.");
    }
}

if (!productControllerSource.Contains("JsonSerializer.Deserialize<List<string>>(request.SortedImages)") ||
    !productControllerSource.Contains("ImageFileNamesMatch(pi.ImageUrl") ||
    !productControllerSource.Contains("return NotFound(new { message = \"找不到指定圖片。\" })"))
{
    failures.Add("Product image deletion and sorting must normalize references and reject missing images.");
}

if (!productControllerSource.Contains("if (includeInactive && !User.IsInRole(\"Admin\") && !User.IsInRole(\"Seller\"))") ||
    !productControllerSource.Contains("query = query.Where(p => p.IsActive)"))
{
    failures.Add("GET api/products must hide inactive products publicly and authorize full catalog access.");
}

var adminProductsPageFile = Path.Combine(
    repositoryRoot,
    "frontend",
    "app",
    "admin",
    "products",
    "page.tsx");

if (!File.Exists(adminProductsPageFile) ||
    !File.ReadAllText(adminProductsPageFile).Contains("includeInactive", StringComparison.Ordinal))
{
    failures.Add("Admin product management must explicitly request inactive products.");
}

if (!productControllerSource.Contains("p.TagID == tagID.Value") ||
    !productControllerSource.Contains("product.TagID = request.TagID") ||
    !productControllerSource.Contains("autoUnpublishAt = p.AutoUnpublishAt") ||
    !productControllerSource.Contains("ProductAvailabilityService.IsAutoUnpublishDue(p.AutoUnpublishAt, now)"))
{
    failures.Add("Product API must preserve tag and expiry state when filtering, editing, and batch-updating products.");
}

var productAvailabilityServiceType = apiAssembly
    .GetTypes()
    .FirstOrDefault(type => type.Name == "ProductAvailabilityService");

if (productAvailabilityServiceType is null)
{
    failures.Add("ProductAvailabilityService must enforce scheduled unpublishing.");
}
else
{
    var isAutoUnpublishDueMethod = productAvailabilityServiceType.GetMethod(
        "IsAutoUnpublishDue",
        BindingFlags.Static | BindingFlags.Public | BindingFlags.NonPublic);

    if (isAutoUnpublishDueMethod is null || isAutoUnpublishDueMethod.ReturnType != typeof(bool))
    {
        failures.Add("ProductAvailabilityService must expose boolean IsAutoUnpublishDue.");
    }
    else
    {
        var now = new DateTime(2026, 7, 10, 12, 0, 0);
        var due = (bool?)isAutoUnpublishDueMethod.Invoke(null, [now, now]);
        var future = (bool?)isAutoUnpublishDueMethod.Invoke(null, [now.AddMinutes(1), now]);
        var unset = (bool?)isAutoUnpublishDueMethod.Invoke(null, [null, now]);

        if (due != true || future != false || unset != false)
        {
            failures.Add("Scheduled unpublishing must trigger at the configured time and ignore unset or future dates.");
        }
    }
}

var adminProductsPage = Path.Combine(
    repositoryRoot,
    "frontend",
    "app",
    "admin",
    "products",
    "page.tsx");

if (!File.Exists(adminProductsPage))
{
    failures.Add("Admin product maintenance page must exist.");
}
else
{
    var adminProductsSource = File.ReadAllText(adminProductsPage);

    if (!adminProductsSource.Contains("buildSearchQuery") ||
        !adminProductsSource.Contains("tagID: searchTag") ||
        !adminProductsSource.Contains("}, [searchCategory, searchName, searchTag]);") ||
        !adminProductsSource.Contains("return value.slice(0, 16);") ||
        !adminProductsSource.Contains("formData.append(\"TagID\"") ||
        !adminProductsSource.Contains("自動下架時間"))
    {
        failures.Add("Admin product maintenance must refresh product results when the tag filter changes.");
    }
}

var newProductPage = Path.Combine(
    repositoryRoot,
    "frontend",
    "app",
    "admin",
    "products",
    "new",
    "page.tsx");

if (!File.Exists(newProductPage) ||
    !File.ReadAllText(newProductPage).Contains("formData.append(\"AutoUnpublishAt\"") ||
    !File.ReadAllText(newProductPage).Contains("自動下架時間"))
{
    failures.Add("New product form must set AutoUnpublishAt.");
}

var cartControllerFile = Path.Combine(
    repositoryRoot,
    "Backend",
    "ECommerce.API",
    "Controllers",
    "CartController.cs");

var orderControllerFileForAvailability = Path.Combine(
    repositoryRoot,
    "Backend",
    "ECommerce.API",
    "Controllers",
    "OrderController.cs");

var orderControllerSourceForAvailability = File.Exists(orderControllerFileForAvailability)
    ? File.ReadAllText(orderControllerFileForAvailability)
    : string.Empty;

var cartControllerSource = File.Exists(cartControllerFile)
    ? File.ReadAllText(cartControllerFile)
    : string.Empty;

if (!cartControllerSource.Contains("isAvailable =") ||
    !cartControllerSource.Contains("request.Quantity > 0 &&") ||
    !cartControllerSource.Contains("!variant.Product.IsActive"))
{
    failures.Add("Cart must expose unavailable products and still allow negative quantity changes for removal.");
}

if (!orderControllerSourceForAvailability.Contains("private const decimal ShippingFee = 60m;") ||
    !orderControllerSourceForAvailability.Contains("}) + ShippingFee;"))
{
    failures.Add("Order creation must add the fixed NT$60 shipping fee to the persisted total.");
}

if (!File.Exists(cartControllerFile) ||
    !cartControllerSource.Contains("ProductAvailabilityService.IsAutoUnpublishDue(variant.Product.AutoUnpublishAt") ||
    !orderControllerSourceForAvailability.Contains("ProductAvailabilityService.IsAutoUnpublishDue(variant.Product.AutoUnpublishAt"))
{
    failures.Add("Cart and checkout must reject a product that expires during the active request.");
}

var orderControllerType = typeof(OrderController);
var paymentReviewStatusField = orderControllerType.GetField(
    "PaymentReviewStatus",
    BindingFlags.Static | BindingFlags.Public | BindingFlags.NonPublic);

if (paymentReviewStatusField?.GetValue(null) is not string paymentReviewStatus ||
    paymentReviewStatus != "確認中")
{
    failures.Add("OrderController payment proof upload must move buyer orders to 確認中.");
}

var canSubmitPaymentProofMethod = orderControllerType.GetMethod(
    "CanSubmitPaymentProof",
    BindingFlags.Static | BindingFlags.Public | BindingFlags.NonPublic);
if (canSubmitPaymentProofMethod is null ||
    canSubmitPaymentProofMethod.ReturnType != typeof(bool) ||
    (bool?)canSubmitPaymentProofMethod.Invoke(null, ["待付款"]) != true ||
    (bool?)canSubmitPaymentProofMethod.Invoke(null, ["確認中"]) != false ||
    (bool?)canSubmitPaymentProofMethod.Invoke(null, ["已付款"]) != false ||
    (bool?)canSubmitPaymentProofMethod.Invoke(null, ["已出貨"]) != false ||
    (bool?)canSubmitPaymentProofMethod.Invoke(null, ["完成"]) != false ||
    (bool?)canSubmitPaymentProofMethod.Invoke(null, ["退款"]) != false)
{
    failures.Add("Payment proof submission must be allowed only while an order is 待付款.");
}

if (!orderControllerSourceForAvailability.Contains("Status == PendingPaymentStatus") ||
    !orderControllerSourceForAvailability.Contains("ExecuteUpdateAsync") ||
    !orderControllerSourceForAvailability.Contains("TryDeletePaymentProofObjectAsync") ||
    !orderControllerSourceForAvailability.Contains("return Conflict"))
{
    failures.Add("Payment proof upload must update the pending order atomically and delete an uploaded object when the update loses a race or fails.");
}

var myOrdersMethod = orderControllerType
    .GetMethods(BindingFlags.Instance | BindingFlags.Public | BindingFlags.DeclaredOnly)
    .FirstOrDefault(method => method
        .GetCustomAttributes<HttpGetAttribute>(inherit: false)
        .Any(attribute => attribute.Template == "my"));

if (myOrdersMethod is null)
{
    failures.Add("OrderController must expose GET api/orders/my for buyer order history.");
}
else if (myOrdersMethod.ReturnType != typeof(Task<IActionResult>))
{
    failures.Add("GET api/orders/my must return Task<IActionResult>.");
}

var notificationEmail = OrderNotificationEmailBuilder.Build(new OrderNotificationEmailModel(
    OrderId: "ORD-20260710-ABC123",
    ReceiverName: "王小明",
    ReceiverEmail: "buyer@example.com",
    Instagram: "penguin_buyer",
    TotalAmount: 1700m,
    CreatedAt: new DateTime(2026, 7, 10, 15, 30, 0),
    StoreName: "企鵝門市",
    Items:
    [
        new OrderNotificationItem(
            ProductName: "企鵝吊飾",
            CategoryName: "日本選物",
            TagName: "扭蛋",
            Color: "藍色",
            Size: "M",
            Quantity: 2,
            UnitPrice: 350m),
        new OrderNotificationItem(
            ProductName: "代購包",
            CategoryName: "韓國選物",
            TagName: null,
            Color: "奶油白",
            Size: "F",
            Quantity: 1,
            UnitPrice: 1000m)
    ]));

if (notificationEmail.Subject != "多類別下單通知")
{
    failures.Add("Order notification subject must use the single tag/category name, or 多類別 when mixed.");
}

var requiredNotificationBodyParts = new[]
{
    "訂單編號：ORD-20260710-ABC123",
    "買家名稱：王小明",
    "買家 Email：buyer@example.com",
    "Instagram：penguin_buyer",
    "取貨門市：企鵝門市",
    "1. 企鵝吊飾",
    "標籤/類別：扭蛋",
    "規格：藍色 / M",
    "數量：2",
    "單價：NT$ 350",
    "小計：NT$ 700",
    "2. 代購包",
    "標籤/類別：韓國選物",
    "總金額：NT$ 1,700"
};

foreach (var bodyPart in requiredNotificationBodyParts)
{
    if (!notificationEmail.Body.Contains(bodyPart))
    {
        failures.Add($"Order notification email body must include: {bodyPart}");
    }
}

var singleCategoryEmail = OrderNotificationEmailBuilder.Build(new OrderNotificationEmailModel(
    OrderId: "ORD-20260710-ONE",
    ReceiverName: "陳小花",
    ReceiverEmail: "flower@example.com",
    Instagram: "",
    TotalAmount: 500m,
    CreatedAt: new DateTime(2026, 7, 10, 16, 0, 0),
    StoreName: "",
    Items:
    [
        new OrderNotificationItem(
            ProductName: "貼紙",
            CategoryName: "現貨商品",
            TagName: "",
            Color: "彩色",
            Size: "F",
            Quantity: 1,
            UnitPrice: 500m)
    ]));

if (singleCategoryEmail.Subject != "現貨商品下單通知")
{
    failures.Add("Order notification subject must fall back to category name when tag name is empty.");
}

var orderControllerFile = Path.Combine(
    repositoryRoot,
    "Backend",
    "ECommerce.API",
    "Controllers",
    "OrderController.cs");

if (!File.Exists(orderControllerFile))
{
    failures.Add("OrderController.cs must be available for order notification verification.");
}
else
{
    var orderControllerSource = File.ReadAllText(orderControllerFile);

    if (!orderControllerSource.Contains("IOrderNotificationEmailService") ||
        !orderControllerSource.Contains("SendOrderCreatedAsync"))
    {
        failures.Add("OrderController must send an order notification email after creating an order.");
    }
}

var notificationProgramSource = File.Exists(apiProgramFile)
    ? File.ReadAllText(apiProgramFile)
    : string.Empty;

if (!notificationProgramSource.Contains("OrderNotificationEmailOptions") ||
    !notificationProgramSource.Contains("IOrderNotificationEmailService") ||
    !notificationProgramSource.Contains("SmtpOrderNotificationEmailService"))
{
    failures.Add("API startup must register order notification email options and SMTP service.");
}

var appSettingsFile = Path.Combine(repositoryRoot, "Backend", "ECommerce.API", "appsettings.json");

if (!File.Exists(appSettingsFile))
{
    failures.Add("appsettings.json must be available for order notification email configuration.");
}
else
{
    var appSettingsSource = File.ReadAllText(appSettingsFile);

    if (!appSettingsSource.Contains("\"OrderNotificationEmail\"") ||
        appSettingsSource.Contains("teampenguin9527@gmail.com"))
    {
        failures.Add("appsettings.json must define email options without personal addresses or secrets.");
    }
}

var adminAuthorize = controllerType.GetCustomAttribute<Microsoft.AspNetCore.Authorization.AuthorizeAttribute>();
if (adminAuthorize?.Roles != "Admin")
{
    failures.Add("AdminController must be restricted to the Admin role.");
}

var authMethods = authControllerType.GetMethods(BindingFlags.Instance | BindingFlags.Public | BindingFlags.DeclaredOnly);
if (!authMethods.Any(method => method.GetCustomAttributes<HttpGetAttribute>().Any(attribute => attribute.Template == "me")))
{
    failures.Add("AuthController must expose GET api/auth/me.");
}

if (!authMethods.Any(method => method.GetCustomAttributes<HttpPostAttribute>().Any(attribute => attribute.Template == "logout")))
{
    failures.Add("AuthController must expose POST api/auth/logout.");
}

var roleValuesField = controllerType.GetField(
    "AllowedRoles",
    BindingFlags.Static | BindingFlags.Public | BindingFlags.NonPublic);
if (roleValuesField?.GetValue(null) is not IEnumerable<string> roleValues ||
    !new[] { "Buyer", "Seller", "Admin" }.SequenceEqual(roleValues))
{
    failures.Add("AdminController must restrict role updates to Buyer, Seller, and Admin.");
}

if (File.Exists(apiProgramFile))
{
    var productionProgramSource = File.ReadAllText(apiProgramFile);

    if (productionProgramSource.Contains("DatabaseSchemaPatcher.ApplyAsync"))
    {
        failures.Add("API startup must not mutate the production schema automatically.");
    }

    foreach (var requiredStartupFeature in new[]
    {
        "AddHealthChecks",
        "UseHttpsRedirection",
        "UseHsts",
        "UseForwardedHeaders",
        "SessionCookieName",
        "DOTNET_HOSTBUILDER__RELOADCONFIGONCHANGE",
        "PersistKeysToFileSystem"
    })
    {
        if (!productionProgramSource.Contains(requiredStartupFeature))
        {
            failures.Add($"API startup must include {requiredStartupFeature} for production hosting.");
        }
    }
}

var dataProtectionKeyDirectoryType = apiAssembly.GetType(
    "ECommerce.API.Services.DataProtectionKeyDirectory");
var resolveDataProtectionKeyDirectoryMethod = dataProtectionKeyDirectoryType?.GetMethod(
    "Resolve",
    BindingFlags.Static | BindingFlags.Public,
    binder: null,
    types: [typeof(string), typeof(string), typeof(bool)],
    modifiers: null);

if (resolveDataProtectionKeyDirectoryMethod is null)
{
    failures.Add("API must centralize Data Protection key-directory resolution.");
}
else
{
    var apiContentRoot = Path.Combine(repositoryRoot, "Backend", "ECommerce.API");
    string ResolveKeyDirectory(string? configuredPath, bool isDevelopment) =>
        (string)resolveDataProtectionKeyDirectoryMethod.Invoke(
            null,
            [configuredPath, apiContentRoot, isDevelopment])!;

    var developmentKeyDirectory = ResolveKeyDirectory(null, isDevelopment: true);
    if (Path.GetRelativePath(apiContentRoot, developmentKeyDirectory) is var relativeDevelopmentPath &&
        !relativeDevelopmentPath.StartsWith("..", StringComparison.Ordinal))
    {
        failures.Add("Development Data Protection keys must default outside the API project directory.");
    }

    if (!developmentKeyDirectory.Contains("ECommerceMVP", StringComparison.Ordinal) ||
        !developmentKeyDirectory.Contains("DataProtection-Keys", StringComparison.Ordinal))
    {
        failures.Add("Development Data Protection keys must use a stable application-specific directory.");
    }

    var externalKeyDirectory = Path.Combine(Path.GetTempPath(), "ecommerce-external-keys");
    if (ResolveKeyDirectory(externalKeyDirectory, isDevelopment: false) !=
        Path.GetFullPath(externalKeyDirectory))
    {
        failures.Add("Configured external Data Protection key paths must be preserved as full paths.");
    }

    foreach (var invalidPathCase in new (string? ConfiguredPath, bool IsDevelopment)[]
    {
        (null, false),
        (Path.Combine(apiContentRoot, "App_Data", "DataProtection-Keys"), true),
        ("App_Data/DataProtection-Keys", false)
    })
    {
        try
        {
            ResolveKeyDirectory(invalidPathCase.ConfiguredPath, invalidPathCase.IsDevelopment);
            failures.Add("Data Protection key resolution must reject missing production paths and project-local paths.");
        }
        catch (TargetInvocationException exception)
            when (exception.InnerException is InvalidOperationException)
        {
        }
    }
}

if (File.Exists(apiProgramFile))
{
    var dataProtectionProgramSource = File.ReadAllText(apiProgramFile);
    if (!dataProtectionProgramSource.Contains("DataProtectionKeyDirectory.Resolve", StringComparison.Ordinal) ||
        dataProtectionProgramSource.Contains("ContentRootPath, \"App_Data\"", StringComparison.Ordinal))
    {
        failures.Add("API startup must resolve Data Protection keys outside the release directory.");
    }
}

if (File.Exists(orderControllerFile))
{
    var secureOrderSource = File.ReadAllText(orderControllerFile);

    if (!secureOrderSource.Contains("IObjectStorageService") ||
        !secureOrderSource.Contains("GetPaymentProof"))
    {
        failures.Add("OrderController must store payment proofs privately and expose an authorized retrieval endpoint.");
    }

    if (secureOrderSource.Contains("000-000-000000") || secureOrderSource.Contains("你的銀行名稱"))
    {
        failures.Add("OrderController must not return placeholder bank account data.");
    }
}

var objectStorageFile = Path.Combine(
    repositoryRoot,
    "Backend",
    "ECommerce.API",
    "Services",
    "ObjectStorageService.cs");
var apiProjectFile = Path.Combine(repositoryRoot, "Backend", "ECommerce.API", "ECommerce.API.csproj");

if (File.Exists(apiProjectFile))
{
    var apiProjectSource = File.ReadAllText(apiProjectFile);
    if (!apiProjectSource.Contains("App_Data\\DataProtection-Keys\\**", StringComparison.Ordinal))
    {
        failures.Add("API publish configuration must explicitly exclude local Data Protection key files.");
    }
}

if (!File.Exists(objectStorageFile) || !File.Exists(apiProjectFile))
{
    failures.Add("Object storage implementation and API project file must exist.");
}
else
{
    var objectStorageSource = File.ReadAllText(objectStorageFile);
    var apiProjectSource = File.ReadAllText(apiProjectFile);

    if (objectStorageSource.Contains("S3 object storage will be enabled in deployment stage 4"))
    {
        failures.Add("Production object storage must not retain the stage 4 placeholder exception.");
    }

    foreach (var requiredStorageFeature in new[]
    {
        "IAmazonS3",
        "PutObjectRequest",
        "GetObjectAsync",
        "DeleteObjectAsync",
        "DisablePayloadSigning = true",
        "DisableDefaultChecksumValidation = true"
    })
    {
        if (!objectStorageSource.Contains(requiredStorageFeature))
        {
            failures.Add($"S3-compatible object storage must include {requiredStorageFeature}.");
        }
    }

    if (!apiProjectSource.Contains("AWSSDK.S3"))
    {
        failures.Add("ECommerce.API must reference AWSSDK.S3 for S3-compatible production storage.");
    }
}

var localStorageRoot = Path.Combine(Path.GetTempPath(), $"ecommerce-storage-test-{Guid.NewGuid():N}");
Directory.CreateDirectory(localStorageRoot);
try
{
    var localEnvironment = new TestWebHostEnvironment
    {
        ContentRootPath = localStorageRoot,
        WebRootPath = Path.Combine(localStorageRoot, "wwwroot")
    };
    using var localStorage = new ObjectStorageService(
        localEnvironment,
        Microsoft.Extensions.Options.Options.Create(new StorageOptions()));
    var expectedBytes = "private-object"u8.ToArray();
    await using var upload = new MemoryStream(expectedBytes);
    var storedKey = await localStorage.UploadAsync(
        upload,
        "payment-proofs/test.png",
        "image/png",
        CancellationToken.None);
    var storedObject = await localStorage.GetAsync(storedKey, CancellationToken.None);

    if (storedObject?.ContentType != "image/png" ||
        !expectedBytes.SequenceEqual(storedObject.Data))
    {
        failures.Add("Development object storage must round-trip private object bytes and content type.");
    }

    await localStorage.DeleteAsync(storedKey, CancellationToken.None);
    if (await localStorage.GetAsync(storedKey, CancellationToken.None) is not null)
    {
        failures.Add("Development object storage must delete stored objects.");
    }
}
finally
{
    Directory.Delete(localStorageRoot, recursive: true);
}

var iisDeployFile = Path.Combine(repositoryRoot, "scripts", "deployment", "Deploy-IisRelease.ps1");
var testDeployWorkflowFile = Path.Combine(repositoryRoot, ".github", "workflows", "deploy-test.yml");
var productionDeployWorkflowFile = Path.Combine(repositoryRoot, ".github", "workflows", "deploy-production.yml");
var bankMigrationFile = Path.Combine(repositoryRoot, "Database", "Migrations", "V002__bank_account_settings.sql");

if (!File.Exists(iisDeployFile))
{
    failures.Add("IIS release deployment script must exist.");
}
else
{
    var iisDeploySource = File.ReadAllText(iisDeployFile);
    if (!iisDeploySource.Contains("FrontendUrl") ||
        !iisDeploySource.Contains("Test-Endpoint -Url $FrontendUrl"))
    {
        failures.Add("IIS deployment must health-check both the API and frontend before accepting a release.");
    }

    if (!iisDeploySource.Contains("if ($previousApiTarget -and $previousFrontendTarget)"))
    {
        failures.Add("A failed first IIS deployment must remain stopped when no previous release exists.");
    }

    if (!iisDeploySource.Contains("[System.IO.Directory]::Delete($Path, $false)") ||
        iisDeploySource.Contains("Remove-Item -Force $Path"))
    {
        failures.Add("IIS deployment must replace junctions without PowerShell 5.1 Remove-Item.");
    }

    if (!iisDeploySource.Contains("function Wait-WebAppPoolState") ||
        !iisDeploySource.Contains("function Stop-WebAppPoolAndWait") ||
        !iisDeploySource.Contains("function Start-WebAppPoolAndWait") ||
        iisDeploySource.Split("Start-WebAppPoolAndWait -Name $apiAppPoolName").Length < 3)
    {
        failures.Add("IIS deployment must wait for stable API App Pool states during release switching and rollback.");
    }

    if (!iisDeploySource.Contains("$deploymentError = $_") ||
        !iisDeploySource.Contains("throw $deploymentError"))
    {
        failures.Add("IIS deployment rollback must preserve the original deployment error.");
    }
}

foreach (var workflowFile in new[] { testDeployWorkflowFile, productionDeployWorkflowFile })
{
    if (!File.Exists(workflowFile))
    {
        failures.Add($"Deployment workflow is missing: {Path.GetFileName(workflowFile)}");
        continue;
    }

    var workflowSource = File.ReadAllText(workflowFile);
    if (!workflowSource.Contains("github.run_attempt") ||
        !workflowSource.Contains("-FrontendUrl"))
    {
        failures.Add($"{Path.GetFileName(workflowFile)} must use a unique release ID and pass the frontend health URL.");
    }
}

if (!File.Exists(bankMigrationFile) ||
    !File.ReadAllText(bankMigrationFile).Contains("VALUES ('V002')"))
{
    failures.Add("V002 bank migration must record its applied schema version.");
}

var jpegDetection = ImageFileValidator.Detect(new byte[] { 0xff, 0xd8, 0xff, 0x00 });
var pngDetection = ImageFileValidator.Detect(new byte[] { 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a });
var fakeImageDetection = ImageFileValidator.Detect("not-an-image"u8);
if (jpegDetection?.Extension != ".jpg" || pngDetection?.Extension != ".png" || fakeImageDetection is not null)
{
    failures.Add("Image file validation must inspect file signatures instead of trusting extensions.");
}

var bankEntityType = typeof(User).Assembly.GetType("ECommerce.Models.Entities.BankAccountSetting");
if (bankEntityType is null)
{
    failures.Add("BankAccountSetting entity must exist for encrypted singleton bank settings.");
}
else
{
    var expectedBankEntityProperties = new Dictionary<string, Type>
    {
        ["BankAccountSettingID"] = typeof(int),
        ["BankName"] = typeof(string),
        ["BankCode"] = typeof(string),
        ["AccountNameEncrypted"] = typeof(string),
        ["AccountNumberEncrypted"] = typeof(string),
        ["UpdatedAt"] = typeof(DateTime),
        ["UpdatedByUserID"] = typeof(int)
    };

    foreach (var expectedProperty in expectedBankEntityProperties)
    {
        if (bankEntityType.GetProperty(expectedProperty.Key)?.PropertyType != expectedProperty.Value)
        {
            failures.Add($"BankAccountSetting must expose {expectedProperty.Value.Name} {expectedProperty.Key}.");
        }
    }
}

var bankValidationType = apiAssembly.GetType("ECommerce.API.Services.BankAccountValidation");
var normalizeAccountNumberMethod = bankValidationType?.GetMethod(
    "NormalizeAccountNumber",
    BindingFlags.Static | BindingFlags.Public);
var isValidBankCodeMethod = bankValidationType?.GetMethod(
    "IsValidBankCode",
    BindingFlags.Static | BindingFlags.Public);
var isValidAccountNumberMethod = bankValidationType?.GetMethod(
    "IsValidAccountNumber",
    BindingFlags.Static | BindingFlags.Public);

if (normalizeAccountNumberMethod is null ||
    isValidBankCodeMethod is null ||
    isValidAccountNumberMethod is null)
{
    failures.Add("BankAccountValidation must expose bank code and normalized account number rules.");
}
else
{
    var normalizedNumber = normalizeAccountNumberMethod.Invoke(null, [" 123-456 789 "]) as string;
    if (normalizedNumber != "123456789")
    {
        failures.Add("Bank account normalization must remove spaces and hyphens.");
    }

    if ((bool?)isValidBankCodeMethod.Invoke(null, ["004"]) != true ||
        (bool?)isValidBankCodeMethod.Invoke(null, ["04"]) != false ||
        (bool?)isValidBankCodeMethod.Invoke(null, ["A04"]) != false)
    {
        failures.Add("Bank code validation must accept exactly three digits.");
    }

    if ((bool?)isValidAccountNumberMethod.Invoke(null, ["123456"]) != true ||
        (bool?)isValidAccountNumberMethod.Invoke(null, ["1234567890123456"]) != true ||
        (bool?)isValidAccountNumberMethod.Invoke(null, ["12345"]) != false ||
        (bool?)isValidAccountNumberMethod.Invoke(null, ["12345678901234567"]) != false)
    {
        failures.Add("Bank account validation must accept only 6 to 16 digits.");
    }
}

var bankProtectorType = apiAssembly.GetType("ECommerce.API.Services.BankAccountProtector");
if (bankProtectorType is null)
{
    failures.Add("BankAccountProtector must isolate Data Protection encryption from controllers.");
}
else
{
    var provider = Microsoft.AspNetCore.DataProtection.DataProtectionProvider.Create(
        new DirectoryInfo(Path.Combine(Path.GetTempPath(), $"ecommerce-bank-test-{Guid.NewGuid():N}")));
    var protector = Activator.CreateInstance(bankProtectorType, provider);
    var protectMethod = bankProtectorType.GetMethod("Protect");
    var unprotectMethod = bankProtectorType.GetMethod("Unprotect");
    var plaintext = "012345678901";
    var ciphertext = protectMethod?.Invoke(protector, [plaintext]) as string;
    var roundTrip = ciphertext is null ? null : unprotectMethod?.Invoke(protector, [ciphertext]) as string;

    if (string.IsNullOrWhiteSpace(ciphertext) || ciphertext == plaintext || roundTrip != plaintext)
    {
        failures.Add("BankAccountProtector must encrypt plaintext and support a Data Protection round trip.");
    }
}

var getBankAccountMethod = controllerType
    .GetMethods(BindingFlags.Instance | BindingFlags.Public | BindingFlags.DeclaredOnly)
    .FirstOrDefault(method => method
        .GetCustomAttributes<HttpGetAttribute>(inherit: false)
        .Any(attribute => attribute.Template == "bank-account"));
if (getBankAccountMethod is null)
{
    failures.Add("AdminController must expose GET api/admin/bank-account.");
}

var putBankAccountMethod = controllerType
    .GetMethods(BindingFlags.Instance | BindingFlags.Public | BindingFlags.DeclaredOnly)
    .FirstOrDefault(method => method
        .GetCustomAttributes<HttpPutAttribute>(inherit: false)
        .Any(attribute => attribute.Template == "bank-account"));
if (putBankAccountMethod is null ||
    !putBankAccountMethod.GetParameters().Any(parameter => parameter.ParameterType.Name == "UpdateBankAccountRequest"))
{
    failures.Add("AdminController must expose PUT api/admin/bank-account with UpdateBankAccountRequest.");
}

var adminControllerSource = File.ReadAllText(Path.Combine(
    repositoryRoot,
    "Backend",
    "ECommerce.API",
    "Controllers",
    "AdminController.cs"));
if (!adminControllerSource.Contains("CacheControl = \"no-store\"") ||
    !adminControllerSource.Contains("IBankAccountService"))
{
    failures.Add("Admin bank account API must use the bank service and disable response caching.");
}

if (File.Exists(orderControllerFile))
{
    var bankOrderSource = File.ReadAllText(orderControllerFile);
    if (!bankOrderSource.Contains("IBankAccountService") ||
        !bankOrderSource.Contains("bankAccount") ||
        bankOrderSource.Contains("PaymentOptions"))
    {
        failures.Add("Order APIs must use database-backed latest bank settings instead of PaymentOptions.");
    }
}

if (File.Exists(apiProgramFile))
{
    var bankProgramSource = File.ReadAllText(apiProgramFile);
    if (bankProgramSource.Contains("PaymentOptions") ||
        bankProgramSource.Contains("Payment__BankName") ||
        !bankProgramSource.Contains("IBankAccountService"))
    {
        failures.Add("API startup must register the bank service and remove Payment environment requirements.");
    }
}

if (File.Exists(appSettingsFile) && File.ReadAllText(appSettingsFile).Contains("\"Payment\""))
{
    failures.Add("appsettings.json must not keep obsolete plaintext Payment bank settings.");
}

var bankSchemaMigrationFile = Path.Combine(
    repositoryRoot,
    "Database",
    "Migrations",
    "V002__bank_account_settings.sql");
if (!File.Exists(bankSchemaMigrationFile))
{
    failures.Add("Versioned SQL migration V002 must create BankAccountSettings.");
}
else
{
    var bankSchemaSource = File.ReadAllText(bankSchemaMigrationFile);
    foreach (var requiredBankSchemaPart in new[]
    {
        "CREATE TABLE dbo.BankAccountSettings",
        "CK_BankAccountSettings_Singleton",
        "CK_BankAccountSettings_BankCode",
        "FK_BankAccountSettings_Users_UpdatedByUserID",
        "AccountNameEncrypted nvarchar(max)",
        "AccountNumberEncrypted nvarchar(max)"
    })
    {
        if (!bankSchemaSource.Contains(requiredBankSchemaPart))
        {
            failures.Add($"V002 bank schema migration must include: {requiredBankSchemaPart}");
        }
    }
}

var variantIsActiveProperty = typeof(ProductVariant).GetProperty("IsActive");
if (variantIsActiveProperty?.PropertyType != typeof(bool))
{
    failures.Add("ProductVariant must expose bool IsActive for soft retirement.");
}

foreach (var snapshotProperty in new Dictionary<string, Type>
{
    ["ProductName"] = typeof(string),
    ["VariantSize"] = typeof(string),
    ["VariantColor"] = typeof(string)
})
{
    if (typeof(OrderDetail).GetProperty(snapshotProperty.Key)?.PropertyType != snapshotProperty.Value)
    {
        failures.Add($"OrderDetail must persist {snapshotProperty.Key} as an immutable snapshot.");
    }
}

var modelOptions = new DbContextOptionsBuilder<ECommerceDbContext>()
    .UseSqlServer("Server=(localdb)\\mssqllocaldb;Database=ECommerceContractModel;Trusted_Connection=True;")
    .Options;
await using (var modelContext = new ECommerceDbContext(modelOptions))
{
    var designTimeModel = modelContext.GetService<IDesignTimeModel>().Model;
    var productEntity = designTimeModel.FindEntityType(typeof(Product));
    var variantEntity = designTimeModel.FindEntityType(typeof(ProductVariant));
    if (variantEntity?.FindProperty(nameof(ProductVariant.IsActive))?.GetDefaultValue() is not true)
    {
        failures.Add("ProductVariant.IsActive must default to true in the EF model.");
    }

    var productCheckNames = productEntity?.GetCheckConstraints()
        .Select(constraint => constraint.Name)
        .ToHashSet(StringComparer.Ordinal) ?? [];
    foreach (var requiredCheck in new[]
    {
        "CK_Products_Name_NotBlank",
        "CK_Products_Price_NonNegative",
        "CK_Products_JpyPrice_NonNegative"
    })
    {
        if (!productCheckNames.Contains(requiredCheck))
        {
            failures.Add($"Product EF model must include database check: {requiredCheck}.");
        }
    }

    var variantCheckNames = variantEntity?.GetCheckConstraints()
        .Select(constraint => constraint.Name)
        .ToHashSet(StringComparer.Ordinal) ?? [];
    foreach (var requiredCheck in new[]
    {
        "CK_ProductVariants_Size_NotBlank",
        "CK_ProductVariants_Color_NotBlank",
        "CK_ProductVariants_Stock_NonNegative",
        "CK_ProductVariants_Price_NonNegative"
    })
    {
        if (!variantCheckNames.Contains(requiredCheck))
        {
            failures.Add($"ProductVariant EF model must include database check: {requiredCheck}.");
        }
    }

    var variantIdentityIndex = variantEntity?.GetIndexes().FirstOrDefault(index =>
        index.Properties.Select(property => property.Name).SequenceEqual(
            [nameof(ProductVariant.ProductID), nameof(ProductVariant.Size), nameof(ProductVariant.Color)]));
    if (variantIdentityIndex?.IsUnique != true ||
        variantIdentityIndex.GetDatabaseName() != "UX_ProductVariants_ProductID_Size_Color")
    {
        failures.Add("ProductVariant EF model must uniquely index ProductID + Size + Color.");
    }

    var orderDetailEntity = designTimeModel.FindEntityType(typeof(OrderDetail));
    var productNameProperty = orderDetailEntity?.FindProperty(nameof(OrderDetail.ProductName));
    var variantSizeProperty = orderDetailEntity?.FindProperty(nameof(OrderDetail.VariantSize));
    var variantColorProperty = orderDetailEntity?.FindProperty(nameof(OrderDetail.VariantColor));

    if (productNameProperty?.GetMaxLength() != 200 ||
        productNameProperty?.IsNullable != false ||
        productNameProperty?.GetDefaultValue() as string != string.Empty)
    {
        failures.Add("OrderDetail.ProductName must be nvarchar(200), required, and default to an empty string.");
    }

    if (variantSizeProperty?.GetMaxLength() != 100 || variantSizeProperty.IsNullable != true ||
        variantColorProperty?.GetMaxLength() != 100 || variantColorProperty.IsNullable != true)
    {
        failures.Add("OrderDetail variant snapshots must be nullable nvarchar(100) values.");
    }

    var orderForeignKey = orderDetailEntity?
        .GetForeignKeys()
        .FirstOrDefault(foreignKey => foreignKey.PrincipalEntityType.ClrType == typeof(Order));
    var variantForeignKey = orderDetailEntity?
        .GetForeignKeys()
        .FirstOrDefault(foreignKey => foreignKey.PrincipalEntityType.ClrType == typeof(ProductVariant));

    if (orderForeignKey?.DeleteBehavior != DeleteBehavior.NoAction)
    {
        failures.Add("OrderDetail to Order must use DeleteBehavior.NoAction.");
    }

    if (variantForeignKey?.DeleteBehavior != DeleteBehavior.NoAction)
    {
        failures.Add("OrderDetail to ProductVariant must use DeleteBehavior.NoAction.");
    }
}

var orderHistoryControllerFile = Path.Combine(repositoryRoot, "Backend", "ECommerce.API", "Controllers", "OrderController.cs");
var orderHistoryAdminFile = Path.Combine(repositoryRoot, "Backend", "ECommerce.API", "Controllers", "AdminController.cs");
var baselineSchemaFile = Path.Combine(repositoryRoot, "Database", "Migrations", "V000__initial_schema.sql");
var orderHistoryMigrationFile = Path.Combine(repositoryRoot, "Database", "Migrations", "V003__preserve_order_history.sql");
var productIntegrityMigrationFile = Path.Combine(
    repositoryRoot,
    "Database",
    "Migrations",
    "V004__product_data_integrity.sql");
var alignOrderHistoryMigrationFile = Path.Combine(
    repositoryRoot,
    "Backend",
    "ECommerce.Data",
    "Migrations",
    "20260713213000_AlignOrderHistorySchema.cs");

if (productControllerSource.Contains("_context.Set<ProductVariant>().Remove(oldVariant)") ||
    !productControllerSource.Contains("oldVariant.IsActive = false") ||
    !productControllerSource.Contains("existingVariant.IsActive = true"))
{
    failures.Add("Product maintenance must retire omitted variants and reactivate matching retired variants without physical deletion.");
}

if (!cartControllerSource.Contains("c.ProductVariant.IsActive") ||
    !cartControllerSource.Contains("v.IsActive"))
{
    failures.Add("Cart APIs must reject retired product variants.");
}

var orderHistorySource = File.ReadAllText(orderHistoryControllerFile);
if (!orderHistorySource.Contains("!variant.IsActive") ||
    !orderHistorySource.Contains("ProductName = productName") ||
    !orderHistorySource.Contains("productName = od.ProductName") ||
    !orderHistorySource.Contains("size = od.VariantSize") ||
    !orderHistorySource.Contains("color = od.VariantColor"))
{
    failures.Add("Order APIs must reject retired variants and write/read immutable product snapshots.");
}

var orderHistoryAdminSource = File.ReadAllText(orderHistoryAdminFile);
if (!orderHistoryAdminSource.Contains("productName = od.ProductName") ||
    !orderHistoryAdminSource.Contains("size = od.VariantSize") ||
    !orderHistoryAdminSource.Contains("color = od.VariantColor"))
{
    failures.Add("Admin order APIs must read immutable product snapshots.");
}

var baselineSchemaSource = File.ReadAllText(baselineSchemaFile);
if (!baselineSchemaSource.Contains("[IsActive] bit NOT NULL") ||
    !baselineSchemaSource.Contains("[Size] nvarchar(50) NOT NULL DEFAULT N'M'") ||
    !baselineSchemaSource.Contains("[Color] nvarchar(50) NOT NULL DEFAULT N'官方原色'") ||
    !baselineSchemaSource.Contains("[Stock] int NOT NULL DEFAULT 0") ||
    !baselineSchemaSource.Contains("[Price] decimal(10,2) NOT NULL") ||
    !baselineSchemaSource.Contains("[ProductName] nvarchar(200) NOT NULL DEFAULT N''") ||
    !baselineSchemaSource.Contains("[VariantSize] nvarchar(100) NULL") ||
    !baselineSchemaSource.Contains("[VariantColor] nvarchar(100) NULL") ||
    !baselineSchemaSource.Contains("FK_OrderDetails_Orders_OrderID] FOREIGN KEY ([OrderID]) REFERENCES [Orders] ([OrderID]) ON DELETE NO ACTION") ||
    !baselineSchemaSource.Contains("FK_OrderDetails_ProductVariants_VariantID] FOREIGN KEY ([VariantID]) REFERENCES [ProductVariants] ([VariantID]) ON DELETE NO ACTION"))
{
    failures.Add("V000 baseline must match the final order-history schema and use non-cascading order-detail FKs.");
}

foreach (var requiredProductIntegrityPart in new[]
{
    "CK_Products_Name_NotBlank",
    "CK_Products_Price_NonNegative",
    "CK_Products_JpyPrice_NonNegative",
    "CK_ProductVariants_Size_NotBlank",
    "CK_ProductVariants_Color_NotBlank",
    "CK_ProductVariants_Stock_NonNegative",
    "CK_ProductVariants_Price_NonNegative",
    "UX_ProductVariants_ProductID_Size_Color"
})
{
    if (!baselineSchemaSource.Contains(requiredProductIntegrityPart, StringComparison.Ordinal))
    {
        failures.Add($"V000 baseline must include product integrity rule: {requiredProductIntegrityPart}.");
    }
}

if (!File.Exists(productIntegrityMigrationFile))
{
    failures.Add("Versioned SQL migration V004 must add product data-integrity constraints.");
}
else
{
    var productIntegrityMigrationSource = File.ReadAllText(productIntegrityMigrationFile);
    foreach (var requiredPart in new[]
    {
        "VALUES ('V004')",
        "CK_Products_Name_NotBlank",
        "CK_Products_Price_NonNegative",
        "CK_Products_JpyPrice_NonNegative",
        "CK_ProductVariants_Size_NotBlank",
        "CK_ProductVariants_Color_NotBlank",
        "CK_ProductVariants_Stock_NonNegative",
        "CK_ProductVariants_Price_NonNegative",
        "UX_ProductVariants_ProductID_Size_Color",
        "WITH CHECK",
        "THROW"
    })
    {
        if (!productIntegrityMigrationSource.Contains(requiredPart, StringComparison.Ordinal))
        {
            failures.Add($"V004 product-integrity migration must include: {requiredPart}.");
        }
    }
}

var productIntegrityEfMigration = Directory
    .EnumerateFiles(
        Path.Combine(repositoryRoot, "Backend", "ECommerce.Data", "Migrations"),
        "*_AddProductDataIntegrityConstraints.cs")
    .SingleOrDefault();
if (productIntegrityEfMigration is null)
{
    failures.Add("EF migration must add product data-integrity constraints.");
}
else
{
    var productIntegrityEfMigrationSource = File.ReadAllText(productIntegrityEfMigration);
    if (!productIntegrityEfMigrationSource.Contains("CK_Products_Name_NotBlank", StringComparison.Ordinal) ||
        !productIntegrityEfMigrationSource.Contains("CK_ProductVariants_Stock_NonNegative", StringComparison.Ordinal) ||
        !productIntegrityEfMigrationSource.Contains("UX_ProductVariants_ProductID_Size_Color", StringComparison.Ordinal))
    {
        failures.Add("EF product-integrity migration must stay aligned with the versioned SQL migration.");
    }
}

if (!File.Exists(orderHistoryMigrationFile))
{
    failures.Add("Versioned SQL migration V003 must preserve order history.");
}
else
{
    var orderHistoryMigrationSource = File.ReadAllText(orderHistoryMigrationFile);
    foreach (var requiredPart in new[]
    {
        "VALUES ('V003')",
        "ProductName",
        "VariantSize",
        "VariantColor",
        "nvarchar(200)",
        "nvarchar(100)",
        "decimal(10,2)",
        "DF_ProductVariants_Size",
        "DF_ProductVariants_Color",
        "DF_ProductVariants_Stock",
        "DF_ProductVariants_IsActive",
        "DF_OrderDetails_ProductName",
        "sp_executesql",
        "sys.foreign_key_columns",
        "ON DELETE NO ACTION",
        "THROW"
    })
    {
        if (!orderHistoryMigrationSource.Contains(requiredPart))
        {
            failures.Add($"V003 order-history migration must include: {requiredPart}");
        }
    }
}

if (!File.Exists(alignOrderHistoryMigrationFile))
{
    failures.Add("EF alignment migration must be present.");
}
else
{
    var alignMigrationSource = File.ReadAllText(alignOrderHistoryMigrationFile);
    if (!alignMigrationSource.Contains("sys.foreign_key_columns") ||
        !alignMigrationSource.Contains("99999999.99") ||
        !alignMigrationSource.Contains("ReferentialAction.Cascade"))
    {
        failures.Add("EF alignment migration must discover the legacy order FK, guard price narrowing, and remain reversible.");
    }
}

if (failures.Count > 0)
{
    Console.Error.WriteLine("FAIL");
    foreach (var failure in failures)
    {
        Console.Error.WriteLine($"- {failure}");
    }

    return 1;
}

Console.WriteLine("PASS");
return 0;

static string FindRepositoryRoot(string startPath)
{
    for (var directory = new DirectoryInfo(startPath); directory is not null; directory = directory.Parent)
    {
        if (File.Exists(Path.Combine(directory.FullName, "Backend", "ECommerce.sln")) &&
            Directory.Exists(Path.Combine(directory.FullName, "frontend")))
        {
            return directory.FullName;
        }
    }

    throw new DirectoryNotFoundException(
        $"Unable to locate the ECommerceMVP repository root from {startPath}.");
}

sealed class TestWebHostEnvironment : Microsoft.AspNetCore.Hosting.IWebHostEnvironment
{
    public string ApplicationName { get; set; } = "ECommerce.API.Tests";
    public string EnvironmentName { get; set; } = "Development";
    public string WebRootPath { get; set; } = string.Empty;
    public Microsoft.Extensions.FileProviders.IFileProvider WebRootFileProvider { get; set; } =
        new Microsoft.Extensions.FileProviders.NullFileProvider();
    public string ContentRootPath { get; set; } = string.Empty;
    public Microsoft.Extensions.FileProviders.IFileProvider ContentRootFileProvider { get; set; } =
        new Microsoft.Extensions.FileProviders.NullFileProvider();
}
