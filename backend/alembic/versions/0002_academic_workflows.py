"""Add course enrollment, attendance, and assessment result tables.

Revision ID: 0002_academic
Revises: 0001_initial
"""

from alembic import op
import sqlalchemy as sa


revision = "0002_academic"
down_revision = "0001_initial"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "enrollments",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("student_id", sa.Integer(), sa.ForeignKey("students.id", ondelete="CASCADE"), nullable=False),
        sa.Column("course_id", sa.Integer(), sa.ForeignKey("courses.id", ondelete="CASCADE"), nullable=False),
        sa.Column("term", sa.String(length=40), nullable=False),
        sa.Column("status", sa.String(length=20), server_default="enrolled", nullable=False),
        sa.UniqueConstraint("student_id", "course_id", "term", name="uq_enrollment_student_course_term"),
    )
    op.create_index("ix_enrollments_id", "enrollments", ["id"])
    op.create_index("ix_enrollments_student_id", "enrollments", ["student_id"])
    op.create_index("ix_enrollments_course_id", "enrollments", ["course_id"])

    op.create_table(
        "attendance_records",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("enrollment_id", sa.Integer(), sa.ForeignKey("enrollments.id", ondelete="CASCADE"), nullable=False),
        sa.Column("session_date", sa.Date(), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.UniqueConstraint("enrollment_id", "session_date", name="uq_attendance_enrollment_date"),
    )
    op.create_index("ix_attendance_records_id", "attendance_records", ["id"])
    op.create_index("ix_attendance_records_enrollment_id", "attendance_records", ["enrollment_id"])

    op.create_table(
        "assessment_results",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("enrollment_id", sa.Integer(), sa.ForeignKey("enrollments.id", ondelete="CASCADE"), nullable=False),
        sa.Column("assessment_name", sa.String(length=100), nullable=False),
        sa.Column("score", sa.Float(), nullable=False),
        sa.Column("max_score", sa.Float(), nullable=False),
        sa.UniqueConstraint("enrollment_id", "assessment_name", name="uq_result_enrollment_assessment"),
    )
    op.create_index("ix_assessment_results_id", "assessment_results", ["id"])
    op.create_index("ix_assessment_results_enrollment_id", "assessment_results", ["enrollment_id"])


def downgrade() -> None:
    op.drop_index("ix_assessment_results_enrollment_id", table_name="assessment_results")
    op.drop_index("ix_assessment_results_id", table_name="assessment_results")
    op.drop_table("assessment_results")
    op.drop_index("ix_attendance_records_enrollment_id", table_name="attendance_records")
    op.drop_index("ix_attendance_records_id", table_name="attendance_records")
    op.drop_table("attendance_records")
    op.drop_index("ix_enrollments_course_id", table_name="enrollments")
    op.drop_index("ix_enrollments_student_id", table_name="enrollments")
    op.drop_index("ix_enrollments_id", table_name="enrollments")
    op.drop_table("enrollments")
