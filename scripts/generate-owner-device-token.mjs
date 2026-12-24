import { createHash, randomBytes } from "node:crypto";

const token = randomBytes(32).toString("base64url");
const hash = createHash("sha256").update(token).digest("hex");

process.stdout.write([
  "Store this token securely. It is shown only once.",
  `OWNER_DEVICE_TOKEN=${token}`,
  `OWNER_DEVICE_TOKEN_HASH=${hash}`,
  "Set OWNER_DEVICE_TOKEN_HASH as a Cloudflare Worker secret.",
  "Enter OWNER_DEVICE_TOKEN in the owner dashboard when prompted.",
].join("\n") + "\n");
