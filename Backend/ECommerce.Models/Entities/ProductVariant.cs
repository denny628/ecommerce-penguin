using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace ECommerce.Models.Entities;

[Table("ProductVariants")]
public class ProductVariant
{
    [Key]
    public int VariantID { get; set; }

    public int ProductID { get; set; }

    [Required]
    [MaxLength(50)]
    public string Size { get; set; } = "M";

    [Required]
    [MaxLength(50)]
    public string Color { get; set; } = "官方原色";

    public int Stock { get; set; }

    public decimal Price { get; set; }

    [MaxLength(500)]
    public string? VariantImageUrl { get; set; }

    public bool IsActive { get; set; } = true;

    // Navigation Property
    [ForeignKey("ProductID")]
    public virtual Product? Product { get; set; }
}
