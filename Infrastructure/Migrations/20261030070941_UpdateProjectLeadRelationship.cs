using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class UpdateProjectLeadRelationship : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Projects_Employees_ProjectLeadId",
                table: "Projects");

            migrationBuilder.AddForeignKey(
                name: "FK_Projects_Employees_ProjectLeadId",
                table: "Projects",
                column: "ProjectLeadId",
                principalTable: "Employees",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Projects_Employees_ProjectLeadId",
                table: "Projects");

            migrationBuilder.AddForeignKey(
                name: "FK_Projects_Employees_ProjectLeadId",
                table: "Projects",
                column: "ProjectLeadId",
                principalTable: "Employees",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }
    }
}
