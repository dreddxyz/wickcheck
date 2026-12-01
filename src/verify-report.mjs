const receiptProgram = "5DA2SvWFpwfpUrtCsQRsgh5FJthLJKeUg4dmRW8WzBM2";
export const isSha256 = value => typeof value === "string" && /^[0-9a-f]{64}$/.test(value);

function hexBytes(hex, length) {
  if (typeof hex !== "string" || hex.length !== length * 2 || !/^[0-9a-f]+$/.test(hex)) {
    throw new Error("Invalid receipt encoding.");
  }
  return Uint8Array.from(hex.match(/../g), pair => parseInt(pair, 16));
}

export async function fileDigest(bytes) {
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function compareReport(actual, expected, receipts, publisher) {
  if (!isSha256(actual) || (expected !== null && !isSha256(expected))) throw new Error("Invalid SHA-256 reference.");
  const entry = receipts.find(receipt => receipt.digest === (expected ?? actual));
  if (!entry && !expected) return {state: "unknown"};
  if (entry) {
    const key = await crypto.subtle.importKey("raw", hexBytes(publisher, 32), "Ed25519", false, ["verify"]);
    const message = ["wickcheck:litesvm:v1", receiptProgram, entry.receipt, entry.label, entry.digest].join("\n");
    const valid = await crypto.subtle.verify("Ed25519", key, hexBytes(entry.signature, 64), new TextEncoder().encode(message));
    if (!valid) throw new Error("The published receipt signature could not be verified.");
  }
  return {state: actual === (expected ?? actual) ? "match" : "different", entry};
}
