using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace ECommerce.Models.Entities;

[Table("Orders")]
public class Order
{
    [Key]
    [StringLength(30)]
    [Column(TypeName = "varchar(30)")]
    public string OrderID { get; set; } = string.Empty;

    public int UserID { get; set; }

    public decimal TotalAmount { get; set; }

    [Required]
    [StringLength(20)]
    [Column(TypeName = "nvarchar(20)")]
    public string Status { get; set; } = "待付款";

    [Required]
    [StringLength(50)]
    public string ReceiverName { get; set; } = string.Empty;

    [Required]
    [StringLength(255)]
    public string ReceiverPhone { get; set; } = string.Empty;

    [Required]
    [StringLength(20)]
    [Column(TypeName = "varchar(20)")]
    public string LogisticsType { get; set; } = string.Empty;

    [StringLength(20)]
    [Column(TypeName = "varchar(20)")]
    public string? StoreId { get; set; }

    [StringLength(100)]
    public string? StoreName { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.Now;

    [Required]
    [StringLength(255)]
    public string ShippingAddress { get; set; } = string.Empty;

    [MaxLength(100)]
    public string? Instagram { get; set; }

    [MaxLength(255)]
    [Column(TypeName = "varchar(255)")]
    public string? ReceiverEmail { get; set; }

    [StringLength(5)]
    [Column(TypeName = "varchar(5)")]
    public string? BankLastFive { get; set; }

    [StringLength(500)]
    public string? PaymentProofImageUrl { get; set; }

    public DateTime? PaymentSubmittedAt { get; set; }

    [ForeignKey("UserID")]
    public virtual User? User { get; set; }

    public virtual ICollection<OrderDetail> OrderDetails { get; set; } = new List<OrderDetail>();
}
