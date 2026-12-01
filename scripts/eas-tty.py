"""Runs an eas-cli command inside a pseudo-terminal (used by the "EAS build" workflow).

`eas credentials:configure-build` is interactive only: EAS refuses to create the iPhone
distribution certificate and provisioning profile with --non-interactive, and its
prompts need a terminal. With the App Store Connect key in EXPO_ASC_* it logs in to
Apple by itself. The only prompts answered here (Enter = yes, the default) are
"generate a new Apple Distribution Certificate / Provisioning Profile?" and "reuse the
existing certificate/profile?". Any other prompt
stops the run after IDLE_SECONDS of silence, printing it, instead of guessing.

Usage: python3 scripts/eas-tty.py npx eas-cli@27 credentials:configure-build ...
"""

import os
import pty
import re
import select
import signal
import sys
import time

IDLE_SECONDS = 90
SAFE_PROMPTS = re.compile(
    r"Generate a new Apple (Distribution Certificate|Provisioning Profile)\?"
    r"|Reuse this (distribution certificate|Push Key)\?|Would you like to reuse the original profile\?"
)
ANSI = re.compile(r"\x1b\[[0-9;?]*[A-Za-z]")


def main() -> int:
    pid, fd = pty.fork()
    if pid == 0:
        os.execvp(sys.argv[1], sys.argv[1:])
    recent = ""
    answered = 0
    last_output = time.time()
    while True:
        ready, _, _ = select.select([fd], [], [], 5)
        if ready:
            try:
                chunk = os.read(fd, 4096).decode("utf-8", "replace")
            except OSError:
                break
            if not chunk:
                break
            sys.stdout.write(chunk)
            sys.stdout.flush()
            recent = (recent + ANSI.sub("", chunk))[-2000:]
            last_output = time.time()
            if SAFE_PROMPTS.search(recent) and answered < 5:
                time.sleep(1)
                os.write(fd, b"\r")
                answered += 1
                recent = ""
        elif time.time() - last_output > IDLE_SECONDS:
            print(f"\n\nStopped: EAS is waiting for an answer this script does not give:\n{recent[-600:]}")
            os.kill(pid, signal.SIGTERM)
            os.waitpid(pid, 0)
            return 1
    _, status = os.waitpid(pid, 0)
    return os.waitstatus_to_exitcode(status)


if __name__ == "__main__":
    sys.exit(main())
