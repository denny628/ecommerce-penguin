using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace ECommerce.Models.Entities;

[Table("ProductImages")]
public class ProductImage
{
    [Key]
    public int ImageID { get; set; }

    public int ProductID { get; set; }

    [Required]
    [MaxLength(500)] // 修正原程式碼排版錯置問題
    public string ImageUrl { get; set; } = string.Empty;

    public bool IsPrimary { get; set; }
    
    public int SortOrder { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.Now; // 補齊欄位

    // Navigation Property
    [ForeignKey("ProductID")]
    public virtual Product? Product { get; set; }
}