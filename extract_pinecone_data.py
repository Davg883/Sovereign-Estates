# extract_pinecone_data.py

import os
import json
from pinecone import Pinecone
from dotenv import load_dotenv

# --- CONFIGURATION ---
load_dotenv()
API_KEY = os.getenv("PINECONE_API_KEY")
INDEX_NAME = "sovereign-isle" # Target the primary data index
OUTPUT_FILE = "data/local_map_data.json" # File where the front-end will read the data

def extract_all_vectors(api_key: str, index_name: str, dimension: int = 384):
    """Fetches all vectors from the primary namespace in batches."""
    print(f"Starting extraction from index: {index_name}")
    try:
        # Initialize the synchronous client for simplicity
        pc = Pinecone(api_key=api_key)
        index = pc.Index(index_name)
        
        # Get index stats to know how many vectors to expect
        index_stats = index.describe_index_stats()
        total_vectors = index_stats.total_vector_count
        print(f"Total vectors found: {total_vectors}")
        
        # --- ITERATION AND BATCH FETCH ---
        # Note: Pinecone does not have a simple 'fetch all' command.
        # We must query with a dummy vector to get the IDs and then fetch the full records (up to a limit).
        
        # Strategy: Fetch the first N records using a general query.
        # For a small index like yours, a single query for Top K will suffice.
        
        dummy_vector = [0.0] * dimension
        query_result = index.query(
            vector=dummy_vector,
            top_k=total_vectors if total_vectors > 0 else 100, # Fetch all or max 100 if count is 0
            include_metadata=True
        )

        # We need the full vector details including the 'values' key if we were training, 
        # but for frontend display, we only need the metadata and ID.
        
        # The structure is usually [ { 'id': '...', 'metadata': {...} } ]
        all_records = []
        for match in query_result.matches:
            # Reconstruct a simple record for the frontend
            all_records.append(match.metadata) 
        
        return all_records

    except Exception as e:
        print(f"FATAL ERROR during extraction: {e}")
        return []

if __name__ == "__main__":
    if not os.path.exists('data'):
        os.makedirs('data')
        
    all_locations = extract_all_vectors(API_KEY, INDEX_NAME)
    
    if all_locations:
        # Save the result to the JSON file
        # We wrap the array in an object key 'locations' to match the final API structure
        with open(OUTPUT_FILE, 'w', encoding='utf-8') as f:
            json.dump({'locations': all_locations}, f, indent=2)
        print(f"\n[SUCCESS] Extracted {len(all_locations)} records and saved to {OUTPUT_FILE}")
    else:
        print("\n[WARNING] Could not extract any records.")