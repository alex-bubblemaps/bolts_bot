import "dotenv/config";
import { Bot } from "grammy";
import { createClient } from "@supabase/supabase-js";

const bot = new Bot(process.env.TELEGRAM_BOT_TOKEN!);
const chatId = process.env.TELEGRAM_CHAT_ID!;
const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_KEY!
);

async function deleteOldMessages() {
  console.log("Deleting bot messages from Telegram...");
  let deleted = 0;

  for (let msgId = 1; msgId <= 100; msgId++) {
    try {
      await bot.api.deleteMessage(chatId, msgId);
      deleted++;
    } catch {
      // Message doesn't exist or can't be deleted — skip
    }
  }

  console.log(`Deleted ${deleted} message(s).`);
}

async function resetDatabase() {
  console.log("Clearing transactions...");
  const { error: txErr } = await supabase
    .from("transactions")
    .delete()
    .neq("signature", "");

  if (txErr) throw txErr;

  console.log("Resetting cursor...");
  const { error: curErr } = await supabase
    .from("cursor")
    .upsert({ id: 1, last_signature: null });

  if (curErr) throw curErr;

  console.log("Database reset complete.");
}

async function main() {
  await deleteOldMessages();
  await resetDatabase();
  console.log("\nNow run `npm start` to re-process all transactions with correct totals.");
}

main().catch((err) => {
  console.error("Error:", err);
  process.exit(1);
});
