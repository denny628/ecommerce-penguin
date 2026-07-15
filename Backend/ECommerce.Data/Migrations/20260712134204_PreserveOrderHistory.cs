using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ECommerce.Data.Migrations
{
    /// <inheritdoc />
    public partial class PreserveOrderHistory : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_OrderDetails_ProductVariants_VariantID",
                table: "OrderDetails");

            migrationBuilder.AddColumn<bool>(
                name: "IsActive",
                table: "ProductVariants",
                type: "bit",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<string>(
                name: "ProductName",
                table: "OrderDetails",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "VariantColor",
                table: "OrderDetails",
                type: "nvarchar(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "VariantSize",
                table: "OrderDetails",
                type: "nvarchar(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.Sql("""
                UPDATE od
                SET
                    od.ProductName = p.Name,
                    od.VariantSize = pv.Size,
                    od.VariantColor = pv.Color
                FROM OrderDetails AS od
                INNER JOIN ProductVariants AS pv ON pv.VariantID = od.VariantID
                INNER JOIN Products AS p ON p.ProductID = pv.ProductID;

                IF EXISTS (
                    SELECT 1
                    FROM OrderDetails
                    WHERE ProductName IS NULL OR VariantSize IS NULL OR VariantColor IS NULL
                )
                BEGIN
                    THROW 51000, 'Unable to backfill immutable order detail snapshots.', 1;
                END;
                """);

            migrationBuilder.AlterColumn<string>(
                name: "ProductName",
                table: "OrderDetails",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(100)",
                oldMaxLength: 100,
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "VariantColor",
                table: "OrderDetails",
                type: "nvarchar(50)",
                maxLength: 50,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(50)",
                oldMaxLength: 50,
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "VariantSize",
                table: "OrderDetails",
                type: "nvarchar(50)",
                maxLength: 50,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(50)",
                oldMaxLength: 50,
                oldNullable: true);

            migrationBuilder.AddForeignKey(
                name: "FK_OrderDetails_ProductVariants_VariantID",
                table: "OrderDetails",
                column: "VariantID",
                principalTable: "ProductVariants",
                principalColumn: "VariantID");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_OrderDetails_ProductVariants_VariantID",
                table: "OrderDetails");

            migrationBuilder.DropColumn(
                name: "IsActive",
                table: "ProductVariants");

            migrationBuilder.DropColumn(
                name: "ProductName",
                table: "OrderDetails");

            migrationBuilder.DropColumn(
                name: "VariantColor",
                table: "OrderDetails");

            migrationBuilder.DropColumn(
                name: "VariantSize",
                table: "OrderDetails");

            migrationBuilder.AddForeignKey(
                name: "FK_OrderDetails_ProductVariants_VariantID",
                table: "OrderDetails",
                column: "VariantID",
                principalTable: "ProductVariants",
                principalColumn: "VariantID",
                onDelete: ReferentialAction.Cascade);
        }
    }
}
