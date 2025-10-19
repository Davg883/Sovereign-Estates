// sovereign-backend/server.js (Simple Express Server)

// This file is the new "Next.js" replacement for your APIs.
const express = require('express');
const bodyParser = require('body-parser');
const dotenv = require('dotenv');

// Load environment variables for backend security
dotenv.config(); 

const app = express();
const port = process.env.PORT || 3001; // Run the backend on a separate port

app.use(bodyParser.json());

// --- CRITICAL: Register your API routes here ---
// NOTE: You will need to rewrite your 'api/' files to be Express-compatible handlers.
// For now, this demonstrates the separation.

// Example: app.post('/api/chat', require('./api/chat/route').handler);

app.listen(port, () => {
    console.log(`Sovereign Estates Backend running on port ${port}`);
    console.log(`Pinecone Index: ${process.env.PINECONE_INDEX_NAME}`);
});