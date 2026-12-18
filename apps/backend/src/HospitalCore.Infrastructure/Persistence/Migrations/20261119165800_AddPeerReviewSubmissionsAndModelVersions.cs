using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace HospitalCore.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddPeerReviewSubmissionsAndModelVersions : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "last_assigned_at",
                table: "users",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "title_tier",
                table: "users",
                type: "integer",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "model_versions",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    version = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    base_version = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    weights_s3_key = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    calibration_s3_key = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    manifest_s3_key = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    status = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    is_active = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    dice_wt = table.Column<double>(type: "double precision", nullable: true),
                    dice_tc = table.Column<double>(type: "double precision", nullable: true),
                    dice_et = table.Column<double>(type: "double precision", nullable: true),
                    dice_mean = table.Column<double>(type: "double precision", nullable: true),
                    coverage_wt = table.Column<double>(type: "double precision", nullable: true),
                    coverage_tc = table.Column<double>(type: "double precision", nullable: true),
                    coverage_et = table.Column<double>(type: "double precision", nullable: true),
                    calibration_json = table.Column<string>(type: "text", nullable: true),
                    wise_ft_lambda = table.Column<double>(type: "double precision", nullable: true),
                    new_cases_count = table.Column<int>(type: "integer", nullable: false),
                    replay_cases_count = table.Column<int>(type: "integer", nullable: false),
                    notes = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    error_message = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    activated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_model_versions", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "submitted_cases",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    case_id = table.Column<Guid>(type: "uuid", nullable: false),
                    submitter_id = table.Column<Guid>(type: "uuid", nullable: false),
                    hospital_id = table.Column<Guid>(type: "uuid", nullable: false),
                    seg_file_path = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    submitter_note = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    status = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    reviewer1_id = table.Column<Guid>(type: "uuid", nullable: true),
                    reviewer1_status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    reviewer1_note = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    reviewer1_reviewed_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    reviewer2_id = table.Column<Guid>(type: "uuid", nullable: true),
                    reviewer2_status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    reviewer2_note = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    reviewer2_reviewed_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    preprocess_status = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    npy_image_path = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    npy_seg_path = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    npy_meta_path = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    flair_fingerprint = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: true),
                    preprocess_error = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    trained_model_version_id = table.Column<Guid>(type: "uuid", nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_submitted_cases", x => x.id);
                    table.ForeignKey(
                        name: "FK_submitted_cases_brain_tumor_cases_case_id",
                        column: x => x.case_id,
                        principalTable: "brain_tumor_cases",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_submitted_cases_hospitals_hospital_id",
                        column: x => x.hospital_id,
                        principalTable: "hospitals",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_submitted_cases_model_versions_trained_model_version_id",
                        column: x => x.trained_model_version_id,
                        principalTable: "model_versions",
                        principalColumn: "id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_submitted_cases_users_reviewer1_id",
                        column: x => x.reviewer1_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_submitted_cases_users_reviewer2_id",
                        column: x => x.reviewer2_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_submitted_cases_users_submitter_id",
                        column: x => x.submitter_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_users_hospital_id_is_active_title_tier",
                table: "users",
                columns: new[] { "hospital_id", "is_active", "title_tier" });

            migrationBuilder.CreateIndex(
                name: "IX_model_versions_is_active",
                table: "model_versions",
                column: "is_active");

            migrationBuilder.CreateIndex(
                name: "IX_model_versions_version",
                table: "model_versions",
                column: "version",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_submitted_cases_case_id",
                table: "submitted_cases",
                column: "case_id");

            migrationBuilder.CreateIndex(
                name: "IX_submitted_cases_hospital_id",
                table: "submitted_cases",
                column: "hospital_id");

            migrationBuilder.CreateIndex(
                name: "IX_submitted_cases_reviewer1_id_reviewer1_status",
                table: "submitted_cases",
                columns: new[] { "reviewer1_id", "reviewer1_status" });

            migrationBuilder.CreateIndex(
                name: "IX_submitted_cases_reviewer2_id_reviewer2_status",
                table: "submitted_cases",
                columns: new[] { "reviewer2_id", "reviewer2_status" });

            migrationBuilder.CreateIndex(
                name: "IX_submitted_cases_status_preprocess_status_trained_model_vers~",
                table: "submitted_cases",
                columns: new[] { "status", "preprocess_status", "trained_model_version_id" });

            migrationBuilder.CreateIndex(
                name: "IX_submitted_cases_submitter_id",
                table: "submitted_cases",
                column: "submitter_id");

            migrationBuilder.CreateIndex(
                name: "IX_submitted_cases_trained_model_version_id",
                table: "submitted_cases",
                column: "trained_model_version_id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "submitted_cases");

            migrationBuilder.DropTable(
                name: "model_versions");

            migrationBuilder.DropIndex(
                name: "IX_users_hospital_id_is_active_title_tier",
                table: "users");

            migrationBuilder.DropColumn(
                name: "last_assigned_at",
                table: "users");

            migrationBuilder.DropColumn(
                name: "title_tier",
                table: "users");
        }
    }
}
