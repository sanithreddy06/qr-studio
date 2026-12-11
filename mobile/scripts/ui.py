"""Tiny UI driver for the emulator smoke test (no Appium needed).

usage: ui.py tap <regex>      tap the first on-screen node whose text/content-desc matches
       ui.py type <regex> <text>  tap a matching field, then type text
Scrolls down (up to 10 swipes) until the node is on screen. Exit 1 if not found.
"""
import re
import subprocess
import sys
import time
import xml.etree.ElementTree as ET


def adb(*args):
    return subprocess.run(["adb", "shell", *args], capture_output=True, text=True).stdout


def screen():
    out = adb("wm", "size")
    m = re.findall(r"(\d+)x(\d+)", out)
    w, h = m[-1]
    return int(w), int(h)


def nodes():
    adb("uiautomator", "dump", "/sdcard/ui.xml")
    xml = adb("cat", "/sdcard/ui.xml")
    xml = xml[xml.find("<?xml"):] if "<?xml" in xml else xml
    try:
        root = ET.fromstring(xml)
    except ET.ParseError:
        return []
    out = []
    for n in root.iter("node"):
        b = re.findall(r"\d+", n.get("bounds", ""))
        if len(b) != 4:
            continue
        x1, y1, x2, y2 = map(int, b)
        label = " ".join(filter(None, [n.get("text"), n.get("content-desc"), n.get("hint")]))
        out.append((label, n.get("class", ""), n.get("enabled") == "true", (x1, y1, x2, y2)))
    return out


def find(pattern, want_class=None):
    rx = re.compile(pattern, re.I)
    w, h = screen()
    for _ in range(11):
        for label, cls, enabled, (x1, y1, x2, y2) in nodes():
            if not rx.search(label or ""):
                continue
            if want_class and want_class not in cls:
                continue
            cx, cy = (x1 + x2) // 2, (y1 + y2) // 2
            if 0 < cy < h * 0.92 and x2 > x1 and y2 > y1 and enabled:
                return cx, cy
        adb("input", "swipe", str(w // 2), str(int(h * 0.75)), str(w // 2), str(int(h * 0.35)), "400")
        time.sleep(1.2)
    return None


def main():
    cmd, pattern = sys.argv[1], sys.argv[2]
    pos = find(pattern, "EditText" if cmd == "type" else None)
    if not pos:
        print(f"not found: {pattern}")
        sys.exit(1)
    adb("input", "tap", str(pos[0]), str(pos[1]))
    print(f"{cmd} {pattern!r} at {pos}")
    if cmd == "type":
        time.sleep(0.8)
        adb("input", "keyevent", "KEYCODE_MOVE_END")
        for _ in range(60):
            adb("input", "keyevent", "KEYCODE_DEL")
        adb("input", "text", sys.argv[3].replace(" ", "%s"))
        adb("input", "keyevent", "KEYCODE_BACK")  # hide the keyboard


if __name__ == "__main__":
    main()
