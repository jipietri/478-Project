# The Rent Squeeze (CSE 478 final project)

A D3 v7 scrollytelling data story: *What do you need to earn to live where you work?*

## Run
Serve the folder over HTTP (d3.json can't load from file://):

    cd rent-squeeze
    python3 -m http.server 8000
    # open http://localhost:8000

Or open the repository folder in VS Code and click "Go Live" (Live Server). The repo-root `index.html` redirects to `rent-squeeze/index.html`, and all asset paths are relative, so it works whether Live Server is started at the repo root or inside `rent-squeeze/`.

## Chapters
1. Hook: Phoenix stat tiles and the 30% rule
2. Growth gap: slope chart of rent vs. renter-income growth, 2015 → 2024 (hover)
3. Geography: choropleth of rent-burdened share (year slider, hover, click to select a metro)
4. Trajectories: connected scatterplot with scroll steps (hover)
4b. Innovative view: each trajectory shrinks into a glyph that flies to its metro on the map (toggle; plays once on scroll; hover; click to select)
5. Real jobs: wages of four jobs vs. income needed in a chosen metro, plus a diverging affordability-gap chart across the 49 largest markets (metro picker, job chips, click a row to select)
6. Budget: EPI one-adult budget treemap, Phoenix vs. San Francisco (animated toggle)
7. Close: pick one of 20 well-known cities and a job, or type a salary, to get a personal answer

A selected metro is shared across the map, scatter, glyphs, jobs charts and closer. Linked data sources are at the bottom of the page.

## Files
- `index.html`, `style.css`, `main.js`: the page and all charts
- `data/metros.json`: joined ZORI + ACS by metro and year (216 metros)
- `data/burden_map.json`: ACS rent-burden share by CBSA and year (map)
- `data/cbsa.json`, `data/states.json`: Census 2024 boundaries, pre-projected (Albers USA) TopoJSON
- `data/wages.json`: BLS OEWS May 2024 annual median wages by CBSA for all occupations, elementary teachers (25-2021), registered nurses (29-1141), retail salespersons (41-2031) and software developers (15-1252); `null` = suppressed. Built from `data/raw/oews_m2024_medians.txt`, which was extracted from `MSA_M2024_dl.xlsx` in `oesm24ma.zip` (cross-industry rows). OEWS area codes match the 2024 CBSA codes for all 216 metros.
- `data/budget.json`: EPI Family Budget Calculator (March 2026 release, 2025 dollars), 1 adult and no children, Phoenix and San Francisco metro areas
- `vendor/`: d3 v7 and topojson-client
- `scripts/fetch_acs.py`, `scripts/preprocess.py`: ACS download and ZORI/ACS join (edit the paths `R`/`P` at the top of `preprocess.py` to rerun)

## Derived measures
- Income needed = 2024 ZORI × 12 ÷ 0.30
- Affordability gap = a job's median annual wage − income needed (diverging around 0)
