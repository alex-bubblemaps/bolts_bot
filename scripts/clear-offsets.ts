import "dotenv/config";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_KEY!
);

async function main() {
  const { error } = await supabase
    .from("stats_offsets")
    .delete()
    .neq("period", "");

  if (error) {
    console.error("Failed to clear offsets:", error);
    process.exit(1);
  }

  console.log("Offsets cleared successfully.");
}

main();
