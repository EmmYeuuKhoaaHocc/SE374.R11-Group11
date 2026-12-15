using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace HospitalCore.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddHospitalAdminsAndPractitionerTitles : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "ma_chuc_danh",
                table: "users",
                type: "character varying(30)",
                maxLength: 30,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "pham_vi_hoat_dong",
                table: "users",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ten_chuc_danh",
                table: "users",
                type: "character varying(150)",
                maxLength: 150,
                nullable: true);

            migrationBuilder.CreateTable(
                name: "hospital_admins",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    ma_cskcb = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    cccd = table.Column<string>(type: "character varying(12)", maxLength: 12, nullable: false),
                    ma_cchn = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    full_name = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_hospital_admins", x => x.id);
                });

            migrationBuilder.InsertData(
                table: "hospital_admins",
                columns: new[] { "id", "cccd", "created_at", "full_name", "ma_cchn", "ma_cskcb" },
                values: new object[,]
                {
                    { new Guid("11111111-1111-1111-1111-111111110001"), "001200099999", new DateTimeOffset(new DateTime(2026, 11, 17, 0, 0, 0, 0, DateTimeKind.Unspecified), new TimeSpan(0, 0, 0, 0, 0)), "BS. TRẦN MINH TÂM", "004512/BYT-CCHN", "79024" },
                    { new Guid("11111111-1111-1111-1111-111111110002"), "001200088888", new DateTimeOffset(new DateTime(2026, 11, 17, 0, 0, 0, 0, DateTimeKind.Unspecified), new TimeSpan(0, 0, 0, 0, 0)), "BS. LE THI MAI", "008891/BYT-CCHN", "01001" },
                    { new Guid("11111111-1111-1111-1111-111111110003"), "001200055555", new DateTimeOffset(new DateTime(2026, 11, 17, 0, 0, 0, 0, DateTimeKind.Unspecified), new TimeSpan(0, 0, 0, 0, 0)), "BS. NGUYỄN VĂN ĐỨC", "003344/BYT-CCHN", "79011" },
                    { new Guid("11111111-1111-1111-1111-111111110004"), "001200044444", new DateTimeOffset(new DateTime(2026, 11, 17, 0, 0, 0, 0, DateTimeKind.Unspecified), new TimeSpan(0, 0, 0, 0, 0)), "BS. VŨ THỊ HƯƠNG", "007788/BYT-CCHN", "01015" },
                    { new Guid("11111111-1111-1111-1111-111111110005"), "001200048001", new DateTimeOffset(new DateTime(2026, 11, 17, 0, 0, 0, 0, DateTimeKind.Unspecified), new TimeSpan(0, 0, 0, 0, 0)), "BS. ĐẶNG QUỐC BẢO", "048001/BYT-CCHN", "48001" }
                });

            migrationBuilder.CreateIndex(
                name: "IX_hospital_admins_cccd",
                table: "hospital_admins",
                column: "cccd",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_hospital_admins_ma_cskcb",
                table: "hospital_admins",
                column: "ma_cskcb");

            migrationBuilder.CreateIndex(
                name: "IX_hospital_admins_ma_cskcb_cccd",
                table: "hospital_admins",
                columns: new[] { "ma_cskcb", "cccd" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "hospital_admins");

            migrationBuilder.DropColumn(
                name: "ma_chuc_danh",
                table: "users");

            migrationBuilder.DropColumn(
                name: "pham_vi_hoat_dong",
                table: "users");

            migrationBuilder.DropColumn(
                name: "ten_chuc_danh",
                table: "users");
        }
    }
}
