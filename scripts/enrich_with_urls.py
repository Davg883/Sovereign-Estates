# scripts/enrich_with_urls.py
import os, csv, json, argparse, logging, requests
from tqdm import tqdm
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
def main():
    parser = argparse.ArgumentParser(description="Enrich discovered venues with website URLs.")
    parser.add_argument("--input", default="discovered_venues.csv", help="Input CSV file from the discovery step.")
    parser.add_argument("--output", default="source_list.csv", help="Final output CSV file with URLs.")
    args = parser.parse_args()
    api_key = os.getenv("GOOGLE_PLACES_API_KEY")
    if not api_key: raise ValueError("GOOGLE_PLACES_API_KEY environment variable not set.")
    try:
        with open(args.input, 'r', newline='', encoding='utf-8') as infile, \
             open(args.output, 'w', newline='', encoding='utf-8') as outfile:
            reader = csv.DictReader(infile)
            writer = csv.DictWriter(outfile, fieldnames=['url', 'place_id_fallback'])
            writer.writeheader()
            for row in tqdm(list(reader), desc="Enriching with URLs"):
                place_id = row.get('place_id')
                if not place_id: continue
                headers = {'Content-Type': 'application/json', 'X-Goog-Api-Key': api_key, 'X-Goog-FieldMask': 'websiteUri'}
                url = f'https://places.googleapis.com/v1/places/{place_id}'
                try:
                    response = requests.get(url, headers=headers, timeout=10)
                    response.raise_for_status()
                    website_uri = response.json().get('websiteUri')
                    if website_uri: writer.writerow({'url': website_uri, 'place_id_fallback': place_id})
                except requests.RequestException as e:
                    logging.warning(f"Could not fetch URL for {row.get('name')} ({place_id}): {e}")
                    continue
    except FileNotFoundError:
        logging.error(f"Error: Input file '{args.input}' not found. Please run the discover_venues.py script first.")
        return
    logging.info(f"Enrichment complete. Final source list saved to {args.output}")
if __name__ == "__main__":
    main()