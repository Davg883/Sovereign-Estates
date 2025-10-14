import os, json, argparse, logging, requests, csv
from tqdm import tqdm
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
def main():
    parser = argparse.ArgumentParser(description="Discover venues on the Isle of Wight using Google Places API.")
    parser.add_argument("--output", default="discovered_venues.csv", help="Output CSV file name.")
    args = parser.parse_args()
    api_key = os.getenv("GOOGLE_PLACES_API_KEY")
    if not api_key: raise ValueError("GOOGLE_PLACES_API_KEY environment variable not set.")
    search_queries = ["pubs on the Isle of Wight", "restaurants on the Isle of Wight", "hotels on the Isle of Wight", "tourist attractions on the Isle of Wight", "activity parks on the Isle of Wight", "beaches on the Isle of Wight", "museums on the Isle of Wight"]
    all_places = {}
    headers = {'Content-Type': 'application/json', 'X-Goog-Api-Key': api_key, 'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress'}
    url = 'https://places.googleapis.com/v1/places:searchText'
    for query in tqdm(search_queries, desc="Discovering venues"):
        body = {"textQuery": query, "maxResultCount": 20}
        try:
            response = requests.post(url, data=json.dumps(body), headers=headers, timeout=15)
            response.raise_for_status()
            results = response.json().get('places', [])
            for place in results:
                place_id = place.get('id')
                if place_id and place_id not in all_places:
                    all_places[place_id] = {"name": place.get('displayName', {}).get('text', 'N/A'), "address": place.get('formattedAddress', 'N/A'), "place_id": place_id}
        except requests.RequestException as e:
            logging.error(f"API request failed for query '{query}': {e}")
            continue
    with open(args.output, 'w', newline='', encoding='utf-8') as f:
        writer = csv.DictWriter(f, fieldnames=['name', 'address', 'place_id'])
        writer.writeheader()
        writer.writerows(all_places.values())
    logging.info(f"Discovery complete. Found {len(all_places)} unique venues. Saved to {args.output}")
if __name__ == "__main__":
    main()