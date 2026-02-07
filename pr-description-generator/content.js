class PRDescriptionGenerator {
    constructor() {
        this.initialize();
    }

    async initialize() {
        // Wait for page to load
        await this.waitForPageLoad();

        // Check which platform we're on
        this.platform = this.detectPlatform();

        // Inject UI elements
        this.injectUI();

        // Listen for changes in diff
        this.observeChanges();

        // Listen for messages from popup
        chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
            if (request.action === 'generateDescription') {
                console.log('[PR Generator] Received generation request from popup');
                this.generateDescription();
            } else if (request.action === 'getStats') {
                const stats = this.getStats();
                sendResponse(stats);
            }
        });
    }

    getStats() {
        let files = '0';
        let commits = '0';

        // Helper to extract number from text (e.g., "12 files" -> "12")
        const extractNum = (str) => {
            if (!str) return '0';
            const match = str.match(/\d+/);
            return match ? match[0] : '0';
        };

        // --- FILES STRATEGIES ---

        // 1. Standard ID (New View)
        const fileCounter = document.getElementById('files_tab_counter');
        if (fileCounter) files = fileCounter.textContent;

        // 2. Data Attribute (Classic View)
        if (files === '0' || !fileCounter) {
            const filesTab = document.querySelector('[data-tab-item="files-tab"] .counter');
            if (filesTab) files = filesTab.textContent;
        }

        // 3. Text Content Search (Universal Fallback)
        if (files === '0') {
            const tabs = document.querySelectorAll('.tabnav-tab, .js-pjax-history-navigate, a');
            tabs.forEach(tab => {
                if (tab.textContent.includes('Files changed')) {
                    const count = tab.querySelector('.counter, .Counter, span[title*="files"]');
                    if (count) files = count.textContent;
                }
            });
        }

        // 4. Brute Force: Count visible file headers (If valid elements exist)
        if (files === '0') {
            const fileHeaders = document.querySelectorAll('.file-header');
            if (fileHeaders.length > 0) files = fileHeaders.length.toString();
        }

        // --- COMMITS STRATEGIES ---

        // 1. Standard ID
        const commitCounter = document.getElementById('commits_tab_counter');
        if (commitCounter) commits = commitCounter.textContent;

        // 2. Data Attribute
        if (commits === '0' || !commitCounter) {
            const commitsTab = document.querySelector('[data-tab-item="commits-tab"] .counter, [data-tab-item="commits-tab"] .Counter');
            if (commitsTab) commits = commitsTab.textContent;
        }

        // 3. Text Content Search
        if (commits === '0') {
            const tabs = document.querySelectorAll('.tabnav-tab, .js-pjax-history-navigate, a');
            tabs.forEach(tab => {
                const text = tab.textContent || '';
                if (text.includes('Commits')) {
                    const count = tab.querySelector('.counter, .Counter, span[title*="commits"]');
                    if (count) {
                        commits = count.textContent;
                    } else {
                        // Try extracting directly from text (e.g. "Commits 3")
                        const match = text.match(/Commits\s*(\d+)/i);
                        if (match) commits = match[1];
                    }
                }
            });
        }

        // 4. Brute Force: Count commit items (Only works if on Commits tab)
        if (commits === '0') {
            const commitItems = document.querySelectorAll('.TimelineItem-badge .octicon-git-commit');
            const listItems = document.querySelectorAll('.js-commits-list-item');
            if (listItems.length > 0) commits = listItems.length.toString();
            else if (commitItems.length > 0) commits = commitItems.length.toString();
        }

        console.log('[PR Generator] Stats fetched:', { files: extractNum(files), commits: extractNum(commits) });

        return {
            files: extractNum(files),
            commits: extractNum(commits)
        };
    }

    detectPlatform() {
        const url = window.location.href;
        if (url.includes('github.com')) return 'github';
        if (url.includes('gitlab.com')) return 'gitlab';
        if (url.includes('bitbucket.org')) return 'bitbucket';
        return 'unknown';
    }

    async waitForPageLoad() {
        return new Promise(resolve => {
            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', resolve);
            } else {
                resolve();
            }
        });
    }

    injectUI() {
        // Check if button already exists
        if (document.getElementById('generate-pr-description')) return;

        // Inject Styles
        if (!document.getElementById('pr-description-generator-styles')) {
            const style = document.createElement('style');
            style.id = 'pr-description-generator-styles';
            style.textContent = `
                .pr-gen-btn {
                    /* Premium Green Gradient Theme */
                    background: linear-gradient(180deg, #2da44e 0%, #2c974b 100%);
                    color: #ffffff;
                    border: 1px solid rgba(27,31,36,0.15);
                    
                    /* Typography & Layout */
                    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif;
                    font-size: 12px;
                    font-weight: 600;
                    line-height: 20px;
                    
                    /* Box Model */
                    padding: 3px 10px;
                    border-radius: 6px;
                    margin-left: 8px !important;
                    margin-right: 0px;
                    
                    /* Positioning & Display */
                    display: inline-flex !important;
                    align-items: center;
                    align-self: center !important;
                    vertical-align: middle !important;
                    height: 28px;
                    white-space: nowrap;
                    cursor: pointer;
                    transition: all 0.2s cubic-bezier(0.3, 0, 0.5, 1);
                    box-shadow: 0 1px 0 rgba(27,31,36,0.1);
                    gap: 6px;
                    
                    /* Visual positioning */
                    position: relative;
                    top: 0px;
                }
                
                /* Dark Mode Support */
                @media (prefers-color-scheme: dark) {
                    .pr-gen-btn {
                         background: linear-gradient(180deg, #238636 0%, #2ea043 100%);
                         border-color: rgba(240,246,252,0.1);
                         color: #ffffff;
                         box-shadow: 0 0 transparent;
                    }
                }

                .pr-gen-btn:hover {
                    background: linear-gradient(180deg, #32b557 0%, #2ea043 100%);
                    box-shadow: 0 1px 3px rgba(0,0,0,0.15);
                    text-decoration: none !important;
                    border-color: rgba(27,31,36,0.15);
                }
                
                .pr-gen-btn:active {
                    background: #2a9147; /* Solid color for active press feels more responsive */
                    box-shadow: inset 0 2px 4px rgba(0,0,0,0.1);
                    transform: translateY(0px); /* Remove movement if it feels jumpy, or keep subtle */
                    border-color: rgba(27,31,36,0.15);
                }

                .pr-gen-btn svg {
                    opacity: 0.8;
                }
                
                .pr-gen-btn[disabled] {
                    opacity: 0.6;
                    cursor: not-allowed;
                }
            `;
            document.head.appendChild(style);
        }

        // Create generate button
        const button = document.createElement('button');
        button.id = 'generate-pr-description';
        button.className = 'pr-gen-btn';
        button.type = 'button'; // Prevent form submission
        button.innerHTML = `
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/>
      </svg>
      Generate
    `;

        // Add click handler
        button.addEventListener('click', (e) => {
            e.preventDefault();
            this.generateDescription();
        });

        this.insertButton(button);
    }

    insertButton(button) {
        let inserted = false;

        switch (this.platform) {
            case 'github':
                // Priority 1: Toolbar of the PR body textarea
                const toolbar = document.querySelector('markdown-toolbar');
                if (toolbar) {
                    toolbar.appendChild(button);
                    inserted = true;
                }

                // Priority 2: Header actions
                if (!inserted) {
                    const header = document.querySelector('.gh-header-actions');
                    if (header) {
                        header.prepend(button);
                        inserted = true;
                    }
                }

                // Priority 3: Compare page header
                if (!inserted) {
                    const compareTitle = document.querySelector('.Subhead-heading') || document.querySelector('.gh-header-title');
                    if (compareTitle && compareTitle.parentElement) {
                        compareTitle.parentElement.appendChild(button);
                        inserted = true;
                    }
                }
                break;

            case 'gitlab':
                const glHeader = document.querySelector('.detail-page-header-actions');
                if (glHeader) {
                    glHeader.prepend(button);
                    inserted = true;
                }
                break;
        }

        if (inserted) {
            console.log('[PR Generator] Button injected successfully');
        } else {
            console.log('[PR Generator] Could not find a place to inject button');
        }
    }

    extractDiffContent() {
        let diffContent = '';
        console.log('[PR Generator] Extracting diff content...');

        switch (this.platform) {
            case 'github':
                // Strategy 1: Specific changed lines (Additions & Deletions only)
                // This filters out unchanged context lines to reduce noise and token usage.
                const changedLines = document.querySelectorAll('.blob-code-addition, .blob-code-deletion');

                if (changedLines.length > 0) {
                    changedLines.forEach(line => {
                        const isAddition = line.classList.contains('blob-code-addition');
                        const prefix = isAddition ? '+ ' : '- ';
                        // Get text content. innerText usually gives the code code content safely.
                        // We trim the end to remove potential trailing newlines but keep indentation.
                        diffContent += prefix + line.innerText.trimEnd() + '\n';
                    });
                }

                // Strategy 2: Fallback to previous methods if no specific changed lines found
                // (e.g. if GitHub changes class names or on a view that doesn't use these classes)
                if (!diffContent) {
                    console.log('[PR Generator] No specific changed lines found. Trying standard diff elements.');

                    let diffElements = document.querySelectorAll('.js-file-content');
                    if (diffElements.length === 0) diffElements = document.querySelectorAll('.diff-table');
                    if (diffElements.length === 0) diffElements = document.querySelectorAll('.markdown-body');

                    if (diffElements.length > 0) {
                        diffElements.forEach(el => {
                            diffContent += el.textContent + '\n';
                        });
                    }
                }
                break;

            case 'gitlab':
                const diffRows = document.querySelectorAll('.diff-content');
                diffRows.forEach(row => {
                    diffContent += row.textContent + '\n';
                });
                break;

            case 'bitbucket':
                const diffSections = document.querySelectorAll('.diff-content');
                diffSections.forEach(section => {
                    diffContent += section.textContent + '\n';
                });
                break;
        }

        const cleaned = this.cleanDiffContent(diffContent);
        console.log(`[PR Generator] Extracted ${cleaned.length} chars of diff content.`);
        return cleaned;
    }

    cleanDiffContent(content) {
        return content
            .replace(/\s+/g, ' ')
            .replace(/\\n/g, '\n')
            .trim()
            .substring(0, 30000); // 30k chars limit
    }

    async generateDescription() {
        const button = document.getElementById('generate-pr-description');
        const originalText = button.innerHTML;

        try {
            console.log('[PR Generator] Starting generation process...');

            // Show loading state
            button.innerHTML = `
        <svg class="spinner" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="12" cy="12" r="10" stroke-opacity="0.3"/>
          <path d="M12 2a10 10 0 0 1 10 10"/>
        </svg>
        Generating...
      `;
            button.disabled = true;

            // Extract diff
            let diffContent = this.extractDiffContent();

            if (!diffContent || diffContent.length < 50) {
                console.log('[PR Generator] Diff content empty or too short. Waiting for dynamic load...');
                // Try waiting a bit longer
                await new Promise(r => setTimeout(r, 2000));
                diffContent = this.extractDiffContent();

                if (!diffContent || diffContent.length < 50) {
                    throw new Error('Could not find enough code changes. Please ensure you are on the "Files changed" tab or wait for the diff to load.');
                }
            }

            // Get user settings
            const settings = await this.getSettings();
            console.log('[PR Generator] Settings loaded:', { provider: settings.aiProvider, model: settings.model });

            // Generate description
            const description = await this.callAI(diffContent, settings);
            console.log('[PR Generator] Description generated successfully.');

            // Insert description into PR description field
            this.insertDescription(description);

        } catch (error) {
            console.error('[PR Generator] Error:', error);
            if (error.message.includes('Extension context invalidated')) {
                this.showError('Extension updated. Please REFRESH this page to use.');
            } else if (error.message.includes('not found') || error.message.includes('404')) {
                this.showError('Model not found. Please go to Settings > Change Model to "Gemini 1.0 Pro".');
            } else {
                this.showError(error.message);
            }
        } finally {
            // Reset button
            button.innerHTML = originalText;
            button.disabled = false;
        }
    }

    async getSettings() {
        return new Promise((resolve) => {
            chrome.storage.sync.get([
                'aiProvider',
                'apiKey',
                'model',
                'tone',
                'includeSummary',
                'includeTesting',
                'customPrompt'
            ], (result) => {
                resolve({
                    aiProvider: result.aiProvider || 'gemini',
                    apiKey: result.apiKey || '',
                    model: result.model || 'gemini-1.5-flash',
                    tone: result.tone || 'professional',
                    includeSummary: result.includeSummary !== false,
                    includeTesting: result.includeTesting !== false,
                    customPrompt: result.customPrompt || ''
                });
            });
        });
    }

    async callAI(diffContent, settings) {
        // If no API key is set, use a local template
        if (!settings.apiKey) {
            return this.generateTemplateDescription(diffContent);
        }

        const prompt = this.constructPrompt(diffContent, settings);

        if (settings.aiProvider === 'gemini') {
            return this.callGemini(prompt, settings);
        } else {
            return this.callOpenAI(prompt, settings);
        }
    }

    async callGemini(prompt, settings) {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${settings.model}:generateContent?key=${settings.apiKey}`;

        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                contents: [{
                    parts: [{
                        text: prompt
                    }]
                }]
            })
        });

        if (!response.ok) {
            const err = await response.json();
            throw new Error(`Gemini API error: ${err.error?.message || response.statusText}`);
        }

        const data = await response.json();

        if (data.candidates && data.candidates.length > 0 && data.candidates[0].content) {
            return data.candidates[0].content.parts[0].text;
        } else {
            throw new Error('Gemini returned no content');
        }
    }

    async callOpenAI(prompt, settings) {
        // Call AI API
        const response = await fetch('https://api.openai.com/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${settings.apiKey}`
            },
            body: JSON.stringify({
                model: settings.model,
                messages: [
                    {
                        role: 'system',
                        content: 'You are a senior software engineer creating pull request descriptions.'
                    },
                    {
                        role: 'user',
                        content: prompt
                    }
                ],
                temperature: 0.7,
                max_tokens: 1000
            })
        });

        if (!response.ok) {
            throw new Error(`API error: ${response.status}`);
        }

        const data = await response.json();
        return data.choices[0].message.content;
    }

    constructPrompt(diffContent, settings) {
        let prompt = `You are an expert Senior Software Engineer. Your task is to generate a comprehensive and professional Pull Request description based on the provided code changes.

Review the following code diff carefully:
\`\`\`
${diffContent}
\`\`\`

Generate a PR description using the following strict Markdown structure:

## 📝 Summary
[Provide a clear, high-level summary of what this PR accomplishes. Focus on the "what" and "why".]

## 🛠️ Technical Changes
[List the specific technical changes made. Group them logically if possible. Use bullet points.]

`;

        if (settings.includeTesting) {
            prompt += `
## 🧪 Testing Instructions
[Provide step-by-step instructions on how to verify these changes.]
`;
        }

        prompt += `
## ✅ Checklist
- [ ] Code follows project standards
- [ ] Tests have been added/updated
`;

        prompt += `
Style Guidelines:
- Tone: Professional, Corporate, and Technical.
- Writing Style: Use active voice. Be concise. Avoid fluff or conversational language.
- Formatting: Use standard Markdown.
- Do NOT include the \`\`\`markdown code fence wrapper. Just output the raw Markdown.
`;

        if (settings.customPrompt) {
            prompt += `
Additional User Instructions (Follow strictly):
${settings.customPrompt}
`;
        }

        return prompt;
    }

    generateTemplateDescription(diffContent) {
        // Simple template-based generation
        const lines = diffContent.split('\n');
        const fileCount = new Set(lines.filter(l => l.startsWith('+++') || l.startsWith('---')).map(l => l.split(' ')[1])).size || 1;

        return `## Summary
This PR includes approximately ${fileCount} files changed.

## Changes Made
- [Pending auto-generation with API Key]

## Testing
- [ ] Tested locally
- [ ] All tests pass

## Notes
Please set up your Gemini API key in extension settings for AI-generated descriptions.`;
    }

    insertDescription(description) {
        let textarea;
        let found = false;

        // GitHub
        textarea = document.getElementById('pull_request_body');
        if (textarea) found = true;

        // GitHub New PR
        if (!found) {
            textarea = document.querySelector('[name="pull_request[body]"]');
            if (textarea) found = true;
        }

        // GitLab
        if (!found) {
            textarea = document.getElementById('merge_request_description');
            if (textarea) found = true;
        }

        // Bitbucket
        if (!found) {
            textarea = document.querySelector('[name="description"]');
            if (textarea) found = true;
        }

        if (found && textarea) {
            textarea.value = description;
            textarea.dispatchEvent(new Event('input', { bubbles: true }));
            textarea.dispatchEvent(new Event('change', { bubbles: true }));
            this.showSuccess('Description generated successfully!');
        } else {
            console.warn('Could not find description field. Copying to clipboard instead.');
            navigator.clipboard.writeText(description).then(() => {
                this.showSuccess('Description copied to clipboard! (Could not find input field)');
            });
        }
    }

    showSuccess(message) {
        this.showNotification(message, 'success');
    }

    showError(message) {
        this.showNotification(message, 'error');
    }

    showNotification(message, type) {
        const notification = document.createElement('div');
        notification.textContent = message;
        notification.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      padding: 12px 20px;
      background: ${type === 'success' ? '#10b981' : '#ef4444'};
      color: white;
      border-radius: 6px;
      z-index: 10000;
      box-shadow: 0 4px 12px rgba(0,0,0,0.15);
      font-size: 14px;
      font-weight: 500;
      opacity: 0;
      transition: opacity 0.3s ease;
    `;

        document.body.appendChild(notification);

        // Fade in
        setTimeout(() => {
            notification.style.opacity = '1';
        }, 10);

        setTimeout(() => {
            notification.style.opacity = '0';
            setTimeout(() => notification.remove(), 300);
        }, 3000);
    }

    observeChanges() {
        // Observe DOM changes to update button position if needed (e.g. SPA navigation)
        const observer = new MutationObserver((mutations) => {
            const button = document.getElementById('generate-pr-description');
            const shouldInject = !button;

            if (shouldInject) {
                // Debounce injection
                if (this.injectionTimeout) clearTimeout(this.injectionTimeout);
                this.injectionTimeout = setTimeout(() => this.injectUI(), 1000);
            }
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true
        });
    }
}

// Initialize the extension
new PRDescriptionGenerator();
