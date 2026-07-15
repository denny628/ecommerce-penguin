using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace ECommerce.Models.Entities;

[Table("Categories")]
public class Category
{
    [Key]
    public int CategoryID { get; set; }
    
    [Required, MaxLength(50)]
    public string Name { get; set; } = string.Empty;
    
    public int SortOrder { get; set; }
    
    public bool IsActive { get; set; } = true;

    // 🟢 補齊雙層架構欄位
    public int? ParentCategoryID { get; set; }

    // Navigation Properties
    [ForeignKey("ParentCategoryID")]
    public virtual Category? ParentCategory { get; set; }

    public virtual ICollection<Category> SubCategories { get; set; } = new List<Category>();

    public virtual ICollection<Product> Products { get; set; } = new List<Product>();
}