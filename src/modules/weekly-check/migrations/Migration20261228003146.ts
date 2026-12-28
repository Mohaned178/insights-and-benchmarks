import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261228003146 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "weekly_check" drop constraint if exists "weekly_check_week_start_unique";`);
    this.addSql(`create table if not exists "weekly_check" ("id" text not null, "week_start" text not null, "status" text check ("status" in ('finding', 'whole_store', 'none', 'not_enough_data')) not null, "section" jsonb null, "usual_count" real null, "week_count" integer null, "store_change_pct" real null, "usual_money" numeric null, "week_money" numeric null, "currency" text null, "history" jsonb not null, "sections" jsonb null, "engine_version" text not null, "raw_usual_money" jsonb null, "raw_week_money" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "weekly_check_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_weekly_check_week_start_unique" ON "weekly_check" ("week_start") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_weekly_check_deleted_at" ON "weekly_check" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "weekly_check" cascade;`);
  }

}
