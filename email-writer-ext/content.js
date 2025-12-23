let isProcessing = false;
let debounceTimer = null;

console.log("Email Writer Extension Content Script Loaded");
const style = document.createElement('style');
style.textContent = `
  .ai-reply-button {
  margin-left: 8px !important;
  height: 36px !important;
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
}

.ai-reply-arrow {
  user-select: none !important;
  height: 36px !important;
}

  /* Hover state like Gmail buttons */
  .ai-reply-arrow:hover {
    background-color: #084bb5 !important;
  }

  .ai-tone-dropdown div:hover {
    background-color: #f0f0f0;
  }

`;
document.head.appendChild(style);
function createAIButton() {
    const button = document.createElement('button');
    button.className = 'T-I J-J5-Ji aoO v7 T-I-atl L3 ai-reply-button';
    button.style.margin = '0 0 0 0';
    button.style.padding = '0 16px';
    button.style.height = '36px';
    button.style.verticalAlign = 'middle';
    button.style.display = 'inline-flex';
    button.style.alignItems = 'center';
    button.style.justifyContent = 'center';
    button.style.gap = '4px';
    button.innerHTML = 'AI Reply';
    button.setAttribute('role', 'button');
    button.setAttribute('data-tooltip', 'Generate AI Reply');
    return button;
}

function getEmailContent(){
 const selectors= [
    '.h7',
    '.a3s.aiL',
    '.gmail_quote'
    ,'[role="presentation"]'
 ];
 for(const sel of selectors){
    const content=document.querySelector(sel);
   if (content && content.innerText.trim().length > 0) {
    return content.innerText.trim();
}
}
    return "";
 
}
function findComposeToolbar(){
 const selectors= [
    '.btc',
    '.aDh',
    '[role="toolbar"]'
    ,'.gU.Up'
 ];
 for(const sel of selectors){
    const toolbar=document.querySelector(sel);
    if(toolbar){
        return toolbar;
    }
}
    return null;
 
}
function injectButton() {
    // Remove old AI Reply if already injected
    const existingButton = document.querySelector('.ai-reply-button');
    const existingMenu = document.querySelector('.ai-tone-dropdown');
    if (existingButton) existingButton.remove();
    if (existingMenu) existingMenu.remove();

    // Find the "Send" button to place AI Reply after
    const sendButton = document.querySelector('div[role="button"].T-I.J-J5-Ji.aoO');
    if (!sendButton) {
        console.log("Send button not found yet");
        return;
    }

    // Create AI Reply main button
    const button = createAIButton();
    button.classList.add('ai-reply-button');

    // Create dropdown arrow button
    const dropdownButton = document.createElement('div');
    dropdownButton.className = 'T-I J-J5-Ji hG T-I-atl L3 ai-reply-arrow';
    dropdownButton.setAttribute('role', 'button');
    dropdownButton.setAttribute('tabindex', '1');
    dropdownButton.innerHTML = '<div class="G-asx"></div>'; 
    dropdownButton.setAttribute('role', 'button');
    dropdownButton.setAttribute('data-tooltip', 'Select tone');
    dropdownButton.style.marginLeft = '-4px';

    // Track the selected tone
    let selectedTone = 'professional';

    // Create dropdown menu
    const dropdownMenu = document.createElement('div');
    dropdownMenu.className = 'ai-tone-dropdown';
    dropdownMenu.style.position = 'absolute';
    dropdownMenu.style.background = 'white';
    dropdownMenu.style.border = '1px solid #ccc';
    dropdownMenu.style.borderRadius = '6px';
    dropdownMenu.style.boxShadow = '0 2px 8px rgba(0,0,0,0.15)';
    dropdownMenu.style.padding = '4px 0';
    dropdownMenu.style.zIndex = '9999';
    dropdownMenu.style.display = 'none';

    const tones = ['friendly', 'professional', 'casual'];

    tones.forEach(tone => {
        const option = document.createElement('div');
        option.textContent = tone.charAt(0).toUpperCase() + tone.slice(1);
        option.style.padding = '6px 16px';
        option.style.cursor = 'pointer';
        option.style.fontSize = '14px';
        option.addEventListener('mouseenter', () => option.style.background = '#f0f0f0');
        option.addEventListener('mouseleave', () => option.style.background = 'transparent');
        option.addEventListener('click', () => {
            selectedTone = tone;
            dropdownMenu.style.display = 'none';
            console.log("Tone selected:", selectedTone);
        });
        dropdownMenu.appendChild(option);
    });

    // Handle dropdown toggle
    dropdownButton.addEventListener('click', (e) => {
        e.stopPropagation();
        const rect = dropdownButton.getBoundingClientRect();
        dropdownMenu.style.top = `${rect.bottom + window.scrollY}px`;
        dropdownMenu.style.left = `${rect.left + window.scrollX}px`;
        dropdownMenu.style.display = dropdownMenu.style.display === 'none' ? 'block' : 'none';
    });

    // Hide menu when clicking outside
    document.addEventListener('click', () => {
        dropdownMenu.style.display = 'none';
    });

    // Add click event to AI Reply button
   button.addEventListener('click', async () => {

    // ✅ Prevent spam / double click
    if (isProcessing) return;

    // ✅ Debounce — wait 400ms before sending request
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(async () => {

        isProcessing = true;
        button.innerHTML = "Generating...";
        button.disabled = true;

        try {
            const emailContent = getEmailContent();
            console.log(emailContent);

            const response = await fetch('http://localhost:8080/api/email/generate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    emailContent: emailContent,
                    tone: selectedTone
                })
            });

            if (response.status === 429) {
                alert("⚠️ Too many requests. Please wait a few seconds and try again.");
                return;
            }

            if (!response.ok) throw new Error("API request failed");

            const generatedReply = await response.text();

            const composeBox = document.querySelector('[role="textbox"][g_editable="true"]');
            if (composeBox) {
                composeBox.focus();
                document.execCommand('insertText', false, generatedReply);
            } else {
                console.log("Compose box not found");
            }

        } catch (error) {
            console.error(error);
            alert('Failed to generate reply.');
        } finally {
            button.innerHTML = 'AI Reply';
            button.disabled = false;
            isProcessing = false;
        }

    }, 400); // ✅ Delay before API call (stops rapid calls)
});

    // Insert AI Reply + dropdown arrow after the send group
    const sendGroup = sendButton.closest('.aoD') || sendButton.parentNode;
    sendGroup.parentNode.insertBefore(button, sendGroup.nextSibling);
    sendGroup.parentNode.insertBefore(dropdownButton, button.nextSibling);
    document.body.appendChild(dropdownMenu);

    // Align styles with Gmail
    button.style.display = 'inline-flex';
    button.style.alignItems = 'center';
    button.style.justifyContent = 'center';
    button.style.marginLeft = '8px';
    button.style.height = '36px';
    button.style.fontSize = '14px';
    button.style.verticalAlign = 'middle';
}


const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
        const addedNodes = Array.from(mutation.addedNodes);
        const hasComposedElements = addedNodes.some(node =>
            node.nodeType === Node.ELEMENT_NODE &&
            (
                node.matches('.aDh, .btc, [role="dialog"]') ||
                node.querySelector('.aDh, .btc, [role="dialog"]')
            )
        );
        if (hasComposedElements) {
            console.log("Compose window detected!");
            setTimeout(injectButton, 500);
        }
    }
});
observer.observe(document.body, {
    childList: true,
    subtree: true
});
