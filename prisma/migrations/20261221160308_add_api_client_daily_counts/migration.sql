-- CreateTable
CREATE TABLE "api_client_daily_counts" (
    "day" DATE NOT NULL,
    "client" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "calls" INTEGER NOT NULL,

    CONSTRAINT "api_client_daily_counts_pkey" PRIMARY KEY ("day","client","endpoint")
);
