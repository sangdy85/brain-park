-- CreateTable
CREATE TABLE "game_saves" (
    "account_id" UUID NOT NULL,
    "revision" INTEGER NOT NULL,
    "data" JSONB NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "client_id" VARCHAR(64) NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "game_saves_pkey" PRIMARY KEY ("account_id")
);

-- CreateTable
CREATE TABLE "game_save_revisions" (
    "id" BIGSERIAL NOT NULL,
    "account_id" UUID NOT NULL,
    "revision" INTEGER NOT NULL,
    "data" JSONB NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "client_id" VARCHAR(64) NOT NULL,
    "reason" VARCHAR(16) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "game_save_revisions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "game_save_revisions_account_id_revision_key" ON "game_save_revisions"("account_id", "revision");

-- AddForeignKey
ALTER TABLE "game_saves" ADD CONSTRAINT "game_saves_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "game_save_revisions" ADD CONSTRAINT "game_save_revisions_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 수동 규칙
ALTER TABLE "game_saves" ADD CONSTRAINT "game_saves_revision_chk" CHECK ("revision" >= 1);
ALTER TABLE "game_saves" ADD CONSTRAINT "game_saves_size_chk" CHECK ("size_bytes" >= 0);
ALTER TABLE "game_save_revisions" ADD CONSTRAINT "game_save_revisions_reason_chk" CHECK ("reason" IN ('UPLOAD', 'RESTORE'));
