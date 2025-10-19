# pinecone_diagnostic.py (The FINAL, GUARANTEED Synchronous Fix)

import os
from pinecone import Pinecone
from dotenv import load_dotenv

# Load environment variables (CRITICAL)
load_dotenv() 

def run_diagnostic():
    # 1. Configuration Check (Now fully synchronous)
    API_KEY = os.getenv("PINECONE_API_KEY")
    INDEX_NAME = os.getenv("PINECONE_INDEX_NAME") or "sovereign-isle"
    EMBEDDING_DIMENSION = 384 # Hardcode our project's dimension

    if not API_KEY:
        print("ERROR: PINECONE_API_KEY is not set in your .env file.")
        return

    try:
        # --- CRITICAL FIX: Use the synchronous client directly ---
        pc = Pinecone(api_key=API_KEY)
        print(f"[DIAGNOSTIC] Attempting synchronous connection to index: {INDEX_NAME}")
        
        # 2. Describe Index to prove connection is working
        stats = pc.describe_index(name=INDEX_NAME) 
        print(f"[SUCCESS] Index Connection established. Status: {stats.status}")
        
        # 3. Data Check: Get the Index object for querying
        index = pc.Index(INDEX_NAME)
        index_stats = index.describe_index_stats()
        total_count = index_stats.total_vector_count
        print(f"Total Vectors in Index: {total_count}")
        
        # 4. Data Check: Query the index for content
        if total_count > 0:
            print("\n[DIAGNOSTIC] Index has data. Confirming queryability...")
            dummy_vector = [0.0] * EMBEDDING_DIMENSION 
            query_result = index.query(
                vector=dummy_vector,
                top_k=5,
                include_metadata=True
            )
            
            if query_result.matches:
                print("[SUCCESS] Data is QUERYABLE.")
                print("--- Sample Record ---")
                print(f"ID: {query_result.matches[0].id}")
                print(f"Title: {query_result.matches[0].metadata.get('entity_title')}")
                print("---------------------")
            else:
                print("[WARNING] Index is connected but returned 0 vectors for general query.")
        else:
            print("[WARNING] Index is empty. Need to run data ingestion script.")
            
    except Exception as e:
        print(f"[FATAL ERROR] Pinecone connection or query FAILED: {e}")

if __name__ == "__main__":
    run_diagnostic() # Run the function directly, no asyncio needed