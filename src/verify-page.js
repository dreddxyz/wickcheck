const receiptCatalog = JSON.parse(byId("receipts").textContent);
const references = byId("verify-reference");
for (const entry of receiptCatalog.entries) references.add(new Option(entry.label, entry.digest));
const fileInput = byId("verify-file");
const csvExamples = JSON.parse(byId("csv-examples").textContent);
let referenceBeforeExample = null;
let verificationRun = 0;
function useVerificationLink(params) {
  referenceBeforeExample = null;
  references.querySelector("[data-link]")?.remove();
  const expected = params.get("sha256");
  if (expected !== null && !receiptCatalog.entries.some(entry => entry.digest === expected)) {
    const valid = isSha256(expected);
    const option = new Option(valid ? "Original hash from this link" : "Invalid verification link", valid ? expected : "invalid");
    option.dataset.link = "true";
    references.add(option);
    references.value = option.value;
  } else references.value = expected ?? "";
  checkFile();
}

async function checkFile() {
  const run = ++verificationRun;
  const status = byId("verify-status");
  const details = byId("verify-details");
  const file = fileInput.files[0];
  const expected = references.value || null;
  details.hidden = true;
  status.removeAttribute("data-state");
  status.textContent = "";
  if (expected && !isSha256(expected)) {
    status.textContent = "Invalid verification link. Ask for the original link or choose a recorded report.";
    return;
  }
  if (!file) return;
  if (!file.size || file.size > 1024 * 1024) {
    status.textContent = file.size ? "File is too large. Choose a CSV of 1 MiB or less." : "This file is empty. Choose an evidence CSV.";
    return;
  }
  status.textContent = "Checking file…";
  try {
    const actual = await fileDigest(await file.arrayBuffer());
    const {state, entry} = await compareReport(actual, expected, receiptCatalog.entries, receiptCatalog.publisher);
    if (run !== verificationRun) return;
    const lines = [["File SHA-256", actual]];
    if (expected || entry) lines.push(["Reference SHA-256", expected ?? entry.digest]);
    if (entry) lines.push(["Anchor receipt (local LiteSVM snapshot)", entry.receipt]);
    byId("verify-values").replaceChildren(...lines.flatMap(([label, value]) => [el("dt",label), el("dd",value)]));
    details.hidden = false;
    status.dataset.state = state;
    if (state === "unknown") status.textContent = "No matching signed receipt. Choose the expected recorded report, or open the original export’s verification link.";
    else if (entry) status.textContent = (state === "match" ? "Exact match with the signed receipt" : "File differs from the signed receipt") + " · " + entry.label + ".";
    else status.textContent = state === "match" ? "Exact match with the hash in this link. Its source is the person who shared it." : "File differs from the original hash in this link.";
  } catch {
    if (run === verificationRun) status.textContent = "Verification unavailable. The file or receipt could not be verified. Try a current browser.";
  }
}
document.querySelectorAll("[data-csv-example]").forEach(button => button.addEventListener("click", () => {
  const kind = button.dataset.csvExample;
  const transfer = new DataTransfer();
  transfer.items.add(new File([csvExamples[kind]], "winston-" + kind + ".csv", {type:"text/csv"}));
  referenceBeforeExample ??= references.value;
  references.value = csvExamples.reference;
  fileInput.files = transfer.files;
  checkFile();
}));
fileInput.addEventListener("change", () => {
  if (referenceBeforeExample !== null) references.value = referenceBeforeExample;
  referenceBeforeExample = null;
  checkFile();
});
references.addEventListener("change", () => {
  referenceBeforeExample = null;
  checkFile();
});
function readReference() {
  useVerificationLink(new URLSearchParams(location.hash.slice(1)));
}
window.addEventListener("hashchange", readReference);
readReference();
