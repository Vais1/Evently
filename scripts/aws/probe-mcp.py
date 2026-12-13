"""Exercise the configured stdio proxy. Never log MCP payloads or credentials."""
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import threading

signed = "--signed" in sys.argv
if signed and not (Path(os.environ["LOCALAPPDATA"]) / "Evently/Aws/learner.xml").is_file():
    sys.exit("No saved Lab session. Run Connect locally first.")
proc = subprocess.Popen(
    ["pwsh", "-NoProfile", "-File", str(Path(__file__).with_name("Evently-Lab.ps1")),
     "-Mode", "Proxy" if signed else "Docs"],
    stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
    encoding="utf-8", errors="replace",
)
timer = threading.Timer(100, proc.kill)
timer.start()


def rpc(method, params, number=None):
    request = {"jsonrpc": "2.0", "method": method, "params": params}
    if number is not None:
        request["id"] = number
    proc.stdin.write(json.dumps(request) + "\n")
    proc.stdin.flush()
    if number is None:
        return
    for line in proc.stdout:
        message = json.loads(line)
        if message.get("id") != number:
            continue
        if "error" in message or message["result"].get("isError"):
            sys.exit(f"{method} failed. Check proxy connectivity and session permissions.")
        return message["result"]
    sys.exit(f"Proxy stopped during {method}. Check session, network and uvx.")


try:
    rpc("initialize", {"protocolVersion": "2025-06-18", "capabilities": {},
                       "clientInfo": {"name": "evently-check", "version": "1.0"}}, 1)
    rpc("notifications/initialized", {})
    tools = {}
    params = {}
    while True:
        page = rpc("tools/list", params, 2)
        for item in page["tools"]:
            if (item.get("annotations") or {}).get("readOnlyHint") is not True:
                sys.exit("Unexpected tool without a read-only annotation.")
            tools[item["name"]] = item["inputSchema"]
        if not page.get("nextCursor"):
            break
        params = {"cursor": page["nextCursor"]}
    print("Read-only tools:", ", ".join(sorted(tools)))
    if not tools:
        sys.exit("No tools advertised.")
    regions = next((name for name in tools if name.endswith("list_regions")), None)
    if regions:
        result = rpc("tools/call", {"name": regions, "arguments": {}}, 3)
        if "us-east-1" not in json.dumps(result):
            sys.exit("Region catalogue response not verified.")
        print("Region catalogue returned us-east-1. This does not verify Lab access.")
    if signed:
        call = next((name for name in tools if name.endswith("call_aws") or
                     name.endswith("call_aws_read_only")), None)
        if not call or "cli_command" not in tools[call].get("properties", {}):
            sys.exit("No supported account API tool exposed in read-only mode. Keep the restriction.")
        result = rpc("tools/call", {"name": call, "arguments": {
            "cli_command": "aws sts get-caller-identity --region us-east-1"}}, 4)
        match = re.search(r"arn:aws:sts::(\d{12}):assumed-role/", json.dumps(result))
        if not match or ("--account" in sys.argv and
                         sys.argv[sys.argv.index("--account") + 1] != match[1]):
            sys.exit("MCP STS response not verified.")
        print("MCP returned an STS assumed-role identity.")
except (OSError, ValueError, KeyError):
    sys.exit("Unexpected proxy response. No payload recorded.")
finally:
    timer.cancel()
    proc.stdin.close()
    try:
        proc.wait(timeout=6)
    except subprocess.TimeoutExpired:
        proc.kill()
