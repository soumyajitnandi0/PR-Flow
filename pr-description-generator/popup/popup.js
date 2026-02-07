document.addEventListener('DOMContentLoaded', function () {
    const generateBtn = document.getElementById('generateBtn');
    const navSettings = document.getElementById('navSettings');
    const closeBtn = document.getElementById('closeBtn');

    // Status Elements
    const statusBar = document.getElementById('statusBar');
    const statusText = document.getElementById('statusText');

    // Check if we're on a supported page
    chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
        if (tabs.length === 0) return;
        const url = tabs[0].url;
        const isSupported = url && (
            url.includes('github.com') ||
            url.includes('gitlab.com') ||
            url.includes('bitbucket.org'));

        if (!isSupported) {
            if (statusBar && statusText) {
                statusBar.className = 'status-bar inactive';
                statusText.textContent = 'Inactive (Go to a PR page)';
            }
            if (generateBtn) {
                generateBtn.disabled = true;
                generateBtn.style.opacity = '0.5';
            }
        } else {
            // Supported page - Fetch Stats
            chrome.tabs.sendMessage(tabs[0].id, { action: 'getStats' }, function (response) {
                if (chrome.runtime.lastError) {
                    console.log('Content script not ready yet');
                    return;
                }

                if (response) {
                    const fileCount = document.getElementById('fileCount');
                    const commitCount = document.getElementById('commitCount');

                    if (fileCount) fileCount.textContent = response.files || '0';
                    if (commitCount) commitCount.textContent = response.commits || '0';
                }
            });
        }
    });

    if (generateBtn) {
        generateBtn.addEventListener('click', function () {
            chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
                if (tabs.length > 0) {
                    chrome.tabs.sendMessage(tabs[0].id, { action: 'generateDescription' });
                    window.close();
                }
            });
        });
    }

    // Navigation Logic
    if (navSettings) {
        navSettings.addEventListener('click', function () {
            chrome.runtime.openOptionsPage();
        });
    }

    if (closeBtn) {
        closeBtn.addEventListener('click', function () {
            window.close();
        });
    }
});
