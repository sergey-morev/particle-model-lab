"""Write src/data/pdg.js and src/data/hadrons.js from the official PDG database (pip install pdg==2026.0).

Nothing in the output is typed by hand: to change a number, change the PDG release and run this again.
"""
import json
import sqlite3
from pathlib import Path

import pdg

OUT = Path(__file__).resolve().parent.parent / "src" / "data" / "pdg.js"
HADRONS = OUT.with_name("hadrons.js")
HBAR_MEV_S = 6.582119569e-22  # exact h / (2 pi e), SI 2019
TO_GEV = {"eV": 1e-9, "keV": 1e-6, "MeV": 1e-3, "GeV": 1.0}
TO_S = {"s": 1.0, "yr": 365.25 * 86400}

# name: (PDG property id of the mass, of the lifetime, of the width)
PROPERTIES = {
    "e": ("S003M", "S003T", None), "mu": ("S004M", "S004T", None), "tau": ("S035M", "S035T", None),
    "nu": ("S066MAE", None, None), "gamma": ("S000M", None, None),
    "W": ("S043M", None, "S043W"), "Z": ("S044M", None, "S044W"), "H": ("S126M", None, "S126W"),
    "t": ("Q007TP", None, "Q007W"),
    "pi+": ("S008M", "S008T", None), "pi0": ("S009M", "S009T", None), "K+": ("S010M", "S010T", None),
    "K0": ("S011M", None, None), "eta": ("S014M", None, None), "D+": ("S031M", None, None),
    "phi": ("M004M", None, None), "J/psi": ("M070M", None, None), "psi(2S)": ("M071M", None, None),
    "Upsilon(1S)": ("M049M", None, None),
    "p": ("S016M", None, None), "n": ("S017M", None, None), "Delta": ("B033M", None, None),
    "D0": ("S032M", None, None), "B+": ("S041M", None, None), "B0": ("S042M", None, None),
}
RADII = {"p": "S016CR", "pi+": "S008CR"}  # charge radii
QUARK_CODES = {"d": 1, "u": 2, "s": 3, "c": 4, "b": 5}
BRANCHINGS = [
    "S004.1",
    "S035.2", "S035.1", "S035.12", "S035.16", "S035.201", "S035.203", "S035.258", "S035.262",
    "S043.1", "S043.2", "S043.5", "S043.8",
    "S044.1", "S044.2", "S044.8", "S044.9", "S044.7", "S044.21", "S044.22", "S044.17", "S044.6",
    "S126.4", "S126.1", "S126.2", "S126.5", "S126.3", "S126.6", "S126.8",
]

# Hadrons in their lowest state for the level Build a hadron: sign, word, PDG name, quarks (capital letter: antiquark), spin,
# mass, lifetime or width. Charge and spin are compared with the database; "?" there means not measured.
LOWEST = [
    ("π⁺", "pion", "pi+", "uD", "0", "S008M", "S008T"), ("π⁰", "neutral pion", "pi0", "uU dD", "0", "S009M", "S009T"),
    ("η", "eta", "eta", "uU dD sS", "0", "S014M", "S014W"), ("η′", "eta prime", "eta^'(958)0", "uU dD sS", "0", "M002M", "M002W"),
    ("ρ⁺", "rho", "rho(770)+", "uD", "1", "M009M5", "M009W5"), ("ρ⁰", "neutral rho", "rho(770)0", "uU dD", "1", "M009M0", "M009W0"),
    ("ω", "omega meson", "omega(782)0", "uU dD", "1", "M001M", "M001W"), ("φ", "phi", "phi(1020)0", "sS", "1", "M004M", "M004W"),
    ("K⁺", "kaon", "K+", "uS", "0", "S010M", "S010T"), ("K⁰", "neutral kaon", "K0", "dS", "0", "S011M", None),
    ("K*⁺", "excited kaon", "K^*(892)+", "uS", "1", "M018M1", "M018W1"), ("K*⁰", "excited neutral kaon", "K^*(892)0", "dS", "1", "M018M2", "M018W2"),
    ("D⁺", "D meson", "D+", "cD", "0", "S031M", "S031T"), ("D⁰", "neutral D meson", "D0", "cU", "0", "S032M", "S032T"),
    ("D*⁺", "excited D meson", "D^*(2010)+", "cD", "1", "M062M", "M062W"), ("D*⁰", "excited neutral D meson", "D^*(2007)0", "cU", "1", "M061M", None),
    ("Ds⁺", "strange D meson", "D_s()+", "cS", "0", "S034M", "S034T"), ("Ds*⁺", "excited strange D meson", "D_s^*()+", "cS", "1", "S074M", None),
    ("ηc", "eta c", "eta_c(1S)", "cC", "0", "M026M", "M026W"), ("J/ψ", "J/psi", "J/psi(1S)", "cC", "1", "M070M", "M070W"),
    ("B⁺", "B meson", "B+", "uB", "0", "S041M", "S041T"), ("B⁰", "neutral B meson", "B0", "dB", "0", "S042M", "S042T"),
    ("B*⁺", "excited B meson", "B^*+", "uB", "1", "S085M", None), ("B*⁰", "excited neutral B meson", "B^*0", "dB", "1", "S085M", None),
    ("Bs⁰", "strange B meson", "B_s()0", "sB", "0", "S086M", "S086T"), ("Bs*⁰", "excited strange B meson", "B_s^*0", "sB", "1", "S087M", None),
    ("Bc⁺", "charmed B meson", "B_c()+", "cB", "0", "S091M", "S091T"),
    ("ηb", "eta b", "eta_b(1S)", "bB", "0", "M171M", "M171W"), ("Υ", "upsilon", "Upsilon(1S)", "bB", "1", "M049M", "M049W"),
    ("p", "proton", "p", "uud", "1/2", "S016M", None), ("n", "neutron", "n", "udd", "1/2", "S017M", "S017T"),
    ("Λ", "lambda", "Lambda0", "uds", "1/2", "S018M", "S018T"), ("Σ⁰", "neutral sigma", "Sigma0", "uds", "1/2", "S021M", "S021T"),
    ("Σ⁺", "sigma plus", "Sigma+", "uus", "1/2", "S019M", "S019T"), ("Σ⁻", "sigma minus", "Sigma-", "dds", "1/2", "S020M", "S020T"),
    ("Ξ⁰", "neutral xi", "Xi0", "uss", "1/2", "S023M", "S023T"), ("Ξ⁻", "xi minus", "Xi-", "dss", "1/2", "S022M", "S022T"),
    ("Δ⁺⁺", "delta with charge 2", "Delta(1232)++", "uuu", "3/2", "B033M", None), ("Δ⁺", "delta plus", "Delta(1232)+", "uud", "3/2", "B033M", None),
    ("Δ⁰", "neutral delta", "Delta(1232)0", "udd", "3/2", "B033M", None), ("Δ⁻", "delta minus", "Delta(1232)-", "ddd", "3/2", "B033M", None),
    ("Σ*⁺", "excited sigma plus", "Sigma(1385)+", "uus", "3/2", "B043M+", "B043W+"), ("Σ*⁰", "excited neutral sigma", "Sigma(1385)0", "uds", "3/2", "B043M0", "B043W0"),
    ("Σ*⁻", "excited sigma minus", "Sigma(1385)-", "dds", "3/2", "B043M-", "B043W-"),
    ("Ξ*⁰", "excited neutral xi", "Xi(1530)0", "uss", "3/2", "B049M0", "B049W0"), ("Ξ*⁻", "excited xi minus", "Xi(1530)-", "dss", "3/2", "B049M-", "B049W-"),
    ("Ω⁻", "omega minus", "Omega-", "sss", "3/2", "S024M", "S024T"),
    ("Λc⁺", "charmed lambda", "Lambda_c()+", "udc", "1/2", "S033M", "S033T"), ("Σc⁺", "charmed sigma plus", "Sigma_c(2455)+", "udc", "1/2", "B104M+", "B104W+"),
    ("Σc⁺⁺", "charmed sigma with charge 2", "Sigma_c(2455)++", "uuc", "1/2", "B104M++", "B104W++"), ("Σc⁰", "neutral charmed sigma", "Sigma_c(2455)0", "ddc", "1/2", "B104M0", "B104W0"),
    ("Σc*⁺⁺", "excited charmed sigma with charge 2", "Sigma_c(2520)++", "uuc", "3/2", "B115M++", "B115W++"),
    ("Σc*⁺", "excited charmed sigma plus", "Sigma_c(2520)+", "udc", "3/2", "B115M+", "B115W+"), ("Σc*⁰", "excited neutral charmed sigma", "Sigma_c(2520)0", "ddc", "3/2", "B115M0", "B115W0"),
    ("Ξc⁺", "charmed xi plus", "Xi_c()+", "usc", "1/2", "S045M", "S045T"), ("Ξc⁰", "neutral charmed xi", "Xi_c()0", "dsc", "1/2", "S048M", "S048T"),
    ("Ξc′⁺", "charmed xi prime plus", "Xi_c^'()+", "usc", "1/2", "S058M", None), ("Ξc′⁰", "neutral charmed xi prime", "Xi_c^'()0", "dsc", "1/2", "S059M", None),
    ("Ξc*⁺", "excited charmed xi plus", "Xi_c(2645)+", "usc", "3/2", "B146M+", "B146W+"), ("Ξc*⁰", "excited neutral charmed xi", "Xi_c(2645)0", "dsc", "3/2", "B146M0", "B146W0"),
    ("Ωc⁰", "charmed omega", "Omega_c()0", "ssc", "1/2", "S047M", "S047T"), ("Ωc*⁰", "excited charmed omega", "Omega_c(2770)0", "ssc", "3/2", "S053M", None),
    ("Ξcc⁺⁺", "doubly charmed xi", "Xi_cc()++", "ucc", "1/2", "S068M", "S068T"),
    ("Λb⁰", "bottom lambda", "Lambda_b()0", "udb", "1/2", "S040M", "S040T"),
    ("Σb⁺", "bottom sigma plus", "Sigma_b()+", "uub", "1/2", "S026M+", "S026W+"), ("Σb⁻", "bottom sigma minus", "Sigma_b()-", "ddb", "1/2", "S026M-", "S026W-"),
    ("Σb*⁺", "excited bottom sigma plus", "Sigma_b^*()+", "uub", "3/2", "S062M+", "S062W+"), ("Σb*⁻", "excited bottom sigma minus", "Sigma_b^*()-", "ddb", "3/2", "S062M-", "S062W-"),
    ("Ξb⁰", "neutral bottom xi", "Xi_b()0", "usb", "1/2", "S070M0", "S070T0"), ("Ξb⁻", "bottom xi minus", "Xi_b()-", "dsb", "1/2", "S069M-", "S069T-"),
    ("Ξb′⁻", "bottom xi prime minus", "Xi_b^'(5935)-", "dsb", "1/2", "B169M", None),
    ("Ξb*⁰", "excited neutral bottom xi", "Xi_b(5945)0", "usb", "3/2", "B161M", "B161W"), ("Ξb*⁻", "excited bottom xi minus", "Xi_b(5955)-", "dsb", "3/2", "B170M", "B170W"),
    ("Ωb⁻", "bottom omega", "Omega_b()-", "ssb", "1/2", "S063M", "S063T"),
    ("Pcc̄(4312)⁺", "pentaquark", "P_c_cbar(4312)+", "uudcC", "?", "B185M", "B185W"),
]
THIRDS = {"u": 2, "c": 2, "d": -1, "s": -1, "b": -1}


def row(db, pdgid):
    found = db.execute(
        "select i.description, d.value, d.error_positive, d.error_negative, d.limit_type, d.unit_text, d.value_text "
        "from pdgid i join pdgdata d on d.pdgid_id = i.id where i.pdgid = ? order by d.sort", (pdgid,)).fetchone()
    if found and found[1] is None and found[6] == "~100E-2":  # the muon: PDG prints "about 100%"
        return (found[0], 1.0, 0.0, 0.0, None, "", found[6])
    if found is None or found[1] is None:
        raise SystemExit(f"no value in the PDG database for {pdgid}")
    return found


def quantity(db, pdgid, scale):
    description, value, plus, minus, limit, unit, text = row(db, pdgid)
    k = scale[unit]
    out = {"id": pdgid, "what": description, "value": value * k, "text": f"{text} {unit}"}
    if limit:
        out["limit"] = {"U": "below", "L": "above", "R": "range"}[limit]
    else:
        out["plus"], out["minus"] = plus * k, minus * k
    return out


def hadron(db, sign, word, pdg_name, quarks, spin, mass, life):
    known = db.execute("select charge, quantum_j from pdgparticle where name = ? and pdgid = ?", (pdg_name, mass[:4])).fetchone()
    if known is None:
        raise SystemExit(f"no {pdg_name} in the PDG database")
    for mix in quarks.split():
        if sum(THIRDS[q] if q.islower() else -THIRDS[q.lower()] for q in mix) != 3 * known[0]:
            raise SystemExit(f"{pdg_name}: the quarks {mix} do not give the charge {known[0]}")
    if known[1] not in (spin, "?"):
        raise SystemExit(f"{pdg_name}: spin {known[1]} in the database, not {spin}")
    out = {"sign": sign, "word": word, "quarks": quarks.split(), "spin": spin, "mass": quantity(db, mass, TO_GEV)}
    if known[1] == "?":
        out["spinUnknown"] = True
    if life:
        width = "W" in life
        found = quantity(db, life, TO_GEV if width else TO_S)
        if "limit" in found:
            raise SystemExit(f"{life} is a limit")
        out["life"] = {"id": life, "value": HBAR_MEV_S * 1e-3 / found["value"] if width else found["value"]}
    return out


def main():
    api = pdg.connect()
    db = sqlite3.connect(Path(pdg.__file__).with_name("pdg.sqlite"))
    particles = {}
    for name, (mass, life, width) in PROPERTIES.items():
        entry = {"mass": quantity(db, mass, TO_GEV)}
        if life:
            entry["life"] = quantity(db, life, TO_S)
        if width:
            entry["width"] = quantity(db, width, TO_GEV)
            entry["lifeFromWidth"] = HBAR_MEV_S * 1e-3 / entry["width"]["value"]
        if name in RADII:
            entry["radius"] = quantity(db, RADII[name], {"fm": 1.0})
        particles[name] = entry
    for name, code in QUARK_CODES.items():
        mass = api.get_particle_by_mcid(code).masses()
        particles[name] = {"mass": quantity(db, next(iter(mass)).pdgid.split("/")[0], TO_GEV)}
    branchings = {}
    for pdgid in BRANCHINGS:
        description, value, plus, minus, limit, _, _ = row(db, pdgid)
        if limit:
            raise SystemExit(f"{pdgid} is a limit")
        branchings[pdgid] = {"what": description, "value": value, "plus": plus, "minus": minus}
    data = {"edition": api.edition, "citation": "F. Takahashi et al. (Particle Data Group), Int. J. Mod. Phys. A 41, 2630011 (2026)",
            "licence": "CC BY 4.0", "particles": particles, "branchings": branchings}
    text = json.dumps(data, indent=1, ensure_ascii=False)
    OUT.write_text("// Generated by tools/build_particles.py from the PDG database. Do not edit by hand.\n"
                   "// Data: Particle Data Group, CC BY 4.0. Masses and widths in GeV, times in seconds, charge radii in fm.\n"
                   f"export const PDG = {text};\n", encoding="utf-8")
    lines = ",\n".join(" " + json.dumps(hadron(db, *known), ensure_ascii=False) for known in LOWEST)
    HADRONS.write_text("// Generated by tools/build_particles.py from the PDG database. Do not edit by hand.\n"
                       "// Data: Particle Data Group, CC BY 4.0. Masses in GeV, lifetimes in seconds. A capital letter is an antiquark.\n"
                       f"export const HADRONS = [\n{lines},\n];\n", encoding="utf-8")


if __name__ == "__main__":
    main()
