# DS 330 - Final Project
# The Changing Job Market
# takes the cleaned files from clean_data.py and makes the extra csv files the D3 page needs
# run it from the project folder, after clean_data.py:  python scripts/d3_data.py

import pandas as pd
import numpy as np

occ = pd.read_csv("data/cleaned/occupations_cleaned.csv")
skills = pd.read_csv("data/cleaned/skills_wide.csv")

# the names come out of the BLS spreadsheet with spaces in front of them
occ["occupation"] = occ["occupation"].str.strip()
occ["job_group"] = occ["job_group"].str.strip().str.replace(" occupations", "")
occ["group_code"] = occ["group_code"].str[:2]

# shorter column names for the javascript
occ = occ.rename(columns={
    "occupation_code": "code", "occupation": "title", "job_group": "group",
    "employment_2025": "emp_2025", "employment_2035": "emp_2035",
    "employment_change": "change_jobs", "growth_percent": "change_pct",
    "annual_openings": "openings", "median_salary": "median_wage"})
for col in ["emp_2025", "emp_2035", "change_jobs", "openings"]:
    occ[col] = occ[col].astype(int)

# education is ordered, so give it a rank that the charts can color and filter by
edu_order = ["No formal educational credential", "High school diploma or equivalent",
             "Some college, no degree", "Postsecondary nondegree award", "Associate's degree",
             "Bachelor's degree", "Master's degree", "Doctoral or professional degree"]
occ["edu_rank"] = occ["education"].apply(lambda e: edu_order.index(e) + 1)

skills = skills.rename(columns={"occupation_code": "code"})
skill_names = list(skills.columns[1:])
print(len(skill_names), "skills,", len(skills), "occupations with skills")
print(occ["code"].isin(skills["code"]).sum(), "of", len(occ), "occupations have skills")

# average skill score for each major group, weighted by how many people work in each job
merged = occ[["code", "group_code", "group", "emp_2025"]].merge(skills, on="code")
rows = []
for (gc, g), part in merged.groupby(["group_code", "group"]):
    row = {"group_code": gc, "group": g}
    for s in skill_names:
        row[s] = round(np.average(part[s], weights=part["emp_2025"]), 2)
    rows.append(row)
group_skills = pd.DataFrame(rows)

# for every occupation find the 5 with the closest skill scores
# distance = straight line distance between the two rows of 17 scores
codes = list(skills["code"])
vals = skills[skill_names].values
similar = []
for i in range(len(codes)):
    dist = np.sqrt(((vals - vals[i]) ** 2).sum(axis=1))
    # the occupation is distance 0 from itself, so push it to the end before sorting
    dist[i] = np.inf
    order = np.argsort(dist)
    for rank in range(1, 6):
        j = order[rank - 1]
        similar.append([codes[i], codes[j], rank, round(dist[j], 3)])
similar = pd.DataFrame(similar, columns=["code", "similar_code", "rank", "distance"])

occ = occ[["code", "title", "group_code", "group", "emp_2025", "emp_2035", "change_jobs",
           "change_pct", "openings", "median_wage", "education", "edu_rank"]]

occ.to_csv("d3/data/occupations.csv", index=False)
skills.to_csv("d3/data/skills.csv", index=False)
group_skills.to_csv("d3/data/group_skills.csv", index=False)
similar.to_csv("d3/data/similar_jobs.csv", index=False)
print(occ.head())
