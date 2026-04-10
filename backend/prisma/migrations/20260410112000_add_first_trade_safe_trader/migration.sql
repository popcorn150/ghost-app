-- Add missing seller-side achievement keys
ALTER TYPE "AchievementKey" ADD VALUE IF NOT EXISTS 'FIRST_TRADE';
ALTER TYPE "AchievementKey" ADD VALUE IF NOT EXISTS 'SAFE_TRADER';

