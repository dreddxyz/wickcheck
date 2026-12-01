"""Create a signed, public snapshot of local Anchor receipts for the recorded replays."""
import argparse
import json
import subprocess

from demo import PROGRAM, ROOT, Keypair, LiteSVM, register


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--program", default=ROOT / "target/deploy/wickcheck_receipt.so")
    args = parser.parse_args()
    entries = json.loads(subprocess.check_output(["node", str(ROOT / "export-example.mjs"), "--catalog"]))
    svm = LiteSVM()
    svm.add_program_from_file(PROGRAM, args.program)
    issuer = Keypair()
    svm.airdrop(issuer.pubkey(), 1_000_000_000)
    for entry in entries:
        address, state = register(svm, issuer, bytes.fromhex(entry["digest"]))
        entry["receipt"] = str(address)
        message = "\n".join(["wickcheck:litesvm:v1", str(PROGRAM), entry["receipt"],
                             entry["label"], state.data[40:72].hex()])
        entry["signature"] = bytes(issuer.sign_message(message.encode())).hex()
    data = ROOT.parent / "data"
    (data / "receipt-publisher.hex").write_text(bytes(issuer.pubkey()).hex() + "\n", encoding="ascii")
    (data / "report-receipts.json").write_text(json.dumps(entries, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
