using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace ECommerce.Models.Entities;

[Table("OrderDetails")]
public class OrderDetail
{
    [Key]
    public int DetailID { get; set; }

    [Required]
    [StringLength(30)]
    [Column(TypeName = "varchar(30)")]
    public string OrderID { get; set; } = string.Empty;

    public int Quantity { get; set; }

    public decimal UnitPrice { get; set; }

    public int VariantID { get; set; }

    [Required, MaxLength(200)]
    public string ProductName { get; set; } = string.Empty;

    [MaxLength(100)]
    public string? VariantSize { get; set; }

    [MaxLength(100)]
    public string? VariantColor { get; set; }

    // Navigation Properties
    [ForeignKey("OrderID")]
    public virtual Order? Order { get; set; }

    [ForeignKey("VariantID")]
    public virtual ProductVariant? ProductVariant { get; set; }
}
