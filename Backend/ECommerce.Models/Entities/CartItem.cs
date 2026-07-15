using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace ECommerce.Models.Entities;

[Table("CartItems")]
public class CartItem
{
    [Key]
    public int CartItemID { get; set; } // 購物車項目唯一識別碼

    public int UserID { get; set; }     // 對應 Users 表

    // 🟢 核心修正：加入全新 SKU 規格的唯一識別碼
    public int VariantID { get; set; }

    public int Quantity { get; set; }   // 預計購買數量

    public DateTime AddedAt { get; set; } = DateTime.Now; // 加入時間

    // 導覽屬性
    [ForeignKey("UserID")]
    public virtual User? User { get; set; }

    // 🟢 核心修正：加入關聯到 ProductVariant (SKU明細表) 的實體導覽屬性
    [ForeignKey("VariantID")]
    public virtual ProductVariant? ProductVariant { get; set; }
}