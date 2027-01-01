# The Changing Job Market

Interactive charts of the U.S. job market, comparing 831 occupations by pay, projected growth from 2025 to 2035, yearly openings and the skills they need. There is a D3 page with three linked views and a Tableau dashboard, both built from the same cleaned Bureau of Labor Statistics data.

## Course and team

Final project for DS 330 (data visualization) at Penn State, fall 2026, by a team of two. My teammate found the datasets, wrote the cleaning script and built the Tableau dashboard. I (Neel Modi) built the D3 page and the skills analysis behind it. We both worked on the report.

## Methods

- `scripts/clean_data.py` cleans the BLS projections and skills files with pandas and joins them on the occupation code.
- `scripts/d3_data.py` computes average skill scores for each job group, weighted by employment, and finds the five occupations with the closest skill scores to each one.
- The D3 page has a treemap of openings, a bubble chart of pay against growth, a skills heatmap and a details panel. Selecting an occupation in one view updates the others.
- The Tableau dashboard shows the same data by job group.

![D3 page](docs/figures/figure1.png)

## Results

- 591 of the 831 occupations are projected to grow and 232 to shrink.
- About 65% of yearly openings are in occupations that pay less than the national median wage of $50,980.
- Pay and projected growth are only weakly related (correlation 0.21).
- Critical and analytical thinking has the strongest relationship with pay (correlation 0.77 with the log of median wage).
- For 75% of occupations, at least one of the five closest matches by skill is in a different job group.

The growth numbers are projections, and all of the data is national.

## Repo layout

| Folder | Contents |
|---|---|
| `d3/` | The web page, a copy of D3 v6.7.0, and the small CSV files the page loads |
| `scripts/` | Data inspection, cleaning and preparation |
| `tableau/` | Two versions of the Tableau workbook |
| `docs/figures/` | Figures from the final report |

## Data

The raw and cleaned files aren't included. The CSV files in `d3/data` are derived from two public BLS sources:

- Employment Projections, 2025-35 (`occupation.xlsx`): https://www.bls.gov/emp/data/occupational-data.htm
- Skills data (`public-skills-data.xlsx`): https://www.bls.gov/emp/data/skills-data.htm

## How to run

The D3 page loads CSV files, so it needs a local server:

```bash
cd d3
python3 -m http.server 8000
```

Then open http://localhost:8000.

To rebuild the data, put the two BLS files in `data/raw/`, install `requirements.txt`, and run `python scripts/clean_data.py` and then `python scripts/d3_data.py` from the repo root.
