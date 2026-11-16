using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddProfilePermissionSets : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<string>(
                name: "ApprovalStatus",
                table: "Timesheets",
                type: "nvarchar(450)",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(max)");

            migrationBuilder.AlterColumn<string>(
                name: "Status",
                table: "LeaveRecords",
                type: "nvarchar(450)",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(max)");

            migrationBuilder.AlterColumn<string>(
                name: "Status",
                table: "ExpenseClaims",
                type: "nvarchar(450)",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(max)");

            migrationBuilder.CreateTable(
                name: "ProfilePermissionSets",
                columns: table => new
                {
                    ProfileId = table.Column<int>(type: "int", nullable: false),
                    PermissionSetId = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ProfilePermissionSets", x => new { x.ProfileId, x.PermissionSetId });
                    table.ForeignKey(
                        name: "FK_ProfilePermissionSets_PermissionSets_PermissionSetId",
                        column: x => x.PermissionSetId,
                        principalTable: "PermissionSets",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_ProfilePermissionSets_Profiles_ProfileId",
                        column: x => x.ProfileId,
                        principalTable: "Profiles",
                        principalColumn: "ProfileId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Timesheets_ApprovalStatus",
                table: "Timesheets",
                column: "ApprovalStatus");

            migrationBuilder.CreateIndex(
                name: "IX_Timesheets_WeekStartDate",
                table: "Timesheets",
                column: "WeekStartDate");

            migrationBuilder.CreateIndex(
                name: "IX_LeaveRecords_Status",
                table: "LeaveRecords",
                column: "Status");

            migrationBuilder.CreateIndex(
                name: "IX_ExpenseClaims_Status",
                table: "ExpenseClaims",
                column: "Status");

            migrationBuilder.CreateIndex(
                name: "IX_ProfilePermissionSets_PermissionSetId",
                table: "ProfilePermissionSets",
                column: "PermissionSetId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ProfilePermissionSets");

            migrationBuilder.DropIndex(
                name: "IX_Timesheets_ApprovalStatus",
                table: "Timesheets");

            migrationBuilder.DropIndex(
                name: "IX_Timesheets_WeekStartDate",
                table: "Timesheets");

            migrationBuilder.DropIndex(
                name: "IX_LeaveRecords_Status",
                table: "LeaveRecords");

            migrationBuilder.DropIndex(
                name: "IX_ExpenseClaims_Status",
                table: "ExpenseClaims");

            migrationBuilder.AlterColumn<string>(
                name: "ApprovalStatus",
                table: "Timesheets",
                type: "nvarchar(max)",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(450)");

            migrationBuilder.AlterColumn<string>(
                name: "Status",
                table: "LeaveRecords",
                type: "nvarchar(max)",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(450)");

            migrationBuilder.AlterColumn<string>(
                name: "Status",
                table: "ExpenseClaims",
                type: "nvarchar(max)",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(450)");
        }
    }
}
