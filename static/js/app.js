// Application Logic for BigQuery Release Hub

// Global state variables
let releaseNotes = []; // Flat array of all release sub-items
let selectedItems = new Set(); // Set of uniqueIds for selected updates
let activeCategory = 'ALL';
let searchKeyword = '';
let debounceTimer;

// DOM Elements
const refreshBtn = document.getElementById('refreshBtn');
const refreshIcon = refreshBtn.querySelector('.spinner-icon');
const syncStatusText = document.querySelector('#syncStatus .status-text');
const syncIndicator = document.querySelector('#syncStatus .status-indicator');
const searchInput = document.getElementById('searchInput');
const clearSearch = document.getElementById('clearSearch');
const filterPillsContainer = document.getElementById('filterPillsContainer');
const releaseFeed = document.getElementById('releaseFeed');
const feedEmptyState = document.getElementById('feedEmptyState');
const resetSearchBtn = document.getElementById('resetSearchBtn');
const resetFilters = document.getElementById('resetFilters');
const showingCountText = document.getElementById('showingCountText');
const selectAllBtn = document.getElementById('selectAllBtn');
const deselectAllBtn = document.getElementById('deselectAllBtn');

// Toolbar Elements
const floatingToolbar = document.getElementById('floatingToolbar');
const selectionCountBadge = document.getElementById('selectionCountBadge');
const toolbarDeselectBtn = document.getElementById('toolbarDeselectBtn');
const toolbarTweetBtn = document.getElementById('toolbarTweetBtn');

// Modal Elements
const tweetModal = document.getElementById('tweetModal');
const closeModalBtn = document.getElementById('closeModalBtn');
const cancelModalBtn = document.getElementById('cancelModalBtn');
const publishTweetBtn = document.getElementById('publishTweetBtn');
const tweetContentEditor = document.getElementById('tweetContentEditor');
const previewDateLabel = document.getElementById('previewDateLabel');
const previewTypeBadge = document.getElementById('previewTypeBadge');
const previewTextContent = document.getElementById('previewTextContent');
const charCountLabel = document.getElementById('charCountLabel');
const charProgressCircle = document.getElementById('charProgressCircle');
const smartShortenBtn = document.getElementById('smartShortenBtn');
const tagChips = document.querySelectorAll('.hashtag-chip');

// Initialize app on DOM loaded
document.addEventListener('DOMContentLoaded', () => {
    fetchReleases();
    setupEventListeners();
});

// Event Listeners setup
function setupEventListeners() {
    // Refresh button
    refreshBtn.addEventListener('click', () => fetchReleases(true));

    // Search input
    searchInput.addEventListener('input', (e) => {
        searchKeyword = e.target.value.toLowerCase().trim();
        clearSearch.style.display = searchKeyword ? 'block' : 'none';
        
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
            renderFeed();
        }, 150);
    });

    // Clear search button
    clearSearch.addEventListener('click', () => {
        searchInput.value = '';
        searchKeyword = '';
        clearSearch.style.display = 'none';
        renderFeed();
        searchInput.focus();
    });

    // Filters selection
    filterPillsContainer.addEventListener('click', (e) => {
        const filterBtn = e.target.closest('.filter-pill');
        if (!filterBtn) return;
        
        // Remove active class from all pills
        document.querySelectorAll('.filter-pill').forEach(btn => btn.classList.remove('active'));
        
        // Add active class to clicked pill
        filterBtn.classList.add('active');
        activeCategory = filterBtn.getAttribute('data-type');
        renderFeed();
    });

    // Reset filters (Sidebar text link)
    resetFilters.addEventListener('click', () => {
        resetAllFilters();
        showToast('Filters cleared');
    });

    // Reset buttons on empty states
    resetSearchBtn.addEventListener('click', resetAllFilters);

    // Select/Deselect visible
    selectAllBtn.addEventListener('click', selectAllVisible);
    deselectAllBtn.addEventListener('click', clearSelections);

    // Floating toolbar actions
    toolbarDeselectBtn.addEventListener('click', clearSelections);
    toolbarTweetBtn.addEventListener('click', openTweetComposer);

    // Modal action buttons
    closeModalBtn.addEventListener('click', closeTweetComposer);
    cancelModalBtn.addEventListener('click', closeTweetComposer);
    publishTweetBtn.addEventListener('click', triggerTweetIntent);
    smartShortenBtn.addEventListener('click', applySmartShorten);

    // Character counter inside text editor
    tweetContentEditor.addEventListener('input', updateCharCounter);

    // Hashtag Chips inside modal
    tagChips.forEach(chip => {
        chip.addEventListener('click', () => {
            const hashtag = chip.getAttribute('data-tag');
            toggleHashtagInEditor(hashtag, chip);
        });
    });

    // Close modal on background click
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) {
            closeTweetComposer();
        }
    });
}

// Fetch releases from local Flask API
async function fetchReleases(force = false) {
    toggleLoadingState(true);
    setSyncIndicator('syncing', force ? 'Refreshing feed...' : 'Loading release notes...');
    
    try {
        const url = force ? '/api/releases?refresh=true' : '/api/releases';
        const response = await fetch(url);
        const result = await response.json();
        
        if (result.success) {
            processData(result.data);
            renderFeed();
            
            const msg = force ? 'Release notes successfully refreshed!' : 'Release notes loaded';
            showToast(msg, 'success');
            
            const fetchTime = result.last_fetched || new Date().toLocaleTimeString();
            setSyncIndicator('online', `Last updated: ${fetchTime}`);
        } else {
            throw new Error(result.error || 'Failed to fetch release notes.');
        }
    } catch (error) {
        console.error('Error fetching release notes:', error);
        showToast('Error syncing release notes feed: ' + error.message, 'error');
        setSyncIndicator('offline', 'Sync failed. Local cache unavailable.');
        
        // Show empty feed with error help
        releaseFeed.innerHTML = '';
        toggleLoadingState(false);
        feedEmptyState.style.display = 'block';
    }
}

// Set loading indicators
function toggleLoadingState(isLoading) {
    if (isLoading) {
        releaseFeed.innerHTML = `
            <div class="feed-loading-state">
                <div class="skeleton-card"><div class="skeleton-title"></div><div class="skeleton-body"><div class="skeleton-line"></div><div class="skeleton-line"></div><div class="skeleton-line short"></div></div></div>
                <div class="skeleton-card"><div class="skeleton-title"></div><div class="skeleton-body"><div class="skeleton-line"></div><div class="skeleton-line"></div><div class="skeleton-line short"></div></div></div>
                <div class="skeleton-card"><div class="skeleton-title"></div><div class="skeleton-body"><div class="skeleton-line"></div><div class="skeleton-line"></div><div class="skeleton-line short"></div></div></div>
            </div>
        `;
        feedEmptyState.style.display = 'none';
        refreshIcon.classList.add('spinning');
        refreshBtn.disabled = true;
    } else {
        const skeletons = releaseFeed.querySelector('.feed-loading-state');
        if (skeletons) skeletons.remove();
        refreshIcon.classList.remove('spinning');
        refreshBtn.disabled = false;
    }
}

// Sync indicator utility
function setSyncIndicator(state, text) {
    syncStatusText.textContent = text;
    syncIndicator.className = 'status-indicator'; // clear classes
    
    if (state === 'syncing') {
        syncIndicator.classList.add('syncing');
    } else if (state === 'online') {
        syncIndicator.style.backgroundColor = 'var(--type-feature)';
        syncIndicator.style.boxShadow = '0 0 8px var(--type-feature)';
    } else {
        syncIndicator.style.backgroundColor = 'var(--type-deprecated)';
        syncIndicator.style.boxShadow = '0 0 8px var(--type-deprecated)';
    }
}

// Flatten feed structure and assign unique IDs to each sub-item
function processData(entries) {
    releaseNotes = [];
    let idCounter = 0;
    
    entries.forEach(entry => {
        entry.items.forEach(item => {
            releaseNotes.push({
                uniqueId: `item-${idCounter++}`,
                date: entry.date,
                link: entry.link,
                type: item.type || 'General',
                html: item.html,
                text: item.text
            });
        });
    });
    
    // Clear dead items from selected set if notes refreshed
    const validIds = new Set(releaseNotes.map(n => n.uniqueId));
    selectedItems = new Set([...selectedItems].filter(id => validIds.has(id)));
    updateToolbar();
}

// Compute statistics counts and display badges in sidebar
function updateCategoryCounters() {
    const counts = {
        ALL: releaseNotes.length,
        Feature: 0,
        Change: 0,
        Deprecated: 0,
        'Known Issue': 0,
        General: 0
    };
    
    releaseNotes.forEach(item => {
        if (item.type in counts) {
            counts[item.type]++;
        } else {
            counts['General']++;
        }
    });
    
    document.getElementById('countAll').textContent = counts.ALL;
    document.getElementById('countFeature').textContent = counts.Feature;
    document.getElementById('countChange').textContent = counts.Change;
    document.getElementById('countDeprecated').textContent = counts.Deprecated;
    document.getElementById('countIssue').textContent = counts['Known Issue'];
    document.getElementById('countGeneral').textContent = counts.General;
}

// Filter and render release notes in feed
function renderFeed() {
    toggleLoadingState(false);
    
    // 1. Filter items based on Category & Search Keyword
    const filteredNotes = releaseNotes.filter(item => {
        const matchesCategory = (activeCategory === 'ALL' || item.type === activeCategory);
        const matchesSearch = (!searchKeyword || 
            item.text.toLowerCase().includes(searchKeyword) || 
            item.type.toLowerCase().includes(searchKeyword) ||
            item.date.toLowerCase().includes(searchKeyword)
        );
        return matchesCategory && matchesSearch;
    });
    
    // Update sidebar counts (always show counts matching the total dataset, not current query)
    updateCategoryCounters();
    
    // Update count labels
    showingCountText.textContent = `Showing ${filteredNotes.length} of ${releaseNotes.length} updates`;
    
    // Show/hide select buttons
    if (filteredNotes.length > 0) {
        selectAllBtn.style.display = 'inline-flex';
        feedEmptyState.style.display = 'none';
        
        // Check if all visible items are selected to show/hide "Deselect" btn
        const allVisibleSelected = filteredNotes.every(item => selectedItems.has(item.uniqueId));
        deselectAllBtn.style.display = (allVisibleSelected && selectedItems.size > 0) ? 'inline-flex' : 'none';
    } else {
        selectAllBtn.style.display = 'none';
        deselectAllBtn.style.display = 'none';
        feedEmptyState.style.display = 'block';
        releaseFeed.innerHTML = '';
        return;
    }
    
    // 2. Group filtered notes by Date for visual hierarchy
    const groupedNotes = {};
    filteredNotes.forEach(item => {
        if (!groupedNotes[item.date]) {
            groupedNotes[item.date] = [];
        }
        groupedNotes[item.date].push(item);
    });
    
    // 3. Render HTML
    releaseFeed.innerHTML = '';
    
    for (const date in groupedNotes) {
        const dateGroup = document.createElement('div');
        dateGroup.className = 'date-group';
        
        const dateHeader = document.createElement('h3');
        dateHeader.className = 'date-heading';
        dateHeader.textContent = date;
        dateGroup.appendChild(dateHeader);
        
        groupedNotes[date].forEach(item => {
            const isSelected = selectedItems.has(item.uniqueId);
            
            const card = document.createElement('div');
            card.className = `update-item ${isSelected ? 'selected' : ''}`;
            card.setAttribute('data-id', item.uniqueId);
            
            // Generate clean type class
            let typeClass = 'tag-general';
            if (item.type === 'Feature') typeClass = 'tag-feature';
            else if (item.type === 'Change') typeClass = 'tag-change';
            else if (item.type === 'Deprecated') typeClass = 'tag-deprecated';
            else if (item.type === 'Known Issue') typeClass = 'tag-issue';
            
            card.innerHTML = `
                <div class="update-item-header">
                    <div class="update-badge-row">
                        <span class="category-tag ${typeClass}">${item.type}</span>
                    </div>
                    <div class="selection-indicator"></div>
                </div>
                <div class="update-item-content">
                    ${item.html}
                </div>
                <button class="quick-tweet-btn" title="Tweet this update">
                    <svg viewBox="0 0 24 24" fill="currentColor" style="width:18px; height:18px;">
                        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                    </svg>
                </button>
            `;
            
            // Selection event listener
            card.addEventListener('click', (e) => {
                // Ignore clicks on links or the quick tweet button
                if (e.target.closest('a') || e.target.closest('.quick-tweet-btn')) {
                    if (e.target.closest('.quick-tweet-btn')) {
                        // Quick tweet shortcut
                        clearSelections();
                        selectedItems.add(item.uniqueId);
                        updateToolbar();
                        renderFeed();
                        openTweetComposer();
                    }
                    return;
                }
                
                toggleSelection(item.uniqueId);
            });
            
            dateGroup.appendChild(card);
        });
        
        releaseFeed.appendChild(dateGroup);
    }
}

// Reset filters
function resetAllFilters() {
    searchInput.value = '';
    searchKeyword = '';
    clearSearch.style.display = 'none';
    activeCategory = 'ALL';
    
    document.querySelectorAll('.filter-pill').forEach(btn => {
        if (btn.getAttribute('data-type') === 'ALL') {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });
    
    renderFeed();
}

// Select item
function toggleSelection(uniqueId) {
    if (selectedItems.has(uniqueId)) {
        selectedItems.delete(uniqueId);
    } else {
        selectedItems.add(uniqueId);
    }
    
    // Toggle class directly for micro-interaction speed
    const card = document.querySelector(`.update-item[data-id="${uniqueId}"]`);
    if (card) {
        card.classList.toggle('selected');
    }
    
    updateToolbar();
    
    // Re-evaluate the "Deselect All Visible" action button visibility
    const filteredVisible = releaseNotes.filter(item => {
        const matchesCategory = (activeCategory === 'ALL' || item.type === activeCategory);
        const matchesSearch = (!searchKeyword || item.text.toLowerCase().includes(searchKeyword));
        return matchesCategory && matchesSearch;
    });
    const allVisibleSelected = filteredVisible.every(item => selectedItems.has(item.uniqueId));
    deselectAllBtn.style.display = (allVisibleSelected && selectedItems.size > 0) ? 'inline-flex' : 'none';
}

// Select all currently visible notes
function selectAllVisible() {
    const filteredVisible = releaseNotes.filter(item => {
        const matchesCategory = (activeCategory === 'ALL' || item.type === activeCategory);
        const matchesSearch = (!searchKeyword || 
            item.text.toLowerCase().includes(searchKeyword) || 
            item.type.toLowerCase().includes(searchKeyword) ||
            item.date.toLowerCase().includes(searchKeyword)
        );
        return matchesCategory && matchesSearch;
    });
    
    filteredVisible.forEach(item => {
        selectedItems.add(item.uniqueId);
        const card = document.querySelector(`.update-item[data-id="${item.uniqueId}"]`);
        if (card) card.classList.add('selected');
    });
    
    updateToolbar();
    deselectAllBtn.style.display = 'inline-flex';
    showToast(`Selected ${filteredVisible.length} updates`);
}

// Clear all selections
function clearSelections() {
    selectedItems.clear();
    document.querySelectorAll('.update-item').forEach(card => card.classList.remove('selected'));
    updateToolbar();
    deselectAllBtn.style.display = 'none';
}

// Floating Action Bar controls
function updateToolbar() {
    const count = selectedItems.size;
    selectionCountBadge.textContent = count;
    
    if (count > 0) {
        floatingToolbar.classList.add('active');
    } else {
        floatingToolbar.classList.remove('active');
    }
}

// Open Tweet Composer Dialog
function openTweetComposer() {
    if (selectedItems.size === 0) return;
    
    // Pick the selected items in chronological order
    const selected = releaseNotes.filter(item => selectedItems.has(item.uniqueId));
    
    // Reset active hashtag chips
    tagChips.forEach(chip => chip.classList.remove('active'));
    
    // Set preview block context details
    if (selected.length === 1) {
        const item = selected[0];
        previewDateLabel.style.display = 'inline';
        previewDateLabel.textContent = item.date;
        previewTypeBadge.style.display = 'inline';
        previewTypeBadge.textContent = item.type;
        
        let typeBadgeClass = 'tag-general';
        if (item.type === 'Feature') typeBadgeClass = 'tag-feature';
        else if (item.type === 'Change') typeBadgeClass = 'tag-change';
        else if (item.type === 'Deprecated') typeBadgeClass = 'tag-deprecated';
        else if (item.type === 'Known Issue') typeBadgeClass = 'tag-issue';
        
        previewTypeBadge.className = `type-badge-preview ${typeBadgeClass}`;
        previewTextContent.textContent = item.text;
        
        // Build initial tweet text
        const tweetText = `BigQuery Update (${item.date}): ${item.type} — ${item.text}`;
        tweetContentEditor.value = formatInitialTweet(tweetText, item.link);
    } else {
        // Multi selection context preview
        previewDateLabel.style.display = 'none';
        previewTypeBadge.style.display = 'inline';
        previewTypeBadge.textContent = 'Digest';
        previewTypeBadge.className = 'type-badge-preview tag-general';
        
        const count = selected.length;
        const dates = [...new Set(selected.map(item => item.date))];
        const dateRangeStr = dates.length === 1 ? dates[0] : `${dates[dates.length-1]} to ${dates[0]}`;
        
        previewTextContent.textContent = `Multiple updates (${count}) selected across notes from ${dateRangeStr}.`;
        
        // Base link is release notes homepage
        const baseLink = "https://docs.cloud.google.com/bigquery/docs/release-notes";
        const tweetText = `Check out the latest ${count} updates for Google Cloud BigQuery (${dateRangeStr})!`;
        tweetContentEditor.value = formatInitialTweet(tweetText, baseLink);
    }
    
    // Open modal backdrop
    tweetModal.classList.add('active');
    updateCharCounter();
    
    // Auto-focus editor at the beginning
    setTimeout(() => {
        tweetContentEditor.focus();
        tweetContentEditor.setSelectionRange(0, 0);
    }, 100);
}

// Format initial tweet combining body, link and padding
function formatInitialTweet(text, link) {
    // Trim initial text if it's way too long to save space
    if (text.length > 220) {
        text = text.substring(0, 217) + '...';
    }
    return `${text}\n\nRead more: ${link}`;
}

// Close Tweet Composer Dialog
function closeTweetComposer() {
    tweetModal.classList.remove('active');
}

// Update character counters and progress ring
function updateCharCounter() {
    const text = tweetContentEditor.value;
    const length = text.length;
    
    charCountLabel.textContent = `${length} / 280`;
    
    // Color warnings
    charCountLabel.className = 'char-count';
    if (length > 280) {
        charCountLabel.classList.add('error');
        publishTweetBtn.disabled = true;
    } else if (length > 240) {
        charCountLabel.classList.add('warning');
        publishTweetBtn.disabled = false;
    } else {
        publishTweetBtn.disabled = false;
    }
    
    // Update visual SVG circle gauge
    // Circumference = 2 * PI * r = 2 * 3.14 * 10 = 62.8
    const maxChars = 280;
    const percent = Math.min(length / maxChars, 1);
    const strokeDashoffset = 62.8 - (percent * 62.8);
    charProgressCircle.style.strokeDashoffset = strokeDashoffset;
    
    // Set circle indicator color matching state
    if (length > 280) {
        charProgressCircle.style.stroke = 'var(--type-deprecated)';
    } else if (length > 240) {
        charProgressCircle.style.stroke = 'var(--type-change)';
    } else {
        charProgressCircle.style.stroke = 'var(--primary)';
    }
}

// Smart Truncate Logic
function applySmartShorten() {
    const text = tweetContentEditor.value;
    if (text.length <= 280) {
        showToast('Tweet is already within 280 characters!');
        return;
    }
    
    // Extract url part if exists (usually matches Read more: <url>)
    const urlPattern = /(Read more:https?:\/\/[^\s]+)/i;
    const urlMatch = text.match(urlPattern);
    const urlPart = urlMatch ? '\n\n' + urlMatch[1] : '';
    
    // Extract current active hashtags in editor (if any)
    const hashtagPattern = /(#[a-zA-Z0-9_]+)/g;
    const activeHashtags = text.match(hashtagPattern) || [];
    const uniqueHashtags = [...new Set(activeHashtags)];
    const hashtagsPart = uniqueHashtags.length > 0 ? '\n' + uniqueHashtags.join(' ') : '';
    
    // Clean original body text (strip url & hashtags)
    let bodyText = text;
    if (urlMatch) bodyText = bodyText.replace(urlPattern, '');
    uniqueHashtags.forEach(tag => {
        bodyText = bodyText.replace(tag, '');
    });
    bodyText = bodyText.trim();
    
    // Calculate space budget for body text
    const extraSpace = urlPart.length + hashtagsPart.length;
    const maxBodyLength = 280 - extraSpace - 3; // -3 for '...'
    
    if (maxBodyLength <= 10) {
        showToast('Not enough character budget to shorten body text.', 'error');
        return;
    }
    
    // Truncate body text and recompose
    const shortenedBody = bodyText.substring(0, maxBodyLength).trim();
    tweetContentEditor.value = `${shortenedBody}...${urlPart}${hashtagsPart}`;
    
    updateCharCounter();
    showToast('Tweet shortened successfully!');
}

// Toggle Hashtag injection
function toggleHashtagInEditor(hashtag, chipElement) {
    let text = tweetContentEditor.value;
    const hasTag = text.includes(hashtag);
    
    if (hasTag) {
        // Remove hashtag & surrounding spacing
        const regex = new RegExp(`\\s*${hashtag}\\s*`, 'g');
        text = text.replace(regex, ' ').trim();
        chipElement.classList.remove('active');
    } else {
        // Append hashtag (with space padding)
        text = text.trim();
        // Check if there is an official link block in the bottom, put tags before it or right at the end
        if (text.includes("Read more:")) {
            text = text.replace("Read more:", `${hashtag}\n\nRead more:`);
        } else {
            text = `${text}\n${hashtag}`;
        }
        chipElement.classList.add('active');
    }
    
    // Clean up double newlines or triple spaces
    text = text.replace(/\n{3,}/g, '\n\n').replace(/ {2,}/g, ' ');
    
    tweetContentEditor.value = text;
    updateCharCounter();
}

// Redirect client to X Web Intent share window
function triggerTweetIntent() {
    const text = tweetContentEditor.value;
    if (text.length > 280) {
        showToast('Cannot tweet: text exceeds 280 characters limit!', 'error');
        return;
    }
    
    const intentUrl = `https://x.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(intentUrl, '_blank', 'width=550,height=420,toolbar=no,menubar=no,scrollbars=yes');
    
    closeTweetComposer();
    showToast('X composer opened in a new tab!');
}

// Toast Notifications helper
function showToast(message, type = 'success') {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    // Select icon depending on status
    const iconSvg = type === 'success' ? 
        `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="var(--type-feature)" stroke-width="2"><polyline points="20 6 9 17 4 12"></polyline></svg>` : 
        `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="var(--type-deprecated)" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>`;
        
    toast.innerHTML = `
        ${iconSvg}
        <div class="toast-body">${message}</div>
    `;
    
    container.appendChild(toast);
    
    // Trigger transition
    setTimeout(() => {
        toast.classList.add('show');
    }, 10);
    
    // Auto remove toast
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => {
            toast.remove();
        }, 350);
    }, 3500);
}
