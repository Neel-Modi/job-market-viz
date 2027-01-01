import pandas as pd

files = [
    "data/raw/occupation.xlsx",
    "data/raw/public-skills-data.xlsx"
]

for file in files:
    print("\n" + "=" * 60)
    print("FILE:", file)

    workbook = pd.ExcelFile(file)

    print("Sheet names:", workbook.sheet_names)

    for sheet in workbook.sheet_names:
        df = pd.read_excel(
            file,
            sheet_name=sheet,
            header=None,
            nrows=10
        )

        print("\nSHEET:", sheet)
        print(df.to_string(index=False, header=False))