// Background service worker for Chrome extension

// Handle installation
chrome.runtime.onInstalled.addListener(() => {
  console.log('PR Description Generator installed');

  // Set default settings
  chrome.storage.sync.get([
    'aiProvider',
    'tone',
    'includeSummary',
    'includeTesting',
    'model'
  ], function (result) {
    if (!result.aiProvider) {
      chrome.storage.sync.set({
        aiProvider: 'gemini',
        tone: 'professional',
        includeSummary: true,
        includeTesting: true,
        model: 'gemini-1.0-pro'
      });
    }
  });
});

// Listen for messages from content script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'generateDescription') {
    // Handle generation request
    handleGenerationRequest(request.data)
      .then(sendResponse)
      .catch(error => sendResponse({ error: error.message }));
    return true; // Will respond asynchronously
  }
});

async function handleGenerationRequest(data) {
  // This function can handle more complex background tasks if needed
  return { success: true };
}
