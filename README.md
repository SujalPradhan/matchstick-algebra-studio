# Matchstick Algebra 3D Studio (Grade VII)

An interactive, Blender-powered 3D homework studio for **Grade VII Mathematics: Exploring Algebra through Matchstick Patterns**.

## Highlights
- **Blender 5.2 3D Assets** (`scripts/build_blender_assets.py` -> `public/models/`): Sculpted wooden matchsticks (`matchstick.glb`), magnetic brass/oak pegs (`peg_node.glb`), and an interactive sliding matchbox (`matchbox.glb`).
- **AI-Proof Learning Flow**:
  1. **3D Matchstick Lab**: Snap 3D matchsticks onto magnetic pegs for Figures 1–5.
  2. **Double-Count Trap Buster**: Click floating double-counted ghost sticks on shared edges in 3D.
  3. **+d Cluster Decomposition**: Color-code the starter anchor (`+c`) vs. repeating growth units (`+d`).
  4. **Rule & Proof Stage**: Fill the table, derive `M = d·n + c`, write a word rule, and prove `n = 6` and `n = 7`.
  5. **Invent & Challenge Studio**: Design an original pattern on a 3D lattice and send a `#challenge=...` link to classmates.
  6. **Printable A4 Homework Poster**: Print-ready A4 chart paper poster with an interactive 3D Fun Fact Matchbox and Craft Process Receipt.
- **Live Co-op Mode**: Real-time WebRTC (`PeerJS`) pair mode with live 3D partner cursors and study nudges—at **$0 server cost** on GitHub Pages.

## Local Development
```bash
npm install
npm run blender:assets   # Optional: regenerate .glb models via Blender CLI
npm run dev
```
