import argparse
from pathlib import Path

import pandas as pd


ENGAGEMENT_COLUMN_ALIASES = {
    "likes": "Likes",
    "comments": "Comments",
    "shares": "Shares",
}


def parse_args():
    parser = argparse.ArgumentParser(
        description="Analyze social media post engagement from a CSV file."
    )
    parser.add_argument(
        "input_csv",
        help="Path to the source CSV file.",
    )
    parser.add_argument(
        "--output",
        default="cleaned_social_media.csv",
        help="Path for the cleaned output CSV. Default: cleaned_social_media.csv",
    )
    return parser.parse_args()


def normalize_columns(df):
    rename_map = {}
    lower_to_actual = {column.lower(): column for column in df.columns}

    for lower_name, standard_name in ENGAGEMENT_COLUMN_ALIASES.items():
        if lower_name in lower_to_actual:
            rename_map[lower_to_actual[lower_name]] = standard_name

    if "upload_date" in lower_to_actual:
        rename_map[lower_to_actual["upload_date"]] = "Date"

    if "media_type" in lower_to_actual:
        rename_map[lower_to_actual["media_type"]] = "Post_Type"

    return df.rename(columns=rename_map)


def require_engagement_columns(df):
    required_columns = list(ENGAGEMENT_COLUMN_ALIASES.values())
    missing_columns = [column for column in required_columns if column not in df.columns]
    if missing_columns:
        raise ValueError(
            "Missing required column(s): "
            + ", ".join(missing_columns)
            + ". Expected columns are: "
            + ", ".join(required_columns)
        )


def main():
    args = parse_args()
    input_path = Path(args.input_csv)
    output_path = Path(args.output)

    if not input_path.exists():
        raise FileNotFoundError(f"Input file not found: {input_path}")

    df = pd.read_csv(input_path)
    df = normalize_columns(df)

    print("First 5 rows:")
    print(df.head())

    print("\nDataset Info:")
    df.info()

    df.dropna(inplace=True)

    if "Date" in df.columns:
        df["Date"] = pd.to_datetime(df["Date"], errors="coerce")
        df.dropna(subset=["Date"], inplace=True)
        df["Day"] = df["Date"].dt.day_name()
        df["Hour"] = df["Date"].dt.hour

    require_engagement_columns(df)
    df["Engagement"] = df["Likes"] + df["Comments"] + df["Shares"]

    if "Post_Type" in df.columns:
        post_type_engagement = df.groupby("Post_Type")["Engagement"].mean()
        print("\nAverage Engagement by Post Type:")
        print(post_type_engagement)

    if "Day" in df.columns:
        best_day = df.groupby("Day")["Engagement"].mean().sort_values(ascending=False)
        print("\nBest Days to Post:")
        print(best_day)

    if "Hour" in df.columns:
        best_hour = df.groupby("Hour")["Engagement"].mean().sort_values(ascending=False)
        print("\nBest Hours to Post:")
        print(best_hour)

    top_posts = df.sort_values(by="Engagement", ascending=False).head(5)
    print("\nTop 5 Posts:")
    columns_to_show = [
        column
        for column in ["Date", "Post_Type", "Likes", "Comments", "Shares", "Engagement"]
        if column in df.columns
    ]
    print(top_posts[columns_to_show])

    df.to_csv(output_path, index=False)
    print(f"\nAnalysis complete. Cleaned data saved to {output_path}")


if __name__ == "__main__":
    main()
