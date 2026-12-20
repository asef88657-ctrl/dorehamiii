"""Create initial MVP tables.

Revision ID: 001
Revises:
"""
from alembic import op
import sqlalchemy as sa

revision = "001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    op.create_table("users", sa.Column("id", sa.Integer(), primary_key=True), sa.Column("telegram_id", sa.BigInteger(), nullable=False), sa.Column("username", sa.String(255)), sa.Column("first_name", sa.String(255)), sa.Column("last_name", sa.String(255)), sa.Column("preferred_language", sa.String(10), nullable=False), sa.Column("is_blocked", sa.Boolean(), nullable=False), sa.Column("created_at", sa.DateTime(timezone=True), nullable=False))
    op.create_index("ix_users_telegram_id", "users", ["telegram_id"], unique=True)
    op.create_table("courses", sa.Column("id", sa.Integer(), primary_key=True), sa.Column("video_id", sa.String(32), nullable=False), sa.Column("title", sa.String(500), nullable=False), sa.Column("channel", sa.String(255), nullable=False), sa.Column("language", sa.String(16), nullable=False), sa.Column("views", sa.BigInteger()), sa.Column("likes", sa.BigInteger()), sa.Column("duration", sa.String(64)), sa.Column("created_at", sa.DateTime(timezone=True), nullable=False))
    op.create_index("ix_courses_video_id", "courses", ["video_id"], unique=True)
    op.create_table("search_history", sa.Column("id", sa.Integer(), primary_key=True), sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False), sa.Column("query", sa.String(200), nullable=False), sa.Column("created_at", sa.DateTime(timezone=True), nullable=False))
    op.create_index("ix_search_history_user_id", "search_history", ["user_id"])
    op.create_index("ix_search_history_created_at", "search_history", ["created_at"])
    op.create_table("search_cache", sa.Column("key", sa.String(64), primary_key=True), sa.Column("payload", sa.Text(), nullable=False), sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False))
    op.create_index("ix_search_cache_expires_at", "search_cache", ["expires_at"])
    op.create_table("learning_plans", sa.Column("id", sa.Integer(), primary_key=True), sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False), sa.Column("course_id", sa.Integer(), sa.ForeignKey("courses.id"), nullable=False), sa.Column("delivery_time", sa.String(5), nullable=False), sa.Column("timezone", sa.String(80), nullable=False), sa.Column("active", sa.Boolean(), nullable=False), sa.Column("next_delivery_at", sa.DateTime(timezone=True), nullable=False))
    op.create_index("ix_learning_plans_user_id", "learning_plans", ["user_id"])
    op.create_table("deliveries", sa.Column("id", sa.Integer(), primary_key=True), sa.Column("plan_id", sa.Integer(), sa.ForeignKey("learning_plans.id", ondelete="CASCADE"), nullable=False), sa.Column("status", sa.String(20), nullable=False), sa.Column("message_id", sa.Integer()), sa.Column("created_at", sa.DateTime(timezone=True), nullable=False), sa.Column("completed_at", sa.DateTime(timezone=True)), sa.UniqueConstraint("plan_id", name="uq_delivery_plan"))


def downgrade():
    for table in ("deliveries", "learning_plans", "search_cache", "search_history", "courses", "users"):
        op.drop_table(table)
