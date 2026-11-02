using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class FixCascadePathsForProjectHeadLead : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Projects_Employees_ProjectHeadId",
                table: "Projects");

            migrationBuilder.AddForeignKey(
                name: "FK_Projects_Employees_ProjectHeadId",
                table: "Projects",
                column: "ProjectHeadId",
                principalTable: "Employees",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Projects_Employees_ProjectHeadId",
                table: "Projects");

            migrationBuilder.AddForeignKey(
                name: "FK_Projects_Employees_ProjectHeadId",
                table: "Projects",
                column: "ProjectHeadId",
                principalTable: "Employees",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }
    }
}
