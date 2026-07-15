using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace ECommerce.Models.Entities;

[Table("Users")]
public class User
{
    [Key]
    public int UserID { get; set; }

    [Required, MaxLength(255), EmailAddress]
    [Column(TypeName = "varchar(255)")] // 精準對齊 SQL VARCHAR，避免隱式轉換
    public string Email { get; set; } = string.Empty;

    [Required, MaxLength(20)]
    [Column(TypeName = "varchar(20)")] // 精準對齊 SQL VARCHAR(20)
    public string Role { get; set; } = "Buyer"; 

    [MaxLength(50)] // 修正：由 100 改為 50，且移除 [Required] 允許為 Null，完美對齊 DB
    public string? FullName { get; set; }

    [MaxLength(255)] // 修正：由 20 放大至 255，確保能完整容納 C# 端加密後的電話安全字串
    public string? Phone { get; set; }

    [MaxLength(500)]
    public string? Address { get; set; }

    [MaxLength(100)]
    public string? Instagram { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.Now;

    // Navigation Properties
    public virtual ICollection<Order> Orders { get; set; } = new List<Order>();
}
