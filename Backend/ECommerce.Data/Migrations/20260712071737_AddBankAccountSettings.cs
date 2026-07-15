using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ECommerce.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddBankAccountSettings : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "BankAccountSettings",
                columns: table => new
                {
                    BankAccountSettingID = table.Column<int>(type: "int", nullable: false),
                    BankName = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    BankCode = table.Column<string>(type: "char(3)", maxLength: 3, nullable: false),
                    AccountNameEncrypted = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    AccountNumberEncrypted = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedByUserID = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_BankAccountSettings", x => x.BankAccountSettingID);
                    table.CheckConstraint("CK_BankAccountSettings_BankCode", "[BankCode] NOT LIKE '%[^0-9]%' AND LEN([BankCode]) = 3");
                    table.CheckConstraint("CK_BankAccountSettings_Singleton", "[BankAccountSettingID] = 1");
                    table.ForeignKey(
                        name: "FK_BankAccountSettings_Users_UpdatedByUserID",
                        column: x => x.UpdatedByUserID,
                        principalTable: "Users",
                        principalColumn: "UserID");
                });

            migrationBuilder.CreateIndex(
                name: "IX_BankAccountSettings_UpdatedByUserID",
                table: "BankAccountSettings",
                column: "UpdatedByUserID");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "BankAccountSettings");
        }
    }
}
