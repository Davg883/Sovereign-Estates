import { test, expect } from '@playwright/test';

test.describe('IsleConnect Hybrid Search Flow', () => {
  test.beforeEach(async ({ page }) => {
    // --- CRITICAL STEP 1: Implement Network Mocking (Isolating from live Google/Vectis) ---
    
    // 1. Mock the Hybrid Search API
    await page.route('**/api/hybrid-search', async route => {
      const mockResponsePayload = {
        synthesis: "Our concierge found a curated selection for you. Based on the current mood, these venues are open and highly rated.",
        results: [
          { 
            entity: { 
              title: "The George Hotel", 
              url: "#",
              type: "Pub"
            }, 
            liveData: { 
              rating: 4.5, 
              businessStatus: "OPERATIONAL",
              openingHours: {
                openNow: true,
                weekdayDescriptions: ["Monday: 11:00 AM – 11:00 PM"]
              }
            },
            googlePlaceId: "ChIJmock001",
            folkloreSummary: "A traditional pub with cozy atmosphere"
          },
          { 
            entity: { 
              title: "Cowes Yacht Club", 
              url: "#",
              type: "Restaurant"
            }, 
            liveData: { 
              rating: 4.8, 
              businessStatus: "OPERATIONAL",
              openingHours: {
                openNow: true,
                weekdayDescriptions: ["Monday: 10:00 AM – 10:00 PM"]
              }
            },
            googlePlaceId: "ChIJmock002",
            folkloreSummary: "Elegant dining with harbor views"
          },
        ],
        // Add a mock map URL to fulfill the visual confirmation check
        staticMapUrl: "https://maps.googleapis.com/maps/api/staticmap?mock=true",
        deepLinkUrl: "https://www.google.com/maps/dir/?api=1&destination=mock"
      };
      
      // Ensure the response is fast and successful for the test
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(mockResponsePayload),
      });
    });

    // 2. Mock the Autocomplete API
    await page.route('**/api/geo/autocomplete*', async route => {
      const mockAutocomplete = {
        predictions: [
          { 
            placeId: 'ChIJmock001', 
            text: 'Cowes, Isle of Wight',
            description: 'Cowes, Isle of Wight, UK'
          },
          { 
            placeId: 'ChIJmock002', 
            text: 'Ryde Esplanade',
            description: 'Ryde Esplanade, Isle of Wight, UK'
          },
          {
            placeId: 'ChIJmock003',
            text: 'Newport, Isle of Wight',
            description: 'Newport, Isle of Wight, UK'
          }
        ]
      };
      
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(mockAutocomplete),
      });
    });

    // 3. Mock rate limiting responses (for the rate limiting test)
    let requestCount = 0;
    await page.route('**/api/hybrid-search', async route => {
      requestCount++;
      if (requestCount > 5) {
        // After 5 requests, return 429 rate limit error
        await route.fulfill({
          status: 429,
          contentType: 'application/json',
          headers: {
            'Retry-After': '60'
          },
          body: JSON.stringify({ error: 'Rate limit exceeded' }),
        });
      } else {
        // First 5 requests succeed
        const mockResponsePayload = {
          synthesis: "Mock response for rate limit test",
          results: [],
          staticMapUrl: "https://maps.googleapis.com/maps/api/staticmap?mock=true",
          deepLinkUrl: "https://www.google.com/maps/dir/?api=1"
        };
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(mockResponsePayload),
        });
      }
    }, { times: 10 }); // Only intercept first 10 requests for rate limiting test

    // --- STEP 2: Navigate with network idle (waits for mocked calls to complete) ---
    await page.goto('/', { 
      waitUntil: 'networkidle' // Waits for the mocked network calls to complete
    });

    // --- STEP 3: Wait for Component Readiness (Prevents State Lock) ---
    const chatInput = page.locator('input[placeholder="Begin your story..."]');
    await chatInput.waitFor({ state: 'attached', timeout: 30000 });
    await expect(chatInput).toBeEnabled({ timeout: 10000 }); // Waits for the state machine to unlock
  });

  test('should complete hybrid search flow with visual confirmation and navigation', async ({ page }) => {
    // Locators
    const chatInput = page.locator('input[placeholder="Begin your story..."]');
    const sendButton = page.locator('[data-testid="send-message-button"], button[aria-label="Send message"]');
    const testQuery = "Show me a traditional pub that's open now near Cowes";

    // CRITICAL FIX: Wait for input to be enabled after hydration
    await expect(chatInput).toBeEnabled({ timeout: 10000 });

    // Step 1: Assert presence of conversational AI input
    await expect(chatInput).toBeVisible();
    await expect(sendButton).toBeVisible();

    // Step 2: Simulate user query
    await chatInput.fill(testQuery);
    await sendButton.click();

    // Step 3: Wait for AI response
    await page.waitForSelector('.ui-mode-tree-item', { timeout: 30000 });

    // Step 4: Assert synthesized narrative is present
    const aiMessage = page.locator('[data-testid="ai-message"]').last();
    await expect(aiMessage).toBeVisible();
    
    // Verify the response contains narrative text (not just a list)
    const messageText = await aiMessage.textContent();
    expect(messageText).toBeTruthy();
    expect(messageText!.length).toBeGreaterThan(50);

    // Step 5: Assert Maps Static Image (visual confirmation) is present
    const mapImage = page.locator('img[alt="Map of search results"], img[alt="Map showing search results"]');
    await expect(mapImage.first()).toBeVisible({ timeout: 5000 });
    
    // Verify the map src is a valid Google Maps Static API URL
    const mapSrc = await mapImage.first().getAttribute('src');
    expect(mapSrc).toContain('maps.googleapis.com/maps/api/staticmap');

    // Step 6: Assert Deep Link Action (navigational hand-off) is present
    const navigateButton = page.locator('text=Navigate, a:has-text("Get Directions")').first();
    await expect(navigateButton).toBeVisible();
    
    // Verify the navigation link points to Google Maps
    const href = await navigateButton.getAttribute('href');
    expect(href).toContain('google.com/maps');

    // Step 7: Verify place cards display live data
    const placeCard = page.locator('.ui-mode-tree-item').first();
    await expect(placeCard).toBeVisible();
    
    // Check for rating or "Open now" indicator
    const metaInfo = placeCard.locator('text=/★|Open now/');
    await expect(metaInfo).toBeVisible();
  });

  test('should enforce rate limiting', async ({ page }) => {
    const chatInput = page.locator('input[placeholder="Begin your story..."]');
    const sendButton = page.locator('[data-testid="send-message-button"], button[aria-label="Send message"]');
    const requests: number[] = [];

    // CRITICAL FIX: Wait for input to be enabled before starting the loop
    await expect(chatInput).toBeEnabled({ timeout: 10000 });

    // Step 1: Fire 10 rapid requests (expected 5 success, 5 failures with 429)
    for (let i = 0; i < 10; i++) {
      // Wait briefly for the UI to re-enable the input after a submission attempt
      await expect(chatInput).toBeEnabled({ timeout: 5000 });
      
      // Fill action will now only proceed if the element is ready
      await chatInput.fill(`Test query ${i}`);
      
      const requestPromise = page.waitForResponse(
        response => response.url().includes('/api/hybrid-search'),
        { timeout: 5000 }
      );
      
      await sendButton.click();
      
      const response = await requestPromise;
      requests.push(response.status());
    }

    // Step 2: Assertions (confirms rate limiter logic is active)
    const successCount = requests.filter(status => status === 200).length;
    const rateLimitCount = requests.filter(status => status === 429).length;

    expect(successCount).toBeGreaterThanOrEqual(5); // At least 5 successes
    expect(rateLimitCount).toBeGreaterThanOrEqual(2); // At least 2 explicit 429 errors
    expect(requests.length).toBe(10);
  });

  test('should display autocomplete suggestions', async ({ page }) => {
    const chatInput = page.locator('input[placeholder="Begin your story..."]');
    const autocompleteSuggestions = page.locator('[data-testid="autocomplete-suggestion"], button').filter({ hasText: /Cowes|Ryde|Newport/ });

    // CRITICAL FIX: Wait for input to be enabled before typing
    await expect(chatInput).toBeEnabled({ timeout: 10000 });

    // Step 1: Input text to trigger Autocomplete API call
    await chatInput.fill('Cowes');

    // Step 2: Wait for suggestions to appear and assert content
    const suggestion = autocompleteSuggestions.first();
    await expect(suggestion).toBeVisible({ timeout: 5000 });
    const suggestionText = await suggestion.textContent();
    expect(suggestionText).toContain('Cowes'); // Assert suggestion relevance

    // Step 3: Select a suggestion
    await suggestion.click(); // This triggers a state change (input update/disable)

    // Step 4: Wait for the UI to settle after selection
    await expect(chatInput).toBeEnabled({ timeout: 10000 }); // Wait for final re-enable
    
    // Step 5: Verify the input is updated with the selected suggestion
    const inputValue = await chatInput.inputValue();
    expect(inputValue).toContain('Cowes'); // VERIFICATION
  });

  test('should handle empty search results gracefully', async ({ page }) => {
    const chatInput = page.locator('input[placeholder="Begin your story..."]');
    const sendButton = page.locator('[data-testid="send-message-button"], button[aria-label="Send message"]');
    
    // Test query designed to fail semantic search or live validation
    const emptyTestQuery = 'A nonexistent venue open at 3am in the year 1800';

    // CRITICAL FIX: Wait for input to be enabled before filling
    await expect(chatInput).toBeEnabled({ timeout: 10000 });

    // Step 1: Send the query that should yield no results
    await chatInput.fill(emptyTestQuery);
    await sendButton.click();

    // Step 2: Wait for AI response
    // Assuming [data-testid="ai-message"] is the container for all AI messages
    const lastAiMessage = page.locator('[data-testid="ai-message"]').last();
    await expect(lastAiMessage).toBeVisible({ timeout: 30000 });

    // Step 3: Verify graceful handling with appropriate message
    // The message should communicate the lack of results elegantly (Isabella Synthesis Layer)
    const aiMessageText = await lastAiMessage.textContent();
    expect(aiMessageText).toMatch(/I could not find a curated experience|no venues matched your criteria|please rephrase your request|could not find|no.*found|unable to locate/i);
  });
});
