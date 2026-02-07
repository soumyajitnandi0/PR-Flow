document.addEventListener('DOMContentLoaded', function () {
    // Load saved settings
    loadSettings();

    // Add event listeners
    document.getElementById('saveBtn').addEventListener('click', saveSettings);
    document.getElementById('testBtn').addEventListener('click', testApiConnection);
    document.getElementById('aiProvider').addEventListener('change', updateModelOptions);
    document.getElementById('apiKey').addEventListener('input', validateApiKey);

    // Initialize
    updateModelOptions();
});

function loadSettings() {
    chrome.storage.sync.get([
        'aiProvider',
        'apiKey',
        'model',
        'tone',
        'includeSummary',
        'includeTesting',
        'customPrompt'
    ], function (result) {
        document.getElementById('aiProvider').value = result.aiProvider || 'gemini';
        document.getElementById('apiKey').value = result.apiKey || '';

        // Ensure model options are populated before setting value
        updateModelOptions();

        // Use timeout to ensure options are rendered
        setTimeout(() => {
            document.getElementById('model').value = result.model || 'gemini-1.5-flash';
        }, 0);

        document.getElementById('tone').value = result.tone || 'professional';
        document.getElementById('includeSummary').checked = result.includeSummary !== false;
        document.getElementById('includeTesting').checked = result.includeTesting !== false;
        document.getElementById('customPrompt').value = result.customPrompt || '';

        if (result.apiKey) {
            validateApiKey();
        }
    });
}

function saveSettings() {
    const settings = {
        aiProvider: document.getElementById('aiProvider').value,
        apiKey: document.getElementById('apiKey').value,
        model: document.getElementById('model').value,
        tone: document.getElementById('tone').value,
        includeSummary: document.getElementById('includeSummary').checked,
        includeTesting: document.getElementById('includeTesting').checked,
        customPrompt: document.getElementById('customPrompt').value
    };

    chrome.storage.sync.set(settings, function () {
        showStatus('Settings saved successfully!', 'success');
    });
}

function testApiConnection() {
    const apiKey = document.getElementById('apiKey').value;
    const provider = document.getElementById('aiProvider').value;

    if (!apiKey) {
        showStatus('Please enter an API key first', 'error');
        return;
    }

    showStatus('Testing connection...', '');

    if (provider === 'gemini') {
        testGeminiConnection(apiKey);
    } else if (provider === 'openai') {
        testOpenAIConnection(apiKey);
    } else {
        showStatus('Local template selected - no API connection needed.', 'success');
    }
}

function testGeminiConnection(apiKey) {
    const trimmedKey = apiKey.trim();
    // Test Gemini API by listing models
    const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${trimmedKey}`;

    fetch(url)
        .then(response => {
            if (response.ok) {
                return response.json();
            }
            throw new Error(`API connection failed: ${response.status} ${response.statusText}`);
        })
        .then(data => {
            if (data.models && data.models.length > 0) {
                showStatus('Gemini API connection successful! Models updated.', 'success');
                const statusElement = document.getElementById('apiStatus');
                statusElement.textContent = '✓ Valid Gemini key';
                statusElement.className = 'api-status valid';

                // Dynamically populate the model dropdown
                const modelSelect = document.getElementById('model');
                modelSelect.innerHTML = ''; // Clear existing

                // Filter for generateContent supported models
                const supportedModels = data.models.filter(m =>
                    m.supportedGenerationMethods &&
                    m.supportedGenerationMethods.includes('generateContent')
                );

                if (supportedModels.length === 0) {
                    // Fallback if filtering fails
                    supportedModels.push(...data.models);
                }

                supportedModels.forEach(model => {
                    const option = document.createElement('option');
                    // Remove 'models/' prefix if present
                    const value = model.name.replace('models/', '');
                    option.value = value;
                    option.textContent = `${model.displayName} (${value})`;
                    modelSelect.appendChild(option);
                });

                // Select a preferred default if available
                const preferred = ['gemini-1.5-flash', 'gemini-1.0-pro', 'gemini-pro'];
                for (const p of preferred) {
                    if (Array.from(modelSelect.options).some(opt => opt.value === p)) {
                        modelSelect.value = p;
                        break;
                    }
                }

                // Flash success on the dropdown
                modelSelect.style.border = '2px solid #10b981';
                setTimeout(() => modelSelect.style.border = '', 2000);

            } else {
                throw new Error('No models found associated with this key');
            }
        })
        .catch(error => {
            console.error(error);
            const errorMessage = error.message || 'Unknown error';
            showStatus(`Connection failed: ${errorMessage}`, 'error');
            const statusElement = document.getElementById('apiStatus');
            statusElement.textContent = '✗ Invalid';
            statusElement.className = 'api-status invalid';
            statusElement.title = errorMessage;
        });
}

function testOpenAIConnection(apiKey) {
    fetch('https://api.openai.com/v1/models', {
        headers: {
            'Authorization': `Bearer ${apiKey}`
        }
    })
        .then(response => {
            if (response.ok) {
                showStatus('API connection successful!', 'success');
                document.getElementById('apiStatus').textContent = '✓ Valid';
                document.getElementById('apiStatus').className = 'api-status valid';
            } else {
                throw new Error('API connection failed');
            }
        })
        .catch(error => {
            showStatus('API connection failed. Please check your API key.', 'error');
            document.getElementById('apiStatus').textContent = '✗ Invalid';
            document.getElementById('apiStatus').className = 'api-status invalid';
        });
}

function validateApiKey() {
    const apiKey = document.getElementById('apiKey').value;
    const statusElement = document.getElementById('apiStatus');
    const provider = document.getElementById('aiProvider').value;

    if (!apiKey) {
        statusElement.textContent = '';
        return;
    }

    if (provider === 'openai') {
        if (apiKey.startsWith('sk-') && apiKey.length > 30) {
            statusElement.textContent = '✓ Looks like a valid OpenAI key';
            statusElement.className = 'api-status valid';
        } else {
            statusElement.textContent = '⚠️ Key format may be incorrect';
            statusElement.className = 'api-status invalid';
        }
    } else if (provider === 'gemini') {
        // Gemini keys typically start with AIza
        if (apiKey.startsWith('AIza')) {
            statusElement.textContent = '✓ Looks like a valid Gemini key';
            statusElement.className = 'api-status valid';
        } else {
            statusElement.textContent = '⚠️ Key format may be incorrect (usually starts with AIza)';
            statusElement.className = 'api-status invalid';
        }
    }
}

function updateModelOptions() {
    const provider = document.getElementById('aiProvider').value;
    const modelSelect = document.getElementById('model');
    const currentModel = modelSelect.value;

    // Clear existing options
    modelSelect.innerHTML = '';

    // Add options based on provider
    if (provider === 'gemini') {
        modelSelect.innerHTML = `
      <option value="gemini-1.0-pro">Gemini 1.0 Pro (Stable)</option>
      <option value="gemini-1.5-flash">Gemini 1.5 Flash</option>
      <option value="gemini-1.5-pro">Gemini 1.5 Pro</option>
      <option value="gemini-pro">Gemini Pro (Legacy)</option>
    `;
    } else if (provider === 'openai') {
        modelSelect.innerHTML = `
      <option value="gpt-3.5-turbo">GPT-3.5 Turbo (Fast & Cheap)</option>
      <option value="gpt-4">GPT-4 (Better Quality)</option>
      <option value="gpt-4-turbo">GPT-4 Turbo</option>
    `;
    } else {
        modelSelect.innerHTML = '<option value="local">Local Template</option>';
    }

    // Attempt to restore selection if valid for new provider, or load from storage
    chrome.storage.sync.get(['model'], function (result) {
        // Note: This might overwrite the user's manual change if they just switched provider and haven't saved.
        // But typically when switching provider, we want defaults or saved preference for THAT provider.
        // A simple logic: if the current saved model exists in the new list, select it.
        if (result.model && Array.from(modelSelect.options).some(opt => opt.value === result.model)) {
            modelSelect.value = result.model;
        }
    });

    validateApiKey();
}

function showStatus(message, type) {
    const statusElement = document.getElementById('statusMessage');
    statusElement.textContent = message;
    statusElement.className = 'status ' + type;

    if (type) {
        setTimeout(() => {
            statusElement.className = 'status';
            statusElement.textContent = '';
        }, 3000);
    }
}
