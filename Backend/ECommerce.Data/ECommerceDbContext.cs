using Microsoft.EntityFrameworkCore;
using ECommerce.Models.Entities;

namespace ECommerce.Data;

public class ECommerceDbContext : DbContext
{
    public ECommerceDbContext(DbContextOptions<ECommerceDbContext> options) : base(options)
    {
    }

    public DbSet<Category> Categories { get; set; }
    public DbSet<User> Users { get; set; }
    public DbSet<Product> Products { get; set; }
    public DbSet<ProductImage> ProductImages { get; set; }
    public DbSet<ProductVariant> ProductVariants { get; set; }
    public DbSet<Order> Orders { get; set; }
    public DbSet<OrderDetail> OrderDetails { get; set; }
    public DbSet<CartItem> CartItems { get; set; }
    public DbSet<BankAccountSetting> BankAccountSettings { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<Product>()
            .Property(p => p.Price)
            .HasPrecision(10, 2);

        modelBuilder.Entity<Product>()
            .Property(p => p.JpyPrice)
            .HasPrecision(10, 2);

        modelBuilder.Entity<Product>().ToTable(table =>
        {
            table.HasCheckConstraint(
                "CK_Products_Name_NotBlank",
                "LEN(LTRIM(RTRIM([Name]))) > 0");
            table.HasCheckConstraint(
                "CK_Products_Price_NonNegative",
                "[Price] >= 0");
            table.HasCheckConstraint(
                "CK_Products_JpyPrice_NonNegative",
                "[JpyPrice] IS NULL OR [JpyPrice] >= 0");
        });

        modelBuilder.Entity<ProductVariant>()
            .Property(pv => pv.Price)
            .HasPrecision(10, 2);

        modelBuilder.Entity<ProductVariant>()
            .Property(pv => pv.Size)
            .HasDefaultValue("M");

        modelBuilder.Entity<ProductVariant>()
            .Property(pv => pv.Color)
            .HasDefaultValue("官方原色");

        modelBuilder.Entity<ProductVariant>()
            .Property(pv => pv.Stock)
            .HasDefaultValue(0);

        modelBuilder.Entity<ProductVariant>()
            .Property(pv => pv.IsActive)
            .HasDefaultValue(true);

        modelBuilder.Entity<ProductVariant>().ToTable(table =>
        {
            table.HasCheckConstraint(
                "CK_ProductVariants_Size_NotBlank",
                "LEN(LTRIM(RTRIM([Size]))) > 0 AND DATALENGTH([Size]) = DATALENGTH(LTRIM(RTRIM([Size])))");
            table.HasCheckConstraint(
                "CK_ProductVariants_Color_NotBlank",
                "LEN(LTRIM(RTRIM([Color]))) > 0 AND DATALENGTH([Color]) = DATALENGTH(LTRIM(RTRIM([Color])))");
            table.HasCheckConstraint(
                "CK_ProductVariants_Stock_NonNegative",
                "[Stock] >= 0");
            table.HasCheckConstraint(
                "CK_ProductVariants_Price_NonNegative",
                "[Price] >= 0");
        });

        modelBuilder.Entity<ProductVariant>()
            .HasIndex(pv => new { pv.ProductID, pv.Size, pv.Color })
            .IsUnique()
            .HasDatabaseName("UX_ProductVariants_ProductID_Size_Color");

        modelBuilder.Entity<Order>()
            .Property(o => o.TotalAmount)
            .HasPrecision(10, 2);

        modelBuilder.Entity<OrderDetail>()
            .Property(od => od.UnitPrice)
            .HasPrecision(10, 2);

        modelBuilder.Entity<OrderDetail>()
            .Property(od => od.ProductName)
            .HasDefaultValue(string.Empty);

        modelBuilder.Entity<OrderDetail>()
            .HasOne(od => od.Order)
            .WithMany(o => o.OrderDetails)
            .HasForeignKey(od => od.OrderID)
            .OnDelete(DeleteBehavior.NoAction);

        modelBuilder.Entity<OrderDetail>()
            .HasOne(od => od.ProductVariant)
            .WithMany()
            .HasForeignKey(od => od.VariantID)
            .OnDelete(DeleteBehavior.NoAction);

        modelBuilder.Entity<Product>()
            .HasMany(p => p.ProductImages)
            .WithOne(pi => pi.Product)
            .HasForeignKey(pi => pi.ProductID)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<Product>()
            .HasMany(p => p.ProductVariants)
            .WithOne(pv => pv.Product)
            .HasForeignKey(pv => pv.ProductID)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<Product>()
            .HasOne(p => p.Category)
            .WithMany(c => c.Products)
            .HasForeignKey(p => p.CategoryID)
            .OnDelete(DeleteBehavior.NoAction);

        modelBuilder.Entity<Product>()
            .HasOne(p => p.Seller)
            .WithMany()
            .HasForeignKey(p => p.SellerID)
            .OnDelete(DeleteBehavior.NoAction);

        modelBuilder.Entity<Product>()
            .HasOne(p => p.Tag)
            .WithMany(t => t.Products)
            .HasForeignKey(p => p.TagID)
            .OnDelete(DeleteBehavior.SetNull);

        modelBuilder.Entity<User>()
            .HasIndex(u => u.Email)
            .IsUnique();

        modelBuilder.Entity<BankAccountSetting>(entity =>
        {
            entity.Property(item => item.AccountNameEncrypted).HasColumnType("nvarchar(max)");
            entity.Property(item => item.AccountNumberEncrypted).HasColumnType("nvarchar(max)");
            entity.ToTable(table =>
            {
                table.HasCheckConstraint(
                    "CK_BankAccountSettings_Singleton",
                    "[BankAccountSettingID] = 1");
                table.HasCheckConstraint(
                    "CK_BankAccountSettings_BankCode",
                    "[BankCode] NOT LIKE '%[^0-9]%' AND LEN([BankCode]) = 3");
            });
            entity.HasOne(item => item.UpdatedByUser)
                .WithMany()
                .HasForeignKey(item => item.UpdatedByUserID)
                .OnDelete(DeleteBehavior.NoAction);
        });
    }
}
