import pandas as pd
from pathlib import Path

output = Path("data/cleaned")
output.mkdir(parents=True, exist_ok=True)

# Load occupational data
jobs = pd.read_excel(
    "data/raw/occupation.xlsx",
    sheet_name="Table 1.2",
    header=1
)

jobs.columns = jobs.columns.str.strip()

# Rename columns
jobs = jobs.rename(columns={
    "2025 National Employment Matrix title": "occupation",
    "2025 National Employment Matrix code": "occupation_code",
    "Occupation type": "occupation_type",
    "Employment, 2025": "employment_2025",
    "Employment, 2035": "employment_2035",
    "Employment change, numeric, 2025–35": "employment_change",
    "Employment change, percent, 2025–35": "growth_percent",
    "Occupational openings, 2025–35 annual average": "annual_openings",
    "Median annual wage, dollars, 2025": "median_salary",
    "Typical education needed for entry": "education",
    "Work experience in a related occupation": "experience",
    "Typical on-the-job training needed to attain competency in the occupation": "training"
})

# Keep individual occupations, not summary rows
jobs = jobs[jobs["occupation_type"] == "Line item"].copy()

jobs = jobs[[
    "occupation_code",
    "occupation",
    "employment_2025",
    "employment_2035",
    "employment_change",
    "growth_percent",
    "annual_openings",
    "median_salary",
    "education",
    "experience",
    "training"
]]

jobs["occupation_code"] = jobs["occupation_code"].astype(str).str.strip()

# Convert numeric columns
numeric_columns = [
    "employment_2025",
    "employment_2035",
    "employment_change",
    "growth_percent",
    "annual_openings",
    "median_salary"
]

for column in numeric_columns:
    jobs[column] = pd.to_numeric(
        jobs[column].astype(str)
        .str.replace(",", "", regex=False)
        .str.replace("$", "", regex=False),
        errors="coerce"
    )

# Convert employment and openings from thousands
# into actual numbers of jobs
for column in [
    "employment_2025",
    "employment_2035",
    "employment_change",
    "annual_openings"
]:
    jobs[column] = (jobs[column] * 1000).round()

# Remove duplicate records
jobs = jobs.drop_duplicates()

# Load occupational group names
groups = pd.read_excel(
    "data/raw/occupation.xlsx",
    sheet_name="Table 1.1",
    header=1
)

groups = groups.rename(columns={
    "2025 National Employment Matrix title": "job_group",
    "2025 National Employment Matrix code": "group_code"
})

groups = groups[["group_code", "job_group"]].dropna()
groups["group_code"] = groups["group_code"].astype(str).str.strip()

groups = groups[
    groups["group_code"].str.fullmatch(r"\d{2}-0000")
]

group_names = dict(zip(
    groups["group_code"],
    groups["job_group"]
))

jobs["group_code"] = (
    jobs["occupation_code"].str[:2] + "-0000"
)

jobs["job_group"] = jobs["group_code"].map(group_names)

# Classify projected growth
def growth_category(value):
    if pd.isna(value):
        return "Unknown"
    elif value < 0:
        return "Declining"
    elif value < 3.5:
        return "Slow growth"
    elif value < 10:
        return "Moderate growth"
    else:
        return "Fast growth"

jobs["growth_category"] = jobs["growth_percent"].apply(
    growth_category
)

# Load skills data
skills = pd.read_excel(
    "data/raw/public-skills-data.xlsx",
    sheet_name="EP Skills Data",
    header=1
)

skills.columns = skills.columns.str.strip()

skills = skills.rename(columns={
    "2025 National Employment Matrix title": "occupation",
    "2025 National Employment Matrix code": "occupation_code",
    "EP skill category": "skill",
    "EP skill score": "skill_score"
})

skills = skills[[
    "occupation_code",
    "occupation",
    "skill",
    "skill_score"
]]

skills = skills.dropna(
    subset=["occupation_code", "skill", "skill_score"]
)

skills["occupation_code"] = (
    skills["occupation_code"].astype(str).str.strip()
)

skills["skill_score"] = pd.to_numeric(
    skills["skill_score"],
    errors="coerce"
)

skills = skills.dropna(subset=["skill_score"])

# Remove repeated skill category scores
skills = skills.drop_duplicates()

# Check for conflicting scores
conflicts = skills.groupby(
    ["occupation_code", "skill"]
)["skill_score"].nunique()

if (conflicts > 1).any():
    raise ValueError("Conflicting skill scores found.")

skills = skills.drop_duplicates(
    subset=["occupation_code", "skill"]
)

# Check occupation codes before joining
if jobs["occupation_code"].duplicated().any():
    raise ValueError("Duplicate occupation codes found.")

# Combine job and skill information
combined = jobs.merge(
    skills.drop(columns=["occupation"]),
    on="occupation_code",
    how="inner",
    validate="one_to_many"
)

# Create a wide-format skills dataset
skills_wide = skills.pivot(
    index="occupation_code",
    columns="skill",
    values="skill_score"
).reset_index()

# Export cleaned datasets
jobs.to_csv(
    output / "occupations_cleaned.csv",
    index=False
)

skills.to_csv(
    output / "skills_cleaned.csv",
    index=False
)

combined.to_csv(
    output / "job_market_combined.csv",
    index=False
)

skills_wide.to_csv(
    output / "skills_wide.csv",
    index=False
)

# Display results
print("\nDATA CLEANING COMPLETE")
print("-" * 50)

print("Total occupations:", len(jobs))
print("Skill records:", len(skills))
print("Unique skills:", skills["skill"].nunique())
print("Combined records:", len(combined))
print("Matched occupations:", combined["occupation_code"].nunique())

print("\nMissing values:")
print(jobs.isna().sum())

print("\nTop 10 fastest-growing occupations:")
print(
    jobs.nlargest(10, "growth_percent")[
        ["occupation", "growth_percent", "median_salary"]
    ].to_string(index=False)
)

print("\nTop 10 occupations by annual openings:")
print(
    jobs.nlargest(10, "annual_openings")[
        ["occupation", "annual_openings"]
    ].to_string(index=False)
)

print("\nSalary and growth correlation:")
print(jobs["median_salary"].corr(jobs["growth_percent"]))

print("\nFiles saved successfully in data/cleaned")