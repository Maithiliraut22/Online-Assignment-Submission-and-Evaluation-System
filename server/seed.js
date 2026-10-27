// Creates (or resets) the two starting accounts:  npm run seed
//   Faculty  FAC1001  maithiliraut094@gmail.com   password Faculty@123
//   Student  STU2204  maithiliraut2204@gmail.com  password Student@123
require("dotenv").config();
const mongoose = require("mongoose");
const { ensureAccounts, ACCOUNTS } = require("./utils/ensureAccounts");

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  console.log("Database:", mongoose.connection.name);
  const report = await ensureAccounts({ reset: true });
  report.forEach((l) => console.log(l));
  console.log("\nLogin details:");
  ACCOUNTS.forEach((a) => console.log(`  ${a.name.padEnd(22)} ${a.email.padEnd(30)} ${a.username}  /  ${a.password}`));
  await mongoose.disconnect();
})().catch((e) => {
  console.error("Seed failed:", e.message);
  process.exit(1);
});
