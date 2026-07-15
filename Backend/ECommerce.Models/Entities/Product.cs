using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace ECommerce.Models.Entities;

[Table("Products")]
public class Product
{
    [Key]
    public int ProductID { get; set; }

    public int CategoryID { get; set; }
    public int SellerID { get; set; }

    [Required]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    public string? Description { get; set; }

    public decimal Price { get; set; }

    public decimal? JpyPrice { get; set; }

    [Required]
    [MaxLength(20)]
    [Column(TypeName = "varchar(20)")]
    public string SalesType { get; set; } = "InStock";

    public string? Notes { get; set; }

    public bool IsActive { get; set; } = true;

    public DateTime CreatedAt { get; set; } = DateTime.Now;

    public int? TagID { get; set; }

    public DateTime? AutoUnpublishAt { get; set; }

    // Navigation Properties
    [ForeignKey("CategoryID")]
    public virtual Category? Category { get; set; }

    [ForeignKey("SellerID")]
    public virtual User? Seller { get; set; }

    public virtual ICollection<ProductImage> ProductImages { get; set; } = new List<ProductImage>();

    // 🟢 補齊全新 SKU 庫存明細的關聯
    public virtual ICollection<ProductVariant> ProductVariants { get; set; } = new List<ProductVariant>();

    [ForeignKey("TagID")]
    public virtual Tag? Tag { get; set; }
}
