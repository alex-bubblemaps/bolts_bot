import "dotenv/config";

function required(key: string): string {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required env var: ${key}`);
  }
  return value;
}

export const env = {
  heliusApiKey: required("HELIUS_API_KEY"),
  supabaseUrl: required("SUPABASE_URL"),
  supabaseKey: required("SUPABASE_KEY"),
  telegramBotToken: required("TELEGRAM_BOT_TOKEN"),
  telegramChatId: required("TELEGRAM_CHAT_ID"),
  watchedAddress: process.env.WATCHED_ADDRESS ?? "AyU2PH4cTZY4ePF5xpsHCukAon1o4rZZ48dpLQzBwcwC",
  minUsdAmount: Number(process.env.MIN_USD_AMOUNT ?? "50"),
} as const;
