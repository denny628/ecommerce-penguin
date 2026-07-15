using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace ECommerce.Models.Entities;

[Table("BankAccountSettings")]
public class BankAccountSetting
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.None)]
    public int BankAccountSettingID { get; set; } = 1;

    [Required, MaxLength(100)]
    public string BankName { get; set; } = string.Empty;

    [Required, StringLength(3)]
    [Column(TypeName = "char(3)")]
    public string BankCode { get; set; } = string.Empty;

    [Required]
    public string AccountNameEncrypted { get; set; } = string.Empty;

    [Required]
    public string AccountNumberEncrypted { get; set; } = string.Empty;

    public DateTime UpdatedAt { get; set; }

    public int UpdatedByUserID { get; set; }

    [ForeignKey(nameof(UpdatedByUserID))]
    public virtual User? UpdatedByUser { get; set; }
}
