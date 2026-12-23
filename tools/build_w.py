"""Counts for the W picture, from Wmunu.csv of CERN Open Data record 545 (8 MB, so it is not kept here).

Usage: python tools/build_w.py path/to/Wmunu.csv
Keeps muons with little else close by (iso below 15% of pt) and writes src/data/w.js.
"""
import csv
import math
import pathlib
import sys
import zlib

SUM = "0607d5ee"  # adler32 in the record
WIDTH, TOP = 2, 120  # GeV

raw = pathlib.Path(sys.argv[1]).read_bytes()
if f"{zlib.adler32(raw):08x}" != SUM:
    sys.exit("This is not the file CERN published.")
bins = [0] * (TOP // WIDTH)
events = kept = 0
for row in csv.DictReader(raw.decode().splitlines()):
    events += 1
    pt, missing = float(row["pt"]), float(row["MET"])
    if float(row["iso"]) >= 0.15 * pt:
        continue
    kept += 1
    mass = math.sqrt(2 * pt * missing * (1 - math.cos(float(row["phi"]) - float(row["phiMET"]))))
    if mass < TOP:
        bins[int(mass // WIDTH)] += 1
out = pathlib.Path(__file__).parent.parent / "src/data/w.js"
out.write_text(
    "// Made by tools/build_w.py from CERN Open Data record 545, Wmunu.csv (CC0). Do not edit by hand.\n"
    "// Transverse mass of a muon and the missing momentum, for muons with little else close by.\n"
    f"export const W_EVENTS = {{ events: {events}, kept: {kept}, range: [0, {TOP}], width: {WIDTH}, bins: {bins} }};\n"
)
