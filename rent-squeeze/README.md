# The Rent Squeeze (CSE 478 project prototype)

D3 v7 scrollytelling prototype covering chapters 1–4.

## Run
Serve the folder over HTTP (d3.json can't load from file://):

    python3 -m http.server 8000
    # open http://localhost:8000

## Files
- `index.html`, `css/style.css`, `js/main.js`: the page and all charts
- `data/metros.json`: joined ZORI + ACS by metro and year (216 metros)
- `data/burden_map.json`: ACS rent-burden share by CBSA and year (map)
- `data/cbsa.json`, `data/states.json`: Census 2024 boundaries, pre-projected (Albers USA) TopoJSON
- `vendor/`: d3 v7 and topojson-client
- `scripts/fetch_acs.py`: downloads ACS B25064/B25070/B25119 for 2015–2024 from the Census summary files
- `scripts/preprocess.py`: ZORI monthly→annual, ZORI↔CBSA name match, recoded CBSA bridge, JSON output

Paths inside the scripts point at the original working folder; edit `R`/`P` at the top of `preprocess.py` to rerun.
